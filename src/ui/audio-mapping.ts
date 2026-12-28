/**
 * LOAD OUT — audio policy helpers.
 *
 * Pure, DOM-free mappings between game state and the supplied audio packs:
 *   - which music cue belongs to a screen / game mode
 *   - which venue bed belongs to a location / forklift environment / truss theme
 *   - which yard sample belongs to a piece of equipment, vehicle or event
 *   - which Gaffer cue IDs are eligible at a given game event
 *
 * Nothing here touches AudioEngine directly; the app, Truss Master and Forklift
 * Frenzy call these helpers and pass the results to the engine. Keeping the
 * policy pure means it can be unit-tested without a browser.
 */
import type { GameMode } from '../game/types';
import type { SfxName } from '../game/audio';
import type { KitFamily } from '../game/job-sound';
import type { TrussModeId } from '../truss/modes';

/* -------------------------------------------------------------------------- */
/* Music                                                                      */
/* -------------------------------------------------------------------------- */

export type MusicCueId = 'menu' | 'loading' | 'timed';

/**
 * menu    — Home, career/settings/crew screens, showroom, truss hub, forklift garage
 * loading — standard loading challenges and untimed truss builds
 * timed   — countdown challenges (Get Out) and timed truss modes
 */
export function musicCueForMode(mode: GameMode): MusicCueId {
  return mode === 'getout' ? 'timed' : 'loading';
}

export type TrussScreen = 'hub' | 'play' | 'studio' | 'result';

export function musicCueForTrussMode(mode: TrussModeId | string, timed: boolean, screen: TrussScreen = 'play'): MusicCueId {
  if (screen === 'hub' || screen === 'studio') return 'menu';
  if (mode === 'clock' || mode === 'getout' || timed) return 'timed';
  return 'loading';
}

export type ForkliftScreen = 'hub' | 'play' | 'result';

/** The garage/hub is a menu space; driving a flatbed shift uses the standard loading bed. */
export function musicCueForForklift(screen: ForkliftScreen): MusicCueId {
  return screen === 'hub' ? 'menu' : 'loading';
}

/* -------------------------------------------------------------------------- */
/* Venue ambience                                                             */
/* -------------------------------------------------------------------------- */

export interface AmbiencePlan {
  /** Primary venue loop id, or null when there is no bed. */
  primary: string | null;
  /** Play the quiet `venue.rain_on_roof` second layer. */
  rain: boolean;
}

const LOCATION_AMBIENCE: Record<string, { primary: string; rain?: boolean }> = {
  warehouse: { primary: 'venue.warehouse' },
  london_street: { primary: 'venue.london_street' },
  exhibition: { primary: 'venue.loading_bay' },
  arena: { primary: 'venue.arena' },
  stadium: { primary: 'venue.arena' },
  festival: { primary: 'venue.festival' },
  backstage: { primary: 'venue.backstage' },
  night_shift: { primary: 'venue.night_yard' },
  muddy_field: { primary: 'venue.festival', rain: true },
  christmas: { primary: 'venue.backstage', rain: true },
};

/** Location mapping for career/Tetris loads. `weather` adds rain for rainy skies. */
export function ambienceForLocation(locationId: string, weather?: string): AmbiencePlan {
  const row = LOCATION_AMBIENCE[locationId] ?? { primary: 'venue.warehouse' };
  return { primary: row.primary, rain: Boolean(row.rain || weather === 'rain') };
}

export function ambienceForForkliftEnvironment(environment: string): AmbiencePlan {
  switch (environment) {
    case 'sunny_warehouse':
      return { primary: 'venue.warehouse', rain: false };
    case 'equipment_yard':
      return { primary: 'venue.night_yard', rain: false };
    case 'festival_field':
      return { primary: 'venue.festival', rain: false };
    case 'stadium':
      return { primary: 'venue.arena', rain: false };
    case 'exhibition':
      return { primary: 'venue.loading_bay', rain: false };
    case 'london_backstage':
      return { primary: 'venue.backstage', rain: false };
    case 'night_floodlights':
      return { primary: 'venue.night_yard', rain: false };
    default:
      return { primary: 'venue.warehouse', rain: false };
  }
}

export function ambienceForTrussTheme(theme: string): AmbiencePlan {
  switch (theme) {
    case 'festival':
    case 'outdoor':
      return { primary: 'venue.festival', rain: false };
    case 'expo':
      return { primary: 'venue.loading_bay', rain: false };
    case 'night':
      return { primary: 'venue.night_yard', rain: false };
    case 'arena':
      return { primary: 'venue.arena', rain: false };
    case 'warehouse':
    default:
      return { primary: 'venue.warehouse', rain: false };
  }
}

/* -------------------------------------------------------------------------- */
/* Equipment impacts                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Quiet place bed under the crew jobs whose place never changes. Jobs that open
 * to a crowd, change location or already own a bed (Site Crew, Forklift Frenzy,
 * Truss Master, the pit shift, NYE) set theirs themselves and are left out.
 */
