/**
 * Truss Master — the 20 career blueprints (LOAD OUT v2.0).
 *
 * Every level is data: a half-metre grid, a target structure built from the
 * shared component catalog and a build-order target. Targets are re-ordered
 * through the real construction rules (`orderTargetPieces`) at module load, so
 * a level whose pieces cannot actually be assembled fails loudly in tests.
 *
 * Authoring helpers below are a tiny rig DSL: supports -> stacks -> grid roof
 * -> junctions -> fixtures. Coordinates are grid cells (1 cell = 0.5 m).
 */
import {
  axisOrientation,
  canonicalizePlacement,
  DIR_NAMES,
  findOrientationForDirs,
  requireComponent,
  type WorldPort,
} from './components';
import { orderTargetPieces } from './engine';
import type {
  Family,
  GridPos,
  GridSize,
  LevelDef,
  PlacedPiece,
  StageTheme,
  Vec3,
} from './types';
import { SCHEMA_LEVEL, LEVEL_VERSION } from './types';

/* -------------------------------------------------------------------------- */
/* Rig builder                                                                */
/* -------------------------------------------------------------------------- */

const LEN_LABEL: Record<number, string> = { 1: '0.5', 2: '1', 3: '1.5', 4: '2', 5: '2.5', 6: '3', 8: '4' };
const SPANS_DESC = [8, 6, 5, 4, 3, 2, 1];

function trussId(family: Family, spanCells: number): string {
  const label = LEN_LABEL[spanCells];
  if (!label) throw new Error(`No ${family} truss of ${spanCells} grid cells (${spanCells * 0.5} m)`);
  return `${family}-${label}`;
}

type DirName = keyof typeof DIR_NAMES;

class Rig {
  readonly pieces: PlacedPiece[] = [];
  constructor(readonly grid: GridSize, readonly family: Family = 'box') {}

  add(componentId: string, anchor: Vec3, orientation = 0): this {
    const comp = requireComponent(componentId);
    const placement = canonicalizePlacement(comp, { componentId, anchor: [...anchor] as GridPos, orientation });
    this.pieces.push(placement);
    return this;
  }

  base(x: number, z: number): this {
    return this.add('base-plate', [x, 0, z], 0);
  }

  /** Base plate + stacked truss column (with in-line couplers where needed). Returns top Y. */
  stack(x: number, z: number, heightCells: number, family: Family = this.family, withBase = true): number {
    if (withBase) this.base(x, z);
    let y = 0;
    let remaining = heightCells;
    let first = true;
    while (remaining > 0) {
      const span = SPANS_DESC.find((s) => s <= remaining);
      if (!span) throw new Error(`Cannot stack ${heightCells} cells in 0.5 m sections`);
      if (!first) this.add(`${family}-coupler`, [x, y, z], 4);
      this.add(trussId(family, span), [x, y, z], 4);
      y += span;
      remaining -= span;
      first = false;
    }
    return y;
  }

  /** Tower mast (2 m, integrated base). Returns the top Y. */
  mast(x: number, z: number): number {
    this.add('tower-mast', [x, 0, z], 0);
    return 4;
  }

  /** Base plate + truss column at each of the four roof-grid corners. */
  cornerTowers(xs: number[], zs: number[], y: number, family: Family = this.family): this {
    const corners: Array<[number, number]> = [
      [xs[0], zs[0]],
      [xs[xs.length - 1], zs[0]],
      [xs[0], zs[zs.length - 1]],
      [xs[xs.length - 1], zs[zs.length - 1]],
    ];
    for (const [x, z] of corners) this.stack(x, z, y, family);
    return this;
  }

  junction(family: Family, variant: string, anchor: Vec3, worldDirs: DirName[]): this {
    const comp = requireComponent(`${family}-${variant}`);
    const dirs = worldDirs.map((d) => DIR_NAMES[d]);
    // A family coupler is the straight-through "junction" for opposite sockets.
    if (dirs.length === 2 && dirs[0][0] === -dirs[1][0] && dirs[0][1] === -dirs[1][1] && dirs[0][2] === -dirs[1][2]) {
      const axis: DirName = dirs[0][2] !== 0 ? '+z' : dirs[0][0] !== 0 ? '+x' : '+y';
      return this.add(`${family}-coupler`, anchor, axisOrientation(axis));
    }
    const o = findOrientationForDirs(comp, dirs);
    if (o === undefined) throw new Error(`No ${comp.id} orientation with sockets ${worldDirs.join(',')}`);
    return this.add(comp.id, anchor, o);
  }

  beam(family: Family, from: Vec3, dir: '+x' | '-x' | '+z' | '-z', spanCells: number): this {
    const id = trussId(family, spanCells);
    if (dir === '+x' || dir === '-x') {
      if (from[1] !== from[1] || from[0] === undefined) throw new Error('bad beam anchor');
    }
    return this.add(id, from, axisOrientation(dir));
  }

