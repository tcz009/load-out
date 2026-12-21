import cuesJson from './audio-data/cues.json';
import soundsJson from './audio-data/sounds.json';
import tracksJson from './audio-data/tracks.json';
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
  joinPackUrl,
  packBase,
  planMusicAttempts,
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
  type AmbienceOptions,
  type StopAllYardOptions,
  type YardDebugState,
  type YardLoopHandle,
  type YardLoopOptions,
  type YardPlayOptions,
  type YardSoundRow,
} from './audio-yard';

export * from './audio-settings';
export * from './audio-director';
export * from './audio-music';
export * from './audio-yard';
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
 * the `legacySfxMapping` constructor option; `playYard(id)` covers all 64 ids.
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
  tick: ['machine.reverse_beep'],
};

// ---------------------------------------------------------------------------
// Pack data — imported once at module evaluation, never fetched per call.
// ---------------------------------------------------------------------------

export const GAFFER_CUES: readonly GafferCue[] = cuesJson as unknown as GafferCue[];
export const YARD_SOUNDS: readonly YardSoundRow[] = soundsJson as unknown as YardSoundRow[];
export const MUSIC_TRACKS_PACK: readonly MusicTrackRow[] = tracksJson as unknown as MusicTrackRow[];

const GAFFER_CUE_BY_EVENT: ReadonlyMap<string, GafferCue> = new Map(GAFFER_CUES.map((cue) => [cue.event, cue]));
const GAFFER_CUE_EVENTS: readonly string[] = GAFFER_CUES.map((cue) => cue.event);

const MUSIC_FADE_SEC = 0.48;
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
  /** False when voice playback is disabled and this is a text-only subtitle. */
  audible: boolean;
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
}

export interface VoiceDebugState {
  /** True while a cue is audibly playing or a text-only subtitle timer is running. */
  active: boolean;
  /** True while the director's busy window or actual playback lock blocks a new cue. */
  busy: boolean;
  playing: boolean;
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
}

export interface AudioDebugState {
  unlocked: boolean;
  hidden: boolean;
  contextState: string | null;
  disposed: boolean;
  settings: AudioPreferences;
  /** Effective gains including master, muteAll and the current speech duck. */
  gains: EffectiveGains;
  gainsBase: EffectiveGains;
  muted: boolean;
  speaking: boolean;
  /** True while the legacy GafferVoice path holds the speech duck. */
  voiceActive: boolean;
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

/**
 * LOAD OUT audio director and mixer.
 *
 * Buses: master -> { music, sfx -> loop, ambience }; voice is a local
 * HTMLAudioElement whose volume is the effective voice bus gain. All new
 * assets are loaded lazily from `public/audio/packs/`; the old procedural
 * synth and suno soundtrack remain as fallbacks.
 */
export class AudioEngine {
  private readonly baseUrl: string;
  private readonly gafferBase: string;
  private readonly clock: () => number;
  private readonly random: () => number;
  private readonly useYardSamplesForLegacy: boolean;
  private readonly maxMusicBuffers: number;
  private readonly yard: YardController;
  private readonly director: GafferDirector;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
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

  // Music state
  private musicRequestedCue: MusicCueName = DEFAULT_MUSIC_CUE;
  private musicPlayingCue: MusicCueName | null = null;
  private musicKind: MusicSourceKind | null = null;
  private musicActualTrack: string | null = null;
  private musicLoopStart: number | null = null;
  private musicLoopEnd: number | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicSourceGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicLoadStarted = false;
  private musicLoading = false;
  private musicSerial = 0;
  private musicSwitchCount = 0;
  private musicFailureCount = 0;
  private musicBufferCache = new Map<string, AudioBuffer>();
  private musicFetching = new Map<string, Promise<AudioBuffer>>();

  // Synth state
  private nextStepTime = 0;
  private step = 0;

