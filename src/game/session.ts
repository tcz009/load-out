import { CargoState } from './board';
import { equipmentDef, EQUIPMENT, cellVolume } from './equipment';
import { starBalanceTarget } from './levels/chapter-bosses';
import { nextUp, nextYaw, orientationAllowed, pieceDims } from './orientation';
import type {
  GameMode,
  LevelDef,
  ManifestEntry,
  PlacedPiece,
  RunResult,
  UpAxis,
  VehicleDef,
  Vec3,
  Yaw,
} from './types';
import { vehicleDef } from './vehicles';

export type SessionStatus = 'playing' | 'complete' | 'failed';

export interface SessionOptions {
  mode: GameMode;
  level: LevelDef;
  /** Include the optional bonus kit (Perfect Load only). */
  includeOptional?: boolean;
  /** Countdown in seconds. Omit for untimed modes. */
  timeLimitSec?: number | null;
  /** For Daily Shift, remembered on the result. */
  dateKey?: string;
  /** For Festival Chaos, the job index within the run. */
  stageIndex?: number;
  stageTotal?: number;
}

export interface SelectedKit {
  typeId: string;
  up: UpAxis;
  yaw: Yaw;
  pos: Vec3 | null;
}

export interface GhostInfo {
  pos: Vec3;
  up: UpAxis;
  yaw: Yaw;
  ok: boolean;
  reason: string;
}

export interface HintNudge {
  typeId: string;
  message: string;
}

export interface SendCheck {
  ok: boolean;
  reason: string;
}

export interface ManifestRow {
  typeId: string;
  name: string;
  required: number;
  optional: number;
  placed: number;
  pending: number;
  hidden: number;
}

interface UndoSnapshot {
  /** Legacy single-vehicle snapshot. Kept for old saved shifts. */
  pieces: PlacedPiece[];
  /** All vehicles in fleet order. Present on snapshots written by split-load sessions. */
  vehiclePieces?: PlacedPiece[][];
  moves: number;
}

export interface LevelCheckpoint {
  kind: 'level';
  version: 1;
  elapsedMs: number;
  pieces: PlacedPiece[];
  vehiclePieces?: PlacedPiece[][];
  activeVehicle?: number;
  history: UndoSnapshot[];
  moves: number;
  hints: number;
  uidCounter: number;
  selected: SelectedKit | null;
  pickedUpUid: string | null;
  surpriseRevealed: boolean;
}

const UNDO_LIMIT = 140;
/** Tidy percentage for the second star. Measured: packing from the cab end scores 69 to 100. */
export const TIDY_TARGET = 70;
/**
 * How far the suggested spot leans towards a snug one, so accepting the outline builds a tidy load.
 * Measured on 112 jobs, big kit first: 94 of 97 finished loads are tidy, against 59 of 94 without it.
 */
const SNUG_SUGGESTION = 45;
const validCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1_000_000;

function countsFromManifest(manifest: readonly ManifestEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of manifest) counts[entry.typeId] = (counts[entry.typeId] ?? 0) + entry.count;
  return counts;
}

function copyPieces(pieces: readonly PlacedPiece[]): PlacedPiece[] {
  return pieces.map((piece) => ({
    uid: piece.uid,
    typeId: piece.typeId,
    pos: [...piece.pos] as Vec3,
    up: piece.up,
    yaw: piece.yaw,
  }));
}

export class LevelSession {
  readonly mode: GameMode;
  readonly level: LevelDef;
  readonly vehicleIds: readonly string[];
  readonly includeOptional: boolean;
  readonly timeLimitSec: number | null;
  readonly dateKey?: string;
  readonly stageIndex?: number;
  readonly stageTotal?: number;

  status: SessionStatus = 'playing';
  selected: SelectedKit | null = null;
  moves = 0;
  hints = 0;
  result: RunResult | null = null;

  readonly requiredCounts: Record<string, number>;
  readonly optionalCounts: Record<string, number>;
  readonly allowedCounts: Record<string, number>;
  readonly requiredTotal: number;

  private readonly fleetVehicles: readonly string[];
  private readonly vehicleStates: CargoState[];
  private activeVehicleIndex = 0;

  private history: UndoSnapshot[] = [];
  private uidCounter = 0;
  private pickedUpUid: string | null = null;
  private revealedType: string | null = null;
  private surpriseRevealed = false;
  private revealedEvent: string | null = null;
  private timeLimitFailure = false;

  private accumulatedMs = 0;
  private runningSince: number | null;
  private finalElapsedSec: number | null = null;

