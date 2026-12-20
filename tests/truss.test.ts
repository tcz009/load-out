import { describe, expect, it } from 'vitest';
import {
  COMPONENTS,
  COMPONENT_IDS,
  DIR_NAMES,
  PALETTE_GROUPS,
  axisOrientation,
  basisFor,
  canonicalizePlacement,
  componentsInGroup,
  findOrientationForDirs,
  getComponent,
  orientationCount,
  pieceKey,
  requireComponent,
  rotateVec,
  worldPortsFor,
} from '../src/truss/components';
import {
  ConstructionEngine,
  computeHint,
  orderTargetPieces,
  solveWithHints,
} from '../src/truss/engine';
import {
  diffPlacement,
  normalizedPieces,
  validateStructure,
} from '../src/truss/placement';
import { LEVELS, LEVEL_IDS, getLevel } from '../src/truss/levels';
import type { PlacedPiece, Vec3 } from '../src/truss/types';
import { LEVELS as ALL_LEVELS } from '../src/truss/levels';
import { dimensionsOf, drawingSheetSvg, drawingSvg, equipmentCsv, equipmentList, equipmentSummary, explodedOffset } from '../src/truss/drawings';

const GOALPOST_GRID = { width: 22, depth: 10, height: 10 };

function goalpostPieces(): PlacedPiece[] {
  const r = (componentId: string, anchor: Vec3, orientation = 0): PlacedPiece => ({ componentId, anchor: anchor as [number, number, number], orientation });
  const corner = (anchor: Vec3, dirs: Vec3[]): PlacedPiece => ({
    componentId: 'box-corner-2way',
    anchor: anchor as [number, number, number],
    orientation: findOrientationForDirs(requireComponent('box-corner-2way'), dirs)!,
  });
  return normalizedPieces([
    r('base-plate', [6, 0, 4]),
    r('base-plate', [14, 0, 4]),
    r('box-2', [6, 0, 4], 4),
    r('box-2', [14, 0, 4], 4),
    corner([6, 4, 4], [[0, -1, 0], [1, 0, 0]]),
    corner([14, 4, 4], [[0, -1, 0], [-1, 0, 0]]),
    r('box-4', [6, 4, 4], 0),
    r('brace-45', [6, 4, 4], 0),
    r('clamp', [8, 4, 4], 0),
    r('light-par', [8, 4, 4], 0),
    r('clamp', [12, 4, 4], 0),
    r('light-beam', [12, 4, 4], 0),
  ]);
}

function playEngine(target: PlacedPiece[], stock?: Record<string, number> | null): ConstructionEngine {
  return new ConstructionEngine({ grid: GOALPOST_GRID, target, stock });
}