const BED_FOR_JOB: Readonly<Record<string, string>> = {
  'open-empties': 'venue.backstage',
  'open-dispatch-picker': 'venue.loading_bay',
  'resume-delivery': 'venue.loading_bay',
  'resume-delivery-workshop': 'venue.loading_bay',
  'open-plant-yard': 'venue.loading_bay',
  'career-plant-course': 'venue.loading_bay',
  'open-stadium-exterior': 'venue.london_street',
  'open-site-access': 'venue.loading_bay',
  'open-chippy-crew': 'venue.warehouse',
  'open-flooring-crew': 'venue.loading_bay',
  'open-barrier-shift': 'venue.loading_bay',
  'open-seating-crew': 'venue.arena',
  'open-advanced-site': 'venue.warehouse',
  'open-rig-prep': 'venue.warehouse',
  'open-advanced-rigging': 'venue.warehouse',
  'open-cable-crew': 'venue.backstage',
  'open-patch-crew': 'venue.backstage',
  'open-soundcheck': 'venue.arena',
  'open-show-control': 'venue.backstage',
  'open-advanced-production': 'venue.backstage',
  'open-followspot': 'venue.arena',
  'open-led-technician': 'venue.arena',
  'open-led-ground-stack': 'venue.arena',
  'open-led-flown': 'venue.arena',
  'open-stadium-changeover': 'venue.arena',
};
export const JOB_BED = { fade: 0.6, volume: 0.8 } as const;

export function bedForJob(action: string): string | null {
  return BED_FOR_JOB[action] ?? null;
}

/** What a festival or venue component is made of, where Blueprint Studio's table does not say. */
const MATERIALS: readonly (readonly [KitFamily, RegExp])[] = [
  ['pallet', /pallet|ballast|weighted|-wc$|-van$|food-stall|dirt/],
  ['rubber_ramp', /trackway|flooring-|matting|carpet|cable-cover/],
  ['cable_trunk', /festoon-string/],
  ['barrier', /steelshield|^pit-|turnstile|line-up/],
  ['flight_case', /flight|(?:^|-)(?:case|rack|desk|console|laptop|tin)(?:-|$)/],
  ['speaker', /combo|wedge|-amp|cabinet-/],
  ['truss', /(?:^|-)(?:truss|scaffold|ledger|standard|diagonal|brace|node|tower|rafter|pole|mast|profile)/],
];

/** Kit family a component lands as: its material, else the table Blueprint Studio uses. */
export function kitFamilyOf(componentId: string): KitFamily | 'drape' {
  for (const [family, match] of MATERIALS) if (match.test(componentId)) return family;
  const id = blueprintPlacementSound(componentId, undefined, 1);
  return id === 'kit.drape_drop' ? 'drape' : (id.slice(4, -2) as KitFamily);
}

export type ImpactBase =
  | 'kit.flight_case'
  | 'kit.steeldeck'
  | 'kit.truss'
  | 'kit.barrier'
  | 'kit.pallet'
  | 'kit.rubber_ramp'
  | 'kit.speaker'
  | 'kit.cable_trunk';

const IMPACT_BY_TYPE: Record<string, ImpactBase> = {
  // Flight cases (rigid road cases).
  flight_small: 'kit.flight_case',
  flight_medium: 'kit.flight_case',
  flight_large: 'kit.flight_case',
  flight_wheeled: 'kit.flight_case',
  lighting_case: 'kit.flight_case',
  moving_head_case: 'kit.flight_case',
  cdj_case: 'kit.flight_case',
  laptop_case: 'kit.flight_case',
  tv_case: 'kit.flight_case',
  // Staging decks and legs.
  steeldeck_4x2: 'kit.steeldeck',
  steeldeck_4x4: 'kit.steeldeck',
  steeldeck_8x2: 'kit.steeldeck',
  steeldeck_8x4: 'kit.steeldeck',
  alideck_4x2: 'kit.steeldeck',
  alideck_4x4: 'kit.steeldeck',
  alideck_8x2: 'kit.steeldeck',
  alideck_8x4: 'kit.steeldeck',
  deck_legs_short: 'kit.steeldeck',
  deck_legs_long: 'kit.steeldeck',
  // Truss / metal rigging.
  truss_1m: 'kit.truss',
  truss_short: 'kit.truss',
  truss_3m: 'kit.truss',
  truss_long: 'kit.truss',
  truss_corner: 'kit.truss',
  scaffold_tubes: 'kit.truss',
  pipe_drape: 'kit.truss',
  ladder_step: 'kit.truss',
  ladder_extension: 'kit.truss',
  scenic_flat_tall: 'kit.truss',
  scenic_flat_half: 'kit.truss',
  // Barriers and fences.
  pedestrian_barrier: 'kit.barrier',
  heras_fence: 'kit.barrier',
  fence_foot: 'kit.barrier',
  // Audio cabinets and bags.
  pa_speaker: 'kit.speaker',
  subwoofer: 'kit.speaker',
  line_array_dolly: 'kit.speaker',
  speaker_stand_bag: 'kit.speaker',
  // Pallets and heavy site kit.
  pallet: 'kit.pallet',
  equipment_crate: 'kit.pallet',
  stillage: 'kit.pallet',
  furniture_stack: 'kit.pallet',
  weight_skate: 'kit.pallet',
  // Cables.
  cable_ramp: 'kit.rubber_ramp',
  cable_trunk: 'kit.cable_trunk',
};

