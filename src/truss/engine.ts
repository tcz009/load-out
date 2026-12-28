import {siteSceneryKitItem} from '../festival/security-kit';
/**
 * Truss Master — stateful construction engine: inventory, magnetic snap
 * candidates, placement, removal, undo/redo, hints and goal evaluation.
 * Pure TypeScript: no Three.js, no DOM.
 */
import {
  basisFor,
  canonicalizePlacement,
  componentsInGroup,
  getComponent,
  localToWorld,
  orientationCount,
  requireComponent,
  rotateVec,
  worldPortsFor,
} from './components';
import {
  buildIndex,
  checkPlacement,
  diffPlacement,
  gendersCompatible,
  keyOfCanonical,
  kindsCompatible,
  normalizedPieces,
  occupancyOf,
  placementExtent,
  portsOppose,
  stabilityFromIndex,
  type BuildIndex,
  type PlacementCheck,
  type PlacementDiff,
  type PlacementContext,
  type StabilityReport,
} from './placement';
import type {
  ComponentDef,
  GridPos,
  GridSize,
  Issue,
  PlacedPiece,
  Vec3,
} from './types';

export interface EngineOptions {
  grid: GridSize;
  /** Blueprint target. Omit for Free Build and Blueprint Studio. */
  target?: PlacedPiece[] | null;
  /** Pieces that are already on site when the run starts (Missing Piece, Fix It). */
  initialPieces?: PlacedPiece[];
  /**
   * Limited stock: component id -> count. Undefined/null means the full palette
   * is available without limits (Build It, Against the Clock, ...).
   */
  stock?: Record<string, number> | null;
}

export interface EngineSnapshot {
  pieces: PlacedPiece[];
  stock: Record<string, number> | null;
}

export interface SnapCandidate {
  placement: PlacedPiece;
  key: string;
  /** Centre of the piece in grid units, used for pointer distance scoring. */
  focus: Vec3;
  kind: 'port' | 'ground' | 'support' | 'aux';
  mates: number;
  /** True when this candidate fills a currently missing blueprint slot. */
  targetMatch: boolean;
}

export interface PlaceResult {
  ok: boolean;
  piece?: PlacedPiece;
  key?: string;
  issues: Issue[];
}

export type HintAction =
  | { kind: 'place'; piece: PlacedPiece; key: string; message: string }
  | { kind: 'remove'; piece: PlacedPiece; key: string; message: string }
  | { kind: 'none'; message: string };

export interface GoalEvaluation {
  diff: PlacementDiff;
  structureOk: boolean;
  issues: Issue[];
  report: StabilityReport;
  complete: boolean;
  /** Free Build / Studio: a valid, grounded, stable rig (used only for status). */
  structureReady: boolean;
}

function cloneStock(stock: Record<string, number> | null): Record<string, number> | null {
  return stock ? { ...stock } : null;
}

function clonePieces(pieces: PlacedPiece[]): PlacedPiece[] {
  return pieces.map((p) => ({ componentId: p.componentId, anchor: [...p.anchor] as GridPos, orientation: p.orientation }));
}

const SNAP_RADIUS_GRID = 8;
const TARGET_BONUS = 1.6;
const CANONICAL_POS = [0, 0, 0] as Vec3;

export class ConstructionEngine {
  readonly grid: GridSize;
  readonly target: PlacedPiece[] | null;
  readonly initialPieces: PlacedPiece[];
  readonly initialStock: Record<string, number> | null;

  pieces: PlacedPiece[] = [];
  stock: Record<string, number> | null = null;

  private undoStack: EngineSnapshot[] = [];
  private redoStack: EngineSnapshot[] = [];
  private rev = 0;
  private indexCache: BuildIndex | null = null;
  private indexRev = -1;
  private candCache = new Map<string, SnapCandidate[]>();
  private candRev = -1;
  private missingKeysCache: { rev: number; keys: Set<string> } | null = null;

  constructor(options: EngineOptions) {
    this.grid = { ...options.grid };
    this.target = options.target ? normalizedPieces(options.target) : null;
    this.initialPieces = normalizedPieces(options.initialPieces ?? []);
    this.initialStock = options.stock ? { ...options.stock } : null;
    this.pieces = clonePieces(this.initialPieces);
    this.stock = cloneStock(this.initialStock);
  }

