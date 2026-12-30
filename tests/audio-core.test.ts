import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AudioEngine,
  DEFAULT_AUDIO_PREFERENCES,
  DEFAULT_LEGACY_SFX_MAP,
  GAFFER_CUES,
  GafferVoice,
  MUSIC_TRACKS_PACK,
  SPEECH_LOOP_DUCK,
  SPEECH_LOOP_DUCK_DB,
  SPEECH_MUSIC_DUCK,
  SPEECH_MUSIC_DUCK_DB,
  YARD_SOUNDS,
  clampYardRate,
  clampYardVolume,
  computeEffectiveGains,
  createGafferDirector,
  dbToGain,
  effectiveGain,
  filterEligibleByFamilyFriendly,
  findYardRow,
  isSecretOrMatureCue,
  mergeAudioPreferences,
  measureSeam,
  normalizeAudioPreferences,
  packBase,
  planMusicAttempts,
  resolveMusicCue,
  resolveMusicLoop,
  seamBridgeFrames,
  softLimitSample,
  validateGafferCues,
  validateMusicTracks,
  validateYardManifest,
  yardGain,
  type AudioEngineOptions,
  type AudioPreferences,
  type GafferCue,
  type VoiceDelivery,
} from '../src/game/audio';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = join(ROOT, 'src', 'game', 'audio-data');
const PACK_DIR = join(ROOT, 'public', 'audio', 'packs');

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function cue(event: string): GafferCue {
  const found = GAFFER_CUES.find((candidate) => candidate.event === event);
  if (!found) throw new Error(`Cue not found: ${event}`);
  return found;
}

function walkFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walkFiles(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

// ---------------------------------------------------------------------------
// Fake Web Audio / media / manifest-backed fetch used for engine tests.
// ---------------------------------------------------------------------------

class FakeParam {
  value = 0;
  readonly events: { type: string; value?: number; time?: number; tc?: number }[] = [];
  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.events.push({ type: 'set', value, time });
    return this;
  }
  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.events.push({ type: 'linear', value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.events.push({ type: 'exponential', value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number, tc: number): this {
    this.value = value;
    this.events.push({ type: 'target', value, time, tc });
    return this;
  }
  cancelScheduledValues(time: number): this {
    this.events.push({ type: 'cancel', time });
    return this;
  }
  cancelAndHoldAtTime(time: number): this {
    this.events.push({ type: 'hold', time });
    return this;
  }
}

class FakeNode {
  outputs: unknown[] = [];
  disconnected = false;
  connect(dest: unknown): unknown {
    this.outputs.push(dest);
    return dest;
  }
  disconnect(): void {
    this.outputs = [];
    this.disconnected = true;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  startAt: number | null = null;
  stopAt: number | null = null;
  startOffset = 0;
  startDuration: number | undefined;
  start(when = 0, offset = 0, duration?:number): void {
    this.started = true;
    this.startAt = when;
    this.startOffset = offset;
    this.startDuration = duration;
  }
  stop(when = 0): void {
    if (this.stopped) return;
    this.stopped = true;
    this.stopAt = when;
  }
  fireEnded(): void {
    const callback = this.onended;
    this.onended = null;
    callback?.();
  }
}

class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  started = false;
  stopped = false;
  start(_when = 0): void {
    this.started = true;
  }
  stop(_when = 0): void {
    this.stopped = true;
  }
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeBuffer {
  duration: number;
  length: number;
  sampleRate: number;
  numberOfChannels: number;
  private channelData: Float32Array[];
  constructor(
    duration: number,
    length = Math.max(1, Math.round(duration)),
    sampleRate = 44100,
    channels = 1,
    seed?: Float32Array[],
  ) {
    this.duration = duration;
    this.length = length;
    this.sampleRate = sampleRate;
    this.numberOfChannels = channels;
    this.channelData = Array.from({ length: channels }, (_, c) => seed?.[c] ?? new Float32Array(length));
  }
  getChannelData(channel: number): Float32Array {
    return this.channelData[channel] ?? this.channelData[0];
  }
}

class FakeWaveShaper extends FakeNode {
  curve: Float32Array | null = null;
  oversample = 'none';
}

class FakeAnalyser extends FakeNode {
  fftSize = 1024;
  smoothingTimeConstant = 0;
  rms = 0.15;
  getFloatTimeDomainData(array: Float32Array): void {
    array.fill(this.rms);
  }
  getByteTimeDomainData(array: Uint8Array): void {
    const v = Math.max(0, Math.min(255, Math.round(128 + this.rms * 128)));
    array.fill(v);
  }
}

class FakeMediaSource extends FakeNode {
  constructor(public readonly element: FakeAudio) {
    super();
  }
}

type FakeCtxState = 'suspended' | 'running' | 'closed' | 'interrupted';

interface FakeContextConfig {
  decodeHandler?: (bytes: ArrayBuffer) => Promise<FakeBuffer>;
  onCreated?: (ctx: FakeAudioContext) => void;
}

class FakeAudioContext {
  static nextConfig: FakeContextConfig = {};
  /** When false (default), voice routing/analyser APIs throw so the direct HTMLAudio path is tested. */
  static mediaRouting = false;
  state: FakeCtxState = 'suspended';
  currentTime = 0;
  sampleRate = 44100;
  destination = new FakeNode();
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  oscillators: FakeOscillator[] = [];
  filters: FakeFilter[] = [];
  waveShapers: FakeWaveShaper[] = [];
  mediaSources: FakeMediaSource[] = [];
  analysers: FakeAnalyser[] = [];
  decodeHandler: (bytes: ArrayBuffer) => Promise<FakeBuffer>;
  closeCalls = 0;
  suspendCalls = 0;
  resumeCalls = 0;
  resumeBehavior: 'ok' | 'reject' | 'staySuspended' = 'ok';
  suspendBehavior: 'ok' | 'reject' = 'ok';
  private stateListeners = new Set<() => void>();

  constructor() {
    FakeAudioContext.nextConfig.onCreated?.(this);
    this.decodeHandler = FakeAudioContext.nextConfig.decodeHandler ?? (async () => new FakeBuffer(4));
  }
  addEventListener(type: string, fn: () => void): void {
    if (type === 'statechange') this.stateListeners.add(fn);
  }
  removeEventListener(type: string, fn: () => void): void {
    if (type === 'statechange') this.stateListeners.delete(fn);
  }
  private dispatchStateChange(): void {
    for (const fn of [...this.stateListeners]) fn();
  }
  /** Test helper: force a context state (e.g. 'interrupted') and fire statechange. */
  setState(state: FakeCtxState): void {
    this.state = state;
    this.dispatchStateChange();
  }
  async resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.resumeBehavior === 'reject') throw new Error('resume blocked until gesture');
    if (this.resumeBehavior === 'staySuspended') return;
    if (this.state !== 'closed' && this.state !== 'running') {
      this.state = 'running';
      this.dispatchStateChange();
    }
  }
  async suspend(): Promise<void> {
    this.suspendCalls += 1;
    if (this.suspendBehavior === 'reject') throw new Error('suspend refused');
    if (this.state === 'running') {
      this.state = 'suspended';
      this.dispatchStateChange();
    }
  }
  async close(): Promise<void> {
    this.closeCalls += 1;
    this.state = 'closed';
    this.dispatchStateChange();
  }
  createGain(): FakeGain {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }
  createBufferSource(): FakeSource {
    const node = new FakeSource();
    this.sources.push(node);
    return node;
  }
  createOscillator(): FakeOscillator {
    const node = new FakeOscillator();
    this.oscillators.push(node);
    return node;
  }
  createBiquadFilter(): FakeFilter {
    const node = new FakeFilter();
    this.filters.push(node);
    return node;
  }
  createWaveShaper(): FakeWaveShaper {
    const node = new FakeWaveShaper();
    this.waveShapers.push(node);
    return node;
  }
  createMediaElementSource(element: FakeAudio): FakeMediaSource {
    if (!FakeAudioContext.mediaRouting) throw new Error('media routing disabled in this test');
    const node = new FakeMediaSource(element);
    this.mediaSources.push(node);
    return node;
  }
  createAnalyser(): FakeAnalyser {
    if (!FakeAudioContext.mediaRouting) throw new Error('analyser disabled in this test');
    const node = new FakeAnalyser();
    this.analysers.push(node);
    return node;
  }
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    return new FakeBuffer(length / sampleRate, length, sampleRate, channels);
  }
  decodeAudioData(bytes: ArrayBuffer): Promise<FakeBuffer> {
    return this.decodeHandler(bytes);
  }
  get runningSources(): FakeSource[] {
    return this.sources.filter((source) => source.started && !source.stopped);
  }
}

let tapping = false;
const inTap = () => tapping;
class FakeAudio {
  static instances: FakeAudio[] = [];
  static playMode: 'resolve' | 'reject' | 'safari' = 'resolve';
  /** Safari: this player may start by itself once load() or play() has run inside a finished tap. */
  touched = false;
  src = '';
  preload = '';
  volume = 1;
  paused = true;
  ended = false;
  currentTime = 0;
  duration = Number.NaN;
  private listeners = new Map<string, Set<() => void>>();

  constructor() {
    FakeAudio.instances.push(this);
  }
  addEventListener(type: string, fn: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }
  removeEventListener(type: string, fn: () => void): void {
    this.listeners.get(type)?.delete(fn);
  }
  play(): Promise<void> {
    this.paused = false;
    this.ended = false;
    if (inTap()) this.touched = true;
    if (FakeAudio.playMode === 'safari' && !this.touched) return Promise.reject(new Error('NotAllowedError'));
    if (FakeAudio.playMode === 'reject') return Promise.reject(new Error('autoplay blocked'));
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
  removeAttribute(name: string): void {
    if (name === 'src') this.src = '';
  }
  load(): void {
    if (inTap()) this.touched = true;
  }
  dispatch(type: string): void {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn();
  }
  end(): void {
    this.paused = true;
    this.ended = true;
    this.dispatch('ended');
  }
  fail(): void {
    this.dispatch('error');
  }
}

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
}

function makeDeferred(): Deferred {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

interface FileSpec {
  duration?: number;
  failFetch?: boolean;
  throwFetch?: boolean;
  failDecode?: boolean;
  deferred?: Deferred;
  /** When set, the decoded buffer is metadata-consistent (length = duration * sampleRate). */
  sampleRate?: number;
  /** Optional sample filler for consistent buffers (seam tests). */
  fill?: (data: Float32Array) => void;
}

function defaultDurationFor(url: string): number {
  if (url.includes('/packs/music/menu.m4a')) return 58;
  if (url.includes('/packs/music/loading.m4a')) return 70;
  if (url.includes('/packs/music/timed.m4a')) return 46;
  return 4;
}

function matchSpec(url: string, specs: Record<string, FileSpec>): FileSpec | undefined {
  const keys = Object.keys(specs).sort((a, b) => b.length - a.length);
  for (const key of keys) if (url.includes(key)) return specs[key];
  return undefined;
}

async function flush(turns = 40): Promise<void> {
  for (let i = 0; i < turns; i += 1) await Promise.resolve();
}

interface Harness {
  engine: AudioEngine;
  requests: string[];
  readonly ctx: FakeAudioContext;
  readonly audio: FakeAudio | null;
  readonly clock: number;
  setClock(value: number): void;
  start(): Promise<void>;
  dispose(): void;
}

const activeHarnesses: Harness[] = [];
const originalFetch = globalThis.fetch;

function createHarness(specs: Record<string, FileSpec> = {}, options: Partial<AudioEngineOptions> = {}): Harness {
  const requests: string[] = [];
  let clockNow = 100;
  let createdCtx: FakeAudioContext | null = null;

  const fetchImpl = async (input: unknown): Promise<Response> => {
    const url = String(input);
    requests.push(url);
    const spec = matchSpec(url, specs);
    if (spec?.throwFetch) throw new Error(`network down for ${url}`);
    if (spec?.failFetch) {
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) } as unknown as Response;
    }
    const bytes = new TextEncoder().encode(url).buffer;
    return { ok: true, status: 200, arrayBuffer: async () => bytes } as unknown as Response;
  };
  globalThis.fetch = fetchImpl as unknown as typeof fetch;

  FakeAudioContext.nextConfig = {
    decodeHandler: async (bytes: ArrayBuffer) => {
      const url = new TextDecoder().decode(bytes);
      const spec = matchSpec(url, specs);
      if (spec?.failDecode) throw new Error('decode failed');
      if (spec?.deferred) await spec.deferred.promise;
      const duration = spec?.duration ?? defaultDurationFor(url);
      if (spec?.sampleRate !== undefined) {
        const length = Math.max(1, Math.round(duration * spec.sampleRate));
        const data = new Float32Array(length);
        spec.fill?.(data);
        return new FakeBuffer(duration, length, spec.sampleRate, 1, [data]);
      }
      return new FakeBuffer(duration);
    },
    onCreated: (ctx) => {
      createdCtx = ctx;
    },
  };
  (globalThis as unknown as Record<string, unknown>).AudioContext = FakeAudioContext;
  (globalThis as unknown as Record<string, unknown>).Audio = FakeAudio;

  const engine = new AudioEngine({
    baseUrl: 'https://game.test/',
    installDebugGlobal: false,
    random: () => 0,
    clock: () => clockNow,
    ...options,
  });

  const harness: Harness = {
    engine,
    requests,
    get ctx(): FakeAudioContext {
      if (!createdCtx) throw new Error('AudioContext was not created yet');
      return createdCtx;
    },
    get audio(): FakeAudio | null {
      return FakeAudio.instances[FakeAudio.instances.length - 1] ?? null;
    },
    get clock(): number {
      return clockNow;
    },
    setClock(value: number): void {
      clockNow = value;
    },
    async start(): Promise<void> {
      await engine.unlock();
      await flush();
      if (!createdCtx) throw new Error('AudioContext was not created by unlock()');
    },
    dispose(): void {
      engine.dispose();
    },
  };
  activeHarnesses.push(harness);
  return harness;
}

afterEach(() => {
  for (const harness of activeHarnesses.splice(0)) {
    try {
      harness.dispose();
    } catch {
      // ignore cleanup errors
    }
  }
  globalThis.fetch = originalFetch;
  delete (globalThis as unknown as Record<string, unknown>).AudioContext;
  delete (globalThis as unknown as Record<string, unknown>).Audio;
  delete (globalThis as unknown as Record<string, unknown>).window;
  delete (globalThis as unknown as Record<string, unknown>).document;
  delete (globalThis as unknown as Record<string, unknown>).__loadoutAudioDebug;
  FakeAudio.playMode = 'resolve';
  FakeAudioContext.nextConfig = {};
  FakeAudioContext.mediaRouting = false;
  vi.useRealTimers();
});

// ===========================================================================
// 1. Pack manifests and assets
// ===========================================================================