  /**
   * Rectangular roof grid: towers at the four corners, beams along every bay,
   * and the right junction at each node (3-way corner at towers, T at edge
   * nodes, cross at interior nodes, coupler for straight-through nodes).
   * Returns the corner top coordinates.
   */
  gridTop(xs: number[], zs: number[], y: number, family: Family = this.family): this {
    const nx = xs.length;
    const nz = zs.length;
    if (nx < 2 || nz < 1) throw new Error('gridTop needs at least two columns and one row');
    const at = (i: number, j: number): Vec3 => [xs[i], y, zs[j]];

    const nodeDirs = (i: number, j: number): DirName[] => {
      const dirs: DirName[] = [];
      if (i > 0) dirs.push('-x');
      if (i < nx - 1) dirs.push('+x');
      if (j > 0) dirs.push('-z');
      if (j < nz - 1) dirs.push('+z');
      return dirs;
    };

    const addNode = (i: number, j: number) => {
      const dirs = nodeDirs(i, j);
      const isCorner = (i === 0 || i === nx - 1) && (j === 0 || j === nz - 1);
      if (isCorner) {
        const withDown: DirName[] = ['-y', ...dirs];
        this.junction(family, withDown.length === 2 ? 'corner-2way' : 'corner-3way', at(i, j), withDown);
      } else if (dirs.length === 2) {
        this.junction(family, 'corner-2way', at(i, j), dirs);
      } else if (dirs.length === 3) {
        this.junction(family, 'tee', at(i, j), dirs);
      } else if (dirs.length === 4) {
        this.junction(family, 'cross', at(i, j), dirs);
      } else {
        throw new Error(`Unsupported grid node with ${dirs.length} arms`);
      }
    };

    // Corner junctions bolt onto the tower tops first.
    addNode(0, 0);
    addNode(nx - 1, 0);
    if (nz > 1) {
      addNode(0, nz - 1);
      addNode(nx - 1, nz - 1);
    }

    // Build row by row. Each new row is hung off the previous row with Z beams:
    //   Z beams -> edge tees -> X beams with their internal junctions.
    for (let j = 0; j < nz; j += 1) {
      if (j > 0) {
        // Z beams from the previous row into this row's node positions.
        for (let i = 0; i < nx; i += 1) {
          this.beam(family, at(i, j - 1), '+z', zs[j] - zs[j - 1]);
        }
        // Left and right edge tees (corner nodes already exist on the last row).
        if (j < nz - 1) {
          addNode(0, j);
          addNode(nx - 1, j);
        }
      }
      for (let i = 1; i < nx; i += 1) {
        this.beam(family, at(i - 1, j), '+x', xs[i] - xs[i - 1]);
        if (i < nx - 1) addNode(i, j);
      }
    }
    return this;
  }

  clamp(x: number, y: number, z: number): this {
    return this.add('clamp', [x, y, z], 0);
  }

  light(x: number, y: number, z: number, kind: 'light-par' | 'light-beam' = 'light-par', yaw = 0): this {
    this.clamp(x, y, z);
    return this.add(kind, [x, y, z], yaw);
  }

  led(x: number, y: number, z: number, yaw = 0): this {
    this.clamp(x, y, z);
    return this.add('led-panel', [x, y, z], yaw);
  }

  hoop(x: number, y: number, z: number, yaw = 0): this {
    this.clamp(x, y, z);
    return this.add('ring-hoop', [x, y, z], yaw);
  }

  outrigger(x: number, z: number, yaw: 0 | 1 | 2 | 3): this {
    return this.add('outrigger', [x, 0, z], yaw);
  }

  ballast(x: number, z: number): this {
    return this.add('ballast', [x, 0, z], 0);
  }

  brace(x: number, y: number, z: number, kind: 'brace-30' | 'brace-45' | 'brace-90' = 'brace-45'): this {
    return this.add(kind, [x, y, z], 0);
  }

  clip(x: number, y: number, z: number): this {
    return this.add('safety-clip', [x, y, z], 0);
  }
}

/* -------------------------------------------------------------------------- */
/* Level drafts                                                               */
/* -------------------------------------------------------------------------- */

interface LevelDraft {
  id: string;
  name: string;
  tagline: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  theme: StageTheme;
  grid: GridSize;
  raw: PlacedPiece[];
  skills?: string[];
  technicalNotes?: string;
}

function parFor(pieceCount: number): { timeSec: number; buildSeconds: number } {
  const timeSec = Math.max(60, Math.round(30 + pieceCount * 6));
  return { timeSec, buildSeconds: timeSec };
}

/* 1 — Goalpost ------------------------------------------------------------- */
function goalpost(): LevelDraft {
  const r = new Rig({ width: 22, depth: 10, height: 10 }, 'box');
  r.base(6, 4).base(14, 4);
  r.add('box-2', [6, 0, 4], 4).add('box-2', [14, 0, 4], 4);
  r.junction('box', 'corner-2way', [6, 4, 4], ['-y', '+x']);
  r.junction('box', 'corner-2way', [14, 4, 4], ['-y', '-x']);
  r.beam('box', [6, 4, 4], '+x', 8);
  r.brace(6, 4, 4, 'brace-45');
  r.light(8, 4, 4, 'light-par', 0);
  r.light(12, 4, 4, 'light-beam', 0);
  return {
    id: 'goalpost',
    name: 'Goalpost',
    tagline: 'Two legs. One beam. Start here.',
    description:
      'The classic first rig: a base plate and a 2 m box leg at each end, a 90° corner on top, then one 4 m beam across. Brace the left corner, clamp on the lights and you are done.',
    difficulty: 1,
    theme: 'warehouse',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Base plates', '90° corners', 'Clamps & lights'],
    technicalNotes:
      '2 m legs carry a 4 m box beam at 2 m. 4.0 m clear span; no stabiliser needed below the 3 m threshold. 2 m + 2 m legs = 2.0 m top of steel.',
  };
}

/* 2 — Entrance Arch --------------------------------------------------------- */
function entranceArch(): LevelDraft {
  const r = new Rig({ width: 26, depth: 16, height: 12 }, 'box');
  r.base(8, 8).base(16, 8);
  r.add('box-2.5', [8, 0, 8], 4).add('box-2.5', [16, 0, 8], 4);
  r.junction('box', 'corner-2way', [8, 5, 8], ['-y', '+x']);
  r.junction('box', 'corner-2way', [16, 5, 8], ['-y', '-x']);
  r.beam('box', [8, 5, 8], '+x', 8);
  r.brace(8, 5, 8, 'brace-45').brace(16, 5, 8, 'brace-45');
  r.outrigger(8, 8, 2).outrigger(16, 8, 0);
  r.ballast(8, 9);
  r.led(10, 5, 8, 0);
  r.light(12, 5, 8, 'light-par', 0);
  r.led(14, 5, 8, 0);
  return {
    id: 'entrance-arch',
    name: 'Entrance Arch',
    tagline: 'A 4 m doorway that says “this way in”.',
    description:
      'A 2.5 m clear entrance arch. Two 2.5 m legs and a 4 m beam, braced top corners, outriggers and a ballast block, with a two-panel LED header either side of a centre par can.',
    difficulty: 2,
    theme: 'festival',
    grid: r.grid,
    raw: r.pieces,
    skills: ['LED panels', 'Outriggers & ballast', 'Braced corners'],
    technicalNotes: '4.0 m clear opening, 2.5 m to underside of the beam. LED panels are 2 m x 1 m, hung at 1 m centres on 2 m clamps.',
  };
}

