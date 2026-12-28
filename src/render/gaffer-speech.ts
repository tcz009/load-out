/**
 * Gaffer speech: a pure, deterministic caption -> viseme scheduler.
 *
 * Real voice takes are local MP3s with no word/phoneme timings attached, so
 * this is a caption heuristic, not forced alignment: phonemes come from a
 * compact CMUdict-derived lexicon for the delivered Gaffer lines (with a
 * grapheme fallback for unknown words), and their durations are distributed
 * across the known cue length. The rig samples this plan at the real voice
 * playback position (when a clock is supplied) and may modulate the opening
 * with the measured amplitude envelope.
 *
 * The module has no Three.js or DOM dependency so it can be unit-tested in
 * isolation and sampled at any time without accumulating drift.
 */
import { GAFFER_SPEECH_LEXICON } from './gaffer-speech-lexicon';

/** Mouth shapes, loosely based on the Preston Blair cartoon phoneme set. */
export type GafferViseme =
  | 'rest' // closed, neutral
  | 'M' // lips pressed together: p, b, m + pauses
  | 'F' // lower lip on teeth: f, v
  | 'T' // tongue/teeth near-closed: t, d, n, k, g, ng
  | 'S' // sibilant / affricate: s, z, sh, zh, ch, j
  | 'L' // tongue tip: l, th, dh
  | 'R' // r / er
  | 'W' // tight rounded glide: w
  | 'U' // rounded: uw, uh
  | 'O' // round open: ao, ow, oy, aw
  | 'A' // open: aa, ae, ay, aw
  | 'AH' // mid-central schwa: ah
  | 'E' // stretched wide: eh, ih, iy, ey, y
  | 'H'; // breathy open: h

/**
 * Articulation target in a small, rig-friendly parameter space.
 * All values are 0..1: `open` jaw/lip gap, `wide` horizontal stretch,
 * `round` lip pursing, `teeth` upper-teeth visibility.
 */
export interface GafferMouthTarget {
  open: number;
  wide: number;
  round: number;
  teeth: number;
}

export const REST_MOUTH_TARGET: Readonly<GafferMouthTarget> = Object.freeze({ open: 0, wide: 0, round: 0, teeth: 0 });

export const VISEME_TARGETS: Readonly<Record<GafferViseme, Readonly<GafferMouthTarget>>> = Object.freeze({
  rest: REST_MOUTH_TARGET,
  M: { open: 0, wide: 0.05, round: 0.3, teeth: 0 },
  F: { open: 0.14, wide: 0.25, round: 0.05, teeth: 0.65 },
  T: { open: 0.16, wide: 0.3, round: 0.1, teeth: 0.35 },
  S: { open: 0.2, wide: 0.55, round: 0.05, teeth: 0.8 },
  L: { open: 0.38, wide: 0.35, round: 0.1, teeth: 0.55 },
  R: { open: 0.3, wide: 0.15, round: 0.5, teeth: 0.2 },
  W: { open: 0.28, wide: 0.05, round: 0.9, teeth: 0.05 },
  U: { open: 0.4, wide: 0.05, round: 1, teeth: 0.05 },
  O: { open: 0.75, wide: 0.1, round: 0.85, teeth: 0.15 },
  A: { open: 0.95, wide: 0.45, round: 0.05, teeth: 0.55 },
  AH: { open: 0.52, wide: 0.25, round: 0.05, teeth: 0.35 },
  E: { open: 0.55, wide: 0.95, round: 0, teeth: 0.85 },
  H: { open: 0.42, wide: 0.25, round: 0.05, teeth: 0.35 },
});

export const GAFFER_VISEMES: readonly GafferViseme[] = Object.freeze(
  Object.keys(VISEME_TARGETS) as GafferViseme[],
);

export type VisemeUnitKind = 'vowel' | 'consonant' | 'gap' | 'pause';

/** One scheduled mouth shape. Times are seconds in [0, plan.duration]. */
export interface VisemeSegment {
  start: number;
  end: number;
  duration: number;
  viseme: GafferViseme;
  kind: VisemeUnitKind;
  /** ARPAbet phoneme(s) or grapheme(s) that produced this shape (debug / tests). */
  text: string;
  phoneme: string;
  /** Index into the caption's words, or -1 for a gap/pause. */
  wordIndex: number;
  /** True for lip closures (M/B/P) and word/sentence gaps; closure cores are fully shut. */
  closure: boolean;
}

