import {MOJO_SPECIAL_KIT} from '../festival/mojo-special-kit';
import {TOURING_TRANSPORT_KIT} from '../touring/touring-transport-kit';
import { PROLIGHT_KIT } from './prolight-kit';
import { PIT_VARIANT_KIT } from '../barrier/pit-variant-kit';
import { fineBarrier } from '../barrier/pit-placement';
import { LOGISTICS_KIT } from '../barrier/logistics-kit';
import { EXPO_PARTS } from './exhibition-kit';
import { SITE_PARTS } from './site-access-kit';
import { LIFTING_PARTS } from './lifting-kit';
import { CABLE_CASE, SIGNAL_LEADS } from './signal-cable-kit';
import { WIRELESS_PARTS } from './wireless-comms-kit';
import { CONTROL_UNITS } from './show-control-kit';
import { VOCAL_MIC } from './microphone-kit';
import { RIGGING_KIT, TRUSS_HAND_TOOLS } from './rigging-hand-tools';
/**
 * Truss Master — data-driven component library.
 *
 * Every piece is described by data: lattice span, connection ports (kind +
 * gender + local outward direction), allowed orientations, weight and support
 * properties. The renderer is generic: it draws whatever the catalog says.
 */
import type {
  Basis,
  ComponentDef,
  Family,
  OrientationMode,
  PlacedPiece,
  PortDef,
  Vec3,
} from './types';
import { vAdd, vCross, vDot, vEq, vKey, vScale } from './types';
import { LED_RIG_PARTS } from '../led/led-rigging-kit';
import { TOURING_LIGHTS, ACCESS_COMPONENTS } from '../touring/touring-kit';
import {ENTRANCE_KIT} from '../festival/entrance-kit';
import {SECURITY_SCENERY_KIT,SECURITY_CABIN} from '../festival/security-kit';
import {MEDICAL_KIT} from '../festival/medical-kit';
import {CLEANING_KIT} from '../festival/cleaning-kit';
import { FESTIVAL_BLUEPRINTS,scaffoldKitItem } from '../festival/festival-kit';

/* -------------------------------------------------------------------------- */
/* Orientation bases                                                          */
/* -------------------------------------------------------------------------- */

const DIRS: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** All 24 proper cube rotations. Identity is index 0. */
const CUBE_BASES: Basis[] = [];
for (const ex of DIRS) {
  for (const ey of DIRS) {
    if (vDot(ex, ey) !== 0) continue;
    CUBE_BASES.push({ ex, ey, ez: vCross(ex, ey) });
  }
}

/** Four yaw steps: local +X points at +X, +Z, -X, -Z. */
const YAW_BASES: Basis[] = [
  { ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] },
  { ex: [0, 0, 1], ey: [0, 1, 0], ez: [-1, 0, 0] },
  { ex: [-1, 0, 0], ey: [0, 1, 0], ez: [0, 0, -1] },
  { ex: [0, 0, -1], ey: [0, 1, 0], ez: [1, 0, 0] },
];

/** Six axis directions: +X, +Z, -X, -Z, +Y, -Y. */
const AXIS_BASES: Basis[] = [
  { ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] },
  { ex: [0, 0, 1], ey: [0, 1, 0], ez: [-1, 0, 0] },
  { ex: [-1, 0, 0], ey: [0, 1, 0], ez: [0, 0, -1] },
  { ex: [0, 0, -1], ey: [0, 1, 0], ez: [1, 0, 0] },
  { ex: [0, 1, 0], ey: [-1, 0, 0], ez: [0, 0, 1] },
  { ex: [0, -1, 0], ey: [1, 0, 0], ez: [0, 0, 1] },
];

const IDENTITY: Basis = { ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] };

export function orientationCount(mode: OrientationMode): number {
  switch (mode) {
    case 'cube':
      return CUBE_BASES.length;
    case 'yaw':
      return YAW_BASES.length;
    case 'fine-yaw':
      return 128;
    case 'axis':
      return AXIS_BASES.length;
    case 'fixed':
      return 1;
  }
}

export function basisFor(mode: OrientationMode, index: number): Basis {
  const count = orientationCount(mode);
  const i = ((index % count) + count) % count;
  switch (mode) {
    case 'cube':
      return CUBE_BASES[i];
    case 'yaw':
      return YAW_BASES[i];
    case 'fine-yaw': {const a=i*Math.PI/64,c=Math.cos(a),s=Math.sin(a);return {ex:[c,0,s],ey:[0,1,0],ez:[-s,0,c]};}
    case 'axis':
      return AXIS_BASES[i];
    case 'fixed':
      return IDENTITY;
  }
}

/** Rotate a local vector into world directions. */
export function rotateVec(basis: Basis, v: Vec3): Vec3 {
  return [
    basis.ex[0] * v[0] + basis.ey[0] * v[1] + basis.ez[0] * v[2],
    basis.ex[1] * v[0] + basis.ey[1] * v[1] + basis.ez[1] * v[2],
    basis.ex[2] * v[0] + basis.ey[2] * v[1] + basis.ez[2] * v[2],
  ];
}

/** Rotate a local offset and add the anchor (grid units, integer result). */
export function localToWorld(basis: Basis, anchor: Vec3, local: Vec3): Vec3 {
  const r = rotateVec(basis, local);
  return [anchor[0] + r[0], anchor[1] + r[1], anchor[2] + r[2]];
}

/** Direction name helpers used by the Studio and level authoring helpers. */
export const DIR_NAMES: Record<string, Vec3> = {
  '+x': [1, 0, 0],
  '-x': [-1, 0, 0],
  '+y': [0, 1, 0],
  '-y': [0, -1, 0],
  '+z': [0, 0, 1],
  '-z': [0, 0, -1],
};