  // Voice state
  private speechListener: SpeechListener | null = null;
  private voiceAudio: HTMLAudioElement | null = null;
  private voiceCleanup: (() => void) | null = null;
  private voiceToken = 0;
  private voicePlaying = false;
  private voiceTextOnly = false;
  private voiceCurrent: VoiceDelivery | null = null;
  private voiceTimer: ReturnType<typeof setTimeout> | null = null;
  private voiceWatchdog: ReturnType<typeof setTimeout> | null = null;
  private voiceLastError: string | null = null;
  private lastVoiceEvent: string | null = null;
  private voiceCounters: VoiceCounters = { deliveries: 0, ended: 0, interrupted: 0, errors: 0 };

  // Yard state
  private desiredAmbience: { id: string; options: AmbienceOptions } | null = null;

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
    const yardBase = packBase(this.baseUrl, 'yard');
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
    this.director = createGafferDirector(GAFFER_CUES, this.random);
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
        this.masterGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain = ctx.createGain();
        this.loopGain = ctx.createGain();
        this.ambienceGain = ctx.createGain();
        this.synthGain = ctx.createGain();
        this.masterGain.connect(ctx.destination);
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.loopGain.connect(this.sfxGain);
        this.ambienceGain.connect(this.masterGain);
        this.synthGain.connect(this.musicGain);
        this.applyGains(true);
        this.noiseBuffer = this.makeNoiseBuffer();
      } catch {
        try {
          if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
            const closed = ctx.close();
            if (closed && typeof (closed as Promise<void>).catch === 'function') void (closed as Promise<void>).catch(() => undefined);
          }
        } catch {
          // ignore
        }
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.loopGain = null;
        this.ambienceGain = null;
        this.synthGain = null;
        return;
      }
      this.musicLoadStarted = true;
      void this.selectMusic();
    }
    try {
      if (this.ctx.state !== 'running') await this.ctx.resume();
      this.unlocked = this.ctx.state === 'running';
    } catch {
      this.unlocked = false;
    }
    if (this.unlocked && !this.hiddenForVisibility) {
      if (this.musicPlayingCue !== this.musicRequestedCue && !this.musicLoading) void this.selectMusic();
      if (this.desiredAmbience) this.yard.setAmbience(this.desiredAmbience.id, this.desiredAmbience.options);
    }
  }

  /**
   * Stop audio while the page is hidden. All Web Audio (music, loops, ambience,
   * one-shots) is paused by suspending the shared context; the new voice player
   * is an HTMLAudioElement, so it is interrupted explicitly (listener gets null).
   */
  async suspendForVisibility(): Promise<void> {
    this.hiddenForVisibility = true;
    if (this.voicePlaying) this.finishVoice(this.voiceToken, 'interrupted');
    this.unlocked = false;
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'running') await this.ctx.suspend();
    } catch {
      // A browser may already have suspended it; no further action needed.
    }
  }

  /** Resume after the page returns; music/loops continue from where they were paused. */
  async resumeForVisibility(): Promise<void> {
    if (!this.hiddenForVisibility) return;
    this.hiddenForVisibility = false;
    if (!this.ctx || this.disposed) return;
    try {
      if (this.ctx.state !== 'running') await this.ctx.resume();
      this.unlocked = this.ctx.state === 'running';
    } catch {
      this.unlocked = false;
    }
    if (!this.unlocked) return;
    if (this.musicPlayingCue !== this.musicRequestedCue && !this.musicLoading) void this.selectMusic();
    if (this.desiredAmbience) this.yard.setAmbience(this.desiredAmbience.id, this.desiredAmbience.options);
  }

  /** Release every source, buffer and node. Idempotent; the engine is unusable afterwards. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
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
    try {
      this.yard.dispose();
    } catch {
      // ignore
    }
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
      try {
        audio.pause();
        audio.removeAttribute('src');
        if (typeof audio.load === 'function') audio.load();
      } catch {
        // ignore
      }
    }
    this.voicePlaying = false;
    this.voiceCurrent = null;
    this.speechHolders.clear();
    for (const node of [this.musicGain, this.sfxGain, this.loopGain, this.ambienceGain, this.synthGain, this.masterGain]) {
      try {
        node?.disconnect();
      } catch {
        // ignore
      }
    }
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.loopGain = null;
    this.ambienceGain = null;
    this.synthGain = null;
    this.noiseBuffer = null;
    this.musicBufferCache.clear();
    this.musicFetching.clear();
    this.ctx = null;
    this.unlocked = false;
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
    const wasVoiceEnabled = this.settings.voiceEnabled;
    this.settings = mergeAudioPreferences(this.settings, settings as Partial<AudioPreferences>);
    if (wasVoiceEnabled && !this.settings.voiceEnabled && this.voicePlaying && !this.voiceTextOnly) {
      this.stopVoice();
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
    const master = clamp01(prefs.masterVolume) * (prefs.muteAll ? 0 : 1);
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
    this.applyVoiceVolume();
  }

  private applyVoiceVolume(): void {
    if (!this.voiceAudio) return;
    try {
      this.voiceAudio.volume = clamp01(computeEffectiveGains(this.settings).voice);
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
  setMusicCue(cue: MusicCueInput): void {
    if (this.disposed) return;
    const next = resolveMusicCue(cue);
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

  private async selectMusic(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.disposed || !this.musicLoadStarted) return;
    const cue = this.musicRequestedCue;
    if (this.hiddenForVisibility) return;
    if (this.musicPlayingCue === cue) return;
    const serial = ++this.musicSerial;
    this.musicLoading = true;
    const attempts = planMusicAttempts(cue, MUSIC_TRACKS_PACK_DATA, this.baseUrl);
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
      // Every supplied and legacy file failed: keep the procedural soundtrack.
      this.startSynthForCue(cue);
      return;
    }
    this.playMusicAttempt(chosen.attempt, chosen.buffer);
  }

  private async loadMusicBuffer(attempt: MusicAttempt, ctx: AudioContext): Promise<AudioBuffer | null> {
    const key = attempt.url;
    const cached = this.musicBufferCache.get(key);
    if (cached) {
      this.musicBufferCache.delete(key);
      this.musicBufferCache.set(key, cached);
      return cached;
    }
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
      const buffer = await ctx.decodeAudioData(bytes);
      if (!buffer || typeof buffer.duration !== 'number' || !(buffer.duration > 0)) {
        throw new Error(`Invalid decoded music buffer for ${attempt.file}`);
      }
      return buffer;
    })();
    this.musicFetching.set(key, task);
    const clear = (): void => {
      if (this.musicFetching.get(key) === task) this.musicFetching.delete(key);
    };
    void task.then(clear, clear);
    let buffer: AudioBuffer;
    try {
      buffer = await task;
    } catch {
      return null;
    }
    if (this.disposed) return null;
    this.musicBufferCache.delete(key);
    this.musicBufferCache.set(key, buffer);
    while (this.musicBufferCache.size > this.maxMusicBuffers) {
      const oldest = this.musicBufferCache.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.musicBufferCache.delete(oldest);
    }
    return buffer;
  }

  private playMusicAttempt(attempt: MusicAttempt, buffer: AudioBuffer): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus || this.disposed) return;
    const now = ctx.currentTime;
    const loop = resolveMusicLoop(attempt, buffer.duration);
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
      fader.gain.linearRampToValueAtTime(1, now + MUSIC_FADE_SEC);
    } catch {
      this.startSynthForCue(attempt.logicalCue);
      return;
    }
    source.onended = () => {
      try {
        source.disconnect();
        fader.disconnect();
      } catch {
        // ignore
      }
    };
    try {
      source.start(now);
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
    this.fadeOutCurrentMusic(now, MUSIC_FADE_SEC);
    this.musicSource = source;
    this.musicSourceGain = fader;
    this.musicPlayingCue = attempt.logicalCue;
    this.musicKind = attempt.kind;
    this.musicActualTrack = attempt.file;
    this.musicLoopStart = loop.loopStart;
    this.musicLoopEnd = loop.loopEnd;
    this.musicSwitchCount += 1;
  }

  /** Fade out and stop the current buffer source (never the synth). */
  private fadeOutCurrentMusic(now: number, fade: number): void {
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
      src.stop(now + fade + 0.02);
    } catch {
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
    this.musicSwitchCount += 1;
  }

  private startSynthMusic(): void {
    if (!this.ctx || !this.musicGain || !this.synthGain || this.musicTimer !== null) return;
    try {
      this.synthGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.synthGain.gain.setValueAtTime(SYNTH_TRIM, this.ctx.currentTime);
    } catch {
      // ignore
    }
    this.nextStepTime = this.ctx.currentTime + 0.12;
    this.step = 0;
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
    if (active) this.speechHolders.add('legacy');
    else this.speechHolders.delete('legacy');
    this.applyGains();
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
    return typeof event === 'string' && GAFFER_CUE_BY_EVENT.has(event);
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
   */
  requestVoice(eligibleEvents: readonly string[], options: VoiceRequestOptions = {}): VoiceDelivery | null {
    if (this.disposed || this.hiddenForVisibility) return null;
    const mode = options.mode ?? this.settings.banterFrequency;
    if (!isBanterFrequency(mode) || mode === 'off') return null;
    const audible = this.settings.voiceEnabled === true;
    const subtitles = this.settings.subtitles === true;
    if (!audible && !subtitles) return null;
    const force = options.force === true;
    if (this.voicePlaying && !force) return null;
    if (force && this.voicePlaying) this.stopVoice();
    const familyFriendly = options.familyFriendly ?? this.settings.familyFriendly;
    let eligible: readonly string[] = Array.isArray(eligibleEvents) ? eligibleEvents : [];
    if (familyFriendly) eligible = filterEligibleByFamilyFriendly(GAFFER_CUES, eligible, true);
    const now = this.clock();
    const choice = this.director.choose(eligible, now, mode, { force });
    if (!choice) return null;
    const delivery: VoiceDelivery = {
      event: choice.event,
      caption: choice.caption,
      seconds: choice.seconds,
      take: choice.take,
      file: choice.file,
      url: joinPackUrl(this.gafferBase, choice.file),
      category: choice.category,
      optional: choice.optional,
      audible,
    };
    this.lastVoiceEvent = choice.event;
    this.voiceCounters.deliveries += 1;
    if (audible) this.beginVoiceAudio(delivery);
    else this.beginVoiceTextOnly(delivery);
    return delivery;
  }

  /** Interrupt the current cue; the speech listener receives null and the lock is released. */
  stopVoice(): void {
    if (!this.voicePlaying) return;
    this.finishVoice(this.voiceToken, 'interrupted');
  }

  /** Alias for stopVoice. */
  cancelVoice(): void {
    this.stopVoice();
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
    return audio;
  }

  private attachVoiceAudio(audio: HTMLAudioElement, token: number): void {
    try {
      this.voiceCleanup?.();
    } catch {
      // ignore
    }
    const onEnded = (): void => this.finishVoice(token, 'ended');
    const onError = (): void => this.finishVoice(token, 'error');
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

  private beginVoiceAudio(delivery: VoiceDelivery): void {
    const token = ++this.voiceToken;
    this.voicePlaying = true;
    this.voiceTextOnly = false;
    this.voiceCurrent = delivery;
    this.voiceLastError = null;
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
        void (result as Promise<void>).catch(() => {
          this.voiceLastError = 'play() rejected';
          this.finishVoice(token, 'error');
        });
      }
      if (this.voiceWatchdog !== null) clearTimeout(this.voiceWatchdog);
      this.voiceWatchdog = setTimeout(
        () => {
          if (token === this.voiceToken && this.voicePlaying) {
            this.voiceLastError = 'playback end event timed out';
            this.finishVoice(token, 'error');
          }
        },
        Math.max(1500, (delivery.seconds + 4) * 1000),
      );
    } catch {
      this.voiceLastError = 'audio playback could not start';
      this.finishVoice(token, 'error');
    }
  }

  private beginVoiceTextOnly(delivery: VoiceDelivery): void {
    const token = ++this.voiceToken;
    this.voicePlaying = true;
    this.voiceTextOnly = true;
    this.voiceCurrent = delivery;
    this.fireSpeech(delivery);
    if (this.voiceTimer !== null) clearTimeout(this.voiceTimer);
    this.voiceTimer = setTimeout(() => this.finishVoice(token, 'ended'), Math.max(200, delivery.seconds * 1000));
  }

  private finishVoice(token: number, reason: VoiceEndReason): void {
    if (token !== this.voiceToken || !this.voicePlaying) return;
    const wasTextOnly = this.voiceTextOnly;
    this.voicePlaying = false;
    this.voiceTextOnly = false;
    this.voiceCurrent = null;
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
    else if (reason === 'error') this.voiceCounters.errors += 1;
    else this.voiceCounters.interrupted += 1;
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
    this.applyGains();
    this.fireSpeech(null);
  }

  getVoiceState(): VoiceDebugState {
    const now = this.clock();
    return {
      active: this.voicePlaying,
      busy: this.voicePlaying || now < this.director.busyUntil,
      playing: this.voicePlaying,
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

  /** One-shot yard sample. Resolves true when the sample started, false on fallback/unavailable. */
  playYard(id: string, options: YardPlayOptions = {}): Promise<boolean> {
    if (this.disposed || !this.ctx || this.hiddenForVisibility) {
      return Promise.resolve(false);
    }
    return this.yard.play(id, options);
  }

  /** Start a looping yard sample (machinery / castors / chain). Remember to stop it on exit. */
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
    return this.yard.startLoop(id, options);
  }

  /**
   * Venue ambience bed (`venue.warehouse` or short alias `warehouse`), with an
   * optional `venue.rain_on_roof` second layer. Default fade 1 s. `null` fades
   * both out. If called before unlock / while hidden it is applied on resume.
   */
  setAmbience(id: string | null, options: AmbienceOptions = {}): void {
    if (this.disposed) return;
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

  /** Stop all yard loops, one-shots and ambience; releases decoded buffers unless `release:false`. */
  stopAllYard(options: StopAllYardOptions = {}): void {
    this.desiredAmbience = null;
    this.yard.stopAll(options);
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

  /** Truthful runtime snapshot for browser tests and the debug overlay. */
  getAudioDebugState(): AudioDebugState {
    const now = this.clock();
    const speaking = this.speechHolders.size > 0;
    const gainsBase = computeEffectiveGains(this.settings, { speech: false });
    const gains = computeEffectiveGains(this.settings, { speech: speaking });
    const yard = this.yard.getDebugState();
    const musicActive = this.musicTimer !== null || this.musicSource !== null;
    const audibleNow =
      !!this.ctx && this.ctx.state === 'running' && !this.hiddenForVisibility && !this.disposed;
    return {
      unlocked: this.unlocked,
      hidden: this.hiddenForVisibility,
      contextState: this.ctx ? this.ctx.state : null,
      disposed: this.disposed,
      settings: { ...this.settings },
      gains,
      gainsBase,
      muted: this.settings.muteAll,
      speaking,
      voiceActive: this.speechHolders.has('legacy'),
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
      },
      voice: {
        active: this.voicePlaying,
        busy: this.voicePlaying || now < this.director.busyUntil,
        playing: this.voicePlaying,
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
      },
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
