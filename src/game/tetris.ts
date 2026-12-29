import { CargoState } from './board';
import { tetrisMilestoneStars } from './tetris-milestones';
import { EQUIPMENT, EQUIPMENT_BY_ID, cellVolume, equipmentDef } from './equipment';
import { allowedUps, allowedYaws, orientationAllowed, orientationOptions } from './orientation';
import { makeRng, type Rng } from './rng';
import type { GhostInfo, ManifestRow, SelectedKit, SessionStatus } from './session';
import type { EquipmentDef, LevelDef, PlacedPiece, RunResult, UpAxis, Vec3, VehicleDef, Yaw, LocationId } from './types';
import { VEHICLE_BY_ID } from './vehicles';
import { LOCATIONS } from './locations';

export interface TetrisOptions {
  vehicleId: string;
  locationId: LocationId;
  unlockLevel: number;
  seed?: string | number;
}

interface TetrisSnapshot {
  pieces: PlacedPiece[];
  queue: string[];
  moves: number;
  itemsPlaced: number;
  score: number;
  wave: number;
}

export interface TetrisCheckpoint {
  kind: 'tetris';
  version: 1;
  options: Required<TetrisOptions>;
  snapshot: TetrisSnapshot;
  history: TetrisSnapshot[];
  selected: SelectedKit | null;
  elapsedMs: number;
  uidCounter: number;
  drawn: number;
  hints: number;
}

// Keep snapshots small enough for synchronous browser persistence. Normal
// active loads can still undo older actions before closing the game.
const CHECKPOINT_UNDO_LIMIT = 64;
const MAX_CHECKPOINT_COUNT = 1_000_000;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function intBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function knownKit(value: unknown, vehicle: VehicleDef): value is string {
  return typeof value === 'string' && Object.hasOwn(EQUIPMENT_BY_ID, value)
    && equipmentDef(value).unlockAt <= 100 && fitsVehicle(equipmentDef(value), vehicle);
}

function readTetrisSnapshot(raw: unknown, vehicle: VehicleDef, uidCounter: number): TetrisSnapshot | null {
  const board = new CargoState(vehicle);
  if (!record(raw) || !Array.isArray(raw.pieces) || !Array.isArray(raw.queue)
      || raw.pieces.length > board.totalCells || raw.queue.length === 0
      || raw.queue.length + raw.pieces.length > board.totalCells + 3
      || !intBetween(raw.moves, raw.pieces.length, uidCounter)
      || raw.itemsPlaced !== raw.pieces.length
      || raw.wave !== Math.floor(raw.pieces.length / 3) + 1) return null;

  let score = 0;
  for (const item of raw.pieces) {
    if (!record(item) || typeof item.uid !== 'string' || !/^tetris-(0|[1-9][0-9]*)$/.test(item.uid)
        || !intBetween(Number(item.uid.slice(7)), 0, uidCounter - 1)
        || !knownKit(item.typeId, vehicle)
        || !Array.isArray(item.pos) || item.pos.length !== 3
        || !item.pos.every((value, axis) => intBetween(value, 0, vehicle.grid[axis] - 1))
        || !intBetween(item.up, 0, 3) || !intBetween(item.yaw, 0, 3)) return null;
    const piece: PlacedPiece = {
      uid: item.uid,
      typeId: item.typeId,
      pos: [...item.pos] as Vec3,
      up: item.up as UpAxis,
      yaw: item.yaw as Yaw,
    };
    if (!board.place(piece).ok) return null;
    score += Math.round(60 + cellVolume(equipmentDef(piece.typeId)) * 18);
  }
  if (raw.score !== score || !raw.queue.every((typeId) => knownKit(typeId, vehicle))) return null;
  return {
    pieces: deepCopyPieces(board.pieces), queue: [...raw.queue], moves: raw.moves,
    itemsPlaced: board.pieces.length, score, wave: Math.floor(board.pieces.length / 3) + 1,
  };
}

function readTetrisSelection(raw: unknown, queue: string[], vehicle: VehicleDef): SelectedKit | undefined {
  if (!record(raw) || typeof raw.typeId !== 'string' || !queue.includes(raw.typeId)
      || !intBetween(raw.up, 0, 3) || !intBetween(raw.yaw, 0, 3)
      || !orientationAllowed(equipmentDef(raw.typeId), raw.up as UpAxis, raw.yaw as Yaw)) return undefined;
  if (raw.pos !== null && (!Array.isArray(raw.pos) || raw.pos.length !== 3
      || !raw.pos.every((value, axis) => intBetween(value, 0, vehicle.grid[axis] - 1)))) return undefined;
  return { typeId: raw.typeId, up: raw.up as UpAxis, yaw: raw.yaw as Yaw, pos: raw.pos === null ? null : [...raw.pos] as Vec3 };
}