  get revision(): number {
    return this.rev;
  }

  private touch(): void {
    this.rev += 1;
    this.indexCache = null;
    this.candCache.clear();
    this.missingKeysCache = null;
  }

  getIndex(): BuildIndex {
    if (this.indexCache && this.indexRev === this.rev) return this.indexCache;
    this.indexCache = buildIndex(this.pieces, this.grid);
    this.indexRev = this.rev;
    return this.indexCache;
  }

  snapshot(): EngineSnapshot {
    return { pieces: clonePieces(this.pieces), stock: cloneStock(this.stock) };
  }

  private restoreSnapshot(s: EngineSnapshot): void {
    this.pieces = clonePieces(s.pieces);
    this.stock = cloneStock(s.stock);
    this.touch();
  }

  /** Replace the whole state and clear history (used by the mode layer on reset). */
  load(config: { pieces?: PlacedPiece[]; stock?: Record<string, number> | null }): void {
    if (config.pieces) this.pieces = normalizedPieces(config.pieces);
    if (config.stock !== undefined) this.stock = config.stock ? { ...config.stock } : null;
    this.undoStack = [];
    this.redoStack = [];
    this.touch();
  }

  reset(): void {
    this.pieces = clonePieces(this.initialPieces);
    this.stock = cloneStock(this.initialStock);
    this.undoStack = [];
    this.redoStack = [];
    this.touch();
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  private pushUndo(): void {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Validate a placement without changing state. */
  check(raw: PlacedPiece): PlacementCheck {
    const ctx: PlacementContext = { grid: this.grid, stock: this.stock ?? undefined };
    return checkPlacement(this.getIndex(), raw, ctx);
  }

  /** Attempt to place a piece at an explicit pose. Re-validates every rule. */
  place(raw: PlacedPiece): PlaceResult {
    const check = this.check(raw);
    if (!check.ok || !check.placement || !check.comp) return { ok: false, issues: check.issues };
    const key = keyOfCanonical(check.placement);
    if (this.pieces.some((p) => keyOfCanonical(canonicalizePlacement(requireComponent(p.componentId), p)) === key)) {
      return { ok: false, issues: [{ code: 'occupied', message: 'That exact piece is already placed.', severity: 'error' }] };
    }
    this.pushUndo();
    this.pieces.push(check.placement);
    if (this.stock) this.stock[check.comp.id] = Math.max(0, (this.stock[check.comp.id] ?? 0) - 1);
    this.touch();
    return { ok: true, piece: check.placement, key, issues: [] };
  }

  remove(key: string): PlaceResult {
    const idx = this.pieces.findIndex((p) => {
      const c = getComponent(p.componentId);
      return c ? keyOfCanonical(canonicalizePlacement(c, p)) === key : false;
    });
    if (idx < 0) return { ok: false, issues: [{ code: 'invalid-component', message: 'That piece is not on the rig.', severity: 'error' }] };
    const comp = requireComponent(this.pieces[idx].componentId);
    this.pushUndo();
    const [removed] = this.pieces.splice(idx, 1);
    if (this.stock) this.stock[comp.id] = (this.stock[comp.id] ?? 0) + 1;
    this.touch();
    return { ok: true, piece: removed, key, issues: [] };
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(this.snapshot());
    this.restoreSnapshot(prev);
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(this.snapshot());
    this.restoreSnapshot(next);
    return true;
  }

  /** Canonical keys of blueprint pieces that are currently missing. */
  getMissingKeys(): Set<string> {
    if (this.missingKeysCache && this.missingKeysCache.rev === this.rev) return this.missingKeysCache.keys;
    const keys = new Set<string>(this.target ? diffPlacement(this.pieces, this.target).missingKeys : []);
    this.missingKeysCache = { rev: this.rev, keys };
    return keys;
  }

  private candidateFocus(comp: ComponentDef, placement: PlacedPiece): Vec3 {
    const ext = placementExtent(comp, placement);
    return [(ext.min[0] + ext.max[0]) / 2, (ext.min[1] + ext.max[1]) / 2, (ext.min[2] + ext.max[2]) / 2];
  }

  /**
   * Magnetic snap candidates for a component, given the current rig.
   * Every candidate returned here has already passed `checkPlacement`.
   */
  getCandidates(componentId: string): SnapCandidate[] {
    const comp = getComponent(componentId);
    if (!comp) return [];
    if (this.candRev !== this.rev) {
      this.candCache.clear();
      this.candRev = this.rev;
    }
    const cached = this.candCache.get(componentId);
    if (cached) return cached;

    const index = this.getIndex();
    const raws = new Map<string, { placement: PlacedPiece; kind: SnapCandidate['kind'] }>();
    const addRaw = (p: PlacedPiece, kind: SnapCandidate['kind']) => {
      const canonical = canonicalizePlacement(comp, p);
      const k = keyOfCanonical(canonical);
      if (!raws.has(k)) raws.set(k, { placement: canonical, kind });
    };

    // 1. Socket-driven candidates: align any compatible port with any free port.
    const hasPorts = comp.ports.length > 0;
    if (hasPorts) {
      for (const piece of index.pieces) {
        for (const free of piece.ports) {
          if (index.mated.has(free.key)) continue;
          for (let o = 0; o < orientationCount(comp.orientationMode); o += 1) {
            const basis = basisFor(comp.orientationMode, o);
            for (const q of comp.ports) {
              const worldDir = rotateVec(basis, q.dir);
              if (!portsOppose(worldDir, free.worldDir)) continue;
              if (!kindsCompatible(q, free) || !gendersCompatible(q, free)) continue;
              const offset = rotateVec(basis, q.pos);
              const anchor: Vec3 = [free.worldPos[0] - offset[0], free.worldPos[1] - offset[1], free.worldPos[2] - offset[2]];
              if (!anchor.every((n) => Number.isInteger(n))) continue;
              addRaw({ componentId: comp.id, anchor, orientation: o }, 'port');
            }
          }
        }
      }
    }

    // 2. Ground candidates for base plates, masts and other floor-standing supports.
    if (comp.shape === 'base' || comp.shape === 'tower' || (comp.support && comp.occupancy.kind === 'ground')) {
      for (let x = 0; x < this.grid.width; x += 1) {
        for (let z = 0; z < this.grid.depth; z += 1) {
          if (index.occ.has(`gn:${x},${z}`)) continue;
          addRaw({ componentId: comp.id, anchor: [x, 0, z], orientation: 0 }, 'ground');
        }
      }
    }

    // Welfare and security pieces are independent floor scenery in the fantasy event editor.
    if(siteSceneryKitItem(comp.id)){
      for(let x=0;x<this.grid.width;x++)for(let z=0;z<this.grid.depth;z++)for(let o=0;o<orientationCount(comp.orientationMode);o++)addRaw({componentId:comp.id,anchor:[x,0,z],orientation:o},'ground');
    }

    // 3. Support-mounted candidates: outriggers and ballast attach to base plates / masts.
    if (comp.shape === 'outrigger') {
      for (const p of index.pieces) {
        if (!p.comp.support) continue;
        for (let o = 0; o < 4; o += 1) addRaw({ componentId: comp.id, anchor: [...p.placement.anchor] as GridPos, orientation: o }, 'support');
      }
    }
    if (comp.shape === 'ballast') {
      for (const p of index.pieces) {
        if (!p.comp.support) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dz = -1; dz <= 1; dz += 1) {
            const x = p.placement.anchor[0] + dx;
            const z = p.placement.anchor[2] + dz;
            if (x < 0 || z < 0 || x >= this.grid.width || z >= this.grid.depth) continue;
            addRaw({ componentId: comp.id, anchor: [x, 0, z], orientation: 0 }, 'support');
          }
        }
      }
    }

    // 4. Node rigging: braces and safety clips bolt onto a junction or coupler.
    if (comp.shape === 'brace' || comp.shape === 'safety-clip') {
      for (const p of index.pieces) {
        if (p.comp.category !== 'junction' && p.comp.category !== 'coupler') continue;
        addRaw({ componentId: comp.id, anchor: [...p.placement.anchor] as GridPos, orientation: 0 }, 'aux');
      }
    }

    // 5. The first screen of a wall hangs from a half-coupler; the rest snap edge to edge.
    if (comp.shape === 'led-cabinet') {
      for (const p of index.pieces) {
        if (p.comp.shape !== 'clamp') continue;
        for (let o = 0; o < orientationCount(comp.orientationMode); o += 1) addRaw({ componentId: comp.id, anchor: [...p.placement.anchor] as GridPos, orientation: o }, 'support');
      }
    }

    const missing = this.getMissingKeys();
    const out: SnapCandidate[] = [];
    for (const raw of raws.values()) {
      const check = checkPlacement(index, raw.placement, { grid: this.grid, stock: this.stock ?? undefined });
      if (!check.ok || !check.placement) continue;
      const key = keyOfCanonical(check.placement);
      out.push({
        placement: check.placement,
        key,
        focus: this.candidateFocus(comp, check.placement),
        kind: raw.kind,
        mates: check.mates.length,
        targetMatch: missing.has(key),
      });
    }
    // Stable ordering: blueprint matches first, then by key, so rotation cycles are deterministic.
    out.sort((a, b) => {
      if (a.targetMatch !== b.targetMatch) return a.targetMatch ? -1 : 1;
      if (a.placement.orientation !== b.placement.orientation) return a.placement.orientation - b.placement.orientation;
      return a.key.localeCompare(b.key);
    });
    this.candCache.set(componentId, out);
    return out;
  }

