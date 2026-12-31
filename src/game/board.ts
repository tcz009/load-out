import { equipmentDef, cellVolume } from './equipment';
import { allowedUps, allowedYaws, orientationAllowed, pieceDims } from './orientation';
import type {
  EquipmentDef,
  Metrics,
  PlacedPiece,
  PlacementCheck,
  UpAxis,
  Vec3,
  VehicleDef,
  Yaw,
} from './types';
import { vehicleCells } from './vehicles';

export interface PlacementRequest {
  typeId: string;
  pos: Vec3;
  up: UpAxis;
  yaw: Yaw;
}

export interface SuggestedPlacement extends PlacementRequest {
  balanceAfter: number;
}

// Castor cases can bear weight only in the wheels-down pose.
function stackLimit(def: EquipmentDef, up: UpAxis): number {
  return def.flipStyle === 'castor' && up !== 1 ? 0 : def.topLoadKg;
}

interface SupportShare {
  uid: string;
  share: number;
}

export function balanceFromMoments(
  vehicle: VehicleDef,
  totalWeight: number,
  momentX: number,
  momentZ: number,
): number {
  if (totalWeight <= 0) return 0;
  const cx = momentX / totalWeight;
  const cz = momentZ / totalWeight;
  const dx = (cx - vehicle.grid[0] / 2) / (vehicle.grid[0] / 2);
  const dz = (cz - vehicle.grid[2] / 2) / (vehicle.grid[2] / 2);
  return Math.round(Math.max(0, Math.min(1, 1 - Math.hypot(dx, dz))) * 100);
}

/**
 * Pure-grid cargo board. All collision, support, stacking and balance rules live here so the
 * same logic drives the game, the level generator and the automated tests.
 */
export class CargoState {
  readonly vehicle: VehicleDef;
  readonly W: number;
  readonly H: number;
  readonly D: number;
  pieces: PlacedPiece[] = [];

  private cells: Int16Array;
  private baseLoads = new Map<string, number>();
  private dimsCache = new Map<string, Vec3>();

  constructor(vehicle: VehicleDef) {
    this.vehicle = vehicle;
    [this.W, this.H, this.D] = vehicle.grid;
    this.cells = new Int16Array(this.W * this.H * this.D);
  }

  get totalCells(): number {
    return this.W * this.H * this.D;
  }