  constructor(options: SessionOptions, now = Date.now()) {
    this.mode = options.mode;
    this.level = options.level;
    this.includeOptional = Boolean(options.includeOptional && options.level.optionalManifest?.length);
    this.timeLimitSec = options.timeLimitSec ?? null;
    this.dateKey = options.dateKey;
    this.stageIndex = options.stageIndex;
    this.stageTotal = options.stageTotal;
    this.fleetVehicles = this.level.vehicleIds?.length === 2
      ? [this.level.vehicleIds[0], this.level.vehicleIds[1]]
      : [this.level.vehicleId];
    this.vehicleIds = this.fleetVehicles;
    this.vehicleStates = this.fleetVehicles.map((id) => new CargoState(vehicleDef(id)));
    this.requiredCounts = countsFromManifest(this.level.manifest);
    this.optionalCounts = countsFromManifest(this.includeOptional ? (this.level.optionalManifest ?? []) : []);
    this.allowedCounts = { ...this.requiredCounts };
    for (const [typeId, count] of Object.entries(this.optionalCounts)) {
      this.allowedCounts[typeId] = (this.allowedCounts[typeId] ?? 0) + count;
    }
    this.requiredTotal = Object.values(this.requiredCounts).reduce((sum, count) => sum + count, 0);
    this.runningSince = now;
  }

  /** The CargoState for the vehicle tab currently being viewed. */
  get state(): CargoState {
    return this.vehicleStates[this.activeVehicleIndex];
  }

  get vehicle(): VehicleDef {
    return vehicleDef(this.fleetVehicles[this.activeVehicleIndex]);
  }

  get vehicleId(): string {
    return this.fleetVehicles[this.activeVehicleIndex];
  }

  get activeVehicle(): number {
    return this.activeVehicleIndex;
  }

  get isSplit(): boolean {
    return this.vehicleStates.length > 1;
  }

  /** Read-only access for the UI/debug summaries and tests. */
  vehicleState(index: number): CargoState | null {
    return this.vehicleStates[index] ?? null;
  }

  /**
   * Switch the active vehicle. A live selection follows the player: it is
   * re-suggested on the new vehicle or shown as having no legal spot.
   */
  setActiveVehicle(index: number): boolean {
    if (this.status !== 'playing' || !Number.isInteger(index) || index < 0 || index >= this.vehicleStates.length) return false;
    if (index === this.activeVehicleIndex) return true;
    this.activeVehicleIndex = index;
    if (this.selected) {
      const suggestion = this.state.findBestPlacement(this.selected.typeId, {
        up: this.selected.up,
        yaw: this.selected.yaw,
      }, SNUG_SUGGESTION);
      if (suggestion) {
        this.selected.pos = [...suggestion.pos] as Vec3;
        this.selected.up = suggestion.up;
        this.selected.yaw = suggestion.yaw;
      } else {
        this.selected.pos = null;
      }
    }
    return true;
  }

  checkpoint(now = Date.now()): LevelCheckpoint | null {
    if (this.status !== 'playing') return null;
    return {
      kind: 'level',
      version: 1,
      elapsedMs: Math.floor(this.getElapsedSec(now) * 1000),
      pieces: copyPieces(this.state.pieces),
      vehiclePieces: this.vehicleStates.map((state) => copyPieces(state.pieces)),
      activeVehicle: this.activeVehicleIndex,
      history: this.history.map((step) => ({
        pieces: copyPieces(step.pieces),
        vehiclePieces: step.vehiclePieces?.map((pieces) => copyPieces(pieces)),
        moves: step.moves,
      })),
      moves: this.moves,
      hints: this.hints,
      uidCounter: this.uidCounter,
      selected: this.selected ? { ...this.selected, pos: this.selected.pos && [...this.selected.pos] } : null,
      pickedUpUid: this.pickedUpUid,
      surpriseRevealed: this.surpriseRevealed,
    };
  }