describe('audio pack manifests', () => {
  it('ships 100 Gaffer cues / 200 takes with every file present and valid', () => {
    const cues = readJson<GafferCue[]>(join(DATA_DIR, 'cues.json'));
    expect(cues).toHaveLength(100);
    expect(GAFFER_CUES).toHaveLength(100);
    expect(cues.reduce((total, row) => total + row.takes.length, 0)).toBe(200);
    expect(cues.every((row) => row.takes.length === 2)).toBe(true);
    expect(new Set(cues.map((row) => row.event)).size).toBe(100);
    expect(validateGafferCues(cues)).toEqual([]);

    const gafferDir = join(PACK_DIR, 'gaffer');
    for (const row of cues) {
      for (const take of row.takes) {
        const file = join(gafferDir, take.file);
        expect(existsSync(file), take.file).toBe(true);
        expect(statSync(file).size, take.file).toBeGreaterThan(1000);
        expect(take.seconds).toBeGreaterThan(0.5);
        expect(take.seconds).toBeLessThan(15);
      }
    }
    const dirA = readdirSync(join(gafferDir, 'A')).filter((name) => name.endsWith('.mp3'));
    const dirB = readdirSync(join(gafferDir, 'B')).filter((name) => name.endsWith('.mp3'));
    expect(dirA).toHaveLength(100);
    expect(dirB).toHaveLength(100);
    // A and B contain the same lines in two performances.
    expect(dirA.sort()).toEqual(dirB.sort());
    expect(cues.filter((row) => row.category === 'secret')).toHaveLength(5);
    expect(cues.filter((row) => row.event.startsWith('secret.')).every((row) => row.cooldownSec === 300)).toBe(true);
    expect(cues.filter((row) => row.optional)).toHaveLength(35);
  });

  it('ships 77 Yard sounds with every file present and valid', () => {
    const sounds = readJson<{ id: string; file: string; loop: boolean; seconds: number; gain: number }[]>(
      join(DATA_DIR, 'sounds.json'),
    );
    expect(sounds).toHaveLength(77);
    expect(YARD_SOUNDS).toHaveLength(77);
    expect(new Set(sounds.map((row) => row.id)).size).toBe(77);
    expect(validateYardManifest(sounds)).toEqual([]);
    expect(sounds.filter((row) => row.loop)).toHaveLength(26);
    expect(sounds.filter((row) => row.id.startsWith('venue.'))).toHaveLength(10);
    expect(sounds.filter((row) => row.id.startsWith('machine.'))).toHaveLength(24);
    expect(sounds.filter((row) => row.id.startsWith('kit.'))).toHaveLength(33);
    expect(sounds.filter((row) => row.id.startsWith('animal.'))).toHaveLength(10);
    const yardDir = join(PACK_DIR, 'yard');
    const files = walkFiles(yardDir).filter((file) => !file.endsWith('.json'));
    expect(files).toHaveLength(77);
    for (const row of sounds) {
      const file = join(yardDir, row.file);
      expect(existsSync(file), row.file).toBe(true);
      expect(statSync(file).size, row.file).toBeGreaterThan(1000);
      expect(row.gain).toBeGreaterThan(0);
      expect(row.gain).toBeLessThanOrEqual(1);
    }
  });

  it('ships 3 music tracks with loop metadata and real files', () => {
    const tracks = readJson<{ id: string; file: string; loopStart: number; loopEnd: number; bpm: number }[]>(
      join(DATA_DIR, 'tracks.json'),
    );
    expect(tracks).toHaveLength(3);
    expect(MUSIC_TRACKS_PACK).toHaveLength(3);
    expect(tracks.map((row) => row.id)).toEqual(['menu', 'loading', 'timed']);
    expect(tracks.map((row) => row.bpm)).toEqual([134, 112, 174]);
    expect(validateMusicTracks(tracks as never)).toEqual([]);
    for (const row of tracks) {
      const file = join(PACK_DIR, 'music', row.file);
      expect(existsSync(file), row.file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(100_000);
      expect(row.loopEnd).toBeGreaterThan(row.loopStart);
      expect(row.loopEnd).toBeGreaterThan(30);
    }
    // The previous suno soundtrack remains available as fallback only.
    for (const legacy of ['doors-horn-lovely.mp3', 'doors-horn-lovely-loading-mix.m4a', 'saturday-morning-swagger.m4a']) {
      expect(existsSync(join(ROOT, 'public', 'audio', 'music', legacy)), legacy).toBe(true);
    }
  });

  it('src/game/audio-data mirrors the public pack manifests exactly', () => {
    const copies: [string, string][] = [
      ['cues.json', 'gaffer/cues.json'],
      ['sounds.json', 'yard/sounds.json'],
      ['tracks.json', 'music/tracks.json'],
    ];
    for (const [name, publicPath] of copies) {
      const fromSrc = readFileSync(join(DATA_DIR, name), 'utf8');
      const fromPublic = readFileSync(join(PACK_DIR, publicPath), 'utf8');
      expect(JSON.parse(fromSrc)).toEqual(JSON.parse(fromPublic));
    }
  });

  it('every default legacy SfxName mapping targets a real yard sound', () => {
    const entries = Object.entries(DEFAULT_LEGACY_SFX_MAP);
    expect(entries.length).toBeGreaterThanOrEqual(7);
    expect(DEFAULT_LEGACY_SFX_MAP.tick).toBeUndefined(); // reserved short UI tick, not reverse alarm
    for (const [sfx, ids] of entries) {
      expect(ids && ids.length > 0, sfx).toBe(true);
      for (const id of ids ?? []) expect(findYardRow(YARD_SOUNDS, id), `${sfx} -> ${id}`).toBeDefined();
    }
    // All 77 sounds are reachable by their canonical ids.
    expect(new Set(YARD_SOUNDS.map((row) => row.id)).size).toBe(77);
  });

  it('keeps the legacy voice pack for the fallback class', () => {
    const voiceDir = join(ROOT, 'public', 'audio', 'voice');
    expect(existsSync(voiceDir)).toBe(true);
    const clips = readdirSync(voiceDir).filter((name) => name.endsWith('.m4a'));
    expect(clips.length).toBeGreaterThan(100);
  });
});

// ===========================================================================
// 2. Gaffer director semantics (real manifest)
// ===========================================================================

describe('Gaffer director (pure)', () => {
  it('reproduces the supplied check.mjs scenario exactly', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    const j = ['banter.tea'];
    const k = ['banter.radio'];
    expect(pick.choose(j, 0, 'quiet')).toBeNull();
    expect(pick.choose(j, 1)?.file[0]).toBe('A');
    expect(pick.choose(k, 2)).toBeNull();
    expect(pick.choose(k, 19)).toBeNull();
    expect(pick.choose(k, 46)?.event).toBe(k[0]);
    expect(pick.choose(j, 89)).toBeNull();
    expect(pick.choose(j, 99)?.file[0]).toBe('B');
    expect(pick.choose(['tutorial.open', 'level.threeStars'], 112)?.event).toBe('level.threeStars');
    expect(pick.choose(j, 305, 'off')).toBeNull();
    expect(pick.choose(['secret.vince'], 310)?.event).toBe('secret.vince');
    expect(pick.choose(k, 360)?.event).toBe(k[0]);
    expect(pick.choose(['secret.vince'], 500)).toBeNull();
  });

  it('guards the busy window (duration + 0.35 s) and per-cue cooldown', () => {
    const open = cue('tutorial.open');
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    const first = pick.choose(['tutorial.open'], 100);
    expect(first).not.toBeNull();
    expect(first?.take).toBe(0);
    expect(pick.busyUntil).toBeCloseTo(100 + open.takes[0].seconds + 0.35, 6);
    // While busy, even a fresh required cue is refused.
    expect(pick.choose(['shift.start'], 103)).toBeNull();
    expect(pick.choose(['tutorial.open'], 100 + open.takes[0].seconds + 0.34)).toBeNull();
    // Busy has ended at 104.01 but tutorial.open's 5 s cooldown still blocks until 105.
    expect(pick.choose(['tutorial.open'], pick.busyUntil + 0.01)).toBeNull();
    // A different cue is allowed as soon as busy ends.
    expect(pick.choose(['shift.start'], pick.busyUntil + 0.01)?.event).toBe('shift.start');
  });

  it('alternates A/B takes and starts on the random take', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    const first = pick.choose(['tutorial.open'], 100);
    const second = pick.choose(['tutorial.open'], 105);
    const third = pick.choose(['tutorial.open'], 110);
    expect([first?.take, second?.take, third?.take]).toEqual([0, 1, 0]);
    expect([first?.file[0], second?.file[0], third?.file[0]]).toEqual(['A', 'B', 'A']);
    expect(second?.file).toBe(cue('tutorial.open').takes[1].file);
    expect(pick.choose(['tutorial.open'], 111)).toBeNull(); // busy until 109.17? No: third busy until 113.17
    expect(pick.choose(['tutorial.open'], 112)).toBeNull();
  });

  it('modes: quiet excludes optional, off disables, required cues play in quiet', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    expect(pick.choose(['banter.tea'], 10, 'quiet')).toBeNull();
    expect(pick.choose(['banter.tea'], 10, 'off')).toBeNull();
    expect(pick.choose(['tutorial.open'], 10, 'quiet')?.event).toBe('tutorial.open');
    expect(pick.choose(['shift.start'], 100, 'off')).toBeNull();
    expect(pick.choose(['shift.start'], 100, 'quiet')?.event).toBe('shift.start');
  });

  it('normal allows a joke 35 s after the previous joke ends; chatty uses 12 s', () => {
    const normal = createGafferDirector(GAFFER_CUES, () => 0);
    normal.choose(['banter.tea'], 10);
    const normalBusy = normal.busyUntil;
    expect(normal.nextJokeAt).toBeCloseTo(normalBusy + 35, 6);
    expect(normal.choose(['banter.radio'], normalBusy + 34.9)).toBeNull();
    expect(normal.choose(['banter.radio'], normalBusy + 35.01)?.event).toBe('banter.radio');

    // Required lines ignore the joke gap (they are not jokes): allowed as soon as busy ends.
    const required = createGafferDirector(GAFFER_CUES, () => 0);
    required.choose(['banter.tea'], 10);
    expect(required.choose(['tutorial.open'], required.busyUntil + 0.01)?.event).toBe('tutorial.open');

    const chatty = createGafferDirector(GAFFER_CUES, () => 0);
    chatty.choose(['banter.tea'], 10, 'chatty');
    const chattyBusy = chatty.busyUntil;
    expect(chatty.nextJokeAt).toBeCloseTo(chattyBusy + 12, 6);
    expect(chatty.choose(['banter.radio'], chattyBusy + 11.9)).toBeNull();
    expect(chatty.choose(['banter.radio'], chattyBusy + 12.01)?.event).toBe('banter.radio');
  });

  it('never plays the same optional line twice in a row; a required line resets it', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    expect(pick.choose(['banter.tea'], 10)?.event).toBe('banter.tea');
    // 90 s later the tea cooldown has elapsed and the 35 s gap is over, but it is still "in a row".
    expect(pick.choose(['banter.tea'], 100)).toBeNull();
    expect(pick.choose(['tutorial.open'], 101)?.event).toBe('tutorial.open');
    // Required cue resets `previous`, so tea is allowed once its own cooldown + the busy window pass.
    expect(pick.choose(['banter.tea'], 106)?.event).toBe('banter.tea');
  });

  it('ranks by priority and breaks ties with the injected random source', () => {
    const lowRandom = createGafferDirector(GAFFER_CUES, () => 0);
    expect(lowRandom.choose(['tutorial.open', 'level.threeStars', 'banter.tea'], 100)?.event).toBe('level.threeStars');
    // tutorial.open and shift.start share priority 3; random 0 picks the first candidate, 0.99 the last.
    const first = createGafferDirector(GAFFER_CUES, () => 0).choose(['tutorial.open', 'shift.start'], 100);
    expect(first?.event).toBe('tutorial.open');
    let roll = 0.99;
    const last = createGafferDirector(GAFFER_CUES, () => roll).choose(['tutorial.open', 'shift.start'], 100);
    expect(last?.event).toBe('shift.start');
    expect(last?.take).toBe(1);
  });

  it('enforces the secret cues 5 minute per-line cooldown', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    expect(pick.choose(['secret.vince'], 1000)?.event).toBe('secret.vince');
    // A required line in between resets the "same optional" rule.
    expect(pick.choose(['tutorial.open'], 1100)?.event).toBe('tutorial.open');
    expect(pick.choose(['secret.vince'], 1299)).toBeNull(); // 299 s < 300
    const second = pick.choose(['secret.vince'], 1300.01);
    expect(second?.event).toBe('secret.vince');
    expect(second?.take).toBe(1);
    // Cooldown is per line: a different secret is eligible after its own gap.
    expect(pick.choose(['secret.tea'], 1340)?.event).toBe('secret.tea');
  });

  it('force bypasses busy/cooldown/joke rules but never mode off or quiet optional', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    expect(pick.choose(['tutorial.open'], 100)).not.toBeNull();
    expect(pick.choose(['shift.start'], 101)).toBeNull();
    expect(pick.choose(['shift.start'], 101, 'normal', { force: true })?.event).toBe('shift.start');
    // Cooldown is bypassed for tutorial.open too (last played at 100).
    expect(pick.choose(['tutorial.open'], 101, 'normal', { force: true })?.event).toBe('tutorial.open');
    expect(pick.choose(['banter.tea'], 101, 'quiet', { force: true })).toBeNull();
    expect(pick.choose(['shift.start'], 101, 'off', { force: true })).toBeNull();
  });

  it('ignores unknown and duplicate eligible ids and handles empty lists', () => {
    const pick = createGafferDirector(GAFFER_CUES, () => 0);
    expect(pick.choose([], 10)).toBeNull();
    expect(pick.choose(['nope.event'], 10)).toBeNull();
    const chosen = pick.choose(['tutorial.open', 'tutorial.open', 'nope.event'], 10);
    expect(chosen?.event).toBe('tutorial.open');
    expect(chosen?.caption).toBe(cue('tutorial.open').caption);
    expect(pick.choose([], 500)).toBeNull();
  });

  it('filters family-friendly eligible lists to exclude secret/mature cues', () => {
    const all = ['tutorial.open', 'banter.tea', 'secret.vince', 'secret.tea'];
    expect(filterEligibleByFamilyFriendly(GAFFER_CUES, all, true)).toEqual(['tutorial.open', 'banter.tea']);
    expect(filterEligibleByFamilyFriendly(GAFFER_CUES, all, false)).toEqual(all);
    expect(isSecretOrMatureCue(cue('secret.tea'))).toBe(true);
    expect(isSecretOrMatureCue(cue('banter.tea'))).toBe(false);
    expect(isSecretOrMatureCue({ event: 'custom.line', category: 'banter', mature: true })).toBe(true);
  });
});

// ===========================================================================
// 3. Settings / gain maths
// ===========================================================================

describe('audio settings and gain maths', () => {
  const prefs = (overrides: Partial<AudioPreferences> = {}): AudioPreferences => ({
    ...DEFAULT_AUDIO_PREFERENCES,
    ...overrides,
  });

  it('computes effective gain = master * bus * (muteAll ? 0 : 1)', () => {
    const p = prefs({ masterVolume: 0.5, musicVolume: 0.4, sfxVolume: 0.8, ambienceVolume: 0.6, voiceVolume: 0.7, muteAll: false });
    expect(effectiveGain('music', p)).toBeCloseTo(0.2, 10);
    expect(effectiveGain('sfx', p)).toBeCloseTo(0.4, 10);
    expect(effectiveGain('ambience', p)).toBeCloseTo(0.3, 10);
    expect(effectiveGain('voice', p)).toBeCloseTo(0.35, 10);
    const gains = computeEffectiveGains(p);
    expect(gains).toEqual({ master: 0.5, music: 0.2, sfx: 0.4, ambience: 0.3, voice: 0.35 });
  });

  it('muteAll silences every bus while preserving individual volumes', () => {
    const p = prefs({ masterVolume: 0.8, musicVolume: 0.5, sfxVolume: 0.7, ambienceVolume: 0.6, voiceVolume: 0.9, muteAll: true });
    expect(computeEffectiveGains(p)).toEqual({ master: 0, music: 0, sfx: 0, ambience: 0, voice: 0 });
    expect([p.musicVolume, p.sfxVolume, p.ambienceVolume, p.voiceVolume]).toEqual([0.5, 0.7, 0.6, 0.9]);
    expect(effectiveGain('music', p)).toBe(0);
    // Unmuting restores the values.
    expect(effectiveGain('music', { ...p, muteAll: false })).toBeCloseTo(0.4, 10);
  });

  it('applies ~-9 dB music duck and ~-6 dB loop/ambience duck during speech, never voice/sfx', () => {
    expect(SPEECH_MUSIC_DUCK_DB).toBe(-9);
    expect(SPEECH_LOOP_DUCK_DB).toBe(-6);
    expect(SPEECH_MUSIC_DUCK).toBeCloseTo(dbToGain(-9), 12);
    expect(SPEECH_LOOP_DUCK).toBeCloseTo(dbToGain(-6), 12);
    expect(20 * Math.log10(SPEECH_MUSIC_DUCK)).toBeCloseTo(-9, 6);
    expect(20 * Math.log10(SPEECH_LOOP_DUCK)).toBeCloseTo(-6, 6);
    const p = prefs({ masterVolume: 0.5, musicVolume: 0.4, sfxVolume: 0.8, ambienceVolume: 0.6, voiceVolume: 0.7 });
    const speaking = computeEffectiveGains(p, { speech: true });
    expect(speaking.music).toBeCloseTo(0.2 * SPEECH_MUSIC_DUCK, 10);
    expect(speaking.ambience).toBeCloseTo(0.3 * SPEECH_LOOP_DUCK, 10);
    expect(speaking.sfx).toBeCloseTo(computeEffectiveGains(p).sfx, 10);
    expect(speaking.voice).toBeCloseTo(computeEffectiveGains(p).voice, 10);
  });

  it('normalizes legacy/partial input, clamps volumes and validates booleans/modes', () => {
    const legacy = normalizeAudioPreferences({ musicVolume: 0.5, sfxVolume: 0.6, voiceVolume: 0.7 } as Partial<AudioPreferences>);
    expect(legacy.masterVolume).toBe(1);
    expect(legacy.musicVolume).toBe(0.5);
    expect(legacy.sfxVolume).toBe(0.6);
    expect(legacy.voiceVolume).toBe(0.7);
    expect(legacy.ambienceVolume).toBe(DEFAULT_AUDIO_PREFERENCES.ambienceVolume);
    expect(legacy.voiceEnabled).toBe(true);
    expect(legacy.banterFrequency).toBe('normal');
    expect(legacy.muteAll).toBe(false);

    expect(normalizeAudioPreferences({ masterVolume: 9, musicVolume: -2, sfxVolume: Number.NaN } as Partial<AudioPreferences>)).toMatchObject({
      masterVolume: 1,
      musicVolume: 0,
      sfxVolume: DEFAULT_AUDIO_PREFERENCES.sfxVolume,
    });
    expect(
      normalizeAudioPreferences({
        banterFrequency: 'shouty' as never,
        voiceEnabled: 'yes' as never,
        familyFriendly: 0 as never,
        subtitles: null as never,
      }),
    ).toMatchObject({
      banterFrequency: 'normal',
      voiceEnabled: true,
      familyFriendly: true,
      subtitles: true,
    });
  });

  it('merges partial/legacy updates onto the current settings without resetting other fields', () => {
    const current = normalizeAudioPreferences({
      masterVolume: 0.6,
      musicVolume: 0.3,
      sfxVolume: 0.7,
      ambienceVolume: 0.5,
      voiceVolume: 0.9,
      muteAll: true,
      familyFriendly: false,
      banterFrequency: 'chatty',
      subtitles: false,
    });
    const merged = mergeAudioPreferences(current, { musicVolume: 0.5, sfxVolume: 0.2, voiceVolume: 0.4 });
    expect(merged).toMatchObject({
      masterVolume: 0.6,
      musicVolume: 0.5,
      sfxVolume: 0.2,
      voiceVolume: 0.4,
      ambienceVolume: 0.5,
      muteAll: true,
      familyFriendly: false,
      banterFrequency: 'chatty',
      subtitles: false,
    });
    const withUndefined = mergeAudioPreferences(current, { masterVolume: undefined, musicVolume: 0.1 });
    expect(withUndefined.masterVolume).toBe(0.6);
    expect(withUndefined.musicVolume).toBe(0.1);
  });
});