describe('Truss Master — component library', () => {
  it('exposes the required catalogue: three truss families, all straight lengths, corners, supports and fixtures', () => {
    const lengths = ['0.5', '1', '1.5', '2', '2.5', '3', '4'];
    for (const family of ['box', 'tri', 'ladder']) {
      for (const len of lengths) {
        const c = getComponent(`${family}-${len}`);
        expect(c, `${family}-${len}`).toBeTruthy();
        expect(c!.span).toBe(Math.round(Number(len) * 2));
        expect(c!.ports).toHaveLength(2);
        expect(c!.ports.every((p) => p.gender === 'male' && p.trussEnd)).toBe(true);
      }
      for (const variant of ['corner-2way', 'corner-3way', 'tee', 'cross', 'curve-90', 'coupler']) {
        expect(getComponent(`${family}-${variant}`), `${family}-${variant}`).toBeTruthy();
      }
    }
    for (const id of ['brace-30', 'brace-45', 'brace-90', 'safety-clip', 'base-plate', 'tower-mast', 'outrigger', 'ballast', 'clamp', 'light-par', 'light-beam', 'led-panel', 'ring-hoop']) {
      expect(getComponent(id), id).toBeTruthy();
    }
    expect(COMPONENTS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(COMPONENT_IDS).size).toBe(COMPONENT_IDS.length);
    for (const c of COMPONENTS) {
      expect(c.weightKg).toBeGreaterThan(0);
      for (const p of c.ports) {
        expect(Number.isInteger(p.pos[0]) && Number.isInteger(p.pos[1]) && Number.isInteger(p.pos[2])).toBe(true);
        expect(Math.hypot(p.dir[0], p.dir[1], p.dir[2])).toBeCloseTo(1, 6);
      }
    }
  });

  it('groups the palette with supports first and every component reachable', () => {
    expect(PALETTE_GROUPS[0].id).toBe('support');
    const seen = new Set<string>();
    for (const g of PALETTE_GROUPS) for (const c of componentsInGroup(g.id)) seen.add(c.id);
    expect(seen.size).toBe(COMPONENTS.length);
  });

  it('every orientation basis is a proper signed permutation (det +1)', () => {
    for (const mode of ['cube', 'yaw', 'axis', 'fixed'] as const) {
      for (let i = 0; i < orientationCount(mode); i += 1) {
        const b = basisFor(mode, i);
        const det =
          b.ex[0] * (b.ey[1] * b.ez[2] - b.ey[2] * b.ez[1]) -
          b.ey[0] * (b.ex[1] * b.ez[2] - b.ex[2] * b.ez[1]) +
          b.ez[0] * (b.ex[1] * b.ey[2] - b.ex[2] * b.ey[1]);
        expect(Math.abs(det)).toBeCloseTo(1, 6);
        // each basis vector is axis aligned, unit length and orthogonal
        for (const v of [b.ex, b.ey, b.ez]) {
          expect(Math.hypot(v[0], v[1], v[2])).toBeCloseTo(1, 6);
          expect(Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2])).toBeCloseTo(1, 6);
        }
        expect(b.ex[0] * b.ey[0] + b.ex[1] * b.ey[1] + b.ex[2] * b.ey[2]).toBe(0);
      }
    }
    expect(orientationCount('cube')).toBe(24);
  });

  it('generates clamp mount points along horizontal trusses only, at one metre intervals', () => {
    const box4 = requireComponent('box-4');
    const horizontal = worldPortsFor(box4, { componentId: 'box-4', anchor: [0, 4, 0], orientation: 0 }, 0);
    const mounts = horizontal.filter((p) => p.generated);
    expect(mounts.map((m) => m.worldPos[0])).toEqual([2, 4, 6]);
    expect(mounts.every((m) => m.worldDir[1] === 1 && m.kind === 'mount')).toBe(true);
    const vertical = worldPortsFor(box4, { componentId: 'box-4', anchor: [0, 0, 0], orientation: 4 }, 0);
    expect(vertical.filter((p) => p.generated)).toHaveLength(0);
    const box05 = requireComponent('box-0.5');
    expect(worldPortsFor(box05, { componentId: 'box-0.5', anchor: [0, 0, 0], orientation: 0 }, 0).filter((p) => p.generated)).toHaveLength(0);
  });

  it('canonicalises trusses built from either end and symmetric junction rotations', () => {
    const box2 = requireComponent('box-2');
    // anchor at the low end, +X
    const a = canonicalizePlacement(box2, { componentId: 'box-2', anchor: [4, 0, 0], orientation: 0 });
    // anchor at the far end, -X
    const b = canonicalizePlacement(box2, { componentId: 'box-2', anchor: [8, 0, 0], orientation: 2 });
    expect(a).toEqual({ componentId: 'box-2', anchor: [4, 0, 0], orientation: 0 });
    expect(b).toEqual(a);
    expect(pieceKey(a)).toBe(pieceKey(b));
    // vertical down from a high anchor canonicalises to the same upright truss
    const down = canonicalizePlacement(box2, { componentId: 'box-2', anchor: [4, 4, 0], orientation: 5 });
    expect(down.anchor).toEqual([4, 0, 0]);
    expect(down.orientation).toBe(4);
    // Two cube rotations with the same socket set collapse to one canonical orientation.
    const corner = requireComponent('box-corner-2way');
    const dirsA = corner.ports.map((p) => rotateVec(basisFor('cube', 0), p.dir)).map((d) => d.join(',')).sort();
    let twin = -1;
    for (let i = 1; i < 24; i += 1) {
      const dirs = corner.ports.map((p) => rotateVec(basisFor('cube', i), p.dir)).map((d) => d.join(',')).sort();
      if (dirs.join('|') === dirsA.join('|')) {
        twin = i;
        break;
      }
    }
    expect(twin).toBeGreaterThan(0);
    const c1 = canonicalizePlacement(corner, { componentId: 'box-corner-2way', anchor: [2, 4, 2], orientation: twin });
    const c2 = canonicalizePlacement(corner, { componentId: 'box-corner-2way', anchor: [2, 4, 2], orientation: 0 });
    expect(pieceKey(c1)).toBe(pieceKey(c2));
  });

  it('finds a cube orientation for any octant corner socket pattern', () => {
    const corner = requireComponent('box-corner-3way');
    let found = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const dirs: Vec3[] = [[sx, 0, 0], [0, sy, 0], [0, 0, sz]];
      const o = findOrientationForDirs(corner, dirs);
      expect(o, JSON.stringify(dirs)).not.toBeUndefined();
      found += 1;
    }
    expect(found).toBe(8);
    // The corner can also be turned into a tower-top L: one down socket and one horizontal arm.
    const top = findOrientationForDirs(corner, [[0, -1, 0], [1, 0, 0], [0, 0, 1]]);
    expect(top).not.toBeUndefined();
    expect(axisOrientation('+x')).toBe(0);
    expect(DIR_NAMES['-z']).toEqual([0, 0, -1]);
  });
});