/** Alternating impact sample id (`_1` / `_2`) for the placed equipment, or null if unknown. */
export function impactSoundForEquipment(typeId: string, variant: 1 | 2): string | null {
  const base = IMPACT_BY_TYPE[typeId];
  if (!base) return null;
  return `${base}_${variant}`;
}

export function impactBaseForEquipment(typeId: string): ImpactBase | null {
  return IMPACT_BY_TYPE[typeId] ?? null;
}

/** One material-specific impact for registered Blueprint placements.
 * Pipe/drape hardware sounds like truss; the cloth itself gets its own foley.
 * The category fallback preserves the deck impact for other Blueprint pieces. */
export function blueprintPlacementSound(componentId: string, category: string | undefined, variant: 1 | 2): string {
  if (componentId === 'pipe-drape-black' || /(?:roof-skin|window-wall|solid-wall|camping|pagoda|big-top|canopy|scrim|drape-cloth)/.test(componentId)) return 'kit.drape_drop';
  if (componentId.startsWith('pipe-drape-') || category === 'truss' || category === 'junction' || category === 'coupler') return `kit.truss_${variant}`;
  if (/mojo|barrier|heras|fence/.test(componentId)) return `kit.barrier_${variant}`;
  if (/speaker|subwoofer|line-array|led-(?:cabinet|outdoor)|screen-panel/.test(componentId)) return `kit.speaker_${variant}`;
  if (/cable-ramp|rubber-ramp/.test(componentId)) return `kit.rubber_ramp_${variant}`;
  if (/cable|distro|power-feed|power-route/.test(componentId)) return `kit.cable_trunk_${variant}`;
  if (/stillage|pallet|cabin|toilet|shower|generator|food-van/.test(componentId)) return `kit.pallet_${variant}`;
  if (/marquee-(?:base|upright|rafter|apex|eave)/.test(componentId)) return `kit.truss_${variant}`;
  return `kit.steeldeck_${variant}`;
}

/** Next variant in the `_1` / `_2` alternation. */
export function nextImpactVariant(previous: 1 | 2 | 0): 1 | 2 {
  return previous === 1 ? 2 : 1;
}

/**
 * Volume multiplier from an impact "strength" (0..1). Heavier kit and harder
 * contacts are louder; fragile cases are softened slightly.
 */
export function impactVolume(strength: number, weightKg?: number, fragile = false): number {
  const s = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0.5));
  const weightBoost = weightKg === undefined ? 0 : Math.max(0, Math.min(0.25, weightKg / 160));
  const base = 0.55 + s * 0.35 + weightBoost;
  return Math.max(0.25, Math.min(1.15, base * (fragile ? 0.9 : 1)));
}

/** Wheeled cases/cable kit roll on castors while selected/dragged. */
export function isWheeledKit(typeId: string): boolean {
  return typeId === 'flight_wheeled' || typeId === 'cable_trunk' || typeId === 'weight_skate' || typeId === 'line_array_dolly';
}

/** Long kit that has to lie lengthways to fit. */
export function isLongKit(typeId: string): boolean {
  return (
    typeId === 'truss_long' ||
    typeId === 'truss_3m' ||
    typeId === 'pipe_drape' ||
    typeId === 'scaffold_tubes' ||
    typeId === 'steeldeck_8x2' ||
    typeId === 'steeldeck_8x4' ||
    typeId === 'alideck_8x2' ||
    typeId === 'alideck_8x4'
  );
}

export interface GridLike {
  W: number;
  H: number;
  D: number;
  getCell(x: number, y: number, z: number): string | null;
}

/** Longest straight run of occupied cells along X or Z on any layer (for `truck.row`). */
export function longestFilledRow(state: GridLike): number {
  let best = 0;
  for (let y = 0; y < state.H; y += 1) {
    for (let z = 0; z < state.D; z += 1) {
      let run = 0;
      for (let x = 0; x < state.W; x += 1) {
        if (state.getCell(x, y, z)) {
          run += 1;
          if (run > best) best = run;
        } else run = 0;
      }
    }
    for (let x = 0; x < state.W; x += 1) {
      let run = 0;
      for (let z = 0; z < state.D; z += 1) {
        if (state.getCell(x, y, z)) {
          run += 1;
          if (run > best) best = run;
        } else run = 0;
      }
    }
  }
  return best;
}

/* -------------------------------------------------------------------------- */
/* Vehicles                                                                   */
/* -------------------------------------------------------------------------- */

/** Idle engine loop for a career vehicle (artic tractors get the big engine). */
export function truckIdleForVehicle(vehicleId: string): string {
  return vehicleId === 'artic44' ? 'machine.artic_idle' : 'machine.diesel_idle';
}