  /** Resolve the original job first; do not replay an unchecked manifest from storage. */
  static fromCheckpoint(options: SessionOptions, raw: unknown, now = Date.now()): LevelSession | null {
    if (!raw || typeof raw !== 'object') return null;
    const saved = raw as Partial<LevelCheckpoint>;
    if (saved.kind !== 'level' || saved.version !== 1
      || !validCount(saved.moves) || !validCount(saved.hints) || !validCount(saved.uidCounter)
      || typeof saved.surpriseRevealed !== 'boolean'
      || typeof saved.elapsedMs !== 'number' || !Number.isFinite(saved.elapsedMs)
      || saved.elapsedMs < 0 || saved.elapsedMs > 86_400_000
      || (options.timeLimitSec != null && saved.elapsedMs >= options.timeLimitSec * 1000)
      || !Array.isArray(saved.history) || saved.history.length > UNDO_LIMIT) return null;
    const session = new LevelSession(options, now);
    const activeVehicle = saved.activeVehicle ?? 0;
    if (!validCount(activeVehicle) || activeVehicle >= session.vehicleStates.length) return null;
    const readPos = (pos: unknown, grid: Vec3): pos is Vec3 => Array.isArray(pos) && pos.length === 3
      && pos.every((x, i) => validCount(x) && x < grid[i]);
    const isAxis = (n: unknown): n is UpAxis => validCount(n) && n <= 3;
    const eligible = (typeId: unknown): typeId is string => typeof typeId === 'string' && Object.hasOwn(session.allowedCounts, typeId);
    const isUid = (uid: unknown): uid is string => typeof uid === 'string' && /^piece-\d{1,7}$/.test(uid)
      && Number(uid.slice(6)) < saved.uidCounter!;
    const samePieces = (legacy: unknown, fleetPart: readonly PlacedPiece[]): boolean =>
      Array.isArray(legacy) && legacy.length === fleetPart.length && legacy.every((piece, index) => {
        const expected = fleetPart[index];
        return Boolean(piece) && piece.uid === expected.uid && piece.typeId === expected.typeId
          && piece.up === expected.up && piece.yaw === expected.yaw
          && Array.isArray(piece.pos) && piece.pos.length === 3
          && piece.pos.every((value: unknown, axis: number) => value === expected.pos[axis]);
      });
    const readFleet = (vehiclePiecesRaw: unknown, legacyPieces: unknown): PlacedPiece[][] | null => {
      let fleet: unknown[];
      if (vehiclePiecesRaw !== undefined) {
        if (!Array.isArray(vehiclePiecesRaw) || vehiclePiecesRaw.length !== session.vehicleStates.length) return null;
        fleet = vehiclePiecesRaw;
      } else {
        if (session.isSplit || !Array.isArray(legacyPieces)) return null;
        fleet = [legacyPieces];
      }
      const boards = session.vehicleStates.map((_, index) => new CargoState(vehicleDef(session.fleetVehicles[index])));
      const counts = new Map<string, number>();
      const uids = new Set<string>();
      const out: PlacedPiece[][] = [];
      for (let index = 0; index < fleet.length; index += 1) {
        const pieces = fleet[index];
        if (!Array.isArray(pieces) || pieces.length > boards[index].totalCells) return null;
        const copy: PlacedPiece[] = [];
        for (const p of pieces) {
          if (!p || !eligible(p.typeId) || !isUid(p.uid) || uids.has(p.uid) || !readPos(p.pos, boards[index].vehicle.grid)
            || !isAxis(p.up) || !isAxis(p.yaw)
            || !boards[index].place(p).ok) return null;
          uids.add(p.uid);
          const count = (counts.get(p.typeId) ?? 0) + 1;
          if (count > session.allowedCounts[p.typeId]) return null;
          counts.set(p.typeId, count);
          copy.push(p);
        }
        out.push(copy);
      }
      if (!saved.surpriseRevealed && options.level.surprise) {
        const typeId = options.level.surprise.typeId;
        if ((counts.get(typeId) ?? 0) >= session.allowedCounts[typeId]) return null;
      }
      return out;
    };
    const fleetPieces = readFleet(saved.vehiclePieces, saved.pieces);
    if (!fleetPieces) return null;
    if (saved.vehiclePieces !== undefined && !samePieces(saved.pieces, fleetPieces[activeVehicle])) return null;
    const historyFleets: PlacedPiece[][][] = [];
    for (const undo of saved.history) {
      if (!undo || !validCount(undo.moves)) return null;
      const fleet = readFleet(undo.vehiclePieces, undo.pieces);
      if (!fleet) return null;
      historyFleets.push(fleet);
    }
    const selection = saved.selected;
    if (selection === undefined || (selection !== null && (!eligible(selection.typeId)
      || !isAxis(selection.up) || !isAxis(selection.yaw)
      || !orientationAllowed(equipmentDef(selection.typeId), selection.up, selection.yaw)
      || (selection.pos !== null && !readPos(selection.pos, session.fleetGrid(activeVehicle)))))) return null;
    const picked = saved.pickedUpUid;
    const currentPieces = fleetPieces.flat();
    const lastHistoryPieces = historyFleets.at(-1)?.flat() ?? [];
    if (picked !== null && (!isUid(picked) || !selection
      || currentPieces.some((p) => p.uid === picked)
      || !lastHistoryPieces.some((p) => p.uid === picked && p.typeId === selection.typeId))) return null;
    session.activeVehicleIndex = activeVehicle;
    fleetPieces.forEach((pieces, index) => session.vehicleStates[index].loadPieces(copyPieces(pieces)));
    session.history = historyFleets.map((fleet, index) => ({
      pieces: copyPieces(fleet[activeVehicle] ?? fleet[0] ?? []),
      vehiclePieces: fleet.map((pieces) => copyPieces(pieces)),
      moves: saved.history![index]!.moves,
    }));
    session.selected = selection ? { ...selection, pos: selection.pos && [...selection.pos] } : null;
    session.pickedUpUid = picked;
    session.moves = saved.moves;
    session.hints = saved.hints;
    session.uidCounter = saved.uidCounter;
    session.surpriseRevealed = saved.surpriseRevealed;
    session.accumulatedMs = saved.elapsedMs;
    session.runningSince = null;
    return session;
  }