export interface VisemePlan {
  caption: string;
  duration: number;
  segments: readonly VisemeSegment[];
  wordCount: number;
  /** Vowel-ish units (syllable nuclei estimate). */
  vowelCount: number;
  closureCount: number;
  /** Words resolved from the CMUdict-derived lexicon and via grapheme rules. */
  lexiconWords: number;
  heuristicWords: number;
}

export interface SpeechBlend {
  previous: number;
  current: number;
  next: number;
}

export interface SpeechSample {
  viseme: GafferViseme;
  target: GafferMouthTarget;
  /** True when the sampled time lies inside a closure segment (lips shut). */
  closure: boolean;
  segmentIndex: number;
  /** 0..1 progress through the current segment. */
  progress: number;
  blend: SpeechBlend;
}

/** Optional clock returning the real voice playback position (seconds). */
export interface GafferSpeechClockSample {
  /** Seconds since the cue started. */
  time?: number;
  /** Alias for `time` so `AudioEngine.getVoicePlaybackState()` can be returned directly. */
  currentTime?: number;
  duration?: number;
  /** 0..1 normalised speech envelope. */
  amplitude?: number;
  /** `analyser` = measured from the real voice signal; `timed` = synthetic fallback. */
  amplitudeSource?: string;
  /** Alias read when `amplitudeSource` is absent (the engine's `source`). */
  source?: string;
  /** False => a caption-only cue: nothing can be heard, so nobody should mouth it. Default true. */
  audible?: boolean;
  /** False => the cue ended/failed: the rig closes the mouth. Default true. */
  playing?: boolean;
  event?: string | null;
  token?: number;
}

export type GafferSpeechClock = () => GafferSpeechClockSample | null;

/** Structural subset of `AudioEngine.getVoicePlaybackState()` used by the clock helper. */
export interface GafferVoicePlaybackLike {
  event: string | null;
  currentTime: number;
  duration: number;
  playing: boolean;
  audible?: boolean;
  amplitude: number;
  source?: string;
  token?: number;
}

/**
 * Map `AudioEngine.getVoicePlaybackState()` onto the rig's clock contract and
 * reject stale playback (wrong event or a newer delivery token). The token is
 * bound lazily on the first poll because the listener does not receive it.
 * A missing/failed read returns `{ playing: false }`, which closes the mouth.
 */
export function speechClockFromVoicePlayback(
  read: () => GafferVoicePlaybackLike,
  match: { event: string; token?: number },
): GafferSpeechClock {
  let token = match.token;
  return () => {
    let state: GafferVoicePlaybackLike;
    try {
      state = read();
    } catch {
      return { playing: false, time: 0 };
    }
    if (!state || state.playing !== true || state.event !== match.event) return { playing: false, time: 0 };
    if (token === undefined && typeof state.token === 'number') token = state.token;
    if (token !== undefined && typeof state.token === 'number' && state.token !== token) {
      return { playing: false, time: 0 };
    }
    return {
      time: state.currentTime,
      duration: state.duration > 0 ? state.duration : undefined,
      amplitude: state.amplitude,
      amplitudeSource: state.source,
      ...(state.audible === undefined ? {} : { audible: state.audible }),
      playing: true,
      event: state.event,
      token: state.token,
    };
  };
}

/** Caption-less fallback line for legacy `say(duration)` calls (home wave, old voice clips). */
export const LEGACY_TALK_CAPTION = 'Right then, let us get this shifted, mate.';

// ---------------------------------------------------------------------------
// Timing model
// ---------------------------------------------------------------------------

/** Minimum duration of a closure segment when the cue gives us room. */
export const MIN_CLOSURE_SECONDS = 0.045;
/** Minimum duration of any other segment when the cue gives us room. */
export const MIN_UNIT_SECONDS = 0.02;
/** Anticipatory coarticulation: how far before a boundary the next shape bleeds in. */
export const ANTICIPATION_SECONDS = 0.055;
/** Carry-over coarticulation: how far after a boundary the previous shape lingers. */
export const CARRYOVER_SECONDS = 0.035;
/** Boundary blend strength (0..1): 0.5 gives a continuous half-way hand-over. */
export const BLEND_WEIGHT = 0.5;

// ---------------------------------------------------------------------------
// Phoneme -> viseme tables
// ---------------------------------------------------------------------------

const VOWEL_VISEME: Readonly<Record<string, GafferViseme>> = {
  AA: 'A', AE: 'A', AH: 'AH', AO: 'O', AW: 'A', AY: 'A', EH: 'E', ER: 'R',
  EY: 'E', IH: 'E', IY: 'E', OW: 'O', OY: 'O', UH: 'U', UW: 'U',
};