/** A short rev/pull loop for the career vehicle when it is moving (unused while parked). */
export function truckPullForVehicle(vehicleId: string): string {
  return vehicleId === 'artic44' ? 'machine.artic_pull' : 'machine.diesel_pull';
}

/** Horn sample for a vehicle. Vans get the short beep; rigids and artics get the truck horn. */
export function hornForVehicle(vehicleId: string): string {
  return vehicleId === 'transit' || vehicleId === 'luton' ? 'machine.van_horn' : 'machine.artic_horn';
}

export type DoorSound = 'barn' | 'sliding' | 'roller' | 'curtain';

/** Door mechanism the vehicle closes with on Strap & Send. */
export function doorSoundForVehicle(vehicleId: string): DoorSound {
  switch (vehicleId) {
    case 'transit':
      return 'barn';
    case 'luton':
      return 'sliding';
    case 'artic44':
      return 'curtain';
    case 'rigid7_5':
    case 'rigid18':
    default:
      return 'roller';
  }
}

/** Straps finish first, then closure/latch, then horn and reward.
 * Times account for the recorded sample durations and closure loop fade. */
export function dispatchAudioTiming(vehicleId: string): { doorMs: number; hornMs: number; completeMs: number; separateLatch: boolean } {
  switch (doorSoundForVehicle(vehicleId)) {
    case 'barn': return { doorMs: 550, hornMs: 2120, completeMs: 2510, separateLatch: false };
    case 'sliding': return { doorMs: 550, hornMs: 1950, completeMs: 2340, separateLatch: false };
    default: return { doorMs: 550, hornMs: 2160, completeMs: 3080, separateLatch: true };
  }
}

/** One-shot sample for the vehicle's door where one exists (roller shutters are done as a loop). */
export function doorOneShotForVehicle(vehicleId: string): string | null {
  switch (doorSoundForVehicle(vehicleId)) {
    case 'barn':
      return 'kit.barn_doors';
    case 'sliding':
      return 'kit.sliding_door';
    case 'curtain':
      return 'kit.curtain_slide';
    default:
      return null;
  }
}

/** Forklift horn: small electric/counterbalance gets the van horn, heavy and rough get the truck horn. */
export function hornForForkliftKind(kind: string): string {
  return kind === 'heavy' || kind === 'rough' || kind === 'telehandler' ? 'machine.artic_horn' : 'machine.van_horn';
}

export type ForkliftEngine = 'electric' | 'diesel';

export function engineKindForForklift(kind: string): ForkliftEngine {
  return kind === 'electric' ? 'electric' : 'diesel';
}

/* -------------------------------------------------------------------------- */
/* Synth fallback mapping for dedicated Yard calls                            */
/* -------------------------------------------------------------------------- */

/**
 * When a dedicated Yard sample is missing or corrupt, the wiring passes the
 * matching procedural synth one-shot as `fallback`. Mapped loops fall back to
 * one synth burst (forklift engine/mast loops use a WebAudio synth instead).
 * Legacy `play(SfxName)` has its own mapping in the core engine.
 */
export const YARD_FALLBACK_SFX: Readonly<Partial<Record<string, SfxName>>> = {
  'machine.tail_lift': 'tailLift',
  'machine.lift_stop': 'drop',
  'machine.mast_down': 'drop',
  'machine.mast_up': 'tip',
  'machine.hydraulic_release': 'tip',
  'machine.reverse_beep': 'tick',
  'machine.tyre_squeak': 'invalid',
  'machine.forks_in': 'pickup',
  'machine.forks_out': 'place',
  'machine.engine_stop': 'drop',
  'machine.air_brake': 'tip',
  'machine.ignition': 'select',
  'kit.butterfly_latch': 'click',
  'kit.velcro': 'tip',
  'kit.spigot': 'tip',
  'kit.truss_pin': 'click',
  'kit.roller_shutter': 'doors',
  'kit.barn_doors': 'doors',
  'kit.sliding_door': 'doors',
  'kit.drape_drop': 'doors',
  'kit.curtain_slide': 'doors',
  'kit.castors_smooth': 'wheels',
};

export function yardFallback(id: string): SfxName | null {
  return YARD_FALLBACK_SFX[id] ?? null;
}

/* -------------------------------------------------------------------------- */
/* Truss helpers                                                              */
/* -------------------------------------------------------------------------- */

export interface TrussPieceLike {
  componentId: string;
  anchor: [number, number, number];
  orientation: number;
}

function isStraightTrussId(id: string): boolean {
  return /^(box|tri|ladder)-\d/.test(id);
}

function trussLengthOf(id: string): number | null {
  const match = /^(?:box|tri|ladder)-(\d+(?:\.\d+)?)$/.exec(id);
  if (!match) return null;
  return Number(match[1]);
}

/** Shape traits of a truss blueprint, used to gate `truss.arch` / `truss.square` / `truss.cross`. */
export function analyseTrussTarget(target: readonly TrussPieceLike[]): { hasArch: boolean; hasSquare: boolean; hasCross: boolean; hasCorners: boolean } {
  let curves = 0;
  let corners = 0;
  let crosses = 0;
  for (const piece of target) {
    const id = piece.componentId;
    if (id.includes('curve')) curves += 1;
    if (id.includes('corner-2way') || id.includes('corner-3way')) corners += 1;
    if (id.includes('cross')) crosses += 1;
  }
  return { hasArch: curves >= 2, hasSquare: corners >= 4, hasCross: crosses > 0, hasCorners: corners > 0 };
}

