/**
 * Truss Master — shared construction types.
 *
 * Pure data only: this module must never import Three.js or touch the DOM, so the
 * whole construction engine can be unit-tested in Node.
 */

/** Grid positions are integer cells on a 0.5 m lattice. */
export type Vec3 = [number, number, number];
export type GridPos = [number, number, number];

/** Right-handed local basis: local X -> ex, Y -> ey, Z -> ez. */
export interface Basis {
  ex: Vec3;
  ey: Vec3;
  ez: Vec3;
}

/** One grid cell is half a metre. All authoring helpers convert to grid units. */
export const GRID_UNIT_M = 0.5;

export function mToGrid(metres: number): number {
  return Math.round(metres / GRID_UNIT_M);
}

export function gridToM(cells: number): number {
  return cells * GRID_UNIT_M;
}

export type Family = 'box' | 'tri' | 'ladder';

export type PortKind =
  | Family
  | 'universal'
  | 'mount'
  | 'fixture'
  | 'speaker'
  | 'led-edge'
  | 'stage-leg'
  | 'stage-edge'
  | 'pipe-drape-base'
  | 'pipe-drape-crossbar'
  | 'pipe-drape-hang';

export type PortGender = 'male' | 'female' | 'either';

export type OrientationMode = 'axis' | 'yaw' | 'fine-yaw' | 'cube' | 'fixed';

export type ComponentCategory =
  | 'truss'
  | 'junction'
  | 'coupler'
  | 'rigging'
  | 'support'
  | 'clamp'
  | 'fixture'
  | 'led'
  | 'audio'
  | 'stage'
  | 'dressing';

export type PaletteGroup = 'box' | 'tri' | 'ladder' | 'rigging' | 'support' | 'lighting' | 'audio' | 'stage' | 'drape' | 'dressing' | 'showkit' | 'festival' | 'scaffold' | 'ledrig' | 'control' | 'wireless' | 'signal' | 'sitekit' | 'expo' | 'room';

export type ShapeKind =
  | 'truss'
  | 'junction'
  | 'curve'
  | 'coupler'
  | 'brace'
  | 'safety-clip'
  | 'base'
  | 'tower'
  | 'outrigger'
  | 'ballast'
  | 'clamp'
  | 'light-par'
  | 'light-beam'
  | 'led'
  | 'ring'
  | 'light-wash'
  | 'light-profile'
  | 'light-batten'
  | 'light-blinder'
  | 'pa-frame'
  | 'pa-array'
  | 'pa-sub'
  | 'pa-fill'
  | 'pa-adapter'
  | 'chain-motor'
  | 'led-cabinet'
  | 'deck'
  | 'stage-leg'
  | 'steps'
  | 'handrail'
  | 'low-deck-top'
  | 'short-deck-leg'
  | 'boom-mic-stand'
  | 'mojo-barrier'
  | 'stage-hazer'
  | 'pipe-drape-base'
  | 'pipe-drape-upright'
  | 'pipe-drape-crossbar'
  | 'pipe-drape-black'
  | 'handover-display';

/** A socket / spigot on a component, in local grid coordinates. */
export interface PortDef {
  id: string;
  /** Local position relative to the anchor, grid units. */
  pos: Vec3;
  /** Local outward direction. Two ports join when their world directions oppose. */
  dir: Vec3;
  kind: PortKind;
  gender: PortGender;
  /** Marks the two spigots at the ends of a linear truss. */
  trussEnd?: boolean;
  /** Marks a generated clamp mount point (not authored by hand). */
  mount?: boolean;
}

/** How a piece claims lattice space. Keys are derived in placement.ts. */
export type OccupancySpec =
  | { kind: 'truss' }
  | { kind: 'node' }
  | { kind: 'ground' }
  | { kind: 'tower'; height: number }
  | { kind: 'outrigger'; length: number }
  | { kind: 'fixture' }
  | { kind: 'led'; width: number; height: number }
  | { kind: 'nodeAux' }
  | { kind: 'block'; width: number; depth: number };

export interface ComponentDef {
  id: string;
  name: string;
  short: string;
  category: ComponentCategory;
  family?: Family;
  shape: ShapeKind;
  /** Sub-shape used by the renderer (corner-2way, tee, cross, ...). */
  variant?: string;
  description: string;
  paletteGroup: PaletteGroup;
  paletteOrder: number;
  weightKg: number;
  ballastKg?: number;
  /** Grid span along local +X for linear trusses. */
  span?: number;
  /** Grid height for tower masts. */
  height?: number;
  orientationMode: OrientationMode;
  ports: PortDef[];
  occupancy: OccupancySpec;
  /** Base plates / tower masts anchor the structure to the ground. */
  support?: boolean;
  /** Outriggers and ballast improve the stability report. */
  stabiliser?: boolean;
  /** Set dressing only: placeable for review, but excluded from structural rules and reports. */
  cosmetic?: boolean;
  tags: string[];
}

/** A placement on the lattice. `orientation` indexes the component's orientation list. */
export interface PlacedPiece {
  componentId: string;
  anchor: GridPos;
  orientation: number;
}

export interface GridSize {
  /** Grid cells along X. */
  width: number;
  /** Grid cells along Z. */
  depth: number;
  /** Grid cells along Y. */
  height: number;
}

export interface LevelPar {
  /** Reference build time for Against the Clock / Get Out; also the 3-star target. */
  timeSec: number;
  /** 3-star reference (kept for documentation and scoring). */
  buildSeconds: number;
}

/** Versioned, data-driven level definition (also the Studio import/export format). */
export interface LevelDef {
  schema: 'loadout.truss.level';
  version: 1;
  id: string;
  order?: number;
  name: string;
  tagline: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  theme: StageTheme;
  grid: GridSize;
  /** Target structure. Authored in a sensible build order (supports first). */
  pieces: PlacedPiece[];
  par: LevelPar;
  skills?: string[];
  technicalNotes?: string;
  /** True for the generated daily blueprint, free-build and studio challenges. */
  kind?: 'career' | 'daily' | 'studio' | 'free';
}

export type StageTheme =
  | 'warehouse'
  | 'festival'
  | 'expo'
  | 'arena'
  | 'night'
  | 'outdoor';

/** A reason why a placement or structure is not valid. */
export interface Issue {
  code: IssueCode;
  message: string;
  /** Piece key(s) involved, when known. */
  pieceKey?: string;
  portId?: string;
  severity: 'error' | 'warning';
}

export type IssueCode =
  | 'out-of-bounds'
  | 'occupied'
  | 'incompatible-port'
  | 'port-busy'
  | 'unjointed-end'
  | 'not-connected'
  | 'not-grounded'
  | 'no-stock'
  | 'needs-support'
  | 'bad-anchor'
  | 'needs-clamp'
  | 'no-aux'
  | 'unsupported'
  | 'no-support'
  | 'needs-stabiliser'
  | 'invalid-component'
  | 'invalid-orientation';

export const SCHEMA_LEVEL = 'loadout.truss.level' as const;
export const LEVEL_VERSION = 1 as const;

/* -------------------------------------------------------------------------- */
/* Small vector helpers (grid units)                                           */
/* -------------------------------------------------------------------------- */

export function vAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vScale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function vDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vEq(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export function vKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

export function vLen(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function isIntVec(v: readonly number[]): boolean {
  return v.length === 3 && v.every((n) => Number.isInteger(n));
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/** Deterministic 32-bit hash used for daily blueprints and stable scoring. */
export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