  /**
   * Pick the magnetic snap candidate nearest to the pointer target (grid units).
   * Blueprint-matching candidates get a small pull so they feel sticky.
   */
  pickCandidate(componentId: string, hitGrid: Vec3): SnapCandidate | null {
    const cands = this.getCandidates(componentId);
    if (cands.length === 0) return null;
    const missing = this.getMissingKeys();
    let best: SnapCandidate | null = null;
    let bestScore = Infinity;
    let bestDist = Infinity;
    for (const c of cands) {
      const d = Math.hypot(c.focus[0] - hitGrid[0], c.focus[1] - hitGrid[1], c.focus[2] - hitGrid[2]);
      const bonus = missing.has(c.key) ? TARGET_BONUS : 0;
      const score = d - bonus;
      if (score < bestScore) {
        best = c;
        bestScore = score;
        bestDist = d;
      }
    }
    if (!best) return null;
    const limit = missing.has(best.key) ? SNAP_RADIUS_GRID + 5 : SNAP_RADIUS_GRID;
    if (bestDist > limit) return null;
    return best;
  }

  /** Next/previous snap candidate sharing the current anchor (rotation cycling). */
  rotateCandidate(componentId: string, current: SnapCandidate | null, direction: 1 | -1, hitGrid?: Vec3): SnapCandidate | null {
    const cands = this.getCandidates(componentId);
    if (cands.length === 0) return null;
    if (current) {
      const sameAnchor = cands.filter(
        (c) =>
          c.placement.anchor[0] === current.placement.anchor[0] &&
          c.placement.anchor[1] === current.placement.anchor[1] &&
          c.placement.anchor[2] === current.placement.anchor[2],
      );
      if (sameAnchor.length > 1) {
        const idx = sameAnchor.findIndex((c) => c.key === current.key);
        const next = sameAnchor[(idx + direction + sameAnchor.length) % sameAnchor.length];
        if (next) return next;
      }
    }
    if (hitGrid) {
      const picked = this.pickCandidate(componentId, hitGrid);
      if (picked) {
        if (picked.key === current?.key) return null;
        return picked;
      }
    }
    const fallback = cands.find((c) => c.key !== current?.key);
    return fallback ?? null;
  }