describe('Truss Master — goalpost first', () => {
  it('builds the goalpost target through the real placement rules and validates it', () => {
    const target = goalpostPieces();
    const check = validateStructure(target, GOALPOST_GRID);
    expect(check.issues).toEqual([]);
    expect(check.ok).toBe(true);
    expect(check.report.heightM).toBeCloseTo(2, 5); // top of steel; hanging fixtures add 0.5 m to the drawing envelope
    expect(check.report.supports).toBe(2);
    expect(check.report.lights).toBe(2);
    expect(check.report.needsStabiliser).toBe(false);

    const engine = playEngine(target);
    for (const p of target) {
      const res = engine.place(p);
      expect(res.ok, JSON.stringify(res.issues)).toBe(true);
    }
    const goal = engine.evaluateGoal();
    expect(goal.diff.exact).toBe(true);
    expect(goal.complete).toBe(true);
    expect(goal.diff.matched).toBe(target.length);
    expect(goal.structureOk).toBe(true);
  });

  it('solves the goalpost from an empty site using only hints and legal placements', () => {
    const target = goalpostPieces();
    const engine = playEngine(target);
    const first = computeHint(engine, target);
    expect(first.kind).toBe('place');
    const solved = solveWithHints(engine, target);
    expect(solved.solved).toBe(true);
    expect(solved.removed).toBe(0);
    expect(solved.placed).toBe(target.length);
    expect(engine.evaluateGoal().complete).toBe(true);
  });

  it('uses magnetic snap candidates: ground for supports, sockets for trusses, mounts for clamps', () => {
    const target = goalpostPieces();
    const engine = playEngine(target);
    // Ground candidates exist for base plates even on an empty site.
    const ground = engine.getCandidates('base-plate');
    expect(ground.length).toBeGreaterThan(100);
    expect(ground.every((c) => c.kind === 'ground' && c.placement.anchor[1] === 0)).toBe(true);
    const picked = engine.pickCandidate('base-plate', [6.2, 0, 4.1]);
    expect(picked?.placement).toEqual({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    expect(engine.place(picked!.placement).ok).toBe(true);

    // A truss snaps to the base plate's universal socket, pointing up.
    const trussCands = engine.getCandidates('box-2');
    expect(trussCands.length).toBeGreaterThan(0);
    const up = trussCands.find((c) => c.key === pieceKey(target[2]));
    expect(up).toBeTruthy();
    expect(up!.kind).toBe('port');
    expect(up!.placement.orientation).toBe(4);
    const hit = engine.pickCandidate('box-2', [6, 3.5, 4]);
    expect(hit?.key).toBe(up!.key);
    // The blueprint-matching candidate is sticky and flagged.
    expect(hit!.targetMatch).toBe(true);
    expect(engine.place(hit!.placement).ok).toBe(true);

    // Clamp cannot be placed until a truss with a mount exists (none yet on a vertical leg).
    expect(engine.getCandidates('clamp')).toHaveLength(0);
    // A second base is still a free ground choice.
    const base2 = engine.getCandidates('base-plate').find((c) => c.placement.anchor[0] === 14 && c.placement.anchor[2] === 4);
    expect(base2).toBeTruthy();
    expect(engine.place(base2!.placement).ok).toBe(true);
  });

  it('snaps a corner onto a tower top and a beam between two corners', () => {
    const target = goalpostPieces();
    const engine = playEngine(target);
    // Build legs + corner + beam in a player-plausible order (not the hint order).
    expect(engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 }).ok).toBe(true);
    expect(engine.place({ componentId: 'base-plate', anchor: [14, 0, 4], orientation: 0 }).ok).toBe(true);
    expect(engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 }).ok).toBe(true);
    expect(engine.place({ componentId: 'box-2', anchor: [14, 0, 4], orientation: 4 }).ok).toBe(true);
    // Corner candidate at the left tower top is found from the free spigot.
    const cornerKey = pieceKey(target[4]);
    const leftCorner = engine.getCandidates('box-corner-2way').find((c) => c.key === cornerKey);
    expect(leftCorner).toBeTruthy();
    expect(leftCorner!.targetMatch).toBe(true);
    expect(engine.place(leftCorner!.placement).ok).toBe(true);
    // The right corner is needed before the beam: a bare beam spigot may not rest on the tower top.
    const tooEarly = engine.getCandidates('box-4').find((c) => c.key === pieceKey(target[6]));
    expect(tooEarly, 'the beam cannot float its far spigot on a bare tower top').toBeUndefined();
    // Place the right corner, then the beam bridges corner socket to corner socket.
    const rightCorner = engine.getCandidates('box-corner-2way').find((c) => c.key === pieceKey(target[5]));
    expect(rightCorner).toBeTruthy();
    expect(engine.place(rightCorner!.placement).ok).toBe(true);
    const beamKey = pieceKey(target[6]);
    const beamCand = engine.getCandidates('box-4').find((c) => c.key === beamKey);
    expect(beamCand, 'beam candidate should exist between the two corner sockets').toBeTruthy();
    expect(engine.place(beamCand!.placement).ok).toBe(true);
    // Clamp + light now snap to the beam's generated mount at x=8.
    const clampCand = engine.getCandidates('clamp').find((c) => c.key === pieceKey(target[8]));
    expect(clampCand).toBeTruthy();
    expect(engine.place(clampCand!.placement).ok).toBe(true);
    const lightCand = engine.getCandidates('light-par').find((c) => c.key === pieceKey(target[9]));
    expect(lightCand).toBeTruthy();
    expect(engine.place(lightCand!.placement).ok).toBe(true);
  });

  it('rejects a light hung straight onto a bare truss mount with a helpful message', () => {
    const engine = playEngine([]);
    engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    engine.place({ componentId: 'box-corner-2way', anchor: [6, 4, 4], orientation: 2 });
    engine.place({ componentId: 'box-4', anchor: [6, 4, 4], orientation: 0 });
    // There is no clamp at [8,4,4]; the mount is a bare truss mount.
    const res = engine.place({ componentId: 'light-par', anchor: [8, 4, 4], orientation: 0 });
    expect(res.ok).toBe(false);
    expect(res.issues.some((i) => i.code === 'incompatible-port')).toBe(true);
    expect(res.issues.some((i) => /half-coupler|clamp/i.test(i.message))).toBe(true);
    expect(engine.explainNoPlacement('light-par', [8, 4, 4])).toMatch(/half-coupler clamp/i);
    expect(engine.getCandidates('light-par')).toHaveLength(0);
  });

  it('rejects a tri truss in a box socket and direct spigot-to-spigot joins', () => {
    const engine = playEngine([]);
    engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    // The universal base socket accepts any family, so a tri leg on a free base plate is fine.
    engine.place({ componentId: 'base-plate', anchor: [14, 0, 4], orientation: 0 });
    expect(engine.getCandidates('tri-2').some((c) => c.key === pieceKey({ componentId: 'tri-2', anchor: [14, 0, 4], orientation: 4 }))).toBe(true);
    // A tri truss does NOT fit a box corner socket though.
    expect(engine.place({ componentId: 'box-corner-2way', anchor: [6, 4, 4], orientation: 2 }).ok).toBe(true);
    expect(engine.getCandidates('tri-2').filter((c) => c.placement.anchor[1] === 4)).toHaveLength(0);
    const wrong = engine.place({ componentId: 'tri-2', anchor: [6, 4, 4], orientation: 0 });
    expect(wrong.ok).toBe(false);
    expect(wrong.issues.some((i) => i.code === 'incompatible-port')).toBe(true);
    expect(wrong.issues[0].message).toMatch(/box.*tri|tri.*box/i);
    expect(engine.explainNoPlacement('tri-2', [6, 4, 4])).toMatch(/mismatch|tri|box/i);

    // Two box trusses cannot meet spigot-to-spigot without a coupler.
    engine.place({ componentId: 'box-2', anchor: [6, 4, 4], orientation: 0 });
    const second = engine.place({ componentId: 'box-2', anchor: [10, 4, 4], orientation: 0 });
    expect(second.ok).toBe(false);
    expect(second.issues.some((i) => i.code === 'incompatible-port' && /spigot/i.test(i.message))).toBe(true);
    expect(engine.explainNoPlacement('box-2', [10, 4, 4])).toMatch(/spigot/i);

    // The in-line spigot coupler is the correct part for that joint.
    const coupler = engine.place({ componentId: 'box-coupler', anchor: [10, 4, 4], orientation: 0 });
    expect(coupler.ok, JSON.stringify(coupler.issues)).toBe(true);
    const after = engine.place({ componentId: 'box-2', anchor: [10, 4, 4], orientation: 0 });
    expect(after.ok, JSON.stringify(after.issues)).toBe(true);
  });

  it('enforces occupancy: no two pieces may claim the same lattice space', () => {
    const engine = playEngine([]);
    expect(engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 }).ok).toBe(true);
    const overlap = engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    expect(overlap.ok).toBe(false);
    expect(overlap.issues[0].code).toBe('occupied');
    // A ballast cannot sit on the base-plate cell either.
    const ballast = engine.place({ componentId: 'ballast', anchor: [6, 0, 4], orientation: 0 });
    expect(ballast.ok).toBe(false);
    // A truss through an occupied node is rejected.
    engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    const cross = engine.place({ componentId: 'box-2', anchor: [6, 4, 4], orientation: 0 });
    expect(cross.ok).toBe(false);
    expect(cross.issues.some((i) => i.code === 'occupied' || i.code === 'not-connected' || i.code === 'unjointed-end')).toBe(true);
    // Out-of-bounds and off-grid anchors are rejected.
    expect(engine.place({ componentId: 'base-plate', anchor: [-1, 0, 0], orientation: 0 }).issues[0].code).toBe('out-of-bounds');
    expect(engine.place({ componentId: 'base-plate', anchor: [6.5, 0, 4], orientation: 0 }).issues[0].code).toBe('bad-anchor');
    const levitating = engine.place({ componentId: 'base-plate', anchor: [6, 2, 4], orientation: 0 });
    expect(levitating.ok).toBe(false);
    expect(levitating.issues.some((i) => i.code === 'bad-anchor')).toBe(true);
    expect(levitating.issues.some((i) => i.code === 'occupied')).toBe(true);
    // A collinear overlapping truss is occupied.
    engine.place({ componentId: 'box-4', anchor: [6, 4, 4], orientation: 0 });
    const overlapTruss = engine.place({ componentId: 'box-2', anchor: [10, 4, 4], orientation: 0 });
    expect(overlapTruss.ok).toBe(false);
  });

  it('supports undo / redo and restores stock counts', () => {
    const stock: Record<string, number> = { 'base-plate': 2, 'box-2': 2, 'box-corner-2way': 2, 'box-4': 1, 'brace-45': 1, clamp: 2, 'light-par': 1, 'light-beam': 1 };
    const engine = playEngine(goalpostPieces(), { ...stock });
    expect(engine.canUndo).toBe(false);
    expect(engine.canRedo).toBe(false);
    expect(engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 }).ok).toBe(true);
    expect(engine.stock!['base-plate']).toBe(1);
    expect(engine.place({ componentId: 'base-plate', anchor: [14, 0, 4], orientation: 0 }).ok).toBe(true);
    expect(engine.stock!['base-plate']).toBe(0);
    const noStock = engine.place({ componentId: 'base-plate', anchor: [2, 0, 4], orientation: 0 });
    expect(noStock.ok).toBe(false);
    expect(noStock.issues.some((i) => i.code === 'no-stock')).toBe(true);

    expect(engine.canUndo).toBe(true);
    expect(engine.undo()).toBe(true);
    expect(engine.stock!['base-plate']).toBe(1);
    expect(engine.pieces).toHaveLength(1);
    expect(engine.canRedo).toBe(true);
    expect(engine.redo()).toBe(true);
    expect(engine.stock!['base-plate']).toBe(0);
    expect(engine.pieces).toHaveLength(2);

    // A new placement clears the redo stack.
    engine.undo();
    engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    expect(engine.canRedo).toBe(false);

    // Removing returns stock and is undoable.
    const key = pieceKey({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    expect(engine.remove(key).ok).toBe(true);
    expect(engine.stock!['box-2']).toBe(2);
    expect(engine.undo()).toBe(true);
    expect(engine.pieces.some((p) => pieceKey(p) === key)).toBe(true);
    expect(engine.stock!['box-2']).toBe(1);

    // Reset returns to the mode's starting state and clears history.
    engine.reset();
    expect(engine.pieces).toHaveLength(0);
    expect(engine.canUndo).toBe(false);
    expect(engine.stock).toEqual(stock);
  });

  it('starts a limited-stock engine with pre-placed pieces and only the missing stock', () => {
    const target = goalpostPieces();
    const initial = target.slice(0, 8);
    const stock: Record<string, number> = { clamp: 2, 'light-par': 1, 'light-beam': 1 };
    const engine = new ConstructionEngine({ grid: GOALPOST_GRID, target, initialPieces: initial, stock });
    expect(engine.pieces).toHaveLength(8);
    expect(engine.stock!['base-plate']).toBeUndefined();
    expect(engine.getCandidates('base-plate')).toHaveLength(0);
    expect(engine.getCandidates('clamp').length).toBeGreaterThan(0);
    const solved = solveWithHints(engine, target);
    expect(solved.solved).toBe(true);
    expect(solved.placed).toBe(4);
    expect(engine.stock).toEqual({ clamp: 0, 'light-par': 0, 'light-beam': 0 });
  });

  it('hints remove stray pieces before placing and always return a legal move', () => {
    const target = goalpostPieces();
    const engine = playEngine(target);
    engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    // A valid but off-blueprint ballast is a stray piece.
    expect(engine.place({ componentId: 'ballast', anchor: [5, 0, 3], orientation: 0 }).ok).toBe(true);
    const hint = computeHint(engine, target);
    expect(hint.kind).toBe('remove');
    if (hint.kind === 'remove') {
      expect(hint.key).toBe(pieceKey({ componentId: 'ballast', anchor: [5, 0, 3], orientation: 0 }));
      expect(engine.remove(hint.key).ok).toBe(true);
    }
    const solved = solveWithHints(engine, target);
    expect(solved.solved).toBe(true);

    // Every hint step on a fresh engine is a legal placement.
    const fresh = playEngine(target);
    for (let i = 0; i < target.length; i += 1) {
      const h = computeHint(fresh, target);
      expect(h.kind).toBe('place');
      if (h.kind === 'place') {
        const res = fresh.place(h.piece);
        expect(res.ok, `hint ${i}: ${JSON.stringify(res.issues)}`).toBe(true);
      }
    }
    expect(fresh.evaluateGoal().complete).toBe(true);
    expect(computeHint(fresh, target).kind).toBe('none');
  });

  it('diffPlacement reports matched, missing and extra pieces as multisets', () => {
    const target = goalpostPieces();
    const placed = target.slice(0, 10);
    const diff = diffPlacement(placed, target);
    expect(diff.matched).toBe(10);
    expect(diff.total).toBe(12);
    expect(diff.missing).toHaveLength(2);
    expect(diff.extra).toHaveLength(0);
    expect(diff.exact).toBe(false);
    // Swap one light: one extra + one missing.
    const swapped = [...placed, { componentId: 'light-beam', anchor: [8, 4, 4] as [number, number, number], orientation: 0 }];
    const d2 = diffPlacement(swapped, target);
    expect(d2.extra.length).toBe(1);
    expect(d2.extra[0].componentId).toBe('light-beam');
    expect(d2.missingKeys.some((k) => k.startsWith('clamp@12,4,4'))).toBe(true);
  });

  it('flags an unjointed truss end and unsupported parts in a hand-built broken state', () => {
    // Two trusses touching at a node with no junction.
    const broken: PlacedPiece[] = [
      { componentId: 'base-plate', anchor: [4, 0, 4], orientation: 0 },
      { componentId: 'base-plate', anchor: [10, 0, 4], orientation: 0 },
      { componentId: 'box-2', anchor: [4, 0, 4], orientation: 4 },
      { componentId: 'box-2', anchor: [10, 0, 4], orientation: 4 },
      { componentId: 'box-corner-2way', anchor: [4, 4, 4], orientation: 2 },
      { componentId: 'box-2', anchor: [4, 4, 4], orientation: 0 },
      { componentId: 'box-2', anchor: [8, 4, 4], orientation: 2 }, // ends at [4,4,4]? overlaps & clashes
    ];
    const check = validateStructure(broken, GOALPOST_GRID);
    expect(check.ok).toBe(false);
    expect(check.issues.length).toBeGreaterThan(0);
    // A truss floating in mid-air is unsupported.
    const floating = validateStructure([{ componentId: 'box-2', anchor: [4, 5, 4], orientation: 0 }], GOALPOST_GRID);
    expect(floating.issues.some((i) => i.code === 'unsupported' || i.code === 'no-support')).toBe(true);
  });

  it('enforces the stabiliser rule for structures 3 m and taller', () => {
    const base = (): PlacedPiece[] => [
      { componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 },
      { componentId: 'box-3', anchor: [6, 0, 4], orientation: 4 },
    ];
    const noStab = validateStructure(base(), GOALPOST_GRID);
    expect(noStab.report.heightM).toBe(3);
    expect(noStab.report.needsStabiliser).toBe(true);
    expect(noStab.ok).toBe(false);
    expect(noStab.issues.some((i) => i.code === 'needs-stabiliser')).toBe(true);

    const withOutrigger = validateStructure([...base(), { componentId: 'outrigger', anchor: [6, 0, 4], orientation: 0 }], GOALPOST_GRID);
    expect(withOutrigger.report.stabilisers).toBe(1);
    expect(withOutrigger.ok).toBe(true);

    const withBallast = validateStructure([...base(), { componentId: 'ballast', anchor: [6, 0, 5], orientation: 0 }], GOALPOST_GRID);
    expect(withBallast.ok).toBe(true);
    expect(withBallast.report.ballastKg).toBe(25);
    // Ballast needs to sit next to a support.
    const strayBallast = validateStructure([{ componentId: 'ballast', anchor: [2, 0, 2], orientation: 0 }], GOALPOST_GRID);
    expect(strayBallast.ok).toBe(false);
    expect(strayBallast.issues.some((i) => i.code === 'needs-support')).toBe(true);
  });

  it('rejects a base plate or outrigger at the wrong height and validates node rigging', () => {
    const engine = playEngine([]);
    expect(engine.place({ componentId: 'outrigger', anchor: [6, 3, 4], orientation: 0 }).ok).toBe(false);
    engine.place({ componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 });
    engine.place({ componentId: 'box-2', anchor: [6, 0, 4], orientation: 4 });
    engine.place({ componentId: 'box-corner-2way', anchor: [6, 4, 4], orientation: 2 });
    // A brace snaps onto the corner junction's node.
    const braceCand = engine.getCandidates('brace-45').find((c) => c.placement.anchor.join(',') === '6,4,4');
    expect(braceCand).toBeTruthy();
    expect(engine.place(braceCand!.placement).ok).toBe(true);
    // Only one rigging aux item per node.
    const second = engine.place({ componentId: 'safety-clip', anchor: [6, 4, 4], orientation: 0 });
    expect(second.ok).toBe(false);
    expect(second.issues[0].code).toBe('occupied');
    // An outrigger snaps to the base and extends outward; the cells it claims block another base.
    const out = engine.place({ componentId: 'outrigger', anchor: [6, 0, 4], orientation: 0 });
    expect(out.ok).toBe(true);
    expect(engine.place({ componentId: 'base-plate', anchor: [7, 0, 4], orientation: 0 }).ok).toBe(false);
  });
});

