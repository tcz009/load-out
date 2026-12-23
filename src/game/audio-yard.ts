/**
 * The Yard sound library: lazy decoded samples, one-shots, managed loops and
 * venue ambience (with an optional rain layer). Uses the AudioContext and bus
 * nodes owned by AudioEngine — it never creates a context of its own.
 *
 * Buffers are fetched + decoded on first use and kept in a bounded LRU cache
 * (`maxBuffers`, default 24). Failed loads are remembered so repeated triggers
 * fall back immediately instead of hammering a missing file; `release()` /
 * `stopAllYard()` clear that state.
 */

export const YARD_MIN_RATE = 0.65;
export const YARD_MAX_RATE = 1.5;
export const YARD_MIN_VOLUME = 0;
export const YARD_MAX_VOLUME = 4;
export const DEFAULT_YARD_FADE = 0.09;
export const DEFAULT_LOOP_FADE = 0.12;
export const DEFAULT_AMBIENCE_FADE = 1;
export const DEFAULT_RAIN_VOLUME = 0.6;
export const DEFAULT_MAX_YARD_BUFFERS = 24;
export const RAIN_LAYER_ID = 'venue.rain_on_roof';

export interface YardSoundRow {
  id: string;
  file: string;
  loop: boolean;
  seconds: number;
  gain: number;
}

export type YardFallback = string | (() => void) | null | undefined;

export interface YardPlayOptions {
  /** Multiplier on the manifest gain (default 1, clamped 0..4). */
  volume?: number;
  /** Playback rate (default 1, clamped 0.65..1.5). */
  rate?: number;
  /** Invoked once if the sample is missing or fails to fetch / decode. */
  fallback?: YardFallback;
  /** Limit one-shot playback time in seconds; a brief fade avoids a cut tail. */
  maxDuration?: number;
  /** Optional owner cancellation: stop a playing shot or prevent a late decode from starting it. */
  signal?: AbortSignal;
  /** Optional anti-double guard, e.g. 150 for repeated physics contacts. */
  dedupeMs?: number;
}

/**
 * A controllable procedural loop supplied by the engine when a dedicated Yard
 * loop cannot be loaded (e.g. engine hum, hydraulic, castor or chain).
 */
export interface YardFallbackLoop {
  /** Short debug label, e.g. the synth-loop kind. */
  target?: string;
  setRate(rate: number): void;
  setVolume(volume: number): void;
  stop(fade?: number): void;
}

export type YardFallbackLoopFactory = (id: string, volume: number, rate: number) => YardFallbackLoop | null;

export interface YardLoopOptions {
  volume?: number;
  rate?: number;
  fadeIn?: number;
  /**
   * Explicit caller fallback (old synth one-shot or callback). When provided,
   * it wins over the engine's default synth-loop fallback.
   */
  fallback?: YardFallback;
  /**
   * Engine-level default: when no explicit `fallback` is given and the sample
   * fails, adopt this controllable loop instead (keeps `ready=true`/`active`,
   * honours setRate/setVolume/stop and the speech duck).
   */
  fallbackLoop?: YardFallbackLoopFactory;
}

export interface YardLoopHandle {
  readonly id: string;
  /** Resolves true once the loop is playing, false if it failed or was stopped first. */
  readonly ready: Promise<boolean>;
  readonly active: boolean;
  setRate(rate: number): void;
  setVolume(volume: number): void;
  stop(fade?: number): void;
}

export interface AmbienceOptions {
  /** Add the `venue.rain_on_roof` layer on top of the venue bed. */
  rain?: boolean;
  /** Multiplier on the bed's manifest gain (default 1). */
  volume?: number;
  /** Multiplier on the rain layer's manifest gain (default 0.6). */
  rainVolume?: number;
  /** Fade in/out time in seconds (default 1). */
  fade?: number;
}

export interface StopAllYardOptions {
  /** Fade for loops and one-shots; ambience uses this or its 1 s default. */
  fade?: number;
  /** Release decoded buffers (default true). Pass false to keep the cache warm. */
  release?: boolean;
}

export interface YardFallbackRecord {
  /** Yard sound id (canonical when known). */
  id: string;
  kind: 'sfx' | 'callback' | 'synth-loop';
  /** Synth SFX name, synth-loop kind, or null for an opaque callback. */
  target: string | null;
}