  /** Explain what the player probably tried to connect when no snap candidate exists. */
  explainNoPlacement(componentId: string, hitGrid: Vec3): string {
    const comp = getComponent(componentId);
    if (!comp) return 'That component is not in the catalogue.';
    const index = this.getIndex();
    if (this.stock && (this.stock[componentId] ?? 0) <= 0) {
      return `No ${comp.name} left in stock. Remove one to reuse it.`;
    }
    if (comp.shape === 'base' || comp.shape === 'tower') {
      return 'Base plates and tower masts go on a free ground cell inside the build zone.';
    }
    if (comp.shape === 'outrigger' || comp.shape === 'ballast') {
      return 'Outriggers and ballast go on the ground next to a base plate or tower mast.';
    }
    if (comp.shape === 'brace' || comp.shape === 'safety-clip') {
      return 'Braces and R-clips bolt onto an existing junction or coupler.';
    }
    // Find the nearest existing port.
    let nearest: { portKey: string; dist: number; pieceIndex: number; portId: string; kind: string; trussEnd?: boolean } | null = null;
    for (const p of index.pieces) {
      for (const wp of p.ports) {
        const d = Math.hypot(wp.worldPos[0] - hitGrid[0], wp.worldPos[1] - hitGrid[1], wp.worldPos[2] - hitGrid[2]);
        if (!nearest || d < nearest.dist) nearest = { portKey: wp.key, dist: d, pieceIndex: p.index, portId: wp.id, kind: wp.kind, trussEnd: wp.trussEnd };
      }
    }
    const family = comp.family;
    if (nearest && nearest.dist <= 7) {
      const kind = nearest.kind;
      const isFixture = comp.category === 'fixture' || comp.category === 'led';
      if (isFixture && kind === 'mount') return 'That is a bare truss mount. Place a half-coupler clamp there first, then hang the fixture.';
      if (isFixture && kind === 'fixture') return 'That fixture socket is already taken. Try a free clamp mount.';
      if (isFixture && nearest.trussEnd) return 'Fixtures hang from a clamp on a truss mount, not from a truss end.';
      if (comp.category === 'clamp') {
        if (kind === 'mount') return 'That truss mount is already clamped or blocked.';
        if (kind === 'fixture') return 'Half-couplers clip onto truss mounts, not fixture sockets.';
        return 'Half-couplers clip onto the mount points along a horizontal truss, not its ends.';
      }
      if (nearest.trussEnd) {
        if (family && kind !== 'universal' && kind !== family) return `Socket mismatch: that truss is ${kind} and this is ${family}. Keep to one truss family per connection.`;
        return 'Two spigots cannot join directly. Add a junction or an in-line coupler at the joint.';
      }
      if (kind === 'fixture') return 'That is a fixture socket. Trusses and clamps do not plug into it.';
      if (kind === 'mount') return 'That is a clamp mount, not a truss socket. Add a half-coupler if you want to hang something.';
      if (family && kind !== 'universal' && kind !== family) return `Socket mismatch: this rig uses ${kind} sockets here, not ${family}.`;
      return 'No free matching socket there. It may already be connected.';
    }
    return 'Nothing to snap to there. Move closer to a free socket or a build target.';
  }