/* 3 — Square Exhibition Stand ---------------------------------------------- */
function squareExhibitionStand(): LevelDraft {
  const r = new Rig({ width: 22, depth: 22, height: 10 }, 'box');
  const x0 = 7;
  const z0 = 7;
  const xs = [x0, x0 + 6];
  const zs = [z0, z0 + 6];
  const y = 4;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(x0, y, z0, 'brace-90').brace(x0 + 6, y, z0 + 6, 'brace-90');
  // Front wall (faces +Z): LED + light. Back wall: LED + moving head.
  r.led(x0 + 2, y, z0, 0);
  r.light(x0 + 4, y, z0, 'light-par', 0);
  r.led(x0 + 2, y, z0 + 6, 2);
  r.light(x0 + 4, y, z0 + 6, 'light-beam', 2);
  return {
    id: 'square-exhibition-stand',
    name: 'Square Exhibition Stand',
    tagline: '3 m × 3 m of open-fronted expo rig.',
    description:
      'Four 2 m legs, four 3 m roof beams and a 3-way corner at every tower top. A 90° gusset braces two corners, with an LED panel plus a par on the front and a panel plus a moving head on the back.',
    difficulty: 2,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['3-way corners', '3 m roof square', 'LED walls'],
    technicalNotes: '3.0 m x 3.0 m bays at 2.0 m to top of steel. 4.0 m² clear under-roof area; 3 m beams carry two mounts each.',
  };
}

/* 4 — DJ Booth Surround ----------------------------------------------------- */
function djBoothSurround(): LevelDraft {
  const r = new Rig({ width: 24, depth: 20, height: 12 }, 'ladder');
  const x0 = 7;
  const z0 = 6;
  const xs = [x0, x0 + 8];
  const zs = [z0, z0 + 3];
  const y = 4;
  r.cornerTowers(xs, zs, y, 'ladder');
  r.gridTop(xs, zs, y, 'ladder');
  r.brace(x0, y, z0, 'brace-45').brace(x0 + 8, y, z0, 'brace-45');
  // 4 m wide × 1.5 m deep ladder-truss booth: two 2 m LED panels either side of a centre wash.
  r.led(x0 + 2, y, z0, 0);
  r.light(x0 + 4, y, z0, 'light-par', 0);
  r.led(x0 + 6, y, z0, 0);
  r.light(x0 + 4, y, z0 + 3, 'light-beam', 2);
  r.light(x0, y, z0 + 2, 'light-beam', 1);
  r.light(x0 + 8, y, z0 + 2, 'light-par', 3);
  return {
    id: 'dj-booth-surround',
    name: 'DJ Booth Surround',
    tagline: 'Low, wide and loud: a 4 m ladder-truss booth.',
    description:
      'A 2 m high, 4 m wide, 1.5 m deep ladder-truss surround. Load the front with two 2 m LED panels and a centre par, hang a beam from the back, and add side washes so nobody misses the drop.',
    difficulty: 2,
    theme: 'night',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Ladder truss', 'LED wall layout', 'Side lighting'],
    technicalNotes: 'Ladder truss family throughout. 1.5 m side beams bridge the 4 m front and back spans; all mounts sit on 4 m front/back beams and 1.5 m sides.',
  };
}

/* 5 — Lighting Tower -------------------------------------------------------- */
function lightingTower(): LevelDraft {
  const r = new Rig({ width: 26, depth: 20, height: 14 }, 'tri');
  const x = 13;
  const z = 10;
  r.mast(x, z);
  r.add('tri-1', [x, 4, z], 4);
  r.add('tri-coupler', [x, 6, z], 4);
  r.add('tri-1', [x, 6, z], 4);
  r.junction('tri', 'tee', [x, 8, z], ['-y', '-x', '+x']);
  r.brace(x, 8, z, 'brace-45');
  r.beam('tri', [x - 4, 8, z], '+x', 4);
  r.beam('tri', [x, 8, z], '+x', 4);
  r.outrigger(x, z, 0).outrigger(x, z, 2);
  r.ballast(x, z - 1).ballast(x, z + 1);
  r.light(x - 2, 8, z, 'light-beam', 0);
  r.light(x + 2, 8, z, 'light-beam', 0);
  return {
    id: 'lighting-tower',
    name: 'Lighting Tower',
    tagline: 'A 4 m tri-truss mast with two beams and a pair of moving heads.',
    description:
      'Start on a 2 m tower mast, add two 1 m tri-truss risers joined by an in-line spigot coupler, then a post-mounted T junction. Two 2 m arms carry a moving head each. Outriggers and ballast keep the 4 m mast on the deck.',
    difficulty: 2,
    theme: 'night',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Tower mast', 'Post T junction', 'Stabilisers'],
    technicalNotes: 'Tower mast 2.0 m + 1.0 m tri riser + spigot coupler + 1.0 m tri riser = 4.0 m top. The coupler joins two male spigots; two outriggers (1.5 m) and two 25 kg ballast blocks satisfy the 3 m stabiliser rule.',
  };
}

/* 6 — Rectangular Grid ------------------------------------------------------ */
function rectangularGrid(): LevelDraft {
  const r = new Rig({ width: 26, depth: 22, height: 12 }, 'box');
  const xs = [8, 14, 20];
  const zs = [8, 14];
  const y = 5;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(8, y, 8, 'brace-45');
  // Front: LED in bay 1, moving head + par in bay 2. Back: two washes.
  r.led(10, y, 8, 0);
  r.light(16, y, 8, 'light-beam', 0);
  r.light(18, y, 8, 'light-par', 0);
  r.light(12, y, 14, 'light-par', 2);
  r.light(16, y, 14, 'light-par', 2);
  return {
    id: 'rectangular-grid',
    name: 'Rectangular Grid',
    tagline: 'Two 3 m bays, one deep, tied together at the edge T junctions.',
    description:
      'A 6 m × 3 m rectangular roof at 2.5 m. Four corner towers, two edge T junctions and seven 3 m beams make the grid; an LED and four stage lights finish the front and back.',
    difficulty: 2,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Multi-bay layouts', 'T junctions', 'Gridded roof'],
    technicalNotes: '2 bays x 1 bay at 3.0 m centres, 2.5 m top of steel. Two perimeter T junctions sit mid-span on the front and back edges.',
  };
}

