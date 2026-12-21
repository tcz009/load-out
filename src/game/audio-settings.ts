import { DEFAULT_AUDIO_PREFERENCES, type AudioPreferences } from './audio-preferences';

/**
 * Pure gain maths shared by the engine and the unit tests.
 *
 * Bus layout inside the engine:
 *   source -> bus gain (musicVolume / sfxVolume / ambienceVolume / voiceVolume)
 *          -> master gain (masterVolume, or 0 while muteAll)
 *          -> destination
 *
 * So the effective gain of a bus is `master * bus * (muteAll ? 0 : 1)`.
 * During speech the music bus is additionally multiplied by {@link SPEECH_MUSIC_DUCK}
 * (~ -9 dB) and the yard loop/ambience buses by {@link SPEECH_LOOP_DUCK} (~ -6 dB).
 */

export const SPEECH_MUSIC_DUCK_DB = -9;
export const SPEECH_LOOP_DUCK_DB = -6;

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** Linear gain that lowers the music bus by 9 dB while a voice line is speaking. */
export const SPEECH_MUSIC_DUCK = dbToGain(SPEECH_MUSIC_DUCK_DB);
/** Linear gain that lowers yard loops and ambience by 6 dB while a voice line is speaking. */
export const SPEECH_LOOP_DUCK = dbToGain(SPEECH_LOOP_DUCK_DB);

export type AudioBus = 'master' | 'music' | 'sfx' | 'ambience' | 'voice';

export interface EffectiveGains {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  voice: number;
}

const PREF_KEYS: readonly (keyof AudioPreferences)[] = [
  'masterVolume',
  'musicVolume',
  'sfxVolume',
  'ambienceVolume',
  'voiceVolume',
  'voiceEnabled',
  'familyFriendly',
  'banterFrequency',
  'subtitles',
  'muteAll',
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function readVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp01(value) : fallback;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Coerce an arbitrary partial / legacy settings object into a complete,
 * clamped AudioPreferences. Unknown or invalid values fall back to `base`.
 */
export function normalizeAudioPreferences(
  input: Partial<AudioPreferences> | null | undefined,
  base: AudioPreferences = DEFAULT_AUDIO_PREFERENCES,
): AudioPreferences {
  const src = (input ?? {}) as Partial<AudioPreferences>;
  const frequency = src.banterFrequency;
  return {
    masterVolume: readVolume(src.masterVolume, clamp01(base.masterVolume)),
    musicVolume: readVolume(src.musicVolume, clamp01(base.musicVolume)),
    sfxVolume: readVolume(src.sfxVolume, clamp01(base.sfxVolume)),
    ambienceVolume: readVolume(src.ambienceVolume, clamp01(base.ambienceVolume)),
    voiceVolume: readVolume(src.voiceVolume, clamp01(base.voiceVolume)),
    voiceEnabled: readBoolean(src.voiceEnabled, base.voiceEnabled),
    familyFriendly: readBoolean(src.familyFriendly, base.familyFriendly),
    banterFrequency:
      frequency === 'off' || frequency === 'quiet' || frequency === 'normal' || frequency === 'chatty'
        ? frequency
        : base.banterFrequency,
    subtitles: readBoolean(src.subtitles, base.subtitles),
    muteAll: readBoolean(src.muteAll, base.muteAll),
  };
}

/**
 * Merge a partial (possibly legacy `{musicVolume,sfxVolume,voiceVolume}`) update
 * onto the current preferences. Omitted keys keep their current value and the
 * result is clamped / validated.
 */
export function mergeAudioPreferences(
  current: AudioPreferences,
  patch: Partial<AudioPreferences> | null | undefined,
): AudioPreferences {
  const src = (patch ?? {}) as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...current };
  for (const key of PREF_KEYS) {
    if (src[key] !== undefined) merged[key] = src[key];
  }
  return normalizeAudioPreferences(merged as Partial<AudioPreferences>, current);
}

/**
 * Effective gain of one bus: master * bus * (muteAll ? 0 : 1).
 * `speech` applies the music / loop ducking that the engine applies while a
 * voice line is audible. Voice itself is never ducked.
 */
export function effectiveGain(
  bus: Exclude<AudioBus, 'master'>,
  prefs: AudioPreferences,
  options: { speech?: boolean } = {},
): number {
  const master = clamp01(prefs.masterVolume) * (prefs.muteAll ? 0 : 1);
  const speech = options.speech === true;
  switch (bus) {
    case 'music':
      return master * clamp01(prefs.musicVolume) * (speech ? SPEECH_MUSIC_DUCK : 1);
    case 'sfx':
      return master * clamp01(prefs.sfxVolume);
    case 'ambience':
      return master * clamp01(prefs.ambienceVolume) * (speech ? SPEECH_LOOP_DUCK : 1);
    case 'voice':
      return master * clamp01(prefs.voiceVolume);
  }
}

export function computeEffectiveGains(
  prefs: AudioPreferences,
  options: { speech?: boolean } = {},
): EffectiveGains {
  const master = clamp01(prefs.masterVolume) * (prefs.muteAll ? 0 : 1);
  const speech = options.speech === true;
  return {
    master,
    music: master * clamp01(prefs.musicVolume) * (speech ? SPEECH_MUSIC_DUCK : 1),
    sfx: master * clamp01(prefs.sfxVolume),
    ambience: master * clamp01(prefs.ambienceVolume) * (speech ? SPEECH_LOOP_DUCK : 1),
    voice: master * clamp01(prefs.voiceVolume),
  };
}