export type TrussPlacementKind = 'match' | 'turn' | 'mirror' | 'wrong' | 'short' | 'long';

function manhattan(a: readonly number[], b: readonly number[]): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

/**
 * Classify a fresh truss placement against the blueprint so the right Gaffer
 * cue can fire. Pure heuristic over placed pieces and the target list:
 *   match  — exact component, anchor and orientation
 *   turn   — same component at the same anchor, rotated
 *   mirror — same component at the mirrored anchor across the blueprint centre
 *   short  — a straight truss that is too long; the plan wants the short one
 *   long   — a straight truss that is too short; the plan wants the long one
 *   wrong  — anything else not on the blueprint
 */
export function classifyTrussPlacement(placed: TrussPieceLike, target: readonly TrussPieceLike[]): TrussPlacementKind {
  const exact = target.find(
    (t) => t.componentId === placed.componentId && t.anchor[0] === placed.anchor[0] && t.anchor[1] === placed.anchor[1] && t.anchor[2] === placed.anchor[2],
  );
  if (exact) return exact.orientation === placed.orientation ? 'match' : 'turn';

  // Straight truss of the wrong length close to where the plan wants a straight.
  const length = trussLengthOf(placed.componentId);
  if (length !== null && isStraightTrussId(placed.componentId)) {
    const family = placed.componentId.split('-')[0];
    let near: { t: TrussPieceLike; len: number; dist: number } | null = null;
    for (const t of target) {
      if (!t.componentId.startsWith(`${family}-`)) continue;
      const tLen = trussLengthOf(t.componentId);
      if (tLen === null) continue;
      const dist = manhattan(t.anchor, placed.anchor);
      if (dist > 4) continue;
      if (!near || dist < near.dist) near = { t, len: tLen, dist };
    }
    if (near && near.len !== length) return length > near.len ? 'short' : 'long';
  }

  // Mirrored build: the blueprint has the same part at the mirror position about its centre.
  if (target.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    for (const t of target) {
      minX = Math.min(minX, t.anchor[0]);
      maxX = Math.max(maxX, t.anchor[0]);
    }
    const mirrorX = minX + maxX - placed.anchor[0];
    const mirrored = target.find(
      (t) => t.componentId === placed.componentId && t.anchor[0] === mirrorX && t.anchor[1] === placed.anchor[1] && t.anchor[2] === placed.anchor[2],
    );
    if (mirrored) return 'mirror';
  }
  return 'wrong';
}

/* -------------------------------------------------------------------------- */
/* Cue eligibility bookkeeping                                                */
/* -------------------------------------------------------------------------- */

/**
 * Cues that describe a one-off moment in a run and must not be repeated even
 * if the same game event fires again. Everything else (banter, mistakes,
 * forklift delivery, hint nudges) relies on the director's cooldowns.
 */
export const ONCE_PER_RUN_CUES: ReadonlySet<string> = new Set([
  'tutorial.open',
  'tutorial.select',
  'tutorial.drag',
  'tutorial.rotate',
  'tutorial.undo',
  'tutorial.zoom',
  'tutorial.balance',
  'tutorial.plan',
  'tutorial.hint',
  'tutorial.snap',
  'tutorial.firstFit',
  'tutorial.finish',
  'shift.start',
  'shift.lastCase',
  'shift.straps',
  'level.threeStars',
  'level.retry',
  'truck.start',
  'truck.luton',
  'truck.artic',
  'truck.long',
  'truck.row',
  'truck.door',
  'truck.space',
  'truck.dispatch',
  'mistake.timeout',
  'reward.first',
  'reward.clean',
  'reward.speed',
  'reward.streak',
  'reward.unlock',
  'reward.perfect',
  'reward.best',
  'reward.finish',
  'reward.promotion',
  'forklift.start',
  'truss.start',
  'truss.complete',
  'truss.short',
  'truss.long',
  'truss.turn',
  'truss.mirror',
  'truss.match',
  'truss.square',
  'truss.arch',
  'truss.cross',
  'truss.missing',
  'truss.join',
  'truss.half',
  'truss.done',
  'tutorial.open',
]);

/** Filter eligible cues, dropping one-off cues already delivered in this run. */
export function freshCues(eligible: readonly string[], said: ReadonlySet<string>): string[] {
  return [...new Set(eligible)].filter((event) => !(ONCE_PER_RUN_CUES.has(event) && said.has(event)));
}

/** Which optional banter event belongs to a pause count (1-based)? */
export function pauseCueForCount(pauseCount: number, teaCount: number): string[] {
  const eligible: string[] = ['pause.open'];
  if (pauseCount >= 1) eligible.push('banter.tea');
  if (teaCount >= 3) eligible.push('secret.tea');
  return eligible;
}