function deepCopyPieces(pieces: readonly PlacedPiece[]): PlacedPiece[] {
  return pieces.map((piece) => ({ ...piece, pos: [...piece.pos] as Vec3 }));
}

function makeTetrisLevel(vehicle: VehicleDef, locationId: LocationId): LevelDef {
  return {
    id: 'TETRIS',
    number: 0,
    title: 'Load of Blocks',
    client: 'Cockney Events Co.',
    brief: 'Endless incoming equipment. Keep loading until the queue no longer fits.',
    vehicleId: vehicle.id,
    location: locationId,
    manifest: [],
    parTime: 999,
    timeLimit: 999,
    balanceMin: 0,
    solution: [],
  };
}

function fitsVehicle(def: EquipmentDef, vehicle: VehicleDef): boolean {
  return orientationOptions(def).some(
    (option) => option.dims[0] <= vehicle.grid[0] && option.dims[1] <= vehicle.grid[1] && option.dims[2] <= vehicle.grid[2],
  );
}

/**
 * Truck Tetris: a three-slot hand that refills from an endless weighted pool. There is no
 * manifest to finish; the run ends when none of the incoming kit can legally go in the truck.
 */
export class TetrisSession {
  readonly mode = 'tetris' as const;
  readonly state: CargoState;
  readonly level: LevelDef;
  readonly vehicle: VehicleDef;
  readonly initialUnlockLevel: number;
  readonly seed: string | number;

  status: SessionStatus = 'playing';
  selected: SelectedKit | null = null;
  moves = 0;
  hints = 0;
  result: RunResult | null = null;
  queue: string[] = [];
  itemsPlaced = 0;
  score = 0;
  wave = 1;

  private rng: Rng;
  private history: TetrisSnapshot[] = [];
  private uidCounter = 0;
  private drawn = 0;

  private accumulatedMs = 0;
  private runningSince: number | null;
  private finalElapsedSec: number | null = null;

  constructor(options: TetrisOptions, now = Date.now()) {
    this.seed = options.seed ?? Date.now();
    this.rng = makeRng(this.seed);
    this.vehicle = VEHICLE_BY_ID[options.vehicleId];
    this.initialUnlockLevel = options.unlockLevel;
    this.level = makeTetrisLevel(this.vehicle, options.locationId);
    this.state = new CargoState(this.vehicle);
    this.runningSince = now;
    this.fillQueue();
  }

  /** JSON-safe live run for the home-screen Resume Shift action. */
  checkpoint(now = Date.now()): TetrisCheckpoint | null {
    if (this.status !== 'playing') return null;
    const selected = this.selected;
    return {
      kind: 'tetris', version: 1,
      options: {
        vehicleId: this.vehicle.id,
        locationId: this.level.location,
        unlockLevel: this.initialUnlockLevel,
        seed: this.seed,
      },
      snapshot: this.snapshot(),
      history: this.history.slice(-CHECKPOINT_UNDO_LIMIT).map((entry) => ({
        ...entry, pieces: deepCopyPieces(entry.pieces), queue: [...entry.queue],
      })),
      selected: selected ? { ...selected, pos: selected.pos ? [...selected.pos] as Vec3 : null } : null,
      elapsedMs: Math.round(this.getElapsedSec(now) * 1000),
      uidCounter: this.uidCounter,
      drawn: this.drawn,
      hints: this.hints,
    };
  }

