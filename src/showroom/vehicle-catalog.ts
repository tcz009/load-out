/**
 * LOAD OUT — Vehicle Asset Studio catalog.
 *
 * This module is intentionally pure data + pure helpers: no THREE.js, no DOM and no
 * WebGL, so it can be imported by node-based Vitest tests and by the showroom alike.
 *
 * Honesty contract:
 *  - every entry in this catalog is an original procedural Three.js model built in
 *    `src/showroom/showroom-models.ts` (reusing the existing forklift/flatbed rigs
 *    where noted). There is no imported GLB, glTF or Blender source for any vehicle.
 *  - payload / lift / reach figures are showroom class envelopes used for the studio
 *    presentation only. They are not load charts or engineering ratings.
 *  - "gameplay" entries reuse rigs that already exist in Forklift Frenzy data;
 *    "showroom" entries exist only in the studio and are not wired into gameplay,
 *    physics, collision or saves.
 */

export const SHOWROOM_VERSION = '2.0.0';
export const SHOWROOM_ASSET_REVISION = 'showroom-2026.12-r1';

export type VehicleGroup = 'forklift' | 'telehandler' | 'commercial';

export type VehicleStatus = 'gameplay' | 'showroom' | 'showroom-variant';

export type AssetKind = 'procedural';

export type SteerMode = 'front' | 'four' | 'crab';

export type AttachmentId =
  | 'pallet-forks'
  | 'extended-forks'
  | 'bucket'
  | 'lifting-jib'
  | 'material-handling';

export type VehicleBuild =
  | { family: 'forklift'; forkliftId: string; trim?: 'diesel' | 'five-tonne' }
  | { family: 'telehandler'; teleId: 'tele-compact' | 'tele-9m' | 'tele-14m' }
  | { family: 'flatbed'; flatbedKey: string; trim?: 'box' | 'curtain' | 'crane' };

export interface VehicleFeatures {
  /** Counterbalance mast: lift, mast tilt and side shift. */
  mast: boolean;
  /** Telescopic boom: elevation and extension. */
  boom: boolean;
  /** Separate attachment-carriage tilt (telehandler head). */
  attachmentTilt: boolean;
  /** Side-shifting carriage. */
  sideShift: boolean;
  /** Outrigger stabiliser legs. */
  stabilisers: boolean;
  /** Selectable steering programs. Forklifts use rear-wheel steering only. */
  steerModes: SteerMode[];
  /** Interchangeable carriage attachments. */
  attachments: boolean;
  /** Animated loader crane (crane18 only). */
  crane: boolean;
}

export interface VehicleDimensions {
  lengthM: number;
  widthM: number;
  heightM: number;
}

export interface ShowroomVehicle {
  id: string;
  name: string;
  short: string;
  /** Fleet plate shown on the library card, e.g. F01 / T02 / C03. */
  badge: string;
  group: VehicleGroup;
  classLabel: string;
  tagline: string;
  payloadKg: number;
  /** Maximum class lift height in metres; null for road vehicles with no mast/boom. */
  liftHeightM: number | null;
  drive: string;
  /** Declared showroom envelope (metres), measured from the built rig with its default
   *  pallet forks and stowed stabilisers (the same numbers the inspector reports). */
  dimensions: VehicleDimensions;
  /** Original factory body colour (hex). */
  factoryColour: string;
  /** Forklift / telehandler accent colour (roof slats, boom stripes, hubs). */
  factoryAccent: string;
  /** Commercial cab colour. */
  factoryCab: string;
  /** Commercial stripe colour. */
  factoryStripe: string;
  /** Commercial number plate text. */
  plate: string;
  build: VehicleBuild;
  features: VehicleFeatures;
  attachments: AttachmentId[];
  defaultAttachment: AttachmentId;
  defaultLivery: LiveryId;
  status: VehicleStatus;
  assetKind: AssetKind;
  version: string;
  source: string;
  /** Honest notes rendered in the inspector / docs. */
  caveats: string[];
}

export interface GroupDef {
  id: VehicleGroup;
  label: string;
  blurb: string;
}

export const SHOWROOM_GROUPS: GroupDef[] = [
  { id: 'forklift', label: 'Forklifts', blurb: 'Counterbalance workhorses with mast, tilt and side shift.' },
  { id: 'telehandler', label: 'Telehandlers', blurb: 'Telescopic boom handlers with stabilisers and attachments.' },
  { id: 'commercial', label: 'Commercial', blurb: 'The six flatbeds plus three showroom body and crane variants.' },
];