/* 7 — Exhibition Cube ------------------------------------------------------- */
function exhibitionCube(): LevelDraft {
  const r = new Rig({ width: 24, depth: 24, height: 12 }, 'box');
  const xs = [9, 14];
  const zs = [9, 14];
  const y = 5;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(9, y, 9, 'brace-90').brace(14, y, 9, 'brace-90').brace(14, y, 14, 'brace-90').brace(9, y, 14, 'brace-90');
  // Three faces get 2 m x 1 m LED panels; the fourth corner gets a moving head.
  r.led(11, y, 9, 0);
  r.light(13, y, 9, 'light-beam', 0);
  r.led(14, y, 11, 3);
  r.light(14, y, 13, 'light-par', 3);
  r.led(11, y, 14, 2);
  r.light(13, y, 14, 'light-par', 2);
  r.light(9, y, 11, 'light-beam', 1);
  return {
    id: 'exhibition-cube',
    name: 'Exhibition Cube',
    tagline: 'A 2.5 m box with a screen on every other face.',
    description:
      'A tidy 2.5 m cube: four 2.5 m legs, four 2.5 m beams and every corner gusseted. Wrap LED panels around three faces and hang moving heads and par cans on the mounts.',
    difficulty: 2,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Cube frames', 'LED wrap', '90° braces'],
    technicalNotes: '2.5 m x 2.5 m x 2.5 m cube. Each 2.5 m beam carries two clamp mounts; LED panels face outwards at yaw 0, 3 and 2.',
  };
}

/* 8 — Multi-Section Stand --------------------------------------------------- */
function multiSectionStand(): LevelDraft {
  const r = new Rig({ width: 28, depth: 15, height: 12 }, 'box');
  const xs = [8, 12, 16, 20];
  const zs = [8, 12];
  const y = 4;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(8, y, 8, 'brace-45').brace(20, y, 12, 'brace-45');
  // Three 2 m bays of LED across the front.
  r.led(10, y, 8, 0);
  r.led(14, y, 8, 0);
  r.led(18, y, 8, 0);
  // Back-of-house washes in the outer bays.
  r.light(10, y, 12, 'light-beam', 2);
  r.light(18, y, 12, 'light-par', 2);
  return {
    id: 'multi-section-stand',
    name: 'Multi-Section Stand',
    tagline: 'Three 2 m bays, one continuous 6 m LED wall.',
    description:
      'A 6 m × 2 m stand in three equal bays at 2 m. Four tees break the spans along both long edges. Each 2 m front beam carries one 2 m LED panel, making a seamless three-panel wall.',
    difficulty: 3,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Repeatable bays', 'T junctions', 'Seamless LED runs'],
    technicalNotes: '3 bays x 1 bay at 2.0 m centres, 2.0 m to top of steel. Front LED anchors at 1.0 m inside each bay so the 2 m panels meet edge to edge.',
  };
}

/* 9 — Circular Rig ---------------------------------------------------------- */
function circularRig(): LevelDraft {
  const r = new Rig({ width: 28, depth: 28, height: 14 }, 'box');
  const xs = [9, 13, 17];
  const zs = [9, 13, 17];
  const y = 6;
  // Four towers at the mid-points of the four sides.
  const mids: Array<[number, number]> = [
    [13, 9],
    [17, 13],
    [13, 17],
    [9, 13],
  ];
  for (const [x, z] of mids) r.stack(x, z, y);
  // Post tees on the four mid nodes.
  r.junction('box', 'tee', [13, y, 9], ['-y', '-x', '+x']);
  r.junction('box', 'tee', [17, y, 13], ['-y', '-z', '+z']);
  r.junction('box', 'tee', [13, y, 17], ['-y', '-x', '+x']);
  r.junction('box', 'tee', [9, y, 13], ['-y', '-z', '+z']);
  // Rounded square ring: four curved 90° corners and eight 2 m half-bays.
  r.beam('box', [13, y, 9], '+x', 4);
  r.junction('box', 'curve-90', [17, y, 9], ['-x', '+z']);
  r.beam('box', [17, y, 9], '+z', 4);
  r.beam('box', [17, y, 13], '+z', 4);
  r.junction('box', 'curve-90', [17, y, 17], ['-x', '-z']);
  r.beam('box', [13, y, 17], '+x', 4);
  r.beam('box', [9, y, 17], '+x', 4);
  r.junction('box', 'curve-90', [9, y, 17], ['+x', '-z']);
  r.beam('box', [9, y, 13], '+z', 4);
  r.beam('box', [9, y, 9], '+z', 4);
  r.junction('box', 'curve-90', [9, y, 9], ['+x', '+z']);
  r.beam('box', [9, y, 9], '+x', 4);
  // Wind bracing at two tees.
  r.brace(13, y, 9, 'brace-45').brace(13, y, 17, 'brace-45');
  // Outriggers point away from the ring.
  r.outrigger(13, 9, 3).outrigger(17, 13, 0).outrigger(13, 17, 1).outrigger(9, 13, 2);
  // Lights + an LED hoop hanging in the round.
  r.light(11, y, 9, 'light-par', 0);
  r.light(15, y, 9, 'light-beam', 0);
  r.light(17, y, 11, 'light-par', 3);
  r.light(11, y, 17, 'light-par', 2);
  r.light(15, y, 17, 'light-beam', 2);
  r.light(9, y, 15, 'light-par', 1);
  r.hoop(9, y, 11, 0);
  return {
    id: 'circular-rig',
    name: 'Circular Rig',
    tagline: 'A rounded-square ring on four mid-side towers.',
    description:
      'Curved 90° corners turn a 4 m × 4 m square into a rounded rig. Each side is split into two 2 m half-bays; the towers stand at the side mid-points on post tees. Outriggers, six lights and a hanging LED hoop complete the circle.',
    difficulty: 3,
    theme: 'festival',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Curved corners', 'Post tee towers', 'Ring layouts'],
    technicalNotes: '3.0 m to top of steel. Four curved 90° corners, eight 2 m beams, four post tees and four outriggers. Outriggers extend 1.5 m outward on each axis.',
  };
}