// ===========================================================================
// 4. Music pure helpers
// ===========================================================================

describe('music cue mapping and loop trimming (pure)', () => {
  it('maps new and legacy cue names', () => {
    expect(resolveMusicCue('menu')).toBe('menu');
    expect(resolveMusicCue('loading')).toBe('loading');
    expect(resolveMusicCue('timed')).toBe('timed');
    expect(resolveMusicCue('bay')).toBe('loading');
    expect(resolveMusicCue('forklift')).toBe('menu');
  });

  it('plans the new pack track first, then old suno fallbacks', () => {
    const base = 'https://game.test/';
    const menu = planMusicAttempts('menu', MUSIC_TRACKS_PACK, base);
    expect(menu.map((attempt) => `${attempt.kind}:${attempt.file}`)).toEqual([
      'pack:audio/packs/music/menu.m4a',
      'legacy:audio/music/doors-horn-lovely.mp3',
    ]);
    expect(menu[0].url).toBe('https://game.test/audio/packs/music/menu.m4a');
    expect(menu[0].loopEnd).toBe(MUSIC_TRACKS_PACK[0].loopEnd);
    expect(menu[0].loopEnd).toBeCloseTo(57.31342403628118, 9);
    expect(menu[1].url).toBe('https://game.test/audio/music/doors-horn-lovely.mp3');
    expect(menu[1].loopEnd).toBeNull();

    const loading = planMusicAttempts('bay', MUSIC_TRACKS_PACK, base);
    expect(loading.map((attempt) => attempt.kind)).toEqual(['pack', 'legacy', 'legacy']);
    expect(loading[0].file).toBe('audio/packs/music/loading.m4a');
    expect(loading[0].logicalCue).toBe('loading');
    expect(loading[0].loopEnd).toBeCloseTo(68.57142857142857, 9);
    expect(loading[1].file).toBe('audio/music/doors-horn-lovely-loading-mix.m4a');
    expect(loading[1].loopEnd).toBeCloseTo(41.93272916666667, 9);
    expect(loading[2].file).toBe('audio/music/doors-horn-lovely.mp3');

    const timed = planMusicAttempts('timed', MUSIC_TRACKS_PACK, base);
    expect(timed.map((attempt) => attempt.file)).toEqual([
      'audio/packs/music/timed.m4a',
      'audio/music/doors-horn-lovely.mp3',
    ]);
    expect(timed[0].loopEnd).toBeCloseTo(44.13793650793651, 9);
    // The old swagger cue is no longer primary (or a fallback).
    expect(timed.concat(loading, menu).some((attempt) => attempt.file.includes('saturday-morning-swagger'))).toBe(false);
  });

  it('resolves pack base URLs as directories for any app base', () => {
    expect(packBase('https://game.test/', 'music')).toBe('https://game.test/audio/packs/music/');
    expect(packBase('https://game.test/load-out/', 'yard')).toBe('https://game.test/load-out/audio/packs/yard/');
    expect(packBase('https://game.test/load-out/', 'gaffer')).toBe('https://game.test/load-out/audio/packs/gaffer/');
    expect(packBase('https://game.test/load-out/index.html', 'music')).toBe('https://game.test/load-out/audio/packs/music/');
  });

  it('uses loopEnd to trim codec padding and clamps to the decoded buffer', () => {
    const track = { loopStart: 0, loopEnd: 57.31342403628118 };
    const padded = resolveMusicLoop(track, 58.0);
    expect(padded.loopStart).toBe(0);
    expect(padded.loopEnd).toBeCloseTo(57.31342403628118, 9);
    expect(padded.trimmed).toBe(true);
    // Decoded buffer shorter than manifest: use its whole duration, no invalid range.
    const short = resolveMusicLoop(track, 57.0);
    expect(short.loopEnd).toBe(57.0);
    expect(short.trimmed).toBe(false);
    // Degenerate / tiny buffers fall back to a whole-buffer loop.
    const tiny = resolveMusicLoop(track, 5);
    expect(tiny).toEqual({ loopStart: 0, loopEnd: 5, trimmed: false });
    const empty = resolveMusicLoop(track, 0);
    expect(empty).toEqual({ loopStart: 0, loopEnd: 0, trimmed: false });
    // Null loopEnd (legacy tracks) loops the whole buffer.
    const whole = resolveMusicLoop({ loopStart: 0, loopEnd: null }, 12.5);
    expect(whole).toEqual({ loopStart: 0, loopEnd: 12.5, trimmed: false });
    // A non-zero loopStart is respected when valid, and reset when invalid.
    expect(resolveMusicLoop({ loopStart: 4, loopEnd: 12 }, 20)).toEqual({ loopStart: 4, loopEnd: 12, trimmed: true });
    expect(resolveMusicLoop({ loopStart: 30, loopEnd: 12 }, 20)).toEqual({ loopStart: 0, loopEnd: 12, trimmed: true });
  });
});

// ===========================================================================
// 5. Yard pure helpers
// ===========================================================================

describe('Yard helpers (pure)', () => {
  it('resolves exact ids and unique short aliases only', () => {
    expect(findYardRow(YARD_SOUNDS, 'machine.diesel_idle')?.id).toBe('machine.diesel_idle');
    expect(findYardRow(YARD_SOUNDS, 'diesel_idle')?.id).toBe('machine.diesel_idle');
    expect(findYardRow(YARD_SOUNDS, 'warehouse')?.id).toBe('venue.warehouse');
    expect(findYardRow(YARD_SOUNDS, 'ratchet')?.id).toBe('kit.ratchet');
    expect(findYardRow(YARD_SOUNDS, 'rain_on_roof')?.id).toBe('venue.rain_on_roof');
    expect(findYardRow(YARD_SOUNDS, 'idle')).toBeUndefined(); // ambiguous: diesel_idle + artic_idle
    expect(findYardRow(YARD_SOUNDS, 'not-a-sound')).toBeUndefined();
    expect(findYardRow(YARD_SOUNDS, '')).toBeUndefined();
    for (const row of YARD_SOUNDS) expect(findYardRow(YARD_SOUNDS, row.id)?.id).toBe(row.id);
  });

  it('clamps rates/volumes and scales manifest gain', () => {
    expect(clampYardRate(0.2)).toBe(0.65);
    expect(clampYardRate(4)).toBe(1.5);
    expect(clampYardRate(Number.NaN)).toBe(1);
    expect(clampYardRate(1.2)).toBe(1.2);
    expect(clampYardVolume(-3)).toBe(0);
    expect(clampYardVolume(99)).toBe(4);
    expect(clampYardVolume(Number.NaN)).toBe(1);
    const row = findYardRow(YARD_SOUNDS, 'kit.ratchet');
    expect(row).toBeDefined();
    expect(yardGain(row!, 1)).toBeCloseTo(row!.gain, 10);
    expect(yardGain(row!, 0.5)).toBeCloseTo(row!.gain / 2, 10);
    expect(yardGain(row!, 0)).toBe(0);
  });
});

// ===========================================================================
// 6. AudioEngine — music
// ===========================================================================

describe('AudioEngine music playback', () => {
  it('lazily loads only the requested menu track and trims loopEnd from tracks.json', async () => {
    const h = createHarness();
    expect(h.engine.isUnlocked).toBe(false);
    await h.start();

    const dbg = h.engine.getAudioDebugState();
    expect(dbg.unlocked).toBe(true);
    expect(dbg.contextState).toBe('running');
    expect(dbg.music.requestedCue).toBe('menu');
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.music.source).toBe('pack');
    expect(dbg.music.actualTrack).toBe('audio/packs/music/menu.m4a');
    expect(dbg.music.loading).toBe(false);
    expect(dbg.music.loopStart).toBe(0);
    expect(dbg.music.loopEnd).toBeCloseTo(57.31342403628118, 9);
    expect(dbg.music.active).toBe(true);
    expect(dbg.active.music).toBe(true);
    expect(dbg.music.switches).toBe(1);
    expect(dbg.music.failures).toBe(0);

    // Only the current cue was fetched; loading and timed were not preloaded.
    expect(h.requests).toEqual(['https://game.test/audio/packs/music/menu.m4a']);
    const ctx = h.ctx;
    const activeLoops = ctx.sources.filter((source) => source.started && !source.stopped && source.loop);
    expect(activeLoops).toHaveLength(1);
    expect(activeLoops[0].buffer).not.toBeNull();
    expect(activeLoops[0].loopStart).toBe(0);
    expect(activeLoops[0].loopEnd).toBeCloseTo(57.31342403628118, 9);
    expect(activeLoops[0].startAt).toBe(0);
    // Bus order at unlock: master, music, sfx, loop, ambience, synth.
    expect(ctx.gains[0].gain.value).toBeCloseTo(1, 6);
    expect(ctx.gains[1].gain.value).toBeCloseTo(0.34, 6);
    expect(ctx.gains[2].gain.value).toBeCloseTo(0.75, 6);
  });

  it('brings on a different tune after about two minutes, and goes round them all', async () => {
    vi.useFakeTimers();
    try {
      const h = createHarness();
      await h.start();
      const heard = [h.engine.getAudioDebugState().music.actualTrack];
      const changed: number[] = [];
      for (let t = 1; t <= 520; t += 1) {
        h.ctx.currentTime += 1;
        await vi.advanceTimersByTimeAsync(1000);
        await flush();
        const now = h.engine.getAudioDebugState().music;
        expect(now.playingCue).toBe('menu');
        if (now.actualTrack !== heard.at(-1)) { heard.push(now.actualTrack); changed.push(t); }
      }
      expect(heard.slice(0, 5)).toEqual([
        'audio/packs/music/menu.m4a',
        'audio/music/doors-horn-lovely.mp3',
        'audio/packs/music/loading.m4a',
        'audio/music/saturday-morning-swagger.m4a',
        'audio/packs/music/menu.m4a',
      ]);
      expect(changed[0]).toBeGreaterThan(100);
      expect(changed[0]).toBeLessThan(120);
      expect(h.engine.getAudioDebugState().music.cachedTracks).toBe(1);
      expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the tune it has when the next one will not load, and never changes while hushed', async () => {
    vi.useFakeTimers();
    try {
      const h = createHarness({ 'doors-horn-lovely.mp3': { failFetch: true } });
      await h.start();
      const wait = async (seconds: number) => {
        for (let t = 0; t < seconds; t += 1) { h.ctx.currentTime += 1; await vi.advanceTimersByTimeAsync(1000); await flush(); }
      };
      h.engine.setSettings({ ...h.engine.getSettings(), musicVolume: 0 });
      await wait(200);
      expect(h.requests).toHaveLength(1);
      h.engine.setSettings({ ...h.engine.getSettings(), musicVolume: 0.3 });
      await wait(3);
      expect(h.requests).toHaveLength(2);
      expect(h.requests[1]).toContain('doors-horn-lovely.mp3');
      const music = h.engine.getAudioDebugState().music;
      expect(music.actualTrack).toBe('audio/packs/music/menu.m4a');
      expect(music.active).toBe(true);
      await wait(33);
      expect(h.engine.getAudioDebugState().music.actualTrack).toBe('audio/packs/music/loading.m4a');
    } finally {
      vi.useRealTimers();
    }
  });

  it('crossfades old to new and never runs two music tracks at once', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const first = ctx.sources.find((source) => source.started && !source.stopped && source.loop);
    expect(first).toBeDefined();

    h.engine.setMusicCue('loading');
    let dbg = h.engine.getAudioDebugState();
    // Old bed keeps playing while the new cue decodes.
    expect(dbg.music.loading).toBe(true);
    expect(dbg.music.playingCue).toBe('menu');
    expect(first?.stopped).toBe(false);

    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.loading).toBe(false);
    expect(dbg.music.playingCue).toBe('loading');
    expect(dbg.music.source).toBe('pack');
    expect(dbg.music.actualTrack).toBe('audio/packs/music/loading.m4a');
    expect(dbg.music.loopEnd).toBeCloseTo(68.57142857142857, 9);
    expect(dbg.music.switches).toBe(2);
    expect(first?.stopped).toBe(true);
    expect(first?.stopAt).toBeCloseTo(0.48 + 0.02, 6);
    const activeLoops = ctx.sources.filter((source) => source.started && !source.stopped && source.loop);
    expect(activeLoops).toHaveLength(1);
    expect(activeLoops[0].buffer?.duration).toBe(70);
    expect(h.requests).toEqual([
      'https://game.test/audio/packs/music/menu.m4a',
      'https://game.test/audio/packs/music/loading.m4a',
    ]);

    // Same-cue call is a no-op (no new fetch, no restart).
    const switchCount = dbg.music.switches;
    h.engine.setMusicCue('loading');
    await flush();
    expect(h.engine.getAudioDebugState().music.switches).toBe(switchCount);
    expect(h.requests).toHaveLength(2);

    // Legacy alias: bay -> loading; forklift -> menu.
    h.engine.setMusicCue('bay');
    await flush();
    expect(h.engine.getAudioDebugState().music.requestedCue).toBe('loading');
    h.engine.setMusicCue('forklift');
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.requestedCue).toBe('menu');
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.music.actualTrack).toBe('audio/packs/music/menu.m4a');
  });

  it('falls back to the old suno track when the new timed track fails', async () => {
    const h = createHarness({ 'packs/music/timed.m4a': { failFetch: true } });
    await h.start();
    h.engine.setMusicCue('timed');
    await flush();
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.music.requestedCue).toBe('timed');
    expect(dbg.music.playingCue).toBe('timed');
    expect(dbg.music.source).toBe('legacy');
    expect(dbg.music.actualTrack).toBe('audio/music/doors-horn-lovely.mp3');
    expect(dbg.music.failures).toBe(1);
    expect(dbg.music.active).toBe(true);
    expect(h.requests).toContain('https://game.test/audio/packs/music/timed.m4a');
    expect(h.requests).toContain('https://game.test/audio/music/doors-horn-lovely.mp3');
    // Legacy menu track has no manifest loopEnd: loop the whole decoded buffer.
    expect(dbg.music.loopEnd).toBe(4);
    const activeLoops = h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop);
    expect(activeLoops).toHaveLength(1);
  });

  it('falls back through the old loading mix to the old theme, then to the synth', async () => {
    const themeFails = createHarness({
      'packs/music/menu.m4a': { failFetch: true },
      'audio/music/doors-horn-lovely.mp3': { failFetch: true },
    });
    await themeFails.start();
    let dbg = themeFails.engine.getAudioDebugState();
    expect(dbg.music.source).toBe('synth');
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.music.actualTrack).toBeNull();
    expect(dbg.music.active).toBe(true);
    expect(dbg.music.failures).toBe(2);
    // No old buffer source may keep playing alongside the synth.
    expect(themeFails.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(0);
    expect(themeFails.requests).toEqual([
      'https://game.test/audio/packs/music/menu.m4a',
      'https://game.test/audio/music/doors-horn-lovely.mp3',
    ]);

    const loadingFallsToTheme = createHarness(
      {
        'packs/music/loading.m4a': { failFetch: true },
        'doors-horn-lovely-loading-mix.m4a': { failFetch: true },
      },
      { maxMusicBuffers: 1 },
    );
    await loadingFallsToTheme.start();
    loadingFallsToTheme.engine.setMusicCue('loading');
    await flush();
    dbg = loadingFallsToTheme.engine.getAudioDebugState();
    expect(dbg.music.source).toBe('legacy');
    expect(dbg.music.actualTrack).toBe('audio/music/doors-horn-lovely.mp3');
    expect(dbg.music.playingCue).toBe('loading');
    expect(dbg.music.failures).toBe(2);
    expect(loadingFallsToTheme.requests).toEqual([
      'https://game.test/audio/packs/music/menu.m4a',
      'https://game.test/audio/packs/music/loading.m4a',
      'https://game.test/audio/music/doors-horn-lovely-loading-mix.m4a',
      'https://game.test/audio/music/doors-horn-lovely.mp3',
    ]);
  });

  it('falls back when the new track fails to decode or the network throws', async () => {
    const decodeFail = createHarness({ 'packs/music/menu.m4a': { failDecode: true } });
    await decodeFail.start();
    let dbg = decodeFail.engine.getAudioDebugState();
    expect(dbg.music.source).toBe('legacy');
    expect(dbg.music.actualTrack).toBe('audio/music/doors-horn-lovely.mp3');
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.music.failures).toBe(1);
    expect(dbg.music.active).toBe(true);
    expect(decodeFail.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1);

    const networkFail = createHarness({
      'packs/music/menu.m4a': { throwFetch: true },
      'audio/music/doors-horn-lovely.mp3': { throwFetch: true },
    });
    await networkFail.start();
    dbg = networkFail.engine.getAudioDebugState();
    expect(dbg.music.source).toBe('synth');
    expect(dbg.music.actualTrack).toBeNull();
    expect(dbg.music.failures).toBe(2);
    expect(dbg.music.active).toBe(true);
    expect(networkFail.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(0);
  });

  it('lets the latest cue win during slow decode (stale load never starts)', async () => {
    const slowLoading = makeDeferred();
    const h = createHarness({ 'packs/music/loading.m4a': { deferred: slowLoading } });
    await h.start();
    h.engine.setMusicCue('loading');
    await flush(10);
    expect(h.engine.getAudioDebugState().music.loading).toBe(true);

    h.engine.setMusicCue('timed');
    await flush();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.music.playingCue).toBe('timed');
    expect(dbg.music.actualTrack).toBe('audio/packs/music/timed.m4a');
    expect(dbg.music.loading).toBe(false);

    slowLoading.resolve();
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.playingCue).toBe('timed');
    expect(dbg.music.actualTrack).toBe('audio/packs/music/timed.m4a');
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1);
  });
});