  /** Restore exact placements and future draws. Time away never counts toward the shift. */
  static fromCheckpoint(raw: unknown, now = Date.now()): TetrisSession | null {
    if (!record(raw) || raw.kind !== 'tetris' || raw.version !== 1 || !record(raw.options)) return null;
    const { vehicleId, locationId, unlockLevel, seed } = raw.options;
    const location = LOCATIONS.find((candidate) => candidate.id === locationId);
    if (typeof vehicleId !== 'string' || !Object.hasOwn(VEHICLE_BY_ID, vehicleId) || !location
        || !intBetween(unlockLevel, 1, 100)
        || !(typeof seed === 'string' && seed.length <= 256 || typeof seed === 'number' && Number.isSafeInteger(seed))
        || !intBetween(raw.drawn, 3, MAX_CHECKPOINT_COUNT) || !intBetween(raw.uidCounter, 0, MAX_CHECKPOINT_COUNT)
        || !intBetween(raw.hints, 0, MAX_CHECKPOINT_COUNT) || !intBetween(raw.elapsedMs, 0, Number.MAX_SAFE_INTEGER)
        || !Array.isArray(raw.history) || raw.history.length > CHECKPOINT_UNDO_LIMIT) return null;

    const vehicle = VEHICLE_BY_ID[vehicleId];
    const snapshot = readTetrisSnapshot(raw.snapshot, vehicle, raw.uidCounter);
    if (!snapshot) return null;
    const history: TetrisSnapshot[] = [];
    for (const entry of raw.history) {
      const before = readTetrisSnapshot(entry, vehicle, raw.uidCounter);
      if (!before) return null;
      history.push(before);
    }
    const selected = raw.selected === null ? null : readTetrisSelection(raw.selected, snapshot.queue, vehicle);
    if (selected === undefined) return null;

    const session = new TetrisSession({ vehicleId, locationId: location.id, unlockLevel, seed }, now);
    session.state.loadPieces(snapshot.pieces);
    session.queue = snapshot.queue;
    session.moves = snapshot.moves;
    session.itemsPlaced = snapshot.itemsPlaced;
    session.score = snapshot.score;
    session.wave = snapshot.wave;
    session.selected = selected;
    session.history = history;
    session.uidCounter = raw.uidCounter;
    session.drawn = raw.drawn;
    session.hints = raw.hints;
    session.accumulatedMs = raw.elapsedMs;
    session.runningSince = null;
    // Each successful draw consumes exactly one sample, even when a duplicate
    // is replaced. Undo did not roll back the RNG in the original game.
    session.rng = makeRng(seed);
    for (let i = 0; i < raw.drawn; i += 1) session.rng.next();
    return session;
  }

  get availableUnlockLevel(): number {
    return Math.min(100, Math.max(1, this.initialUnlockLevel) + Math.floor(this.itemsPlaced / 4));
  }

  private pool(): EquipmentDef[] {
    return EQUIPMENT.filter((def) => def.unlockAt <= this.availableUnlockLevel && fitsVehicle(def, this.vehicle));
  }