/* 10 — Festival Entrance ---------------------------------------------------- */
function festivalEntrance(): LevelDraft {
  const r = new Rig({ width: 28, depth: 20, height: 16 }, 'box');
  const x0 = 9;
  const x1 = 17;
  const z = 9;
  const y = 8;
  r.base(x0, z).base(x1, z);
  r.add('box-4', [x0, 0, z], 4).add('box-4', [x1, 0, z], 4);
  r.junction('box', 'corner-2way', [x0, y, z], ['-y', '+x']);
  r.junction('box', 'corner-2way', [x1, y, z], ['-y', '-x']);
  r.beam('box', [x0, y, z], '+x', 8);
  r.brace(x0, y, z, 'brace-45').brace(x1, y, z, 'brace-45');
  r.outrigger(x0, z, 2).outrigger(x1, z, 0);
  r.ballast(x0, z + 1).ballast(x1, z + 1);
  r.led(11, y, z, 0);
  r.light(13, y, z, 'light-beam', 0);
  r.led(15, y, z, 0);
  return {
    id: 'festival-entrance',
    name: 'Festival Entrance',
    tagline: 'A 4 m gateway on 4 m legs, with a double LED header.',
    description:
      'Two 4 m box legs on base plates, a 90° top corner each, and one 4 m beam braced at both ends. Outriggers and ballast hold the 4 m gateway; two LED panels flank a central moving head.',
    difficulty: 3,
    theme: 'festival',
    grid: r.grid,
    raw: r.pieces,
    skills: ['4 m legs', 'Wind bracing', 'Outriggers & ballast'],
    technicalNotes: '4.0 m clear opening and 4.0 m to top of steel. Four metres is the longest single box section in the catalogue, so no coupler is needed.',
  };
}

/* 11 — LED Surround --------------------------------------------------------- */
function ledSurround(): LevelDraft {
  const r = new Rig({ width: 24, depth: 24, height: 12 }, 'box');
  const x0 = 9;
  const x1 = 17;
  const z0 = 9;
  const z1 = 15;
  const y = 5;
  for (const x of [x0, x1]) for (const z of [z0, z1]) r.stack(x, z, y);
  r.gridTop([x0, x1], [z0, z1], y);
  r.brace(x0, y, z0, 'brace-45').brace(x1, y, z1, 'brace-45');
  // Front and back walls: 4 m of LED (two 2 m panels) + centre fixture.
  r.led(x0 + 2, y, z0, 0);
  r.light(x0 + 4, y, z0, 'light-beam', 0);
  r.led(x0 + 6, y, z0, 0);
  r.led(x0 + 2, y, z1, 2);
  r.light(x0 + 4, y, z1, 'light-par', 2);
  r.led(x0 +6, y, z1, 2);
  // Side washes point outwards.
  r.light(x0, y, z0 + 2, 'light-par', 1);
  r.light(x1, y, z0 + 4, 'light-beam', 3);
  return {
    id: 'led-surround',
    name: 'LED Surround',
    tagline: '4 m × 3 m, wrapped in screens front and back.',
    description:
      'A 2.5 m high box frame with 4 m front and back trusses and 3 m sides. Four 2 m LED panels cover the long walls; moving heads and par cans fill the centre and side mounts.',
    difficulty: 3,
    theme: 'night',
    grid: r.grid,
    raw: r.pieces,
    skills: ['LED wall pairs', 'Side-mounted fixtures', '3 m side spans'],
    technicalNotes: '4.0 m x 3.0 m x 2.5 m. Front/back beams carry three mounts at 1 m centres; sides carry two. Side fixtures use yaw 1 and 3 to aim outwards.',
  };
}

/* 12 — Corporate Stand ------------------------------------------------------ */
function corporateStand(): LevelDraft {
  const r = new Rig({ width: 28, depth: 15, height: 14 }, 'ladder');
  const xs = [8, 14, 20];
  const zs = [8, 14];
  const y = 6;
  r.cornerTowers(xs, zs, y, 'ladder');
  r.gridTop(xs, zs, y, 'ladder');
  r.brace(8, y, 8, 'brace-45').brace(20, y, 14, 'brace-45');
  // 3 m height crosses the stabiliser threshold.
  r.outrigger(8, 8, 2).outrigger(20, 8, 0).outrigger(8, 14, 2).outrigger(20, 14, 0);
  r.ballast(8, 7).ballast(20, 7);
  // Front: LED panel in each bay with an accent wash; one rear wash.
  r.led(10, y, 8, 0);
  r.light(12, y, 8, 'light-beam', 0);
  r.led(16, y, 8, 0);
  r.light(18, y, 8, 'light-par', 0);
  r.light(12, y, 14, 'light-par', 2);
  return {
    id: 'corporate-stand',
    name: 'Corporate Stand',
    tagline: 'A 6 m × 3 m ladder-truss stand at 3 m — braced and ballasted.',
    description:
      'Two 3 m bays of ladder truss on four 3 m legs. Because the roof stands 3 m tall, the rig needs stabilising: four outriggers and two ballast blocks. LED panels and washes finish the front.',
    difficulty: 3,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Ladder truss roofs', 'Stabiliser rule', '3 m bays'],
    technicalNotes: '6.0 m x 3.0 m roof at 3.0 m top of steel. Ladder family throughout. Ballast blocks sit adjacent to the front bases at z-1.',
  };
}

