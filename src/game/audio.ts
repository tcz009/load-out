import cuesJson from './audio-data/cues.json';
import crewVoiceCuesJson from './audio-data/crew-voice-cues.json';
import shiftVoiceCuesJson from './audio-data/shift-voice-cues.json';
import priorityVoiceCuesJson from './audio-data/priority-voice-cues.json';
import operationsVoiceCuesJson from './audio-data/operations-voice-cues.json';
import reactionVoiceCuesJson from './audio-data/reaction-voice-cues.json';
import pyroVoiceCuesJson from './audio-data/pyro-voice-cues.json';
import soundsJson from './audio-data/sounds.json';
import tracksJson from './audio-data/tracks.json';
import { CREW_SPEAKER_CUES, GAFFER_SPEAKER, crewCue, type CrewSpeakerId } from './crew-speakers';
import { GAFFER_VOICE_CLIPS, GAFFER_VOICE_COUNT } from './voice-clips';
import {
  DEFAULT_AUDIO_PREFERENCES,
  isBanterFrequency,
  type AudioPreferences,
  type BanterFrequency,
} from './audio-preferences';
import {
  clamp01,
  computeEffectiveGains,
  mergeAudioPreferences,
  SPEECH_LOOP_DUCK,
  SPEECH_MUSIC_DUCK,
  type EffectiveGains,
} from './audio-settings';
import {
  createGafferDirector,
  filterEligibleByFamilyFriendly,
  type GafferCue,
  type GafferDirector,
} from './audio-director';
import {
  SEAM_BRIDGE_MS,
  bridgeDecodedMusic,
  joinPackUrl,
  packBase,
  musicTurnPasses,
  planMusicAttempts,
  planMusicTurn,
  resolveMusicCue,
  resolveMusicLoop,
  type MusicAttempt,
  type MusicCueInput,
  type MusicCueName,
  type MusicSourceKind,
  type MusicTrackRow,
} from './audio-music';
import {
  DEFAULT_MAX_YARD_BUFFERS,
  YardController,
  clampYardRate,
  clampYardVolume,
  type AmbienceOptions,
  type StopAllYardOptions,
  type YardDebugState,
  type YardFallbackLoop,
  type YardLoopHandle,
  type YardLoopOptions,
  type YardPlayOptions,
  type YardSoundRow,
} from './audio-yard';
import {
  DEFAULT_YARD_FALLBACKS,
  defaultYardFallback,
  type YardSynthLoopKind,
} from './audio-fallbacks';

export * from './audio-settings';
export * from './audio-director';
export * from './audio-music';
export * from './audio-yard';
export * from './audio-fallbacks';
export { DEFAULT_AUDIO_PREFERENCES };
export type { AudioPreferences, BanterFrequency };

export type SfxName =
  | 'click'
  | 'select'
  | 'place'
  | 'invalid'
  | 'rotate'
  | 'tip'
  | 'undo'
  | 'pickup'
  | 'strap'
  | 'horn'
  | 'doors'
  | 'tailLift'
  | 'wheels'
  | 'complete'
  | 'star'
  | 'rankUp'
  | 'tick'
  | 'drop';

/** Legacy shape kept for existing callers / imports. A strict subset of AudioPreferences. */
export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
}

export type MusicCue = MusicCueName;
export type LegacyMusicCue = 'bay' | 'forklift';

/**
 * Default mapping used by legacy `play(name)` so existing call sites get the
 * new yard samples without changes. Override with `setLegacySfxMapping()` or
 * the `legacySfxMapping` constructor option; `playYard(id)` covers all 77 ids.
 * Samples only replace the synth on success — a missing / failed decode runs
 * the original procedural sound instead.
 */
export const DEFAULT_LEGACY_SFX_MAP: Readonly<Partial<Record<SfxName, readonly string[]>>> = {
  place: ['kit.flight_case_1', 'kit.flight_case_2'],
  drop: ['kit.pallet_1', 'kit.pallet_2'],
  strap: ['kit.ratchet'],
  horn: ['machine.van_horn'],
  doors: ['kit.barn_doors'],
  tailLift: ['machine.tail_lift'],
  wheels: ['kit.castors_smooth'],
  // Timer/selection ticks are brief UI feedback, never a forklift alarm.
};

// ---------------------------------------------------------------------------
// Pack data — imported once at module evaluation, never fetched per call.
// ---------------------------------------------------------------------------

export const GAFFER_CUES: readonly GafferCue[] = cuesJson as unknown as GafferCue[];
/** Approved Jim takes for the seven Crew Workshop shifts (single-take events). */
export const CREW_GAFFER_CUES: readonly GafferCue[] = crewVoiceCuesJson as unknown as GafferCue[];
export const SHIFT_GAFFER_CUES: readonly GafferCue[] = shiftVoiceCuesJson as unknown as GafferCue[];
export const PRIORITY_GAFFER_CUES: readonly GafferCue[] = priorityVoiceCuesJson as unknown as GafferCue[];
export const OPERATIONS_GAFFER_CUES: readonly GafferCue[] = operationsVoiceCuesJson as unknown as GafferCue[];
export const REACTION_GAFFER_CUES: readonly GafferCue[] = reactionVoiceCuesJson as unknown as GafferCue[];
/** Jim on the comms for the Pyro Crew: made-up game cues only. */
export const PYRO_GAFFER_CUES: readonly GafferCue[] = pyroVoiceCuesJson as unknown as GafferCue[];
export const ALL_GAFFER_CUES: readonly GafferCue[] = [...GAFFER_CUES, ...CREW_GAFFER_CUES, ...SHIFT_GAFFER_CUES, ...PRIORITY_GAFFER_CUES, ...OPERATIONS_GAFFER_CUES, ...REACTION_GAFFER_CUES, ...PYRO_GAFFER_CUES];
export const YARD_SOUNDS: readonly YardSoundRow[] = soundsJson as unknown as YardSoundRow[];
export const MUSIC_TRACKS_PACK: readonly MusicTrackRow[] = tracksJson as unknown as MusicTrackRow[];

const GAFFER_CUE_BY_EVENT: ReadonlyMap<string, GafferCue> = new Map(ALL_GAFFER_CUES.map((cue) => [cue.event, cue]));
const GAFFER_CUE_EVENTS: readonly string[] = GAFFER_CUES.map((cue) => cue.event);

/** Jim's jokes, as opposed to anything he says about the work. */
const isGafferJoke = (event: string): boolean => ['banter', 'secret'].includes(GAFFER_CUE_BY_EVENT.get(event)?.category ?? '');
/** Alarms and countdowns the player has to hear: crew chat stops for them and leaves a gap after. */
const WARNING_YARD_SOUNDS: ReadonlySet<string> = new Set(['machine.reverse_beep', 'machine.van_horn', 'machine.artic_horn']);
const WARNING_SFX: ReadonlySet<SfxName> = new Set<SfxName>(['invalid', 'horn', 'tick']);
export const CREW_WARNING_GAP_SEC = 3;

const MUSIC_FADE_SEC = 0.48;
const MUSIC_TURN_FADE_SEC = 2.5;
const SYNTH_TRIM = 0.6;
const DEFAULT_VOICE_WATCHDOG_MS = 4000;

export const DEFAULT_MUSIC_CUE: MusicCueName = 'menu';

// ---------------------------------------------------------------------------
// Public voice types
// ---------------------------------------------------------------------------

/** Delivered to the subtitle / mouth / reaction layer. `take` is 0 (A) or 1 (B). */
export interface VoiceDelivery {
  event: string;
  caption: string;
  seconds: number;
  take: number;
  /** Manifest-relative file, e.g. `A/banter.tea.mp3`. */
  file: string;
  /** Absolute URL inside the local Gaffer pack (never a speech service). */
  url: string;
  category: string;
  optional: boolean;
  /** Who is talking. Only 'gaffer' may move Jim's mouth, face or hands. */
  speaker: VoiceSpeaker;
  /** False when voice playback is disabled and this is a text-only subtitle. */
  audible: boolean;
  /** True for `auditionGaffer()` deliveries; auditions never advance the director. */
  audition: boolean;
  /**
   * Updated in place to 'text-only' when the selected take cannot play.
   */
  fallback: VoiceFallbackKind;
  /** Reserved for diagnostics compatibility; gameplay never substitutes clips. */
  fallbackClip: string | null;
}

export type VoiceFallbackKind = 'none' | 'text-only';
/** Jim, or one of the crew in `crew-speakers.ts`. */
export type VoiceSpeaker = typeof GAFFER_SPEAKER | CrewSpeakerId;

/** Jim's playback clock + envelope for audio-driven lipsync (`getVoicePlaybackState()`). Idle while a crew member talks. */
export interface VoicePlaybackState {
  event: string | null;
  caption: string;
  /** Seconds, clamped 0..duration: audio.currentTime when audible, monotonic clock for text-only. */
  currentTime: number;
  /** Seconds: actual media duration when known, else the manifest take seconds. */
  duration: number;
  /** True while any cue is active (audible audio or text-only caption hold). */
  playing: boolean;
  /** True only while an HTMLAudioElement is driving the cue. */
  audible: boolean;
  /**
   * 0..1 smoothed speech envelope for lipsync. 1.0 is roughly loud speech.
   * With `source: 'analyser'` this is derived from the real RMS of the playing
   * voice (attack immediate, release 0.25 per call); with `source: 'timed'` it
   * is a deterministic caption-timed fallback, not measured audio.
   */
  amplitude: number;
  /** 0..1 raw linear RMS of the latest analyser window (0 unless source === 'analyser'). */
  rms: number;
  source: 'analyser' | 'timed' | 'none';
  /** Monotonic delivery token; pair with `event` to detect a stale cue. */
  token: number;
  audition: boolean;
  fallback: VoiceFallbackKind;
}

/** The same clock while one of the crew is heard, with who it is and the recording being played. */
export interface CrewPlaybackState extends VoicePlaybackState {
  speaker: CrewSpeakerId;
  url: string;
}

/** Read-only director schedule snapshot for the wiring scheduler. Seconds, monotonic clock. */
export interface BanterScheduleState {
  mode: BanterFrequency;
  now: number;
  busyUntil: number;
  /** Monotonic second from which the next optional joke may start (0 before the first optional). */
  nextJokeAt: number;
  previousEvent: string;
  /** Event -> monotonic second when it last started. */
  lastPlayedAt: Record<string, number>;
  /** True when now >= nextJokeAt (per-cue cooldown / same-optional rules still apply). */
  optionalAllowedNow: boolean;
}

export interface InterruptionDebugState {
  active: boolean;
  reason: 'none' | 'visibility' | 'pagehide' | 'context-state';
  hidden: boolean;
  waitingForGesture: boolean;
  stateChanges: number;
  suspends: number;
  resumes: number;
  resumeAttempts: number;
  resumeFailures: number;
  lastError: string | null;
  lastStateAt: number | null;
}

export interface MasterChainDebugState {
  limiter: boolean;
  ceiling: number;
  knee: number;
  highpassHz: number | null;
  curvePoints: number;
  routedTo: 'limiter' | 'direct';
}

/**
 * `setSpeechListener` contract:
 *  - called with the delivery synchronously when a cue starts (audible or text-only);
 *  - called with `null` exactly once when it ends, errors, is interrupted, or the page hides.
 */
export type SpeechListener = (delivery: VoiceDelivery | null) => void;

export interface VoiceRequestOptions {
  /** Overrides `settings.banterFrequency` for this call. `off` still disables everything. */
  mode?: BanterFrequency;
  /**
   * Interrupt the current cue and bypass busy / cooldown / joke-gap / no-repeat
   * rules. Still respects `off` and quiet-excludes-optional.
   */
  force?: boolean;
  /** A crew line that ends a job, so the spacing of crew chat does not hold it back. */
  ending?: boolean;
  /**
   * Overrides `settings.familyFriendly` for this call. `false` allows the five
   * `secret.*` cues after the wiring has gated them itself.
   */
  familyFriendly?: boolean;
}

export interface VoiceCounters {
  deliveries: number;
  ended: number;
  interrupted: number;
  errors: number;
  fallbacks: number;
  auditions: number;
}

export interface VoiceDebugState {
  /** True while a cue is audibly playing or a text-only subtitle timer is running. */
  active: boolean;
  /** True while the director's busy window or actual playback lock blocks a new Jim cue. Crew chat never does. */
  busy: boolean;
  playing: boolean;
  /** Who holds the floor, or null when nobody is talking. */
  speaker: VoiceSpeaker | null;
  currentEvent: string | null;
  currentCaption: string | null;
  currentTake: number | null;
  currentFile: string | null;
  textOnly: boolean;
  deliveries: number;
  ended: number;
  interrupted: number;
  errors: number;
  mode: BanterFrequency;
  lastEvent: string | null;
  busyUntil: number;
  familyFriendly: boolean;
  voiceEnabled: boolean;
  subtitles: boolean;
  lastError: string | null;
  /** Current fallback in use for the active cue ('none' normally). */
  fallback: VoiceFallbackKind;
  fallbackClip: string | null;
  fallbacks: number;
  audition: boolean;
  auditions: number;
  /** Director schedule readout (monotonic seconds; same clock as performance.now()/1000). */
  nextJokeAt: number;
  previousEvent: string;
  lastPlayedAt: Record<string, number>;
  /** Most recent fallback that actually ran (persists after the cue ends). */
  lastFallback: { event: string; kind: VoiceFallbackKind; clip: string | null } | null;
}

export interface MusicDebugState {
  /** Logical player state: a music source/timer is registered (may be suspended). */
  active: boolean;
  /** True only while the shared context is running and the page is visible. */
  audible: boolean;
  requestedCue: MusicCueName;
  playingCue: MusicCueName | null;
  source: MusicSourceKind | null;
  actualTrack: string | null;
  loading: boolean;
  loopStart: number | null;
  loopEnd: number | null;
  ducked: boolean;
  switches: number;
  failures: number;
  /** Current playback position in seconds inside the loop region (wraps to loopStart). */
  positionSec: number;
  /** Completed loop wraps since the last start/seek (0 during the first pass). */
  loopCount: number;
  /** Number of seekMusic() restarts. */
  seeks: number;
  /** Number of stopMusic() calls. */
  stops: number;
  /** Seam mitigation applied to the decoded loop buffer. */
  seamMode: 'bridge' | 'none';
  /** Seam bridge window in ms (last N ms of the loop body are morphed into the head sample). */
  seamCrossfadeMs: number;
  /** PCM cache only. The active track usually shares this storage. */
  cacheBytes?: number;
  cachedTracks?: number;
  pendingTracks?: number;
  fadingSources?: number;
  /** Effective loop period (loopEnd - loopStart); the seam bridge keeps the manifest loopEnd. */
  loopPeriodSec: number | null;
}

export interface AudioDebugState {
  unlocked: boolean;
  hidden: boolean;
  contextState: string | null;
  disposed: boolean;
  settings: AudioPreferences;
  /**
   * Effective gains including master, muteAll, the current speech duck and the
   * hidden-visibility mute (all zero while the page is hidden / suspended).
   */
  gains: EffectiveGains;
  /** Preferences-only effective gains: master × bus × (muteAll ? 0 : 1), no duck/visibility mute. */
  gainsBase: EffectiveGains;
  muted: boolean;
  speaking: boolean;
  /** True while the legacy GafferVoice path holds the speech duck. */
  voiceActive: boolean;
  /** True when an AudioContext exists and is not running (suspended/interrupted/blocked). */
  interrupted: boolean;
  /** True when the last resume/unlock attempt was rejected or left the context suspended. */
  resumeBlocked: boolean;
  interruption: InterruptionDebugState;
  master: MasterChainDebugState;
  active: {
    music: boolean;
    voice: boolean;
    yardLoops: number;
    ambience: boolean;
  };
  /**
   * What is actually audible right now: context running, page visible and the
   * source not interrupted. `active` stays true for music/loops across a
   * visibility suspend so `resumeForVisibility()` can continue them cleanly.
   */
  audible: {
    music: boolean;
    voice: boolean;
    yardLoops: number;
    ambience: boolean;
  };
  music: MusicDebugState;
  voice: VoiceDebugState;
  yard: YardDebugState;
  counters: {
    musicSwitches: number;
    musicFailures: number;
    voiceDeliveries: number;
    voiceEnded: number;
    voiceInterrupted: number;
    voiceErrors: number;
    yardPlays: number;
    yardFailures: number;
    yardFallbacks: number;
    sfxSynth: number;
    voiceFallbacks: number;
    voiceAuditions: number;
    musicSeeks: number;
    musicStops: number;
    stateChanges: number;
    resumeBlocks: number;
  };
}

