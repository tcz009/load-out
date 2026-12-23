import { GAFFER_VOICE_CLIPS } from './voice-clips';

/**
 * Pure fallback maps for v2.3 graceful degradation.
 *
 * Gaffer: when the new MP3 take cannot be fetched / decoded / played, the
 * engine tries an old bundled local clip from `public/audio/voice/` through
 * the same voice element, voice bus and speech listener. There is no speech
 * service involved. Lookup order:
 *   1. an exact legacy clip whose text equals the new cue's caption
 *      (today only `placement.perfect` — "Lovely jubbly!");
 *   2. a per-event override for common story beats;
 *   3. a per-category generic line so all 8 pack categories are covered.
 * If no clip exists (or the legacy clip also fails) the engine degrades to a
 * text-only caption hold while subtitles are enabled.
 *
 * Yard: when a supplied sample is missing / corrupt, one-shots fall back to a
 * procedural synth SFX from the original engine, and loops (engine, mast,
 * lift, castor, chain) fall back to a small procedural synth loop on the
 * ducked loop bus. Venue ambience beds have no synthetic substitute.
 */

export type GafferFallbackKind = 'exact' | 'event' | 'category';

export interface GafferFallbackClip {
  kind: GafferFallbackKind;
  /** Legacy line text (a key of GAFFER_VOICE_CLIPS). */
  text: string;
  /** Old bundled clip file under `audio/voice/`. */
  clip: string;
}

/** Category-level old-voice lines. Every category in cues.json is covered. */
export const GAFFER_CATEGORY_FALLBACK_TEXTS: Readonly<Record<string, string>> = {
  tutorial: 'Right, crew. Load it, stack it, strap it, send it.',
  truck: 'Mind the paintwork and get it packed.',
  mistake: 'That won’t fit there. Have another look.',
  forklift: 'Good choice. Find it a home.',
  truss: 'Right, where’s this one going?',
  banter: 'Tea break rules: no countdown, no panic, no dropping decks on your toes.',
  reward: 'Beautiful load, son!',
  secret: 'Tidy. Don’t let it go to your head.',
};

/** Slightly more specific legacy lines for well-known events (optional). */
export const GAFFER_EVENT_FALLBACK_TEXTS: Readonly<Record<string, string>> = {
  'shift.start': 'Right, crew. Load it, stack it, strap it, send it.',
  'truck.start': 'Right, let’s get this motor loaded!',
  'level.threeStars': 'Three stars! That’s a proper load. Beautiful work.',
  'pause.open': 'Tea break rules: no countdown, no panic, no dropping decks on your toes.',
  'placement.perfect': 'Lovely jubbly!',
  'time.up': 'Time’s up! Shake it off. Have another go.',
};

/**
 * Resolve the legacy clip for a failed new Gaffer cue. Returns null when the
 * manifest/category has no mapped clip (caller then uses a text-only hold).
 */
export function resolveGafferFallbackClip(cue: {
  event: string;
  category: string;
  caption: string;
}): GafferFallbackClip | null {
  if (!cue || typeof cue.event !== 'string') return null;
  const caption = typeof cue.caption === 'string' ? cue.caption : '';
  const exact = caption && GAFFER_VOICE_CLIPS[caption];
  if (exact) return { kind: 'exact', text: caption, clip: exact };
  const eventText = GAFFER_EVENT_FALLBACK_TEXTS[cue.event];
  if (eventText && GAFFER_VOICE_CLIPS[eventText]) {
    return { kind: 'event', text: eventText, clip: GAFFER_VOICE_CLIPS[eventText] };
  }
  const categoryText = GAFFER_CATEGORY_FALLBACK_TEXTS[cue.category];
  if (categoryText && GAFFER_VOICE_CLIPS[categoryText]) {
    return { kind: 'category', text: categoryText, clip: GAFFER_VOICE_CLIPS[categoryText] };
  }
  return null;
}