/** Secret gating helpers (the director still applies the 5-minute per-line cooldown). */
export function secretCueForContext(ctx: {
  screen: 'home' | 'career' | 'crew' | 'settings' | 'game';
  hour: number;
  date?: Date;
  pauseCount?: number;
  teaCount?: number;
  weekend?: boolean;
  hasGafferModel?: boolean;
}): string[] {
  const eligible: string[] = [];
  if (ctx.screen === 'crew' && ctx.hasGafferModel !== false) eligible.push('secret.gaffer');
  if (ctx.hour >= 0 && ctx.hour < 5) eligible.push('secret.midnight');
  if (ctx.screen === 'game' && (ctx.pauseCount ?? 0) >= 1 && (ctx.teaCount ?? 0) >= 3) eligible.push('secret.tea');
  return eligible;
}

/**
 * Banter cues that work in any shift. Context-only lines (lunch, weather,
 * cables, curry) are added by `banterPoolForContext` below.
 */
export const ALWAYS_BANTER: readonly string[] = ['banter.tea', 'banter.tape', 'banter.radio', 'banter.pen', 'banter.van'];

/** Banter cue IDs that are only jokes (never tied to a specific world state). */
export const GENERAL_BANTER: readonly string[] = [
  ...ALWAYS_BANTER,
  'banter.lunch',
  'banter.weather',
  'banter.cable',
  'banter.curry',
];

/* -------------------------------------------------------------------------- */
/* Banter scheduling + recent-history repetition guard                        */
/* -------------------------------------------------------------------------- */

/** Director optional gap after an optional line ends (matches audio-director). */
export const BANTER_NORMAL_GAP_MS = 35_000;
export const BANTER_CHATTY_GAP_MS = 12_000;
/** Extra slack over the director's 0.35 s take guard + 0.1 s tick granularity. */
export const BANTER_GAP_SAFETY_MS = 450;
/** A pause/banter line is treated as "recent" for this long (or the last N lines). */
export const BANTER_RECENT_WINDOW_MS = 5 * 60_000;
export const BANTER_RECENT_LIMIT = 6;
/**
 * When every context-valid line is in the recent history, relax the guard to
 * exclude only the newest 1–2 lines instead of starving the Gaffer until the
 * 5-minute window ages out. The director still enforces each cue's 90 s
 * cooldown, priority and the "no same optional twice" rule.
 */
export const BANTER_RELAX_EXCLUDE = 2;
/** First optional slot in a fresh shift (core's joke clock starts at 0, so we pace it). */
export const BANTER_FIRST_NORMAL_MS = 20_000;
export const BANTER_FIRST_CHATTY_MS = 8_000;

export function banterGapMs(mode: string): number {
  return mode === 'chatty' ? BANTER_CHATTY_GAP_MS : BANTER_NORMAL_GAP_MS;
}

export function firstBanterDelayMs(mode: string): number {
  return mode === 'chatty' ? BANTER_FIRST_CHATTY_MS : BANTER_FIRST_NORMAL_MS;
}

/** When the next optional attempt may start, given when the last optional ended. */
export function banterAttemptAt(lastOptionalEndedAtMs: number, mode: string): number {
  if (!Number.isFinite(lastOptionalEndedAtMs) || lastOptionalEndedAtMs <= 0) return 0;
  return lastOptionalEndedAtMs + banterGapMs(mode) + BANTER_GAP_SAFETY_MS;
}

export interface OptionalHistoryEntry {
  event: string;
  at: number;
}

/** Recent optional (banter/pause/secret) events, newest last, within a window/count. */
export function recentOptionalEvents(
  history: readonly OptionalHistoryEntry[],
  now: number,
  windowMs = BANTER_RECENT_WINDOW_MS,
  limit = BANTER_RECENT_LIMIT,
): string[] {
  const fresh = history.filter((entry) => entry.at <= now && now - entry.at <= windowMs);
  return fresh.slice(Math.max(0, fresh.length - limit)).map((entry) => entry.event);
}

/** Drop optional cues that were delivered recently so pause/banter never repeats back-to-back. */
export function filterRecentOptional(eligible: readonly string[], recent: readonly string[]): string[] {
  const seen = new Set(recent);
  return [...new Set(eligible)].filter((event) => !seen.has(event));
}

export interface BanterContext {
  locationId: string;
  weather?: string;
  timeOfDay?: string;
  /** Local clock hour 0..23. */
  hour: number;
  /** Manifest/cargo equipment ids present in this shift. */
  manifestTypes: readonly string[];
  /** Recently delivered optional events (from `recentOptionalEvents`). */
  recent: readonly string[];
}

const OUTDOOR_LOCATIONS: ReadonlySet<string> = new Set(['festival', 'muddy_field', 'stadium', 'london_street', 'night_shift']);
const CABLE_KIT: ReadonlySet<string> = new Set(['cable_trunk', 'cable_ramp', 'pa_speaker', 'subwoofer', 'line_array_dolly', 'scaffold_tubes']);