  private fleetGrid(index: number): Vec3 {
    return vehicleDef(this.fleetVehicles[index]).grid;
  }

  // ----- Clock -----------------------------------------------------------------

  getElapsedSec(now = Date.now()): number {
    if (this.finalElapsedSec !== null) return this.finalElapsedSec;
    return (this.accumulatedMs + (this.runningSince !== null ? Math.max(0, now - this.runningSince) : 0)) / 1000;
  }

  getTimeLeftSec(now = Date.now()): number | null {
    if (this.timeLimitSec === null) return null;
    return Math.max(0, this.timeLimitSec - this.getElapsedSec(now));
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

  /** Call once per animation frame. Returns true when the countdown has just expired. */
  update(now = Date.now()): boolean {
    if (this.status !== 'playing') return false;
    if (this.timeLimitSec !== null && this.getElapsedSec(now) >= this.timeLimitSec) {
      this.status = 'failed';
      this.timeLimitFailure = true;
      this.finalElapsedSec = this.timeLimitSec;
      this.runningSince = null;
      this.selected = null;
      return true;
    }
    return false;
  }

  get timedOut(): boolean {
    return this.timeLimitFailure;
  }

  // ----- Manifest / counts ------------------------------------------------------

  placedCount(typeId: string): number {
    let count = 0;
    for (const state of this.vehicleStates) {
      for (const piece of state.pieces) if (piece.typeId === typeId) count += 1;
    }
    return count;
  }

  placedRequiredCount(): number {
    let total = 0;
    for (const [typeId, count] of Object.entries(this.requiredCounts)) {
      total += Math.min(count, this.placedCount(typeId));
    }
    return total;
  }

  requiredRemainingTotal(): number {
    return Math.max(0, this.requiredTotal - this.placedRequiredCount());
  }

  hiddenCountFor(typeId: string): number {
    if (!this.level.surprise || this.surpriseRevealed) return 0;
    if (typeId !== this.level.surprise.typeId) return 0;
    return Math.min(1, Math.max(0, (this.allowedCounts[typeId] ?? 0) - this.placedCount(typeId)));
  }

  get surpriseVisible(): boolean {
    return this.surpriseRevealed;
  }

  /** Copies the player may still select right now. */
  selectableCount(typeId: string): number {
    if (this.status !== 'playing') return 0;
    const total = this.allowedCounts[typeId] ?? 0;
    return Math.max(0, total - this.placedCount(typeId) - this.hiddenCountFor(typeId));
  }

  manifestRows(): ManifestRow[] {
    const ids = new Set([...Object.keys(this.requiredCounts), ...Object.keys(this.optionalCounts)]);
    const order = new Map(EQUIPMENT.map((def, index) => [def.id, index]));
    return [...ids]
      .sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
      .map((typeId) => {
        const required = this.requiredCounts[typeId] ?? 0;
        const optional = this.optionalCounts[typeId] ?? 0;
        const placed = this.placedCount(typeId);
        const hidden = this.hiddenCountFor(typeId);
        return {
          typeId,
          name: equipmentDef(typeId).name,
          required,
          optional,
          placed,
          pending: Math.max(0, required + optional - placed - hidden),
          hidden,
        };
      });
  }

  requiredComplete(): boolean {
    for (const [typeId, count] of Object.entries(this.requiredCounts)) {
      if (this.placedCount(typeId) < count) return false;
    }
    return true;
  }

  allAllowedPlaced(): boolean {
    for (const [typeId, count] of Object.entries(this.allowedCounts)) {
      if (this.placedCount(typeId) < count) return false;
    }
    return true;
  }

  empty(): boolean {
    return this.vehicleStates.every((state) => state.pieces.length === 0) && this.moves === 0;
  }

  // ----- Selection and ghost ----------------------------------------------------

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
    if (this.status !== 'playing') return false;
    if (this.selectableCount(typeId) <= 0) return false;
    if (this.pickedUpUid !== null && !this.cancelSelection()) return false;
    if (this.selectableCount(typeId) <= 0) return false;
    const def = equipmentDef(typeId);
    const suggestion = this.state.findBestPlacement(typeId, undefined, SNUG_SUGGESTION);
    this.pickedUpUid = null;
    this.selected = {
      typeId,
      up: suggestion?.up ?? 1,
      yaw: suggestion?.yaw ?? 0,
      pos: suggestion ? ([...suggestion.pos] as Vec3) : null,
    };
    if (suggestion === null && !orientationAllowed(def, 1, 0)) {
      this.selected.up = 1;
      this.selected.yaw = 0;
    }
    return true;
  }