/* 13 — Exhibition Island ---------------------------------------------------- */
function exhibitionIsland(): LevelDraft {
  const r = new Rig({ width: 26, depth: 26, height: 12 }, 'box');
  const xs = [8, 12, 16];
  const zs = [8, 12, 16];
  const y = 5;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(8, y, 8, 'brace-45').brace(16, y, 16, 'brace-45');
  // Front and back walls: two 2 m LED panels each.
  r.led(10, y, 8, 0);
  r.led(14, y, 8, 0);
  r.led(10, y, 16, 2);
  r.led(14, y, 16, 2);
  // Side and interior washes.
  r.light(8, y, 10, 'light-beam', 1);
  r.light(16, y, 14, 'light-beam', 3);
  r.light(12, y, 10, 'light-par', 0);
  r.light(12, y, 14, 'light-par', 2);
  return {
    id: 'exhibition-island',
    name: 'Exhibition Island',
    tagline: 'A 2 × 2-bay island: LED front and back, open sides, cross junction in the middle.',
    description:
      'Four 2 m bays make a 4 m square island at 2.5 m. Tees around the perimeter and a four-way cross at the centre tie twelve 2 m beams together. Four LED panels face front and back; four washes fill the sides and centre.',
    difficulty: 4,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Cross junctions', '2 × 2 grids', 'Interior nodes'],
    technicalNotes: '4.0 m x 4.0 m x 2.5 m island. 2 m bays, 12 roof beams, 4 perimeter tees, 1 central 4-way cross. 4 LED panels + 4 lights.',
  };
}

/* 14 — Grid with Internal Junctions ---------------------------------------- */
function gridWithInternalJunctions(): LevelDraft {
  const r = new Rig({ width: 28, depth: 28, height: 12 }, 'box');
  const xs = [9, 14, 19];
  const zs = [9, 14, 19];
  const y = 5;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(9, y, 9, 'brace-45').brace(19, y, 19, 'brace-45');
  // Front: LED, moving head, par, LED.
  r.led(11, y, 9, 0);
  r.light(13, y, 9, 'light-beam', 0);
  r.light(16, y, 9, 'light-par', 0);
  r.led(18, y, 9, 0);
  // Back: LED + two pars.
  r.led(11, y, 19, 2);
  r.light(13, y, 19, 'light-par', 2);
  r.light(18, y, 19, 'light-par', 2);
  // Sides: moving head left, par right.
  r.light(9, y, 11, 'light-beam', 1);
  r.light(19, y, 13, 'light-par', 3);
  return {
    id: 'grid-with-internal-junctions',
    name: 'Grid with Internal Junctions',
    tagline: '2 × 2 bays at 2.5 m, with tees on every edge and a cross dead centre.',
    description:
      'Twelve 2.5 m beams frame four 2.5 m bays at 2.5 m. Four edge T junctions and one central 4-way cross split the load. LED panels, moving heads and pars dress the front, back and sides.',
    difficulty: 4,
    theme: 'arena',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Internal junctions', 'Cross + tee layout', '2.5 m bays'],
    technicalNotes: '5.0 m x 5.0 m roof in 2.5 m bays at 2.5 m. 4 perimeter tees and 1 central cross. Each 2.5 m beam exposes two clamp mounts at 1 m and 2 m.',
  };
}

/* 15 — Outdoor Structure ---------------------------------------------------- */
function outdoorStructure(): LevelDraft {
  const r = new Rig({ width: 30, depth: 22, height: 16 }, 'box');
  const xs = [9, 15, 21];
  const zs = [8, 14];
  const y = 8;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  // Weather-ready: corner gussets, outriggers and ballast, plus clips on the tees.
  r.brace(9, y, 8, 'brace-45').brace(21, y, 8, 'brace-45');
  r.clip(15, y, 8).clip(15, y, 14);
  r.outrigger(9, 8, 2).outrigger(21, 8, 0).outrigger(9, 14, 2).outrigger(21, 14, 0);
  r.ballast(9, 7).ballast(21, 7);
  // Front: LED / par / beam / LED.
  r.led(11, y, 8, 0);
  r.light(13, y, 8, 'light-beam', 0);
  r.light(17, y, 8, 'light-beam', 0);
  r.led(19, y, 8, 0);
  // Back: two washes. Sides: one moving head left, one par right.
  r.light(11, y, 14, 'light-par', 2);
  r.light(19, y, 14, 'light-par', 2);
  r.light(9, y, 12, 'light-beam', 1);
  r.light(21, y, 10, 'light-par', 3);
  return {
    id: 'outdoor-structure',
    name: 'Outdoor Structure',
    tagline: 'A 6 m × 3 m weather-ready rig at 4 m: gussets, clips, outriggers, ballast.',
    description:
      'A 4 m high outdoor roof in two 3 m bays. Corner gussets and safety clips lock the junctions; four outriggers and two ballast blocks pin it down. Screens and fixtures cover the front, back and sides.',
    difficulty: 4,
    theme: 'outdoor',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Weather bracing', 'Safety clips', '4 m towers'],
    technicalNotes: '6.0 m x 3.0 m x 4.0 m. Six 4 m box legs, two 3 m bays, 4 corner braces, 2 R-clips, 4 outriggers and 2 ballast blocks (50 kg).',
  };
}

/* 16 — Multi-Level Stand ---------------------------------------------------- */
function multiLevelStand(): LevelDraft {
  const r = new Rig({ width: 26, depth: 24, height: 18 }, 'box');
  const x0 = 9;
  const x1 = 17;
  const zFront = 8;
  const zRear = 14;
  const yLow = 3;
  const yHigh = 8;
  // Front counter tier: 1.5 m high, 4 m wide.
  r.base(x0, zFront).base(x1, zFront);
  r.add('box-1.5', [x0, 0, zFront], 4).add('box-1.5', [x1, 0, zFront], 4);
  r.junction('box', 'corner-2way', [x0, yLow, zFront], ['-y', '+x']);
  r.junction('box', 'corner-2way', [x1, yLow, zFront], ['-y', '-x']);
  r.beam('box', [x0, yLow, zFront], '+x', 8);
  r.brace(x0, yLow, zFront, 'brace-45').brace(x1, yLow, zFront, 'brace-45');
  r.led(x0 + 2, yLow, zFront, 0);
  r.light(x0 + 4, yLow, zFront, 'light-par', 0);
  r.led(x0 + 6, yLow, zFront, 0);
  // Rear upper tier: 4 m high, 4 m wide, 4 m LED header.
  r.base(x0, zRear).base(x1, zRear);
  r.add('box-4', [x0, 0, zRear], 4).add('box-4', [x1, 0, zRear], 4);
  r.junction('box', 'corner-2way', [x0, yHigh, zRear], ['-y', '+x']);
  r.junction('box', 'corner-2way', [x1, yHigh, zRear], ['-y', '-x']);
  r.beam('box', [x0, yHigh, zRear], '+x', 8);
  r.brace(x0, yHigh, zRear, 'brace-45').brace(x1, yHigh, zRear, 'brace-45');
  r.outrigger(x0, zRear, 1).outrigger(x1, zRear, 1);
  r.ballast(x0, zRear - 1).ballast(x1, zRear - 1);
  r.led(x0 + 2, yHigh, zRear, 0);
  r.light(x0 + 4, yHigh, zRear, 'light-beam', 0);
  r.led(x0 + 6, yHigh, zRear, 0);
  return {
    id: 'multi-level-stand',
    name: 'Multi-Level Stand',
    tagline: 'A 1.5 m front counter in front of a 4 m LED wall.',
    description:
      'Two tiers, one stand. The low 1.5 m front counter carries two LED panels either side of a wash. Behind it, a 4 m tower frame with braced corners, outriggers and ballast carries the main LED header and a moving head.',
    difficulty: 4,
    theme: 'expo',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Two-tier layouts', '1.5 m counter frames', '4 m headers'],
    technicalNotes: 'Front tier: 4.0 m x 1.5 m. Rear tier: 4.0 m x 4.0 m. Both tiers share the x grid. Rear tower stabilisers: 2 outriggers + 2 ballast blocks.',
  };
}