  evaluateGoal(targetOverride?: PlacedPiece[] | null): GoalEvaluation {
    const target = targetOverride === undefined ? this.target : targetOverride ? normalizedPieces(targetOverride) : null;
    const index = this.getIndex();
    const report = stabilityFromIndex(index);
    const diff: PlacementDiff = target
      ? diffPlacement(this.pieces, target)
      : { matched: 0, total: 0, missing: [], extra: [], missingKeys: [], extraKeys: [], exact: false };
    const structureReady = index.ok && this.pieces.length >= 2;
    const hasTarget = target !== null && target.length > 0;
    return {
      diff,
      structureOk: index.ok,
      issues: index.issues,
      report,
      complete: hasTarget && diff.exact && index.ok,
      structureReady,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Hints                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Work out the next sensible move. Extras (wrong or stray pieces, including
 * Fix It faults) are removed first; otherwise the first placeable blueprint
 * piece is offered. The returned pose is a real, validated placement.
 */
export function computeHint(engine: ConstructionEngine, target?: PlacedPiece[] | null): HintAction {
  const goal = engine.evaluateGoal(target);
  const targetPieces = target === undefined ? engine.target : target;
  if (!targetPieces) return { kind: 'none', message: 'Free Build has no target — build whatever you like.' };

  const extraSet = new Set(goal.diff.extraKeys);
  if (extraSet.size > 0) {
    const key = goal.diff.extraKeys[0];
    const piece = goal.diff.extra[0];
    const comp = getComponent(piece.componentId);
    return {
      kind: 'remove',
      piece,
      key,
      message: `${comp?.name ?? 'That piece'} is not on the blueprint. Remove it to get back on plan.`,
    };
  }

  const seen = new Set<string>();
  for (let i = 0; i < goal.diff.missing.length; i += 1) {
    const piece = goal.diff.missing[i];
    const key = goal.diff.missingKeys[i];
    if (seen.has(key)) continue;
    seen.add(key);
    const comp = getComponent(piece.componentId);
    if (!comp) continue;
    const cands = engine.getCandidates(piece.componentId);
    if (cands.some((c) => c.key === key)) {
      return {
        kind: 'place',
        piece: normalizedPieces([piece])[0],
        key,
        message: `Next up: ${comp.name}. The gold ghost shows where it snaps.`,
      };
    }
  }
  if (goal.diff.missing.length === 0 && engine.getIndex().ok) {
    return { kind: 'none', message: 'Nothing left to place — this rig is complete.' };
  }
  return {
    kind: 'none',
    message: 'No legal next move found. Undo a stray piece or reset, then try again.',
  };
}

/**
 * Solve a target from the engine's current state using only real placement
 * rules and the public hint logic. Used by tests and by the QA auto-solver.
 */
export function solveWithHints(engine: ConstructionEngine, target?: PlacedPiece[] | null, maxSteps = 600): { solved: boolean; steps: number; removed: number; placed: number } {
  let steps = 0;
  let removed = 0;
  let placed = 0;
  while (steps < maxSteps) {
    const goal = engine.evaluateGoal(target);
    if (goal.complete) return { solved: true, steps, removed, placed };
    const hint = computeHint(engine, target);
    if (hint.kind === 'none') break;
    steps += 1;
    if (hint.kind === 'remove') {
      const res = engine.remove(hint.key);
      if (!res.ok) break;
      removed += 1;
    } else {
      const res = engine.place(hint.piece);
      if (!res.ok) break;
      placed += 1;
    }
  }
  return { solved: engine.evaluateGoal(target).complete, steps, removed, placed };
}

/** All component ids that the full palette exposes, grouped for the palette UI. */
export function paletteComponentIds(): string[] {
  return ['box', 'tri', 'ladder', 'support', 'rigging', 'lighting'].flatMap((g) => componentsInGroup(g).map((c) => c.id));
}

/** Helper used by the Studio to find the first free, valid ground position for a base. */
export function firstCandidateAt(engine: ConstructionEngine, componentId: string, anchor: GridPos, orientation: number): SnapCandidate | null {
  const key = keyOfCanonical(
    canonicalizePlacement(requireComponent(componentId), { componentId, anchor, orientation }),
  );
  return engine.getCandidates(componentId).find((c) => c.key === key) ?? null;
}

export { worldPortsFor, occupancyOf };

/**
 * Re-order a target's pieces into a real, rule-valid build sequence: supports
 * first, then anything that legally snaps to what is already on site. Target
 * data can therefore be authored cluster by cluster without hand-ordering.
 */
export function orderTargetPieces(rawPieces: PlacedPiece[], grid: GridSize): { ordered: PlacedPiece[]; ok: boolean; stuck: PlacedPiece[] } {
  const remaining = normalizedPieces(rawPieces);
  const scratch = new ConstructionEngine({ grid });
  const ordered: PlacedPiece[] = [];
  let guard = remaining.length * 4 + 10;
  while (remaining.length > 0 && guard > 0) {
    guard -= 1;
    let picked = -1;
    for (let i = 0; i < remaining.length; i += 1) {
      if (scratch.check(remaining[i]).ok) {
        picked = i;
        break;
      }
    }
    if (picked < 0) break;
    const piece = remaining[picked];
    remaining.splice(picked, 1);
    const res = scratch.place(piece);
    if (!res.ok) break;
    ordered.push(piece);
  }
  return { ordered: ordered.length === normalizedPieces(rawPieces).length ? ordered : normalizedPieces(rawPieces), ok: remaining.length === 0, stuck: remaining };
}