describe('Truss Master — building order and 20 validated levels', () => {
  it('orderTargetPieces re-orders an arbitrarily shuffled target into a legal build sequence', () => {
    const target = goalpostPieces();
    const shuffled = [...target].reverse();
    const res = orderTargetPieces(shuffled, GOALPOST_GRID);
    expect(res.ok).toBe(true);
    expect(res.stuck).toEqual([]);
    expect(res.ordered).toHaveLength(target.length);
    expect(['base-plate', 'tower-mast']).toContain(res.ordered[0].componentId);
    // The re-ordered list is playable straight through.
    const engine = playEngine(target);
    for (const p of res.ordered) expect(engine.place(p).ok).toBe(true);
    expect(engine.evaluateGoal().complete).toBe(true);
  });

  it('ships exactly 20 blueprints with the required names and ids', () => {
    expect(LEVELS).toHaveLength(20);
    expect(new Set(LEVEL_IDS).size).toBe(20);
    const expected = [
      'goalpost',
      'entrance-arch',
      'square-exhibition-stand',
      'dj-booth-surround',
      'lighting-tower',
      'rectangular-grid',
      'exhibition-cube',
      'multi-section-stand',
      'circular-rig',
      'festival-entrance',
      'led-surround',
      'corporate-stand',
      'exhibition-island',
      'grid-with-internal-junctions',
      'outdoor-structure',
      'multi-level-stand',
      'concert-stage',
      'festival-stage',
      'arena',
      'stadium',
    ];
    expect(LEVEL_IDS).toEqual(expected);
    for (const [i, level] of LEVELS.entries()) {
      expect(level.schema).toBe('loadout.truss.level');
      expect(level.version).toBe(1);
      expect(level.order).toBe(i + 1);
      expect(level.kind).toBe('career');
      expect(level.name.length).toBeGreaterThan(2);
      expect(level.pieces.length).toBeGreaterThanOrEqual(12);
      expect(level.par.timeSec).toBeGreaterThanOrEqual(60);
      expect(level.difficulty).toBeGreaterThanOrEqual(1);
      expect(level.difficulty).toBeLessThanOrEqual(5);
    }
    expect(LEVELS[0].id).toBe('goalpost');
    expect(LEVELS[0].difficulty).toBe(1);
    expect(LEVELS[19].id).toBe('stadium');
  });

  it('validates every blueprint against the real rules and proves each is solvable from scratch with hints', () => {
    for (const level of ALL_LEVELS) {
      const structure = validateStructure(level.pieces, level.grid);
      expect(structure.ok, `${level.id}: ${JSON.stringify(structure.issues.slice(0, 5))}`).toBe(true);
      expect(structure.issues, level.id).toEqual([]);
      // Target list is already a legal build order.
      const engine = new ConstructionEngine({ grid: level.grid, target: level.pieces });
      for (const [i, piece] of level.pieces.entries()) {
        const check = engine.check(piece);
        expect(check.ok, `${level.id} target piece ${i} ${JSON.stringify(piece)}: ${JSON.stringify(check.issues)}`).toBe(true);
        expect(engine.place(piece).ok).toBe(true);
      }
      expect(engine.evaluateGoal().complete, level.id).toBe(true);
      // And the hint solver gets there from an empty site.
      const fresh = new ConstructionEngine({ grid: level.grid, target: level.pieces });
      const solved = solveWithHints(fresh, level.pieces, 700);
      expect(solved.solved, `${level.id} hint solve`).toBe(true);
      expect(solved.placed, level.id).toBe(level.pieces.length);
      expect(solved.removed, level.id).toBe(0);
      expect(fresh.evaluateGoal().complete, level.id).toBe(true);
    }
  });

  it('every blueprint includes base plates, structural trusses, junctions and at least one fixture', () => {
    for (const level of LEVELS) {
      const summary = equipmentSummary(level.pieces);
      const ids = new Set(level.pieces.map((p) => p.componentId));
      expect(summary.supports, `${level.id} supports`).toBeGreaterThanOrEqual(1);
      expect(summary.lights + summary.leds + summary.hoops, `${level.id} fixtures`).toBeGreaterThanOrEqual(1);
      expect(summary.clamps, `${level.id} clamps`).toBeGreaterThanOrEqual(summary.lights + summary.leds + summary.hoops);
      expect([...ids].some((id) => getComponent(id)?.category === 'truss'), level.id).toBe(true);
      expect([...ids].some((id) => ['junction', 'coupler'].includes(getComponent(id)?.category ?? '')), level.id).toBe(true);
      const dims = dimensionsOf(level.pieces);
      expect(dims.widthM, level.id).toBeGreaterThanOrEqual(2);
      expect(dims.heightM, level.id).toBeGreaterThanOrEqual(1.5);
      // Pieces fit inside the declared grid.
      for (const p of level.pieces) {
        const c = requireComponent(p.componentId);
        expect(p.anchor[0]).toBeGreaterThanOrEqual(0);
        expect(p.anchor[0]).toBeLessThan(level.grid.width);
        expect(p.anchor[1]).toBeGreaterThanOrEqual(0);
        expect(p.anchor[1]).toBeLessThan(level.grid.height);
        expect(p.anchor[2]).toBeGreaterThanOrEqual(0);
        expect(p.anchor[2]).toBeLessThan(level.grid.depth);
        expect(c.id).toBe(p.componentId);
      }
    }
  });

  it('uses all three truss families and the full spread of requested component types', () => {
    const all = new Set(LEVELS.flatMap((l) => l.pieces.map((p) => p.componentId)));
    expect([...all].some((id) => id.startsWith('box-'))).toBe(true);
    expect([...all].some((id) => id.startsWith('tri-'))).toBe(true);
    expect([...all].some((id) => id.startsWith('ladder-'))).toBe(true);
    for (const id of ['base-plate', 'tower-mast', 'outrigger', 'ballast', 'clamp', 'light-par', 'light-beam', 'led-panel', 'ring-hoop', 'brace-45', 'safety-clip', 'box-corner-2way', 'box-corner-3way', 'box-tee', 'box-cross', 'box-curve-90', 'box-coupler', 'tri-coupler', 'tri-tee', 'ladder-tee']) {
      expect(all.has(id), `level content uses ${id}`).toBe(true);
    }
  });

  it('keeps heights, stabilisers and difficulty progression credible', () => {
    for (const level of LEVELS) {
      const report = validateStructure(level.pieces, level.grid).report;
      if (report.heightM >= 3) expect(report.stabilisers, `${level.id} needs stabilisers`).toBeGreaterThanOrEqual(1);
    }
    // First blueprint is a 2 m goalpost; the stadium is the biggest.
    expect(validateStructure(LEVELS[0].pieces, LEVELS[0].grid).report.heightM).toBeLessThan(3);
    expect(LEVELS[19].pieces.length).toBeGreaterThan(LEVELS[0].pieces.length);
    expect(Math.max(...LEVELS.map((l) => l.pieces.length))).toBe(LEVELS[19].pieces.length);
    // Goalpost is the exact 12-piece intro fixture from the brief.
    expect(LEVELS[0].pieces).toHaveLength(12);
  });
});