// ===========================================================================
// 7. AudioEngine — voice director / subtitles / ducking
// ===========================================================================

describe('AudioEngine voice playback', () => {
  it('lets Jim speak seconds after the last tap in Safari', async () => {
    vi.stubGlobal('navigator', { get userActivation() { return { isActive: tapping }; } });
    try {
      FakeAudio.playMode = 'safari';
      const h = createHarness();
      await h.start(); // finger down: Safari does not count it yet
      tapping = true;
      const lifted = h.engine.unlock();
      tapping = false;
      await lifted;
      const loads = vi.spyOn(h.audio!, 'load');
      await h.engine.unlock();
      expect(loads).not.toHaveBeenCalled(); // ready once, then left alone
      expect(h.engine.requestVoice(['shift.start'])).not.toBeNull();
      await flush(12);
      const { voice } = h.engine.getAudioDebugState();
      expect(voice.errors).toBe(0);
      expect(voice.textOnly).toBe(false);
      expect(voice.playing).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('delivers a cue, ducks music ~9 dB, blocks overlap and releases on the real ended event', async () => {
    const h = createHarness();
    await h.start();
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));

    const delivery = h.engine.requestVoice(['tutorial.open'], { mode: 'normal' });
    expect(delivery).not.toBeNull();
    const open = cue('tutorial.open');
    expect(delivery).toMatchObject({
      event: 'tutorial.open',
      caption: open.caption,
      seconds: open.takes[0].seconds,
      take: 0,
      file: 'A/tutorial.open.mp3',
      url: 'https://game.test/audio/packs/gaffer/A/tutorial.open.mp3',
      category: 'tutorial',
      optional: false,
      audible: true,
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toBe(delivery);

    const audio = h.audio;
    expect(audio).not.toBeNull();
    expect(audio?.src).toBe('https://game.test/audio/packs/gaffer/A/tutorial.open.mp3');
    expect(audio?.paused).toBe(false);
    expect(audio?.volume).toBeCloseTo(0.85, 6);

    let dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.voice.busy).toBe(true);
    expect(dbg.voice.currentEvent).toBe('tutorial.open');
    expect(dbg.voice.currentFile).toBe('A/tutorial.open.mp3');
    expect(dbg.voice.textOnly).toBe(false);
    expect(dbg.voice.deliveries).toBe(1);
    expect(dbg.speaking).toBe(true);
    expect(dbg.voiceActive).toBe(false);
    expect(dbg.music.ducked).toBe(true);
    expect(dbg.active.voice).toBe(true);
    // Effective gains include master and the speech duck.
    expect(dbg.gainsBase.music).toBeCloseTo(0.34, 6);
    expect(dbg.gains.music).toBeCloseTo(0.34 * SPEECH_MUSIC_DUCK, 6);
    expect(dbg.gains.ambience).toBeCloseTo(0.65 * SPEECH_LOOP_DUCK, 6);
    expect(dbg.gains.sfx).toBeCloseTo(0.75, 6);
    // Actual bus gains.
    expect(h.ctx.gains[1].gain.value).toBeCloseTo(0.34 * SPEECH_MUSIC_DUCK, 6);
    expect(h.ctx.gains[3].gain.value).toBeCloseTo(SPEECH_LOOP_DUCK, 6);
    expect(h.ctx.gains[4].gain.value).toBeCloseTo(0.65 * SPEECH_LOOP_DUCK, 6);
    expect(h.ctx.gains[2].gain.value).toBeCloseTo(0.75, 6);

    // Overlap is refused while the real audio element is still playing.
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    expect(h.engine.requestVoice(['shift.start'], { mode: 'chatty' })).toBeNull();
    expect(events).toHaveLength(1);

    // Legacy GafferVoice duck holder shares the same single ducker (no stacking).
    h.engine.setVoiceActive(true);
    expect(h.ctx.gains[1].gain.value).toBeCloseTo(0.34 * SPEECH_MUSIC_DUCK, 6);
    h.engine.setVoiceActive(false);
    expect(h.engine.getAudioDebugState().speaking).toBe(true); // new voice still holds the duck
    expect(h.ctx.gains[1].gain.value).toBeCloseTo(0.34 * SPEECH_MUSIC_DUCK, 6);

    // Real playback end releases the lock, clears the listener and restores music.
    audio?.end();
    expect(events).toHaveLength(2);
    expect(events[1]).toBeNull();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.ended).toBe(1);
    expect(dbg.speaking).toBe(false);
    expect(dbg.music.ducked).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    expect(h.ctx.gains[1].gain.value).toBeCloseTo(0.34, 6);
    expect(h.ctx.gains[3].gain.value).toBeCloseTo(1, 6);
    expect(audio?.paused).toBe(true);
    // Late duplicate events are ignored.
    audio?.end();
    expect(events).toHaveLength(2);

    // Still within the director's busy window, even though actual audio ended early.
    expect(h.clock).toBeLessThan(dbg.voice.busyUntil);
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    h.setClock(dbg.voice.busyUntil + 0.01);
    const next = h.engine.requestVoice(['shift.start']);
    expect(next?.event).toBe('shift.start');
    h.engine.stopVoice();
  });

  it('never swaps to a different recorded line when a new take fails', async () => {
    const h = createHarness();
    await h.start();
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));

    const d = h.engine.requestVoice(['tutorial.open']);
    const original = h.audio?.src;
    expect(original).toContain('/audio/packs/gaffer/A/tutorial.open.mp3');
    h.audio?.fail();
    expect(h.audio?.src).toBe(original);
    expect(h.audio?.paused).toBe(true);
    expect(events).toEqual([d]);
    expect(d).toMatchObject({ fallback: 'text-only', audible: false, caption: "Oi, new face! Grab a flight case. You're with me." });
    expect(h.engine.getAudioDebugState().music.ducked).toBe(false);
    h.engine.stopVoice();
    expect(events).toEqual([d, null]);
  });

  it('holds the caption text-only for the remaining seconds when the recording fails', async () => {
    const h = createHarness();
    await h.start();
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    vi.useFakeTimers();
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d).not.toBeNull();
    h.audio?.fail(); // recording fails -> text-only hold
    h.audio?.fail(); // duplicate error must not clear the caption
    let dbg = h.engine.getAudioDebugState();
    expect(events).toHaveLength(1);
    expect(d?.fallback).toBe('text-only');
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.voice.textOnly).toBe(true);
    expect(dbg.voice.fallback).toBe('text-only');
    expect(dbg.voice.errors).toBe(1);
    expect(dbg.voice.fallbacks).toBe(1);
    expect(dbg.speaking).toBe(false); // no audio -> duck released
    expect(dbg.music.ducked).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    expect(h.audio?.paused).toBe(true);
    // The caption is held for the remainder of the manifest duration.
    vi.advanceTimersByTime(Math.ceil((d?.seconds ?? 3) * 1000) + 50);
    dbg = h.engine.getAudioDebugState();
    expect(events).toHaveLength(2);
    expect(events[1]).toBeNull();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.ended).toBe(1);
    expect(dbg.voice.lastFallback).toEqual({ event: 'tutorial.open', kind: 'text-only', clip: null });
    vi.useRealTimers();
  });

  it('with subtitles off a failure ends with error/no caption; rejected play() follows the same rule', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setSettings({ subtitles: false });
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d).not.toBeNull();
    h.audio?.fail(); // subtitles off -> error end, no substitute
    let dbg = h.engine.getAudioDebugState();
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.errors).toBe(1);
    expect(dbg.voice.fallbacks).toBe(0);
    expect(dbg.voice.ended).toBe(0);
    expect(dbg.speaking).toBe(false);

    // Rejected play() -> text-only hold when subtitles are back on.
    h.engine.setSettings({ subtitles: true });
    h.setClock(dbg.voice.busyUntil + 0.1);
    FakeAudio.playMode = 'reject';
    vi.useFakeTimers();
    const rejected = h.engine.requestVoice(['shift.start']);
    expect(rejected).not.toBeNull();
    await flush(12);
    dbg = h.engine.getAudioDebugState();
    expect(rejected?.fallback).toBe('text-only');
    expect(dbg.voice.errors).toBe(2);
    expect(dbg.voice.fallbacks).toBe(1);
    expect(dbg.voice.lastError).toContain('play() rejected');
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.voice.textOnly).toBe(true);
    expect(dbg.speaking).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    expect(events[events.length - 1]?.event).toBe('shift.start');
    vi.advanceTimersByTime(5000);
    expect(events[events.length - 1]).toBeNull();
    expect(h.engine.getAudioDebugState().voice.playing).toBe(false);
    vi.useRealTimers();
  });

  it('watchdog treats a near-end element as a natural end (no false fallback) and errors only when truly stuck', async () => {
    const h = createHarness();
    await h.start();
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    vi.useFakeTimers();
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d).not.toBeNull();
    // Simulate jank: the element sits at its duration and the ended event is still queued.
    h.audio!.currentTime = 3.66;
    h.audio!.duration = 3.66;
    h.audio!.paused = false;
    vi.advanceTimersByTime(9000);
    let dbg = h.engine.getAudioDebugState();
    expect(events).toHaveLength(2);
    expect(events[1]).toBeNull();
    expect(dbg.voice.ended).toBe(1);
    expect(dbg.voice.errors).toBe(0);
    expect(dbg.voice.fallbacks).toBe(0);
    expect(dbg.voice.fallback).toBe('none');
    expect(dbg.speaking).toBe(false);

    // A truly stuck element (paused mid-cue, not ended) -> error -> original caption only.
    h.setClock(dbg.voice.busyUntil + 0.1);
    h.audio!.currentTime = 1;
    h.audio!.duration = 3.66;
    h.audio!.paused = true;
    const stuck = h.engine.requestVoice(['shift.start']);
    expect(stuck).not.toBeNull();
    h.audio!.currentTime = 1; // FakeAudio.play() set paused=false; force the stuck state
    h.audio!.duration = 3.66;
    h.audio!.paused = true;
    vi.advanceTimersByTime(8000);
    dbg = h.engine.getAudioDebugState();
    expect(events).toHaveLength(3); // delivery only; no null while the caption is held
    expect(stuck?.fallback).toBe('text-only');
    expect(dbg.voice.errors).toBe(1);
    expect(dbg.voice.fallbacks).toBe(1);
    expect(dbg.voice.lastError).toContain('timed out');
    expect(h.audio?.src).toContain('/audio/packs/gaffer/A/shift.start.mp3');
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.speaking).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(events).toHaveLength(4);
    expect(events[3]).toBeNull();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.ended).toBe(2);
    expect(dbg.speaking).toBe(false);
    vi.useRealTimers();
  });

  it('interrupts cleanly with stopVoice and supports force-interrupt + force rules', async () => {
    const h = createHarness();
    await h.start();
    const events: (string | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery ? delivery.event : null));

    const first = h.engine.requestVoice(['tutorial.open']);
    expect(first?.event).toBe('tutorial.open');
    h.engine.stopVoice();
    let dbg = h.engine.getAudioDebugState();
    expect(events).toEqual(['tutorial.open', null]);
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.interrupted).toBe(1);
    expect(dbg.speaking).toBe(false);
    expect(h.audio?.paused).toBe(true);
    h.engine.stopVoice(); // idempotent
    expect(events).toEqual(['tutorial.open', null]);

    // The director's busy window still blocks a normal request.
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    // mode off is never bypassed by force.
    expect(h.engine.requestVoice(['shift.start'], { mode: 'off', force: true })).toBeNull();

    // force interrupts the current cue and bypasses busy/cooldown.
    const forced = h.engine.requestVoice(['shift.start'], { force: true });
    expect(forced?.event).toBe('shift.start');
    expect(events).toEqual(['tutorial.open', null, 'shift.start']);
    const forcedAgain = h.engine.requestVoice(['placement.rotate'], { force: true });
    expect(forcedAgain?.event).toBe('placement.rotate');
    expect(events).toEqual(['tutorial.open', null, 'shift.start', null, 'placement.rotate']);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.voice.currentEvent).toBe('placement.rotate');
    expect(dbg.voice.interrupted).toBe(2);
    expect(h.audio?.src).toBe(forcedAgain?.url);
    h.engine.stopVoice();
    expect(events[events.length - 1]).toBeNull();
  });

  it('text-only subtitles when voiceEnabled=false + subtitles=true; both off consumes nothing', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setSettings({ voiceEnabled: false, subtitles: true });
    const audioCountBefore = FakeAudio.instances.length;
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));

    vi.useFakeTimers();
    const delivery = h.engine.requestVoice(['tutorial.open']);
    expect(delivery).not.toBeNull();
    expect(delivery?.audible).toBe(false);
    expect(events).toHaveLength(1);
    expect(events[0]).toBe(delivery);
    // No audio element was created, no duck started.
    expect(FakeAudio.instances.length).toBe(audioCountBefore);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(true);
    expect(dbg.voice.textOnly).toBe(true);
    expect(dbg.speaking).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();

    vi.advanceTimersByTime(Math.ceil((delivery?.seconds ?? 1) * 1000) + 1);
    dbg = h.engine.getAudioDebugState();
    expect(events).toHaveLength(2);
    expect(events[1]).toBeNull();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.ended).toBe(1);
    expect(dbg.voice.textOnly).toBe(false);
    vi.useRealTimers();

    // voiceEnabled=false + subtitles=false -> null and the director is NOT consumed.
    h.setClock(dbg.voice.busyUntil + 0.01);
    h.engine.setSettings({ voiceEnabled: false, subtitles: false });
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    expect(events).toHaveLength(2);
    // Enabling voice immediately afterwards still plays the same cue at the same instant.
    h.engine.setSettings({ voiceEnabled: true, subtitles: false });
    const recovered = h.engine.requestVoice(['shift.start']);
    expect(recovered?.event).toBe('shift.start');
    expect(recovered?.audible).toBe(true);
    expect(events).toHaveLength(3);
    h.engine.stopVoice();
    expect(events[events.length - 1]).toBeNull();
  });

  it('respects banterFrequency modes and familyFriendly gating', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setSettings({ voiceEnabled: false, subtitles: true });
    const deliveries: VoiceDelivery[] = [];
    h.engine.setSpeechListener((delivery) => {
      if (delivery) deliveries.push(delivery);
    });

    // Default mode is normal; secrets are excluded while familyFriendly=true (default).
    expect(h.engine.requestVoice(['secret.tea'])).toBeNull();
    // Explicitly gated secret by the wiring can override familyFriendly for that call.
    const secret = h.engine.requestVoice(['secret.tea'], { familyFriendly: false });
    expect(secret?.event).toBe('secret.tea');
    h.engine.stopVoice();
    expect(deliveries.map((d) => d.event)).toEqual(['secret.tea']);

    // mode off returns null without consuming the director.
    h.setClock(2000);
    expect(h.engine.requestVoice(['tutorial.open'], { mode: 'off' })).toBeNull();
    expect(deliveries).toHaveLength(1);
    // settings.banterFrequency 'off' also disables requests.
    h.engine.setSettings({ banterFrequency: 'off' });
    expect(h.engine.requestVoice(['tutorial.open'])).toBeNull();
    h.engine.setSettings({ banterFrequency: 'quiet' });
    // quiet excludes optional lines but allows required ones.
    expect(h.engine.requestVoice(['banter.tea'])).toBeNull();
    const required = h.engine.requestVoice(['tutorial.open']);
    expect(required?.event).toBe('tutorial.open');
    h.engine.stopVoice();

    // Force can bypass the secret filter too when wiring explicitly asks.
    h.setClock(3000);
    const forcedSecret = h.engine.requestVoice(['secret.tea'], { force: true, familyFriendly: false, mode: 'normal' });
    expect(forcedSecret?.event).toBe('secret.tea');
    h.engine.stopVoice();
  });

  it('disabling voice mid-cue interrupts it and fires null', async () => {
    const h = createHarness();
    await h.start();
    const events: (string | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery ? delivery.event : null));
    expect(h.engine.requestVoice(['tutorial.open'])?.event).toBe('tutorial.open');
    h.engine.setSettings({ voiceEnabled: false });
    expect(events).toEqual(['tutorial.open', null]);
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.interrupted).toBe(1);
    expect(dbg.speaking).toBe(false);
  });
});

// ===========================================================================
// 8. AudioEngine — settings and bus gains
// ===========================================================================