export type LegacySfxMapping = Partial<Record<SfxName, string | readonly string[] | null>>;

export interface AudioEngineOptions {
  /** Base URL for resolving `audio/packs/...` (defaults to `document.baseURI`). */
  baseUrl?: string;
  /** Deterministic randomness for the voice director (tests). */
  random?: () => number;
  /** Monotonic clock in seconds for the voice director (tests). */
  clock?: () => number;
  /** Override the default SfxName -> yard sample mapping; null disables one entry. */
  legacySfxMapping?: LegacySfxMapping;
  /** When true (default) legacy `play(name)` uses mapped yard samples with synth fallback. */
  useYardSamplesForLegacy?: boolean;
  /** Max decoded music buffers kept in memory (default 1: only the current cue). */
  maxMusicBuffers?: number;
  /** Max decoded yard buffers kept in LRU cache (default 24). */
  maxYardBuffers?: number;
  /** Install `window.__loadoutAudioDebug` (default true in a browser). */
  installDebugGlobal?: boolean;
  debugGlobalKey?: string;
  /** Install engine-owned visibility/pagehide/pageshow listeners in browsers (default true). */
  autoLifecycle?: boolean;
}

const MUSIC_TRACKS_PACK_DATA: readonly MusicTrackRow[] = MUSIC_TRACKS_PACK;

function cloneDefaultLegacyMap(): Partial<Record<SfxName, readonly string[]>> {
  const copy: Partial<Record<SfxName, readonly string[]>> = {};
  for (const key of Object.keys(DEFAULT_LEGACY_SFX_MAP) as SfxName[]) {
    const value = DEFAULT_LEGACY_SFX_MAP[key];
    if (value) copy[key] = [...value];
  }
  return copy;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ChordBar {
  root: number;
  notes: [number, number, number];
}

const PROGRESSION: ChordBar[] = [
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [55, 59, 62] },
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [53, 57, 60] },
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [55, 59, 62] },
  { root: 41, notes: [53, 57, 60] },
  { root: 43, notes: [55, 59, 62] },
];

const BPM = 116;
const STEP_SECONDS = 60 / BPM / 4;

type VoiceEndReason = 'ended' | 'error' | 'interrupted';

// ---------------------------------------------------------------------------
// Master output chain: safe soft limiter + DC/rumble high-pass
// ---------------------------------------------------------------------------

/**
 * Soft-knee WaveShaper limiter constants (linear sample units).
 * Below the knee (0.65) the curve is exactly y = x (unity); above it the
 * curve smoothly saturates to 0.95. WaveShaperNode clamps its input to
 * [-1, 1], so even a summed worst case of 5 full-scale buses (all sliders at
 * 1.0: music + sfx one-shot + loop + ambience + voice) maps to <= 0.95 and
 * can never clip at the destination. 0.95 linear = -0.45 dBFS.
 */
export const MASTER_LIMIT = 0.95;
export const MASTER_KNEE = 0.65;
export const MASTER_HIGHPASS_HZ = 30;
export const LIMITER_CURVE_POINTS = 4097;

/** Pure soft-knee limiter transfer function (odd, monotonic, identity below the knee). */
export function softLimitSample(x: number): number {
  if (!Number.isFinite(x) || x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  if (a <= MASTER_KNEE) return x;
  if (a >= 1) return sign * MASTER_LIMIT;
  const p = (1 - MASTER_KNEE) / (MASTER_LIMIT - MASTER_KNEE);
  const u = (a - MASTER_KNEE) / (1 - MASTER_KNEE);
  return sign * (MASTER_KNEE + (MASTER_LIMIT - MASTER_KNEE) * (1 - Math.pow(1 - u, p)));
}

/** Build the WaveShaperNode curve (4097 points over input -1..1). */
export function buildLimiterCurve(points = LIMITER_CURVE_POINTS): Float32Array<ArrayBuffer> {
  const n = Math.max(257, Math.floor(points) | 1);
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i += 1) curve[i] = softLimitSample(-1 + (2 * i) / (n - 1));
  return curve;
}

/** Synth loop length for the procedural music fallback (8 bars of 16th notes at 116 BPM). */
const SYNTH_LOOP_SECONDS = PROGRESSION.length * 16 * STEP_SECONDS;

/** Synth loop lengths for procedural Yard loop fallbacks (seconds). */
const YARD_SYNTH_LOOP_SECONDS: Record<YardSynthLoopKind, number> = {
  'engine-diesel': 1.0,
  'engine-electric': 0.8,
  hydraulic: 1.0,
  castor: 0.6,
  chain: 0.75,
};

/** Raw linear RMS -> 0..1 lipsync amplitude scale (speech RMS ~0.1-0.3 at normal voice gain). */
export const VOICE_AMPLITUDE_GAIN = 3;

/**
 * Deterministic caption-timed envelope fallback (NOT measured audio). Used for
 * text-only cues or when no live AnalyserNode samples are available (e.g. a
 * browser without MediaElementAudioSourceNode). Syllable-ish 0..1 shape with
 * short fade-in/out so mouths still move plausibly with the caption.
 */
export function timedSpeechEnvelope(currentTime: number, duration: number): number {
  if (!(duration > 0)) return 0;
  const t = Math.min(duration, Math.max(0, currentTime));
  const fadeIn = Math.min(1, t / 0.08);
  const fadeOut = Math.min(1, Math.max(0, (duration - t) / 0.12));
  const syllable = 0.55 + 0.45 * Math.abs(Math.sin(t * 9.5 + Math.sin(t * 2.3) * 0.8));
  const phrase = 0.72 + 0.28 * Math.sin(t * 3.1 + 0.6);
  return clamp01(0.25 + 0.55 * syllable * phrase) * fadeIn * fadeOut;
}

/**
 * LOAD OUT audio director and mixer.
 *
 * Bus graph: { music, sfx -> loop, ambience } -> masterGain -> 30 Hz high-pass
 * -> soft-knee WaveShaper limiter (ceiling 0.95) -> destination. The single
 * voice HTMLAudioElement is routed through MediaElementAudioSourceNode ->
 * voiceGain (voiceVolume) -> AnalyserNode -> masterGain when the browser
 * supports it (falling back to element.volume = effective voice gain and a
 * caption-timed amp envelope otherwise). All new assets are loaded lazily from
 * `public/audio/packs/`; the old procedural synth, suno soundtrack and old
 * Gaffer clips remain as fallbacks. v2.3 adds graceful fallback chains,
 * audition/seek diagnostics, loop seam bridging, voice playback state and
 * interruption/resume status.
 */
export class AudioEngine {
  private readonly baseUrl: string;
  private readonly gafferBase: string;
  private readonly crewBase: string;
  private readonly clock: () => number;
  private readonly random: () => number;
  private readonly useYardSamplesForLegacy: boolean;
  private readonly maxMusicBuffers: number;
  private readonly autoLifecycle: boolean;
  private readonly yard: YardController;
  private readonly director: GafferDirector;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterHighpass: BiquadFilterNode | null = null;
  private masterLimiter: WaveShaperNode | null = null;
  private limiterCurve: Float32Array<ArrayBuffer> | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private loopGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private synthGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: AudioPreferences = { ...DEFAULT_AUDIO_PREFERENCES };
  private unlocked = false;
  private hiddenForVisibility = false;
  private disposed = false;
  private speechHolders = new Set<'legacy' | 'voice'>();

  // Lifecycle / interruption state
  private lifecycleBound = false;
  private boundVisibility: (() => void) | null = null;
  private boundPageHide: (() => void) | null = null;
  private boundPageShow: (() => void) | null = null;
  private boundStateChange: (() => void) | null = null;
  private contextListenerAttached = false;
  private interruptionReason: 'none' | 'visibility' | 'pagehide' | 'context-state' = 'none';
  private resumeBlocked = false;
  private interruptionStats = {
    stateChanges: 0,
    suspends: 0,
    resumes: 0,
    resumeAttempts: 0,
    resumeFailures: 0,
    lastError: null as string | null,
    lastStateAt: null as number | null,
  };

  // Music state
  private musicRequestedCue: MusicCueName = DEFAULT_MUSIC_CUE;
  private musicRecordedOnly = false;
  private musicPlayingCue: MusicCueName | null = null;
  private musicKind: MusicSourceKind | null = null;
  private musicActualTrack: string | null = null;
  private musicLoopStart: number | null = null;
  private musicLoopEnd: number | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicSourceGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicLoadStarted = false;
  /** How far each cue has got through its running order. */
  private musicTurn: Record<MusicCueName, number> = { menu: 0, loading: 0, timed: 0, doors: 0 };
  private musicTurnTimer: ReturnType<typeof setTimeout> | null = null;
  /** Stopped on purpose: a tap or coming back to the page leaves it off until setMusicCue() asks again. */
  private musicHeldOff = false;
  private musicLoading = false;
  private musicSerial = 0;
  private musicSwitchCount = 0;
  private musicFailureCount = 0;
  private musicSeekCount = 0;
  private musicStopCount = 0;
  private musicSeamMode: 'bridge' | 'none' = 'none';
  private musicCurrentAttempt: MusicAttempt | null = null;
  private musicCurrentBuffer: AudioBuffer | null = null;
  /** Context time at which the current source (or synth run) started. */
  private musicStartedAt = 0;
  /** Buffer offset (seconds in the loop region) the current pass started from. */
  private musicStartOffset = 0;
  private musicBufferCache = new Map<string, AudioBuffer>();
  private fadingMusic = new WeakSet<AudioBufferSourceNode>();
  private fadingCount = 0;
  private musicFetching = new Map<string, Promise<AudioBuffer>>();
  /** Decoded buffers that already have the seam bridge baked in (WeakSet: no retention). */
  private seamBridgedBuffers = new WeakSet<AudioBuffer>();

  // Synth state
  private nextStepTime = 0;
  private step = 0;

  // Voice state
  private speechListener: SpeechListener | null = null;
  private voiceAudio: HTMLAudioElement | null = null;
  /** True once a real tap has touched the voice player, so Safari lets it start by itself later. */
  private voiceReady = false;
  private voiceCleanup: (() => void) | null = null;
  // Voice is routed through WebAudio when available: element -> voiceGain (voiceVolume)
  // -> analyser (pass-through tap) -> masterGain -> highpass -> limiter -> destination.
  private voiceMediaSource: MediaElementAudioSourceNode | null = null;
  private voiceGain: GainNode | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceAnalyserData: Float32Array<ArrayBuffer> | null = null;
  private voiceAnalyserByte: Uint8Array<ArrayBuffer> | null = null;
  private voiceAnalyserFloat = false;
  private voiceRouted = false;
  private voiceSmoothedAmplitude = 0;
  private voiceAnalyserSeen = false;
  private voiceToken = 0;
  private voicePlaying = false;
  private voiceTextOnly = false;
  private voiceAudition = false;
  private voiceFallback: VoiceFallbackKind = 'none';
  private voiceFallbackClip: string | null = null;
  private voiceStartedAtClock = 0;
  private voiceCurrent: VoiceDelivery | null = null;
  private voiceTimer: ReturnType<typeof setTimeout> | null = null;
  private voiceWatchdog: ReturnType<typeof setTimeout> | null = null;
  private voiceLastError: string | null = null;
  private lastVoiceEvent: string | null = null;
  private lastVoiceFallback: { event: string; kind: VoiceFallbackKind; clip: string | null } | null = null;
  /** The crew keep their own clock, so their chat never uses up Jim's gaps or cooldowns. */
  private readonly crewDirector: GafferDirector;
  private lastWarningAt = Number.NEGATIVE_INFINITY;
  private voiceCounters: VoiceCounters = { deliveries: 0, ended: 0, interrupted: 0, errors: 0, fallbacks: 0, auditions: 0 };

  // Yard state
  private ambienceHeld = false;
  private desiredAmbience: { id: string; options: AmbienceOptions } | null = null;
  private synthLoopFallbacks = new Set<YardFallbackLoop>();

  // Legacy sfx + debug
  private legacySfxMap: Partial<Record<SfxName, readonly string[]>> = cloneDefaultLegacyMap();
  private legacyVariantCounter: Partial<Record<SfxName, number>> = {};
  private currentlyPlaying = new Set<SfxName>();
  private synthSfxCount = 0;
  private debugGlobalKey: string | null = null;
  private debugGlobalFn: (() => AudioDebugState) | null = null;

  constructor(options: AudioEngineOptions = {}) {
    const hasDocument = typeof document !== 'undefined' && typeof document.baseURI === 'string';
    const fallbackBase = 'http://localhost/';
    this.baseUrl = options.baseUrl ?? (hasDocument ? document.baseURI : fallbackBase);
    this.gafferBase = packBase(this.baseUrl, 'gaffer');
    this.crewBase = packBase(this.baseUrl, 'crew');
    const yardBase = packBase(this.baseUrl, 'yard');
    this.autoLifecycle = options.autoLifecycle !== false;
    this.clock =
      options.clock ??
      (() =>
        typeof performance !== 'undefined' && typeof performance.now === 'function'
          ? performance.now() / 1000
          : Date.now() / 1000);
    this.random = options.random ?? Math.random;
    this.useYardSamplesForLegacy = options.useYardSamplesForLegacy !== false;
    const maxMusic = options.maxMusicBuffers;
    this.maxMusicBuffers =
      typeof maxMusic === 'number' && Number.isFinite(maxMusic) ? Math.min(3, Math.max(1, Math.floor(maxMusic))) : 1;
    if (options.legacySfxMapping) this.applyLegacySfxMapping(options.legacySfxMapping);
    // Gameplay uses one edition throughout a session and across shifts.
    // The full manifest (including B) remains available for explicit auditions.
    this.director = createGafferDirector(ALL_GAFFER_CUES.map((cue) => ({ ...cue, takes: cue.takes.slice(0, 1) })), this.random);
    this.crewDirector = createGafferDirector(CREW_SPEAKER_CUES, this.random);
    this.yard = new YardController(
      {
        getContext: () => this.ctx,
        getOneShotBus: () => this.sfxGain,
        getLoopBus: () => this.loopGain,
        getAmbienceBus: () => this.ambienceGain,
        isHidden: () => this.hiddenForVisibility || this.disposed,
        playLegacyFallback: (sfx) => this.playSynthSfx(sfx as SfxName),
      },
      YARD_SOUNDS,
      yardBase,
      { maxBuffers: options.maxYardBuffers ?? DEFAULT_MAX_YARD_BUFFERS },
    );
    if (options.installDebugGlobal !== false && typeof window !== 'undefined') {
      this.installDebugGlobal(options.debugGlobalKey ?? '__loadoutAudioDebug');
    }
    this.bindLifecycle();
  }

  // -------------------------------------------------------------------------
  // Context lifecycle
  // -------------------------------------------------------------------------

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Engine-owned visibility/pagehide/pageshow listeners (idempotent with app handlers). */
  private bindLifecycle(): void {
    if (!this.autoLifecycle || this.lifecycleBound) return;
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    try {
      this.boundVisibility = () => {
        if (document.hidden) void this.suspendForVisibility('visibility');
        else void this.resumeForVisibility('visibility');
      };
      this.boundPageHide = () => {
        void this.suspendForVisibility('pagehide');
      };
      this.boundPageShow = () => {
        void this.resumeForVisibility('pageshow');
      };
      document.addEventListener('visibilitychange', this.boundVisibility);
      window.addEventListener('pagehide', this.boundPageHide);
      window.addEventListener('pageshow', this.boundPageShow);
      this.lifecycleBound = true;
    } catch {
      // ignore
    }
  }