/**
 * Build the context-gated banter pool for one attempt and drop anything said
 * recently. The core director still applies per-cue cooldowns, priority, the
 * 35 s / 12 s joke gap and the "no same optional twice" rule on top.
 */
export function banterPoolForContext(ctx: BanterContext): string[] {
  const pool: string[] = [...ALWAYS_BANTER];
  const hour = ((Math.floor(ctx.hour) % 24) + 24) % 24;
  if (hour >= 11 && hour < 15) pool.push('banter.lunch');
  if (ctx.weather === 'rain' || ctx.weather === 'snow' || OUTDOOR_LOCATIONS.has(ctx.locationId) || ctx.timeOfDay === 'dusk' || ctx.timeOfDay === 'night') {
    pool.push('banter.weather');
  }
  if (ctx.manifestTypes.some((typeId) => CABLE_KIT.has(typeId))) pool.push('banter.cable');
  if (hour >= 18 || hour < 5 || ctx.timeOfDay === 'night' || ctx.timeOfDay === 'dusk') pool.push('banter.curry');
  const unique = pool.filter((event, index) => pool.indexOf(event) === index);
  const recent = ctx.recent;
  const fresh = unique.filter((event) => !recent.includes(event));
  if (fresh.length > 0) return fresh;
  // Repetition guard pressure valve: the recent window (up to 6 lines / 5 min)
  // must never empty the pool. Keep only the newest 1–2 lines out and let the
  // director's cooldown + no-same-optional rules do the heavy lifting. A small
  // indoor daytime pool has 5 lines, so without this it would go silent for
  // roughly four minutes after five cues.
  const newest = recent.slice(-BANTER_RELAX_EXCLUDE);
  const relaxed = unique.filter((event) => !newest.includes(event));
  return relaxed.length > 0 ? relaxed : unique;
}

/**
 * Next banter attempt time (ms) from the real director state: after the last
 * optional ends + mode gap, or the director's own `nextJokeAt`, whichever is
 * later. `firstAttemptAt` is the start-of-shift pacing time.
 */
export function nextBanterAttemptMs(input: {
  now: number;
  firstAttemptAt: number;
  lastOptionalEndedAt: number;
  mode: string;
  directorNextJokeAtMs?: number | null;
}): number {
  let at = input.firstAttemptAt;
  if (input.lastOptionalEndedAt > 0) at = Math.max(at, banterAttemptAt(input.lastOptionalEndedAt, input.mode));
  if (typeof input.directorNextJokeAtMs === 'number' && Number.isFinite(input.directorNextJokeAtMs)) {
    at = Math.max(at, input.directorNextJokeAtMs + 40);
  }
  return at;
}

/** Word-of-the-day style cycle so banter does not ask for the same prop every time. */
export function banterCueForIndex(index: number): string {
  return GENERAL_BANTER[((index % GENERAL_BANTER.length) + GENERAL_BANTER.length) % GENERAL_BANTER.length]!;
}

/** Is this cue purely optional colour (safe to drop in quiet mode / off)? */
export function isOptionalCueEvent(event: string): boolean {
  return event.startsWith('banter.') || event.startsWith('secret.') || event === 'pause.open';
}

/**
 * Reaction for the 3D Gaffer rig, chosen by cue category/event.
 * `GafferReaction` is 'cheer' | 'wave' | 'point' | 'nod' | 'shrug' in gaffer-model.
 */
export type GafferReactionName = 'cheer' | 'wave' | 'point' | 'nod' | 'shrug';

const CHEER_EVENTS = new Set([
  'level.threeStars',
  'reward.first',
  'reward.clean',
  'reward.speed',
  'reward.streak',
  'reward.unlock',
  'reward.perfect',
  'reward.best',
  'reward.finish',
  'reward.promotion',
  'truss.done',
  'truss.complete',
  'truss.arch',
  'truss.square',
  'placement.perfect',
  'tutorial.firstFit',
  'forklift.clean',
  'forklift.delivery',
]);

const WAVE_EVENTS = new Set(['gaffer.blocks.start', 'gaffer.blocks.cheeky', 'tutorial.open', 'shift.start', 'truck.start', 'truck.luton', 'truck.artic', 'forklift.start', 'truss.start']);

const SHRUG_EVENTS = new Set([
  'level.retry',
  'mistake.retry',
  'mistake.bump',
  'mistake.wrong',
  'mistake.stack',
  'mistake.full',
  'mistake.turn',
  'mistake.timeout',
  'mistake.blocked',
  'mistake.undo',
  'mistake.close',
  'mistake.floor',
  'piece.incompatible',
  'tutorial.undo',
  'forklift.miss',
  'forklift.drop',
]);

const NOD_EVENTS = new Set([
  'truss.match',
  'truss.long',
  'truss.half',
  'truck.row',
  'forklift.straight',
  'forklift.pickup',
  'tutorial.snap',
  'placement.perfect',
  'secret.gaffer',
]);