export interface YardDebugState {
  ambienceCacheBytes?: number;
  effectsCacheBytes?: number;
  decoded: number;
  pending: number;
  activeLoops: number;
  activeOneShots: number;
  ambience: string | null;
  rain: boolean;
  plays: number;
  failures: number;
  fallbacks: number;
  loopsStarted: number;
  bufferCount: number;
  lastError: string | null;
  failed: number;
  maxBuffers: number;
  ambienceRequested: string | null;
  /** Per-id views for diagnostics (all 64 ids can be probed via getSoundStatus). */
  loadedIds: string[];
  pendingIds: string[];
  failedIds: string[];
  activeLoopIds: string[];
  /** The most recent fallback that actually ran, with its honest kind/target. */
  lastFallback: YardFallbackRecord | null;
}

export interface YardHost {
  getContext(): AudioContext | null;
  /** One-shot effects bus (sfx volume, not ducked by speech). */
  getOneShotBus(): GainNode | null;
  /** Yard loops bus (sfx volume, ducked ~6 dB by speech). */
  getLoopBus(): GainNode | null;
  /** Venue ambience bus (ambience volume, ducked ~6 dB by speech). */
  getAmbienceBus(): GainNode | null;
  isHidden(): boolean;
  /** Used when a `fallback` is supplied as a legacy sfx name. */
  playLegacyFallback?(sfx: string): void;
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

export function clampYardRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(YARD_MAX_RATE, Math.max(YARD_MIN_RATE, rate));
}

export function clampYardVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 1;
  return Math.min(YARD_MAX_VOLUME, Math.max(YARD_MIN_VOLUME, volume));
}

/** Manifest starting gain multiplied by a caller volume multiplier. */
export function yardGain(row: Pick<YardSoundRow, 'gain'>, volume = 1): number {
  const base = Number.isFinite(row.gain) ? Math.max(0, row.gain) : 0;
  return base * clampYardVolume(volume);
}

/**
 * Resolve an exact id (`machine.diesel_idle`) or a unique short alias
 * (`diesel_idle`, `warehouse`, `ratchet`, `rain_on_roof`). Ambiguous aliases
 * return undefined rather than guessing.
 */
export function findYardRow(manifest: readonly YardSoundRow[], id: string): YardSoundRow | undefined {
  const query = typeof id === 'string' ? id.trim() : '';
  if (!query) return undefined;
  const exact = manifest.find((row) => row.id === query);
  if (exact) return exact;
  const matches = manifest.filter((row) => row.id.endsWith(`.${query}`));
  return matches.length === 1 ? matches[0] : undefined;
}

export function validateYardManifest(manifest: readonly YardSoundRow[]): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const row of manifest) {
    if (!row || typeof row.id !== 'string' || !row.id) {
      issues.push('row without id');
      continue;
    }
    if (seen.has(row.id)) issues.push(`duplicate sound id ${row.id}`);
    seen.add(row.id);
    if (typeof row.file !== 'string' || !row.file) issues.push(`${row.id}: missing file`);
    if (typeof row.gain !== 'number' || !Number.isFinite(row.gain) || row.gain < 0) {
      issues.push(`${row.id}: invalid gain`);
    }
    if (typeof row.seconds !== 'number' || !Number.isFinite(row.seconds) || row.seconds <= 0) {
      issues.push(`${row.id}: invalid seconds`);
    }
  }
  return issues;
}