describe('AudioEngine settings and buses', () => {
  it('applies AudioPreferences to real bus nodes, merges legacy partials and honours muteAll', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const master = ctx.gains[0];
    const music = ctx.gains[1];
    const sfx = ctx.gains[2];
    const loop = ctx.gains[3];
    const ambience = ctx.gains[4];

    h.engine.setSettings({
      masterVolume: 0.5,
      musicVolume: 0.4,
      sfxVolume: 0.8,
      ambienceVolume: 0.6,
      voiceVolume: 0.7,
      muteAll: false,
    });
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.settings).toMatchObject({ masterVolume: 0.5, musicVolume: 0.4, sfxVolume: 0.8, ambienceVolume: 0.6, voiceVolume: 0.7 });
    expect(dbg.gains).toEqual({ master: 0.5, music: 0.2, sfx: 0.4, ambience: 0.3, voice: 0.35 });
    expect(master.gain.value).toBeCloseTo(0.5, 6);
    expect(music.gain.value).toBeCloseTo(0.4, 6);
    expect(sfx.gain.value).toBeCloseTo(0.8, 6);
    expect(loop.gain.value).toBeCloseTo(1, 6);
    expect(ambience.gain.value).toBeCloseTo(0.6, 6);

    h.engine.setSettings({ muteAll: true });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.muted).toBe(true);
    expect(dbg.gains).toEqual({ master: 0, music: 0, sfx: 0, ambience: 0, voice: 0 });
    expect(master.gain.value).toBe(0);
    // Bus volumes are preserved underneath the master mute.
    expect(music.gain.value).toBeCloseTo(0.4, 6);
    expect(sfx.gain.value).toBeCloseTo(0.8, 6);
    expect(dbg.settings.musicVolume).toBe(0.4);

    h.engine.setSettings({ muteAll: false });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.gains.music).toBeCloseTo(0.2, 6);
    expect(master.gain.value).toBeCloseTo(0.5, 6);

    // Legacy 3-volume object merges without resetting master/ambience/mute flags.
    h.engine.setSettings({ musicVolume: 0.25, sfxVolume: 0.5, voiceVolume: 0.6 });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.settings).toMatchObject({
      masterVolume: 0.5,
      musicVolume: 0.25,
      sfxVolume: 0.5,
      ambienceVolume: 0.6,
      voiceVolume: 0.6,
      muteAll: false,
    });
    expect(dbg.gains.music).toBeCloseTo(0.125, 6);
    expect(music.gain.value).toBeCloseTo(0.25, 6);
  });

  it('duck uses a single shared holder across legacy and new voice (no double ducking)', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    h.engine.setSettings({ masterVolume: 0.8, musicVolume: 0.5, sfxVolume: 0.7, ambienceVolume: 0.6, voiceVolume: 0.9 });
    const music = ctx.gains[1];
    const sfx = ctx.gains[2];
    const loop = ctx.gains[3];
    const ambience = ctx.gains[4];

    h.engine.setVoiceActive(true);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.speaking).toBe(true);
    expect(dbg.voiceActive).toBe(true);
    expect(music.gain.value).toBeCloseTo(0.5 * SPEECH_MUSIC_DUCK, 6);
    expect(loop.gain.value).toBeCloseTo(SPEECH_LOOP_DUCK, 6);
    expect(ambience.gain.value).toBeCloseTo(0.6 * SPEECH_LOOP_DUCK, 6);
    expect(sfx.gain.value).toBeCloseTo(0.7, 6);
    expect(dbg.gains.music).toBeCloseTo(0.8 * 0.5 * SPEECH_MUSIC_DUCK, 6);
    expect(dbg.gainsBase.music).toBeCloseTo(0.4, 6);

    // Calling setVoiceActive(true) again must not stack the duck.
    h.engine.setVoiceActive(true);
    expect(music.gain.value).toBeCloseTo(0.5 * SPEECH_MUSIC_DUCK, 6);

    // New voice joins the same holder; releasing legacy keeps the duck until the voice ends.
    const delivery = h.engine.requestVoice(['tutorial.open']);
    expect(delivery).not.toBeNull();
    expect(h.engine.getAudioDebugState().gains.voice).toBeCloseTo(0.8 * 0.9, 6);
    expect(h.audio?.volume).toBeCloseTo(0.72, 6);
    h.engine.setVoiceActive(false);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voiceActive).toBe(false);
    expect(dbg.speaking).toBe(true);
    expect(music.gain.value).toBeCloseTo(0.5 * SPEECH_MUSIC_DUCK, 6);
    h.audio?.end();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.speaking).toBe(false);
    expect(music.gain.value).toBeCloseTo(0.5, 6);
    expect(loop.gain.value).toBeCloseTo(1, 6);
    expect(ambience.gain.value).toBeCloseTo(0.6, 6);
    expect(sfx.gain.value).toBeCloseTo(0.7, 6);
  });

  it('exposes mixer bus nodes for wiring-owned WebAudio (e.g. the forklift engine hum)', async () => {
    const h = createHarness();
    expect(h.engine.getBusNode('sfx')).toBeNull();
    await h.start();
    const ctx = h.ctx;
    expect(h.engine.getBusNode('sfx')).toBe(ctx.gains[2]);
    expect(h.engine.getBusNode('loop')).toBe(ctx.gains[3]);
    expect(h.engine.getBusNode('music')).toBe(ctx.gains[1]);
    expect(h.engine.getBusNode('ambience')).toBe(ctx.gains[4]);
    // sfx and loop buses feed the master gain, so muteAll/masterVolume reach custom nodes too.
    expect(ctx.gains[2].outputs[0]).toBe(ctx.gains[0]);
    expect(ctx.gains[3].outputs[0]).toBe(ctx.gains[2]);
    h.engine.setSettings({ masterVolume: 0, muteAll: true });
    expect(ctx.gains[0].gain.value).toBe(0);
  });

  it('mutes the voice element with masterVolume/muteAll and keeps its volume in sync', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setSettings({ masterVolume: 0.5, voiceVolume: 0.6, muteAll: false });
    const delivery = h.engine.requestVoice(['tutorial.open']);
    expect(delivery?.audible).toBe(true);
    expect(h.audio?.volume).toBeCloseTo(0.3, 6);
    h.engine.setSettings({ masterVolume: 0.8 });
    expect(h.audio?.volume).toBeCloseTo(0.48, 6);
    h.engine.setSettings({ muteAll: true });
    expect(h.audio?.volume).toBe(0);
    h.engine.setSettings({ muteAll: false });
    expect(h.audio?.volume).toBeCloseTo(0.48, 6);
    h.audio?.end();
  });
});

// ===========================================================================
// 9. AudioEngine — Yard one-shots, legacy mapping and fallback
// ===========================================================================

describe('AudioEngine yard one-shots and legacy mapping', () => {
  it('aborts only the owned NYE crowd shot, leaving other one-shots intact',async()=>{
    const h=createHarness();await h.start();
    expect(await h.engine.playYard('kit.ratchet')).toBe(true);
    const cancel=new AbortController();
    expect(await h.engine.playYard('venue.nye_crowd_cheer',{signal:cancel.signal,fallback:null})).toBe(true);
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(2);
    const crowd=h.ctx.sources.at(-1)!;
    cancel.abort();
    expect(crowd.stopped).toBe(true);
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(1);
  });

  it('does not start an NYE cheer whose decode finishes after the scene is cancelled',async()=>{
    const slow=makeDeferred();
    const h=createHarness({'venue/nye-crowd-cheer.wav':{deferred:slow}});await h.start();
    const cancel=new AbortController(),sources=h.ctx.sources.length;
    const pending=h.engine.playYard('venue.nye_crowd_cheer',{signal:cancel.signal,fallback:null});
    await flush(8);cancel.abort();slow.resolve();
    expect(await pending).toBe(false);
    expect(h.ctx.sources.length).toBe(sources);
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(0);
  });

  it('plays a lazy one-shot sample once with gain/rate and caches the decoded buffer', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;

    expect(await h.engine.playYard('kit.ratchet')).toBe(true);
    expect(h.requests).toContain('https://game.test/audio/packs/yard/kit/ratchet.mp3');
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.decoded).toBe(1);
    expect(dbg.yard.plays).toBe(1);
    expect(dbg.yard.activeOneShots).toBe(1);
    const first = ctx.sources[ctx.sources.length - 1];
    const firstGain = ctx.gains[ctx.gains.length - 1];
    expect(first.started).toBe(true);
    expect(first.loop).toBe(false);
    expect(first.playbackRate.value).toBeCloseTo(1, 6);
    expect(firstGain.gain.value).toBeCloseTo(findYardRow(YARD_SOUNDS, 'kit.ratchet')!.gain, 6);
    // One-shots route to the un-ducked sfx bus, not the loop bus.
    expect(firstGain.outputs[0]).toBe(ctx.gains[2]);

    const fetchCount = h.requests.length;
    expect(await h.engine.playYard('kit.ratchet', { volume: 0.5, rate: 4 })).toBe(true);
    expect(h.requests.length).toBe(fetchCount); // cached buffer, no second fetch
    const second = ctx.sources[ctx.sources.length - 1];
    const secondGain = ctx.gains[ctx.gains.length - 1];
    expect(second.playbackRate.value).toBeCloseTo(1.5, 6); // clamped
    expect(secondGain.gain.value).toBeCloseTo(findYardRow(YARD_SOUNDS, 'kit.ratchet')!.gain / 2, 6);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.plays).toBe(2);
    expect(dbg.yard.activeOneShots).toBe(2);
    expect(dbg.yard.decoded).toBe(1);

    // Natural end cleans up the one-shot and disconnects its nodes.
    first.fireEnded();
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(1);
    expect(firstGain.disconnected).toBe(true);
    second.fireEnded();
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(0);
    expect(h.engine.getAudioDebugState().yard.decoded).toBe(1);
  });

  it('caps and fades an explicitly shortened Foley cue without changing the source asset',async()=>{
    const h=createHarness();await h.start();
    expect(await h.engine.playYard('kit.ratchet',{maxDuration:.5,rate:1.2})).toBe(true);
    const src=h.ctx.sources.at(-1)!;
    expect(src.startDuration).toBeCloseTo(.6,5);
    const gain=h.ctx.gains.at(-1)!;expect(gain.gain.events.some(e=>e.type==='linear' && e.value===0)).toBe(true);
  });

  it('uses mapped yard samples for legacy play() without doubling the synth, and falls back on failure', async () => {
    const h = createHarness({ 'machine/van_horn.mp3': { failDecode: true } });
    await h.start();
    const ctx = h.ctx;

    // Success path: strap -> kit.ratchet sample; synth must not also run.
    h.engine.play('strap');
    await flush();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.counters.sfxSynth).toBe(0);
    expect(dbg.yard.plays).toBe(1);
    expect(h.requests).toContain('https://game.test/audio/packs/yard/kit/ratchet.mp3');
    expect(ctx.oscillators).toHaveLength(0);

    // Variant mapping: place alternates flight_case_1 / _2.
    h.engine.play('place');
    h.engine.play('place');
    await flush();
    expect(h.requests).toContain('https://game.test/audio/packs/yard/kit/flight_case_1.mp3');
    expect(h.requests).toContain('https://game.test/audio/packs/yard/kit/flight_case_2.mp3');

    // Decode failure path: horn is mapped to a file that fails to decode -> synth fallback, once only.
    const beforeSynth = h.engine.getAudioDebugState().counters.sfxSynth;
    const beforeYardFails = h.engine.getAudioDebugState().yard.failures;
    h.engine.play('horn');
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.counters.sfxSynth).toBe(beforeSynth + 1);
    expect(dbg.yard.failures).toBe(beforeYardFails + 1);
    expect(dbg.yard.fallbacks).toBe(1);
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    const hornRequests = h.requests.filter((url) => url.includes('machine/van_horn.mp3')).length;
    expect(hornRequests).toBe(1);

    // The failed sample is remembered: the next horn goes straight to synth without refetching.
    // The old synth's per-name duplicate guard also still applies, so the synth count does not rise again.
    h.engine.play('horn');
    await flush();
    expect(h.requests.filter((url) => url.includes('machine/van_horn.mp3')).length).toBe(1);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.failures).toBe(beforeYardFails + 1);
    expect(dbg.counters.sfxSynth).toBe(beforeSynth + 1);

    // Unknown mapped id: immediate synth fallback, no yard fetch.
    h.engine.setLegacySfxMapping({ undo: 'kit.does_not_exist' });
    const beforeUnknown = h.engine.getAudioDebugState().counters.sfxSynth;
    h.engine.play('undo');
    await flush();
    expect(h.engine.getAudioDebugState().counters.sfxSynth).toBe(beforeUnknown + 1);
    expect(h.requests.some((url) => url.includes('does_not_exist'))).toBe(false);
  });

  it('supports disabling mapping, custom mapping and playYard fallback callbacks', async () => {
    const h = createHarness({ 'machine/van_horn.mp3': { failDecode: true } });
    await h.start();
    const ctx = h.ctx;

    h.engine.setLegacySfxMapping({ horn: null });
    const before = h.engine.getAudioDebugState().counters.sfxSynth;
    h.engine.play('horn');
    await flush();
    expect(h.engine.getAudioDebugState().counters.sfxSynth).toBe(before + 1);
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    expect(h.requests.some((url) => url.includes('machine/van_horn'))).toBe(false);

    // Custom mapping + fallback callback invoked exactly once on decode failure.
    let fallbacks = 0;
    const ok = await h.engine.playYard('machine.van_horn', { fallback: () => { fallbacks += 1; } });
    expect(ok).toBe(false);
    expect(fallbacks).toBe(1);
    // Unknown ids also invoke the fallback once.
    const missing = await h.engine.playYard('kit.not_a_real_sound', { fallback: () => { fallbacks += 1; } });
    expect(missing).toBe(false);
    expect(fallbacks).toBe(2);

    // A functional fallback from legacy mapping receives the synth path when the sample fails.
    h.engine.setLegacySfxMapping({ tailLift: 'machine.van_horn' });
    const synthBefore = h.engine.getAudioDebugState().counters.sfxSynth;
    h.engine.play('tailLift');
    await flush();
    expect(h.engine.getAudioDebugState().counters.sfxSynth).toBe(synthBefore + 1);

    // Reset to defaults restores e.g. strap -> kit.ratchet.
    h.engine.setLegacySfxMapping(undefined);
    const playsBefore = h.engine.getAudioDebugState().yard.plays;
    h.engine.play('strap');
    await flush();
    expect(h.engine.getAudioDebugState().yard.plays).toBe(playsBefore + 1);
  });

  it('invokes the fallback once on a network error and remembers the failure', async () => {
    const h = createHarness({ 'machine/artic_horn.mp3': { throwFetch: true } });
    await h.start();
    let fallbackCalls = 0;
    const ok = await h.engine.playYard('machine.artic_horn', { fallback: () => { fallbackCalls += 1; } });
    expect(ok).toBe(false);
    expect(fallbackCalls).toBe(1);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.failures).toBe(1);
    expect(dbg.yard.fallbacks).toBe(1);
    expect(dbg.yard.failed).toBe(1);
    expect(dbg.yard.lastError).toContain('network down');
    // Second attempt uses the remembered failure: no new fetch, fallback still fires once.
    const fetchesBefore = h.requests.filter((url) => url.includes('artic_horn')).length;
    const again = await h.engine.playYard('machine.artic_horn', { fallback: () => { fallbackCalls += 1; } });
    expect(again).toBe(false);
    expect(fallbackCalls).toBe(2);
    expect(h.requests.filter((url) => url.includes('artic_horn')).length).toBe(fetchesBefore);
    // stopAllYard clears remembered failures so a recovered venue can retry.
    h.engine.stopAllYard();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.failed).toBe(0);
  });

  it('supports dedupeMs for duplicate physics contacts', async () => {
    const h = createHarness();
    await h.start();
    expect(await h.engine.playYard('kit.pallet_1', { dedupeMs: 5000 })).toBe(true);
    expect(await h.engine.playYard('kit.pallet_1', { dedupeMs: 5000 })).toBe(false);
    expect(h.engine.getAudioDebugState().yard.plays).toBe(1);
    expect(h.engine.getAudioDebugState().yard.activeOneShots).toBe(1);
    // A different sound is not suppressed.
    expect(await h.engine.playYard('kit.pallet_2', { dedupeMs: 5000 })).toBe(true);
    expect(h.engine.getAudioDebugState().yard.plays).toBe(2);
  });

  it('bounds the decoded yard buffer cache (LRU) and releases buffers on demand', async () => {
    const h = createHarness({}, { maxYardBuffers: 2 });
    await h.start();
    await h.engine.preloadYard(['kit.ratchet', 'kit.velcro', 'kit.tape_rip']);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.decoded).toBe(2);
    expect(dbg.yard.bufferCount).toBe(2);
    expect(h.requests.filter((url) => url.includes('/yard/kit/'))).toHaveLength(3);

    // kit.ratchet was the oldest entry and has been evicted -> playing refetches it.
    expect(await h.engine.playYard('kit.ratchet')).toBe(true);
    expect(h.requests.filter((url) => url.includes('kit/ratchet.mp3'))).toHaveLength(2);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.decoded).toBe(2);

    h.engine.releaseYardBuffer('kit.tape_rip');
    expect(h.engine.getAudioDebugState().yard.decoded).toBeLessThanOrEqual(1);

    h.engine.stopAllYard();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.decoded).toBe(0);
    expect(dbg.yard.failed).toBe(0);
    expect(dbg.yard.activeOneShots).toBe(0);
  });
});

// ===========================================================================
// 10. AudioEngine — Yard loops, ambience, stale loads, visibility, dispose
// ===========================================================================