export function reactionForCue(event: string, category?: string): GafferReactionName {
  if (CHEER_EVENTS.has(event)) return 'cheer';
  if (WAVE_EVENTS.has(event)) return 'wave';
  if (SHRUG_EVENTS.has(event)) return 'shrug';
  if (NOD_EVENTS.has(event)) return 'nod';
  if (category === 'reward') return 'cheer';
  if (category === 'truck') return 'nod';
  if (category === 'forklift') return 'nod';
  if (category === 'truss') return 'point';
  if (category === 'mistake') return 'shrug';
  if (category === 'tutorial') return 'point';
  if (category === 'banter' || category === 'secret') return 'nod';
  return 'nod';
}

/* -------------------------------------------------------------------------- */
/* Small numeric helpers shared by the wiring                                 */
/* -------------------------------------------------------------------------- */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Banter frequency labels for the settings UI. */
export interface BanterOption {
  value: 'off' | 'quiet' | 'normal' | 'chatty';
  label: string;
  hint: string;
}

export const BANTER_OPTIONS: readonly BanterOption[] = [
  { value: 'off', label: 'Off', hint: 'No Gaffer dialogue at all. Tutorial, reward and banter voice lines are silent.' },
  { value: 'quiet', label: 'Quiet', hint: 'Only scripted, useful lines. No jokes, pause banter or optional chatter.' },
  { value: 'normal', label: 'Normal', hint: 'A joke about 35 seconds after the last optional line ends, when the load suits one.' },
  { value: 'chatty', label: 'Chatty', hint: 'A joke about 12 seconds after the last optional line ends. The Gaffer never stops.' },
];

export function isBanterOption(value: string): value is BanterOption['value'] {
  return value === 'off' || value === 'quiet' || value === 'normal' || value === 'chatty';
}

/* -------------------------------------------------------------------------- */
/* Reachability helpers for easily-starved cues (v2.3 review fix)             */
/* -------------------------------------------------------------------------- */

/**
 * `mistake.close` ("Nearly! A gnat's whisker out.") fires when Send is refused
 * for balance and the load is within this many points below the level's
 * `balanceMin`. The old fixed `balance >= 70` only overlapped the two bonus
 * levels (balanceMin 75); a relative window is reachable on every level
 * (balanceMin values are 25/35/45/55/60/65/75, all wider than the margin).
 */
export const BALANCE_CLOSE_MARGIN = 8;

export function isNearBalanceMiss(balance: number, balanceMin: number): boolean {
  if (!Number.isFinite(balance) || !Number.isFinite(balanceMin)) return false;
  return balance < balanceMin && balance >= balanceMin - BALANCE_CLOSE_MARGIN;
}

/**
 * `secret.spurs` ("Packed tighter than the Victoria line on match day.") is a
 * priority-1 optional secret, so offering it beside tier-4 reward cues starved
 * it completely. It now gets its own exclusive tight-load slot when the
 * required kit is complete and the load is at least this full - before the
 * result sheet - and only when family-friendly is off (the core also filters
 * secret cues by the setting). 70% is measured-reachable: the fullest required
 * solutions hit 70-73% on 8 career levels (and 29 levels reach it with the
 * bonus kit, up to 82%); the old 85% threshold could never be met.
 */
export const TIGHT_LOAD_PCT = 70;

export function tightLoadSecretCue(volumePct: number, familyFriendly: boolean): string[] {
  if (familyFriendly) return [];
  if (!Number.isFinite(volumePct) || volumePct < TIGHT_LOAD_PCT) return [];
  return ['secret.spurs'];
}

/* -------------------------------------------------------------------------- */
/* Result/retry cue arbitration (v2.2 review fix)                             */
/* -------------------------------------------------------------------------- */

/**
 * The supplied director ranks by priority, so mixing reward tier-4 cues with a
 * tier-3 completion cue would bury the engine-specific line every time. Pick
 * one deliberately true completion cue instead of offering unreachable extras.
 */
export function trussCompletionCue(profile: { hasArch: boolean; hasSquare: boolean }): 'truss.arch' | 'truss.square' | 'truss.done' {
  if (profile.hasArch) return 'truss.arch';
  if (profile.hasSquare) return 'truss.square';
  return 'truss.done';
}

/**
 * Forklift clean runs get their machine-specific clean line; other runs use
 * the highest-tier reward that actually applies. Avoids offering reward.finish
 * (priority 4) alongside forklift.clean (priority 3), which made the latter
 * unreachable. All returned groups remain directors' normal state-gated cues.
 */
export function forkliftCompletionCues(outcome: { clean: boolean; stars: number; first: boolean; newBest: boolean; fast: boolean }): string[] {
  if (outcome.clean) return ['forklift.clean'];
  const cues = ['reward.finish'];
  if (outcome.stars === 3) cues.push('level.threeStars');
  if (outcome.first) cues.push('reward.first');
  if (outcome.newBest) cues.push('reward.best');
  if (outcome.fast) cues.push('reward.speed');
  return cues;
}

/** First failure gets level.retry; repeated failures get the cheekier mistake.retry. */
export function retryCueForFailures(failures: number): 'level.retry' | 'mistake.retry' {
  return failures >= 2 ? 'mistake.retry' : 'level.retry';
}
