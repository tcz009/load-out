import { CargoState, balanceFromMoments } from '../board';
import { EQUIPMENT, cellVolume, equipmentDef } from '../equipment';
import { orientationOptions } from '../orientation';
import { makeRng, type Rng } from '../rng';
import type { EquipmentDef, ManifestEntry, Metrics, SolutionPiece, Vec3, VehicleDef } from '../types';

export interface GenerationRequest {
  levelNumber: number;
  seed: string;
  vehicle: VehicleDef;
  /** Target percentage of cargo cell volume to occupy. */
  targetPct: number;
  balanceMin: number;
  maxItems?: number;
}

export interface GeneratedPacking {
  solution: SolutionPiece[];
  manifest: ManifestEntry[];
  metrics: Metrics;
}

export function manifestFromPieces(pieces: readonly SolutionPiece[]): ManifestEntry[] {
  const counts = new Map<string, number>();
  for (const piece of pieces) counts.set(piece.typeId, (counts.get(piece.typeId) ?? 0) + 1);
  const order = new Map(EQUIPMENT.map((def, index) => [def.id, index]));
  return [...counts.entries()]
    .sort((a, b) => (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))
    .map(([typeId, count]) => ({ typeId, count }));
}

function usedCells(state: CargoState): number {
  let total = 0;
  for (const piece of state.pieces) total += cellVolume(equipmentDef(piece.typeId));
  return total;
}

function candidateBalance(state: CargoState, def: EquipmentDef, pos: Vec3, dims: Vec3): number {
  const metrics = state.metrics();
  const weight = metrics.totalWeightKg;
  const momentX = metrics.centre.x * weight;
  const momentZ = metrics.centre.z * weight;
  return balanceFromMoments(
    state.vehicle,
    weight + def.weightKg,
    momentX + def.weightKg * (pos[0] + dims[0] / 2),
    momentZ + def.weightKg * (pos[2] + dims[2] / 2),
  );
}

interface Candidate {
  up: SolutionPiece['up'];
  yaw: SolutionPiece['yaw'];
  pos: Vec3;
  dims: Vec3;
  balance: number;
}