/** Diphthongs become two shapes: an opening target that glides into a second shape. */
const DIPHTHONGS: Readonly<Record<string, readonly [GafferViseme, GafferViseme]>> = {
  AW: ['A', 'U'],
  AY: ['A', 'E'],
  OW: ['O', 'U'],
  OY: ['O', 'E'],
};

const CONSONANT_VISEME: Readonly<Record<string, GafferViseme>> = {
  P: 'M', B: 'M', M: 'M',
  F: 'F', V: 'F',
  T: 'T', D: 'T', N: 'T', K: 'T', G: 'T', NG: 'T',
  S: 'S', Z: 'S', SH: 'S', ZH: 'S', CH: 'S', JH: 'S',
  TH: 'L', DH: 'L', L: 'L',
  R: 'R',
  W: 'W',
  Y: 'E',
  HH: 'H',
};

/** Relative duration of each consonant (vowels are scaled separately by stress). */
const CONSONANT_WEIGHT: Readonly<Record<string, number>> = {
  P: 0.7, B: 0.7, M: 0.78,
  T: 0.7, D: 0.68, K: 0.72, G: 0.68, N: 0.74, NG: 0.74,
  F: 0.82, V: 0.78, TH: 0.82, DH: 0.72, S: 0.9, Z: 0.82, SH: 0.9, ZH: 0.82, CH: 0.86, JH: 0.84,
  L: 0.72, R: 0.72, W: 0.68, Y: 0.58, HH: 0.55,
};

/** Fallback weights for grapheme rules (unknown words that are not in the lexicon). */
const GRAPHEME_VISEME_WEIGHT: Readonly<Record<GafferViseme, number>> = {
  rest: 0.45, M: 0.7, F: 0.8, T: 0.7, S: 0.88, L: 0.72, R: 0.72, W: 0.68,
  U: 0.9, O: 0.98, A: 1.0, AH: 0.75, E: 0.86, H: 0.58,
};

const VOWEL_LETTERS = new Set(['a', 'e', 'i', 'o', 'u']);