  index(x: number, y: number, z: number): number {
    return (y * this.W + x) * this.D + z;
  }

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < this.W && y >= 0 && y < this.H && z >= 0 && z < this.D;
  }

  getCell(x: number, y: number, z: number): string | null {
    if (!this.inBounds(x, y, z)) return null;
    const value = this.cells[this.index(x, y, z)];
    return value === 0 ? null : (this.pieces[value - 1]?.uid ?? null);
  }

  dimsOf(typeId: string, up: UpAxis, yaw: Yaw): Vec3 {
    const key = `${typeId}:${up}:${yaw}`;
    const cached = this.dimsCache.get(key);
    if (cached) return cached;
    const dims = pieceDims(equipmentDef(typeId), up, yaw);
    this.dimsCache.set(key, dims);
    return dims;
  }

  dimsOfPiece(piece: PlacedPiece): Vec3 {
    return this.dimsOf(piece.typeId, piece.up, piece.yaw);
  }

  totalWeight(): number {
    let total = 0;
    for (const piece of this.pieces) total += equipmentDef(piece.typeId).weightKg;
    return total;
  }

  private fillCells(): void {
    this.cells.fill(0);
    for (let i = 0; i < this.pieces.length; i += 1) {
      const piece = this.pieces[i];
      const [w, h, d] = this.dimsOfPiece(piece);
      for (let y = piece.pos[1]; y < piece.pos[1] + h; y += 1) {
        for (let x = piece.pos[0]; x < piece.pos[0] + w; x += 1) {
          for (let z = piece.pos[2]; z < piece.pos[2] + d; z += 1) {
            this.cells[this.index(x, y, z)] = i + 1;
          }
        }
      }
    }
  }

  /** Finds which existing items touch a piece from below, weighted by shared footprint cells. */
  private supportShares(piece: PlacedPiece): SupportShare[] {
    const [w, h, d] = this.dimsOfPiece(piece);
    const y = piece.pos[1];
    if (y === 0) return [];
    const counts = new Map<string, number>();
    for (let z = piece.pos[2]; z < piece.pos[2] + d; z += 1) {
      for (let x = piece.pos[0]; x < piece.pos[0] + w; x += 1) {
        const uid = this.getCell(x, y - 1, z);
        if (uid) counts.set(uid, (counts.get(uid) ?? 0) + 1);
      }
    }
    // Truss can be cross-laid: every touching cell carries a share of its weight,
    // even when the chord bars only meet a support in a small overlap area.
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return total === 0 ? [] : [...counts.entries()].map(([uid, count]) => ({ uid, share: count / total }));
  }

  private recalc(): void {
    this.fillCells();
    this.baseLoads = new Map<string, number>();
    const ordered = [...this.pieces].sort((a, b) => b.pos[1] - a.pos[1]);
    for (const piece of ordered) {
      const def = equipmentDef(piece.typeId);
      const carried = this.baseLoads.get(piece.uid) ?? 0;
      const total = def.weightKg + carried;
      for (const support of this.supportShares(piece)) {
        this.baseLoads.set(support.uid, (this.baseLoads.get(support.uid) ?? 0) + total * support.share);
      }
    }
  }

  loadOn(uid: string): number {
    return this.baseLoads.get(uid) ?? 0;
  }

  /** Every piece rests on the floor or on items from the layer below. */
  supportValid(): boolean {
    for (const piece of this.pieces) {
      const [w, h, d] = this.dimsOfPiece(piece);
      if (piece.pos[0] < 0 || piece.pos[1] < 0 || piece.pos[2] < 0) return false;
      if (piece.pos[0] + w > this.W || piece.pos[1] + h > this.H || piece.pos[2] + d > this.D) return false;
      if (piece.pos[1] === 0) continue;
      let supportedCells = 0;
      for (let z = piece.pos[2]; z < piece.pos[2] + d; z += 1) {
        for (let x = piece.pos[0]; x < piece.pos[0] + w; x += 1) {
          if (this.getCell(x, piece.pos[1] - 1, z)) supportedCells += 1;
        }
      }
      const isTruss = piece.typeId.startsWith('truss_');
      if (supportedCells === 0) return false;
      if (!isTruss && supportedCells < w * d) return false;
    }
    return true;
  }

  /** A lower bound on whether the current state satisfies every stacking limit. */
  stackValid(): boolean {
    for (const piece of this.pieces) {
      const def = equipmentDef(piece.typeId);
      if (this.loadOn(piece.uid) > stackLimit(def, piece.up) + 0.001) return false;
    }
    return true;
  }

  private totalMoment(): { weight: number; x: number; z: number } {
    let weight = 0;
    let x = 0;
    let z = 0;
    for (const piece of this.pieces) {
      const def = equipmentDef(piece.typeId);
      const [w, , d] = this.dimsOfPiece(piece);
      weight += def.weightKg;
      x += def.weightKg * (piece.pos[0] + w / 2);
      z += def.weightKg * (piece.pos[2] + d / 2);
    }
    return { weight, x, z };
  }

  /**
   * Heavy-low / stacker-high cue: share of stacked pieces no heavier than the
   * average kit directly underneath. 100 when nothing is stacked yet.
   */
  stackSense(): number {
    let considered = 0;
    let tidy = 0;
    for (const piece of this.pieces) {
      if (piece.pos[1] === 0) continue;
      const shares = this.supportShares(piece);
      if (shares.length === 0) continue;
      considered += 1;
      let belowKg = 0;
      for (const share of shares) {
        const below = this.pieces.find((candidate) => candidate.uid === share.uid);
        if (below) belowKg += equipmentDef(below.typeId).weightKg * share.share;
      }
      if (equipmentDef(piece.typeId).weightKg <= belowKg + 1e-6) tidy += 1;
    }
    return considered === 0 ? 100 : Math.round((tidy / considered) * 100);
  }

  /**
   * Packed properly: at least half of the end facing the cab, and half of one side, is tight against
   * other kit or the truck itself. Weight plays no part in it.
   */
  isSnug(piece: PlacedPiece): boolean {
    const [w, h, d] = this.dimsOfPiece(piece);
    const [px, py, pz] = piece.pos;
    const taken = (x: number, y: number, z: number): boolean => x < 0 || x >= this.W || z < 0 || this.getCell(x, y, z) !== null;
    let front = 0;
    let left = 0;
    let right = 0;
    for (let y = py; y < py + h; y += 1) {
      for (let x = px; x < px + w; x += 1) if (taken(x, y, pz - 1)) front += 1;
      for (let z = pz; z < pz + d; z += 1) {
        if (taken(px - 1, y, z)) left += 1;
        if (taken(px + w, y, z)) right += 1;
      }
    }
    return front * 2 >= w * h && Math.max(left, right) * 2 >= d * h;
  }

  metrics(): Metrics {
    const moment = this.totalMoment();
    const weight = moment.weight;
    const cx = weight > 0 ? moment.x / weight : this.W / 2;
    const cz = weight > 0 ? moment.z / weight : this.D / 2;
    const balance = balanceFromMoments(this.vehicle, weight, moment.x, moment.z);
    let occupiedCells = 0;
    for (const piece of this.pieces) {
      const [w, h, d] = this.dimsOfPiece(piece);
      occupiedCells += w * h * d;
    }
    const stackOk = this.stackValid();
    const supportOk = this.supportValid();
    const overCapacity = weight > this.vehicle.payloadKg + 0.001;
    const stackSense = this.stackSense();
    return {
      totalWeightKg: weight,
      centre: { x: cx, z: cz },
      balance,
      occupiedCells,
      volumePct: Math.round((occupiedCells / this.totalCells) * 100),
      itemCount: this.pieces.length,
      loadedWeightPct: Math.round((weight / this.vehicle.payloadKg) * 100),
      stackSense,
      valid: stackOk && supportOk && !overCapacity,
      overCapacity,
      failure: overCapacity
        ? 'Over the vehicle payload limit.'
        : !supportOk
          ? 'Something is not supported underneath.'
          : !stackOk
            ? 'Something has too much stacked on top of it.'
            : null,
    };
  }

  private candidateDims(typeId: string, up: UpAxis, yaw: Yaw): Vec3 {
    return this.dimsOf(typeId, up, yaw);
  }

  private candidateSupportShares(typeId: string, pos: Vec3, up: UpAxis, yaw: Yaw): SupportShare[] | null {
    const [w, h, d] = this.candidateDims(typeId, up, yaw);
    if (pos[1] === 0) return [];
    if (pos[1] < 0) return null;
    const counts = new Map<string, number>();
    let unsupported = 0;
    for (let z = pos[2]; z < pos[2] + d; z += 1) {
      for (let x = pos[0]; x < pos[0] + w; x += 1) {
        const uid = this.getCell(x, pos[1] - 1, z);
        if (!uid) { unsupported += 1; continue; }
        counts.set(uid, (counts.get(uid) ?? 0) + 1);
      }
    }
    const isTruss = typeId.startsWith('truss_');
    if (counts.size === 0) return null;
    if (unsupported > 0 && !isTruss) return null;
    const supported = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return [...counts.entries()].map(([uid, count]) => ({ uid, share: count / supported }));
  }

  canPlace(typeId: string, pos: Vec3, up: UpAxis, yaw: Yaw): PlacementCheck {
    const def = equipmentDef(typeId);
    if (!orientationAllowed(def, up, yaw)) {
      return { ok: false, reason: 'That orientation is not allowed for this kit.' };
    }
    const [w, h, d] = this.candidateDims(typeId, up, yaw);
    const [x, y, z] = pos;
    if (x < 0 || y < 0 || z < 0 || x + w > this.W || y + h > this.H || z + d > this.D) {
      return { ok: false, reason: 'Does not fit inside the load bed.' };
    }
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) {
        for (let zz = z; zz < z + d; zz += 1) {
          if (this.getCell(xx, yy, zz)) return { ok: false, reason: 'That spot is already occupied.' };
        }
      }
    }
    const supports = this.candidateSupportShares(typeId, pos, up, yaw);
    if (supports === null) return { ok: false, reason: 'Needs a solid surface underneath.' };
    for (const support of supports) {
      const below = this.pieces.find((candidate) => candidate.uid === support.uid);
      if (!below) continue;
      const belowDef = equipmentDef(below.typeId);
      if (belowDef.fragile && belowDef.topLoadKg === 0) {
        return { ok: false, reason: `${belowDef.short} is fragile. Nothing goes on top.`, overload: below.uid };
      }
      if (belowDef.flipStyle !== 'castor') continue;
      if (below.up === 3) {
        return { ok: false, reason: 'Wheels-up cases go on top. Nothing stacks on them — flip it flat first.' };
      }
      if (below.up !== 1) {
        return { ok: false, reason: 'It is on its side. Flip the base case flat, wheels down and locked, before stacking on it.' };
      }
    }
    if (this.totalWeight() + def.weightKg > this.vehicle.payloadKg + 0.001) {
      return { ok: false, reason: 'That would take the truck over its payload.' };
    }

    // Add the candidate's weight to the static load graph and check every item it rests on.
    const extra = new Map<string, number>();
    for (const support of supports) extra.set(support.uid, (extra.get(support.uid) ?? 0) + def.weightKg * support.share);
    const ordered = [...this.pieces].sort((a, b) => b.pos[1] - a.pos[1]);
    for (const piece of ordered) {
      const added = extra.get(piece.uid) ?? 0;
      if (added <= 0) continue;
      for (const support of this.supportShares(piece)) {
        extra.set(support.uid, (extra.get(support.uid) ?? 0) + added * support.share);
      }
    }
    for (const piece of this.pieces) {
      const pieceDef = equipmentDef(piece.typeId);
      const load = this.loadOn(piece.uid) + (extra.get(piece.uid) ?? 0);
      if (load > stackLimit(pieceDef, piece.up) + 0.001) {
        return {
          ok: false,
          reason: `${pieceDef.short} cannot take that much on top.`,
          overload: piece.uid,
        };
      }
    }
    return { ok: true, reason: 'Nice fit.' };
  }

  place(piece: PlacedPiece): PlacementCheck {
    if (this.pieces.some((existing) => existing.uid === piece.uid)) {
      return { ok: false, reason: 'Duplicate piece id.' };
    }
    const check = this.canPlace(piece.typeId, piece.pos, piece.up, piece.yaw);
    if (!check.ok) return check;
    this.pieces.push(piece);
    this.recalc();
    return check;
  }

  remove(uid: string): boolean {
    const index = this.pieces.findIndex((piece) => piece.uid === uid);
    if (index < 0) return false;
    const supportedBefore = this.supportValid();
    const [removed] = this.pieces.splice(index, 1);
    this.recalc();
    if (supportedBefore && !this.supportValid()) {
      this.pieces.splice(index, 0, removed);
      this.recalc();
      return false;
    }
    return true;
  }

  clear(): void {
    this.pieces = [];
    this.recalc();
  }

  loadPieces(pieces: PlacedPiece[]): void {
    this.pieces = pieces.map((piece) => ({
      uid: piece.uid,
      typeId: piece.typeId,
      pos: [...piece.pos] as Vec3,
      up: piece.up,
      yaw: piece.yaw,
    }));
    this.recalc();
  }

  clone(): CargoState {
    const copy = new CargoState(this.vehicle);
    copy.loadPieces(this.pieces);
    return copy;
  }

  private balanceWith(typeId: string, pos: Vec3, up: UpAxis, yaw: Yaw): number {
    const def = equipmentDef(typeId);
    const [w, , d] = this.dimsOf(typeId, up, yaw);
    const base = this.totalMoment();
    return balanceFromMoments(
      this.vehicle,
      base.weight + def.weightKg,
      base.x + def.weightKg * (pos[0] + w / 2),
      base.z + def.weightKg * (pos[2] + d / 2),
    );
  }

  private positionsForDims(dims: Vec3): Vec3[] {
    const [w, h, d] = dims;
    const positions: Vec3[] = [];
    for (let y = 0; y <= this.H - h; y += 1) {
      for (let z = 0; z <= this.D - d; z += 1) {
        for (let x = 0; x <= this.W - w; x += 1) positions.push([x, y, z]);
      }
    }
    return positions;
  }

  /** Best effective placement for an item, preferring the chosen orientation then others. */
  findBestPlacement(typeId: string, preferred?: { up?: UpAxis; yaw?: Yaw }, snugBonus = 0): SuggestedPlacement | null {
    const def = equipmentDef(typeId);
    const ups = preferred?.up !== undefined && allowedUps(def).includes(preferred.up) ? [preferred.up, ...allowedUps(def).filter((u) => u !== preferred.up)] : allowedUps(def);
    const yaws = preferred?.yaw !== undefined && allowedYaws(def).includes(preferred.yaw) ? [preferred.yaw, ...allowedYaws(def).filter((y) => y !== preferred.yaw)] : allowedYaws(def);
    let best: SuggestedPlacement | null = null;
    let bestScore = -Infinity;
    const seenDims = new Set<string>();
    for (const up of ups) {
      for (const yaw of yaws) {
        const dims = this.dimsOf(typeId, up, yaw);
        // Flip cases need all three poses considered even when their footprints match.
        const dimKey = def.rotation === 'flip' ? `${up}:${yaw}:${dims.join('x')}` : dims.join('x');
        if (seenDims.has(dimKey) && (best === null || up !== preferred?.up || yaw !== preferred?.yaw)) {
          // Only skip duplicate shape extents after we have considered the preferred one.
          if (!(up === preferred?.up && yaw === preferred?.yaw)) continue;
        }
        seenDims.add(dimKey);
        for (const pos of this.positionsForDims(dims)) {
          const check = this.canPlace(typeId, pos, up, yaw);
          if (!check.ok) continue;
          const balanceAfter = this.balanceWith(typeId, pos, up, yaw);
          const centrePenalty = Math.abs(pos[0] + dims[0] / 2 - this.W / 2) + Math.abs(pos[2] + dims[2] / 2 - this.D / 2) * 0.55;
          const preferUp = up === preferred?.up ? 20 : 0;
          const preferYaw = yaw === preferred?.yaw ? 8 : 0;
          const poseBonus = def.rotation === 'flip' && preferred?.up === undefined
            ? def.flipStyle === 'deck'
              ? (up === 1 ? 30 : 0)
              : (pos[1] === 0 ? (up === 0 ? 30 + (yaw === 3 ? 15 : 0) : 0) : (up === 3 ? 30 : 0))
            : 0;
          const score = balanceAfter * 1.8 + preferUp + preferYaw + poseBonus - pos[1] * 2.5 - centrePenalty * 0.25
            + (snugBonus > 0 && this.isSnug({ uid: '', typeId, pos, up, yaw }) ? snugBonus : 0);
          if (score > bestScore) {
            bestScore = score;
            best = { typeId, pos, up, yaw, balanceAfter };
          }
        }
      }
    }
    return best;
  }
}