/** Picks a valid placement on the lowest layer where the item can actually go. */
function placeRandomly(state: CargoState, typeId: string, rng: Rng): boolean {
  const def = equipmentDef(typeId);
  const options = orientationOptions(def);
  for (let y = 0; y <= state.H; y += 1) {
    const candidates: Candidate[] = [];
    for (const option of options) {
      const [w, h, d] = option.dims;
      if (y + h > state.H) continue;
      for (let z = 0; z <= state.D - d; z += 1) {
        for (let x = 0; x <= state.W - w; x += 1) {
          const pos: Vec3 = [x, y, z];
          if (!state.canPlace(typeId, pos, option.up, option.yaw).ok) continue;
          candidates.push({
            up: option.up,
            yaw: option.yaw,
            pos,
            dims: option.dims,
            balance: candidateBalance(state, def, pos, option.dims),
          });
        }
      }
    }
    if (candidates.length === 0) continue;
    // Stay near the middle of the load bed so generated solutions start well balanced.
    candidates.sort((a, b) => b.balance - a.balance || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
    const poolSize = Math.min(candidates.length, Math.max(1, Math.ceil(candidates.length * 0.22)));
    const chosen = candidates[rng.int(poolSize)];
    const uid = `gen-${state.pieces.length + 1}-${typeId}`;
    return state.place({ uid, typeId, pos: chosen.pos, up: chosen.up, yaw: chosen.yaw }).ok;
  }
  return false;
}

function weightedType(rng: Rng, pool: EquipmentDef[], levelNumber: number, maxVolume: number): EquipmentDef | null {
  const allowed = pool.filter((def) => cellVolume(def) <= maxVolume);
  if (allowed.length === 0) return null;
  // Early jobs lean on small kit; later jobs use bigger decks, cases and speaker stacks.
  const power = levelNumber < 8 ? 1 : levelNumber < 30 ? 1.25 : levelNumber < 65 ? 1.5 : 1.65;
  const weights = allowed.map((def) => Math.pow(cellVolume(def), power));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = rng.next() * total;
  for (let index = 0; index < allowed.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return allowed[index];
  }
  return allowed[allowed.length - 1];
}

export function generatePacking(request: GenerationRequest): GeneratedPacking | null {
  const { levelNumber, seed, vehicle, targetPct, balanceMin } = request;
  const rng = makeRng(seed);
  const state = new CargoState(vehicle);
  const targetCells = Math.max(4, Math.round(state.totalCells * (targetPct / 100)));
  const pool = EQUIPMENT.filter((def) => def.unlockAt <= levelNumber);
  const introductions = pool.filter((def) => def.unlockAt === levelNumber);
  const maxItems = request.maxItems ?? 52;

  // Make sure each new kit type actually shows up on the shift that introduces it.
  for (const intro of introductions) {
    if (usedCells(state) + cellVolume(intro) > targetCells + Math.ceil(state.totalCells * 0.03)) break;
    let placed = false;
    for (let attempt = 0; attempt < 12 && !placed; attempt += 1) {
      placed = placeRandomly(state, intro.id, rng);
    }
    if (!placed) return null;
  }

  let guard = 0;
  while (usedCells(state) < targetCells && state.pieces.length < maxItems && guard < maxItems * 14) {
    guard += 1;
    const remaining = targetCells - usedCells(state);
    const overshoot = Math.max(2, Math.floor(state.totalCells * 0.035));
    const chosen = weightedType(rng, pool, levelNumber, remaining + overshoot);
    if (!chosen) break;
    // Try a few types if the randomly chosen one cannot be seated anywhere.
    let placed = false;
    const attemptOrder = [chosen, ...rng.shuffle(pool.filter((def) => def.id !== chosen.id)).slice(0, 8)];
    for (const def of attemptOrder) {
      if (usedCells(state) + cellVolume(def) > targetCells + overshoot) continue;
      placed = placeRandomly(state, def.id, rng);
      if (placed) break;
    }
    if (!placed) break;
  }

  const metrics = state.metrics();
  const occupied = usedCells(state);
  const minAcceptable = Math.max(4, Math.floor(targetCells * 0.93));
  const maxAcceptable = targetCells + Math.max(2, Math.floor(state.totalCells * 0.045));

  if (occupied < minAcceptable || occupied > maxAcceptable) return null;
  if (state.pieces.length < 3) return null;
  if (state.pieces.length > maxItems) return null;
  if (!state.supportValid() || !state.stackValid() || !metrics.valid) return null;
  if (metrics.balance < Math.max(balanceMin + 10, 62)) return null;

  const present = new Set(state.pieces.map((piece) => piece.typeId));
  if (introductions.some((def) => !present.has(def.id))) return null;

  const solution: SolutionPiece[] = state.pieces.map((piece) => ({
    typeId: piece.typeId,
    pos: [...piece.pos] as Vec3,
    up: piece.up,
    yaw: piece.yaw,
  }));
  return { solution, manifest: manifestFromPieces(solution), metrics };
}

/**
 * Creates an optional bonus kit for Perfect Load by peeling topmost items from a valid solution.
 * The remaining required solution and the bonus additions are both verified against the board.
 */
export function extractOptionalKit(
  full: GeneratedPacking,
  vehicle: VehicleDef,
  balanceMin: number,
  targetFraction = 0.11,
  keepTypeIds: readonly string[] = [],
): Pick<GeneratedPacking, 'solution' | 'manifest'> & { optionalSolution: SolutionPiece[]; optionalManifest: ManifestEntry[]; target?: number } | null {
  const state = new CargoState(vehicle);
  const uidOf = (piece: SolutionPiece, index: number): string => `opt-${index}-${piece.typeId}`;
  for (let index = 0; index < full.solution.length; index += 1) {
    const piece = full.solution[index];
    if (!state.place({ uid: uidOf(piece, index), ...piece }).ok) return null;
  }
  const fullCells = usedCells(state);
  const targetBonusCells = Math.max(3, Math.ceil(vehicle.grid[0] * vehicle.grid[1] * vehicle.grid[2] * targetFraction));
  const removedIndices = new Set<number>();
  let bonusCells = 0;

  // Highest things first: if a top piece is safe to lift, it makes a good optional bonus.
  const byHeight = state.pieces
    .map((piece, index) => ({ piece, index, y: piece.pos[1], volume: cellVolume(equipmentDef(piece.typeId)) }))
    .sort((a, b) => b.y - a.y || b.volume - a.volume);

  for (const candidate of byHeight) {
    if (bonusCells >= targetBonusCells) break;
    if (keepTypeIds.includes(candidate.piece.typeId)) continue;
    const current = state.pieces.find((piece) => piece.uid === candidate.piece.uid);
    if (!current) continue;
    const savedPieces = state.pieces.map((piece) => ({
      ...piece,
      pos: [...piece.pos] as Vec3,
    }));
    if (!state.remove(candidate.piece.uid)) continue;
    const metrics = state.metrics();
    if (
      state.pieces.length >= 3 &&
      state.supportValid() &&
      state.stackValid() &&
      metrics.valid &&
      metrics.balance >= balanceMin + 4
    ) {
      removedIndices.add(candidate.index);
      bonusCells += candidate.volume;
    } else {
      state.loadPieces(savedPieces);
    }
  }

  if (bonusCells === 0 || removedIndices.size === 0) return null;

  const required: SolutionPiece[] = [];
  const bonus: SolutionPiece[] = [];
  full.solution.forEach((piece, index) => {
    if (removedIndices.has(index)) bonus.push(piece);
    else required.push(piece);
  });

  const requiredState = new CargoState(vehicle);
  for (let index = 0; index < required.length; index += 1) {
    if (!requiredState.place({ uid: `req-${index}`, ...required[index] }).ok) return null;
  }
  for (let index = 0; index < bonus.length; index += 1) {
    if (!requiredState.place({ uid: `bonus-${index}`, ...bonus[index] }).ok) return null;
  }
  if (!requiredState.metrics().valid) return null;

  return {
    solution: required,
    manifest: manifestFromPieces(required),
    optionalSolution: bonus,
    optionalManifest: manifestFromPieces(bonus),
    target: Math.round((fullCells / (vehicle.grid[0] * vehicle.grid[1] * vehicle.grid[2])) * 100),
  };
}