  clearSelection(): void {
    this.cancelSelection();
  }

  /** Tap-again cancellation: a picked-up piece is put back via its undo snapshot. */
  cancelSelection(): boolean {
    if (!this.selected) return false;
    if (this.pickedUpUid !== null) return this.undo();
    this.selected = null;
    return true;
  }

  /** Set the preview anchor from a pointer hit. The preview can be red / invalid. */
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
    const next = nextYaw(def, this.selected.yaw);
    if (next === this.selected.yaw) return false;
    this.selected.yaw = next;
    if (this.selected.pos === null) {
      const suggestion = this.state.findBestPlacement(this.selected.typeId, {
        up: this.selected.up,
        yaw: this.selected.yaw,
      }, SNUG_SUGGESTION);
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
    const next = nextUp(def, this.selected.up, this.selected.yaw);
    if (next.up === this.selected.up) return false;
    this.selected.up = next.up;
    this.selected.yaw = next.yaw;
    if (this.selected.pos === null) {
      const suggestion = this.state.findBestPlacement(this.selected.typeId, { up: next.up, yaw: next.yaw }, SNUG_SUGGESTION);
      if (suggestion) {
        this.selected.pos = [...suggestion.pos] as Vec3;
        this.selected.up = suggestion.up;
        this.selected.yaw = suggestion.yaw;
      }
    }
    return true;
  }

  private pushUndo(): void {
    this.history.push({
      pieces: copyPieces(this.state.pieces),
      vehiclePieces: this.vehicleStates.map((state) => copyPieces(state.pieces)),
      moves: this.moves,
    });
    if (this.history.length > UNDO_LIMIT) this.history.shift();
  }

  private afterPieceChange(): void {
    if (this.level.surprise && !this.surpriseRevealed) {
      const fraction = this.level.surprise.revealAtFraction;
      if (this.placedRequiredCount() >= Math.ceil(this.requiredTotal * fraction)) {
        this.surpriseRevealed = true;
        this.revealedEvent = this.level.surprise.typeId;
      }
    }
  }

  /** Returns a one-shot surprise type id when it becomes visible. */
  takeRevealedEvent(): string | null {
    const event = this.revealedEvent;
    this.revealedEvent = null;
    return event;
  }

  placeSelected(now = Date.now()): { ok: boolean; reason: string } {
    if (this.status !== 'playing') return { ok: false, reason: 'This shift is already over.' };
    if (!this.selected || !this.selected.pos) return { ok: false, reason: 'Pick a kit item first.' };
    if (!this.selected || this.selected.pos === null) return { ok: false, reason: 'Pick a kit item first.' };
    if (this.selectableCount(this.selected.typeId) <= 0) return { ok: false, reason: 'There are none of those left.' };
    const { typeId, pos, up, yaw } = this.selected;
    const check = this.state.canPlace(typeId, pos, up, yaw);
    if (!check.ok) return { ok: false, reason: check.reason };
    this.pushUndo();
    const piece: PlacedPiece = { uid: `piece-${this.uidCounter}`, typeId, pos: [...pos] as Vec3, up, yaw };
    this.uidCounter += 1;
    const placed = this.state.place(piece);
    if (!placed.ok) return { ok: false, reason: placed.reason };
    this.moves += 1;
    this.selected = null;
    this.pickedUpUid = null;
    this.afterPieceChange();
    if (this.update(now)) return { ok: false, reason: 'Time is up.' };
    return { ok: true, reason: placed.reason };
  }

  /** Pick an already placed item back up. The previous position stays as the preview. */
  pickup(uid: string): boolean {
    if (this.status !== 'playing') return false;
    const piece = this.state.pieces.find((candidate) => candidate.uid === uid);
    if (!piece) return false;
    this.pushUndo();
    const selected: SelectedKit = {
      typeId: piece.typeId,
      up: piece.up,
      yaw: piece.yaw,
      pos: [...piece.pos] as Vec3,
    };
    if (!this.state.remove(uid)) {
      this.history.pop();
      return false;
    }
    this.selected = selected;
    this.pickedUpUid = uid;
    this.update();
    return true;
  }