export function dirName(v: Vec3): string {
  for (const [name, d] of Object.entries(DIR_NAMES)) if (vEq(d, v)) return name;
  return vKey(v);
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                    */
/* -------------------------------------------------------------------------- */

export const TRUSS_LENGTHS_M = [0.5, 1, 1.5, 2, 2.5, 3, 4] as const;

const FAMILY_LABEL: Record<Family, string> = { box: 'Box', tri: 'Tri', ladder: 'Ladder' };
const FAMILY_KG_PER_M: Record<Family, number> = { box: 5.6, tri: 4.3, ladder: 3.4 };
const FAMILY_GROUP: Record<Family, 'box' | 'tri' | 'ladder'> = {
  box: 'box',
  tri: 'tri',
  ladder: 'ladder',
};

const E = 1e-9;

function trussEnd(id: string, pos: Vec3, dir: Vec3, family: Family): PortDef {
  return { id, pos, dir, kind: family, gender: 'male', trussEnd: true };
}

const COMPONENT_LIST: ComponentDef[] = [];

/* ---- Linear truss sections: three families x seven lengths ---------------- */
{
  const families: Family[] = ['box', 'tri', 'ladder'];
  let order = 0;
  for (const family of families) {
    for (const metres of TRUSS_LENGTHS_M) {
      const span = Math.round(metres * 2);
      const id = `${family}-${metres}`;
      COMPONENT_LIST.push({
        id,
        name: `${FAMILY_LABEL[family]} truss ${metres} m`,
        short: `${FAMILY_LABEL[family]} ${metres} m`,
        category: 'truss',
        family,
        shape: 'truss',
        description: `${metres} m ${FAMILY_LABEL[family].toLowerCase()} truss section. Two male spigots: join to a ${family} junction, an in-line coupler or a base plate.`,
        paletteGroup: FAMILY_GROUP[family],
        paletteOrder: order++,
        weightKg: Math.round(metres * FAMILY_KG_PER_M[family] * 10) / 10,
        span,
        orientationMode: 'axis',
        ports: [trussEnd('start', [0, 0, 0], [-1, 0, 0], family), trussEnd('end', [span, 0, 0], [1, 0, 0], family)],
        occupancy: { kind: 'truss' },
        tags: ['truss', family, 'straight', `${metres}m`],
      });
    }
  }
}

/* ---- Junctions, curved sections and in-line couplers ---------------------- */
interface JunctionSpec {
  variant: string;
  name: string;
  short: string;
  dirs: Vec3[];
  weightKg: number;
  shape: 'junction' | 'curve';
  mode: OrientationMode;
  description: string;
}

const JUNCTION_SPECS: JunctionSpec[] = [
  {
    variant: 'corner-2way',
    name: '90° corner (2-way)',
    short: '90° corner',
    dirs: [[1, 0, 0], [0, 0, 1]],
    weightKg: 4.5,
    shape: 'junction',
    mode: 'cube',
    description: 'Two-socket 90° corner block. Turns a beam through a right angle, or caps a tower with a single arm.',
  },
  {
    variant: 'corner-3way',
    name: '3-way corner',
    short: '3-way corner',
    dirs: [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    weightKg: 6.0,
    shape: 'junction',
    mode: 'cube',
    description: 'Three-socket corner: a tower below plus two beams at right angles (or any cube rotation of that).',
  },
  {
    variant: 'tee',
    name: 'T junction',
    short: 'T junction',
    dirs: [[-1, 0, 0], [1, 0, 0], [0, 0, 1]],
    weightKg: 5.8,
    shape: 'junction',
    mode: 'cube',
    description: 'Three-socket T: two opposite beams and one perpendicular arm. Rotates to sit on top of a tower.',
  },
  {
    variant: 'cross',
    name: '4-way cross',
    short: '4-way cross',
    dirs: [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]],
    weightKg: 7.5,
    shape: 'junction',
    mode: 'cube',
    description: 'Four-socket cross for internal grid junctions where four beams meet.',
  },
  {
    variant: 'curve-90',
    name: 'Curved 90° corner',
    short: 'Curve 90°',
    dirs: [[1, 0, 0], [0, 0, 1]],
    weightKg: 5.4,
    shape: 'curve',
    mode: 'yaw',
    description: 'Swept quarter-circle corner section. Turns a beam 90° with a rounded outer chord for circular rigs.',
  },
];

{
  let order = 10;
  for (const family of ['box', 'tri', 'ladder'] as Family[]) {
    for (const spec of JUNCTION_SPECS) {
      COMPONENT_LIST.push({
        id: `${family}-${spec.variant}`,
        name: `${spec.name} (${FAMILY_LABEL[family].toLowerCase()})`,
        short: spec.short,
        category: 'junction',
        family,
        shape: spec.shape,
        variant: spec.variant,
        description: `${spec.description} ${FAMILY_LABEL[family]} sockets only.`,
        paletteGroup: FAMILY_GROUP[family],
        paletteOrder: order++,
        weightKg: spec.weightKg,
        orientationMode: spec.mode,
        ports: spec.dirs.map((dir, i) => ({
          id: `p${i}`,
          pos: [0, 0, 0] as Vec3,
          dir,
          kind: family,
          gender: 'female' as const,
        })),
        occupancy: { kind: 'node' },
        tags: ['junction', spec.variant, family],
      });
    }
    COMPONENT_LIST.push({
      id: `${family}-coupler`,
      name: `Spigot coupler (${FAMILY_LABEL[family].toLowerCase()})`,
      short: `${FAMILY_LABEL[family]} coupler`,
      category: 'coupler',
      family,
      shape: 'coupler',
      variant: 'coupler',
      description:
        'In-line female-to-female sleeve for joining two spigots. Use it to stack tall towers or run two beams end to end. Pins and R-clips are modelled on the coupler.',
      paletteGroup: FAMILY_GROUP[family],
      paletteOrder: order++,
      weightKg: 1.3,
      orientationMode: 'axis',
      ports: [
        { id: 'a', pos: [0, 0, 0], dir: [-1, 0, 0], kind: family, gender: 'female' },
        { id: 'b', pos: [0, 0, 0], dir: [1, 0, 0], kind: family, gender: 'female' },
      ],
      occupancy: { kind: 'node' },
      tags: ['coupler', 'spigot', 'pin', family],
    });
  }
}

/* ---- Rigging: angled corner braces and safety clips ----------------------- */
{
  const braces: Array<[string, string, string, number]> = [
    ['brace-30', '30° corner brace', 'Brace 30°', 1.2],
    ['brace-45', '45° corner brace', 'Brace 45°', 1.4],
    ['brace-90', '90° corner brace', 'Brace 90°', 1.6],
  ];
  let order = 90;
  for (const [id, name, short, weightKg] of braces) {
    COMPONENT_LIST.push({
      id,
      name,
      short,
      category: 'rigging',
      shape: 'brace',
      variant: id,
      description:
        'Angled corner gusset that bolts across a junction. Adds wind bracing at a tower top; one rigging item per junction node. This is a stylised gusset, not a diagonal truss path.',
      paletteGroup: 'rigging',
      paletteOrder: order++,
      weightKg,
      orientationMode: 'fixed',
      ports: [],
      occupancy: { kind: 'nodeAux' },
      tags: ['brace', 'rigging', 'gusset', id.split('-')[1] + 'deg'],
    });
  }
  COMPONENT_LIST.push({
    id: 'safety-clip',
    name: 'Safety clip (R-clip)',
    short: 'R-clip',
    category: 'rigging',
    shape: 'safety-clip',
    variant: 'safety-clip',
    description: 'Quick-release safety clip that locks the spigots at a junction. One rigging item per junction node.',
    paletteGroup: 'rigging',
    paletteOrder: order++,
    weightKg: 0.2,
    orientationMode: 'fixed',
    ports: [],
    occupancy: { kind: 'nodeAux' },
    tags: ['clip', 'pin', 'rigging', 'safety'],
  });
}

/* ---- Supports: base plates, tower masts, outriggers, ballast -------------- */
{
  COMPONENT_LIST.push({
    id: 'base-plate',
    name: 'Base plate 0.5 m',
    short: 'Base plate',
    category: 'support',
    shape: 'base',
    variant: 'base',
    description: 'Steel base plate with a universal socket. Sits on the ground and anchors a truss leg or tower mast.',
    paletteGroup: 'support',
    paletteOrder: 200,
    weightKg: 8.5,
    orientationMode: 'fixed',
    ports: [{ id: 'socket', pos: [0, 0, 0], dir: [0, 1, 0], kind: 'universal', gender: 'female' }],
    occupancy: { kind: 'ground' },
    support: true,
    tags: ['base', 'support', 'ground'],
  });
  COMPONENT_LIST.push({
    id: 'tower-mast',
    name: 'Tower mast 2 m',
    short: 'Tower mast 2m',
    category: 'support',
    shape: 'tower',
    variant: 'tower',
    description: 'Self-supporting 2 m tower mast with an integrated base and a universal top socket. A quick way to start a tower; stabilise tall builds with outriggers or ballast.',
    paletteGroup: 'support',
    paletteOrder: 201,
    weightKg: 24,
    orientationMode: 'fixed',
    ports: [{ id: 'top', pos: [0, 4, 0], dir: [0, 1, 0], kind: 'universal', gender: 'female' }],
    occupancy: { kind: 'tower', height: 4 },
    support: true,
    tags: ['tower', 'support', 'ground'],
  });
  COMPONENT_LIST.push({
    id: 'outrigger',
    name: 'Outrigger leg 1.5 m',
    short: 'Outrigger',
    category: 'support',
    shape: 'outrigger',
    variant: 'outrigger',
    description: 'Ground-level stabiliser leg that clips alongside a base plate or mast and extends 1.5 m outward. Counts towards the stability check.',
    paletteGroup: 'support',
    paletteOrder: 202,
    weightKg: 6.5,
    orientationMode: 'yaw',
    ports: [],
    occupancy: { kind: 'outrigger', length: 3 },
    stabiliser: true,
    tags: ['outrigger', 'stabiliser'],
  });
  COMPONENT_LIST.push({
    id: 'ballast',
    name: 'Ballast block 25 kg',
    short: 'Ballast 25kg',
    category: 'support',
    shape: 'ballast',
    variant: 'ballast',
    description: '25 kg ballast block placed on a free ground cell next to a base plate or mast. Counts towards the stability check.',
    paletteGroup: 'support',
    paletteOrder: 203,
    weightKg: 25,
    ballastKg: 25,
    orientationMode: 'fixed',
    ports: [],
    occupancy: { kind: 'ground' },
    stabiliser: true,
    tags: ['ballast', 'stabiliser'],
  });
}

/* ---- Clamps and fixtures -------------------------------------------------- */
{
  COMPONENT_LIST.push({
    id: 'clamp',
    name: 'Half-coupler clamp',
    short: 'Half-coupler',
    category: 'clamp',
    shape: 'clamp',
    variant: 'clamp',
    description: 'Half-coupler that grips a truss at a mount point and adds a fixture socket for a light, LED panel or hoop.',
    paletteGroup: 'support',
    paletteOrder: 204,
    weightKg: 0.6,
    orientationMode: 'fixed',
    ports: [
      { id: 'mount', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'mount', gender: 'male' },
      { id: 'fixture', pos: [0, 0, 0], dir: [0, 1, 0], kind: 'fixture', gender: 'female' },
    ],
    occupancy: { kind: 'fixture' },
    tags: ['clamp', 'coupler', 'mount'],
  });
  COMPONENT_LIST.push({
    id: 'light-par',
    name: 'LED par wash',
    short: 'Par wash',
    category: 'fixture',
    shape: 'light-par',
    variant: 'light-par',
    description: 'Compact LED par can. Hangs from a half-coupler fixture socket. Aims along its local +Z face.',
    paletteGroup: 'lighting',
    paletteOrder: 300,
    weightKg: 3.2,
    orientationMode: 'yaw',
    ports: [{ id: 'fixture', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'fixture', gender: 'male' }],
    occupancy: { kind: 'fixture' },
    tags: ['light', 'par', 'fixture', 'lighting'],
  });
  COMPONENT_LIST.push({
    id: 'light-beam',
    name: 'Moving-head beam',
    short: 'Beam head',
    category: 'fixture',
    shape: 'light-beam',
    variant: 'light-beam',
    description: 'Moving-head beam fixture. Hangs from a half-coupler fixture socket; heavier than a par can.',
    paletteGroup: 'lighting',
    paletteOrder: 301,
    weightKg: 5.8,
    orientationMode: 'yaw',
    ports: [{ id: 'fixture', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'fixture', gender: 'male' }],
    occupancy: { kind: 'fixture' },
    tags: ['light', 'beam', 'moving-head', 'fixture', 'lighting'],
  });
  COMPONENT_LIST.push({
    id: 'led-panel',
    name: 'LED panel 2 m × 1 m',
    short: 'LED 2m',
    category: 'led',
    shape: 'led',
    variant: 'led',
    description: '2 m × 1 m LED screen panel hung from a half-coupler. Its screen faces local +Z. Heavier than it looks.',
    paletteGroup: 'lighting',
    paletteOrder: 302,
    weightKg: 9.5,
    orientationMode: 'yaw',
    ports: [{ id: 'fixture', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'fixture', gender: 'male' }],
    occupancy: { kind: 'led', width: 4, height: 2 },
    tags: ['led', 'screen', 'panel', 'fixture', 'lighting'],
  });
  COMPONENT_LIST.push({
    id: 'ring-hoop',
    name: 'LED hoop 1.5 m',
    short: 'LED hoop',
    category: 'led',
    shape: 'ring',
    variant: 'ring',
    description: 'Circular LED hoop that hangs from a half-coupler. Adds a circular feature to a rig.',
    paletteGroup: 'lighting',
    paletteOrder: 303,
    weightKg: 4.0,
    orientationMode: 'yaw',
    ports: [{ id: 'fixture', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'fixture', gender: 'male' }],
    occupancy: { kind: 'fixture' },
    tags: ['led', 'hoop', 'ring', 'circular', 'fixture', 'lighting'],
  });
}

/* ---- Combined Kit Inventory additions ------------------------------------- */
{
  const fixturePort = { id: 'fixture', pos: [0, 0, 0] as Vec3, dir: [0, -1, 0] as Vec3, kind: 'fixture' as const, gender: 'male' as const };
  let order = 400;
  for (const [id, name, short, shape, weightKg, description] of [
    ['light-moving-wash', 'Moving-head wash', 'Wash', 'light-wash', 9.2, 'Wide-face moving-head wash with separate violet emitters.'],
    ['light-moving-profile', 'Moving-head profile', 'Profile', 'light-profile', 10.4, 'Longer-barrel moving-head profile with a defined lens opening.'],
    ['light-led-batten', 'LED batten', 'Batten', 'light-batten', 5.8, 'Linear LED batten with twelve visible cells.'],
    ['light-audience-blinder', 'Four-cell audience blinder', 'Blinder', 'light-blinder', 7.4, 'Four warm lamps in a compact two-by-two body.'],
  ] as const) {
    COMPONENT_LIST.push({
      id, name, short, category: 'fixture', shape, variant: shape,
      description: `${description} Hangs from a half-coupler fixture socket.`,
      paletteGroup: 'lighting', paletteOrder: order++, weightKg, orientationMode: 'yaw',
      ports: [fixturePort], occupancy: { kind: 'fixture' }, tags: ['light', 'fixture', 'lighting', 'kit-inventory'],
    });
  }
  COMPONENT_LIST.push({
    id: 'rig-chain-motor', name: 'Electric chain motor', short: 'Chain motor', category: 'rigging', shape: 'chain-motor', variant: 'chain-motor',
    description: 'Matte-black rigging hoist with a linked chain, red hook and fabric chain bag. Hangs from a half-coupler fixture socket. Artwork only, not an operating guide.',
    paletteGroup: 'rigging', paletteOrder: order++, weightKg: 34, orientationMode: 'yaw',
    ports: [fixturePort], occupancy: { kind: 'fixture' }, tags: ['rigging', 'hoist', 'motor', 'kit-inventory'],
  });

  const speakerPort = (id: string, pos: Vec3, dir: Vec3, gender: 'male' | 'female'): PortDef => ({
    id, pos, dir, kind: 'speaker', gender,
  });
  COMPONENT_LIST.push({
    id: 'pa-flying-frame', name: 'Line-array flying frame', short: 'Flying frame', category: 'audio', shape: 'pa-frame', variant: 'pa-frame',
    description: 'Dedicated line-array flying frame, separate from the transport dolly. Hangs from a half-coupler and carries one cabinet beneath it.',
    paletteGroup: 'audio', paletteOrder: order++, weightKg: 22, orientationMode: 'yaw',
    ports: [fixturePort, speakerPort('seat', [0, -1, 0], [0, -1, 0], 'female')], occupancy: { kind: 'fixture' },
    tags: ['pa', 'line-array', 'flying-frame', 'audio', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'pa-flown-array-box', name: 'Flown line-array cabinet', short: 'Array box', category: 'audio', shape: 'pa-array', variant: 'pa-array',
    description: 'One flown line-array cabinet with side rigging plates. Joins above to a flying frame, stack adapter or another array cabinet.',
    paletteGroup: 'audio', paletteOrder: order++, weightKg: 32, orientationMode: 'yaw',
    ports: [
      speakerPort('top', [0, 0, 0], [0, 1, 0], 'male'),
      speakerPort('bottom', [0, -1, 0], [0, -1, 0], 'female'),
    ],
    occupancy: { kind: 'fixture' }, tags: ['pa', 'line-array', 'cabinet', 'audio', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'pa-ground-sub', name: 'Ground subwoofer', short: 'Ground sub', category: 'audio', shape: 'pa-sub', variant: 'pa-sub',
    description: 'Square ground cabinet with feet, not a flown sub. Stands on the floor and carries a stack adapter or flown array above it.',
    paletteGroup: 'audio', paletteOrder: order++, weightKg: 68, orientationMode: 'yaw',
    ports: [speakerPort('top', [0, 1, 0], [0, 1, 0], 'female')],
    occupancy: { kind: 'ground' }, support: true, tags: ['pa', 'sub', 'ground', 'audio', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'pa-front-fill', name: 'Front-fill speaker', short: 'Front fill', category: 'audio', shape: 'pa-fill', variant: 'pa-fill',
    description: 'Compact low-profile cabinet for the stage lip. Hangs from a half-coupler fixture socket.',
    paletteGroup: 'audio', paletteOrder: order++, weightKg: 16, orientationMode: 'yaw',
    ports: [fixturePort], occupancy: { kind: 'fixture' }, tags: ['pa', 'speaker', 'front-fill', 'audio', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'pa-stack-adapter', name: 'PA ground-stack adapter', short: 'Stack adapter', category: 'audio', shape: 'pa-adapter', variant: 'pa-adapter',
    description: 'Pairs a flown array cabinet with a ground subwoofer or floor stack. Sits on the sub seat and passes the speaker seat upward.',
    paletteGroup: 'audio', paletteOrder: order++, weightKg: 9, orientationMode: 'fixed',
    ports: [
      speakerPort('base', [0, 0, 0], [0, -1, 0], 'male'),
      speakerPort('seat', [0, 1, 0], [0, 1, 0], 'female'),
    ],
    occupancy: { kind: 'fixture' }, tags: ['pa', 'adapter', 'stack', 'audio', 'kit-inventory'],
  });

  const ledEdgePort = (id: string, pos: Vec3, dir: Vec3, z = -1): PortDef => ({
    // Keep the edge sockets on their own virtual rail behind the photo-face so
    // a cabinet sitting on a truss mount does not clash with the truss socket bucket.
    id, pos: [pos[0], pos[1], z], dir, kind: 'led-edge', gender: 'either',
  });
  for (const [id, name, short, height, weightKg] of [
    ['led-cabinet-500', 'LED cabinet 500 × 500 mm', 'LED 500', 1, 4.2],
    ['led-cabinet-1000', 'LED cabinet 500 × 1000 mm', 'LED 500×1000', 2, 8.4],
  ] as const) {
    COMPONENT_LIST.push({
      id, name, short, category: 'led', shape: 'led-cabinet', variant: id,
      description: `${height === 1 ? 'Square' : 'Tall'} modular LED cabinet with a pixel-grid front. Snaps edge-to-edge on all four sides and hangs from a half-coupler fixture socket.`,
      paletteGroup: 'lighting', paletteOrder: order++, weightKg, orientationMode: 'yaw',
      ports: [
        ledEdgePort('left-top', [0, 0, 0], [-1, 0, 0]), ledEdgePort('right-top', [1, 0, 0], [1, 0, 0]),
        ledEdgePort('top-left', [0, 0, 0], [0, 1, 0], -2), ledEdgePort('top-right', [1, 0, 0], [0, 1, 0], -2),
        ledEdgePort('bottom-left', [0, -height, 0], [0, -1, 0], -2), ledEdgePort('bottom-right', [1, -height, 0], [0, -1, 0], -2),
      ],
      occupancy: { kind: 'led', width: 1, height }, tags: ['led', 'cabinet', 'screen', 'lighting', 'kit-inventory'],
    });
  }

  const deckSocket = (id: string, pos: Vec3): PortDef => ({
    id, pos, dir: [0, -1, 0], kind: 'stage-leg', gender: 'female',
  });
  for (const [id, name, short, width, depth, weightKg, shape] of [
    ['steel-deck-8x4', 'Steel deck · 8×4', 'Steel deck 8×4', 4, 2, 96, 'deck'],
    ['light-deck-4x4', 'Light deck · 4×4', 'Light deck 4×4', 2, 2, 42, 'deck'],
  ] as const) {
    const edgePorts: PortDef[] = [];
    for (let x = 0; x < width; x += 1) {
      edgePorts.push({ id: `edge-front-${x}`, pos: [x, 0, 0], dir: [0, 1, 0], kind: 'stage-edge', gender: 'female' });
      edgePorts.push({ id: `edge-back-${x}`, pos: [x, 0, depth - 1], dir: [0, 1, 0], kind: 'stage-edge', gender: 'female' });
    }
    for (let z = 0; z < depth; z += 1) {
      edgePorts.push({ id: `edge-left-${z}`, pos: [0, 0, z], dir: [0, 1, 0], kind: 'stage-edge', gender: 'female' });
      edgePorts.push({ id: `edge-right-${z}`, pos: [width - 1, 0, z], dir: [0, 1, 0], kind: 'stage-edge', gender: 'female' });
    }
    COMPONENT_LIST.push({
      id, name, short, category: 'stage', shape, variant: id,
      description: 'Deck panel only, with four underside leg sockets. Separate stage legs are required before the deck is supported.',
      paletteGroup: 'stage', paletteOrder: order++, weightKg, orientationMode: 'yaw',
      ports: [
        deckSocket('socket-0', [0, 0, 0]), deckSocket('socket-1', [width - 1, 0, 0]),
        deckSocket('socket-2', [0, 0, depth - 1]), deckSocket('socket-3', [width - 1, 0, depth - 1]),
        ...edgePorts,
      ],
      occupancy: { kind: 'block', width, depth }, tags: ['stage', 'deck', 'kit-inventory'],
    });
  }
  COMPONENT_LIST.push({
    id: 'stage-leg-low', name: 'Stage leg', short: 'Stage leg', category: 'stage', shape: 'stage-leg', variant: 'stage-leg',
    description: 'Separate short stage leg. Stands on the floor and fits one underside deck socket.',
    paletteGroup: 'stage', paletteOrder: order++, weightKg: 6.4, orientationMode: 'fixed',
    ports: [{ id: 'top', pos: [0, 1, 0], dir: [0, 1, 0], kind: 'stage-leg', gender: 'male' }],
    occupancy: { kind: 'ground' }, support: true, tags: ['stage', 'leg', 'support', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'stage-steps', name: 'Stage steps', short: 'Stage steps', category: 'stage', shape: 'steps', variant: 'steps',
    description: 'Stair module with side rails. A separate floor-standing access unit.',
    paletteGroup: 'stage', paletteOrder: order++, weightKg: 38, orientationMode: 'yaw',
    ports: [], occupancy: { kind: 'ground' }, support: true, tags: ['stage', 'steps', 'access', 'kit-inventory'],
  });
  COMPONENT_LIST.push({
    id: 'stage-handrail', name: 'Clip-on stage handrail', short: 'Stage handrail', category: 'stage', shape: 'handrail', variant: 'handrail',
    description: 'Dedicated edge-protection rail with two feet. Clips onto the top-edge sockets of a deck; rotate it along the edge it serves.',
    paletteGroup: 'stage', paletteOrder: order++, weightKg: 11, orientationMode: 'yaw',
    ports: [
      { id: 'foot-left', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'stage-edge', gender: 'male' },
      { id: 'foot-right', pos: [2, 0, 0], dir: [0, -1, 0], kind: 'stage-edge', gender: 'male' },
    ],
    occupancy: { kind: 'fixture' }, tags: ['stage', 'handrail', 'edge', 'kit-inventory'],
  });
}

/* ---- Handover 3D kit: cosmetic dressing -------------------------------- */
{
  let order = 500;
  for (const [id, name, short, shape, variant, orientationMode, weightKg, description] of [
    ['low-deck-top', 'Low mic deck top', 'Low deck top', 'low-deck-top', 'deck-top', 'yaw', 5.0,
      'Low square deck top from the handover kit. Set dressing only: the four short legs are separate cosmetic pieces and this top adds no structural rule.'],
    ['short-deck-leg', 'Short deck leg', 'Short deck leg', 'short-deck-leg', 'short-leg', 'fixed', 1.2,
      'Short separate deck leg from the handover kit. Set dressing only; it has no structural socket and does not replace the official stage leg.'],
    ['boom-mic-stand', 'Boom mic stand', 'Boom mic', 'boom-mic-stand', 'boom-mic', 'yaw', 4.5,
      'Reversed boom microphone stand for the centre of the stage. Cosmetic set dressing; no placement or inventory rule is implied.'],
    ['review-ped-barrier', 'Galvanised pedestrian barrier', 'Ped barrier', 'mojo-barrier', 'review-ped-barrier', 'yaw', 14,
      'Rounded galvanised frame, hooked sides and fixed splayed feet.'],
    ['review-chapter-8', 'Chapter 8 works barrier', 'Chapter 8', 'mojo-barrier', 'review-chapter-8', 'yaw', 11,
      'Orange moulded roadworks barrier with a reflective strip.'],
    ['review-met-barrier', 'Met mesh barrier', 'Met barrier', 'mojo-barrier', 'review-met-barrier', 'yaw', 34,
      'Galvanised welded mesh on an angled ground frame.'],
    ['review-ped-stack', 'Nested pedestrian barrier stack', 'Ped stack', 'mojo-barrier', 'review-ped-stack', 'yaw', 174,
      'Splayed-foot pedestrian barriers nested for transport.'],
    ['review-met-stillage', 'Met barrier stillage', 'Met stillage', 'mojo-barrier', 'review-met-stillage', 'yaw', 290,
      'Mesh barriers nested on the transport rack.'],
    ['mojo-front-barrier', 'Front-of-stage barrier', 'Pit barrier', 'mojo-barrier', 'mojo-barrier', 'yaw', 14,
      'The approved Front-of-stage barrier with three mesh panels. Cosmetic set dressing; no placement or inventory rule is implied.'],
    ['stage-hazer', 'Stage hazer', 'Hazer', 'stage-hazer', 'hazer', 'yaw', 10,
      'Front-facing stage hazer with its nozzle visible. Cosmetic set dressing; its mist starts at the actual nozzle during Power On.'],
  ] as const) {
    COMPONENT_LIST.push({
      id, name, short, category: 'dressing', shape, variant,
      description, paletteGroup: 'dressing', paletteOrder: order++, weightKg,
      orientationMode, ports: [], occupancy: { kind: 'fixture' },
      cosmetic: true, tags: ['handover-3d-kit', 'dressing', 'cosmetic', 'prop'],
    });
  }
}

/* ---- Pipe & Drape Kit v2: four independent bay parts -------------------- */
{
  COMPONENT_LIST.push({
    id: 'pipe-drape-base', name: 'Weighted pipe-drape base', short: 'Drape base', category: 'support', shape: 'pipe-drape-base', variant: 'weighted-base',
    description: 'Weighted pipe-and-drape base with one upright socket. Not the truss base plate and not the Heras fence foot. Two make one bay.',
    paletteGroup: 'drape', paletteOrder: 0, weightKg: 8.5, orientationMode: 'yaw', support: true,
    ports: [{ id: 'socket-upright', pos: [0, 0, 0], dir: [0, 1, 0], kind: 'pipe-drape-base', gender: 'female' }],
    occupancy: { kind: 'ground' }, tags: ['pipe-drape', 'v2', 'support'],
  });
  COMPONENT_LIST.push({
    id: 'pipe-drape-upright', name: 'Pipe-drape telescopic upright', short: 'Drape upright', category: 'rigging', shape: 'pipe-drape-upright', variant: 'upright',
    description: '2 m telescopic upright. Plug its foot into a weighted pipe-drape base and its side socket takes one crossbar end. Two per bay.',
    paletteGroup: 'drape', paletteOrder: 1, weightKg: 4.5, orientationMode: 'yaw',
    ports: [
      { id: 'socket-base', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'pipe-drape-base', gender: 'male' },
      { id: 'socket-crossbar', pos: [0, 4, 0], dir: [1, 0, 0], kind: 'pipe-drape-crossbar', gender: 'female' },
    ],
    occupancy: { kind: 'fixture' }, tags: ['pipe-drape', 'v2', 'upright'],
  });
  COMPONENT_LIST.push({
    id: 'pipe-drape-crossbar', name: '2 m pipe-drape crossbar', short: '2 m crossbar', category: 'rigging', shape: 'pipe-drape-crossbar', variant: 'crossbar',
    description: '2 m crossbar spanning two upright centres. Its two ends need the uprights and their bases; the centre eye carries the drape. One per bay.',
    paletteGroup: 'drape', paletteOrder: 2, weightKg: 3.8, orientationMode: 'yaw',
    ports: [
      { id: 'socket-left', pos: [-2, 0, 0], dir: [1, 0, 0], kind: 'pipe-drape-crossbar', gender: 'male' },
      { id: 'socket-right', pos: [2, 0, 0], dir: [-1, 0, 0], kind: 'pipe-drape-crossbar', gender: 'male' },
      { id: 'socket-drape', pos: [0, 0, 0], dir: [0, -1, 0], kind: 'pipe-drape-hang', gender: 'female' },
    ],
    occupancy: { kind: 'fixture' }, tags: ['pipe-drape', 'v2', 'crossbar'],
  });
  COMPONENT_LIST.push({
    id: 'pipe-drape-black', name: 'Pleated black drape', short: 'Black drape', category: 'stage', shape: 'pipe-drape-black', variant: 'drape',
    description: 'Pleated black drape hanging from the crossbar centre eye. It is freestanding behind the truss and has no truss socket. One per bay.',
    paletteGroup: 'drape', paletteOrder: 3, weightKg: 7.5, orientationMode: 'yaw',
    ports: [{ id: 'socket-crossbar', pos: [0, 0, 0], dir: [0, 1, 0], kind: 'pipe-drape-hang', gender: 'male' }],
    occupancy: { kind: 'fixture' }, tags: ['pipe-drape', 'v2', 'drape'],
  });
}

/* ---- Equipment & Truss Handover: catalogue-only show kit --------------- */
{
  let order = 560;
  for (const [id, name, short, weightKg, description] of [
    ['foh-lighting-desk', 'FOH lighting desk', 'Lighting desk', 3.4, 'Open console with two displays, playback faders and cue keys.'],
    ['foh-sound-desk', 'FOH sound desk', 'Sound desk', 4.1, 'Open sound console with channel meter banks and sound faders.'],
    ['stand-speaker-tripod', 'Speaker tripod stand', 'Speaker stand', 4.2, 'Folding stand with telescoping post and three braced feet.'],
    ['stand-tv-floor', 'TV floor stand', 'TV floor stand', 4.8, 'Rolling portable TV stand with twin posts and visible mounting rails.'],
    ['screen-tv-43', 'TV screen 43″', 'TV 43"', 3.0, 'Separate 16:9 display with a rear mounting plate.'],
    ['screen-tv-55', 'TV screen 55″', 'TV 55"', 3.8, 'Separate 16:9 display with a rear mounting plate.'],
    ['screen-tv-65', 'TV screen 65″', 'TV 65"', 4.4, 'Separate 16:9 display with a rear mounting plate.'],
    ['screen-tv-75', 'TV screen 75″', 'TV 75"', 5.1, 'Separate 16:9 display with a rear mounting plate.'],
    ['light-profile-static', 'Static profile spot', 'Static profile', 1.4, 'Longer-body static spot with shutter handles; not a moving head.'],
    ['light-followspot', 'Followspot and stand', 'Followspot', 4.4, 'Long barrel, operator handle and substantial tripod.'],
    ['light-led-strobe', 'LED strobe', 'LED strobe', 2.0, 'Four distinctive LED rows in a wide housing.'],
    ['light-led-uplight-bar', 'LED floor uplight bar', 'Uplight bar', 2.8, 'Low floor bar with eight separate cells.'],
    ['dj-turntable-1210', 'DJ turntable', 'DJ turntable', 1.4, 'Direct-drive deck with record and visible S-shaped tonearm. Unbranded game visual.'],
    ['dj-cdj-player', 'Jog-wheel DJ player', 'DJ player', 1.2, 'Digital deck with jog wheel, waveform screen and cue buttons. Travels in the DJ Player Flight Case.'],
    ['dj-mixer', 'DJ mixer', 'DJ mixer', 1.3, 'Four-channel DJ mixer with a crossfader; distinct from the FOH sound desk.'],
  ] as const) {
    COMPONENT_LIST.push({
      id, name, short, category: 'dressing', shape: 'handover-display', variant: 'show-kit',
      description, paletteGroup: 'showkit', paletteOrder: order++, weightKg,
      orientationMode: 'yaw', ports: [], occupancy: { kind: 'fixture' },
      cosmetic: true, tags: ['equipment-truss-handover', 'show-kit', 'catalogue-only', 'review'],
    });
  }
}


/* ---- Festival & Band Complete Handover: catalogue-only festival/backline kit ---- */
{
  let order = 620;
  for (const item of FESTIVAL_BLUEPRINTS) {
    COMPONENT_LIST.push({
      id: item.id, name: item.name, short: item.name.replace('Rosette scaffold ', 'Rosette ').replace('System scaffold ', '').slice(0,24), category: 'dressing', shape: 'handover-display', variant: 'festival-kit',
      description: scaffoldKitItem(item.id)?item.notes+' Original rosette system visual, used in Field to Festival. Available as scenic hire stock, not structurally certified.':item.notes + ' Catalogue-only festival/backline display piece. No structural rule or stock claim is implied.',
      paletteGroup: item.id===SECURITY_CABIN.id?'sitekit':scaffoldKitItem(item.id)?'scaffold':'festival', paletteOrder: order++, weightKg: 1.5,
      orientationMode: 'yaw', ports: [], occupancy: { kind: 'fixture' },
      cosmetic: true, tags: ['festival-band-handover', 'festival-kit', 'catalogue-only', 'review'],
    });
  }
}

for(const [i,p] of TOURING_TRANSPORT_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,category:'dressing',shape:'handover-display',variant:'touring-transport',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:1280+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['touring-transport','site-access','catalogue-only']
});
for(const [i,p] of ENTRANCE_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'entrance-funfair',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:1270+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['event-scenery','site-access','catalogue-only']
});
for(const [i,p] of SECURITY_SCENERY_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'security-scenery',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:1260+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['security-scenery','site-access','catalogue-only']
});
for(const [i,p] of MOJO_SPECIAL_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'mojo-special',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:1310+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['mojo-special',p.kind==='catering'?'catering':'security-scenery','catalogue-only']
});
for(const [i,p] of CLEANING_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'cleaning-kit',description:p.notes+' Game-only kit; no real capacity or waste handling specifications.',
 paletteGroup:'sitekit',paletteOrder:1290+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['cleaning-kit','site-access','catalogue-only']
});
for(const [i,p] of MEDICAL_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'medical-welfare',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:1250+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['medical-welfare','site-access','catalogue-only']
});
for(const [i,p] of TOURING_LIGHTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'fixture',shape:'handover-display',variant:'touring-lighting',description:p.notes,
 paletteGroup:'lighting',paletteOrder:940+i,weightKg:p.weightKg,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['light','lighting','touring-kit','catalogue-only']
});
for(const [i,p] of ACCESS_COMPONENTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.name.slice(0,24),category:'dressing',shape:'handover-display',variant:'access-plant',description:p.notes,
 paletteGroup:'sitekit',paletteOrder:950+i,weightKg:p.weightKg,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,
 tags:['access','plant','catalogue-only','review']
});
for(const [i,p] of LED_RIG_PARTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.description+' Game art only; simplified game rules.',
 category:'dressing',shape:'handover-display',variant:'led-rigging',paletteGroup:'ledrig',
 paletteOrder:900+i,weightKg:2,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['led-rigging','catalogue-only']
});
for(const [i,p] of RIGGING_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.description+' Game catalogue art.',
 category:'dressing',shape:'handover-display',variant:'rigging-hand-tool',paletteGroup:'rigging',
 paletteOrder:860+i,weightKg:p.weightKg,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['rigging','hand-tool','catalogue-only']
});
for(const [i,p] of TRUSS_HAND_TOOLS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.description+' Game catalogue art.',
 category:'dressing',shape:'handover-display',variant:'rigging-hand-tool',paletteGroup:'rigging',
 paletteOrder:850+i,weightKg:.3,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['rigging','hand-tool','catalogue-only']
});
COMPONENT_LIST.push({
 ...VOCAL_MIC,category:'dressing',shape:'handover-display',variant:'audio-hand-tool',paletteGroup:'audio',
 paletteOrder:870,weightKg:.35,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['audio','microphone','catalogue-only']
});
for(const [i,p] of CONTROL_UNITS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Individual unit used by Show Control. Game art only.',
 category:'dressing',shape:'handover-display',variant:'show-control',paletteGroup:'control',
 paletteOrder:950+i,weightKg:2,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['show-control',p.family,'catalogue-only']
});
for(const [i,p] of WIRELESS_PARTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.description+' Separate show equipment used in the Soundcheck & Comms shift.',
 category:'dressing',shape:'handover-display',variant:'wireless-comms',paletteGroup:'wireless',
 paletteOrder:980+i,weightKg:.5,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['wireless-comms',p.family,'catalogue-only']
});
for(const [i,p] of SIGNAL_LEADS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.description+' Simplified gameplay patch route.',
 category:'dressing',shape:'handover-display',variant:'signal-cable',paletteGroup:'signal',
 paletteOrder:1000+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['signal',p.family,'catalogue-only']
});
COMPONENT_LIST.push({
 id:CABLE_CASE.id,name:CABLE_CASE.name,short:CABLE_CASE.short,description:CABLE_CASE.description+' Game catalogue art.',
 category:'dressing',shape:'handover-display',variant:'signal-cable',paletteGroup:'signal',
 paletteOrder:1040,weightKg:CABLE_CASE.weightKg,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['signal','flight-case','catalogue-only']
});
for(const [i,p] of LIFTING_PARTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Game art and packing only; no lifting rating.',
 category:'dressing',shape:'handover-display',variant:'lifting-hardware',paletteGroup:'rigging',
 paletteOrder:1050+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['lifting-hardware',p.family,'catalogue-only']
});
for(const [i,p] of SITE_PARTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Game site and access kit; no real operating instructions.',
 category:'dressing',shape:'handover-display',variant:'site-access',paletteGroup:'sitekit',
 paletteOrder:1100+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['site-access',p.family,'catalogue-only']
});
for(const [i,p] of LOGISTICS_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Game art only; not an engineered specification.',
 category:'dressing',shape:'handover-display',variant:'barrier-logistics',paletteGroup:'sitekit',
 paletteOrder:1120+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['barrier-logistics','site-access','catalogue-only']
});
for(const [i,p] of PIT_VARIANT_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Visual game kit, not an engineered plan.',
 category:'dressing',shape:'handover-display',variant:'pit-variants',paletteGroup:'sitekit',
 paletteOrder:1150+i,weightKg:1,orientationMode:fineBarrier(p.id)?'fine-yaw':'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['barrier-variants','site-access','catalogue-only']
});
for(const [i,p] of PROLIGHT_KIT.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Original visual game stock; not operating guidance.',
 category:'dressing',shape:'handover-display',variant:'prolight-effects',paletteGroup:['mirror-ball','confetti','co2-plume','flame-unit','extinguisher'].includes(p.variant)?'showkit':'lighting',
 paletteOrder:1170+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['prolight-effects','catalogue-only']
});
for(const [i,p] of EXPO_PARTS.entries()) COMPONENT_LIST.push({
 id:p.id,name:p.name,short:p.short,description:p.detail+' Individual exhibition game stock.',
 category:'dressing',shape:'handover-display',variant:'exhibition',paletteGroup:'expo',
 paletteOrder:1200+i,weightKg:1,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['exhibition','catalogue-only']
});
// Indoor room furniture, separate from touring stock and structural parts.
for(const [i,p] of [
 {id:'room-banquet-table',name:'Round banquet table · dressed',short:'Banquet table',description:'1.8 m round table with ivory floor-length cloth. Place chairs individually.',weightKg:18},
 {id:'room-trestle-table',name:'Folding trestle table · 6 ft',short:'Trestle table',description:'Laminate top with visible steel folding trestles; conference and service table.',weightKg:16},
 {id:'room-poseur-table',name:'Bar-height poseur table',short:'Poseur table',description:'Round standing-height top, brushed central column and weighted foot.',weightKg:12},
 {id:'room-buffet-table',name:'Dressed buffet table',short:'Buffet table',description:'Rectangular linen-skirted service table; catering furniture, not food stock.',weightKg:20},
 {id:'room-dj-console',name:'DJ console · 2.4 m',short:'DJ booth',description:'Separate dark DJ booth with top surface and recessed fascia. Place existing decks and mixer on it.',weightKg:32},
 {id:'room-horn-sub',name:'Old-school horn-loaded bass bin',short:'Horn bass bin',description:'Original period-inspired large folded-horn enclosure, game art only.',weightKg:86},
 {id:'room-horn-top',name:'Old-school mid/high cabinet',short:'Horn mid/high',description:'Separate period-inspired mid/top cabinet that stacks on the matching horn bin.',weightKg:44},
 {id:'room-stage-riser',name:'Raised DJ stage · 4 × 3 m',short:'DJ riser',description:'Low raised platform with skirt and clear front edge. Place the DJ console on top. Game prop only.',weightKg:120},
 {id:'room-laser-stand',name:'Show effects tower',short:'Laser stand',description:'Separate visual effects tower with platform for a fictional show laser. Game prop only.',weightKg:28},
 {id:'room-laser-fixture',name:'Show laser fixture',short:'Laser fixture',description:'Unbranded fictional show effects unit with separate housing and aperture. Visual game prop only.',weightKg:8},
 {id:'room-dancefloor-panel',name:'Modular oak dancefloor panel · 1 m',short:'Dancefloor panel',description:'One square polished parquet panel; join the edges to build a dancefloor.',weightKg:12},
].entries()) COMPONENT_LIST.push({...p,category:'dressing',shape:'handover-display',variant:'room-furniture',paletteGroup:'room',paletteOrder:1300+i,orientationMode:'yaw',ports:[],occupancy:{kind:'fixture'},cosmetic:true,tags:['room','furniture','catalogue-only']});
export const COMPONENTS: readonly ComponentDef[] = Object.freeze(COMPONENT_LIST);
export const COMPONENT_IDS: readonly string[] = Object.freeze(COMPONENT_LIST.map((c) => c.id));