/* 17 — Concert Stage -------------------------------------------------------- */
function concertStage(): LevelDraft {
  const r = new Rig({ width: 30, depth: 22, height: 16 }, 'box');
  const xs = [9, 15, 21];
  const zs = [8, 14];
  const y = 8;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(9, y, 8, 'brace-45').brace(21, y, 14, 'brace-45');
  r.outrigger(9, 8, 2).outrigger(21, 8, 0).outrigger(9, 14, 2).outrigger(21, 14, 0);
  r.ballast(9, 7).ballast(21, 7);
  // Front: two LED panels with a moving head and par; back: beam + par; sides: one each.
  r.led(11, y, 8, 0);
  r.light(13, y, 8, 'light-beam', 0);
  r.led(17, y, 8, 0);
  r.light(19, y, 8, 'light-par', 0);
  r.light(13, y, 14, 'light-beam', 2);
  r.light(17, y, 14, 'light-par', 2);
  r.light(9, y, 12, 'light-beam', 1);
  r.light(21, y, 10, 'light-par', 3);
  return {
    id: 'concert-stage',
    name: 'Concert Stage',
    tagline: 'A 6 m × 3 m stage roof at 4 m with screens and a full light rig.',
    description:
      'Two 3 m bays of 4 m towers, a 90° corner at every tower and edge tees front and back. Outriggers and ballast stabilise the 4 m roof. Two LED panels, two moving heads and four pars face the crowd and the wings.',
    difficulty: 4,
    theme: 'arena',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Stage roofs', '4 m towers', 'Front + back + side rigs'],
    technicalNotes: '6.0 m x 3.0 m roof at 4.0 m top of steel. 4 x 4 m box legs, 7 x 3 m beams, 2 tees. 4 outriggers + 2 ballast blocks.',
  };
}

/* 18 — Festival Stage ------------------------------------------------------- */
function festivalStage(): LevelDraft {
  const r = new Rig({ width: 34, depth: 22, height: 16 }, 'box');
  const xs = [8, 14, 20, 26];
  const zs = [8, 14];
  const y = 8;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(8, y, 8, 'brace-45').brace(26, y, 14, 'brace-45');
  r.outrigger(8, 8, 2).outrigger(26, 8, 0).outrigger(8, 14, 2).outrigger(26, 14, 0);
  r.ballast(8, 7).ballast(26, 7).ballast(8, 15).ballast(26, 15);
  // Front: three LED panels with moving heads / pars between them.
  r.led(10, y, 8, 0);
  r.light(12, y, 8, 'light-beam', 0);
  r.led(16, y, 8, 0);
  r.light(18, y, 8, 'light-par', 0);
  r.led(22, y, 8, 0);
  r.light(24, y, 8, 'light-beam', 0);
  // Back: two moving heads. Sides: one beam left, one par right.
  r.light(12, y, 14, 'light-par', 2);
  r.light(24, y, 14, 'light-beam', 2);
  r.light(8, y, 10, 'light-beam', 1);
  r.light(26, y, 12, 'light-par', 3);
  return {
    id: 'festival-stage',
    name: 'Festival Stage',
    tagline: 'Three 3 m bays at 4 m: the full 9 m festival roof.',
    description:
      'A 9 m wide, 3 m deep festival roof: four 4 m towers, three 3 m bays, four edge tees and 10 roof beams. Three 2 m LED panels span the front with moving heads between; outriggers and four ballast blocks anchor the grid.',
    difficulty: 5,
    theme: 'festival',
    grid: r.grid,
    raw: r.pieces,
    skills: ['Large grids', 'Three-bay LED fronts', 'Ballast planning'],
    technicalNotes: '9.0 m x 3.0 m at 4.0 m. 3 bays x 1 bay of 3 m. 10 x 3 m beams, 4 tees, 4 corner braces, 4 outriggers and 4 x 25 kg ballast blocks.',
  };
}

/* 19 — Arena ---------------------------------------------------------------- */
function arena(): LevelDraft {
  const r = new Rig({ width: 30, depth: 30, height: 16 }, 'box');
  const xs = [9, 15, 21];
  const zs = [9, 15, 21];
  const y = 8;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(9, y, 9, 'brace-45').brace(21, y, 9, 'brace-45');
  r.outrigger(9, 9, 2).outrigger(21, 9, 0).outrigger(9, 21, 2).outrigger(21, 21, 0);
  r.ballast(9, 8).ballast(21, 8);
  // Front LED pairs (2 per bay) with light between.
  r.led(11, y, 9, 0);
  r.light(13, y, 9, 'light-beam', 0);
  r.led(17, y, 9, 0);
  r.light(19, y, 9, 'light-par', 0);
  // Back LED pairs.
  r.led(11, y, 21, 2);
  r.light(13, y, 21, 'light-par', 2);
  r.led(17, y, 21, 2);
  r.light(19, y, 21, 'light-beam', 2);
  // Side beams.
  r.light(9, y, 11, 'light-beam', 1);
  r.light(21, y, 17, 'light-par', 3);
  return {
    id: 'arena',
    name: 'Arena',
    tagline: 'A 6 m × 6 m arena roof on a 2 × 2-bay grid at 4 m.',
    description:
      'The full 2 × 2 arena grid: four 4 m towers, twelve 3 m beams, four perimeter tees and a central cross. LED panels wrap front and back, moving heads and pars fill the gaps, and four outriggers plus ballast stabilise the roof.',
    difficulty: 5,
    theme: 'arena',
    grid: r.grid,
    raw: r.pieces,
    skills: ['2 × 2 arena grid', 'Cross junctions', 'LED walls front & back'],
    technicalNotes: '6.0 m x 6.0 m at 4.0 m. 12 x 3 m roof beams, 4 tees, 1 cross. 4 LED panels, 6 lights. 4 outriggers + 2 ballast blocks.',
  };
}