  private drawType(): string | null {
    const pool = this.pool();
    if (pool.length === 0) return null;
    // Bias slightly towards larger pieces so the truck fills with satisfying shapes, not dust.
    const weights = pool.map((def) => Math.pow(cellVolume(def), 0.55));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = this.rng.next() * total;
    let chosen = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i += 1) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = pool[i];
        break;
      }
    }
    if (this.queue.length >= 2 && this.queue.every((typeId) => typeId === chosen.id) && pool.length > 1) {
      chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
    }
    return chosen.id;
  }

  private fillQueue(): void {
    let guard = 0;
    while (this.queue.length < 3 && guard < 10) {
      guard += 1;
      const type = this.drawType();
      if (!type) break;
      this.queue.push(type);
      this.drawn += 1;
    }
    this.wave = Math.max(1, Math.floor(this.itemsPlaced / 3) + 1);
  }

  private deltas(typeId: string, up: UpAxis, yaw: Yaw): Vec3 {
    const [w, h, d] = this.state.dimsOf(typeId, up, yaw);
    return [w, h, d];
  }

  // ----- Time -----------------------------------------------------------------

  getElapsedSec(now = Date.now()): number {
    if (this.finalElapsedSec !== null) return this.finalElapsedSec;
    return (this.accumulatedMs + (this.runningSince !== null ? Math.max(0, now - this.runningSince) : 0)) / 1000;
  }

  pause(now = Date.now()): void {
    if (this.status !== 'playing' || this.runningSince === null) return;
    this.accumulatedMs += Math.max(0, now - this.runningSince);
    this.runningSince = null;
  }

  resume(now = Date.now()): void {
    if (this.status !== 'playing' || this.runningSince !== null) return;
    this.runningSince = now;
  }

  get paused(): boolean {
    return this.status === 'playing' && this.runningSince === null;
  }

  update(_now = Date.now()): boolean {
    // Truck Tetris has no countdown. The run ends on packing deadlock, not the clock.
    return false;
  }

  // ----- Queue / counts --------------------------------------------------------

  selectableCount(typeId: string): number {
    if (this.status !== 'playing') return 0;
    let count = 0;
    for (const queued of this.queue) if (queued === typeId) count += 1;
    return count;
  }

  manifestRows(): ManifestRow[] {
    const counts = new Map<string, number>();
    for (const typeId of this.queue) counts.set(typeId, (counts.get(typeId) ?? 0) + 1);
    return [...counts.entries()].map(([typeId, pending]) => ({
      typeId,
      name: equipmentDef(typeId).name,
      required: 0,
      optional: 0,
      placed: 0,
      pending,
      hidden: 0,
    }));
  }

  hiddenCountFor(_typeId: string): number {
    return 0;
  }

  requiredComplete(): boolean {
    return false;
  }

  requiredRemainingTotal(): number {
    return 0;
  }

  // ----- Selection and ghost ---------------------------------------------------

  private ghostCheck(): { ok: boolean; reason: string } {
    if (!this.selected || !this.selected.pos) return { ok: false, reason: 'No spot selected.' };
    const check = this.state.canPlace(this.selected.typeId, this.selected.pos, this.selected.up, this.selected.yaw);
    return { ok: check.ok, reason: check.reason };
  }

  getGhost(): GhostInfo | null {
    if (!this.selected || !this.selected.pos) return null;
    const check = this.ghostCheck();
    return { pos: [...this.selected.pos] as Vec3, up: this.selected.up, yaw: this.selected.yaw, ...check };
  }

  selectType(typeId: string): boolean {
    if (this.status !== 'playing' || this.selectableCount(typeId) <= 0) return false;
    const suggestion = this.state.findBestPlacement(typeId);
    this.selected = {
      typeId,
      up: suggestion?.up ?? 1,
      yaw: suggestion?.yaw ?? 0,
      pos: suggestion ? ([...suggestion.pos] as Vec3) : null,
    };
    return true;
  }

  clearSelection(): void {
    this.selected = null;
  }

  moveGhost(pos: Vec3): void {
    if (!this.selected || this.status !== 'playing') return;
    this.selected.pos = [
      Math.max(0, Math.min(this.state.W - 1, pos[0])),
      Math.max(0, Math.min(this.state.H - 1, pos[1])),
      Math.max(0, Math.min(this.state.D - 1, pos[2])),
    ];
  }

  rotateSelected(): boolean {
    if (!this.selected || this.status !== 'playing') return false;
    const def = equipmentDef(this.selected.typeId);
    const allowed = allowedYaws(def);
    if (allowed.length <= 1) return false;
    const index = allowed.indexOf(this.selected.yaw);
    this.selected.yaw = allowed[(index + 1) % allowed.length];
    if (this.selected.pos === null) {
      const suggestion = this.state.findBestPlacement(this.selected.typeId, { up: this.selected.up, yaw: this.selected.yaw });
      if (suggestion) {
        this.selected.pos = [...suggestion.pos] as Vec3;
        this.selected.up = suggestion.up;
        this.selected.yaw = suggestion.yaw;
      }
    }
    return true;
  }

  tipSelected(): boolean {
    if (!this.selected || this.status !== 'playing') return false;
    const def = equipmentDef(this.selected.typeId);
    const allowed = allowedUps(def);
    if (allowed.length <= 1) return false;
    const index = allowed.indexOf(this.selected.up);
    this.selected.up = allowed[(index + 1) % allowed.length];
    if (this.selected.pos === null) {
      const suggestion = this.state.findBestPlacement(this.selected.typeId, { up: this.selected.up, yaw: this.selected.yaw });
      if (suggestion) {
        this.selected.pos = [...suggestion.pos] as Vec3;
        this.selected.up = suggestion.up;
        this.selected.yaw = suggestion.yaw;
      }
    }
    return true;
  }

  private snapshot(): TetrisSnapshot {
    return {
      pieces: deepCopyPieces(this.state.pieces),
      queue: [...this.queue],
      moves: this.moves,
      itemsPlaced: this.itemsPlaced,
      score: this.score,
      wave: this.wave,
    };
  }

  placeSelected(_now = Date.now()): { ok: boolean; reason: string } {
    if (this.status !== 'playing') return { ok: false, reason: 'This shift is already over.' };
    if (!this.selected || !this.selected.pos) return { ok: false, reason: 'Pick a kit item first.' };
    if (this.selectableCount(this.selected.typeId) <= 0) return { ok: false, reason: 'That piece is not in the queue.' };
    const { typeId, pos, up, yaw } = this.selected;
    const check = this.state.canPlace(typeId, pos, up, yaw);
    if (!check.ok) return { ok: false, reason: check.reason };
    const before = this.snapshot();
    this.history.push(before);
    const piece: PlacedPiece = { uid: `tetris-${this.uidCounter}`, typeId, pos: [...pos] as Vec3, up, yaw };
    this.uidCounter += 1;
    const placed = this.state.place(piece);
    if (!placed.ok) {
      this.history.pop();
      return { ok: false, reason: placed.reason };
    }
    const index = this.queue.indexOf(typeId);
    if (index >= 0) this.queue.splice(index, 1);
    this.moves += 1;
    this.itemsPlaced += 1;
    this.score += Math.round(60 + cellVolume(equipmentDef(typeId)) * 18);
    this.selected = null;
    this.fillQueue();
    this.checkStuck();
    return { ok: true, reason: placed.reason };
  }

  pickup(uid: string): boolean {
    if (this.status !== 'playing') return false;
    const piece = this.state.pieces.find((candidate) => candidate.uid === uid);
    if (!piece) return false;
    this.history.push(this.snapshot());
    const selected: SelectedKit = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] as Vec3 };
    if (!this.state.remove(uid)) {
      this.history.pop();
      return false;
    }
    this.selected = selected;
    this.queue.unshift(piece.typeId);
    const points = Math.round(60 + cellVolume(equipmentDef(piece.typeId)) * 18);
    this.score = Math.max(0, this.score - points);
    this.itemsPlaced = Math.max(0, this.itemsPlaced - 1);
    this.wave = Math.max(1, Math.floor(this.itemsPlaced / 3) + 1);
    return true;
  }

  canUndo(): boolean {
    return this.history.length > 0 && this.status === 'playing';
  }

  undo(): boolean {
    if (!this.canUndo()) return false;
    const snapshot = this.history.pop();
    if (!snapshot) return false;
    this.state.loadPieces(snapshot.pieces);
    this.queue = [...snapshot.queue];
    this.moves = snapshot.moves;
    this.itemsPlaced = snapshot.itemsPlaced;
    this.score = snapshot.score;
    this.wave = snapshot.wave;
    this.selected = null;
    this.result = null;
    this.status = 'playing';
    return true;
  }

  useHint(): boolean {
    if (this.status !== 'playing') return false;
    const types = this.selected ? [this.selected.typeId] : [];
    for (const typeId of new Set(this.queue)) if (!types.includes(typeId)) types.push(typeId);
    for (const typeId of types) {
      if (this.selectableCount(typeId) <= 0) continue;
      const suggestion = this.state.findBestPlacement(typeId);
      if (suggestion) {
        this.selected = { typeId, up: suggestion.up, yaw: suggestion.yaw, pos: [...suggestion.pos] as Vec3 };
        this.hints += 1;
        return true;
      }
    }
    return false;
  }

  private checkStuck(): void {
    if (this.status !== 'playing') return;
    for (const typeId of new Set(this.queue)) {
      if (this.state.findBestPlacement(typeId)) return;
    }
    this.finishRun();
  }

  finishRun(now = Date.now()): RunResult | null {
    if (this.result) return this.result;
    if (this.status !== 'playing') return this.result;
    const elapsed = this.getElapsedSec(now);
    this.accumulatedMs = elapsed * 1000;
    this.runningSince = null;
    this.finalElapsedSec = elapsed;
    this.status = 'complete';
    this.selected = null;
    const metrics = this.state.metrics();
    const stars = tetrisMilestoneStars(this.itemsPlaced);
    this.result = {
      levelId: 'TETRIS',
      mode: 'tetris',
      stars,
      timeSec: Math.round(elapsed * 10) / 10,
      moves: this.moves,
      hints: this.hints,
      restarts: 0,
      volumePct: metrics.volumePct,
      balance: metrics.balance,
      score: this.score,
      secured: false,
      completedAt: now,
    };
    return this.result;
  }

  metrics() {
    return this.state.metrics();
  }

  getDebugState() {
    return {
      status: this.status,
      mode: this.mode,
      levelId: 'TETRIS',
      selected: this.selected ? { ...this.selected, pos: this.selected.pos ? [...this.selected.pos] : null } : null,
      ghost: this.getGhost(),
      placed: deepCopyPieces(this.state.pieces),
      rows: this.manifestRows(),
      moves: this.moves,
      hints: this.hints,
      elapsedSec: this.getElapsedSec(),
      timeLeftSec: null,
      metrics: this.metrics(),
      send: { ok: false, reason: 'Load of Blocks ends when no incoming item fits.' },
      result: this.result,
      queue: [...this.queue],
      itemsPlaced: this.itemsPlaced,
      score: this.score,
      wave: this.wave,
    };
  }
}