interface VisemeUnit {
  viseme: GafferViseme;
  weight: number;
  kind: VisemeUnitKind;
  text: string;
  phoneme: string;
  wordIndex: number;
  closure: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep01(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function makeUnit(
  viseme: GafferViseme,
  weight: number,
  kind: VisemeUnitKind,
  text: string,
  phoneme: string,
  wordIndex: number,
  closure = viseme === 'M',
): VisemeUnit {
  return { viseme, weight: Math.max(0.05, weight), kind, text, phoneme, wordIndex, closure };
}

/** Turn an ARPAbet pronunciation into weighted viseme units. */
function arpabetUnits(pronunciation: string, wordIndex: number): VisemeUnit[] {
  const units: VisemeUnit[] = [];
  for (const token of pronunciation.trim().split(/\s+/)) {
    const match = /^([A-Z]+)([012])?$/.exec(token);
    if (!match) continue;
    const phoneme = match[1];
    const stress = match[2] === undefined ? 0 : Number(match[2]);
    const diphthong = DIPHTHONGS[phoneme];
    if (diphthong) {
      const stressFactor = stress === 1 ? 1.16 : stress === 2 ? 1.06 : 0.86;
      const total = 1.28 * stressFactor;
      units.push(makeUnit(diphthong[0], total * 0.58, 'vowel', token, phoneme, wordIndex, false));
      units.push(makeUnit(diphthong[1], total * 0.42, 'vowel', token, phoneme, wordIndex, false));
      continue;
    }
    const vowel = VOWEL_VISEME[phoneme];
    if (vowel) {
      const stressFactor = stress === 1 ? 1.16 : stress === 2 ? 1.06 : 0.82;
      // EY is a glide too, but both halves are the same wide shape: keep one longer unit.
      const base = phoneme === 'EY' ? 1.3 : phoneme === 'ER' ? 0.92 : 1.0;
      units.push(makeUnit(vowel, base * stressFactor, phoneme === 'ER' ? 'consonant' : 'vowel', token, phoneme, wordIndex, false));
      continue;
    }
    const consonant = CONSONANT_VISEME[phoneme];
    if (consonant) {
      units.push(makeUnit(consonant, CONSONANT_WEIGHT[phoneme] ?? 0.75, 'consonant', token, phoneme, wordIndex));
    }
  }
  return units;
}

// ---------------------------------------------------------------------------
// Grapheme fallback (unknown words / names / future captions)
// ---------------------------------------------------------------------------

interface GraphemeRule {
  pattern: string;
  visemes: readonly GafferViseme[];
  kind: VisemeUnitKind;
  /** Multiplier on the base viseme weights. */
  scale?: number;
  /** Only match at the start of a word. */
  atStart?: boolean;
  /** Consume the pattern but emit no shape (silent letters). */
  silent?: boolean;
}

/**
 * Ordered longest-first spelling rules for words the lexicon does not cover.
 * It is deliberately a heuristic ("ough", silent e, digraphs); the lexicon is
 * the accurate path for the delivered captions.
 */
const GRAPHEME_RULES: readonly GraphemeRule[] = [
  { pattern: 'tion', visemes: ['S', 'AH', 'T'], kind: 'consonant', scale: 0.92 },
  { pattern: 'sion', visemes: ['S', 'AH', 'T'], kind: 'consonant', scale: 0.92 },
  { pattern: 'ough', visemes: ['O'], kind: 'vowel' },
  { pattern: 'eigh', visemes: ['E'], kind: 'vowel', scale: 1.25 },
  { pattern: 'igh', visemes: ['A', 'E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'tch', visemes: ['S'], kind: 'consonant' },
  { pattern: 'dge', visemes: ['S'], kind: 'consonant' },
  { pattern: 'ing', visemes: ['E', 'T'], kind: 'vowel', scale: 0.8 },
  { pattern: 'ear', visemes: ['E', 'R'], kind: 'vowel', scale: 1.05 },
  { pattern: 'eer', visemes: ['E', 'R'], kind: 'vowel', scale: 1.05 },
  { pattern: 'air', visemes: ['E', 'R'], kind: 'vowel', scale: 1.05 },
  { pattern: 'oor', visemes: ['O', 'R'], kind: 'vowel', scale: 1.05 },
  { pattern: 'ch', visemes: ['S'], kind: 'consonant' },
  { pattern: 'sh', visemes: ['S'], kind: 'consonant' },
  { pattern: 'th', visemes: ['L'], kind: 'consonant' },
  { pattern: 'ph', visemes: ['F'], kind: 'consonant' },
  { pattern: 'wh', visemes: ['W'], kind: 'consonant' },
  { pattern: 'ck', visemes: ['T'], kind: 'consonant' },
  { pattern: 'ng', visemes: ['T'], kind: 'consonant' },
  { pattern: 'nk', visemes: ['T'], kind: 'consonant' },
  { pattern: 'qu', visemes: ['T', 'W'], kind: 'consonant' },
  { pattern: 'kn', visemes: ['T'], kind: 'consonant', atStart: true },
  { pattern: 'wr', visemes: ['R'], kind: 'consonant', atStart: true },
  { pattern: 'gh', visemes: [], kind: 'consonant', silent: true },
  { pattern: 'ee', visemes: ['E'], kind: 'vowel', scale: 1.25 },
  { pattern: 'ea', visemes: ['E'], kind: 'vowel', scale: 1.2 },
  { pattern: 'ie', visemes: ['E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ei', visemes: ['E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ey', visemes: ['E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ai', visemes: ['E'], kind: 'vowel', scale: 1.2 },
  { pattern: 'ay', visemes: ['E'], kind: 'vowel', scale: 1.2 },
  { pattern: 'oo', visemes: ['U'], kind: 'vowel', scale: 1.25 },
  { pattern: 'ou', visemes: ['O'], kind: 'vowel', scale: 1.2 },
  { pattern: 'ow', visemes: ['O'], kind: 'vowel', scale: 1.2 },
  { pattern: 'oi', visemes: ['O', 'E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'oy', visemes: ['O', 'E'], kind: 'vowel', scale: 1.15 },
  { pattern: 'au', visemes: ['O'], kind: 'vowel', scale: 1.15 },
  { pattern: 'aw', visemes: ['O'], kind: 'vowel', scale: 1.15 },
  { pattern: 'oa', visemes: ['O'], kind: 'vowel', scale: 1.2 },
  { pattern: 'ue', visemes: ['U'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ew', visemes: ['U'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ui', visemes: ['U'], kind: 'vowel', scale: 1.15 },
  { pattern: 'ar', visemes: ['A', 'R'], kind: 'vowel', scale: 1.0 },
  { pattern: 'or', visemes: ['O', 'R'], kind: 'vowel', scale: 1.0 },
  { pattern: 'er', visemes: ['R'], kind: 'vowel', scale: 1.0 },
  { pattern: 'ir', visemes: ['R'], kind: 'vowel', scale: 1.0 },
  { pattern: 'ur', visemes: ['R'], kind: 'vowel', scale: 1.0 },
];

const FALLBACK_SINGLE: Readonly<Record<string, GafferViseme>> = {
  a: 'A', e: 'E', i: 'E', o: 'O', u: 'U', y: 'E',
  b: 'M', p: 'M', m: 'M',
  f: 'F', v: 'F',
  t: 'T', d: 'T', n: 'T', k: 'T', g: 'T', q: 'T',
  s: 'S', z: 'S', x: 'S', j: 'S',
  c: 'T',
  l: 'L', r: 'R', w: 'W', h: 'H',
};

function pushGraphemeUnits(
  units: VisemeUnit[],
  visemes: readonly GafferViseme[],
  kind: VisemeUnitKind,
  grapheme: string,
  wordIndex: number,
  scale: number,
): void {
  for (const viseme of visemes) {
    units.push(makeUnit(viseme, GRAPHEME_VISEME_WEIGHT[viseme] * scale, kind, grapheme, grapheme, wordIndex));
  }
}

/** Spelling-to-viseme rules for words not present in the lexicon. */
function graphemeUnits(word: string, wordIndex: number): VisemeUnit[] {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return [];
  const units: VisemeUnit[] = [];
  // Silent final e ("make", "case", "youre"): only when another vowel precedes it
  // and it is not the syllabic "-le" ending ("little").
  const hasEarlierVowel = /[aeiouy]/.test(clean.slice(0, -1));
  const syllabicLe = clean.length >= 3 && /[^aeiouy]le$/.test(clean);
  const end = clean.length >= 3 && clean.endsWith('e') && hasEarlierVowel && !syllabicLe ? clean.length - 1 : clean.length;

  let i = 0;
  while (i < end) {
    const atStart = i === 0;
    let matched = false;
    for (const rule of GRAPHEME_RULES) {
      if (rule.atStart && !atStart) continue;
      if (!clean.startsWith(rule.pattern, i)) continue;
      const ruleEnd = i + rule.pattern.length;
      if (ruleEnd > end) continue;
      if (!rule.silent) pushGraphemeUnits(units, rule.visemes, rule.kind, rule.pattern, wordIndex, rule.scale ?? 1);
      i = ruleEnd;
      matched = true;
      break;
    }
    if (matched) continue;

    const ch = clean[i];
    const next = clean[i + 1] ?? '';
    // Soft c/g before e, i, y.
    let viseme: GafferViseme | undefined;
    if (ch === 'c' && 'eiy'.includes(next)) viseme = 'S';
    else if (ch === 'g' && 'eiy'.includes(next)) viseme = 'S';
    else viseme = FALLBACK_SINGLE[ch];

    if (viseme) {
      const isVowel = VOWEL_LETTERS.has(ch) || (ch === 'y' && !atStart);
      // Collapse doubled consonants ("ll", "ss", "tt"): one slightly longer shape.
      const doubled = !isVowel && next === ch && i + 2 <= end && !VOWEL_LETTERS.has(next);
      if (doubled) {
        units.push(makeUnit(viseme, GRAPHEME_VISEME_WEIGHT[viseme] * 1.12, 'consonant', `${ch}${next}`, `${ch}${next}`, wordIndex));
        i += 2;
      } else {
        units.push(makeUnit(viseme, GRAPHEME_VISEME_WEIGHT[viseme], isVowel ? 'vowel' : 'consonant', ch, ch, wordIndex));
        i += 1;
      }
    } else {
      i += 1;
    }
  }
  return units;
}

// ---------------------------------------------------------------------------
// Caption tokenisation
// ---------------------------------------------------------------------------

function normalizeCaption(caption: string): string {
  return String(caption ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function punctuationWeight(token: string): number {
  let weight = 0;
  for (const ch of token) {
    if (ch === ',') weight = Math.max(weight, 0.9);
    else if (ch === ';' || ch === ':') weight = Math.max(weight, 1.0);
    else if (ch === '.' || ch === '!' || ch === '?') weight = Math.max(weight, 1.7);
    else if (ch === '\u2026') weight = Math.max(weight, 2.4);
    else if (ch === '-' || ch === '\u2013' || ch === '\u2014') weight = Math.max(weight, 0.5);
    else if ('"\'\u2018\u2019\u201C\u201D()[]'.includes(ch)) weight = Math.max(weight, 0.15);
    else weight = Math.max(weight, 0.35);
  }
  if (/(\.{2,}|\u2026)/.test(token)) weight = Math.max(weight, 2.4);
  return weight;
}

const WORD_RE = /([\p{L}']+)|(\s+)|([^\s\p{L}']+)/gu;

/**
 * Allocate segment durations from relative weights, honouring minimum closure
 * and unit lengths when the cue is long enough (water-filling via bisection).
 */
function allocateDurations(units: readonly VisemeUnit[], duration: number): number[] {
  const count = units.length;
  if (count === 0 || !(duration > 0)) return units.map(() => 0);
  const weights = units.map((unit) => Math.max(0.01, unit.weight));
  const floors = units.map((unit) => (unit.closure ? MIN_CLOSURE_SECONDS : MIN_UNIT_SECONDS));
  const floorSum = floors.reduce((sum, value) => sum + value, 0);
  const proportional = weights.map((weight) => (weight / weights.reduce((a, b) => a + b, 0)) * duration);

  if (floorSum >= duration * 0.85) {
    // Too short to honour every floor: distribute proportionally.
    return proportional;
  }

  // Find lambda with sum(max(floor_i, lambda * weight_i)) === duration.
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  let lo = 0;
  let hi = duration / Math.min(...weights);
  for (let iteration = 0; iteration < 48; iteration += 1) {
    const mid = (lo + hi) / 2;
    let sum = 0;
    for (let i = 0; i < count; i += 1) sum += Math.max(floors[i], mid * weights[i]);
    if (sum < duration) lo = mid;
    else hi = mid;
  }
  const lambda = (lo + hi) / 2;
  let times = units.map((_, i) => Math.max(floors[i], lambda * weights[i]));
  const sum = times.reduce((a, b) => a + b, 0);
  if (sum > 0) times = times.map((value) => (value / sum) * duration);
  return times;
}

/**
 * Build a deterministic viseme plan for `caption` over `duration` seconds.
 * Same caption + duration always produces the same segments (no randomness,
 * no wall clock). Empty/punctuation-only captions produce zero segments.
 */
export function planSpeech(caption: string, duration: number): VisemePlan {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const text = normalizeCaption(caption);
  const units: VisemeUnit[] = [];
  let wordIndex = 0;
  let wordCount = 0;
  let vowelCount = 0;
  let lexiconWords = 0;
  let heuristicWords = 0;
  let pendingGapWeight = 0;
  let pendingGapText = '';
  let pendingPunct = false;

  const flushGap = (): void => {
    // Only gaps between/after spoken words matter; leading punctuation is ignored.
    if (pendingGapWeight > 0 && units.length > 0) {
      units.push({
        viseme: 'rest',
        weight: pendingGapWeight,
        kind: pendingPunct ? 'pause' : 'gap',
        text: pendingGapText || ' ',
        phoneme: '',
        wordIndex: -1,
        closure: true,
      });
    }
    pendingGapWeight = 0;
    pendingGapText = '';
    pendingPunct = false;
  };

  WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WORD_RE.exec(text)) !== null) {
    if (match[1] !== undefined) {
      const raw = match[1].toLowerCase();
      const cleaned = raw.replace(/'/g, '');
      if (!cleaned) continue;
      flushGap();
      wordCount += 1;
      const pronunciation = GAFFER_SPEECH_LEXICON[raw] ?? GAFFER_SPEECH_LEXICON[cleaned];
      let wordUnits: VisemeUnit[];
      if (pronunciation) {
        wordUnits = arpabetUnits(pronunciation, wordIndex);
        lexiconWords += 1;
      } else {
        wordUnits = graphemeUnits(cleaned, wordIndex);
        heuristicWords += 1;
      }
      for (const unit of wordUnits) {
        units.push(unit);
        if (unit.kind === 'vowel') vowelCount += 1;
      }
      wordIndex += 1;
    } else if (match[2] !== undefined) {
      if (units.length > 0 || pendingGapWeight > 0) {
        // A space is a short gap; after punctuation it adds a little breathing room.
        pendingGapWeight = pendingGapWeight > 0 ? Math.min(3.4, pendingGapWeight + 0.25) : 0.45;
        if (!pendingGapText.trim()) pendingGapText = ' ';
      }
    } else if (match[3] !== undefined) {
      const weight = punctuationWeight(match[3]);
      if (weight > 0) {
        pendingGapWeight = Math.max(pendingGapWeight, weight);
        pendingPunct = true;
        pendingGapText = match[3];
      }
    }
  }
  flushGap();

  if (units.length === 0 || safeDuration <= 0) {
    return {
      caption: text,
      duration: safeDuration,
      segments: [],
      wordCount,
      vowelCount,
      closureCount: 0,
      lexiconWords,
      heuristicWords,
    };
  }

  const durations = allocateDurations(units, safeDuration);
  const segments: VisemeSegment[] = [];
  let cursor = 0;
  let closureCount = 0;
  for (let i = 0; i < units.length; i += 1) {
    const unit = units[i];
    const length = i === units.length - 1 ? Math.max(0, safeDuration - cursor) : durations[i];
    const start = cursor;
    const end = i === units.length - 1 ? safeDuration : cursor + length;
    if (unit.closure) closureCount += 1;
    segments.push({
      start,
      end,
      duration: end - start,
      viseme: unit.viseme,
      kind: unit.kind,
      text: unit.text,
      phoneme: unit.phoneme,
      wordIndex: unit.wordIndex,
      closure: unit.closure,
    });
    cursor = end;
  }

  return {
    caption: text,
    duration: safeDuration,
    segments,
    wordCount,
    vowelCount,
    closureCount,
    lexiconWords,
    heuristicWords,
  };
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const REST_SAMPLE: SpeechSample = Object.freeze({
  viseme: 'rest',
  target: { ...REST_MOUTH_TARGET },
  closure: true,
  segmentIndex: -1,
  progress: 0,
  blend: { previous: 0, current: 1, next: 0 },
});

function restSample(): SpeechSample {
  return { ...REST_SAMPLE, target: { ...REST_MOUTH_TARGET }, blend: { ...REST_SAMPLE.blend } };
}

function findSegment(segments: readonly VisemeSegment[], time: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (time < segments[mid].end) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

function blendInto(out: GafferMouthTarget, target: Readonly<GafferMouthTarget>, weight: number): void {
  out.open += target.open * weight;
  out.wide += target.wide * weight;
  out.round += target.round * weight;
  out.teeth += target.teeth * weight;
}

/**
 * Sample the plan at `timeSeconds` (seconds from cue start).
 *
 * Coarticulation: near a boundary the target is a smooth, normalised blend of
 * the neighbouring shapes — the next shape is anticipated for up to 55 ms and
 * the previous one carries over for up to 35 ms. Blend windows shrink on very
 * short segments so a closure always keeps a fully-shut core. At or beyond the
 * cue duration (or before 0) the mouth returns to rest.
 */
export function sampleSpeech(plan: VisemePlan, timeSeconds: number): SpeechSample {
  const { segments, duration } = plan;
  if (segments.length === 0 || !Number.isFinite(timeSeconds) || timeSeconds < 0 || timeSeconds >= duration) {
    return restSample();
  }
  const index = findSegment(segments, timeSeconds);
  const seg = segments[index];
  const prev = index > 0 ? segments[index - 1] : null;
  const next = index + 1 < segments.length ? segments[index + 1] : null;

  let weightPrev = 0;
  let weightNext = 0;
  const local = timeSeconds - seg.start;
  const remaining = seg.end - timeSeconds;

  if (prev) {
    const window = Math.min(CARRYOVER_SECONDS, seg.duration * 0.3);
    if (window > 0 && local < window) {
      weightPrev = BLEND_WEIGHT * smoothstep01(1 - local / window);
    }
  }
  if (next) {
    const window = Math.min(ANTICIPATION_SECONDS, seg.duration * 0.35);
    if (window > 0 && remaining < window) {
      weightNext = BLEND_WEIGHT * smoothstep01(1 - remaining / window);
    }
  }
  // Blend windows never overlap (each <= 30-35% of the segment), but clamp anyway.
  const totalBlend = weightPrev + weightNext;
  if (totalBlend > 1) {
    weightPrev /= totalBlend;
    weightNext /= totalBlend;
  }
  const weightCurrent = 1 - weightPrev - weightNext;

  const target: GafferMouthTarget = { open: 0, wide: 0, round: 0, teeth: 0 };
  blendInto(target, VISEME_TARGETS[seg.viseme], weightCurrent);
  if (prev && weightPrev > 0) blendInto(target, VISEME_TARGETS[prev.viseme], weightPrev);
  if (next && weightNext > 0) blendInto(target, VISEME_TARGETS[next.viseme], weightNext);

  return {
    viseme: seg.viseme,
    target,
    closure: seg.closure,
    segmentIndex: index,
    progress: seg.duration > 0 ? clamp(local / seg.duration, 0, 1) : 1,
    blend: { previous: weightPrev, current: weightCurrent, next: weightNext },
  };
}

/** Loudness (0..1 envelope) under which the voice counts as quiet, and over which it is speaking again. */
const QUIET_LEVEL = 0.07;
const SPEAKING_LEVEL = 0.12;
/** Quiet for this long is a pause between phrases; shorter dips are just hard consonants. */
const PAUSE_SECONDS = 0.05;
/** The mouth may be this far behind the voice when a phrase ends, and wait this long for one to finish. */
const CATCH_UP_SECONDS = 0.5;
const LINGER_SECONDS = 0.35;
/** His pauses are longer than the caption suggests, so the words between them go by this much faster. */
const PHRASE_PACE = 1.25;

/**
 * Keeps the caption plan in step with the recording. The plan guesses how long
 * his pauses last; the measured loudness shows where they really are. Phrases
 * wait for the voice to start, and end when it stops. Without a measured
 * voice the caller uses the plan's own time, as before.
 */
export class VoiceFollower {
  private at = 0;
  private time = 0;
  private quiet = 0;
  private lingered = 0;
  private heard = false;

  constructor(private readonly plan: VisemePlan) {}

  follow(time: number, amplitude: number): number {
    const { segments, duration } = this.plan;
    const step = time - this.time;
    if (step < 0 || step > 0.25 || segments.length === 0) {
      // A seek or a hidden tab: start again from the plan's own timing.
      this.time = this.at = time;
      this.quiet = this.lingered = 0;
      return time;
    }
    this.time = time;
    this.quiet = amplitude < QUIET_LEVEL ? this.quiet + step : 0;
    const speaking = amplitude > SPEAKING_LEVEL;
    if (speaking) this.heard = true;
    const pausing = this.quiet >= PAUSE_SECONDS;
    if (!this.heard) return (this.at = 0);

    const index = findSegment(segments, this.at);
    const last = segments.length - 1;
    if (segments[index].kind === 'pause') {
      if (index === last) return (this.at = Math.min(duration, this.at + step));
      // Between phrases: go on when he speaks, and not before. Wait in the middle, where the lips are shut.
      if (speaking) this.at = segments[index].end;
      else this.at = Math.max(this.at, Math.min(segments[index].start + segments[index].duration / 2, this.at + step));
      this.lingered = 0;
      return this.at;
    }
    let pause = index;
    while (pause < last && segments[pause].kind !== 'pause') pause += 1;
    const end = segments[pause].kind === 'pause' ? segments[pause].start : duration;
    if (pausing && this.at - this.phraseStart(index) > 0.08 && end - this.at < CATCH_UP_SECONDS) {
      return (this.at = end);
    }
    // Spread what is left of the line over what is left of the recording.
    const rate = clamp((PHRASE_PACE * (duration - this.at)) / Math.max(0.05, duration - time), 1, 1.6);
    const next = this.at + step * rate;
    if (next >= end && speaking && this.lingered < LINGER_SECONDS) {
      this.lingered += step;
      return (this.at = Math.max(this.at, end - 0.001));
    }
    return (this.at = Math.min(duration, next));
  }

  private phraseStart(index: number): number {
    let first = index;
    while (first > 0 && this.plan.segments[first - 1].kind !== 'pause') first -= 1;
    return this.plan.segments[first].start;
  }
}

/**
 * Modulate a target with a 0..1 speech envelope. Measured loudness shapes how
 * far the mouth opens but can never open closed lips (a closure target stays 0).
 */
export function modulateTargetByAmplitude(
  target: GafferMouthTarget,
  amplitude: number | null | undefined,
): GafferMouthTarget {
  if (amplitude === null || amplitude === undefined || !Number.isFinite(amplitude)) {
    return { ...target };
  }
  const a = clamp(amplitude, 0, 1);
  const drive = 0.72 + 0.28 * a;
  return { open: target.open * drive, wide: target.wide, round: target.round, teeth: target.teeth };
}

/** Normalise the clock's amplitude source label for debug output. */
export function normaliseAmplitudeSource(source: string | undefined): 'analyser' | 'timed' | 'external' | 'none' {
  if (!source) return 'none';
  if (source === 'analyser') return 'analyser';
  if (source === 'timed') return 'timed';
  if (source === 'none') return 'none';
  return 'external';
}