  private unbindLifecycle(): void {
    if (!this.lifecycleBound) return;
    this.lifecycleBound = false;
    try {
      if (this.boundVisibility && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.boundVisibility);
      if (this.boundPageHide && typeof window !== 'undefined') window.removeEventListener('pagehide', this.boundPageHide);
      if (this.boundPageShow && typeof window !== 'undefined') window.removeEventListener('pageshow', this.boundPageShow);
    } catch {
      // ignore
    }
    this.boundVisibility = null;
    this.boundPageHide = null;
    this.boundPageShow = null;
  }

  private attachContextListeners(ctx: AudioContext): void {
    try {
      const target = ctx as unknown as { addEventListener?: (type: string, cb: () => void) => void };
      if (typeof target.addEventListener === 'function') {
        this.boundStateChange = () => this.onContextStateChange();
        target.addEventListener('statechange', this.boundStateChange);
        this.contextListenerAttached = true;
      }
    } catch {
      // ignore
    }
  }

  private detachContextListeners(ctx: AudioContext | null): void {
    if (!this.contextListenerAttached || !ctx || !this.boundStateChange) return;
    try {
      const target = ctx as unknown as { removeEventListener?: (type: string, cb: () => void) => void };
      target.removeEventListener?.('statechange', this.boundStateChange);
    } catch {
      // ignore
    }
    this.contextListenerAttached = false;
    this.boundStateChange = null;
  }

  /**
   * AudioContext `statechange` handler. Tracks OS/browser interruptions
   * (e.g. a phone call moving the context to 'interrupted'), interrupts voice
   * so no silent HTMLAudio cue keeps the lock/duck, and tries to resume when
   * the context returns or is suspended externally while visible.
   */
  private onContextStateChange(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const state = String(ctx.state);
    this.interruptionStats.stateChanges += 1;
    this.interruptionStats.lastStateAt = this.clock();
    if (state === 'running') {
      this.unlocked = !this.hiddenForVisibility && !this.disposed;
      this.resumeBlocked = false;
      this.interruptionReason = 'none';
      if (this.unlocked) this.onResumed();
      return;
    }
    this.unlocked = false;
    if (this.disposed || this.hiddenForVisibility) return;
    // External interruption while visible: release voice/caption/duck, then try to recover.
    this.interruptionReason = 'context-state';
    if (this.voicePlaying) this.finishVoice(this.voiceToken, 'interrupted');
    this.applyGains();
    void this.attemptResume('context-state');
  }