const BY_ID = new Map<string, ComponentDef>(COMPONENT_LIST.map((c) => [c.id, c]));

export function getComponent(id: string): ComponentDef | undefined {
  return BY_ID.get(id);
}

export function requireComponent(id: string): ComponentDef {
  const c = BY_ID.get(id);
  if (!c) throw new Error(`Unknown truss component: ${id}`);
  return c;
}

export function isTrussFamily(id: string): id is Family {
  return id === 'box' || id === 'tri' || id === 'ladder';
}

/** Ordered palette groups shown in the build UI. */
export const PALETTE_GROUPS: ReadonlyArray<{ id: string; label: string; short: string }> = [
  { id: 'support', label: 'Supports & clamps', short: 'Supports' },
  { id: 'box', label: 'Box truss', short: 'Box' },
  { id: 'tri', label: 'Tri truss', short: 'Tri' },
  { id: 'ladder', label: 'Ladder truss', short: 'Ladder' },
  { id: 'rigging', label: 'Rigging', short: 'Rigging' },
  { id: 'scaffold', label: 'System scaffolding — rosette game kit', short: 'Scaffold' },
  { id: 'expo', label: 'Exhibition equipment', short: 'Expo' },
  { id: 'sitekit', label: 'Site & access kit', short: 'Site' },
  { id: 'signal', label: 'Signal & fixture leads', short: 'Cables' },
  { id: 'wireless', label: 'Wireless & crew comms', short: 'Comms' },
  { id: 'control', label: 'Show control racks', short: 'Control' },
  { id: 'ledrig', label: 'LED rigging', short: 'LED Rig' },
  { id: 'lighting', label: 'Lighting & LED', short: 'Lighting' },
  { id: 'audio', label: 'PA & speakers', short: 'PA' },
  { id: 'stage', label: 'Stage & access', short: 'Stage' },
  { id: 'drape', label: 'Pipe & drape', short: 'Drape' },
  { id: 'showkit', label: 'Show kit — catalogue only', short: 'Show kit' },
  { id: 'festival', label: 'Festival & band kit — catalogue only', short: 'Festival' },
  { id: 'room', label: 'Corporate room furniture', short: 'Room' },
  { id: 'dressing', label: 'Kit bench — set dressing', short: 'Kit bench' },
];