function joinUrl(base: string, file: string): string {
  const dir = base.endsWith('/') ? base : `${base}/`;
  try {
    return new URL(file, dir).href;
  } catch {
    return `${dir}${file}`;
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function clampFade(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(10, Math.max(0.01, value));
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

interface DecodedEntry {
  buffer: AudioBuffer;
  lastUsed: number;
}

interface LoopRuntime {
  id: string;
  row: YardSoundRow;
  src: AudioBufferSourceNode;
  gain: GainNode;
  busKind: 'loop' | 'ambience';
  volume: number;
  rate: number;
  stopped: boolean;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  setRate(rate: number): void;
  setVolume(volume: number): void;
  stop(fade?: number): void;
}

interface LoopEntry {
  requestedId: string;
  row: YardSoundRow | null;
  runtime: LoopRuntime | YardFallbackLoop | null;
  handle: YardLoopHandle | null;
  stopped: boolean;
  failed: boolean;
  rate: number;
  volume: number;
}

interface OneShot {
  id: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
  ctx: AudioContext;
  stopped: boolean;
  abortCleanup?: () => void;
  stop(fade: number): void;
}

export interface YardControllerOptions {
  maxBuffers?: number;
  now?: () => number;
}

export class YardController {
  private readonly manifest: readonly YardSoundRow[];
  private readonly baseUrl: string;
  private readonly host: YardHost;
  private readonly maxBuffers: number;
  private readonly now: () => number;

  private readonly decoded = new Map<string, DecodedEntry>();
  private readonly pending = new Map<string, Promise<AudioBuffer>>();
  private readonly failed = new Set<string>();
  private readonly releaseOnLoad = new Set<string>();
  private readonly lastPlayedAt = new Map<string, number>();

  private readonly loops = new Set<LoopEntry>();
  private readonly oneShots = new Set<OneShot>();

  private currentAmbience: LoopRuntime | null = null;
  private currentAmbienceId: string | null = null;
  private currentRain: LoopRuntime | null = null;
  private bedRequestedId: string | null = null;
  private ambienceToken = 0;

  private epoch = 0;
  private cacheEpoch = 0;
  private useTick = 0;
  private disposed = false;

  private plays = 0;
  private failures = 0;
  private fallbacks = 0;
  private loopsStarted = 0;
  private lastError: string | null = null;
  private lastFallback: YardFallbackRecord | null = null;

  constructor(
    host: YardHost,
    manifest: readonly YardSoundRow[],
    baseUrl: string,
    options: YardControllerOptions = {},
  ) {
    this.host = host;
    this.manifest = manifest;
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    const max = options.maxBuffers;
    this.maxBuffers = typeof max === 'number' && Number.isFinite(max) && max >= 1 ? Math.floor(max) : DEFAULT_MAX_YARD_BUFFERS;
    this.now =
      options.now ??
      (() => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()));
  }

  /** Resolve an id / alias to the canonical manifest row. */
  resolve(id: string): YardSoundRow | undefined {
    return findYardRow(this.manifest, id);
  }

  /** True when the sample cannot currently play (unknown id or a remembered failure). */
  isKnownUnavailable(id: string): boolean {
    const row = findYardRow(this.manifest, id);
    if (!row) return true;
    return this.failed.has(row.id);
  }

  get soundIds(): string[] {
    return this.manifest.map((row) => row.id);
  }

  /** Decode a small set of samples ahead of time (e.g. current venue + machine). */
  async preload(ids: string | readonly string[]): Promise<void> {
    if (this.disposed || !this.host.getContext()) return;
    const list = typeof ids === 'string' ? [ids] : ids;
    const rows: YardSoundRow[] = [];
    for (const raw of list) {
      const row = findYardRow(this.manifest, raw);
      if (row && !rows.some((candidate) => candidate.id === row.id)) rows.push(row);
    }
    await Promise.all(
      rows.map(async (row) => {
        try {
          await this.loadBuffer(row);
        } catch (error) {
          this.failures += 1;
          this.lastError = `${row.id}: ${errorText(error)}`;
        }
      }),
    );
  }

  // ----- Lazy decode + bounded cache ---------------------------------------

  private loadBuffer(row: YardSoundRow): Promise<AudioBuffer> {
    const id = row.id;
    if (this.failed.has(id)) return Promise.reject(new Error(`Sound unavailable: ${id}`));
    const cached = this.decoded.get(id);
    if (cached) {
      cached.lastUsed = ++this.useTick;
      this.decoded.delete(id);
      this.decoded.set(id, cached);
      return Promise.resolve(cached.buffer);
    }
    const inflight = this.pending.get(id);
    if (inflight) return inflight;
    const ctx = this.host.getContext();
    if (!ctx) return Promise.reject(new Error('Audio context not ready'));
    const cacheEpoch = this.cacheEpoch;
    const task = (async (): Promise<AudioBuffer> => {
      try {
        const response = await fetch(joinUrl(this.baseUrl, row.file));
        if (!response || response.ok === false) {
          throw new Error(`HTTP ${response ? response.status : 'error'} for ${row.file}`);
        }
        const bytes = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(bytes);
        if (!buffer || typeof buffer.duration !== 'number' || !(buffer.duration > 0)) {
          throw new Error(`Decoded buffer invalid for ${row.id}`);
        }
        if (cacheEpoch === this.cacheEpoch) {
          if (this.releaseOnLoad.has(id)) {
            this.releaseOnLoad.delete(id);
          } else {
            this.decoded.set(id, { buffer, lastUsed: ++this.useTick });
            this.enforceCacheLimit();
          }
        }
        return buffer;
      } catch (error) {
        if (cacheEpoch === this.cacheEpoch) this.failed.add(id);
        throw error;
      }
    })();
    this.pending.set(id, task);
    const clear = (): void => {
      if (this.pending.get(id) === task) this.pending.delete(id);
    };
    void task.then(clear, clear);
    // Callers may abandon the promise (preload, scene switch); never let it become unhandled.
    void task.catch(() => undefined);
    return task;
  }

  private enforceCacheLimit(): void {
    if (this.decoded.size <= this.maxBuffers) return;
    const pinned = new Set<string>();
    for (const entry of this.loops) {
      if (entry.row) pinned.add(entry.row.id);
    }
    if (this.currentAmbience) pinned.add(this.currentAmbience.id);
    if (this.currentRain) pinned.add(this.currentRain.id);
    for (const key of [...this.decoded.keys()]) {
      if (this.decoded.size <= this.maxBuffers) break;
      if (pinned.has(key)) continue;
      this.decoded.delete(key);
    }
  }

  private releaseAllBuffers(): void {
    this.cacheEpoch += 1;
    this.decoded.clear();
    this.failed.clear();
    this.releaseOnLoad.clear();
    this.lastPlayedAt.clear();
  }

  /** Release one decoded buffer (and any remembered failure for it). */
  release(id: string): void {
    const key = findYardRow(this.manifest, id)?.id ?? id;
    this.decoded.delete(key);
    this.failed.delete(key);
    this.lastPlayedAt.delete(key);
    if (this.pending.has(key)) this.releaseOnLoad.add(key);
  }

  private invokeFallback(fallback: YardFallback): void {
    if (!fallback) return;
    try {
      if (typeof fallback === 'function') fallback();
      else if (typeof fallback === 'string') this.host.playLegacyFallback?.(fallback);
    } catch {
      // A fallback callback must never break the engine.
    }
  }

  /** Record and run a caller-provided fallback (string SfxName or callback). */
  private useFallback(id: string, fallback: YardFallback): void {
    if (!fallback) return;
    this.fallbacks += 1;
    if (typeof fallback === 'string') {
      this.lastFallback = { id, kind: 'sfx', target: fallback };
    } else {
      this.lastFallback = { id, kind: 'callback', target: null };
    }
    this.invokeFallback(fallback);
  }

  /** Per-id state for the diagnostics panel. */
  getSoundStatus(id: string): 'unknown' | 'idle' | 'pending' | 'cached' | 'failed' {
    const row = findYardRow(this.manifest, id);
    if (!row) return 'unknown';
    if (this.decoded.has(row.id)) return 'cached';
    if (this.pending.has(row.id)) return 'pending';
    if (this.failed.has(row.id)) return 'failed';
    return 'idle';
  }

  // ----- One-shots ----------------------------------------------------------

  async play(id: string, options: YardPlayOptions = {}): Promise<boolean> {
    if (this.disposed || options.signal?.aborted) return false;
    const row = findYardRow(this.manifest, id);
    if (!row) {
      this.failures += 1;
      this.lastError = `Unknown sound: ${id}`;
      if (options.fallback) this.useFallback(id, options.fallback);
      return false;
    }
    const ctx = this.host.getContext();
    if (!ctx || this.host.isHidden()) return false;

    const dedupeMs = typeof options.dedupeMs === 'number' && Number.isFinite(options.dedupeMs) ? Math.max(0, options.dedupeMs) : 0;
    if (dedupeMs > 0) {
      const previous = this.lastPlayedAt.get(row.id);
      if (previous !== undefined && this.now() - previous < dedupeMs) return false;
    }

    const epoch = this.epoch;
    let buffer: AudioBuffer;
    try {
      buffer = await this.loadBuffer(row);
    } catch (error) {
      if (this.disposed || epoch !== this.epoch || options.signal?.aborted) return false;
      this.failures += 1;
      this.lastError = `${row.id}: ${errorText(error)}`;
      this.useFallback(row.id, options.fallback);
      return false;
    }
    if (this.disposed || epoch !== this.epoch || this.host.isHidden() || options.signal?.aborted) return false;
    const bus = this.host.getOneShotBus();
    if (!bus) return false;

    try {
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // A browser may refuse resume outside a gesture; start() still queues.
    }

    let created: OneShot | undefined;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      src.loop = false;
      try {
        src.playbackRate.value = clampYardRate(options.rate ?? 1);
      } catch {
        // Some minimal contexts expose playbackRate as read-only in tests; ignore.
      }
      const target = yardGain(row, options.volume ?? 1);
      gain.gain.setValueAtTime(target, now);
      src.connect(gain);
      gain.connect(bus);

      const oneShot: OneShot = {
        id: row.id,
        src,
        gain,
        ctx,
        stopped: false,
        stop: (fade: number) => {
          if (oneShot.stopped) return;
          oneShot.stopped = true;
          oneShot.abortCleanup?.();
          this.oneShots.delete(oneShot);
          const t = ctx.currentTime;
          const f = clampFade(fade, DEFAULT_YARD_FADE);
          try {
            const level = gain.gain;
            if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(t);
            else {
              const current = level.value;
              level.cancelScheduledValues(t);
              level.setValueAtTime(current, t);
            }
            level.linearRampToValueAtTime(0, t + f);
            src.stop(t + f + 0.02);
          } catch {
            this.disposeOneShot(oneShot);
          }
        },
      };
      created = oneShot;
      if (options.signal) {
        const signal=options.signal;
        const abort=()=>oneShot.stop(DEFAULT_YARD_FADE);
        signal.addEventListener('abort',abort,{once:true});
        oneShot.abortCleanup=()=>signal.removeEventListener('abort',abort);
      }
      src.onended = () => this.disposeOneShot(oneShot);
      this.oneShots.add(oneShot);
      // Clamp by actual playback rate and fade before the explicit end.
      const duration = options.maxDuration;
      if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0 && duration < buffer.duration / clampYardRate(options.rate ?? 1)) {
        const end = now + duration;
        gain.gain.setValueAtTime(target, Math.max(now, end - Math.min(0.06, duration / 2)));
        gain.gain.linearRampToValueAtTime(0, end);
        src.start(now, 0, duration * clampYardRate(options.rate ?? 1));
      } else src.start(now);
      this.plays += 1;
      this.lastPlayedAt.set(row.id, this.now());
      return true;
    } catch (error) {
      if (created) this.disposeOneShot(created);
      if (options.signal?.aborted) return false;
      this.failures += 1;
      this.lastError = `${row.id}: ${errorText(error)}`;
      this.useFallback(row.id, options.fallback);
      return false;
    }
  }

  private disposeOneShot(oneShot: OneShot): void {
    oneShot.stopped = true;
    oneShot.abortCleanup?.();
    this.oneShots.delete(oneShot);
    try {
      oneShot.src.onended = null;
      oneShot.src.disconnect();
      oneShot.gain.disconnect();
    } catch {
      // Already disconnected.
    }
  }

  // ----- Loops ---------------------------------------------------------------

  private spawnLoop(
    row: YardSoundRow,
    buffer: AudioBuffer,
    bus: GainNode,
    busKind: 'loop' | 'ambience',
    volume: number,
    rate: number,
    fadeIn: number,
    onEnded: (runtime: LoopRuntime) => void,
  ): LoopRuntime | null {
    const controller = this;
    const ctx = this.host.getContext();
    if (!ctx) return null;
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      try {
        src.loopStart = 0;
        src.loopEnd = buffer.duration;
      } catch {
        // Optional loop-point support; looping the buffer is the fallback.
      }
      try {
        src.playbackRate.value = clampYardRate(rate);
      } catch {
        // ignore
      }
      const target = yardGain(row, volume);
      const now = ctx.currentTime;
      const fade = Number.isFinite(fadeIn) ? Math.max(0.01, Math.min(5, fadeIn)) : DEFAULT_YARD_FADE;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(target, now + fade);
      src.connect(gain);
      gain.connect(bus);

      const runtime: LoopRuntime = {
        id: row.id,
        row,
        src,
        gain,
        busKind,
        volume: clampYardVolume(volume),
        rate: clampYardRate(rate),
        stopped: false,
        cleanupTimer: null,
        setRate(next: number) {
          runtime.rate = clampYardRate(next);
          const c = controller.host.getContext();
          if (!c) return;
          try {
            runtime.src.playbackRate.setTargetAtTime(runtime.rate, c.currentTime, 0.055);
          } catch {
            try {
              runtime.src.playbackRate.value = runtime.rate;
            } catch {
              // ignore
            }
          }
        },
        setVolume(next: number) {
          runtime.volume = clampYardVolume(next);
          const c = controller.host.getContext();
          if (!c || runtime.stopped) return;
          const value = yardGain(row, runtime.volume);
          try {
            const level = runtime.gain.gain;
            const nowT = c.currentTime;
            if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(nowT);
            else level.cancelScheduledValues(nowT);
            level.setTargetAtTime(value, nowT, 0.06);
          } catch {
            // ignore
          }
        },
        stop(fadeSeconds?: number) {
          if (runtime.stopped) return;
          runtime.stopped = true;
          const c = controller.host.getContext();
          const f = clampFade(fadeSeconds ?? DEFAULT_LOOP_FADE, DEFAULT_LOOP_FADE);
          if (!c) {
            controller.disposeLoop(runtime, onEnded);
            return;
          }
          try {
            const t = c.currentTime;
            const level = runtime.gain.gain;
            if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(t);
            else {
              const current = level.value;
              level.cancelScheduledValues(t);
              level.setValueAtTime(current, t);
            }
            level.linearRampToValueAtTime(0, t + f);
            runtime.src.stop(t + f + 0.02);
            runtime.cleanupTimer = setTimeout(
              () => controller.disposeLoop(runtime, onEnded),
              Math.max(50, (f + 0.5) * 1000),
            );
          } catch {
            controller.disposeLoop(runtime, onEnded);
          }
        },
      };
      src.onended = () => {
        controller.disposeLoop(runtime, onEnded);
      };
      src.start(now);
      return runtime;
    } catch {
      return null;
    }
  }

  private disposeLoop(runtime: LoopRuntime, onEnded: (runtime: LoopRuntime) => void): void {
    if (runtime.cleanupTimer !== null) {
      clearTimeout(runtime.cleanupTimer);
      runtime.cleanupTimer = null;
    }
    try {
      runtime.src.onended = null;
      runtime.src.disconnect();
      runtime.gain.disconnect();
    } catch {
      // Already disconnected.
    }
    onEnded(runtime);
  }

  startLoop(id: string, options: YardLoopOptions = {}): YardLoopHandle {
    let resolveReady: (value: boolean) => void = () => undefined;
    const ready = new Promise<boolean>((resolve) => {
      resolveReady = resolve;
    });
    let settled = false;
    const settle = (value: boolean): void => {
      if (settled) return;
      settled = true;
      resolveReady(value);
    };
    const entry: LoopEntry = {
      requestedId: id,
      row: findYardRow(this.manifest, id) ?? null,
      runtime: null,
      handle: null,
      stopped: false,
      failed: false,
      rate: clampYardRate(options.rate ?? 1),
      volume: clampYardVolume(options.volume ?? 1),
    };
    const handle: YardLoopHandle = {
      id: entry.row?.id ?? id,
      ready,
      get active() {
        return !entry.stopped;
      },
      setRate: (next: number) => {
        entry.rate = clampYardRate(next);
        if (entry.runtime) entry.runtime.setRate(entry.rate);
      },
      setVolume: (next: number) => {
        entry.volume = clampYardVolume(next);
        if (entry.runtime) entry.runtime.setVolume(entry.volume);
      },
      stop: (fade?: number) => {
        if (entry.stopped) return;
        entry.stopped = true;
        this.loops.delete(entry);
        if (entry.runtime) entry.runtime.stop(fade ?? DEFAULT_LOOP_FADE);
        settle(false);
      },
    };
    entry.handle = handle;
    if (this.disposed) {
      entry.stopped = true;
      settle(false);
      return handle;
    }
    this.loops.add(entry);
    void this.runLoop(entry, options, settle);
    return handle;
  }

  /**
   * A loop sample could not be loaded/started. Try, in order: the caller's
   * explicit `fallback` (old one-shot synth/callback) or, when the caller gave
   * none, the engine's controllable synth-loop fallback. Otherwise settle false.
   * Returns true when a synthetic loop was adopted and the handle stays active.
   */
  private handleLoopFailure(
    entry: LoopEntry,
    options: YardLoopOptions,
    settle: (value: boolean) => void,
    message: string,
    allowFallback: boolean,
  ): boolean {
    this.failures += 1;
    this.lastError = message;
    const id = entry.row?.id ?? entry.requestedId;
    if (allowFallback) {
      if (options.fallback) {
        this.useFallback(id, options.fallback);
      } else if (options.fallbackLoop && entry.row) {
        let control: YardFallbackLoop | null = null;
        try {
          control = options.fallbackLoop(entry.row.id, entry.volume, entry.rate);
        } catch {
          control = null;
        }
        if (control) {
          entry.runtime = control;
          entry.failed = false;
          entry.stopped = false;
          this.fallbacks += 1;
          this.lastFallback = { id: entry.row.id, kind: 'synth-loop', target: control.target ?? 'synth-loop' };
          this.loopsStarted += 1;
          settle(true);
          return true;
        }
      }
    }
    entry.failed = true;
    entry.stopped = true;
    this.loops.delete(entry);
    settle(false);
    return false;
  }

  private async runLoop(entry: LoopEntry, options: YardLoopOptions, settle: (value: boolean) => void): Promise<void> {
    const row = entry.row;
    if (!row) {
      this.handleLoopFailure(entry, options, settle, `Unknown sound: ${entry.requestedId}`, true);
      return;
    }
    const ctx = this.host.getContext();
    if (!ctx || this.host.isHidden()) {
      this.handleLoopFailure(entry, options, settle, `Sound unavailable: ${row.id}`, false);
      return;
    }
    const epoch = this.epoch;
    let buffer: AudioBuffer;
    try {
      buffer = await this.loadBuffer(row);
    } catch (error) {
      if (entry.stopped || epoch !== this.epoch || this.disposed) {
        this.loops.delete(entry);
        settle(false);
        return;
      }
      this.handleLoopFailure(entry, options, settle, `${row.id}: ${errorText(error)}`, true);
      return;
    }
    if (entry.stopped || epoch !== this.epoch || this.disposed) {
      this.loops.delete(entry);
      settle(false);
      return;
    }
    const bus = this.host.getLoopBus();
    if (!bus) {
      this.handleLoopFailure(entry, options, settle, `No loop bus for ${row.id}`, false);
      return;
    }
    try {
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // ignore
    }
    const fadeIn = options.fadeIn ?? DEFAULT_YARD_FADE;
    const runtime = this.spawnLoop(
      row,
      buffer,
      bus,
      'loop',
      entry.volume,
      entry.rate,
      fadeIn,
      (ended) => {
        if (entry.runtime === ended && !entry.stopped) {
          // Unexpected end (device change, node destroyed): stop tracking it.
          entry.stopped = true;
          entry.failed = true;
          this.loops.delete(entry);
        }
      },
    );
    if (!runtime) {
      this.handleLoopFailure(entry, options, settle, `Could not start loop ${row.id}`, true);
      return;
    }
    entry.runtime = runtime;
    this.loopsStarted += 1;
    settle(true);
  }

  // ----- Ambience ------------------------------------------------------------

  setAmbience(id: string | null, options: AmbienceOptions = {}): void {
    if (this.disposed) return;
    const fade = clampFade(options.fade ?? DEFAULT_AMBIENCE_FADE, DEFAULT_AMBIENCE_FADE);
    const token = ++this.ambienceToken;
    const row = id === null ? undefined : findYardRow(this.manifest, id);

    if (id === null) {
      this.bedRequestedId = null;
      this.stopCurrentBed(fade);
      this.stopCurrentRain(fade);
      return;
    }
    if (!row) {
      this.failures += 1;
      this.lastError = `Unknown ambience sound: ${id}`;
      this.bedRequestedId = null;
      this.stopCurrentBed(fade);
      this.stopCurrentRain(fade);
      return;
    }
    this.bedRequestedId = row.id;
    const bedCurrent = this.currentAmbience !== null && !this.currentAmbience.stopped && this.currentAmbience.id === row.id;
    if (!bedCurrent) {
      this.stopCurrentBed(fade);
      void this.loadAmbienceBed(row, options, token, fade);
    }
    const rainWanted = options.rain === true;
    if (rainWanted) {
      const rainRow = findYardRow(this.manifest, RAIN_LAYER_ID);
      const rainCurrent = this.currentRain !== null && !this.currentRain.stopped;
      if (rainRow && !rainCurrent) {
        void this.loadAmbienceRain(rainRow, options, token, fade);
      }
    } else {
      this.stopCurrentRain(fade);
    }
  }

  private stopCurrentBed(fade: number): void {
    const runtime = this.currentAmbience;
    this.currentAmbience = null;
    this.currentAmbienceId = null;
    if (runtime) runtime.stop(fade);
  }

  private stopCurrentRain(fade: number): void {
    const runtime = this.currentRain;
    this.currentRain = null;
    if (runtime) runtime.stop(fade);
  }

  private onAmbienceRuntimeEnded(runtime: LoopRuntime): void {
    if (this.currentAmbience === runtime) {
      this.currentAmbience = null;
      this.currentAmbienceId = null;
    }
    if (this.currentRain === runtime) {
      this.currentRain = null;
    }
  }

  private async loadAmbienceBed(row: YardSoundRow, options: AmbienceOptions, token: number, fade: number): Promise<void> {
    const epoch = this.epoch;
    let buffer: AudioBuffer;
    try {
      buffer = await this.loadBuffer(row);
    } catch (error) {
      if (token === this.ambienceToken && epoch === this.epoch && !this.disposed) {
        this.failures += 1;
        this.lastError = `${row.id}: ${errorText(error)}`;
      }
      return;
    }
    if (token !== this.ambienceToken || epoch !== this.epoch || this.disposed) return;
    const ctx = this.host.getContext();
    const bus = this.host.getAmbienceBus();
    if (!ctx || !bus) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // ignore
    }
    const runtime = this.spawnLoop(
      row,
      buffer,
      bus,
      'ambience',
      options.volume ?? 1,
      1,
      fade,
      (ended) => this.onAmbienceRuntimeEnded(ended),
    );
    if (!runtime) {
      this.failures += 1;
      this.lastError = `Could not start ambience ${row.id}`;
      return;
    }
    this.currentAmbience = runtime;
    this.currentAmbienceId = row.id;
  }

  private async loadAmbienceRain(row: YardSoundRow, options: AmbienceOptions, token: number, fade: number): Promise<void> {
    const epoch = this.epoch;
    let buffer: AudioBuffer;
    try {
      buffer = await this.loadBuffer(row);
    } catch (error) {
      if (token === this.ambienceToken && epoch === this.epoch && !this.disposed) {
        this.failures += 1;
        this.lastError = `${row.id}: ${errorText(error)}`;
      }
      return;
    }
    if (token !== this.ambienceToken || epoch !== this.epoch || this.disposed) return;
    if (this.currentRain !== null && !this.currentRain.stopped) return;
    const ctx = this.host.getContext();
    const bus = this.host.getAmbienceBus();
    if (!ctx || !bus) return;
    const runtime = this.spawnLoop(
      row,
      buffer,
      bus,
      'ambience',
      options.rainVolume ?? DEFAULT_RAIN_VOLUME,
      1,
      fade,
      (ended) => this.onAmbienceRuntimeEnded(ended),
    );
    if (runtime) this.currentRain = runtime;
  }

  // ----- Stop / release / dispose -------------------------------------------

  stopAll(options: StopAllYardOptions = {}): void {
    const fade = clampFade(options.fade ?? DEFAULT_LOOP_FADE, DEFAULT_LOOP_FADE);
    const ambienceFade = clampFade(options.fade ?? DEFAULT_AMBIENCE_FADE, DEFAULT_AMBIENCE_FADE);
    this.epoch += 1;
    this.ambienceToken += 1;
    this.bedRequestedId = null;
    for (const entry of [...this.loops]) entry.handle?.stop(fade);
    this.loops.clear();
    this.stopCurrentBed(ambienceFade);
    this.stopCurrentRain(ambienceFade);
    for (const oneShot of [...this.oneShots]) oneShot.stop(fade);
    this.oneShots.clear();
    if (options.release !== false) this.releaseAllBuffers();
  }

  dispose(): void {
    if (this.disposed) return;
    this.epoch += 1;
    this.ambienceToken += 1;
    this.bedRequestedId = null;
    for (const entry of [...this.loops]) entry.handle?.stop(0.02);
    this.loops.clear();
    this.stopCurrentBed(0.02);
    this.stopCurrentRain(0.02);
    for (const oneShot of [...this.oneShots]) oneShot.stop(0.02);
    this.oneShots.clear();
    this.disposed = true;
    this.releaseAllBuffers();
  }

  getDebugState(): YardDebugState {
    let ambienceCacheBytes = 0;
    let effectsCacheBytes = 0;
    for (const [id, { buffer }] of this.decoded) {
      const bytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
      if (id.startsWith('venue.')) ambienceCacheBytes += bytes;
      else effectsCacheBytes += bytes;
    }
    return {
      ambienceCacheBytes,
      effectsCacheBytes,
      decoded: this.decoded.size,
      pending: this.pending.size,
      activeLoops: this.loops.size,
      activeOneShots: this.oneShots.size,
      ambience: this.currentAmbienceId,
      rain: this.currentRain !== null,
      plays: this.plays,
      failures: this.failures,
      fallbacks: this.fallbacks,
      loopsStarted: this.loopsStarted,
      bufferCount: this.decoded.size,
      lastError: this.lastError,
      failed: this.failed.size,
      maxBuffers: this.maxBuffers,
      ambienceRequested: this.bedRequestedId,
      loadedIds: [...this.decoded.keys()],
      pendingIds: [...this.pending.keys()],
      failedIds: [...this.failed],
      activeLoopIds: [...this.loops].map((entry) => entry.row?.id ?? entry.requestedId),
      lastFallback: this.lastFallback ? { ...this.lastFallback } : null,
    };
  }
}