  canUndo(): boolean {
    return this.history.length > 0 && this.status === 'playing';
  }

  undo(): boolean {
    if (!this.canUndo()) return false;
    const snapshot = this.history.pop();
    if (!snapshot) return false;
    if (snapshot.vehiclePieces) {
      snapshot.vehiclePieces.forEach((pieces, index) => this.vehicleStates[index]?.loadPieces(copyPieces(pieces)));
    } else {
      this.state.loadPieces(copyPieces(snapshot.pieces));
    }
    this.moves = snapshot.moves;
    this.selected = null;
    this.pickedUpUid = null;
    this.revealedEvent = null;
    // A revealed surprise stays revealed. It would be unfair to hide it again.
    return true;
  }

  historyLength(): number {
    return this.history.length;
  }

  /** Fit the selected item to a stored solution position when possible. */
  useHint(): boolean {
    if (this.status !== 'playing') return false;
    if (this.pickedUpUid !== null && !this.cancelSelection()) return false;
    const candidates = [...this.level.solution, ...(this.includeOptional ? this.level.optionalSolution ?? [] : [])];
    const vehicleOrder = [
      this.activeVehicleIndex,
      ...this.vehicleStates.map((_, index) => index).filter((index) => index !== this.activeVehicleIndex),
    ];
    // Prefer the selected item type, and always respect what is currently unplaced.
    const tryTypes = this.selected ? [this.selected.typeId] : [];
    for (const typeId of Object.keys(this.allowedCounts)) {
      if (this.selectableCount(typeId) > 0 && !tryTypes.includes(typeId)) tryTypes.push(typeId);
    }
    for (const typeId of tryTypes) {
      if (this.selectableCount(typeId) <= 0) continue;
      for (const vehicleIndex of vehicleOrder) {
        const board = this.vehicleStates[vehicleIndex];
        for (const piece of candidates) {
          if (piece.typeId !== typeId || (piece.vehicle ?? 0) !== vehicleIndex) continue;
          if (!board.canPlace(typeId, piece.pos, piece.up, piece.yaw).ok) continue;
          this.activeVehicleIndex = vehicleIndex;
          this.selected = { typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] as Vec3 };
          this.hints += 1;
          return true;
        }
      }
    }
    // The stored solution may be blocked by the player's own layout. Fall back to any legal fit.
    for (const typeId of tryTypes) {
      if (this.selectableCount(typeId) <= 0) continue;
      for (const vehicleIndex of vehicleOrder) {
        const suggestion = this.vehicleStates[vehicleIndex].findBestPlacement(typeId, undefined, SNUG_SUGGESTION);
        if (suggestion) {
          this.activeVehicleIndex = vehicleIndex;
          this.selected = { typeId, up: suggestion.up, yaw: suggestion.yaw, pos: [...suggestion.pos] as Vec3 };
          this.hints += 1;
          return true;
        }
      }
    }
    return false;
  }

  /**
   * A free hint that names the next kit and the kind of space it wants, without
   * selecting a cell or changing the load. The second press can reveal the
   * placement through useHint(), which records an assisted run.
   */
  nudge(): HintNudge | null {
    if (this.status !== 'playing') return null;
    const order: string[] = [];
    if (this.selected && this.selectableCount(this.selected.typeId) > 0) order.push(this.selected.typeId);
    for (const typeId of Object.keys(this.allowedCounts)) {
      if (this.selectableCount(typeId) > 0 && !order.includes(typeId)) order.push(typeId);
    }
    const candidates = this.includeOptional
      ? [...this.level.solution, ...(this.level.optionalSolution ?? [])]
      : this.level.solution;
    const vehicleOrder = [
      this.activeVehicleIndex,
      ...this.vehicleStates.map((_, index) => index).filter((index) => index !== this.activeVehicleIndex),
    ];
    for (const typeId of order) {
      for (const vehicleIndex of vehicleOrder) {
        const board = this.vehicleStates[vehicleIndex];
        const grid = vehicleDef(this.fleetVehicles[vehicleIndex]).grid;
        const fromSolution = candidates.find((piece) =>
          piece.typeId === typeId
          && (piece.vehicle ?? 0) === vehicleIndex
          && board.canPlace(typeId, piece.pos, piece.up, piece.yaw).ok);
        const fallback = fromSolution ? null : board.findBestPlacement(typeId, undefined, SNUG_SUGGESTION);
        const pose = fromSolution ?? fallback;
        if (!pose) continue;
        const def = equipmentDef(typeId);
        const dims = pieceDims(def, pose.up, pose.yaw);
        const centreZ = pose.pos[2] + dims[2] / 2;
        const along = centreZ < grid[2] / 3
          ? 'by the cab'
          : centreZ > (grid[2] * 2) / 3
            ? 'by the doors'
            : 'around the middle';
        const height = pose.pos[1] === 0 ? 'low down' : pose.pos[1] < 2 ? 'on a firm base' : 'up high';
        const trait = def.fragile
          ? ' It is fragile, so keep it clear on top.'
          : def.weightKg >= 40
            ? ' Heavy low.'
            : def.weightKg <= 8
              ? ' It is light enough to go higher.'
              : def.rotation === 'flip'
                ? ' Mind which way up it sits.'
                : '';
        const vehicleName = this.vehicleStates.length > 1 ? `${vehicleDef(this.fleetVehicles[vehicleIndex]).short}: ` : '';
        return { typeId, message: `${vehicleName}Try the ${def.short} next — ${height} ${along}.${trait}` };
      }
    }
    return null;
  }

  sendCheck(now = Date.now()): SendCheck {
    if (this.status === 'complete') return { ok: false, reason: 'Already on its way.' };
    if (this.status === 'failed') return { ok: false, reason: this.timedOut ? 'Time is up.' : 'This shift has ended.' };
    if (this.timeLimitSec !== null && this.getElapsedSec(now) >= this.timeLimitSec) {
      return { ok: false, reason: 'Time is up.' };
    }
    const remaining = this.requiredRemainingTotal();
    if (remaining > 0) return { ok: false, reason: `Still ${remaining} item${remaining === 1 ? '' : 's'} to load.` };
    for (let index = 0; index < this.vehicleStates.length; index += 1) {
      const metrics = this.vehicleStates[index].metrics();
      const short = vehicleDef(this.fleetVehicles[index]).short;
      if (!metrics.valid) {
        return { ok: false, reason: this.isSplit ? `${short}: ${metrics.failure ?? 'load is not safe yet.'}` : (metrics.failure ?? 'The load is not safe yet.') };
      }
    }
    return { ok: true, reason: 'All in and ready to strap.' };
  }

  metrics() {
    return this.state.metrics();
  }

  /** Combined metrics for scoring and fleet-level checks; identical to metrics() on one vehicle. */
  fleetMetrics() {
    if (this.vehicleStates.length === 1) return this.state.metrics();
    const all = this.vehicleStates.map((state) => state.metrics());
    const totalWeightKg = all.reduce((sum, metric) => sum + metric.totalWeightKg, 0);
    const occupiedCells = all.reduce((sum, metric) => sum + metric.occupiedCells, 0);
    const payloadKg = this.fleetVehicles.reduce((sum, id) => sum + vehicleDef(id).payloadKg, 0);
    const totalCells = this.vehicleStates.reduce((sum, state) => sum + state.totalCells, 0);
    const momentX = all.reduce((sum, metric) => sum + metric.centre.x * metric.totalWeightKg, 0);
    const momentZ = all.reduce((sum, metric) => sum + metric.centre.z * metric.totalWeightKg, 0);
    return {
      totalWeightKg,
      centre: {
        x: totalWeightKg > 0 ? momentX / totalWeightKg : 0,
        z: totalWeightKg > 0 ? momentZ / totalWeightKg : 0,
      },
      balance: Math.min(...all.map((metric) => metric.balance)),
      occupiedCells,
      volumePct: Math.round((occupiedCells / Math.max(1, totalCells)) * 100),
      itemCount: all.reduce((sum, metric) => sum + metric.itemCount, 0),
      loadedWeightPct: Math.round((totalWeightKg / Math.max(1, payloadKg)) * 100),
      stackSense: Math.min(...all.map((metric) => metric.stackSense)),
      valid: all.every((metric) => metric.valid),
      overCapacity: all.some((metric) => metric.overCapacity),
      failure: all.find((metric) => metric.failure)?.failure ?? null,
    };
  }

  /**
   * How tidy the whole load is, 0 to 100: the share of kit that is packed snug, or sits exactly where
   * the job's own plan puts it, so following a hint is never untidy. 100 while the truck is empty.
   */
  tidyPct(): number {
    const plan = this.includeOptional ? [...this.level.solution, ...(this.level.optionalSolution ?? [])] : this.level.solution;
    let total = 0;
    let tidy = 0;
    this.vehicleStates.forEach((state, vehicle) => {
      for (const piece of state.pieces) {
        total += 1;
        const dims = state.dimsOfPiece(piece).join();
        if (state.isSnug(piece) || plan.some((spot) => spot.typeId === piece.typeId && (spot.vehicle ?? 0) === vehicle
          && spot.pos.join() === piece.pos.join() && state.dimsOf(spot.typeId, spot.up, spot.yaw).join() === dims)) tidy += 1;
      }
    });
    return total === 0 ? 100 : Math.round((tidy / total) * 100);
  }

  /** The second star: a tidy load, and on a tight-balance job a balanced one too. */
  private secondStar(balance: number): boolean {
    return this.tidyPct() >= TIDY_TARGET && balance >= (starBalanceTarget(this.level) ?? 0);
  }

  /** Strap it and send it. Returns the immutable result, or null if the load is not ready. */
  secureAndComplete(now = Date.now()): RunResult | null {
    const check = this.sendCheck(now);
    if (!check.ok) return null;
    this.pause(now);
    const elapsedSec = this.getElapsedSec(now);
    this.finalElapsedSec = elapsedSec;
    this.status = 'complete';
    this.selected = null;
    const metrics = this.fleetMetrics();
    const second = this.secondStar(metrics.balance);
    let stars = 1;
    if (this.mode === 'perfect') {
      if (this.level.perfectTarget !== undefined && metrics.volumePct >= this.level.perfectTarget) stars = 3;
      else if (second) stars = 2;
    } else {
      if (second) stars = 2;
      if (stars === 2 && elapsedSec <= this.level.parTime) stars = 3;
    }
    // A revealed placement keeps the job completable and unlockable, but a
    // clean three-star rating is reserved for runs that did not use one.
    if (this.hints > 0 && stars > 2) stars = 2;
    // Tidy earns most of what weight used to, so the best possible score is the same as before.
    const tidyPct = this.tidyPct();
    const tidyBonus = Math.round(tidyPct * 5.2);
    const weightBonus = metrics.balance * 2;
    const scoreBase = 400 + metrics.occupiedCells * 8 + weightBonus + this.level.number * 3 + tidyBonus;
    const timeBonus = Math.max(0, this.level.parTime - elapsedSec) * 3;
    const score = Math.round(scoreBase + timeBonus + stars * 150);
    this.result = {
      levelId: this.level.id,
      mode: this.mode,
      stars,
      timeSec: Math.round(elapsedSec * 10) / 10,
      moves: this.moves,
      hints: this.hints,
      restarts: 0,
      volumePct: metrics.volumePct,
      balance: metrics.balance,
      tidyPct,
      tidyBonus,
      weightBonus,
      score,
      secured: true,
      completedAt: now,
      dateKey: this.dateKey,
    };
    return this.result;
  }

  /** Used by automated tests and the debug panel only. */
  debugSetElapsed(seconds: number): void {
    this.accumulatedMs = seconds * 1000;
    this.runningSince = Date.now();
    this.finalElapsedSec = null;
  }

  /** Compact description of the state for QA and automated tests. */
  getDebugState() {
    return {
      status: this.status,
      mode: this.mode,
      levelId: this.level.id,
      selected: this.selected ? { ...this.selected, pos: this.selected.pos ? [...this.selected.pos] : null } : null,
      ghost: this.getGhost(),
      placed: copyPieces(this.state.pieces),
      activeVehicle: this.activeVehicleIndex,
      vehicleIds: [...this.vehicleIds],
      vehicles: this.vehicleStates.map((state, index) => {
        const vehicle = vehicleDef(this.fleetVehicles[index]);
        const stateMetrics = state.metrics();
        return {
          id: vehicle.id,
          short: vehicle.short,
          active: index === this.activeVehicleIndex,
          pieces: state.pieces.length,
          payloadKg: vehicle.payloadKg,
          weightKg: stateMetrics.totalWeightKg,
          balance: stateMetrics.balance,
          volumePct: stateMetrics.volumePct,
          valid: stateMetrics.valid,
          full: stateMetrics.volumePct >= 100,
        };
      }),
      fleetMetrics: this.fleetMetrics(),
      tidyPct: this.tidyPct(),
      rows: this.manifestRows(),
      moves: this.moves,
      hints: this.hints,
      elapsedSec: this.getElapsedSec(),
      timeLeftSec: this.getTimeLeftSec(),
      metrics: this.metrics(),
      send: this.sendCheck(),
      result: this.result,
      surpriseRevealed: this.surpriseRevealed,
      historyLength: this.history.length,
    };
  }
}

export function totalManifestItems(manifest: readonly ManifestEntry[] | undefined): number {
  return (manifest ?? []).reduce((sum, entry) => sum + entry.count, 0);
}

export function totalManifestCells(manifest: readonly ManifestEntry[] | undefined): number {
  return (manifest ?? []).reduce((sum, entry) => sum + cellVolume(equipmentDef(entry.typeId)) * entry.count, 0);
}