export function componentsInGroup(group: string): ComponentDef[] {
  return COMPONENT_LIST.filter((c) => c.paletteGroup === group).sort((a, b) => a.paletteOrder - b.paletteOrder);
}

/* -------------------------------------------------------------------------- */
/* World ports + canonical placement (pure, shared by validation and renderer) */
/* -------------------------------------------------------------------------- */

export interface WorldPort extends PortDef {
  pieceIndex: number;
  /** `${pieceIndex}:${portId}` — unique inside one build state. */
  key: string;
  worldPos: Vec3;
  worldDir: Vec3;
  /** True when this port is a generated clamp mount point. */
  generated?: boolean;
}

/**
 * All ports of a placed piece in world space, including the clamp mount points
 * generated along horizontal truss spans (one every metre, excluding the ends).
 * Vertical trusses expose no clamp mounts in this simplified model.
 */
export function worldPortsFor(comp: ComponentDef, placement: PlacedPiece, pieceIndex = -1): WorldPort[] {
  const basis = basisFor(comp.orientationMode, placement.orientation);
  const out: WorldPort[] = [];
  for (const port of comp.ports) {
    out.push({
      ...port,
      pieceIndex,
      key: `${pieceIndex}:${port.id}`,
      worldPos: localToWorld(basis, placement.anchor, port.pos),
      worldDir: rotateVec(basis, port.dir),
    });
  }
  if (comp.category === 'truss' && comp.span && comp.orientationMode === 'axis') {
    const ex = basis.ex;
    if (ex[1] === 0) {
      for (let x = 2; x < comp.span; x += 2) {
        out.push({
          id: `m${x}`,
          pos: [x, 0, 0],
          dir: [0, 1, 0],
          kind: 'mount',
          gender: 'female',
          generated: true,
          pieceIndex,
          key: `${pieceIndex}:m${x}`,
          worldPos: localToWorld(basis, placement.anchor, [x, 0, 0]),
          worldDir: [0, 1, 0],
        });
      }
    }
  }
  return out;
}