describe('Truss Master — drawing outputs', () => {
  const goalpost = getLevel('goalpost')!;

  it('computes dimensions and an equipment schedule from target data', () => {
    const dims = dimensionsOf(goalpost.pieces);
    expect(dims.widthM).toBe(5); // 4 m clear span + 0.5 m base plates
    expect(dims.depthM).toBe(1);
    expect(dims.heightM).toBe(2.5); // 2 m steel + hanging fixtures
    const lines = equipmentList(goalpost.pieces);
    const qty = (id: string) => lines.find((l) => l.componentId === id)?.quantity ?? 0;
    expect(qty('base-plate')).toBe(2);
    expect(qty('box-2')).toBe(2);
    expect(qty('box-4')).toBe(1);
    expect(qty('box-corner-2way')).toBe(2);
    expect(qty('clamp')).toBe(2);
    expect(qty('light-par')).toBe(1);
    expect(qty('light-beam')).toBe(1);
    expect(qty('brace-45')).toBe(1);
    const summary = equipmentSummary(goalpost.pieces);
    expect(summary.pieces).toBe(12);
    expect(summary.lights).toBe(2);
    expect(summary.clamps).toBe(2);
    expect(summary.totalWeightKg).toBeCloseTo(lines.reduce((s, l) => s + l.totalWeightKg, 0), 1);
    expect(summary.totalWeightKg).toBeGreaterThan(70);
  });

  it('draws labelled SVG blueprints for front, side, plan and iso without NaN', () => {
    for (const view of ['front', 'side', 'plan', 'iso'] as const) {
      const svg = drawingSvg(goalpost.pieces, view, { title: 'Goalpost' });
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain('</svg>');
      expect(svg).toContain('Goalpost');
      expect(svg).not.toMatch(/NaN|undefined/);
      expect(svg).toContain('Base plate');
      expect(svg).toContain('Box 4 m');
      expect(svg).toContain('Par wash');
      expect(svg).toContain('Beam head');
      if (view === 'front') {
        expect(svg).toContain('5 m');
        expect(svg).toContain('2.5 m');
      }
      if (view === 'plan') {
        expect(svg).toContain('1 m');
      }
    }
    // Labels and dimensions can be switched off.
    const bare = drawingSvg(goalpost.pieces, 'front', { labels: false, dimensions: false });
    expect(bare).not.toContain('Box 4 m');
    expect(bare).not.toContain('>5 m<');
  });

  it('composes a drawing sheet with four views and an equipment schedule', () => {
    const sheet = drawingSheetSvg(goalpost.pieces, 'Goalpost');
    expect(sheet).toContain('Goalpost — Blueprint Sheet');
    expect(sheet).toContain('EQUIPMENT SCHEDULE');
    expect(sheet).toContain('Base plate 0.5 m');
    expect(sheet).toContain('Box truss 4 m');
    expect((sheet.match(/<svg /g) ?? []).length).toBeGreaterThanOrEqual(4);
    // Big level still renders cleanly.
    const stadium = getLevel('stadium')!;
    const big = drawingSheetSvg(stadium.pieces, 'Stadium');
    expect(big).not.toMatch(/NaN|undefined/);
    expect(big.length).toBeGreaterThan(20_000);
  });

  it('produces exploded-view offsets that lift fixtures above structure', () => {
    const center = { x: 10, z: 4 };
    const clampPiece: PlacedPiece = { componentId: 'clamp', anchor: [12, 4, 4], orientation: 0 };
    const lightPiece: PlacedPiece = { componentId: 'light-beam', anchor: [12, 4, 4], orientation: 0 };
    const trussPiece: PlacedPiece = { componentId: 'box-4', anchor: [6, 4, 4], orientation: 0 };
    expect(explodedOffset(lightPiece, center, 0)).toEqual([0, 0, 0]);
    const l = explodedOffset(lightPiece, center, 1);
    const c = explodedOffset(clampPiece, center, 1);
    const t = explodedOffset(trussPiece, center, 1);
    expect(l[1]).toBeGreaterThan(c[1]);
    expect(c[1]).toBeGreaterThan(t[1]);
    expect(l[1]).toBeGreaterThan(2);
    expect(l[0]).toBeGreaterThan(0); // outward from centre
    expect(explodedOffset(lightPiece, center, 0.5)[1]).toBeCloseTo(l[1] / 2, 6);
    expect(equipmentSummary(goalpost.pieces).ballastKg).toBe(0);
  });

  it('exports a CSV equipment list with quantities and weights', () => {
    const csv = equipmentCsv(goalpost.pieces);
    const rows = csv.trim().split('\n');
    expect(rows[0]).toBe('component_id,name,category,quantity,unit_weight_kg,total_weight_kg');
    expect(rows.some((r) => r.startsWith('base-plate,') && r.includes(',2,'))).toBe(true);
    expect(rows.length).toBe(equipmentList(goalpost.pieces).length + 1);
  });
});
