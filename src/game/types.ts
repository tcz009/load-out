export type Vec3 = [number, number, number];
export type UpAxis = 0 | 1 | 2 | 3;
export type Yaw = 0 | 1 | 2 | 3;
export type RotationMode = 'none' | 'yaw' | 'tip' | 'flip';

export type EquipmentCategory = 'staging' | 'cases' | 'audio' | 'rigging' | 'site' | 'accessories';

export interface EquipmentDef {
  id: string;
  name: string;
  short: string;
  blurb: string;
  /** Crew shorthand for the load role, shown in briefs and help. */
  crewRole?: string;
  /** Flip semantics: cases use castor poses; decks use flat/upside-down/edge poses. */
  flipStyle?: 'castor' | 'deck';
  category: EquipmentCategory;
  /** Base footprint in grid cells: x = across the truck, y = up, z = along the load bed. */
  dims: Vec3;
  weightKg: number;
  /** Maximum supported mass for the stack above in its load-bearing pose. Zero means top-only. */
  topLoadKg: number;
  fragile: boolean;
  rotation: RotationMode;
  color: string;
  accent: string;
  /** Truck kit that holds Blueprint stock, e.g. the LED dolly carries eight cabinets. */
  blueprintKit?: { componentId: string; count: number };
  /** Packed truck cargo metadata: the Blueprint pieces inside one carrier (no unpacking mechanic). */
  blueprintContents?: ReadonlyArray<{ componentId: string; count: number }>;
  /** Packed existing cargo stock in this carrier; no unpacking or extra stock award. */
  cargoContents?: ReadonlyArray<{ equipmentId: string; count: number }>;
  /** Catalog/truck-kit only: present in the inventory but not in generated job manifests. */
  catalogOnly?: boolean;
  /** First career level in which this item can appear. */
  unlockAt: number;
}

export interface VehicleDef {
  id: string;
  name: string;
  short: string;
  jobTitle: string;
  tagline: string;
  /** Cargo cell extents: x = width, y = height, z = load-bed length. */
  grid: Vec3;
  payloadKg: number;
  /** Career level that unlocks this vehicle for free play. */
  unlockLevel: number;
  cabColor: string;
  stripeColor: string;
  cabStyle: 'van' | 'luton' | 'rigid' | 'artic';
  hasTailLift: boolean;
  decal: string;
}

export type LocationId =
  | 'warehouse'
  | 'london_street'
  | 'exhibition'
  | 'arena'
  | 'stadium'
  | 'festival'
  | 'backstage'
  | 'night_shift'
  | 'muddy_field'
  | 'christmas';

export interface LocationDef {
  id: LocationId;
  name: string;
  short: string;
  tagline: string;
  skyTop: string;
  skyBottom: string;
  ground: string;
  accent: string;
  accentAlt: string;
  weather: 'clear' | 'rain' | 'snow' | 'confetti';
  timeOfDay: 'day' | 'dusk' | 'night';
}

export interface ManifestEntry {
  typeId: string;
  count: number;
}

export interface SolutionPiece {
  typeId: string;
  pos: Vec3;
  up: UpAxis;
  yaw: Yaw;
  /** Split Load jobs only: 0 is vehicleId, 1 is the second vehicle. */
  vehicle?: number;
}

export interface LevelDef {
  id: string;
  number: number;
  title: string;
  client: string;
  brief: string;
  vehicleId: string;
  /** Split Load jobs carry two vehicle ids; vehicleId is always the first. */
  vehicleIds?: [string, string];
  location: LocationId;
  manifest: ManifestEntry[];
  /** Seconds used for three-star pace and Get Out's countdown. */
  parTime: number;
  timeLimit: number;
  /** Balance the stored solution must reach. For the level tools only: weight never stops a truck leaving. */
  balanceMin: number;
  /** Optional bonus kit used only by Perfect Load. */
  optionalManifest?: ManifestEntry[];
  /** A valid way to add the optional kit after the required manifest is loaded. */
  optionalSolution?: SolutionPiece[];
  /** Required utilisation percentage to claim the Perfect Load bonus stars. */
  perfectTarget?: number;
  /** A guaranteed valid arrangement. Used for hints and solvability tests. */
  solution: SolutionPiece[];
  /** Nightmare Shift surprise: this item appears after the player has loaded half the manifest. */
  surprise?: { typeId: string; revealAtFraction: number };
  twist?: 'surprise' | 'wrong_truck' | 'tight_balance' | 'fragile_run';
}

export type GameMode =
  | 'career'
  | 'tea'
  | 'getout'
  | 'tetris'
  | 'perfect'
  | 'festival'
  | 'daily'
  | 'nightmare';

export interface PlacedPiece {
  uid: string;
  typeId: string;
  pos: Vec3;
  up: UpAxis;
  yaw: Yaw;
}

export interface Metrics {
  totalWeightKg: number;
  centre: { x: number; z: number };
  balance: number;
  occupiedCells: number;
  volumePct: number;
  itemCount: number;
  loadedWeightPct: number;
  /** Share (0–100) of stacked kit that is no heavier than the kit below it. */
  stackSense: number;
  valid: boolean;
  overCapacity: boolean;
  failure: string | null;
}

export interface PlacementCheck {
  ok: boolean;
  reason: string;
  balance?: number;
  overload?: string | null;
}

export interface RunResult {
  levelId: string;
  mode: GameMode;
  stars: number;
  timeSec: number;
  moves: number;
  hints: number;
  restarts: number;
  volumePct: number;
  balance: number;
  /** 0 to 100: how much of the load is packed snug. */
  tidyPct?: number;
  tidyBonus?: number;
  weightBonus?: number;
  score: number;
  secured: boolean;
  completedAt: number;
  dateKey?: string;
}

export interface FooterLink {
  label: string;
  href: string;
}