export function pieceAtCursor(state: CargoState, hit: { point: Vec3; uid?: string | null }, typeId: string, up: UpAxis, yaw: Yaw): { pos: Vec3; layer: number } {
  const [w, h, d] = state.dimsOf(typeId, up, yaw);
  if (hit.uid) {
    const hitPiece = state.pieces.find((piece) => piece.uid === hit.uid);
    if (hitPiece) {
      const hpDims = state.dimsOfPiece(hitPiece);
      const layer = hitPiece.pos[1] + hpDims[1];
      const pos: Vec3 = [
        Math.max(0, Math.min(state.W - w, Math.round(hit.point[0] - w / 2))),
        layer,
        Math.max(0, Math.min(state.D - d, Math.round(hit.point[2] - d / 2))),
      ];
      return { pos, layer };
    }
  }
  const layer = 0;
  const pos: Vec3 = [
    Math.max(0, Math.min(state.W - w, Math.round(hit.point[0] - w / 2))),
    layer,
    Math.max(0, Math.min(state.D - d, Math.round(hit.point[2] - d / 2))),
  ];
  return { pos, layer };
}

export function stateVolumePct(state: CargoState): number {
  let used = 0;
  for (const piece of state.pieces) used += cellVolume(equipmentDef(piece.typeId));
  return Math.round((used / vehicleCells(state.vehicle)) * 100);
}

export function dimsLabel(dims: Vec3): string {
  return `${dims[0]}×${dims[1]}×${dims[2]}`;
}

export function itemCentre(piece: PlacedPiece, dims: Vec3): { x: number; y: number; z: number } {
  return { x: piece.pos[0] + dims[0] / 2, y: piece.pos[1] + dims[1] / 2, z: piece.pos[2] + dims[2] / 2 };
}