/* -------------------------------------------------------------------------- */
/* Colours                                                                     */
/* -------------------------------------------------------------------------- */

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
}

/** Shared body-colour palette. Every vehicle also gets a per-vehicle "factory" option. */
export const VEHICLE_COLOURS: ColorOption[] = [
  { id: 'sunburst', name: 'Sunburst Yellow', hex: '#ffb81c' },
  { id: 'signal', name: 'Signal Orange', hex: '#f26b3a' },
  { id: 'flame', name: 'Flame Red', hex: '#e3405a' },
  { id: 'forest', name: 'Forest Green', hex: '#1f9d6b' },
  { id: 'teal', name: 'Crew Teal', hex: '#28c7a5' },
  { id: 'cobalt', name: 'Cobalt Blue', hex: '#2d6fe0' },
  { id: 'violet', name: 'Backstage Violet', hex: '#7b5ce6' },
  { id: 'arctic', name: 'Arctic White', hex: '#e9eff8' },
];

export type LiveryId = 'factory' | 'night-crew' | 'showtime' | 'arctic' | 'hazard';

export interface LiveryOption {
  id: LiveryId;
  name: string;
  description: string;
  /**
   * Accent override for forklifts / telehandlers. `null` keeps the vehicle's
   * factory accent. Ignored for commercial vehicles.
   */
  accent: string | null;
  /**
   * Commercial cab / stripe overrides. `null` keeps the vehicle's factory cab
   * or stripe. Ignored for forklifts / telehandlers.
   */
  cab: string | null;
  stripe: string | null;
}

export const LIVERIES: LiveryOption[] = [
  {
    id: 'factory',
    name: 'Factory',
    description: 'The original LOAD OUT works colours for this machine.',
    accent: null,
    cab: null,
    stripe: null,
  },
  {
    id: 'night-crew',
    name: 'Night Crew',
    description: 'After-dark navy and cool cyan highlights.',
    accent: '#59e1ff',
    cab: '#24335c',
    stripe: '#59e1ff',
  },
  {
    id: 'showtime',
    name: 'Showtime',
    description: 'Pink and cream for the high-visibility main stage.',
    accent: '#ff5a87',
    cab: '#ff5a87',
    stripe: '#fff7cf',
  },
  {
    id: 'arctic',
    name: 'Arctic',
    description: 'Clean white highlights with a frosty finish.',
    accent: '#f4f7ff',
    cab: '#e9eff8',
    stripe: '#24335c',
  },
  {
    id: 'hazard',
    name: 'Hazard',
    description: 'High-contrast yellow and charcoal for loading bays.',
    accent: '#ffd43b',
    cab: '#ffd43b',
    stripe: '#1c2338',
  },
];

export function liveryById(id: LiveryId): LiveryOption {
  return LIVERIES.find((livery) => livery.id === id) ?? LIVERIES[0];
}

/* -------------------------------------------------------------------------- */
/* Attachments                                                                 */
/* -------------------------------------------------------------------------- */

export interface AttachmentDef {
  id: AttachmentId;
  name: string;
  short: string;
  description: string;
  /** Which interface animation the attachment responds to. */
  control: 'tines' | 'bucket' | 'jib' | 'clamp';
}

export const ATTACHMENTS: AttachmentDef[] = [
  {
    id: 'pallet-forks',
    name: 'Pallet Forks',
    short: 'Pallet forks',
    description: 'Standard class-2 tines for pallets and stillages. Tilt the carriage to pick and carry.',
    control: 'tines',
  },
  {
    id: 'extended-forks',
    name: 'Extended Forks',
    short: 'Extended forks',
    description: 'Long tines for truss, trackway and awkward long loads.',
    control: 'tines',
  },
  {
    id: 'bucket',
    name: 'General-Purpose Bucket',
    short: 'Bucket',
    description: 'Wide materials bucket for ballast, gravel and site clean-up. Tilt to curl or dump.',
    control: 'bucket',
  },
  {
    id: 'lifting-jib',
    name: 'Lifting Jib',
    short: 'Lifting jib',
    description: 'Fixed jib arm with hook and safety latch for suspended loads.',
    control: 'jib',
  },
  {
    id: 'material-handling',
    name: 'Material Handling Clamp',
    short: 'Handling clamp',
    description: 'Hydraulic clamp for bales, pipes and bundled stock.',
    control: 'clamp',
  },
];

export const ALL_ATTACHMENT_IDS: AttachmentId[] = ATTACHMENTS.map((a) => a.id);