/* 20 — Stadium -------------------------------------------------------------- */
function stadium(): LevelDraft {
  const r = new Rig({ width: 34, depth: 26, height: 16 }, 'box');
  const xs = [8, 14, 20, 26];
  const zs = [8, 14, 20];
  // 6 m towers: 4 m section + spigot coupler + 2 m section.
  const y = 12;
  r.cornerTowers(xs, zs, y);
  r.gridTop(xs, zs, y);
  r.brace(8, y, 8, 'brace-45').brace(26, y, 20, 'brace-45');
  r.outrigger(8, 8, 2).outrigger(26, 8, 0).outrigger(8, 20, 2).outrigger(26, 20, 0);
  r.ballast(8, 7).ballast(26, 7);
  // Front: 3 LED panels with 2 lights between them.
  r.led(10, y, 8, 0);
  r.light(12, y, 8, 'light-beam', 0);
  r.led(16, y, 8, 0);
  r.light(18, y, 8, 'light-par', 0);
  r.led(22, y, 8, 0);
  // Back washes.
  r.light(12, y, 20, 'light-beam', 2);
  r.light(24, y, 20, 'light-par', 2);
  // Sides.
  r.light(8, y, 12, 'light-beam', 1);
  r.light(26, y, 10, 'light-par', 3);
  r.light(26, y, 18, 'light-par', 3);
  r.light(20, y, 12, 'light-beam', 0);
  return {
    id: 'stadium',
    name: 'Stadium',
    tagline: 'The big one: 9 m × 6 m of roof at 6 m, 3 × 2 bays, tees and crosses.',
    description:
      'The championship rig. Four 6 m towers (a 4 m section, a spigot coupler and a 2 m section), 17 three-metre beams, six edge tees and two internal crosses build a 9 m × 6 m roof. Three LED panels and eight lights face the crowd, with outriggers, ballast and corner braces holding it all together.',
    difficulty: 5,
    theme: 'arena',
    grid: r.grid,
    raw: r.pieces,
    skills: ['3 × 2 bay grid', 'Multiple internal nodes', 'Full LED + light rig'],
    technicalNotes: '9.0 m x 6.0 m at 6.0 m top of steel. Four 6 m towers (4 m + spigot coupler + 2 m). 3 bays x 2 bays of 3 m. 17 x 3 m beams, 6 tees, 2 crosses. 3 LED panels, 8 lights, 4 outriggers, 2 ballast blocks.',
  };
}

/* -------------------------------------------------------------------------- */
/* Assemble + export                                                          */
/* -------------------------------------------------------------------------- */

const DRAFTS: Array<() => LevelDraft> = [
  goalpost,
  entranceArch,
  squareExhibitionStand,
  djBoothSurround,
  lightingTower,
  rectangularGrid,
  exhibitionCube,
  multiSectionStand,
  circularRig,
  festivalEntrance,
  ledSurround,
  corporateStand,
  exhibitionIsland,
  gridWithInternalJunctions,
  outdoorStructure,
  multiLevelStand,
  concertStage,
  festivalStage,
  arena,
  stadium,
];

function finalize(draft: LevelDraft, index: number): LevelDef {
  const ordered = orderTargetPieces(draft.raw, draft.grid);
  if (!ordered.ok) {
    // Keep the module importable so the UI can report a broken blueprint, but make
    // the failure very loud for tests and the console.
    console.error(`[truss] Level "${draft.id}" has pieces that cannot be placed in order:`, ordered.stuck);
  }
  const pieces = ordered.ordered;
  return {
    schema: SCHEMA_LEVEL,
    version: LEVEL_VERSION,
    id: draft.id,
    order: index + 1,
    name: draft.name,
    tagline: draft.tagline,
    description: draft.description,
    difficulty: draft.difficulty,
    theme: draft.theme,
    grid: draft.grid,
    pieces,
    par: parFor(pieces.length),
    skills: draft.skills,
    technicalNotes: draft.technicalNotes,
    kind: 'career',
  };
}

export const LEVELS: readonly LevelDef[] = Object.freeze(DRAFTS.map((make, i) => finalize(make(), i)));

const LEVEL_BY_ID = new Map<string, LevelDef>(LEVELS.map((l) => [l.id, l]));

export function getLevel(id: string): LevelDef | undefined {
  return LEVEL_BY_ID.get(id);
}

export function levelNumber(level: LevelDef): number {
  return level.order ?? LEVELS.findIndex((l) => l.id === level.id) + 1;
}

/** The 20 required blueprint themes, in order. */
export const LEVEL_IDS = LEVELS.map((l) => l.id);

/**
 * Free Build workspace: a generous empty site with the full palette and no
 * target. Used by Free Build and as the blank canvas for a new Studio design.
 */
export const FREE_BUILD_LEVEL: LevelDef = Object.freeze({
  schema: SCHEMA_LEVEL,
  version: LEVEL_VERSION,
  id: 'free-build',
  name: 'Free Build',
  tagline: 'Empty site, full palette, no rules but gravity.',
  description: 'Build whatever you like. Designs can be saved straight into Blueprint Studio.',
  difficulty: 1,
  theme: 'warehouse',
  grid: { width: 30, depth: 24, height: 16 },
  pieces: [],
  par: { timeSec: 0, buildSeconds: 0 },
  kind: 'free',
});