/** Signature of the socket layout used to canonicalise symmetric junctions. */
function cubeSignature(comp: ComponentDef, orientation: number): string {
  const basis = basisFor('cube', orientation);
  return comp.ports
    .map((p) => vKey(rotateVec(basis, p.dir)))
    .sort()
    .join('|');
}

/**
 * Canonical placements remove representation duplicates:
 *  - linear trusses always run +X, +Z or +Y from their low end;
 *  - couplers canonicalise to +X, +Z or +Y;
 *  - symmetric junction socket layouts collapse to the lowest matching cube rotation.
 * Two builders can therefore produce the same physical structure with different
 * click orders and still match the target exactly.
 */
export function canonicalizePlacement(comp: ComponentDef, placement: PlacedPiece): PlacedPiece {
  const anchor: Vec3 = [Math.round(placement.anchor[0]), Math.round(placement.anchor[1]), Math.round(placement.anchor[2])];
  let orientation = placement.orientation;
  const count = orientationCount(comp.orientationMode);
  orientation = ((orientation % count) + count) % count;

  if (comp.orientationMode === 'axis') {
    const basis = basisFor('axis', orientation);
    const ex = basis.ex;
    const canonicalIndex = ex[0] === 1 ? 0 : ex[2] === 1 ? 1 : ex[1] === 1 ? 4 : -1;
    if (canonicalIndex >= 0) return { componentId: comp.id, anchor, orientation: canonicalIndex };
    // Negative direction: walk to the far end and flip to the positive axis.
    const span = comp.span ?? 0;
    const far: Vec3 = [anchor[0] + ex[0] * span, anchor[1] + ex[1] * span, anchor[2] + ex[2] * span];
    const flipped = ex[0] === -1 ? 0 : ex[2] === -1 ? 1 : 4;
    return { componentId: comp.id, anchor: far, orientation: flipped };
  }

  if (comp.orientationMode === 'cube') {
    const sig = cubeSignature(comp, orientation);
    for (let i = 0; i < CUBE_BASES.length; i += 1) {
      if (cubeSignature(comp, i) === sig) {
        orientation = i;
        break;
      }
    }
  }

  return { componentId: comp.id, anchor, orientation };
}