describe('AudioEngine yard loops and ambience', () => {
  it('starts a loop, exposes setRate/setVolume/stop, ducks it and cleans up on stop', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const handle = h.engine.startYardLoop('machine.diesel_idle', { rate: 1, volume: 1 });
    expect(handle.id).toBe('machine.diesel_idle');
    expect(handle.active).toBe(true);
    expect(await handle.ready).toBe(true);

    const source = ctx.sources[ctx.sources.length - 1];
    const gain = ctx.gains[ctx.gains.length - 1];
    expect(source.loop).toBe(true);
    expect(source.playbackRate.value).toBeCloseTo(1, 6);
    expect(gain.gain.value).toBeCloseTo(0.16, 6);
    expect(gain.outputs[0]).toBe(ctx.gains[3]); // loop bus (ducked sub-bus of sfx)
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(1);
    expect(dbg.yard.loopsStarted).toBe(1);
    expect(dbg.active.yardLoops).toBe(1);

    handle.setRate(4);
    expect(source.playbackRate.value).toBeCloseTo(1.5, 6); // clamped
    handle.setVolume(0.5);
    expect(gain.gain.value).toBeCloseTo(0.08, 6);

    // Speech ducks the loop bus (not the loop's own gain node).
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const delivery = h.engine.requestVoice(['tutorial.open']);
    expect(delivery).not.toBeNull();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(1);
    expect(ctx.gains[3].gain.value).toBeCloseTo(SPEECH_LOOP_DUCK, 6);
    expect(ctx.gains[4].gain.value).toBeCloseTo(0.65 * SPEECH_LOOP_DUCK, 6);
    expect(gain.gain.value).toBeCloseTo(0.08, 6);
    h.audio?.end();
    expect(events).toHaveLength(2);
    expect(ctx.gains[3].gain.value).toBeCloseTo(1, 6);
    expect(gain.gain.value).toBeCloseTo(0.08, 6);

    handle.stop(0.02);
    expect(handle.active).toBe(false);
    expect(source.stopped).toBe(true);
    expect(source.stopAt).toBeCloseTo(0.02 + 0.02, 6);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(0);
    expect(dbg.active.yardLoops).toBe(0);
    // Idempotent stop and post-stop setters are safe no-ops.
    handle.stop();
    handle.setRate(1.1);
    handle.setVolume(1);
    expect(handle.active).toBe(false);
  });

  it('resolves handle.ready=false for unknown / failed loops and invokes the fallback once', async () => {
    const h = createHarness({ 'machine/electric_drive.wav': { failDecode: true } });
    await h.start();
    let fallbackCalls = 0;
    const unknown = h.engine.startYardLoop('machine.not_a_loop', { fallback: () => { fallbackCalls += 1; } });
    expect(await unknown.ready).toBe(false);
    expect(unknown.active).toBe(false);
    expect(fallbackCalls).toBe(1);

    const failed = h.engine.startYardLoop('machine.electric_drive', { fallback: () => { fallbackCalls += 1; } });
    expect(await failed.ready).toBe(false);
    expect(failed.active).toBe(false);
    expect(fallbackCalls).toBe(2);
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(0);
    expect(dbg.yard.failures).toBe(2);
    expect(dbg.yard.fallbacks).toBe(2);
  });

  it('starts a loop then stops before decode: stale load never starts and ready resolves false', async () => {
    const slow = makeDeferred();
    const h = createHarness({ 'kit/chain_run.wav': { deferred: slow } });
    await h.start();
    const sourcesBefore = h.ctx.sources.length;
    const handle = h.engine.startYardLoop('kit.chain_run');
    expect(handle.active).toBe(true);
    handle.stop();
    expect(handle.active).toBe(false);
    expect(h.engine.getAudioDebugState().yard.activeLoops).toBe(0);
    slow.resolve();
    expect(await handle.ready).toBe(false);
    expect(h.ctx.sources.length).toBe(sourcesBefore); // no source was created
    expect(h.engine.getAudioDebugState().yard.loopsStarted).toBe(0);
  });

  it('setAmbience fades the venue bed in over 1 s with an optional rain layer and crossfades on switch', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;

    h.engine.setAmbience('warehouse', { rain: true });
    await flush();
    expect(h.requests).toContain('https://game.test/audio/packs/yard/venue/warehouse.wav');
    expect(h.requests).toContain('https://game.test/audio/packs/yard/venue/rain_on_roof.wav');
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBe('venue.warehouse');
    expect(dbg.yard.rain).toBe(true);
    expect(dbg.yard.activeLoops).toBe(0); // ambience is tracked separately from yard loops
    expect(dbg.active.ambience).toBe(true);

    const ambienceBus = ctx.gains[4];
    const bedGain = ctx.gains.find((gain) => gain.outputs[0] === ambienceBus && Math.abs(gain.gain.value - 0.115) < 1e-6);
    const rainGain = ctx.gains.find((gain) => gain.outputs[0] === ambienceBus && Math.abs(gain.gain.value - 0.115 * 0.6) < 1e-6);
    expect(bedGain).toBeDefined();
    expect(rainGain).toBeDefined();
    // Fade in: 0 -> target at t = 1 s.
    expect(bedGain!.gain.events[0]).toMatchObject({ type: 'set', value: 0, time: 0 });
    expect(bedGain!.gain.events[1]).toMatchObject({ type: 'linear', value: 0.115, time: 1 });
    expect(bedGain!.gain.value).toBeCloseTo(0.115, 6);
    expect(rainGain!.gain.value).toBeCloseTo(0.115 * 0.6, 6);

    // Ambience is ducked ~6 dB during speech, independent of yard loops.
    h.engine.setVoiceActive(true);
    expect(ctx.gains[4].gain.value).toBeCloseTo(0.65 * SPEECH_LOOP_DUCK, 6);
    h.engine.setVoiceActive(false);
    expect(ctx.gains[4].gain.value).toBeCloseTo(0.65, 6);

    // Switch venue: outgoing bed/rain fade over 1 s, new bed fades in, rain stops unless requested.
    const ambienceSourcesBefore = ctx.sources.filter((source) => source.started && source.loop && !source.stopped).length;
    expect(ambienceSourcesBefore).toBe(3); // music + bed + rain
    h.engine.setAmbience('venue.loading_bay');
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBe('venue.loading_bay');
    expect(dbg.yard.rain).toBe(false);
    expect(h.requests).toContain('https://game.test/audio/packs/yard/venue/loading_bay_room.wav');
    // The two old ambience sources are fading out; only music + new bed remain active.
    const activeLoopsNow = ctx.sources.filter((source) => source.started && !source.stopped && source.loop);
    expect(activeLoopsNow).toHaveLength(2);
    const stoppedAmbienceSources = ctx.sources.filter((source) => source.stopped && source.started);
    expect(stoppedAmbienceSources).toHaveLength(2); // old bed + rain
    for (const source of stoppedAmbienceSources) {
      expect(source.stopAt).toBeCloseTo(1 + 0.02, 6); // 1 s fade + safety tail
    }

    // null fades both out immediately (logical state) with the 1 s fade.
    h.engine.setAmbience(null);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBeNull();
    expect(dbg.yard.rain).toBe(false);
    expect(dbg.active.ambience).toBe(false);
    expect(ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1); // only music
  });

  it('applies ambience requested before unlock and reconciles after visibility resume', async () => {
    const h = createHarness();
    h.engine.setAmbience('venue.arena');
    expect(h.requests).toHaveLength(0); // nothing can load before the shared context exists
    await h.start();
    await flush();
    expect(h.engine.getAudioDebugState().yard.ambience).toBe('venue.arena');
    expect(h.requests).toContain('https://game.test/audio/packs/yard/venue/arena.wav');

    // Hidden while an ambience switch is requested: applied on resume, not while hidden.
    await h.engine.suspendForVisibility();
    h.engine.setAmbience('venue.festival', { rain: true });
    expect(h.engine.getAudioDebugState().yard.ambience).toBe('venue.arena');
    await h.engine.resumeForVisibility();
    await flush();
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBe('venue.festival');
    expect(dbg.yard.rain).toBe(true);
  });

  it('holds the place bed while a job is paused, through a hidden tab too, and says when anyone is talking', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setAmbience('venue.arena');
    await flush();
    h.engine.holdAmbience(true);
    expect(h.engine.getAudioDebugState().yard.ambience).toBeNull();
    await h.engine.suspendForVisibility();
    await h.engine.resumeForVisibility();
    await flush();
    expect(h.engine.getAudioDebugState().yard.ambience).toBeNull();
    h.engine.holdAmbience(false);
    await flush();
    expect(h.engine.getAudioDebugState().yard.ambience).toBe('venue.arena');
    // Leaving a paused job must not leave the next job's bed held.
    h.engine.holdAmbience(true);
    h.engine.setAmbience(null);
    h.engine.setAmbience('venue.backstage');
    await flush();
    expect(h.engine.getAudioDebugState().yard.ambience).toBe('venue.backstage');
    expect(h.engine.speaking).toBe(false);
    h.engine.setVoiceActive(true);
    expect(h.engine.speaking).toBe(true);
    h.engine.setVoiceActive(false);
    expect(h.engine.speaking).toBe(false);
  });

  it('drops a stale ambience load when the venue changes before its decode finishes', async () => {
    const slow = makeDeferred();
    const h = createHarness({ 'venue/warehouse.wav': { deferred: slow } });
    await h.start();
    h.engine.setAmbience('venue.warehouse');
    await flush(8);
    h.engine.setAmbience('venue.arena');
    await flush();
    slow.resolve();
    await flush();
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBe('venue.arena');
    const activeLoops = h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop);
    expect(activeLoops).toHaveLength(2); // music + arena
  });

  it('does not start a one-shot whose decode finishes after stopAllYard (stale async guard)', async () => {
    const slow = makeDeferred();
    const h = createHarness({ 'kit/steeldeck_1.mp3': { deferred: slow } });
    await h.start();
    const sourcesBefore = h.ctx.sources.length;
    const pending = h.engine.playYard('kit.steeldeck_1');
    await flush(8);
    h.engine.stopAllYard();
    slow.resolve();
    expect(await pending).toBe(false);
    expect(h.ctx.sources.length).toBe(sourcesBefore);
    expect(h.engine.getAudioDebugState().yard.plays).toBe(0);
  });

  it('stopAllYard stops loops, ambience and one-shots and releases buffers by default', async () => {
    const h = createHarness();
    await h.start();
    const loop = h.engine.startYardLoop('kit.cable_reel');
    expect(await loop.ready).toBe(true);
    h.engine.setAmbience('venue.backstage', { rain: true });
    await flush();
    expect(await h.engine.playYard('kit.ratchet')).toBe(true);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(1);
    expect(dbg.yard.activeOneShots).toBe(1);
    expect(dbg.yard.ambience).toBe('venue.backstage');
    expect(dbg.yard.rain).toBe(true);
    expect(dbg.yard.decoded).toBeGreaterThanOrEqual(4);

    h.engine.stopAllYard();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(0);
    expect(dbg.yard.activeOneShots).toBe(0);
    expect(dbg.yard.ambience).toBeNull();
    expect(dbg.yard.rain).toBe(false);
    expect(dbg.yard.decoded).toBe(0);
    expect(loop.active).toBe(false);
    // stopAllYard only stops yard audio; the music bed keeps playing.
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1);

    // release:false keeps decoded buffers.
    h.engine.setAmbience('venue.backstage');
    await flush();
    expect(h.engine.getAudioDebugState().yard.decoded).toBe(1);
    h.engine.stopAllYard({ release: false });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBeNull();
    expect(dbg.yard.decoded).toBe(1);
  });
});

describe('AudioEngine visibility, interruption and dispose', () => {
  it('suspends all audio, interrupts voice, and resumes music/loops cleanly', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);
    h.engine.setAmbience('venue.warehouse');
    await flush();
    const delivery = h.engine.requestVoice(['tutorial.open']);
    expect(delivery).not.toBeNull();
    expect(h.audio?.paused).toBe(false);
    expect(ctx.state).toBe('running');

    await h.engine.suspendForVisibility();
    let dbg = h.engine.getAudioDebugState();
    expect(ctx.state).toBe('suspended');
    expect(ctx.suspendCalls).toBe(1);
    expect(dbg.hidden).toBe(true);
    expect(dbg.unlocked).toBe(false);
    // New HTMLAudio voice cannot be paused by ctx.suspend, so it is interrupted explicitly.
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);
    expect(h.audio?.paused).toBe(true);
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.interrupted).toBe(1);
    expect(dbg.speaking).toBe(false);
    // Music/loops remain registered; the shared context freezes them without dropping them.
    expect(dbg.music.active).toBe(true);
    expect(dbg.music.audible).toBe(false);
    expect(dbg.audible).toEqual({ music: false, voice: false, yardLoops: 0, ambience: false });
    expect(dbg.yard.activeLoops).toBe(1);
    expect(dbg.yard.ambience).toBe('venue.warehouse');
    expect(loop.active).toBe(true);

    // unlock() is a no-op while hidden: no audio resumes until resumeForVisibility().
    await h.engine.unlock();
    expect(ctx.state).toBe('suspended');
    expect(h.engine.isUnlocked).toBe(false);
    // No new voice cue may start while hidden (HTMLAudio is not governed by ctx.suspend),
    // and the refused request must not consume the director's state.
    h.setClock(500);
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    expect(h.engine.requestVoice(['shift.start'], { force: true })).toBeNull();
    expect(events).toHaveLength(2);
    expect(h.audio?.paused).toBe(true);

    await h.engine.resumeForVisibility();
    dbg = h.engine.getAudioDebugState();
    expect(ctx.state).toBe('running');
    expect(ctx.resumeCalls).toBeGreaterThanOrEqual(2);
    expect(dbg.hidden).toBe(false);
    expect(dbg.unlocked).toBe(true);
    expect(dbg.music.active).toBe(true);
    expect(dbg.music.audible).toBe(true);
    expect(dbg.audible).toEqual({ music: true, voice: false, yardLoops: 1, ambience: true });
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.yard.activeLoops).toBe(1);
    expect(dbg.yard.ambience).toBe('venue.warehouse');
    expect(loop.active).toBe(true);
    expect(events).toHaveLength(2); // no extra voice callbacks on resume
    // The cue refused while hidden can now play (same clock -> state was not consumed).
    const resumedCue = h.engine.requestVoice(['shift.start']);
    expect(resumedCue?.event).toBe('shift.start');
    h.engine.stopVoice();
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null, 'shift.start', null]);
    h.engine.stopAllYard();
  });

  it('dispose() stops everything, releases the listener and is safe to call twice', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);
    h.engine.setAmbience('venue.warehouse');
    await flush();
    expect(h.engine.requestVoice(['tutorial.open'])).not.toBeNull();
    expect(h.audio?.paused).toBe(false);

    h.engine.dispose();
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.disposed).toBe(true);
    expect(dbg.contextState).toBeNull();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.yard.activeLoops).toBe(0);
    expect(dbg.yard.ambience).toBeNull();
    expect(dbg.yard.decoded).toBe(0);
    expect(ctx.state).toBe('closed');
    expect(ctx.closeCalls).toBe(1);
    expect(loop.active).toBe(false);
    expect(h.audio?.paused).toBe(true);
    expect(h.engine.isUnlocked).toBe(false);

    // Post-dispose calls are inert and never throw.
    expect(() => h.engine.dispose()).not.toThrow();
    expect(h.engine.requestVoice(['shift.start'])).toBeNull();
    expect(await h.engine.playYard('kit.ratchet')).toBe(false);
    expect(await h.engine.preloadYard('kit.ratchet')).toBeUndefined();
    expect(() => h.engine.setMusicCue('loading')).not.toThrow();
    expect(() => h.engine.setAmbience('venue.arena')).not.toThrow();
    await h.engine.unlock();
    expect(ctx.state).toBe('closed');
  });

  it('installs window.__loadoutAudioDebug in a browser-like global and removes it on dispose', () => {
    (globalThis as unknown as Record<string, unknown>).window = {};
    const engine = new AudioEngine({
      baseUrl: 'https://game.test/',
      installDebugGlobal: true,
      debugGlobalKey: '__loadoutAudioDebug',
      clock: () => 1,
    } as AudioEngineOptions);
    const read = (globalThis as unknown as Record<string, unknown>).__loadoutAudioDebug as
      | (() => ReturnType<AudioEngine['getAudioDebugState']>)
      | undefined;
    expect(typeof read).toBe('function');
    const state = read?.();
    expect(state?.music.requestedCue).toBe('menu');
    expect(state?.voice.busy).toBe(false);
    expect(state?.yard.decoded).toBe(0);
    expect(state?.settings.masterVolume).toBe(1);
    engine.dispose();
    expect((globalThis as unknown as Record<string, unknown>).__loadoutAudioDebug).toBeUndefined();
  });
});

// ===========================================================================
// 12. v2.3 — interruption, lifecycle, music diagnostics, limiter, audition
// ===========================================================================