/** Structural check used by tests: every mapped text must exist in the old pack. */
export function validateGafferFallbackMap(): string[] {
  const issues: string[] = [];
  for (const [category, text] of Object.entries(GAFFER_CATEGORY_FALLBACK_TEXTS)) {
    if (!GAFFER_VOICE_CLIPS[text]) issues.push(`category ${category}: legacy clip text not found`);
  }
  for (const [event, text] of Object.entries(GAFFER_EVENT_FALLBACK_TEXTS)) {
    if (!GAFFER_VOICE_CLIPS[text]) issues.push(`event ${event}: legacy clip text not found`);
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Yard fallbacks
// ---------------------------------------------------------------------------

export type YardSynthLoopKind = 'engine-diesel' | 'engine-electric' | 'hydraulic' | 'castor' | 'chain';

export const YARD_SYNTH_LOOP_KINDS: readonly YardSynthLoopKind[] = [
  'engine-diesel',
  'engine-electric',
  'hydraulic',
  'castor',
  'chain',
];

export interface YardFallbackPlan {
  /** Name of an original procedural `SfxName` (played by the synth fallback). */
  sfx?: string;
  /** Procedural loop to use for a failed loop when the caller gave no fallback. */
  synthLoop?: YardSynthLoopKind;
}

/**
 * Default fallbacks for the 56 non-venue Yard sounds (all 24 loops except the
 * 8 venue beds, plus all 40 one-shots). Used by the engine only when the
 * caller does not pass its own `fallback` (an explicit `fallback:null`
 * disables the default). Loop handling: explicit caller fallback wins; when
 * absent, the engine starts the mapped procedural synth loop so the handle
 * stays active and honours setRate/setVolume/stop.
 */
export const DEFAULT_YARD_FALLBACKS: Readonly<Record<string, YardFallbackPlan>> = {
  // --- machinery loops (procedural synth loop) ---
  'machine.diesel_idle': { synthLoop: 'engine-diesel' },
  'machine.diesel_pull': { synthLoop: 'engine-diesel' },
  'machine.artic_idle': { synthLoop: 'engine-diesel' },
  'machine.artic_pull': { synthLoop: 'engine-diesel' },
  'machine.electric_drive': { synthLoop: 'engine-electric' },
  'machine.mast_up': { synthLoop: 'hydraulic' },
  'machine.boom_extend': { synthLoop: 'hydraulic' },
  'machine.crane_slew': { synthLoop: 'hydraulic' },
  'machine.tail_lift': { synthLoop: 'hydraulic' },
  'machine.winch': { synthLoop: 'hydraulic' },
  // --- machinery one-shots ---
  'machine.ignition': { sfx: 'pickup' },
  'machine.engine_stop': { sfx: 'drop' },
  'machine.mast_down': { sfx: 'tailLift' },
  'machine.boom_retract': { sfx: 'tailLift' },
  'machine.air_brake': { sfx: 'drop' },
  'machine.hydraulic_release': { sfx: 'tip' },
  'machine.reverse_beep': { sfx: 'tick' },
  'machine.van_horn': { sfx: 'horn' },
  'machine.artic_horn': { sfx: 'horn' },
  'machine.tyre_squeak': { sfx: 'wheels' },
  'machine.forks_in': { sfx: 'pickup' },
  'machine.forks_out': { sfx: 'place' },
  'machine.stabiliser': { sfx: 'tailLift' },
  'machine.lift_stop': { sfx: 'drop' },
  // --- kit loops ---
  'kit.castors_smooth': { synthLoop: 'castor' },
  'kit.castors_rough': { synthLoop: 'castor' },
  'kit.roller_shutter': { synthLoop: 'chain' },
  'kit.cable_reel': { synthLoop: 'chain' },
  'kit.pallet_jack': { synthLoop: 'castor' },
  'kit.chain_run': { synthLoop: 'chain' },
  // --- kit one-shots ---
  'kit.flight_case_1': { sfx: 'place' },
  'kit.flight_case_2': { sfx: 'place' },
  'kit.steeldeck_1': { sfx: 'drop' },
  'kit.steeldeck_2': { sfx: 'drop' },
  'kit.truss_1': { sfx: 'place' },
  'kit.truss_2': { sfx: 'place' },
  'kit.barrier_1': { sfx: 'place' },
  'kit.barrier_2': { sfx: 'place' },
  'kit.pallet_1': { sfx: 'drop' },
  'kit.pallet_2': { sfx: 'drop' },
  'kit.rubber_ramp_1': { sfx: 'place' },
  'kit.rubber_ramp_2': { sfx: 'place' },
  'kit.speaker_1': { sfx: 'place' },
  'kit.speaker_2': { sfx: 'place' },
  'kit.cable_trunk_1': { sfx: 'place' },
  'kit.cable_trunk_2': { sfx: 'place' },
  'kit.ratchet': { sfx: 'strap' },
  'kit.strap_pull': { sfx: 'strap' },
  'kit.butterfly_latch': { sfx: 'place' },
  'kit.truss_pin': { sfx: 'place' },
  'kit.spigot': { sfx: 'place' },
  'kit.tape_rip': { sfx: 'rotate' },
  'kit.drape_drop': { sfx: 'doors' },
  'kit.curtain_slide': { sfx: 'doors' },
  'kit.barn_doors': { sfx: 'doors' },
  'kit.sliding_door': { sfx: 'doors' },
  'kit.velcro': { sfx: 'strap' },
};

/** Look up a default fallback plan by canonical id or unique short alias. */
export function defaultYardFallback(idOrAlias: string): YardFallbackPlan | undefined {
  if (typeof idOrAlias !== 'string') return undefined;
  const direct = DEFAULT_YARD_FALLBACKS[idOrAlias];
  if (direct) return direct;
  const suffix = `.${idOrAlias}`;
  for (const key of Object.keys(DEFAULT_YARD_FALLBACKS)) {
    if (key.endsWith(suffix)) return DEFAULT_YARD_FALLBACKS[key];
  }
  return undefined;
}