export function attachmentById(id: AttachmentId): AttachmentDef {
  return ATTACHMENTS.find((a) => a.id === id) ?? ATTACHMENTS[0];
}

export function isAttachmentId(value: string): value is AttachmentId {
  return (ALL_ATTACHMENT_IDS as string[]).includes(value);
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                     */
/* -------------------------------------------------------------------------- */

const ALL_FEATURES: VehicleFeatures = {
  mast: false,
  boom: false,
  attachmentTilt: false,
  sideShift: false,
  stabilisers: false,
  steerModes: [],
  attachments: false,
  crane: false,
};

const FORKLIFT_FEATURES: VehicleFeatures = {
  ...ALL_FEATURES,
  mast: true,
  attachmentTilt: false,
  sideShift: true,
  attachments: true,
};

const TELEHANDLER_FEATURES: VehicleFeatures = {
  ...ALL_FEATURES,
  boom: true,
  attachmentTilt: true,
  stabilisers: true,
  steerModes: ['front', 'four', 'crab'],
  attachments: true,
};

const COMMERCIAL_FEATURES: VehicleFeatures = { ...ALL_FEATURES };

const STATUS_SOURCE_NOTE =
  'Procedural Three.js geometry generated in-engine. No GLB, glTF or Blender source file exists.';

const CLASS_ENVELOPE_NOTE =
  'Class envelope for showroom display only — not a load chart, engineering rating or gameplay tuning.';

export const SHOWROOM_VEHICLES: ShowroomVehicle[] = [
  /* ------------------------------ Forklifts ------------------------------ */
  {
    id: 'compact-electric',
    name: 'Compact Electric Warehouse',
    short: 'Compact Electric',
    badge: 'F01',
    group: 'forklift',
    classLabel: '1.5 t · electric · 3.1 m mast',
    tagline: 'Quiet, bright and tight-turning for racking aisles and clean warehouse floors.',
    payloadKg: 1500,
    liftHeightM: 3.1,
    drive: 'Rear-wheel steer · battery electric',
    dimensions: { lengthM: 3.85, widthM: 1.13, heightM: 3.23 },
    factoryColour: '#28c7a5',
    factoryAccent: '#123c4a',
    factoryCab: '#28c7a5',
    factoryStripe: '#f4f7ff',
    plate: 'F01 ELC',
    build: { family: 'forklift', forkliftId: 'compact-electric' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(FORKLIFTS["compact-electric"]) · src/forklift/forklift-rigs.ts',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'counterbalance',
    name: 'Standard Counterbalance',
    short: 'Counterbalance 2.5T',
    badge: 'F02',
    group: 'forklift',
    classLabel: '2.5 t · LPG or electric · 3.4 m mast',
    tagline: 'The dependable yellow workhorse with rear-wheel steering and a tall clear-view mast.',
    payloadKg: 2500,
    liftHeightM: 3.4,
    drive: 'Rear-wheel steer · counterbalance',
    dimensions: { lengthM: 4.40, widthM: 1.29, heightM: 3.53 },
    factoryColour: '#ffb81c',
    factoryAccent: '#24335c',
    factoryCab: '#ffb81c',
    factoryStripe: '#f4f7ff',
    plate: 'F02 CB',
    build: { family: 'forklift', forkliftId: 'counterbalance' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(FORKLIFTS["counterbalance"]) · src/forklift/forklift-rigs.ts',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'diesel-35',
    name: '3.5T Diesel Counterbalance',
    short: '3.5T Diesel',
    badge: 'F03',
    group: 'forklift',
    classLabel: '3.5 t · diesel · 4.0 m mast',
    tagline: 'Showroom-only diesel workhorse with exhaust stack, side steps and roof work lights.',
    payloadKg: 3500,
    liftHeightM: 4.0,
    drive: 'Rear-wheel steer · diesel',
    dimensions: { lengthM: 4.72, widthM: 1.76, heightM: 4.13 },
    factoryColour: '#1f9d6b',
    factoryAccent: '#f4f7ff',
    factoryCab: '#1f9d6b',
    factoryStripe: '#f4f7ff',
    plate: 'F03 DSL',
    build: { family: 'forklift', forkliftId: 'diesel-35', trim: 'diesel' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(showroom spec) + diesel trim · src/showroom/showroom-models.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only class: built on the shared counterbalance rig with a showroom spec and diesel trim. Not in Forklift Frenzy gameplay or saves.',
    ],
  },
  {
    id: 'heavy-duty',
    name: 'Heavy-Duty Counterbalance',
    short: 'Heavy-Duty 3T',
    badge: 'F04',
    group: 'forklift',
    classLabel: '3.0 t class · 4.2 m mast',
    tagline: 'Big tyres, big counterweight, big smiles. Made for steel decks, ballast and full flatbeds.',
    payloadKg: 3000,
    liftHeightM: 4.2,
    drive: 'Rear-wheel steer · heavy counterbalance',
    dimensions: { lengthM: 5.05, widthM: 1.55, heightM: 4.33 },
    factoryColour: '#f26b3a',
    factoryAccent: '#31264d',
    factoryCab: '#f26b3a',
    factoryStripe: '#f4f7ff',
    plate: 'F04 HVY',
    build: { family: 'forklift', forkliftId: 'heavy-duty' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(FORKLIFTS["heavy-duty"]) · src/forklift/forklift-rigs.ts',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'heavy-5t',
    name: '5T Heavy Counterbalance',
    short: '5T Heavy',
    badge: 'F05',
    group: 'forklift',
    classLabel: '5.0 t class · 4.6 m mast',
    tagline: 'Showroom-only 5-tonne bruiser with a deeper counterweight, heavy mast and long tines.',
    payloadKg: 5000,
    liftHeightM: 4.6,
    drive: 'Rear-wheel steer · heavy counterbalance',
    dimensions: { lengthM: 5.70, widthM: 2.03, heightM: 4.73 },
    factoryColour: '#e3405a',
    factoryAccent: '#31264d',
    factoryCab: '#e3405a',
    factoryStripe: '#f4f7ff',
    plate: 'F05 5T',
    build: { family: 'forklift', forkliftId: 'heavy-5t', trim: 'five-tonne' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'night-crew',
    status: 'showroom',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(showroom spec) + five-tonne trim · src/showroom/showroom-models.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only class: built on the shared heavy forklift rig with a showroom spec and extra counterweight. Not in Forklift Frenzy gameplay or saves.',
    ],
  },
  {
    id: 'rough-terrain',
    name: 'Rough-Terrain Forklift',
    short: 'Rough-Terrain',
    badge: 'F06',
    group: 'forklift',
    classLabel: '2.6 t · 4WD · 3.8 m mast',
    tagline: 'Chunky go-anywhere tyres, higher ground clearance and a grin that says festival.',
    payloadKg: 2600,
    liftHeightM: 3.8,
    drive: 'Rear-wheel steer · rough-terrain 4WD',
    dimensions: { lengthM: 4.65, widthM: 1.29, heightM: 3.93 },
    factoryColour: '#f2bc22',
    factoryAccent: '#1e4a37',
    factoryCab: '#f2bc22',
    factoryStripe: '#f4f7ff',
    plate: 'F06 RT',
    build: { family: 'forklift', forkliftId: 'rough-terrain' },
    features: FORKLIFT_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildForklift(FORKLIFTS["rough-terrain"]) · src/forklift/forklift-rigs.ts',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },

  /* ----------------------------- Telehandlers ---------------------------- */
  {
    id: 'tele-compact',
    name: 'Compact Telehandler',
    short: 'Compact Tele',
    badge: 'T01',
    group: 'telehandler',
    classLabel: '2.6 t · 6.0 m lift · 4.1 m reach',
    tagline: 'A nimble three-section telescopic handler for tight yards and low builds.',
    payloadKg: 2600,
    liftHeightM: 6.0,
    drive: '4×4 · front, four-wheel or crab steer',
    dimensions: { lengthM: 5.76, widthM: 2.25, heightM: 2.83 },
    factoryColour: '#28c7a5',
    factoryAccent: '#ffd43b',
    factoryCab: '#28c7a5',
    factoryStripe: '#f4f7ff',
    plate: 'T01 CPT',
    build: { family: 'telehandler', teleId: 'tele-compact' },
    features: TELEHANDLER_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildTelehandler("tele-compact") · src/showroom/telehandler-rig.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only class. No telehandler is playable in Forklift Frenzy; the legacy FORKLIFTS "telehandler" row stays a future placeholder and is untouched.',
      'Boom, ram and stabiliser motion is cosmetic showroom animation, not a load-moment or stability calculation.',
    ],
  },
  {
    id: 'tele-9m',
    name: '9 m Telehandler',
    short: '9 m Tele',
    badge: 'T02',
    group: 'telehandler',
    classLabel: '3.5 t · 9.0 m lift · 6.8 m reach',
    tagline: 'The site all-rounder: long three-stage boom, big tyres and four outriggers.',
    payloadKg: 3500,
    liftHeightM: 9.0,
    drive: '4×4 · front, four-wheel or crab steer',
    dimensions: { lengthM: 8.25, widthM: 2.57, heightM: 3.01 },
    factoryColour: '#f26b3a',
    factoryAccent: '#24335c',
    factoryCab: '#f26b3a',
    factoryStripe: '#f4f7ff',
    plate: 'T02 9M',
    build: { family: 'telehandler', teleId: 'tele-9m' },
    features: TELEHANDLER_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildTelehandler("tele-9m") · src/showroom/telehandler-rig.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only class. No telehandler is playable in Forklift Frenzy; the legacy FORKLIFTS "telehandler" row stays a future placeholder and is untouched.',
      'Boom, ram and stabiliser motion is cosmetic showroom animation, not a load-moment or stability calculation.',
    ],
  },
  {
    id: 'tele-14m',
    name: '14 m Telehandler',
    short: '14 m Tele',
    badge: 'T03',
    group: 'telehandler',
    classLabel: '4.0 t · 14.0 m lift · 11.1 m reach',
    tagline: 'A three-stage giant for the highest truss and steeldeck lifts, with stabilisers down.',
    payloadKg: 4000,
    liftHeightM: 14.0,
    drive: '4×4 · front, four-wheel or crab steer',
    dimensions: { lengthM: 9.75, widthM: 2.85, heightM: 3.13 },
    factoryColour: '#2d6fe0',
    factoryAccent: '#ffd43b',
    factoryCab: '#2d6fe0',
    factoryStripe: '#f4f7ff',
    plate: 'T03 14M',
    build: { family: 'telehandler', teleId: 'tele-14m' },
    features: TELEHANDLER_FEATURES,
    attachments: ALL_ATTACHMENT_IDS,
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildTelehandler("tele-14m") · src/showroom/telehandler-rig.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only class. No telehandler is playable in Forklift Frenzy; the legacy FORKLIFTS "telehandler" row stays a future placeholder and is untouched.',
      'Boom, ram and stabiliser motion is cosmetic showroom animation, not a load-moment or stability calculation.',
    ],
  },

  /* ------------------------------ Commercial ----------------------------- */
  {
    id: 'dropside35',
    name: '3.5T Dropside',
    short: '3.5T Dropside',
    badge: 'C01',
    group: 'commercial',
    classLabel: '3.5 t GVW · 2 axles · 5.0 m bed',
    tagline: 'Small, sunny and perfect for a first shift.',
    payloadKg: 1400,
    liftHeightM: null,
    drive: '4×2 rigid · dropside body',
    dimensions: { lengthM: 7.79, widthM: 3.11, heightM: 2.98 },
    factoryColour: '#3473c8',
    factoryAccent: '#24335c',
    factoryCab: '#ffb81c',
    factoryStripe: '#f4f7ff',
    plate: 'FF35 DPL',
    build: { family: 'flatbed', flatbedKey: 'dropside35' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.dropside35) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'flatbed75',
    name: '7.5T Flatbed',
    short: '7.5T Flatbed',
    badge: 'C02',
    group: 'commercial',
    classLabel: '7.5 t GVW · 2 axles · 6.5 m bed',
    tagline: 'The sensible middleweight with a proper dropside bed.',
    payloadKg: 3600,
    liftHeightM: null,
    drive: '4×2 rigid · flatbed body',
    dimensions: { lengthM: 9.20, widthM: 3.68, heightM: 2.98 },
    factoryColour: '#2f68c9',
    factoryAccent: '#24335c',
    factoryCab: '#e94b3e',
    factoryStripe: '#ffd853',
    plate: 'FF75 FRT',
    build: { family: 'flatbed', flatbedKey: 'flatbed75' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.flatbed75) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'rigid18',
    name: '18T Rigid Flatbed',
    short: '18T Rigid',
    badge: 'C03',
    group: 'commercial',
    classLabel: '18 t GVW · 2 axles · 7.5 m bed',
    tagline: 'A proper truck, a proper load, a proper cup of tea.',
    payloadKg: 9000,
    liftHeightM: null,
    drive: '4×2 rigid · flatbed body',
    dimensions: { lengthM: 10.13, widthM: 3.68, heightM: 2.98 },
    factoryColour: '#2b5cb8',
    factoryAccent: '#24335c',
    factoryCab: '#2ac3a1',
    factoryStripe: '#fff7cf',
    plate: 'FF18 RGD',
    build: { family: 'flatbed', flatbedKey: 'rigid18' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.rigid18) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'rigid26',
    name: '26T Rigid Flatbed',
    short: '26T Rigid',
    badge: 'C04',
    group: 'commercial',
    classLabel: '26 t GVW · 3 axles · 8.5 m bed',
    tagline: 'Three axles and room for the whole stage rig.',
    payloadKg: 13000,
    liftHeightM: null,
    drive: '6×2 rigid · flatbed body',
    dimensions: { lengthM: 11.07, widthM: 4.18, heightM: 2.98 },
    factoryColour: '#1750a6',
    factoryAccent: '#24335c',
    factoryCab: '#f16a44',
    factoryStripe: '#ffffff',
    plate: 'FF26 STG',
    build: { family: 'flatbed', flatbedKey: 'rigid26' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.rigid26) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'artic44',
    name: '44T Articulated Flatbed',
    short: '44T Artic',
    badge: 'C05',
    group: 'commercial',
    classLabel: '44 t GCW · 3 axles · 10.0 m bed',
    tagline: 'The long-distance show-mover with a cab to match.',
    payloadKg: 22000,
    liftHeightM: null,
    drive: '6×2 articulated unit · flatbed semi-trailer',
    dimensions: { lengthM: 12.50, widthM: 4.30, heightM: 2.98 },
    factoryColour: '#1e4ca4',
    factoryAccent: '#24335c',
    factoryCab: '#ffcb38',
    factoryStripe: '#24335c',
    plate: 'FF44 ART',
    build: { family: 'flatbed', flatbedKey: 'artic44' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.artic44) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'stepframe',
    name: 'Step-Frame Trailer',
    short: 'Step-Frame',
    badge: 'C06',
    group: 'commercial',
    classLabel: 'Low-deck trailer · 3 axles · 10.0 m bed',
    tagline: 'Low at the front, high at the back: the West End specialist.',
    payloadKg: 24000,
    liftHeightM: null,
    drive: '6×2 articulated unit · step-frame semi-trailer',
    dimensions: { lengthM: 12.50, widthM: 4.18, heightM: 2.98 },
    factoryColour: '#3d4fa5',
    factoryAccent: '#24335c',
    factoryCab: '#e3405a',
    factoryStripe: '#ffe16b',
    plate: 'FFSF LOW',
    build: { family: 'flatbed', flatbedKey: 'stepframe' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'gameplay',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.stepframe) · src/forklift/forklift-rigs.ts + showroom plates/overlays',
    caveats: [STATUS_SOURCE_NOTE, CLASS_ENVELOPE_NOTE],
  },
  {
    id: 'box75',
    name: '7.5T Box Van',
    short: '7.5T Box Van',
    badge: 'C07',
    group: 'commercial',
    classLabel: '7.5 t GVW · 2 axles · 2.4 m box body',
    tagline: 'Showroom variant: a tall box body on the 7.5T rigid chassis with a roller door.',
    payloadKg: 3000,
    liftHeightM: null,
    drive: '4×2 rigid · box body',
    dimensions: { lengthM: 9.20, widthM: 3.68, heightM: 3.63 },
    factoryColour: '#2d6fe0',
    factoryAccent: '#24335c',
    factoryCab: '#e94b3e',
    factoryStripe: '#ffd853',
    plate: 'VS75 BOX',
    build: { family: 'flatbed', flatbedKey: 'flatbed75', trim: 'box' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom-variant',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.flatbed75) + showroom box body · src/showroom/showroom-models.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only body variant on the 7.5T flatbed chassis. It has no interior, no cargo collision and is not a Forklift Frenzy truck.',
    ],
  },
  {
    id: 'curtain18',
    name: '18T Curtainsider',
    short: '18T Curtainsider',
    badge: 'C08',
    group: 'commercial',
    classLabel: '18 t GVW · 2 axles · 2.5 m curtainsider body',
    tagline: 'Showroom variant: tensioned curtains, roof bows and a rear door on the 18T rigid.',
    payloadKg: 8000,
    liftHeightM: null,
    drive: '4×2 rigid · curtainsider body',
    dimensions: { lengthM: 10.26, widthM: 3.68, heightM: 3.56 },
    factoryColour: '#2b5cb8',
    factoryAccent: '#24335c',
    factoryCab: '#2ac3a1',
    factoryStripe: '#fff7cf',
    plate: 'VS18 CUR',
    build: { family: 'flatbed', flatbedKey: 'rigid18', trim: 'curtain' },
    features: COMMERCIAL_FEATURES,
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom-variant',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.rigid18) + showroom curtainsider body · src/showroom/showroom-models.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only body variant on the 18T flatbed chassis. Curtains are solid procedural panels; there is no interior or gameplay use.',
    ],
  },
  {
    id: 'crane18',
    name: '18T Flatbed + Loader Crane',
    short: '18T + Loader Crane',
    badge: 'C09',
    group: 'commercial',
    classLabel: '18 t GVW · 2 axles · folded knuckle loader crane',
    tagline: 'Showroom variant: the 18T flatbed with a rear-mounted knuckle crane — unfold it in the lab.',
    payloadKg: 7000,
    liftHeightM: null,
    drive: '4×2 rigid · flatbed with loader crane',
    dimensions: { lengthM: 10.13, widthM: 3.68, heightM: 4.76 },
    factoryColour: '#2b5cb8',
    factoryAccent: '#24335c',
    factoryCab: '#2ac3a1',
    factoryStripe: '#fff7cf',
    plate: 'VS18 CRN',
    build: { family: 'flatbed', flatbedKey: 'rigid18', trim: 'crane' },
    features: { ...COMMERCIAL_FEATURES, crane: true },
    attachments: [],
    defaultAttachment: 'pallet-forks',
    defaultLivery: 'factory',
    status: 'showroom-variant',
    assetKind: 'procedural',
    version: SHOWROOM_VERSION,
    source: 'buildFlatbed(FLATBEDS.rigid18) + showroom loader crane · src/showroom/showroom-models.ts',
    caveats: [
      STATUS_SOURCE_NOTE,
      CLASS_ENVELOPE_NOTE,
      'Showroom-only crane variant on the 18T flatbed chassis. Crane deployment is cosmetic animation; no lift chart, stabiliser legs or load physics are simulated.',
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Lookups and derived helpers                                                 */
/* -------------------------------------------------------------------------- */

const VEHICLE_INDEX = new Map<string, ShowroomVehicle>(SHOWROOM_VEHICLES.map((v) => [v.id, v]));

export function vehicleById(id: string): ShowroomVehicle | undefined {
  return VEHICLE_INDEX.get(id);
}

export function vehicleOrThrow(id: string): ShowroomVehicle {
  const found = VEHICLE_INDEX.get(id);
  if (!found) throw new Error(`Unknown showroom vehicle: ${id}`);
  return found;
}

export function vehiclesByGroup(group: VehicleGroup): ShowroomVehicle[] {
  return SHOWROOM_VEHICLES.filter((v) => v.group === group);
}

export function groupLabel(group: VehicleGroup): string {
  return SHOWROOM_GROUPS.find((g) => g.id === group)?.label ?? group;
}

export function allVehicleIds(): string[] {
  return SHOWROOM_VEHICLES.map((v) => v.id);
}

export function defaultVehicleId(): string {
  return 'counterbalance';
}

/** Human label for the catalog status and where the rig comes from. */
export function statusLabel(status: VehicleStatus): string {
  switch (status) {
    case 'gameplay':
      return 'Shared gameplay rig';
    case 'showroom-variant':
      return 'Showroom body variant';
    default:
      return 'Showroom-only class';
  }
}

export function statusShortLabel(status: VehicleStatus): string {
  switch (status) {
    case 'gameplay':
      return 'Gameplay rig';
    case 'showroom-variant':
      return 'Variant';
    default:
      return 'Showroom only';
  }
}

/** True when the source rig is used by Forklift Frenzy gameplay data. */
export function isGameplayRig(vehicle: ShowroomVehicle): boolean {
  return vehicle.status === 'gameplay';
}

/** A truthful one-line provenance statement for the inspector. */
export function provenanceLine(vehicle: ShowroomVehicle): string {
  return `Procedural · ${vehicle.version} · ${statusLabel(vehicle.status)} · no GLB/Blender source`;
}

/** Colour options for one vehicle: factory finish first, then the shared palette. */
export function colorOptionsFor(vehicle: ShowroomVehicle): ColorOption[] {
  return [{ id: 'factory', name: 'Factory finish', hex: vehicle.factoryColour }, ...VEHICLE_COLOURS];
}

/** Resolve a colour option id to a hex value; unknown ids fall back to factory. */
export function resolveColorHex(vehicle: ShowroomVehicle, colorId: string): string {
  if (colorId === 'factory') return vehicle.factoryColour;
  return VEHICLE_COLOURS.find((c) => c.id === colorId)?.hex ?? vehicle.factoryColour;
}

/** Resolve a livery id to the role colours applied by the showroom rig. */
export interface ResolvedLivery {
  accent: string;
  cab: string;
  stripe: string;
}

export function resolveLivery(vehicle: ShowroomVehicle, liveryId: string): ResolvedLivery {
  const livery = LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
  return {
    accent: livery.accent ?? vehicle.factoryAccent,
    cab: livery.cab ?? vehicle.factoryCab,
    stripe: livery.stripe ?? vehicle.factoryStripe,
  };
}

/** Attachments that exist for a vehicle, in canonical order. */
export function attachmentsFor(vehicle: ShowroomVehicle): AttachmentDef[] {
  return vehicle.attachments.map((id) => attachmentById(id));
}

export function supportsAttachment(vehicle: ShowroomVehicle, id: string): id is AttachmentId {
  return (vehicle.attachments as string[]).includes(id);
}

/** The attachment actually mounted: keeps a valid choice per vehicle. */
export function effectiveAttachment(vehicle: ShowroomVehicle, requested: AttachmentId): AttachmentId {
  return supportsAttachment(vehicle, requested) ? requested : vehicle.defaultAttachment;
}

/**
 * Steering factors per wheel axle for a steering program. Returned as
 * [frontFactor, rearFactor] applied to the requested steer angle.
 */
export function steerFactors(mode: SteerMode): [number, number] {
  if (mode === 'four') return [1, -1];
  if (mode === 'crab') return [1, 1];
  return [1, 0];
}

/**
 * Max wheel steer angle (radians) for a vehicle family at full steer input.
 * Counterbalance forklifts apply it to the rear axle, telehandlers split it between
 * axles according to the selected steering program, and commercials steer the front.
 */
export function maxSteerRadians(vehicle: ShowroomVehicle): number {
  if (vehicle.group === 'telehandler') return 0.56;
  if (vehicle.group === 'commercial') return 0.46;
  return 0.52;
}

/** Historical gameplay alias: the counterbalance rear-axle steer angle at full input. */
export const FORKLIFT_REAR_STEER_FACTOR = 0.52;

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-GB').format(Math.round(value));
}

export function formatMetres(value: number, digits = 2): string {
  return `${value.toFixed(digits)} m`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatDimensions(d: VehicleDimensions): string {
  return `${d.lengthM.toFixed(2)} × ${d.widthM.toFixed(2)} × ${d.heightM.toFixed(2)} m`;
}

/** Compact meta line for a library card (fits on one line at 390px). */
export function cardMeta(vehicle: ShowroomVehicle): string {
  if (vehicle.group === 'commercial') {
    const parts = vehicle.classLabel.split('·').map((part) => part.trim());
    const axles = parts.find((part) => part.includes('axle'));
    const tonnes = vehicle.payloadKg >= 1000 ? `${(vehicle.payloadKg / 1000).toFixed(vehicle.payloadKg % 1000 === 0 ? 0 : 1)} t` : `${vehicle.payloadKg} kg`;
    return `${tonnes} payload${axles ? ` · ${axles}` : ''}`;
  }
  const tonnes = vehicle.payloadKg >= 1000 ? `${(vehicle.payloadKg / 1000).toFixed(1).replace(/\.0$/, '')} t` : `${vehicle.payloadKg} kg`;
  const lift = vehicle.liftHeightM !== null ? `${vehicle.liftHeightM.toFixed(1)} m` : '—';
  return `${tonnes} class · ${lift} ${vehicle.group === 'telehandler' ? 'lift' : 'mast'}`;
}

/** Short "L × W × H" cell for comparison tables. */
export function formatEnvelope(d: VehicleDimensions): string {
  return `${d.lengthM.toFixed(2)} × ${d.widthM.toFixed(2)} × ${d.heightM.toFixed(2)} m`;
}

/** Transform a raw slider value to a display label for the animation lab. */
export function steerLabel(vehicle: ShowroomVehicle, steer: number): string {
  const deg = (steer * maxSteerRadians(vehicle) * 180) / Math.PI;
  if (vehicle.group === 'forklift') {
    return `${deg.toFixed(0)}° rear`;
  }
  if (vehicle.group === 'commercial') {
    return `${deg.toFixed(0)}° front`;
  }
  return `${steer >= 0 ? '+' : ''}${deg.toFixed(0)}°`;
}