/** Stable key for a placement (canonicalised). Also used as the React-less UI key. */
export function pieceKey(placement: PlacedPiece): string {
  const comp = BY_ID.get(placement.componentId);
  const p = comp ? canonicalizePlacement(comp, placement) : placement;
  return `${p.componentId}@${p.anchor[0]},${p.anchor[1]},${p.anchor[2]}#${p.orientation}`;
}

/** True when a placement is already in canonical form. */
export function isCanonical(placement: PlacedPiece): boolean {
  const comp = BY_ID.get(placement.componentId);
  if (!comp) return false;
  const c = canonicalizePlacement(comp, placement);
  return c.orientation === placement.orientation && vEq(c.anchor, placement.anchor);
}

/** Find a cube-mode orientation whose world socket set matches the requested directions. */
export function findOrientationForDirs(comp: ComponentDef, worldDirs: Vec3[]): number | undefined {
  const want = worldDirs.map((d) => vKey(d)).sort().join('|');
  const count = orientationCount(comp.orientationMode);
  for (let i = 0; i < count; i += 1) {
    const basis = basisFor(comp.orientationMode, i);
    const got = comp.ports
      .map((p) => vKey(rotateVec(basis, p.dir)))
      .sort()
      .join('|');
    if (got === want) {
      const canonical = canonicalizePlacement(comp, { componentId: comp.id, anchor: [0, 0, 0], orientation: i });
      return canonical.orientation;
    }
  }
  return undefined;
}

/** Orientation index for a linear piece along one of the six axis directions. */
export function axisOrientation(name: keyof typeof DIR_NAMES): number {
  const d = DIR_NAMES[name];
  return d[0] === 1 ? 0 : d[0] === -1 ? 2 : d[1] === 1 ? 4 : d[1] === -1 ? 5 : d[2] === 1 ? 1 : 3;
}

/** Yaw index whose local +X points along the given axis direction. */
export function yawOrientation(name: keyof typeof DIR_NAMES): number {
  const d = DIR_NAMES[name];
  return d[0] === 1 ? 0 : d[2] === 1 ? 1 : d[0] === -1 ? 2 : d[2] === -1 ? 3 : 0;
}

export { E as EPSILON, vAdd, vScale, vDot };