describe('AudioEngine v2.3 interruption and lifecycle', () => {
  it('releases voice on a context statechange interruption and recovers on gesture', async () => {
    const h = createHarness();
    await h.start();
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d).not.toBeNull();
    h.ctx.resumeBehavior = 'reject'; // e.g. OS interruption: resume needs a user gesture
    h.ctx.setState('interrupted');
    await flush();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.contextState).toBe('interrupted');
    expect(dbg.interrupted).toBe(true);
    expect(dbg.resumeBlocked).toBe(true);
    expect(dbg.unlocked).toBe(false);
    expect(dbg.interruption).toMatchObject({
      active: true,
      reason: 'context-state',
      hidden: false,
      waitingForGesture: true,
      stateChanges: 2, // 1 from the initial resume() statechange + 1 interruption
      resumeAttempts: 2, // 1 from unlock() + 1 automatic attempt after the interruption
      resumeFailures: 1,
    });
    expect(dbg.interruption.lastError).toContain('context-state');
    // Voice was interrupted so no silent HTMLAudio cue keeps the lock or duck.
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.interrupted).toBe(1);
    expect(dbg.speaking).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    expect(dbg.audible.music).toBe(false);
    // Music/loop sources stay registered for clean recovery, no duplicates.
    expect(dbg.music.active).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);

    // A user gesture (unlock) resumes and clears interrupted/resumeBlocked.
    h.ctx.resumeBehavior = 'ok';
    await h.engine.unlock();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.contextState).toBe('running');
    expect(dbg.interrupted).toBe(false);
    expect(dbg.resumeBlocked).toBe(false);
    expect(dbg.unlocked).toBe(true);
    expect(dbg.interruption.active).toBe(false);
    expect(dbg.interruption.reason).toBe('none');
    expect(dbg.interruption.stateChanges).toBe(3);
    expect(dbg.audible.music).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(2); // music + one loop
    h.engine.stopAllYard();
  });

  it('marks resumeBlocked when visibility resume is rejected, then recovers on the next gesture', async () => {
    const h = createHarness();
    await h.start();
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);
    const requestsBefore = h.requests.length;
    const sourcesBefore = h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop).length;
    h.ctx.resumeBehavior = 'reject';
    await h.engine.suspendForVisibility();
    await h.engine.resumeForVisibility();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(false);
    expect(dbg.contextState).toBe('suspended');
    expect(dbg.unlocked).toBe(false);
    expect(dbg.interrupted).toBe(true);
    expect(dbg.resumeBlocked).toBe(true);
    expect(dbg.interruption).toMatchObject({ active: true, reason: 'visibility', waitingForGesture: true, resumeAttempts: 2, resumeFailures: 1, stateChanges: 2 });
    expect(dbg.interruption.lastError).toContain('visibility');
    expect(dbg.audible.music).toBe(false);
    expect(dbg.music.active).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(sourcesBefore);
    expect(h.requests.length).toBe(requestsBefore); // no duplicate fetches while blocked

    h.ctx.resumeBehavior = 'ok';
    await h.engine.unlock();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.contextState).toBe('running');
    expect(dbg.unlocked).toBe(true);
    expect(dbg.interrupted).toBe(false);
    expect(dbg.resumeBlocked).toBe(false);
    expect(dbg.interruption.reason).toBe('none');
    expect(dbg.audible.music).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(sourcesBefore);
    expect(h.requests.length).toBe(requestsBefore);
    h.engine.stopAllYard();
  });

  it('forces the master bus to 0 while hidden even if context.suspend() is refused', async () => {
    const h = createHarness();
    await h.start();
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    expect(h.engine.requestVoice(['tutorial.open'])).not.toBeNull();
    h.ctx.suspendBehavior = 'reject';
    await h.engine.suspendForVisibility();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(true);
    expect(h.ctx.state).toBe('running'); // suspend was refused
    expect(dbg.interrupted).toBe(true);
    expect(dbg.interruption.lastError).toContain('suspend refused');
    // Master is ramped to 0 and the debug effective gains report silence => no audio leaks.
    expect(h.ctx.gains[0].gain.value).toBe(0);
    expect(dbg.gains).toEqual({ master: 0, music: 0, sfx: 0, ambience: 0, voice: 0 });
    expect(dbg.gainsBase.master).toBe(1);
    expect(dbg.audible).toEqual({ music: false, voice: false, yardLoops: 0, ambience: false });
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.speaking).toBe(false);

    await h.engine.resumeForVisibility();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(false);
    expect(h.ctx.state).toBe('running');
    expect(h.ctx.gains[0].gain.value).toBe(1);
    expect(dbg.gains.master).toBe(1);
    expect(dbg.interrupted).toBe(false);
    expect(dbg.unlocked).toBe(true);
    expect(dbg.audible.music).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);
    h.engine.stopAllYard();
  });

  it('installs its own visibilitychange / pagehide / pageshow handlers in a browser-like global', async () => {
    const doc = new EventTarget() as EventTarget & { hidden: boolean; baseURI?: string };
    doc.hidden = false;
    doc.baseURI = 'https://game.test/';
    const win = new EventTarget();
    (globalThis as unknown as Record<string, unknown>).document = doc;
    (globalThis as unknown as Record<string, unknown>).window = win;
    const h = createHarness();
    await h.start();
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    expect(h.engine.requestVoice(['tutorial.open'])).not.toBeNull();
    const loop = h.engine.startYardLoop('machine.diesel_idle');
    expect(await loop.ready).toBe(true);

    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await flush();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(true);
    expect(h.ctx.state).toBe('suspended');
    expect(dbg.interruption.reason).toBe('visibility');
    expect(dbg.interruption.suspends).toBe(1);
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['tutorial.open', null]);

    win.dispatchEvent(new Event('pagehide'));
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(true);
    expect(dbg.interruption.reason).toBe('pagehide');
    expect(dbg.interruption.suspends).toBe(2);

    doc.hidden = false;
    win.dispatchEvent(new Event('pageshow'));
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.hidden).toBe(false);
    expect(h.ctx.state).toBe('running');
    expect(dbg.unlocked).toBe(true);
    expect(dbg.interrupted).toBe(false);
    expect(dbg.interruption.reason).toBe('none');
    expect(dbg.music.active).toBe(true);
    expect(dbg.yard.activeLoops).toBe(1);
    expect(events).toHaveLength(2); // no extra voice callbacks on resume
    // Subsequent visibility cycles still leave exactly one music source + one loop.
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await flush();
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(h.ctx.state).toBe('running');
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(2);
    expect(dbg.yard.activeLoops).toBe(1);
    h.engine.stopAllYard();
  });
});

describe('AudioEngine v2.3 music diagnostics and loop seam', () => {
  it('reports positionSec and loopCount from the context clock and wraps at loopEnd', async () => {
    const h = createHarness();
    await h.start();
    let dbg = h.engine.getAudioDebugState();
    const loopEnd = dbg.music.loopEnd ?? 0;
    expect(dbg.music.positionSec).toBe(0);
    expect(dbg.music.loopCount).toBe(0);
    expect(dbg.music.seamMode).toBe('none'); // legacy test double has inconsistent metadata -> no bridge
    expect(dbg.music.loopPeriodSec).toBeCloseTo(loopEnd, 6);

    h.ctx.currentTime = 10;
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.positionSec).toBeCloseTo(10, 6);
    expect(dbg.music.loopCount).toBe(0);
    h.ctx.currentTime = loopEnd + 3.25;
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.positionSec).toBeCloseTo(3.25, 4);
    expect(dbg.music.loopCount).toBe(1);
    h.ctx.currentTime = loopEnd * 2 + 1.5;
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.positionSec).toBeCloseTo(1.5, 4);
    expect(dbg.music.loopCount).toBe(2);
  });

  it('seekMusic restarts near the boundary without refetching and resets loopCount', async () => {
    const h = createHarness();
    await h.start();
    h.ctx.currentTime = 20;
    const before = h.engine.getAudioDebugState();
    const loopEnd = before.music.loopEnd ?? 0;
    const oldSource = h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)[0];
    const requestsBefore = h.requests.length;
    expect(h.engine.seekMusic(loopEnd - 0.25)).toBe(true);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.music.seeks).toBe(1);
    expect(dbg.music.loopCount).toBe(0);
    expect(dbg.music.positionSec).toBeCloseTo(loopEnd - 0.25, 4);
    expect(h.requests.length).toBe(requestsBefore); // no refetch / re-decode
    const newSource = h.ctx.sources[h.ctx.sources.length - 1];
    expect(newSource).not.toBe(oldSource);
    expect(oldSource.stopped).toBe(true);
    expect(newSource.started).toBe(true);
    expect(newSource.startAt).toBe(20);
    expect(newSource.startOffset).toBeCloseTo(loopEnd - 0.25, 4);
    expect(newSource.loop).toBe(true);
    expect(h.ctx.sources.filter((source) => source.started && !source.stopped && source.loop)).toHaveLength(1);
    // 0.3 s after seeking from loopEnd-0.25: wrapped 0.05 s into the loop, loopCount 1.
    h.ctx.currentTime = 20.3;
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.positionSec).toBeCloseTo(0.05, 3);
    expect(dbg.music.loopCount).toBe(1);
    // Clamping: negative -> 0, huge -> loopEnd - 0.02.
    expect(h.engine.seekMusic(-50)).toBe(true);
    expect(h.engine.getAudioDebugState().music.positionSec).toBe(0);
    expect(h.engine.seekMusic(1e9)).toBe(true);
    expect(h.engine.getAudioDebugState().music.positionSec).toBeCloseTo(loopEnd - 0.02, 4);
  });

  it('stopMusic fades out, clears position state, keeps requestedCue, and setMusicCue restarts', async () => {
    const h = createHarness();
    await h.start();
    h.ctx.currentTime = 30;
    const requestsBefore = h.requests.length;
    const source = h.ctx.sources.filter((s) => s.started && !s.stopped && s.loop)[0];
    h.engine.stopMusic(0.2);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.music.active).toBe(false);
    expect(dbg.music.playingCue).toBeNull();
    expect(dbg.music.source).toBeNull();
    expect(dbg.music.positionSec).toBe(0);
    expect(dbg.music.loopCount).toBe(0);
    expect(dbg.music.stops).toBe(1);
    expect(dbg.music.requestedCue).toBe('menu'); // unchanged
    expect(dbg.audible.music).toBe(false);
    expect(source.stopped).toBe(true);
    expect(source.stopAt).toBeCloseTo(30 + 0.2 + 0.02, 5);
    expect(h.engine.seekMusic(5)).toBe(false);

    // Same-name setMusicCue restarts from the cached buffer without refetching.
    h.engine.setMusicCue('menu');
    await flush();
    dbg = h.engine.getAudioDebugState();
    expect(dbg.music.requestedCue).toBe('menu');
    expect(dbg.music.playingCue).toBe('menu');
    expect(dbg.music.source).toBe('pack');
    expect(dbg.music.active).toBe(true);
    expect(dbg.music.loopCount).toBe(0);
    expect(h.requests.length).toBe(requestsBefore);
    expect(h.engine.seekMusic(5)).toBe(true);
  });

  it('music stopped on purpose stays off when the player taps, until a job asks for music again', async () => {
    const h = createHarness();
    await h.start();
    h.engine.stopMusic(0.2);
    // Every tap wakes the sound for Safari. It must not bring the menu song back.
    await h.engine.unlock();
    await flush();
    expect(h.engine.getAudioDebugState().music.playingCue).toBeNull();
    await h.engine.unlock();
    await flush();
    expect(h.engine.getAudioDebugState().music.playingCue).toBeNull();
    h.engine.setMusicCue('menu');
    await flush();
    expect(h.engine.getAudioDebugState().music.playingCue).toBe('menu');
  });

  it('bakes an 8 ms seam bridge into consistent decoded loops without changing the loop period or head', async () => {
    const sr = 1000;
    const duration = 60;
    const loopFrames = Math.round(57.31342403628118 * sr); // 57313
    const seamRegion = 40;
    const fill = (data: Float32Array): void => {
      for (let i = 0; i < data.length; i += 1) data[i] = 0.16 * Math.sin(i * 0.031);
      for (let i = loopFrames - seamRegion; i < data.length; i += 1) data[i] += 0.09; // audible tail step at the seam
    };
    const original = new Float32Array(loopFrames);
    fill(original); // note: fill also offsets indices after loopFrames, irrelevant; reproduce region below
    const h = createHarness({ 'packs/music/menu.m4a': { duration, sampleRate: sr, fill } });
    await h.start();
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.music.source).toBe('pack');
    expect(dbg.music.seamMode).toBe('bridge');
    expect(dbg.music.seamCrossfadeMs).toBe(8);
    expect(dbg.music.loopStart).toBe(0);
    expect(dbg.music.loopEnd).toBeCloseTo(57.313, 3);
    expect(dbg.music.loopPeriodSec).toBeCloseTo(dbg.music.loopEnd ?? 0, 6);
    const source = h.ctx.sources.find((s) => s.started && !s.stopped && s.loop);
    expect(source).toBeDefined();
    const buffer = source?.buffer;
    // Keep the original allocation. The loop boundary excludes all trailing padding.
    expect(buffer?.length).toBe(duration * sr);
    expect(source?.loopEnd).toBe(loopFrames / sr);
    const untouched = new Float32Array(duration * sr);
    fill(untouched);
    expect(buffer!.getChannelData(0).subarray(loopFrames)).toEqual(untouched.subarray(loopFrames));
    const data = buffer!.getChannelData(0);
    // Before bridging the synthetic seam had a real step; after it the boundary jump is exactly 0.
    const before = measureSeam(original, loopFrames, seamBridgeFrames(sr));
    const after = measureSeam(data, loopFrames, seamBridgeFrames(sr));
    expect(before.seamJump).toBeGreaterThan(0.05);
    expect(after.seamJump).toBe(0);
    expect(after.maxAdjacentInBridge).toBeLessThan(before.seamJump);
    expect(after.maxAdjacentInBridge).toBeLessThanOrEqual(after.maxAdjacentFull);
    expect(after.tailLastSample).toBe(after.headFirstSample);
    // Head and body are byte-identical; only the last 8 ms window was morphed.
    const bridge = seamBridgeFrames(sr);
    expect(data[0]).toBe(original[0]);
    expect(data[1]).toBe(original[1]);
    expect(data[100]).toBe(original[100]);
    expect(data[loopFrames - bridge - 1]).toBe(original[loopFrames - bridge - 1]);
    expect(data[loopFrames - 2]).not.toBe(original[loopFrames - 2]);
    expect(source?.loopStart).toBe(0);
    expect(source?.loopEnd).toBeCloseTo(57.313, 3);
  });
});