  private async attemptResume(reason: 'visibility' | 'pageshow' | 'context-state' | 'gesture'): Promise<boolean> {
    const ctx = this.ctx;
    if (!ctx || this.disposed || this.hiddenForVisibility) return false;
    let state = '';
    try {
      state = String(ctx.state);
    } catch {
      state = 'unknown';
    }
    if (state === 'running') {
      this.unlocked = true;
      this.resumeBlocked = false;
      this.interruptionReason = 'none';
      return true;
    }
    if (state === 'closed') return false;
    this.interruptionStats.resumeAttempts += 1;
    // A browser may leave resume() pending until the next user gesture; don't
    // wait forever — mark resumeBlocked and let unlock() (pointerdown) retry.
    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeout = new Promise<void>((resolve) => {
        resumeTimer = setTimeout(resolve, 1500);
        const maybeUnref = resumeTimer as unknown as { unref?: () => void };
        if (maybeUnref && typeof maybeUnref.unref === 'function') maybeUnref.unref();
      });
      await Promise.race([ctx.resume().then(() => undefined), timeout]);
      state = String(ctx.state);
      if (state === 'running') {
        this.unlocked = true;
        this.resumeBlocked = false;
        this.interruptionReason = 'none';
        return true;
      }
      this.unlocked = false;
      this.resumeBlocked = true;
      this.interruptionStats.resumeFailures += 1;
      this.interruptionStats.lastError = `${reason}: context still ${state} after resume()`;
      return false;
    } catch (error) {
      this.unlocked = false;
      this.resumeBlocked = true;
      this.interruptionStats.resumeFailures += 1;
      const message = error instanceof Error ? error.message : String(error);
      this.interruptionStats.lastError = `${reason}: ${message}`;
      return false;
    } finally {
      if (resumeTimer !== null) clearTimeout(resumeTimer);
    }
  }

  private onResumed(): void {
    if (this.hiddenForVisibility || this.disposed || !this.ctx) return;
    if (!this.musicHeldOff && this.musicPlayingCue !== this.musicRequestedCue && !this.musicLoading) void this.selectMusic();
    if (this.desiredAmbience && !this.ambienceHeld) this.yard.setAmbience(this.desiredAmbience.id, this.desiredAmbience.options);
  }

  /** Call from a real user gesture. Safe to call repeatedly; creates the single AudioContext once. */
  async unlock(): Promise<void> {
    if (this.disposed || this.hiddenForVisibility) return;
    if (!this.ctx) {
      const scope = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
      if (typeof Ctor !== 'function') return;
      let ctx: AudioContext;
      try {
        ctx = new Ctor();
      } catch {
        return;
      }
      try {
        this.ctx = ctx;
        this.attachContextListeners(ctx);
        this.masterGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain = ctx.createGain();
        this.loopGain = ctx.createGain();
        this.ambienceGain = ctx.createGain();
        this.synthGain = ctx.createGain();
        // Master chain: buses -> masterGain -> 30 Hz high-pass -> soft limiter -> destination.
        // If the optional nodes are unavailable, fall back to masterGain -> destination.
        let masterOut: AudioNode = ctx.destination;
        this.masterHighpass = null;
        this.masterLimiter = null;
        this.limiterCurve = null;
        try {
          if (typeof ctx.createBiquadFilter === 'function' && typeof ctx.createWaveShaper === 'function') {
            const highpass = ctx.createBiquadFilter();
            highpass.type = 'highpass';
            highpass.frequency.value = MASTER_HIGHPASS_HZ;
            highpass.Q.value = 0.7;
            const shaper = ctx.createWaveShaper();
            const curve = buildLimiterCurve();
            shaper.curve = curve;
            try {
              shaper.oversample = '2x';
            } catch {
              // optional
            }
            highpass.connect(shaper);
            shaper.connect(ctx.destination);
            this.masterHighpass = highpass;
            this.masterLimiter = shaper;
            this.limiterCurve = curve;
            masterOut = highpass;
          }
        } catch {
          this.masterHighpass = null;
          this.masterLimiter = null;
          this.limiterCurve = null;
          masterOut = ctx.destination;
        }
        this.masterGain.connect(masterOut);
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.loopGain.connect(this.sfxGain);
        this.ambienceGain.connect(this.masterGain);
        this.synthGain.connect(this.musicGain);
        this.applyGains(true);
        this.noiseBuffer = this.makeNoiseBuffer();
        if (this.voiceAudio) this.attachVoiceGraph(this.voiceAudio);
      } catch {
        try {
          this.detachContextListeners(ctx);
          if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
            const closed = ctx.close();
            if (closed && typeof (closed as Promise<void>).catch === 'function') void (closed as Promise<void>).catch(() => undefined);
          }
        } catch {
          // ignore
        }
        this.ctx = null;
        this.masterGain = null;
        this.masterHighpass = null;
        this.masterLimiter = null;
        this.limiterCurve = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.loopGain = null;
        this.ambienceGain = null;
        this.synthGain = null;
        return;
      }
      this.musicLoadStarted = true;
      if (!this.musicHeldOff) void this.selectMusic();
    }
    this.readyVoice();
    const resumed = await this.attemptResume('gesture');
    if (resumed) this.onResumed();
  }

  /**
   * Stop audio while the page is hidden. The shared context is suspended
   * (freezing music, loops, ambience and one-shot tails); the master bus is
   * also forced to 0 immediately so no sound can leak if suspend is slow or
   * refused; the HTMLAudio voice is interrupted explicitly (listener gets
   * null) because it is not governed by context.suspend().
   */
  async suspendForVisibility(reason: 'visibility' | 'pagehide' = 'visibility'): Promise<void> {
    if (this.disposed) return;
    this.hiddenForVisibility = true;
    this.interruptionReason = reason;
    this.interruptionStats.suspends += 1;
    if (this.voicePlaying) this.finishVoice(this.voiceToken, 'interrupted');
    this.unlocked = false;
    this.applyGains();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (String(ctx.state) === 'running') await ctx.suspend();
    } catch (error) {
      this.interruptionStats.lastError = error instanceof Error ? error.message : String(error);
      // The master bus is already ramped to 0 by applyGains(), so audio is still stopped.
    }
  }

  /** Resume after the page returns; music/loops continue from where they were paused. */
  async resumeForVisibility(reason: 'visibility' | 'pageshow' = 'visibility'): Promise<void> {
    if (!this.hiddenForVisibility) return;
    this.hiddenForVisibility = false;
    this.interruptionStats.resumes += 1;
    if (!this.ctx || this.disposed) return;
    // Immediate restore (cancels the visibility mute target scheduled while hidden);
    // the context may still be suspended, so this only takes audible effect on resume.
    this.applyGains(true);
    const resumed = await this.attemptResume(reason);
    if (resumed) this.onResumed();
  }

  /** Release every source, buffer and node. Idempotent; the engine is unusable afterwards. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unbindLifecycle();
    try {
      if (this.voicePlaying) this.finishVoice(this.voiceToken, 'interrupted');
    } catch {
      // ignore
    }
    this.musicSerial += 1;
    this.musicLoading = false;
    const ctx = this.ctx;
    if (ctx) {
      try {
        this.stopSynthMusic(0);
        this.fadeOutCurrentMusic(ctx.currentTime, 0.03);
      } catch {
        // ignore
      }
    } else {
      this.stopSynthMusic(0);
    }
    this.musicSource = null;
    this.musicSourceGain = null;
    this.musicPlayingCue = null;
    this.musicKind = null;
    this.musicActualTrack = null;
    this.musicLoopStart = null;
    this.musicLoopEnd = null;
    this.musicCurrentAttempt = null;
    this.musicCurrentBuffer = null;
    try {
      this.yard.dispose();
    } catch {
      // ignore
    }
    for (const loop of [...this.synthLoopFallbacks]) {
      try {
        loop.stop(0.02);
      } catch {
        // ignore
      }
    }
    this.synthLoopFallbacks.clear();
    if (this.voiceTimer !== null) {
      clearTimeout(this.voiceTimer);
      this.voiceTimer = null;
    }
    if (this.voiceWatchdog !== null) {
      clearTimeout(this.voiceWatchdog);
      this.voiceWatchdog = null;
    }
    try {
      this.voiceCleanup?.();
    } catch {
      // ignore
    }
    this.voiceCleanup = null;
    if (this.voiceAudio) {
      const audio = this.voiceAudio;
      this.voiceAudio = null;
      this.voiceReady = false;
      try {
        audio.pause();
        audio.removeAttribute('src');
        if (typeof audio.load === 'function') audio.load();
      } catch {
        // ignore
      }
    }
    this.voicePlaying = false;
    this.voiceTextOnly = false;
    this.voiceAudition = false;
    this.voiceCurrent = null;
    this.speechHolders.clear();
    for (const node of [this.voiceMediaSource, this.voiceGain, this.voiceAnalyser]) {
      try {
        node?.disconnect();
      } catch {
        // ignore
      }
    }
    this.voiceGain = null;
    this.voiceAnalyser = null;
    this.voiceAnalyserData = null;
    this.voiceAnalyserByte = null;
    this.voiceMediaSource = null;
    this.voiceRouted = false;
    for (const node of [
      this.musicGain,
      this.sfxGain,
      this.loopGain,
      this.ambienceGain,
      this.synthGain,
      this.masterGain,
      this.masterHighpass,
      this.masterLimiter,
    ]) {
      try {
        node?.disconnect();
      } catch {
        // ignore
      }
    }
    this.masterGain = null;
    this.masterHighpass = null;
    this.masterLimiter = null;
    this.limiterCurve = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.loopGain = null;
    this.ambienceGain = null;
    this.synthGain = null;
    this.noiseBuffer = null;
    this.musicBufferCache.clear();
    this.musicFetching.clear();
    this.fadingMusic = new WeakSet();
    this.fadingCount = 0;
    this.detachContextListeners(ctx);
    this.ctx = null;
    this.unlocked = false;
    this.hiddenForVisibility = false;
    this.resumeBlocked = false;
    this.desiredAmbience = null;
    const key = this.debugGlobalKey;
    const fn = this.debugGlobalFn;
    if (key && typeof window !== 'undefined') {
      try {
        const target = globalThis as unknown as Record<string, unknown>;
        if (target[key] === fn) delete target[key];
      } catch {
        // ignore
      }
    }
    this.debugGlobalKey = null;
    this.debugGlobalFn = null;
    if (ctx) {
      try {
        if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
          const result = ctx.close();
          if (result && typeof (result as Promise<void>).catch === 'function') void (result as Promise<void>).catch(() => undefined);
        }
      } catch {
        // ignore
      }
    }
  }

  // -------------------------------------------------------------------------
  // Settings and bus gains
  // -------------------------------------------------------------------------

  /** Merge a full AudioPreferences (or a legacy 3-volume object) onto the current settings. */
  setSettings(settings: Partial<AudioPreferences> | AudioSettings): void {
    if (!settings || typeof settings !== 'object') return;
    const previous = this.settings;
    this.settings = mergeAudioPreferences(this.settings, settings as Partial<AudioPreferences>);
    // Off / voice disabled are hard gates for normal deliveries: stop a cue in flight.
    // Auditions bypass the gates, so they are not cut off here.
    if (!this.voiceAudition && this.voicePlaying) {
      const voiceOff = previous.voiceEnabled && !this.settings.voiceEnabled;
      const banterOff = previous.banterFrequency !== 'off' && this.settings.banterFrequency === 'off';
      if (voiceOff || banterOff) this.stopVoice();
    }
    this.applyGains();
  }

  getSettings(): AudioPreferences {
    return { ...this.settings };
  }

  /**
   * Raw bus node for wiring-owned WebAudio nodes (for example the Forklift
   * Frenzy engine oscillator): connect to `'sfx'` for the machinery bus that
   * obeys master/sfx/mute, or `'loop'` to also get the -6 dB speech duck.
   * Returns null before unlock() creates the shared context. Never connect to
   * `context.destination` directly or master/mute/duck will be bypassed.
   */
  getBusNode(bus: 'music' | 'sfx' | 'loop' | 'ambience'): GainNode | null {
    switch (bus) {
      case 'music':
        return this.musicGain;
      case 'sfx':
        return this.sfxGain;
      case 'loop':
        return this.loopGain;
      case 'ambience':
        return this.ambienceGain;
      default:
        return null;
    }
  }

  private applyGains(immediate = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const prefs = this.settings;
    const speaking = this.speechHolders.size > 0;
    // While hidden the master bus is forced to 0 in addition to context.suspend(),
    // so even a slow/refused suspend cannot leak audio out of the page.
    const master = clamp01(prefs.masterVolume) * (prefs.muteAll ? 0 : 1) * (this.hiddenForVisibility ? 0 : 1);
    const set = (node: GainNode | null, target: number, tcDown: number, tcUp: number): void => {
      if (!node) return;
      try {
        const param = node.gain;
        if (immediate) {
          param.cancelScheduledValues(t);
          param.setValueAtTime(target, t);
        } else {
          param.setTargetAtTime(target, t, target < param.value ? tcDown : tcUp);
        }
      } catch {
        try {
          node.gain.value = target;
        } catch {
          // ignore
        }
      }
    };
    set(this.masterGain, master, 0.02, 0.05);
    set(this.musicGain, clamp01(prefs.musicVolume) * (speaking ? SPEECH_MUSIC_DUCK : 1), 0.045, 0.16);
    set(this.sfxGain, clamp01(prefs.sfxVolume), 0.02, 0.04);
    set(this.loopGain, speaking ? SPEECH_LOOP_DUCK : 1, 0.06, 0.18);
    set(this.ambienceGain, clamp01(prefs.ambienceVolume) * (speaking ? SPEECH_LOOP_DUCK : 1), 0.06, 0.18);
    // Voice bus gain (only used when the voice element is routed through WebAudio;
    // element.volume carries the full effective gain in the direct fallback path).
    if (this.voiceGain) set(this.voiceGain, clamp01(prefs.voiceVolume), 0.02, 0.04);
    this.applyVoiceVolume();
  }

  private applyVoiceVolume(): void {
    if (!this.voiceAudio) return;
    try {
      this.voiceAudio.volume = this.voiceRouted ? 1 : clamp01(computeEffectiveGains(this.settings).voice);
    } catch {
      // ignore
    }
  }

  private makeNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    try {
      const length = Math.floor(this.ctx.sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      return buffer;
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Music (new pack primary, old suno + synth fallback)
  // -------------------------------------------------------------------------

  /**
   * Accepts new names ('menu' | 'loading' | 'timed') and legacy names
   * ('bay' -> loading, 'forklift' -> menu). Loads only the requested cue.
   */
  setMusicCue(cue: MusicCueInput, options: {recordedOnly?:boolean} = {}): void {
    if (this.disposed) return;
    const next = resolveMusicCue(cue);
    this.musicRecordedOnly=options.recordedOnly===true;
    this.musicHeldOff = false;
    if (next === this.musicRequestedCue) {
      if (
        this.musicLoadStarted &&
        !this.hiddenForVisibility &&
        this.musicKind === null &&
        !this.musicLoading &&
        this.musicPlayingCue !== next
      ) {
        void this.selectMusic();
      }
      return;
    }
    this.musicRequestedCue = next;
    if (this.musicLoadStarted && !this.hiddenForVisibility) void this.selectMusic();
  }

  getMusicCue(): MusicCueName {
    return this.musicRequestedCue;
  }

  /**
   * Fade out and stop the current pack/legacy/synth music. `requestedCue` is
   * left unchanged, so a later `setMusicCue(cue)` (even with the same name) or
   * `seekMusic()`-checked flow can restart it. In-flight decodes are invalidated.
   */
  stopMusic(fadeSec = 0.35): void {
    if (this.disposed) return;
    this.musicHeldOff = true;
    this.musicSerial += 1;
    this.musicLoading = false;
    const fade = Number.isFinite(fadeSec) ? Math.min(5, Math.max(0, fadeSec)) : 0.35;
    const ctx = this.ctx;
    if (ctx) {
      try {
        const now = ctx.currentTime;
        this.fadeOutCurrentMusic(now, fade);
        this.stopSynthMusic(Math.max(0.02, fade));
      } catch {
        // ignore
      }
    } else {
      this.stopSynthMusic(0);
    }
    this.musicSource = null;
    this.musicSourceGain = null;
    this.musicPlayingCue = null;
    this.musicKind = null;
    this.musicActualTrack = null;
    this.musicLoopStart = null;
    this.musicLoopEnd = null;
    this.musicCurrentAttempt = null;
    this.musicCurrentBuffer = null;
    this.musicSeamMode = 'none';
    this.musicStartedAt = 0;
    this.musicStartOffset = 0;
    this.musicStopCount += 1;
  }

  /**
   * Diagnostics / loop-seam support: restart the current cue at `positionSec`
   * (seconds inside the buffered loop, clamped to [loopStart, loopEnd - 0.02],
   * default 0) without refetching or re-decoding. Uses a 30 ms fade between the
   * old and new source; resets loopCount to 0. Returns false when no music is
   * live, while a cue is loading, while hidden, or after dispose().
   */
  seekMusic(positionSec = 0): boolean {
    if (this.disposed || !this.ctx || this.hiddenForVisibility) return false;
    const ctx = this.ctx;
    try {
      if (this.musicKind === 'synth') {
        if (this.musicTimer === null) return false;
        const target = this.clampMusicSeek(positionSec, 0, SYNTH_LOOP_SECONDS);
        this.stopSynthMusic(0.02);
        this.startSynthMusic(target);
        this.musicSeekCount += 1;
        return true;
      }
      if (!this.musicCurrentAttempt || !this.musicCurrentBuffer || !this.musicSource) return false;
      const loopStart = this.musicLoopStart ?? 0;
      const loopEnd = this.musicLoopEnd ?? (this.musicCurrentBuffer.duration || 0);
      if (!(loopEnd > loopStart)) return false;
      const target = this.clampMusicSeek(positionSec, loopStart, loopEnd);
      this.playMusicAttempt(this.musicCurrentAttempt, this.musicCurrentBuffer, {
        startOffset: target,
        fade: 0.03,
        countAsSwitch: false,
      });
      this.musicSeekCount += 1;
      return this.musicKind !== null;
    } catch {
      return false;
    }
  }

  private clampMusicSeek(positionSec: number, loopStart: number, loopEnd: number): number {
    const upper = Math.max(loopStart, loopEnd - 0.02);
    if (!Number.isFinite(positionSec)) return loopStart;
    return Math.min(upper, Math.max(loopStart, positionSec));
  }

  /**
   * Current loop position (seconds inside [loopStart, loopEnd]) and the number
   * of completed wraps since the last start/seek. For the synth fallback the
   * loop length is 8 bars at 116 BPM; for buffer cues it is loopEnd-loopStart.
   */
  private musicPositionInfo(): { positionSec: number; loopCount: number } {
    const ctx = this.ctx;
    if (!ctx || this.disposed) return { positionSec: 0, loopCount: 0 };
    const now = ctx.currentTime;
    if (this.musicKind === 'synth') {
      if (this.musicTimer === null) return { positionSec: 0, loopCount: 0 };
      const elapsed = Math.max(0, now - this.musicStartedAt);
      const total = SYNTH_LOOP_SECONDS;
      const absolute = this.musicStartOffset + elapsed;
      if (absolute < total) return { positionSec: absolute, loopCount: 0 };
      return { positionSec: absolute % total, loopCount: Math.floor(absolute / total) };
    }
    if (!this.musicSource) return { positionSec: 0, loopCount: 0 };
    const loopStart = this.musicLoopStart ?? 0;
    const loopEnd = this.musicLoopEnd ?? 0;
    if (!(loopEnd > loopStart)) return { positionSec: 0, loopCount: 0 };
    const elapsed = Math.max(0, now - this.musicStartedAt);
    const absolute = this.musicStartOffset + elapsed;
    if (absolute < loopEnd) return { positionSec: Math.max(loopStart, absolute), loopCount: 0 };
    const length = loopEnd - loopStart;
    const after = absolute - loopEnd;
    return { positionSec: loopStart + (after % length), loopCount: 1 + Math.floor(after / length) };
  }

  /** Wait for the current track to finish its turn, then bring on the next one. */
  private armMusicTurn(atLeastSec = 1): void {
    this.clearMusicTurn();
    const ctx = this.ctx;
    const start = this.musicLoopStart ?? 0;
    const end = this.musicLoopEnd ?? 0;
    if (!ctx || this.disposed || !this.musicSource || !(end > start)) return;
    // The audio clock stands still while the game is paused or hidden, so it is read again on waking.
    const length = end - start;
    const due = this.musicStartedAt + end - this.musicStartOffset + (musicTurnPasses(length) - 1) * length;
    const left = due - MUSIC_TURN_FADE_SEC - ctx.currentTime;
    const timer = setTimeout(() => {
      this.musicTurnTimer = null;
      if (left > 0.1 || this.hiddenForVisibility || this.musicLoading || this.settings.musicVolume <= 0.0001) this.armMusicTurn();
      else void this.nextMusic();
    }, Math.max(atLeastSec, left) * 1000);
    (timer as unknown as { unref?: () => void }).unref?.();
    this.musicTurnTimer = timer;
  }

  private clearMusicTurn(): void {
    if (this.musicTurnTimer !== null) clearTimeout(this.musicTurnTimer);
    this.musicTurnTimer = null;
  }

  private async nextMusic(): Promise<void> {
    const ctx = this.ctx;
    const cue = this.musicPlayingCue;
    if (!ctx || !cue || cue !== this.musicRequestedCue) return;
    const serial = ++this.musicSerial;
    this.musicLoading = true;
    this.musicTurn[cue] += 1;
    const attempt = planMusicTurn(cue, this.musicTurn[cue], MUSIC_TRACKS_PACK_DATA, this.baseUrl)
      ?? planMusicAttempts(cue, MUSIC_TRACKS_PACK_DATA, this.baseUrl)[0];
    const buffer = attempt ? await this.loadMusicBuffer(attempt, ctx) : null;
    if (serial !== this.musicSerial || this.disposed || this.ctx !== ctx) return;
    this.musicLoading = false;
    // Nothing came down, or the page went away: the tune already playing carries on, and no signal is not hammered.
    if (!attempt || !buffer || this.hiddenForVisibility) {
      this.armMusicTurn(30);
      return;
    }
    this.keepMusicBuffer(attempt.url, buffer);
    this.playMusicAttempt(attempt, buffer, { fade: MUSIC_TURN_FADE_SEC });
  }

  private keepMusicBuffer(url: string, buffer: AudioBuffer): void {
    this.musicBufferCache.delete(url);
    this.musicBufferCache.set(url, buffer);
    while (this.musicBufferCache.size > this.maxMusicBuffers) {
      const oldest = this.musicBufferCache.keys().next().value;
      if (oldest === undefined) break;
      this.musicBufferCache.delete(oldest);
    }
  }

  private async selectMusic(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.disposed || !this.musicLoadStarted) return;
    const cue = this.musicRequestedCue;
    if (this.hiddenForVisibility) return;
    // Returning to the still-playing track must cancel a pending switch too.
    const serial = ++this.musicSerial;
    if (this.musicPlayingCue === cue) {
      this.musicLoading = false;
      return;
    }
    this.musicLoading = true;
    const attempts = planMusicAttempts(cue, MUSIC_TRACKS_PACK_DATA, this.baseUrl);
    const turn = planMusicTurn(cue, this.musicTurn[cue], MUSIC_TRACKS_PACK_DATA, this.baseUrl);
    if (turn) attempts.unshift(turn);
    let chosen: { attempt: MusicAttempt; buffer: AudioBuffer } | null = null;
    for (const attempt of attempts) {
      if (serial !== this.musicSerial || this.disposed || this.ctx !== ctx) return;
      const buffer = await this.loadMusicBuffer(attempt, ctx);
      if (serial !== this.musicSerial || this.disposed || this.ctx !== ctx) return;
      if (buffer) {
        chosen = { attempt, buffer };
        break;
      }
      this.musicFailureCount += 1;
    }
    if (serial !== this.musicSerial || this.disposed || this.ctx !== ctx) return;
    this.musicLoading = false;
    if (this.hiddenForVisibility) return;
    if (this.musicPlayingCue === cue) return;
    if (!chosen) {
      if(this.musicRecordedOnly){this.stopMusic();this.musicHeldOff=false;return;}
      // Every supplied and legacy file failed: keep the procedural soundtrack.
      this.startSynthForCue(cue);
      return;
    }
    // Only the winning selection may evict a cached track.
    this.keepMusicBuffer(chosen.attempt.url, chosen.buffer);
    // The tune wanted is already on: let it run, do not start it again over itself.
    if (this.musicSource && this.musicActualTrack === chosen.attempt.file) {
      this.musicPlayingCue = cue;
      this.armMusicTurn();
      return;
    }
    // Into the show and back out of it is one blend, not a cut.
    const blend = cue === 'doors' || this.musicPlayingCue === 'doors';
    this.playMusicAttempt(chosen.attempt, chosen.buffer, blend ? { fade: MUSIC_TURN_FADE_SEC } : {});
  }

  private async loadMusicBuffer(attempt: MusicAttempt, ctx: AudioContext): Promise<AudioBuffer | null> {
    const key = attempt.url;
    const cached = this.musicBufferCache.get(key);
    if (cached) return cached;
    const inflight = this.musicFetching.get(key);
    if (inflight) {
      try {
        return await inflight;
      } catch {
        return null;
      }
    }
    const task = (async (): Promise<AudioBuffer> => {
      const response = await fetch(key);
      if (!response || response.ok === false) {
        throw new Error(`HTTP ${response ? response.status : 'error'} for ${attempt.file}`);
      }
      const bytes = await response.arrayBuffer();
      if (this.disposed || this.ctx !== ctx) throw new Error('Music context closed');
      const decoded = await ctx.decodeAudioData(bytes);
      if (!decoded || typeof decoded.duration !== 'number' || !(decoded.duration > 0)) {
        throw new Error(`Invalid decoded music buffer for ${attempt.file}`);
      }
      // This decode is still private. Bridge once before sharing the promise result.
      if (attempt.loopEnd !== null && attempt.loopStart === 0) {
        try {
          if (bridgeDecodedMusic(decoded, attempt.loopEnd)) this.seamBridgedBuffers.add(decoded);
        } catch {
          // A context without readable channel views can still play the original.
        }
      }
      return decoded;
    })();
    this.musicFetching.set(key, task);
    const clear = (): void => {
      if (this.musicFetching.get(key) === task) this.musicFetching.delete(key);
    };
    void task.then(clear, clear);
    try {
      return await task;
    } catch {
      return null;
    }
  }

  private playMusicAttempt(
    attempt: MusicAttempt,
    buffer: AudioBuffer,
    options: { startOffset?: number; fade?: number; countAsSwitch?: boolean } = {},
  ): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus || this.disposed) return;
    const now = ctx.currentTime;
    // Match the old trimmed buffer's duration even when the manifest ends
    // between samples. The decoded padding stays outside the playback loop.
    const duration = this.seamBridgedBuffers.has(buffer) && attempt.loopEnd !== null
      ? Math.min(buffer.length, Math.round(attempt.loopEnd * buffer.sampleRate)) / buffer.sampleRate
      : buffer.duration;
    const loop = resolveMusicLoop(attempt, duration);
    const rawOffset = typeof options.startOffset === 'number' && Number.isFinite(options.startOffset) ? options.startOffset : 0;
    const startOffset = Math.min(loop.loopEnd - 0.01, Math.max(loop.loopStart, rawOffset));
    const fade = typeof options.fade === 'number' && Number.isFinite(options.fade) ? Math.max(0.005, options.fade) : MUSIC_FADE_SEC;
    const countAsSwitch = options.countAsSwitch !== false;
    let source: AudioBufferSourceNode;
    let fader: GainNode;
    try {
      source = ctx.createBufferSource();
      fader = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      try {
        source.loopStart = loop.loopStart;
        source.loopEnd = loop.loopEnd;
      } catch {
        // loop points are optional on minimal contexts
      }
      source.connect(fader);
      fader.connect(bus);
      fader.gain.setValueAtTime(0, now);
      fader.gain.linearRampToValueAtTime(attempt.level ?? 1, now + fade);
    } catch {
      this.startSynthForCue(attempt.logicalCue);
      return;
    }
    source.onended = () => {
      if (this.fadingMusic.delete(source)) this.fadingCount -= 1;
      try {
        source.disconnect();
        fader.disconnect();
      } catch {
        // ignore
      }
    };
    try {
      // Starting at a later offset inside the loop region: pass offset to start().
      if (startOffset > 0) source.start(now, startOffset);
      else source.start(now);
    } catch {
      try {
        source.disconnect();
        fader.disconnect();
      } catch {
        // ignore
      }
      this.startSynthForCue(attempt.logicalCue);
      return;
    }
    this.stopSynthMusic();
    this.fadeOutCurrentMusic(now, fade);
    this.musicSource = source;
    this.musicSourceGain = fader;
    this.musicPlayingCue = attempt.logicalCue;
    this.musicKind = attempt.kind;
    this.musicActualTrack = attempt.file;
    this.musicLoopStart = loop.loopStart;
    this.musicLoopEnd = loop.loopEnd;
    this.musicCurrentAttempt = attempt;
    this.musicCurrentBuffer = buffer;
    this.musicSeamMode = this.seamBridgedBuffers.has(buffer) ? 'bridge' : 'none';
    this.musicStartedAt = now;
    this.musicStartOffset = startOffset;
    if (countAsSwitch) this.musicSwitchCount += 1;
    this.armMusicTurn();
  }

  /** Fade out and stop the current buffer source (never the synth). */
  private fadeOutCurrentMusic(now: number, fade: number): void {
    this.clearMusicTurn();
    const src = this.musicSource;
    const g = this.musicSourceGain;
    this.musicSource = null;
    this.musicSourceGain = null;
    if (!src || !g) return;
    try {
      const level = g.gain;
      if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(now);
      else {
        const current = level.value;
        level.cancelScheduledValues(now);
        level.setValueAtTime(current, now);
      }
      level.linearRampToValueAtTime(0, now + fade);
      this.fadingMusic.add(src);
      this.fadingCount += 1;
      src.stop(now + fade + 0.02);
    } catch {
      if (this.fadingMusic.delete(src)) this.fadingCount -= 1;
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    }
  }

  private startSynthForCue(cue: MusicCueName): void {
    const ctx = this.ctx;
    if (!ctx || this.disposed) return;
    if (this.musicKind === 'synth' && this.musicTimer !== null) {
      this.musicPlayingCue = cue;
      return;
    }
    this.fadeOutCurrentMusic(ctx.currentTime, 0.2);
    this.stopSynthMusic(0.02);
    this.startSynthMusic();
    this.musicPlayingCue = cue;
    this.musicKind = 'synth';
    this.musicActualTrack = null;
    this.musicLoopStart = null;
    this.musicLoopEnd = null;
    this.musicCurrentAttempt = null;
    this.musicCurrentBuffer = null;
    this.musicSeamMode = 'none';
    this.musicSwitchCount += 1;
  }

  /**
   * Start/reschedule the procedural 116 BPM synth. With `fromOffsetSec` the
   * playhead resumes at that position in the 8-bar loop (used by seekMusic);
   * otherwise it starts from step 0 with the usual 120 ms scheduling lead.
   */
  private startSynthMusic(fromOffsetSec?: number): void {
    if (!this.ctx || !this.musicGain || !this.synthGain || this.musicTimer !== null) return;
    const ctx = this.ctx;
    try {
      this.synthGain.gain.cancelScheduledValues(ctx.currentTime);
      this.synthGain.gain.setValueAtTime(SYNTH_TRIM, ctx.currentTime);
    } catch {
      // ignore
    }
    const totalSteps = PROGRESSION.length * 16;
    if (typeof fromOffsetSec === 'number' && Number.isFinite(fromOffsetSec) && fromOffsetSec > 0) {
      const offset = ((fromOffsetSec % SYNTH_LOOP_SECONDS) + SYNTH_LOOP_SECONDS) % SYNTH_LOOP_SECONDS;
      this.step = Math.floor(offset / STEP_SECONDS) % totalSteps;
      this.nextStepTime = ctx.currentTime + 0.02;
      this.musicStartOffset = offset;
    } else {
      this.step = 0;
      this.nextStepTime = ctx.currentTime + 0.12;
      this.musicStartOffset = 0;
    }
    this.musicStartedAt = this.nextStepTime;
    this.musicTimer = globalThis.setInterval(() => this.scheduler(), 55);
    const maybeTimer = this.musicTimer as unknown as { unref?: () => void };
    if (maybeTimer && typeof maybeTimer.unref === 'function') maybeTimer.unref();
  }

  private stopSynthMusic(fade = 0.04): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    const ctx = this.ctx;
    const synth = this.synthGain;
    if (ctx && synth && fade > 0) {
      try {
        synth.gain.cancelScheduledValues(ctx.currentTime);
        synth.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.01, fade));
      } catch {
        // ignore
      }
    }
    this.nextStepTime = 0;
  }

  private scheduler(): void {
    if (!this.ctx || !this.musicGain || !this.synthGain || this.hiddenForVisibility || this.disposed) return;
    if (this.musicKind !== 'synth') return;
    while (this.nextStepTime < this.ctx.currentTime + 0.14 && this.nextStepTime > 0) {
      this.scheduleMusicStep(this.step, this.nextStepTime);
      this.nextStepTime += STEP_SECONDS;
      this.step = (this.step + 1) % (PROGRESSION.length * 16);
    }
    if (this.nextStepTime > 0 && this.nextStepTime < this.ctx.currentTime - 0.3) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  private scheduleMusicStep(step: number, t: number): void {
    if (!this.ctx || !this.synthGain || this.settings.musicVolume <= 0.0001) return;
    const bar = Math.floor(step / 16) % PROGRESSION.length;
    const s = step % 16;
    const chord = PROGRESSION[bar];

    if ([0, 4, 8, 12].includes(s)) this.kick(t, 0.48);
    if ([4, 12].includes(s)) this.snare(t, 0.2);
    if (s % 2 === 0) this.hat(t, s === 14 ? 0.085 : 0.045, s === 14);
    if (s === 15) this.hat(t, 0.035, true);

    const bassHits: Record<number, number> = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 12, 14: 7 };
    if (bassHits[s] !== undefined) this.bass(t, midiToHz(chord.root + bassHits[s]), 0.16, 0.16);

    const arpPattern = [0, 1, 2, 1, 0, 1, 2, 1];
    if (s % 2 === 0) {
      const note = chord.notes[arpPattern[s / 2]] + 12;
      this.pluck(t, midiToHz(note), 0.24, 0.036);
    }
    if (s === 0 && bar % 2 === 0) this.pluck(t + 0.03, midiToHz(chord.notes[2] + 24), 0.32, 0.018);
  }

  private kick(t: number, volume: number): void {
    if (!this.ctx || !this.synthGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g).connect(this.synthGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  private snare(t: number, volume: number): void {
    if (!this.ctx || !this.synthGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1700;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(filter).connect(g).connect(this.synthGain);
    src.start(t);
    src.stop(t + 0.18);
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, t);
    og.gain.setValueAtTime(volume * 0.45, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(og).connect(this.synthGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** A whoosh for the stage flames, on the effects bus. */
  flameBurst(seconds: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + seconds + 0.02);
  }

  private hat(t: number, volume: number, open = false): void {
    if (!this.ctx || !this.synthGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.4;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? 0.16 : 0.045));
    src.connect(filter).connect(g).connect(this.synthGain);
    src.start(t);
    src.stop(t + (open ? 0.18 : 0.06));
  }

  private bass(t: number, hz: number, duration: number, volume: number): void {
    if (!this.ctx || !this.synthGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(460, t);
    filter.frequency.exponentialRampToValueAtTime(230, t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(filter).connect(g).connect(this.synthGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private pluck(t: number, hz: number, duration: number, volume: number): void {
    if (!this.ctx || !this.synthGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(hz * 2, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const high = this.ctx.createGain();
    high.gain.value = 0.22;
    osc.connect(g);
    osc2.connect(high).connect(g);
    g.connect(this.synthGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + duration + 0.02);
    osc2.stop(t + duration + 0.02);
  }

  // -------------------------------------------------------------------------
  // Speech ducking (single shared ducker)
  // -------------------------------------------------------------------------

  /**
   * Legacy hook used by `GafferVoice`'s onAudible callback. Shares the same
   * single duck state as the new voice director, so two duckers can never stack.
   */
  setVoiceActive(active: boolean): void {
    if (active) this.hushCrew();
    if (active) this.speechHolders.add('legacy');
    else this.speechHolders.delete('legacy');
    this.applyGains();
  }

  /** True while anyone is talking, so a job can keep its loud contacts under Jim. */
  get speaking(): boolean {
    return this.speechHolders.size > 0;
  }

  // -------------------------------------------------------------------------
  // Gaffer voice director
  // -------------------------------------------------------------------------

  setSpeechListener(listener: SpeechListener | null): void {
    this.speechListener = typeof listener === 'function' ? listener : null;
  }

  private fireSpeech(delivery: VoiceDelivery | null): void {
    const listener = this.speechListener;
    if (!listener) return;
    try {
      listener(delivery);
    } catch {
      // A listener error must never break audio state.
    }
  }

  getVoiceEvents(): string[] {
    return [...GAFFER_CUE_EVENTS];
  }

  getVoiceCues(): readonly GafferCue[] {
    return GAFFER_CUES;
  }

  hasVoiceCue(event: string): boolean {
    return typeof event === 'string' && (GAFFER_CUE_BY_EVENT.has(event) || crewCue(event) !== undefined);
  }

  /**
   * Read-only director schedule snapshot for the wiring scheduler.
   * `nextJokeAt`, `busyUntil` and `lastPlayedAt` values are monotonic seconds on
   * the same clock as `performance.now() / 1000` (the engine clock option in
   * tests). `optionalAllowedNow` only means `now >= nextJokeAt`; per-cue
   * cooldowns and the no-same-optional rule are still applied by requestVoice.
   */
  getBanterSchedule(): BanterScheduleState {
    const now = this.clock();
    return {
      mode: this.settings.banterFrequency,
      now,
      busyUntil: this.director.busyUntil,
      nextJokeAt: this.director.nextJokeAt,
      previousEvent: this.director.previousEvent,
      lastPlayedAt: Object.fromEntries(this.director.lastPlayedAt),
      optionalAllowedNow: now >= this.director.nextJokeAt,
    };
  }

  /**
   * Ask the director whether one of the currently-eligible cues should play.
   * The wiring layer owns gameplay gating: pass only cue ids that match the
   * actual state (and for hints, only when the HUD/controls justify them), and
   * check `hasVoiceCue()` / `getVoiceEvents()` when mapping game events.
   *
   * Returns null (without consuming any director state) when:
   *  - disposed or the page is hidden;
   *  - mode is `off` (including `options.mode` / `settings.banterFrequency`);
   *  - `voiceEnabled === false` AND `subtitles === false` (nothing to show/hear);
   *  - the director's busy window is active, or the real audio element is still
   *    playing, or every eligible cue is filtered out / on cooldown (unless
   *    `force` bypasses the busy, cooldown, joke-gap and no-repeat rules);
   *  - all eligible cues are optional and the effective mode is `quiet`, or
   *    they are `secret.*` / mature cues while family-friendly filtering is on.
   *
   * Decisions:
   *  - `voiceEnabled === false` + `subtitles === true`: returns a text-only
   *    delivery (`audible: false`). The listener gets the delivery immediately
   *    and `null` after `seconds`; no HTMLAudio element is touched, nothing is
   *    ducked, and the director lock lasts for the subtitle duration.
   *  - `familyFriendly` (settings, or `options.familyFriendly` override) filters
   *    `category === 'secret'` / `event.startsWith('secret.')` / `mature: true`
   *    cues out of the eligible list. Pass `familyFriendly: false` on a call
   *    where the wiring has already gated a secret cue itself (e.g. secret.tea
   *    on a third tea break).
   *  - `force: true` interrupts the current cue (the listener gets `null` for
   *    it first) and bypasses busy / cooldown / joke-gap / same-optional rules.
   *    It never bypasses `mode: 'off'` and `quiet` still rejects optional cues.
   *
   * On an audible start, music is ducked ~9 dB and yard loops/ambience ~6 dB
   * until the real `ended` event, error, interruption, or visibility hide. The
   * returned delivery is also sent synchronously to `setSpeechListener`.
   *
   * A failed take holds its own caption if subtitles are enabled; no other recording is substituted.
   *
   * Crew cues (line ids such as `terry-start`, see `crew-speakers.ts`) are optional chat
   * under Jim: `force` does nothing for them, they only start in a real gap, and
   * any Jim cue except a joke takes the floor from them at once. With `ending` the line is
   * what somebody turns up to say when a job is done: it still waits for Jim and for a gap,
   * and `quiet` still rejects it, but chat earlier in the job does not use it up.
   */
  requestVoice(eligibleEvents: readonly string[], options: VoiceRequestOptions = {}): VoiceDelivery | null {
    if (this.disposed || this.hiddenForVisibility) return null;
    const mode = options.mode ?? this.settings.banterFrequency;
    if (!isBanterFrequency(mode) || mode === 'off') return null;
    const audible = this.settings.voiceEnabled === true;
    const subtitles = this.settings.subtitles === true;
    if (!audible && !subtitles) return null;
    const force = options.force === true;
    let eligible: readonly string[] = Array.isArray(eligibleEvents) ? eligibleEvents : [];
    if (eligible.length > 0 && eligible.every((event) => crewCue(event) !== undefined)) return this.requestCrewVoice(eligible, mode, options.ending === true);
    const overCrew = this.crewTalking;
    if (this.voicePlaying && !force && !overCrew) return null;
    if (force && this.voicePlaying) this.stopVoice();
    // Work talk cuts crew chat short; a joke of Jim's can wait for them to finish.
    else if (overCrew) eligible = eligible.filter((event) => !isGafferJoke(event));
    const familyFriendly = options.familyFriendly ?? this.settings.familyFriendly;
    if (familyFriendly) eligible = filterEligibleByFamilyFriendly(ALL_GAFFER_CUES, eligible, true);
    const now = this.clock();
    const choice = this.director.choose(eligible, now, mode, { force });
    if (!choice) return null;
    this.hushCrew();
    const delivery: VoiceDelivery = {
      event: choice.event,
      caption: choice.caption,
      seconds: choice.seconds,
      take: choice.take,
      file: choice.file,
      url: joinPackUrl(this.gafferBase, choice.file),
      category: choice.category,
      optional: choice.optional,
      speaker: GAFFER_SPEAKER,
      audible,
      audition: false,
      fallback: 'none',
      fallbackClip: null,
    };
    this.lastVoiceEvent = choice.event;
    this.voiceCounters.deliveries += 1;
    if (audible) this.beginVoiceAudio(delivery);
    else this.beginVoiceTextOnly(delivery);
    return delivery;
  }

  private get crewTalking(): boolean {
    return this.voicePlaying && this.voiceCurrent !== null && this.voiceCurrent.speaker !== GAFFER_SPEAKER;
  }

  /** Cut crew chat short, if there is any. Jim is never touched. */
  hushCrew(): void {
    if (this.crewTalking) this.stopVoice();
  }

  private noteWarning(): void {
    this.lastWarningAt = this.clock();
    this.hushCrew();
  }

  /** Crew chat: only in a real gap, and spaced from Jim's jokes as well as from each other. */
  private requestCrewVoice(events: readonly string[], mode: BanterFrequency, ending = false): VoiceDelivery | null {
    const now = this.clock();
    if (this.voicePlaying || this.speechHolders.size > 0 || now < this.director.busyUntil || (!ending && now < this.director.nextJokeAt)) return null;
    if (now - this.lastWarningAt < CREW_WARNING_GAP_SEC) return null;
    const { voiceEnabled, subtitles } = this.settings;
    // With captions off, a line nobody has recorded yet would be nothing at all.
    const eligible = events.filter((event) => subtitles || crewCue(event)!.recording !== null);
    const choice = this.crewDirector.choose(eligible, now, mode, { force: ending });
    if (!choice) return null;
    const cue = crewCue(choice.event)!;
    const { recording } = cue;
    const audible = voiceEnabled && recording !== null;
    const delivery: VoiceDelivery = {
      event: cue.event,
      caption: cue.caption,
      seconds: choice.seconds,
      take: choice.take,
      file: choice.file,
      url: recording === null ? '' : joinPackUrl(this.crewBase, recording),
      category: cue.category,
      optional: true,
      speaker: cue.speaker,
      audible,
      audition: false,
      fallback: 'none',
      fallbackClip: null,
    };
    this.lastVoiceEvent = cue.event;
    this.voiceCounters.deliveries += 1;
    if (audible) this.beginVoiceAudio(delivery);
    else this.beginVoiceTextOnly(delivery);
    return delivery;
  }

  /**
   * Deterministic diagnostics audition: play a specific take of a specific
   * cue through the real voice element / voice bus / analyser / limiter,
   * firing the speech listener and the speech duck. It bypasses the director
   * (cooldowns, busy, nextJoke, takes/previous, lastPlayedAt are NOT touched),
   * family-friendly filtering, banter mode and the voiceEnabled/subtitles
   * gates. It interrupts any current cue first (listener gets null for it).
   * Returns null for an unknown cue, a take other than 0/1, or while hidden /
   * disposed. Stop it with `stopVoice()` (alias `cancelVoice()`).
   */
  auditionGaffer(event: string, take: 0 | 1 = 0): VoiceDelivery | null {
    if (this.disposed || this.hiddenForVisibility) return null;
    if (take !== 0 && take !== 1) return null;
    const cue = GAFFER_CUE_BY_EVENT.get(event);
    if (!cue) return null;
    const takeRow = cue.takes[take];
    if (!takeRow) return null;
    if (this.voicePlaying) this.stopVoice();
    const delivery: VoiceDelivery = {
      event: cue.event,
      caption: cue.caption,
      seconds: takeRow.seconds,
      take,
      file: takeRow.file,
      url: joinPackUrl(this.gafferBase, takeRow.file),
      category: cue.category,
      optional: cue.optional,
      speaker: GAFFER_SPEAKER,
      audible: true,
      audition: true,
      fallback: 'none',
      fallbackClip: null,
    };
    this.lastVoiceEvent = cue.event;
    this.voiceCounters.auditions += 1;
    this.beginVoiceAudio(delivery);
    return delivery;
  }

  /** One of the crew says their line because the player asked for it, so none of the spacing rules for chat apply. */
  playCrewLine(event: string): VoiceDelivery | null {
    const cue = crewCue(event);
    if (this.disposed || this.hiddenForVisibility || !cue?.recording) return null;
    if (this.voicePlaying) this.stopVoice();
    const delivery: VoiceDelivery = {
      event: cue.event,
      caption: cue.caption,
      seconds: cue.takes[0].seconds,
      take: 0,
      file: cue.takes[0].file,
      url: joinPackUrl(this.crewBase, cue.recording),
      category: cue.category,
      optional: true,
      speaker: cue.speaker,
      audible: true,
      audition: true,
      fallback: 'none',
      fallbackClip: null,
    };
    this.lastVoiceEvent = cue.event;
    this.voiceCounters.auditions += 1;
    this.beginVoiceAudio(delivery);
    return delivery;
  }

  /** Interrupt the current cue (normal or audition); listener receives null and the lock is released. */
  stopVoice(): void {
    if (!this.voicePlaying) return;
    this.finishVoice(this.voiceToken, 'interrupted');
  }

  /** Alias for stopVoice. */
  cancelVoice(): void {
    this.stopVoice();
  }

  // ----- Voice audio graph, amplitude and playback clock --------------------

  /**
   * Route the single voice HTMLAudioElement through WebAudio when possible:
   * element -> MediaElementAudioSourceNode -> voiceGain (voiceVolume) ->
   * AnalyserNode (pass-through) -> masterGain -> highpass -> limiter.
   * Once routed, the element's own volume is pinned to 1 and the effective
   * voice gain lives on voiceGain/master (debug gains unchanged).
   * If createMediaElementSource/analyser is unavailable or throws, the element
   * keeps playing directly (volume = effective voice gain) and amplitude uses
   * the caption-timed fallback.
   */
  private attachVoiceGraph(audio: HTMLAudioElement): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.voiceRouted) return;
    const candidate = ctx as unknown as {
      createMediaElementSource?: (el: HTMLMediaElement) => MediaElementAudioSourceNode;
      createAnalyser?: () => AnalyserNode;
    };
    if (typeof candidate.createMediaElementSource !== 'function') return;
    let source: MediaElementAudioSourceNode | null = null;
    let gain: GainNode | null = null;
    let analyser: AnalyserNode | null = null;
    try {
      source = candidate.createMediaElementSource(audio);
      gain = ctx.createGain();
      source.connect(gain);
      try {
        if (typeof candidate.createAnalyser === 'function') {
          analyser = candidate.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.15;
          gain.connect(analyser);
          analyser.connect(this.masterGain);
          this.voiceAnalyser = analyser;
          const fft = analyser.fftSize || 1024;
          if (typeof analyser.getFloatTimeDomainData === 'function') {
            this.voiceAnalyserData = new Float32Array(fft);
            this.voiceAnalyserByte = null;
            this.voiceAnalyserFloat = true;
          } else if (typeof analyser.getByteTimeDomainData === 'function') {
            this.voiceAnalyserByte = new Uint8Array(fft);
            this.voiceAnalyserData = null;
            this.voiceAnalyserFloat = false;
          } else {
            analyser = null;
            this.voiceAnalyser = null;
          }
        }
      } catch {
        analyser = null;
        this.voiceAnalyser = null;
        this.voiceAnalyserData = null;
        this.voiceAnalyserByte = null;
      }
      if (!analyser) gain.connect(this.masterGain);
      this.voiceMediaSource = source;
      this.voiceGain = gain;
      this.voiceRouted = true;
      try {
        audio.volume = 1;
      } catch {
        // ignore
      }
      try {
        gain.gain.value = clamp01(this.settings.voiceVolume);
      } catch {
        // ignore
      }
      this.voiceSmoothedAmplitude = 0;
      this.voiceAnalyserSeen = false;
    } catch {
      // Keep the element on its direct output path.
      try {
        source?.disconnect();
        gain?.disconnect();
        analyser?.disconnect();
      } catch {
        // ignore
      }
      this.voiceMediaSource = null;
      this.voiceGain = null;
      this.voiceAnalyser = null;
      this.voiceAnalyserData = null;
      this.voiceAnalyserByte = null;
      this.voiceRouted = false;
    }
  }

  private ensureVoiceAudio(): HTMLAudioElement {
    if (this.voiceAudio) return this.voiceAudio;
    const Ctor = (globalThis as unknown as { Audio?: typeof Audio }).Audio;
    if (typeof Ctor !== 'function') throw new Error('HTMLAudioElement is not available');
    const audio = new Ctor();
    try {
      audio.preload = 'auto';
    } catch {
      // ignore
    }
    this.voiceAudio = audio;
    this.attachVoiceGraph(audio);
    return audio;
  }

  /**
   * Safari refuses to start a player that no tap has ever touched. Jim's lines
   * come seconds after the last tap, once he has walked in, so each tap readies
   * the one voice player until a tap that counts has done it. load() is enough
   * and makes no sound. A finger going down does not count there; lifting does.
   */
  private readyVoice(): void {
    if (this.voiceReady || this.voicePlaying) return;
    try {
      this.ensureVoiceAudio().load();
      this.voiceReady = (globalThis as { navigator?: Navigator }).navigator?.userActivation?.isActive === true;
    } catch {
      // No audio element here: voice lines already fall back to captions.
    }
  }

  /** Raw linear RMS (0..1) of the analyser window, or null when unavailable. */
  private readVoiceRms(): number | null {
    const analyser = this.voiceAnalyser;
    if (!analyser || this.voiceTextOnly) return null;
    try {
      let rms = 0;
      if (this.voiceAnalyserFloat && this.voiceAnalyserData && typeof analyser.getFloatTimeDomainData === 'function') {
        analyser.getFloatTimeDomainData(this.voiceAnalyserData);
        let sum = 0;
        for (let i = 0; i < this.voiceAnalyserData.length; i += 1) {
          const v = this.voiceAnalyserData[i];
          sum += v * v;
        }
        rms = Math.sqrt(sum / Math.max(1, this.voiceAnalyserData.length));
      } else if (this.voiceAnalyserByte && typeof analyser.getByteTimeDomainData === 'function') {
        analyser.getByteTimeDomainData(this.voiceAnalyserByte);
        let sum = 0;
        for (let i = 0; i < this.voiceAnalyserByte.length; i += 1) {
          const v = (this.voiceAnalyserByte[i] - 128) / 128;
          sum += v * v;
        }
        rms = Math.sqrt(sum / Math.max(1, this.voiceAnalyserByte.length));
      } else {
        return null;
      }
      if (!Number.isFinite(rms)) return null;
      if (rms > 0.0005) this.voiceAnalyserSeen = true;
      return Math.min(1, Math.max(0, rms));
    } catch {
      return null;
    }
  }

  /**
   * Jim's live voice playback clock + lipsync envelope. Sync, never null.
   * Every scene that shows Jim drives his mouth and gestures from here, so it
   * reads idle while one of the crew is talking.
   * - currentTime/duration in seconds. Audible cues use the HTMLAudioElement
   *   clock (duration = actual media duration when finite); text-only holds use
   *   the monotonic engine clock with the manifest take seconds.
   * - `amplitude` 0..1 smoothed envelope: real analyser RMS × 3 while
   *   `source === 'analyser'`; deterministic caption-timed fallback while
   *   `source === 'timed'`; 0 when idle (`source === 'none'`).
   * - `rms` is the raw unsmoothed linear RMS 0..1 (0 unless analyser).
   * - `token` increments on every new delivery (including auditions) and is
   *   stable for the whole cue; pair with `event` to detect stale cues.
   * Text-only/caption fallback cues report `playing:true, audible:false`.
   */
  getVoicePlaybackState(): VoicePlaybackState {
    const token = this.voiceToken;
    const current = this.voiceCurrent;
    if (!this.voicePlaying || !current || current.speaker !== GAFFER_SPEAKER) {
      if (!this.crewTalking) this.voiceSmoothedAmplitude = 0;
      return {
        event: null,
        caption: '',
        currentTime: 0,
        duration: 0,
        playing: false,
        audible: false,
        amplitude: 0,
        rms: 0,
        source: 'none',
        token,
        audition: false,
        fallback: 'none',
      };
    }
    return this.playbackOf(current);
  }

  /**
   * The crew member who can be heard right now, for the mouth of their 3D figure.
   * Null for Jim, for a line that is only a caption, and whenever the sound is off:
   * lips never move to nothing. Poll once a frame, as the loudness is smoothed per call.
   */
  getCrewPlaybackState(): CrewPlaybackState | null {
    const current = this.voiceCurrent;
    if (!current || !this.crewTalking || this.voiceTextOnly || !this.voiceAudio || this.hiddenForVisibility) return null;
    const { muteAll, masterVolume, voiceVolume } = this.settings;
    if (muteAll || !(masterVolume > 0) || !(voiceVolume > 0) || (this.voiceRouted && this.ctx?.state !== 'running')) return null;
    return { ...this.playbackOf(current), speaker: current.speaker as CrewSpeakerId, url: current.url };
  }

  /** The sound of a crew recording that is being played, to fit mouth shapes to. Null if it cannot be read. */
  async readCrewClip(url: string): Promise<{ samples: Float32Array; rate: number } | null> {
    const ctx = this.ctx;
    if (!ctx || this.disposed || !url.startsWith(this.crewBase)) return null;
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const clip = await ctx.decodeAudioData(await response.arrayBuffer());
      return { samples: clip.getChannelData(0), rate: clip.sampleRate };
    } catch {
      return null;
    }
  }

  private playbackOf(current: VoiceDelivery): VoicePlaybackState {
    const token = this.voiceToken;
    const audible = !this.voiceTextOnly && !!this.voiceAudio;
    let currentTime: number;
    let duration: number;
    const clockElapsed = Math.max(0, this.clock() - this.voiceStartedAtClock);
    if (audible && this.voiceAudio) {
      let mediaDuration = NaN;
      let mediaTime = NaN;
      try {
        mediaDuration = this.voiceAudio.duration;
        mediaTime = this.voiceAudio.currentTime;
      } catch {
        // ignore
      }
      duration = Number.isFinite(mediaDuration) && mediaDuration > 0 ? mediaDuration : current.seconds;
      currentTime =
        Number.isFinite(mediaTime) && mediaTime >= 0
          ? Math.min(duration, Math.max(0, mediaTime))
          : Math.min(duration, clockElapsed);
    } else {
      duration = current.seconds;
      currentTime = Math.min(duration, clockElapsed);
    }
    let rms = 0;
    let source: 'analyser' | 'timed' | 'none' = 'none';
    let target = 0;
    const raw = audible ? this.readVoiceRms() : null;
    if (raw !== null && (this.voiceAnalyserSeen || clockElapsed < 0.35)) {
      rms = raw;
      target = clamp01(raw * VOICE_AMPLITUDE_GAIN);
      source = 'analyser';
    } else {
      target = timedSpeechEnvelope(currentTime, duration);
      source = 'timed';
    }
    // Fast attack, slower release; per-call so callers should poll at rAF/60 Hz.
    const previous = this.voiceSmoothedAmplitude;
    const smoothed = target >= previous ? previous + (target - previous) * 0.65 : previous + (target - previous) * 0.25;
    this.voiceSmoothedAmplitude = clamp01(smoothed);
    return {
      event: current.event,
      caption: current.caption,
      currentTime,
      duration,
      playing: true,
      audible,
      amplitude: this.voiceSmoothedAmplitude,
      rms: source === 'analyser' ? rms : 0,
      source,
      token,
      audition: this.voiceAudition,
      fallback: this.voiceFallback,
    };
  }

  private armVoiceWatchdog(token: number, seconds: number): void {
    if (this.voiceWatchdog !== null) clearTimeout(this.voiceWatchdog);
    const delay = Math.max(1500, seconds * 1000);
    this.voiceWatchdog = setTimeout(() => {
      if (token === this.voiceToken && this.voicePlaying) this.onVoiceWatchdog(token);
    }, delay);
  }

  /**
   * Watchdog: a missed `ended` event must not leave the voice lock/duck stuck,
   * but a slow/loaded main thread must not turn a normal cue into a fallback.
   * - element already ended / at its duration -> natural end (one null, no fallback)
   * - element still progressing -> extend the watchdog
   * - element paused/stuck before the end -> real error -> fallback chain
   */
  private onVoiceWatchdog(token: number): void {
    if (token !== this.voiceToken || !this.voicePlaying) return;
    if (this.voiceTextOnly) {
      this.finishVoice(token, 'ended');
      return;
    }
    const audio = this.voiceAudio;
    const cue = this.voiceCurrent;
    if (!audio) {
      this.voiceLastError = 'playback end event timed out';
      this.onVoiceAudioError(token, this.voiceLastError);
      return;
    }
    let ended = false;
    let paused = true;
    let ct = 0;
    let dur = Number.NaN;
    try {
      ended = audio.ended === true;
      paused = audio.paused;
      ct = audio.currentTime;
      dur = audio.duration;
    } catch {
      // ignore
    }
    const finiteDur = Number.isFinite(dur) && dur > 0;
    if (ended || (finiteDur && ct >= dur - 0.05)) {
      this.finishVoice(token, 'ended');
      return;
    }
    if (!paused && Number.isFinite(ct) && (!finiteDur || ct < dur - 0.05)) {
      // Still playing but the end event has not arrived yet (jank / slow clock): extend.
      const expectedEnd = finiteDur ? dur : cue?.seconds ?? ct + 4;
      const remaining = Math.max(0.5, expectedEnd - ct) + 4;
      this.armVoiceWatchdog(token, Math.min(120, remaining));
      return;
    }
    this.voiceLastError = 'playback end event timed out';
    this.onVoiceAudioError(token, this.voiceLastError);
  }

  private attachVoiceAudio(audio: HTMLAudioElement, token: number): void {
    try {
      this.voiceCleanup?.();
    } catch {
      // ignore
    }
    const onEnded = (): void => this.onVoiceAudioEnded(token);
    const onError = (): void => this.onVoiceAudioError(token, 'audio element error');
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    this.voiceCleanup = () => {
      try {
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
      } catch {
        // ignore
      }
    };
  }

  private onVoiceAudioEnded(token: number): void {
    if (token !== this.voiceToken || !this.voicePlaying) return;
    this.finishVoice(token, 'ended');
  }

  private audioElapsedSeconds(cue: VoiceDelivery): number {
    try {
      const mediaTime = this.voiceAudio?.currentTime;
      if (typeof mediaTime === 'number' && Number.isFinite(mediaTime) && mediaTime > 0) {
        return Math.min(cue.seconds, mediaTime);
      }
    } catch {
      // ignore
    }
    return Math.min(cue.seconds, Math.max(0, this.clock() - this.voiceStartedAtClock));
  }

  /** Keep the selected line together even if its recording cannot play. */
  private onVoiceAudioError(token: number, message: string): void {
    if (token !== this.voiceToken || !this.voicePlaying || this.voiceTextOnly) return;
    this.voiceLastError = message;
    this.voiceCounters.errors += 1;
    if ((this.settings.subtitles || this.voiceAudition) && this.voiceCurrent) {
      this.startVoiceTextFallback(token);
      return;
    }
    this.finishVoice(token, 'error');
  }

  /** Hold the caption text-only for the rest of the cue (duck released, no audio). */
  private startVoiceTextFallback(token: number): void {
    const cue = this.voiceCurrent;
    if (token !== this.voiceToken || !this.voicePlaying || !cue) return;
    this.voiceFallback = 'text-only';
    this.voiceFallbackClip = null;
    cue.fallback = 'text-only';
    cue.audible = false;
    cue.fallbackClip = null;
    this.voiceCounters.fallbacks += 1;
    this.voiceTextOnly = true;
    this.speechHolders.delete('voice');
    if (this.voiceWatchdog !== null) {
      clearTimeout(this.voiceWatchdog);
      this.voiceWatchdog = null;
    }
    try {
      this.voiceAudio?.pause();
    } catch {
      // ignore
    }
    this.applyGains();
    const elapsed = this.audioElapsedSeconds(cue);
    const remaining = Math.max(0.35, cue.seconds - elapsed);
    if (this.voiceTimer !== null) clearTimeout(this.voiceTimer);
    this.voiceTimer = setTimeout(() => this.finishVoice(token, 'ended'), remaining * 1000);
  }

  private beginVoiceAudio(delivery: VoiceDelivery): void {
    const token = ++this.voiceToken;
    this.voicePlaying = true;
    this.voiceTextOnly = false;
    this.voiceAudition = delivery.audition === true;
    this.voiceCurrent = delivery;
    this.voiceFallback = 'none';
    this.voiceFallbackClip = null;
    delivery.fallback = 'none';
    delivery.fallbackClip = null;
    this.voiceLastError = null;
    this.voiceSmoothedAmplitude = 0;
    this.voiceAnalyserSeen = false;
    this.voiceStartedAtClock = this.clock();
    this.speechHolders.add('voice');
    this.fireSpeech(delivery);
    this.applyGains();
    try {
      const audio = this.ensureVoiceAudio();
      this.attachVoiceAudio(audio, token);
      audio.src = delivery.url;
      this.applyVoiceVolume();
      try {
        audio.currentTime = 0;
      } catch {
        // A not-yet-loaded media element may reject setting currentTime.
      }
      const result = audio.play();
      if (result && typeof (result as Promise<void>).catch === 'function') {
        void (result as Promise<void>).catch(() => this.onVoiceAudioError(token, 'play() rejected'));
      }
      this.armVoiceWatchdog(token, delivery.seconds + 4);
    } catch {
      this.voiceLastError = 'audio playback could not start';
      this.onVoiceAudioError(token, this.voiceLastError);
    }
  }

  private beginVoiceTextOnly(delivery: VoiceDelivery): void {
    const token = ++this.voiceToken;
    this.voicePlaying = true;
    this.voiceTextOnly = true;
    this.voiceAudition = false;
    this.voiceCurrent = delivery;
    this.voiceFallback = 'none';
    this.voiceFallbackClip = null;
    delivery.fallback = 'none';
    delivery.fallbackClip = null;
    this.voiceLastError = null;
    this.voiceSmoothedAmplitude = 0;
    this.voiceStartedAtClock = this.clock();
    this.fireSpeech(delivery);
    if (this.voiceTimer !== null) clearTimeout(this.voiceTimer);
    this.voiceTimer = setTimeout(() => this.finishVoice(token, 'ended'), Math.max(200, delivery.seconds * 1000));
  }

  private finishVoice(token: number, reason: VoiceEndReason): void {
    if (token !== this.voiceToken || !this.voicePlaying) return;
    const wasTextOnly = this.voiceTextOnly;
    const wasAudition = this.voiceAudition;
    const endedFallback = this.voiceFallback;
    const endedFallbackClip = this.voiceFallbackClip;
    const endedCue = this.voiceCurrent;
    this.voicePlaying = false;
    this.voiceTextOnly = false;
    this.voiceAudition = false;
    this.voiceCurrent = null;
    this.voiceFallback = 'none';
    this.voiceFallbackClip = null;
    this.voiceSmoothedAmplitude = 0;
    if (this.voiceTimer !== null) {
      clearTimeout(this.voiceTimer);
      this.voiceTimer = null;
    }
    if (this.voiceWatchdog !== null) {
      clearTimeout(this.voiceWatchdog);
      this.voiceWatchdog = null;
    }
    try {
      this.voiceCleanup?.();
    } catch {
      // ignore
    }
    this.voiceCleanup = null;
    if (reason === 'ended') this.voiceCounters.ended += 1;
    else if (reason === 'interrupted') this.voiceCounters.interrupted += 1;
    // 'error' paths already incremented voiceCounters.errors in onVoiceAudioError.
    if (endedFallback !== 'none' && endedCue) {
      this.lastVoiceFallback = { event: endedCue.event, kind: endedFallback, clip: endedFallbackClip };
    }
    if (!wasTextOnly) {
      this.speechHolders.delete('voice');
      if (this.voiceAudio) {
        try {
          this.voiceAudio.pause();
        } catch {
          // ignore
        }
        try {
          this.voiceAudio.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }
    void wasAudition;
    this.applyGains();
    this.fireSpeech(null);
  }

  getVoiceState(): VoiceDebugState {
    const now = this.clock();
    return {
      active: this.voicePlaying,
      busy: (this.voicePlaying && !this.crewTalking) || now < this.director.busyUntil,
      playing: this.voicePlaying,
      speaker: this.voiceCurrent?.speaker ?? null,
      currentEvent: this.voiceCurrent?.event ?? null,
      currentCaption: this.voiceCurrent?.caption ?? null,
      currentTake: this.voiceCurrent?.take ?? null,
      currentFile: this.voiceCurrent?.file ?? null,
      textOnly: this.voiceTextOnly,
      deliveries: this.voiceCounters.deliveries,
      ended: this.voiceCounters.ended,
      interrupted: this.voiceCounters.interrupted,
      errors: this.voiceCounters.errors,
      mode: this.settings.banterFrequency,
      lastEvent: this.lastVoiceEvent,
      busyUntil: this.director.busyUntil,
      familyFriendly: this.settings.familyFriendly,
      voiceEnabled: this.settings.voiceEnabled,
      subtitles: this.settings.subtitles,
      lastError: this.voiceLastError,
      fallback: this.voiceFallback,
      fallbackClip: this.voiceFallbackClip,
      fallbacks: this.voiceCounters.fallbacks,
      audition: this.voiceAudition,
      auditions: this.voiceCounters.auditions,
      nextJokeAt: this.director.nextJokeAt,
      previousEvent: this.director.previousEvent,
      lastPlayedAt: Object.fromEntries(this.director.lastPlayedAt),
      lastFallback: this.lastVoiceFallback ? { ...this.lastVoiceFallback } : null,
    };
  }

  // -------------------------------------------------------------------------
  // Yard SFX, loops and ambience
  // -------------------------------------------------------------------------

  getYardSoundIds(): string[] {
    return this.yard.soundIds;
  }

  /** Lazy preload (decode) — call with the current venue bed and machine loop ids. */
  preloadYard(ids: string | readonly string[]): Promise<void> {
    if (this.disposed) return Promise.resolve();
    return this.yard.preload(ids);
  }

  /** Per-id yard state for diagnostics: 'unknown' | 'idle' | 'pending' | 'cached' | 'failed'. */
  getYardSoundStatus(id: string): 'unknown' | 'idle' | 'pending' | 'cached' | 'failed' {
    return this.yard.getSoundStatus(id);
  }

  /**
   * Diagnostics audition for any of the 77 yard sounds: a single one-shot of
   * that sample (loop rows play through once). No dedupe, no default synth
   * fallback — it returns false and records the failure honestly if the sample
   * is missing/corrupt. For loop rows use startYardLoop()/stopAllYard().
   */
  auditionYard(id: string, options: { volume?: number; rate?: number } = {}): Promise<boolean> {
    if (this.disposed || !this.ctx || this.hiddenForVisibility) return Promise.resolve(false);
    return this.yard.play(id, { volume: options.volume, rate: options.rate, fallback: null });
  }

  /**
   * One-shot yard sample. Resolves true when the sample started, false on
   * fallback/unavailable. When the caller omits `fallback`, the engine's
   * DEFAULT_YARD_FALLBACKS map supplies a sensible synth SFX (or callback);
   * pass `fallback: null` to disable that default.
   */
  playYard(id: string, options: YardPlayOptions = {}): Promise<boolean> {
    if (this.disposed || !this.ctx || this.hiddenForVisibility) {
      return Promise.resolve(false);
    }
    if (WARNING_YARD_SOUNDS.has(id)) this.noteWarning();
    const opts: YardPlayOptions = { ...options };
    if (opts.fallback === undefined) {
      const key = this.yard.resolve(id)?.id ?? id;
      const plan = defaultYardFallback(key);
      if (plan?.sfx) opts.fallback = plan.sfx;
    }
    return this.yard.play(id, opts);
  }

  /**
   * Start a looping yard sample (machinery / castors / chain). Remember to
   * stop it on exit. When the caller gives no explicit `fallback`, the engine
   * supplies a procedural synth loop for the mapped engine/mast/lift/castor/
   * chain sounds (handle stays active/ready=true and setRate/setVolume/stop
   * work); explicit caller fallbacks keep the old one-shot synth behaviour.
   */
  startYardLoop(id: string, options: YardLoopOptions = {}): YardLoopHandle {
    if (this.disposed) {
      return {
        id,
        ready: Promise.resolve(false),
        active: false,
        setRate: () => undefined,
        setVolume: () => undefined,
        stop: () => undefined,
      };
    }
    const opts: YardLoopOptions = { ...options };
    if (opts.fallback === undefined && opts.fallbackLoop === undefined) {
      opts.fallbackLoop = (yardId, volume, rate) => {
        const plan = defaultYardFallback(yardId);
        if (!plan?.synthLoop) return null;
        return this.startYardSynthLoop(plan.synthLoop, volume, rate);
      };
    }
    return this.yard.startLoop(id, opts);
  }

  /**
   * Procedural fallback loop for a failed Yard loop (engine hum, hydraulic,
   * castor, chain). Routed through the ducked loop bus so speech duck, sfx
   * volume, master and mute all apply. Not a sample: honest debug records it
   * as `lastFallback.kind = 'synth-loop'`.
   */
  private startYardSynthLoop(kind: YardSynthLoopKind, volume: number, rate: number): YardFallbackLoop | null {
    const ctx = this.ctx;
    const bus = this.loopGain;
    if (!ctx || !bus || this.disposed) return null;
    const engine = this;
    try {
      const now = ctx.currentTime;
      const mix = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, now);
      // Level targets are deliberately modest: the loop bus adds sfxVolume and
      // the master chain adds master/limiter, matching typical Yard loop gains.
      let level = 0.06;
      const oscillators: { osc: OscillatorNode; base: number }[] = [];
      const noises: { src: AudioBufferSourceNode; baseRate: number }[] = [];
      const addOsc = (type: OscillatorType, hz: number, gain: number): void => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(hz, now);
        g.gain.setValueAtTime(gain, now);
        osc.connect(g);
        g.connect(mix);
        osc.start(now);
        oscillators.push({ osc, base: hz });
      };
      const addNoise = (type: BiquadFilterType, hz: number, q: number, gain: number, playbackRate = 1): void => {
        if (!this.noiseBuffer) return;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        try {
          src.playbackRate.value = playbackRate;
        } catch {
          // ignore
        }
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.setValueAtTime(hz, now);
        f.Q.setValueAtTime(q, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(gain, now);
        src.connect(f);
        f.connect(g);
        g.connect(mix);
        src.start(now);
        noises.push({ src, baseRate: playbackRate });
      };
      let filterType: BiquadFilterType = 'lowpass';
      let filterHz = 400;
      switch (kind) {
        case 'engine-diesel':
          level = 0.075;
          addOsc('sawtooth', 52, 0.045);
          addOsc('triangle', 104, 0.02);
          addNoise('lowpass', 180, 0.7, 0.03);
          filterType = 'lowpass';
          filterHz = 240;
          break;
        case 'engine-electric':
          level = 0.05;
          addOsc('triangle', 180, 0.03);
          addOsc('sine', 360, 0.014);
          filterType = 'lowpass';
          filterHz = 950;
          break;
        case 'hydraulic':
          level = 0.06;
          addOsc('sawtooth', 68, 0.032);
          addOsc('triangle', 144, 0.018);
          addNoise('bandpass', 900, 1.2, 0.016);
          filterType = 'lowpass';
          filterHz = 620;
          break;
        case 'castor':
          level = 0.055;
          addOsc('triangle', 92, 0.012);
          addNoise('lowpass', 650, 0.7, 0.055, 0.9);
          filterType = 'lowpass';
          filterHz = 900;
          break;
        case 'chain':
          level = 0.045;
          addOsc('square', 210, 0.008);
          addNoise('bandpass', 1900, 2.4, 0.05, 1.1);
          filterType = 'bandpass';
          filterHz = 1900;
          break;
        default:
          return null;
      }
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterHz, now);
      filter.Q.setValueAtTime(0.8, now);
      mix.connect(filter);
      filter.connect(out);
      out.connect(bus);
      const clampedVolume = clampYardVolume(volume);
      const clampedRate = clampYardRate(rate);
      const target = level * clampedVolume;
      out.gain.linearRampToValueAtTime(target, now + 0.09);
      let stopped = false;
      let currentVolume = clampedVolume;
      let currentRate = clampedRate;
      const handle: YardFallbackLoop = {
        target: kind,
        setRate(next: number): void {
          currentRate = clampYardRate(next);
          const c = ctx.currentTime;
          for (const entry of oscillators) {
            try {
              entry.osc.frequency.setTargetAtTime(entry.base * currentRate, c, 0.055);
            } catch {
              // ignore
            }
          }
          for (const entry of noises) {
            try {
              entry.src.playbackRate.setTargetAtTime(entry.baseRate * currentRate, c, 0.055);
            } catch {
              // ignore
            }
          }
        },
        setVolume(next: number): void {
          currentVolume = clampYardVolume(next);
          try {
            out.gain.setTargetAtTime(level * currentVolume, ctx.currentTime, 0.06);
          } catch {
            // ignore
          }
        },
        stop(fade?: number): void {
          if (stopped) return;
          stopped = true;
          engine.synthLoopFallbacks.delete(handle);
          const f = Number.isFinite(fade) ? Math.max(0.01, Math.min(2, fade as number)) : 0.12;
          const t = ctx.currentTime;
          try {
            out.gain.cancelScheduledValues(t);
            out.gain.setTargetAtTime(0, t, Math.max(0.01, f / 4));
            for (const entry of oscillators) entry.osc.stop(t + f + 0.03);
            for (const entry of noises) entry.src.stop(t + f + 0.03);
          } catch {
            // ignore
          }
          const cleanup = globalThis.setTimeout(() => {
            try {
              for (const entry of oscillators) entry.osc.disconnect();
              for (const entry of noises) entry.src.disconnect();
              mix.disconnect();
              filter.disconnect();
              out.disconnect();
            } catch {
              // ignore
            }
          }, Math.max(60, (f + 0.25) * 1000));
          const maybeUnref = cleanup as unknown as { unref?: () => void };
          if (maybeUnref && typeof maybeUnref.unref === 'function') maybeUnref.unref();
        },
      };
      void currentRate;
      this.synthLoopFallbacks.add(handle);
      return handle;
    } catch {
      return null;
    }
  }

  /**
   * Venue ambience bed (`venue.warehouse` or short alias `warehouse`), with an
   * optional `venue.rain_on_roof` second layer. Default fade 1 s. `null` fades
   * both out. If called before unlock / while hidden it is applied on resume.
   */
  setAmbience(id: string | null, options: AmbienceOptions = {}): void {
    if (this.disposed) return;
    this.ambienceHeld = false;
    if (id === null) {
      this.desiredAmbience = null;
      this.yard.setAmbience(null, options);
      return;
    }
    const row = this.yard.resolve(id);
    this.desiredAmbience = row ? { id: row.id, options: { ...options } } : null;
    if (!this.ctx || this.hiddenForVisibility) return;
    this.yard.setAmbience(row ? row.id : id, options);
  }

  /** Pause the place bed without forgetting it; false brings the same bed back. */
  holdAmbience(on: boolean): void {
    if (this.disposed || this.ambienceHeld === on) return;
    this.ambienceHeld = on;
    if (on) this.yard.setAmbience(null, { fade: 0.3 });
    else if (this.desiredAmbience && this.ctx && !this.hiddenForVisibility) this.yard.setAmbience(this.desiredAmbience.id, this.desiredAmbience.options);
  }

  /** Stop all yard loops, one-shots and ambience; releases decoded buffers unless `release:false`. */
  stopAllYard(options: StopAllYardOptions = {}): void {
    this.desiredAmbience = null;
    this.yard.stopAll(options);
    for (const loop of [...this.synthLoopFallbacks]) {
      try {
        loop.stop(options.fade ?? 0.12);
      } catch {
        // ignore
      }
    }
    this.synthLoopFallbacks.clear();
  }

  releaseYardBuffer(id: string): void {
    this.yard.release(id);
  }

  setLegacySfxMapping(map?: LegacySfxMapping): void {
    this.applyLegacySfxMapping(map);
  }

  private applyLegacySfxMapping(map: LegacySfxMapping | undefined): void {
    if (map === undefined) {
      this.legacySfxMap = cloneDefaultLegacyMap();
      this.legacyVariantCounter = {};
      return;
    }
    if (!map || typeof map !== 'object') return;
    for (const key of Object.keys(map) as SfxName[]) {
      const value = map[key];
      if (value === undefined) continue;
      if (value === null) {
        delete this.legacySfxMap[key];
        continue;
      }
      const ids = (typeof value === 'string' ? [value] : [...value]).filter((id) => typeof id === 'string' && id.length > 0);
      if (ids.length === 0) {
        delete this.legacySfxMap[key];
        continue;
      }
      this.legacySfxMap = { ...this.legacySfxMap, [key]: ids };
      this.legacyVariantCounter[key] = 0;
    }
  }

  // -------------------------------------------------------------------------
  // Legacy sound effects: mapped yard sample first, synth fallback on failure
  // -------------------------------------------------------------------------

  play(name: SfxName): void {
    if (this.disposed || this.hiddenForVisibility) return;
    if (!this.ctx || !this.sfxGain) return;
    if (WARNING_SFX.has(name)) this.noteWarning();
    try {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      return;
    }
    const targets = this.legacySfxMap[name];
    if (targets && targets.length > 0 && this.useYardSamplesForLegacy) {
      const count = this.legacyVariantCounter[name] ?? 0;
      this.legacyVariantCounter[name] = count + 1;
      const id = targets[count % targets.length] ?? targets[0];
      if (id && !this.yard.isKnownUnavailable(id)) {
        // Only the sample path plays; the synth runs from the failure callback.
        void this.yard.play(id, { fallback: () => this.playSynthSfx(name) });
        return;
      }
    }
    this.playSynthSfx(name);
  }

  /** Procedural fallback sounds — also used when a mapped yard sample fails to load. */
  private playSynthSfx(name: SfxName): void {
    if (!this.ctx || !this.sfxGain || this.hiddenForVisibility || this.disposed) return;
    try {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      return;
    }
    if (this.currentlyPlaying.has(name) && name !== 'place' && name !== 'click') return;
    this.currentlyPlaying.add(name);
    this.synthSfxCount += 1;
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'click':
        this.ping(t, 620, 0.06, 0.055);
        break;
      case 'select':
        this.ping(t, 700, 0.09, 0.065);
        this.sfxTone('sine', 920, t + 0.025, 0.07, 0.035);
        break;
      case 'place':
        this.sfxTone('sine', 126, t, 0.16, 0.23, 58);
        this.sfxNoise(t, 0.065, 0.13, 'bandpass', 920, 1.3);
        this.ping(t + 0.015, 520, 0.08, 0.035);
        break;
      case 'drop':
        this.sfxTone('sine', 86, t, 0.2, 0.24, 45);
        this.sfxNoise(t, 0.09, 0.16, 'lowpass', 620, 0.8);
        break;
      case 'invalid':
        this.sfxTone('sawtooth', 190, t, 0.11, 0.085, 140);
        this.sfxTone('sawtooth', 140, t + 0.095, 0.15, 0.075, 105);
        break;
      case 'rotate':
        this.sfxNoise(t, 0.035, 0.085, 'bandpass', 2100, 2);
        this.sfxNoise(t + 0.055, 0.035, 0.065, 'bandpass', 2600, 2);
        this.sfxTone('triangle', 460, t, 0.05, 0.035, 620);
        break;
      case 'tip':
        this.sfxNoise(t, 0.05, 0.13, 'bandpass', 760, 1.4);
        this.sfxTone('triangle', 280, t, 0.12, 0.055, 380);
        break;
      case 'undo':
        this.sfxTone('sine', 520, t, 0.11, 0.07, 280);
        this.sfxNoise(t, 0.08, 0.04, 'bandpass', 1000, 1);
        break;
      case 'pickup':
        this.sfxNoise(t, 0.04, 0.09, 'bandpass', 1400, 1.2);
        this.sfxTone('triangle', 360, t, 0.08, 0.05, 520);
        break;
      case 'strap':
        for (let i = 0; i < 7; i += 1) {
          const ct = t + i * 0.045 + i * i * 0.004;
          this.sfxNoise(ct, 0.025, 0.06 + i * 0.009, 'bandpass', 1900 + i * 120, 2.2);
        }
        this.sfxTone('sine', 92, t + 0.38, 0.18, 0.18, 50);
        break;
      case 'horn':
        this.sfxTone('sawtooth', 349, t, 0.52, 0.12);
        this.sfxTone('sawtooth', 440, t, 0.52, 0.105);
        this.sfxTone('triangle', 174.5, t, 0.52, 0.07);
        this.sfxNoise(t, 0.05, 0.03, 'lowpass', 500, 0.8);
        break;
      case 'doors':
        this.sfxNoise(t, 0.09, 0.2, 'lowpass', 680, 0.9);
        this.sfxTone('sine', 85, t, 0.22, 0.25, 48);
        this.sfxNoise(t + 0.19, 0.07, 0.15, 'bandpass', 600, 1);
        this.sfxTone('sine', 88, t + 0.18, 0.26, 0.23, 42);
        this.sfxTone('triangle', 660, t + 0.2, 0.06, 0.035);
        break;
      case 'tailLift':
        this.sfxTone('sawtooth', 78, t, 0.95, 0.045, 112);
        this.sfxTone('triangle', 156, t, 0.95, 0.03, 224);
        this.sfxNoise(t, 0.05, 0.05, 'bandpass', 1500, 1.2);
        break;
      case 'wheels':
        this.sfxNoise(t, 0.3, 0.055, 'lowpass', 440, 0.7, 0.75);
        this.sfxTone('triangle', 112, t, 0.28, 0.026, 82);
        break;
      case 'complete': {
        const notes = [72, 76, 79, 84, 88, 91];
        notes.forEach((midi, i) => this.ping(t + i * 0.085, midiToHz(midi), 0.32, 0.075, 'triangle'));
        this.sfxNoise(t + 0.44, 0.45, 0.035, 'highpass', 6200, 0.6);
        this.sfxTone('triangle', midiToHz(48), t, 0.9, 0.06);
        break;
      }
      case 'star':
        this.ping(t, 1046.5, 0.22, 0.085, 'sine');
        this.ping(t + 0.09, 1318.5, 0.28, 0.065, 'sine');
        break;
      case 'rankUp': {
        const notes = [60, 64, 67, 72, 76, 79, 84];
        notes.forEach((midi, i) => this.ping(t + i * 0.095, midiToHz(midi), 0.42, 0.075, 'triangle'));
        this.sfxNoise(t + 0.7, 0.55, 0.04, 'highpass', 6000, 0.7);
        break;
      }
      case 'tick':
        this.ping(t, 920, 0.035, 0.035);
        break;
    }
    const guardTimer = globalThis.setTimeout(() => this.currentlyPlaying.delete(name), name === 'complete' ? 1400 : 900);
    const maybeUnref = guardTimer as unknown as { unref?: () => void };
    if (maybeUnref && typeof maybeUnref.unref === 'function') maybeUnref.unref();
  }

  private sfxTone(type: OscillatorType, hz: number, t: number, duration: number, volume: number, toHz?: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    if (toHz !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private sfxNoise(
    t: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    hz: number,
    q = 0.7,
    playbackRate = 1,
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = playbackRate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  private ping(t: number, hz: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
    this.sfxTone(type, hz, t, duration, volume);
    this.sfxTone('sine', hz * 2.01, t, duration * 0.65, volume * 0.22);
  }

  // -------------------------------------------------------------------------
  // Debug
  // -------------------------------------------------------------------------

  private installDebugGlobal(key: string): void {
    try {
      const target = globalThis as unknown as Record<string, unknown>;
      const fn = (): AudioDebugState => this.getAudioDebugState();
      target[key] = fn;
      this.debugGlobalKey = key;
      this.debugGlobalFn = fn;
    } catch {
      // ignore
    }
  }

  /** Interruption / resume status summary (also embedded in getAudioDebugState()). */
  getInterruptionDebugState(): InterruptionDebugState {
    const state = this.ctx ? String(this.ctx.state) : 'none';
    const interrupted = this.hiddenForVisibility || (!!this.ctx && state !== 'running' && state !== 'closed');
    return {
      active: interrupted,
      reason: this.interruptionReason,
      hidden: this.hiddenForVisibility,
      waitingForGesture: this.resumeBlocked,
      stateChanges: this.interruptionStats.stateChanges,
      suspends: this.interruptionStats.suspends,
      resumes: this.interruptionStats.resumes,
      resumeAttempts: this.interruptionStats.resumeAttempts,
      resumeFailures: this.interruptionStats.resumeFailures,
      lastError: this.interruptionStats.lastError,
      lastStateAt: this.interruptionStats.lastStateAt,
    };
  }

  /** Truthful runtime snapshot for browser tests and the debug overlay. */
  getAudioDebugState(): AudioDebugState {
    const now = this.clock();
    const speaking = this.speechHolders.size > 0;
    const gainsBase = computeEffectiveGains(this.settings, { speech: false });
    const rawGains = computeEffectiveGains(this.settings, { speech: speaking });
    const visibilityFactor = this.hiddenForVisibility ? 0 : 1;
    const gains: EffectiveGains =
      visibilityFactor === 1
        ? rawGains
        : { master: 0, music: 0, sfx: 0, ambience: 0, voice: 0 };
    const yard = this.yard.getDebugState();
    let cacheBytes = 0;
    for (const buffer of this.musicBufferCache.values()) {
      cacheBytes += buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    }
    const musicActive = this.musicTimer !== null || this.musicSource !== null;
    const state = this.ctx ? String(this.ctx.state) : 'none';
    const audibleNow = !!this.ctx && state === 'running' && !this.hiddenForVisibility && !this.disposed;
    const interrupted = this.hiddenForVisibility || (!!this.ctx && state !== 'running' && state !== 'closed');
    const voice = this.getVoiceState();
    const position = this.musicPositionInfo();
    const loopPeriodSec =
      this.musicLoopStart !== null && this.musicLoopEnd !== null
        ? Math.max(0, this.musicLoopEnd - this.musicLoopStart)
        : this.musicKind === 'synth'
          ? SYNTH_LOOP_SECONDS
          : null;
    return {
      unlocked: this.unlocked,
      hidden: this.hiddenForVisibility,
      contextState: this.ctx ? state : null,
      disposed: this.disposed,
      settings: { ...this.settings },
      gains,
      gainsBase,
      muted: this.settings.muteAll,
      speaking,
      voiceActive: this.speechHolders.has('legacy'),
      interrupted,
      resumeBlocked: this.resumeBlocked,
      interruption: this.getInterruptionDebugState(),
      master: {
        limiter: this.masterLimiter !== null,
        ceiling: MASTER_LIMIT,
        knee: MASTER_KNEE,
        highpassHz: this.masterHighpass ? MASTER_HIGHPASS_HZ : null,
        curvePoints: this.limiterCurve ? this.limiterCurve.length : 0,
        routedTo: this.masterLimiter ? 'limiter' : 'direct',
      },
      active: {
        music: musicActive,
        voice: this.voicePlaying,
        yardLoops: yard.activeLoops,
        ambience: yard.ambience !== null || yard.rain,
      },
      audible: {
        music: audibleNow && musicActive,
        voice: this.voicePlaying,
        yardLoops: audibleNow ? yard.activeLoops : 0,
        ambience: audibleNow && (yard.ambience !== null || yard.rain),
      },
      music: {
        active: musicActive,
        audible: audibleNow && musicActive,
        requestedCue: this.musicRequestedCue,
        playingCue: this.musicPlayingCue,
        source: this.musicKind,
        actualTrack: this.musicActualTrack,
        loading: this.musicLoading,
        loopStart: this.musicLoopStart,
        loopEnd: this.musicLoopEnd,
        ducked: speaking && this.musicGain !== null,
        switches: this.musicSwitchCount,
        failures: this.musicFailureCount,
        positionSec: position.positionSec,
        loopCount: position.loopCount,
        seeks: this.musicSeekCount,
        stops: this.musicStopCount,
        seamMode: this.musicKind === 'synth' ? 'none' : this.musicSeamMode,
        seamCrossfadeMs: SEAM_BRIDGE_MS,
        cacheBytes,
        cachedTracks: this.musicBufferCache.size,
        pendingTracks: this.musicFetching.size,
        fadingSources: this.fadingCount,
        loopPeriodSec,
      },
      voice,
      yard,
      counters: {
        musicSwitches: this.musicSwitchCount,
        musicFailures: this.musicFailureCount,
        voiceDeliveries: this.voiceCounters.deliveries,
        voiceEnded: this.voiceCounters.ended,
        voiceInterrupted: this.voiceCounters.interrupted,
        voiceErrors: this.voiceCounters.errors,
        yardPlays: yard.plays,
        yardFailures: yard.failures,
        yardFallbacks: yard.fallbacks,
        sfxSynth: this.synthSfxCount,
        voiceFallbacks: this.voiceCounters.fallbacks,
        voiceAuditions: this.voiceCounters.auditions,
        musicSeeks: this.musicSeekCount,
        musicStops: this.musicStopCount,
        stateChanges: this.interruptionStats.stateChanges,
        resumeBlocks: this.interruptionStats.resumeFailures,
      },
    };
  }
}

/** Bundled Gaffer voice clips (local Pocket "me" Cockney voice). No device TTS is used. */
export class GafferVoice {
  private audio: HTMLAudioElement | null = null;
  private enabled = true;
  private volume = 0.85;
  private familyFriendly = true;
  private lastSpokenAt = -Infinity;

  constructor(private readonly onAudible: (active: boolean) => void = () => {}) {}

  configure(settings: { voiceEnabled: boolean; voiceVolume: number; familyFriendly: boolean }): void {
    this.enabled = settings.voiceEnabled;
    this.volume = settings.voiceVolume;
    this.familyFriendly = settings.familyFriendly;
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, this.volume));
    if (!this.enabled) this.cancel();
  }

  get available(): boolean {
    return GAFFER_VOICE_COUNT > 0;
  }

  get isFamilyFriendly(): boolean {
    return this.familyFriendly;
  }

  speak(text: string, options: { rate?: number; pitch?: number; force?: boolean } = {}): boolean {
    if (!this.enabled || !text.trim()) return false;
    const clip = GAFFER_VOICE_CLIPS[text];
    if (!clip) return false;
    const now = performance.now();
    if (!options.force && now - this.lastSpokenAt < 2600) return false;
    this.lastSpokenAt = now;
    try {
      this.cancel();
      if (!this.audio) {
        this.audio = new Audio();
        this.audio.preload = 'auto';
        this.audio.addEventListener('playing', () => this.onAudible(true));
        this.audio.addEventListener('pause', () => this.onAudible(false));
        this.audio.addEventListener('ended', () => this.onAudible(false));
        this.audio.addEventListener('waiting', () => this.onAudible(false));
        this.audio.addEventListener('error', () => this.onAudible(false));
      }
      this.audio.src = new URL(`audio/voice/${clip}`, document.baseURI).href;
      this.audio.volume = Math.max(0, Math.min(1, this.volume));
      void this.audio.play().catch(() => {
        if (this.audio?.paused) this.onAudible(false);
      });
      return true;
    } catch {
      return false;
    }
  }

  cancel(): void {
    this.onAudible(false);
    if (!this.audio) return;
    this.audio.pause();
    try {
      this.audio.currentTime = 0;
    } catch {
      // A not-yet-loaded media element may reject setting currentTime; nothing else to do.
    }
  }
}