describe('AudioEngine v2.3 master chain, audition and playback state', () => {
  it('routes master through a 30 Hz high-pass and a 0.95-ceiling soft limiter, even at max sliders', async () => {
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.master).toEqual({
      limiter: true,
      ceiling: 0.95,
      knee: 0.65,
      highpassHz: 30,
      curvePoints: 4097,
      routedTo: 'limiter',
    });
    const master = ctx.gains[0];
    const highpass = ctx.filters.find((filter) => filter.type === 'highpass');
    expect(highpass).toBeDefined();
    expect(highpass?.frequency.value).toBe(30);
    expect(ctx.waveShapers).toHaveLength(1);
    expect(master.outputs[0]).toBe(highpass);
    expect(highpass?.outputs[0]).toBe(ctx.waveShapers[0]);
    expect(ctx.waveShapers[0].curve?.length).toBe(4097);
    expect(ctx.waveShapers[0].oversample).toBe('2x');
    expect(ctx.waveShapers[0].curve?.[0]).toBeCloseTo(-0.95, 5);
    expect(ctx.waveShapers[0].curve?.[2048]).toBe(0);
    expect(ctx.waveShapers[0].curve?.[4096]).toBeCloseTo(0.95, 5);
    expect(ctx.waveShapers[0].outputs[0]).toBe(ctx.destination);

    // All sliders at 1.0: effective gains are all 1; the limiter still bounds a 5-bus worst-case sum to 0.95.
    h.engine.setSettings({ masterVolume: 1, musicVolume: 1, sfxVolume: 1, ambienceVolume: 1, voiceVolume: 1, muteAll: false });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.gains).toEqual({ master: 1, music: 1, sfx: 1, ambience: 1, voice: 1 });
    expect(master.gain.value).toBe(1);
    expect(h.ctx.gains[1].gain.value).toBe(1);
    expect(h.ctx.gains[2].gain.value).toBe(1);
    expect(h.ctx.gains[4].gain.value).toBe(1);
    let worstPeak = 0;
    for (let t = 0; t < 1; t += 1 / 44100) {
      const sum = 5 * Math.sin(2 * Math.PI * 440 * t); // music + sfx + loop + ambience + voice, all full scale in phase
      const shaped = softLimitSample(Math.max(-1, Math.min(1, sum)));
      worstPeak = Math.max(worstPeak, Math.abs(shaped));
    }
    expect(worstPeak).toBeLessThanOrEqual(0.95);
    expect(worstPeak).toBeCloseTo(0.95, 3);
    expect(20 * Math.log10(worstPeak)).toBeLessThanOrEqual(-0.44);
  });

  it('auditionGaffer plays a specific take even with director/banter/voice gates off and leaves the schedule untouched', async () => {
    const h = createHarness();
    await h.start();
    h.engine.setSettings({ banterFrequency: 'off', voiceEnabled: false, subtitles: false, familyFriendly: true });
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));

    const d = h.engine.auditionGaffer('secret.tea', 1);
    expect(d).toMatchObject({
      event: 'secret.tea',
      take: 1,
      file: 'B/secret.tea.mp3',
      url: 'https://game.test/audio/packs/gaffer/B/secret.tea.mp3',
      audible: true,
      audition: true,
      fallback: 'none',
    });
    expect(d?.caption).toBe(cue('secret.tea').caption);
    expect(events).toHaveLength(1);
    expect(events[0]).toBe(d);
    expect(h.audio?.src).toBe('https://game.test/audio/packs/gaffer/B/secret.tea.mp3');
    expect(h.audio?.paused).toBe(false);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.audition).toBe(true);
    expect(dbg.voice.auditions).toBe(1);
    expect(dbg.voice.deliveries).toBe(0);
    expect(dbg.voice.currentEvent).toBe('secret.tea');
    expect(dbg.voice.currentTake).toBe(1);
    expect(dbg.voice.fallbacks).toBe(0);
    expect(dbg.speaking).toBe(true);
    expect(dbg.music.ducked).toBe(true);
    // Director state is untouched by auditions.
    expect(h.engine.getBanterSchedule()).toMatchObject({ previousEvent: '', lastPlayedAt: {}, nextJokeAt: 0, busyUntil: 0 });
    // Unknown cue / invalid take -> null, no audio start.
    expect(h.engine.auditionGaffer('not.a.cue', 0)).toBeNull();
    expect(h.engine.auditionGaffer('secret.tea', 2 as never)).toBeNull();

    h.engine.stopVoice();
    expect(events.map((entry) => (entry ? entry.event : null))).toEqual(['secret.tea', null]);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.audition).toBe(false);
    expect(dbg.speaking).toBe(false);
    expect(dbg.gains.music).toBeCloseTo(0.34, 6);
    // Normal deliveries still respect mode off / voiceEnabled false.
    expect(h.engine.requestVoice(['tutorial.open'])).toBeNull();
    expect(dbg.voice.fallbacks).toBe(0);

    // Audition interrupts a normal cue first (listener gets null for it).
    h.engine.setSettings({ banterFrequency: 'normal', voiceEnabled: true, subtitles: true });
    h.setClock(200);
    const normal = h.engine.requestVoice(['tutorial.open']);
    expect(normal?.event).toBe('tutorial.open');
    const aud = h.engine.auditionGaffer('banter.radio', 0);
    expect(aud).not.toBeNull();
    expect(events.map((entry) => (entry ? `${entry.audition ? 'aud:' : ''}${entry.event}` : null))).toEqual([
      'aud:secret.tea',
      null,
      'tutorial.open',
      null,
      'aud:banter.radio',
    ]);
    expect(h.engine.getBanterSchedule().lastPlayedAt).toEqual({ 'tutorial.open': 200 });
    h.engine.stopVoice();
    expect(h.engine.getAudioDebugState().voice.auditions).toBe(2);
  });

  it('auditionYard / getYardSoundStatus cover all ids and never use default synth fallbacks', async () => {
    const h = createHarness({ 'machine/van_horn.mp3': { failFetch: true } });
    await h.start();
    expect(h.engine.getYardSoundIds()).toHaveLength(77);
    expect(h.engine.getYardSoundStatus('kit.ratchet')).toBe('idle');
    expect(h.engine.getYardSoundStatus('not.a.sound')).toBe('unknown');
    expect(await h.engine.auditionYard('kit.ratchet')).toBe(true);
    expect(h.engine.getYardSoundStatus('kit.ratchet')).toBe('cached');
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.loadedIds).toContain('kit.ratchet');
    expect(dbg.yard.plays).toBe(1);
    // Audition of a missing sample records the failure honestly and does NOT run the default synth fallback.
    expect(await h.engine.auditionYard('machine.van_horn')).toBe(false);
    expect(h.engine.getYardSoundStatus('machine.van_horn')).toBe('failed');
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.failures).toBe(1);
    expect(dbg.yard.fallbacks).toBe(0);
    expect(dbg.yard.lastFallback).toBeNull();
    expect(dbg.yard.failedIds).toContain('machine.van_horn');
    expect(dbg.counters.sfxSynth).toBe(0);

    const loop = h.engine.startYardLoop('kit.cable_reel');
    expect(await loop.ready).toBe(true);
    expect(h.engine.getAudioDebugState().yard.activeLoopIds).toEqual(['kit.cable_reel']);
    loop.stop();
    expect(h.engine.getAudioDebugState().yard.activeLoopIds).toEqual([]);
  });

  it('defaults one-shot yard fallbacks to synth sfx and loops to controllable synth loops, recorded honestly', async () => {
    const h = createHarness({ 'machine/van_horn.mp3': { failFetch: true }, 'machine/diesel_idle.wav': { failFetch: true } });
    await h.start();
    const ctx = h.ctx;
    const synthBefore = h.engine.getAudioDebugState().counters.sfxSynth;
    // No explicit fallback passed: engine default 'horn' synth runs once.
    expect(await h.engine.playYard('machine.van_horn')).toBe(false);
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.counters.sfxSynth).toBe(synthBefore + 1);
    expect(dbg.yard.failures).toBe(1);
    expect(dbg.yard.fallbacks).toBe(1);
    expect(dbg.yard.lastFallback).toEqual({ id: 'machine.van_horn', kind: 'sfx', target: 'horn' });
    expect(dbg.yard.failedIds).toContain('machine.van_horn');
    expect(h.engine.getYardSoundStatus('machine.van_horn')).toBe('failed');
    // fallback:null explicitly disables the default.
    expect(await h.engine.playYard('machine.van_horn', { fallback: null })).toBe(false);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.fallbacks).toBe(1);
    expect(dbg.yard.failures).toBe(2);

    // Failed loop with no explicit fallback -> controllable procedural synth loop on the ducked loop bus.
    const ocsBefore = ctx.oscillators.length;
    const handle = h.engine.startYardLoop('machine.diesel_idle', { volume: 0.8, rate: 1 });
    expect(handle.active).toBe(true);
    expect(await handle.ready).toBe(true);
    expect(handle.active).toBe(true);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(1);
    expect(dbg.yard.loopsStarted).toBe(1);
    expect(dbg.yard.failures).toBe(3);
    expect(dbg.yard.fallbacks).toBe(2);
    expect(dbg.yard.lastFallback).toEqual({ id: 'machine.diesel_idle', kind: 'synth-loop', target: 'engine-diesel' });
    expect(ctx.oscillators.length).toBeGreaterThan(ocsBefore);
    const loopBus = ctx.gains[3];
    const outGain = ctx.gains.find((gain) => gain.outputs.includes(loopBus));
    expect(outGain).toBeDefined();
    expect(outGain?.gain.value).toBeCloseTo(0.075 * 0.8, 5);
    // setVolume / setRate reach the synth loop; the loop bus still carries the speech duck.
    handle.setVolume(0.5);
    expect(outGain?.gain.value).toBeCloseTo(0.075 * 0.5, 5);
    handle.setRate(1.2);
    expect(ctx.oscillators.some((osc) => Math.abs(osc.frequency.value - 52 * 1.2) < 0.01)).toBe(true);
    h.engine.setVoiceActive(true);
    expect(loopBus.gain.value).toBeCloseTo(SPEECH_LOOP_DUCK, 6);
    h.engine.setVoiceActive(false);
    expect(loopBus.gain.value).toBeCloseTo(1, 6);
    handle.stop(0.05);
    expect(handle.active).toBe(false);
    dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.activeLoops).toBe(0);
    expect(ctx.oscillators.some((osc) => osc.stopped)).toBe(true);
    expect(outGain?.gain.value).toBe(0);
  });

  it('keeps ambience beds silent on failure (no synthetic bed) and records the failure', async () => {
    const h = createHarness({ 'venue/warehouse.wav': { failFetch: true } });
    await h.start();
    h.engine.setAmbience('venue.warehouse');
    await flush();
    const dbg = h.engine.getAudioDebugState();
    expect(dbg.yard.ambience).toBeNull();
    expect(dbg.yard.failures).toBe(1);
    expect(dbg.yard.fallbacks).toBe(0);
    expect(dbg.yard.lastFallback).toBeNull();
    expect(dbg.yard.lastError).toContain('venue.warehouse');
    expect(h.engine.getYardSoundStatus('venue.warehouse')).toBe('failed');
  });

  it('getVoicePlaybackState: real analyser RMS when routed, timed fallback otherwise, text-only and idle shapes', async () => {
    FakeAudioContext.mediaRouting = true;
    const h = createHarness();
    await h.start();
    const ctx = h.ctx;
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d).not.toBeNull();
    // Voice is routed through: element -> media source -> voiceGain -> analyser -> master.
    expect(ctx.mediaSources).toHaveLength(1);
    expect(ctx.mediaSources[0].element).toBe(h.audio);
    expect(ctx.analysers).toHaveLength(1);
    expect(h.audio?.volume).toBe(1);
    const voiceGain = ctx.gains.find((gain) => gain.outputs.includes(ctx.analysers[0]));
    expect(voiceGain).toBeDefined();
    expect(voiceGain?.gain.value).toBeCloseTo(0.85, 5);
    expect(ctx.analysers[0].outputs[0]).toBe(ctx.gains[0]); // analyser pass-through -> master
    expect(voiceGain?.outputs[0]).toBe(ctx.analysers[0]);

    ctx.analysers[0].rms = 0.2;
    h.audio!.currentTime = 1.25;
    h.audio!.duration = 3.5;
    const s1 = h.engine.getVoicePlaybackState();
    expect(s1).toMatchObject({
      event: 'tutorial.open',
      caption: d?.caption,
      currentTime: 1.25,
      duration: 3.5,
      playing: true,
      audible: true,
      source: 'analyser',
      audition: false,
      fallback: 'none',
    });
    expect(s1.rms).toBeCloseTo(0.2, 6);
    expect(s1.amplitude).toBeCloseTo(0.6 * 0.65, 5); // first sample: 0 -> 0.6 with fast attack 0.65
    const s2 = h.engine.getVoicePlaybackState();
    expect(s2.rms).toBeCloseTo(0.2, 6);
    expect(s2.amplitude).toBeGreaterThan(s1.amplitude);
    expect(s2.amplitude).toBeLessThanOrEqual(0.6);
    expect(s2.token).toBe(s1.token);
    expect(s2.currentTime).toBe(1.25);
    // Silence from the analyser decays the envelope.
    ctx.analysers[0].rms = 0;
    const s3 = h.engine.getVoicePlaybackState();
    expect(s3.source).toBe('analyser');
    expect(s3.rms).toBe(0);
    expect(s3.amplitude).toBeLessThan(s2.amplitude);

    // Real ended event -> idle state (same token, event null, amplitude 0).
    h.audio!.end();
    const idle = h.engine.getVoicePlaybackState();
    expect(idle).toEqual({
      event: null,
      caption: '',
      currentTime: 0,
      duration: 0,
      playing: false,
      audible: false,
      amplitude: 0,
      rms: 0,
      source: 'none',
      token: s1.token,
      audition: false,
      fallback: 'none',
    });

    // Text-only: clock-driven, no analyser, timed envelope, audible:false, new token.
    h.engine.setSettings({ voiceEnabled: false, subtitles: true });
    h.setClock(110);
    const t = h.engine.requestVoice(['tutorial.open']);
    expect(t?.audible).toBe(false);
    const start = h.engine.getVoicePlaybackState();
    expect(start).toMatchObject({ event: 'tutorial.open', playing: true, audible: false, source: 'timed', rms: 0, audition: false });
    expect(start.token).toBe(s1.token + 1);
    expect(start.currentTime).toBe(0);
    expect(start.duration).toBeCloseTo(cue('tutorial.open').takes[0].seconds, 6); // same gameplay edition after replay
    h.setClock(110.8);
    let mid = h.engine.getVoicePlaybackState();
    expect(mid.currentTime).toBeCloseTo(0.8, 6);
    for (let i = 0; i < 4; i += 1) mid = h.engine.getVoicePlaybackState();
    expect(mid.source).toBe('timed');
    expect(mid.amplitude).toBeGreaterThan(0.1);
    expect(mid.amplitude).toBeLessThanOrEqual(1);
    h.engine.stopVoice();
    expect(h.engine.getVoicePlaybackState().playing).toBe(false);

    // Direct HTMLAudio path (no MediaElementSource/analyser available): timed envelope while audible.
    FakeAudioContext.mediaRouting = false;
    const direct = createHarness();
    await direct.start();
    direct.engine.requestVoice(['tutorial.open']);
    expect(direct.ctx.mediaSources).toHaveLength(0);
    expect(direct.audio?.volume).toBeCloseTo(0.85, 5);
    direct.audio!.currentTime = 0.9;
    direct.setClock(direct.clock + 0.9);
    let state = direct.engine.getVoicePlaybackState();
    for (let i = 0; i < 3; i += 1) state = direct.engine.getVoicePlaybackState();
    expect(state).toMatchObject({ event: 'tutorial.open', playing: true, audible: true, source: 'timed', rms: 0 });
    expect(state.currentTime).toBeCloseTo(0.9, 6);
    expect(state.amplitude).toBeGreaterThan(0.05);
    direct.engine.stopVoice();
  });

  it('exposes the director schedule for wiring and keeps it accurate across deliveries and auditions', async () => {
    const h = createHarness();
    await h.start();
    let sched = h.engine.getBanterSchedule();
    expect(sched).toMatchObject({ mode: 'normal', now: 100, busyUntil: 0, nextJokeAt: 0, previousEvent: '', lastPlayedAt: {}, optionalAllowedNow: true });
    const tea = cue('banter.tea');
    const d = h.engine.requestVoice(['banter.tea'], { mode: 'chatty' });
    expect(d?.event).toBe('banter.tea');
    h.engine.stopVoice();
    const busyUntil = 100 + tea.takes[0].seconds + 0.35;
    sched = h.engine.getBanterSchedule();
    expect(sched.busyUntil).toBeCloseTo(busyUntil, 6);
    expect(sched.nextJokeAt).toBeCloseTo(busyUntil + 12, 6);
    expect(sched.previousEvent).toBe('banter.tea');
    expect(sched.lastPlayedAt).toEqual({ 'banter.tea': 100 });
    expect(sched.optionalAllowedNow).toBe(false);
    let voice = h.engine.getAudioDebugState().voice;
    expect(voice.nextJokeAt).toBeCloseTo(busyUntil + 12, 6);
    expect(voice.previousEvent).toBe('banter.tea');
    expect(voice.lastPlayedAt).toEqual({ 'banter.tea': 100 });

    h.setClock(busyUntil + 12 + 0.01);
    sched = h.engine.getBanterSchedule();
    expect(sched.optionalAllowedNow).toBe(true);
    expect(sched.now).toBeCloseTo(busyUntil + 12 + 0.01, 6);

    // Auditions never advance the schedule.
    h.engine.auditionGaffer('banter.radio', 0);
    h.engine.stopVoice();
    sched = h.engine.getBanterSchedule();
    expect(sched.lastPlayedAt).toEqual({ 'banter.tea': 100 });
    expect(sched.previousEvent).toBe('banter.tea');
    expect(sched.nextJokeAt).toBeCloseTo(busyUntil + 12, 6);
    expect(h.engine.getAudioDebugState().voice.auditions).toBe(1);
  });

  it('keeps voice fallbacks gated by voiceEnabled / banter off for normal deliveries', async () => {
    const h = createHarness({ 'packs/gaffer/**': { failFetch: true } });
    await h.start();
    h.engine.setSettings({ voiceEnabled: false, subtitles: true });
    const audioBefore = FakeAudio.instances.length;
    const events: (VoiceDelivery | null)[] = [];
    h.engine.setSpeechListener((delivery) => events.push(delivery));
    const d = h.engine.requestVoice(['tutorial.open']);
    expect(d?.audible).toBe(false);
    expect(d?.fallback).toBe('none');
    expect(FakeAudio.instances.length).toBe(audioBefore); // no audio attempt, no legacy audio fallback
    expect(h.engine.getAudioDebugState().voice.fallbacks).toBe(0);
    h.engine.stopVoice();
    h.setClock(200);
    h.engine.setSettings({ voiceEnabled: true, banterFrequency: 'off' });
    expect(h.engine.requestVoice(['tutorial.open'])).toBeNull();
    let dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.fallbacks).toBe(0);
    expect(dbg.voice.errors).toBe(0);
    // Turning voice off mid-cue interrupts instead of falling back.
    h.engine.setSettings({ banterFrequency: 'normal' });
    h.setClock(300);
    const live = h.engine.requestVoice(['tutorial.open']);
    expect(live).not.toBeNull();
    h.engine.setSettings({ voiceEnabled: false });
    dbg = h.engine.getAudioDebugState();
    expect(dbg.voice.playing).toBe(false);
    expect(dbg.voice.interrupted).toBeGreaterThanOrEqual(1);
    expect(dbg.voice.fallbacks).toBe(0);
    expect(events[events.length - 1]).toBeNull();
  });
});

// ===========================================================================
// 11. Legacy GafferVoice fallback remains exported and functional
// ===========================================================================

describe('legacy GafferVoice fallback', () => {
  it('still speaks bundled clips via the old voice pack and reports audibility', () => {
    (globalThis as unknown as Record<string, unknown>).document = { baseURI: 'https://game.test/' };
    (globalThis as unknown as Record<string, unknown>).Audio = FakeAudio;
    const audible: boolean[] = [];
    const voice = new GafferVoice((active) => audible.push(active));
    expect(voice.available).toBe(true);
    expect(voice.speak('not a real line')).toBe(false);
    expect(voice.speak('Lovely jubbly!', { force: true })).toBe(true);
    const audio = FakeAudio.instances[FakeAudio.instances.length - 1];
    expect(audio.src).toBe('https://game.test/audio/voice/aedc9205ae5f.m4a');
    expect(audio.paused).toBe(false);
    audio.dispatch('playing');
    expect(audible).toContain(true);
    voice.cancel();
    expect(audible[audible.length - 1]).toBe(false);
    expect(audio.paused).toBe(true);
    voice.configure({ voiceEnabled: false, voiceVolume: 0.5, familyFriendly: true });
    expect(voice.speak('Lovely jubbly!', { force: true })).toBe(false);
  });
});
