/**
 * Pure soak-test state machine for the LOAD OUT developer diagnostics panel.
 *
 * A soak runs one realistic heavy scenario for real wall-clock time and samples
 * frame rate, frame times, memory and renderer counters at a fixed interval.
 * This module owns plan validation, sampling cadence, visibility accounting and
 * summary maths. The panel owns the actual scenario (starting Job 001 or
 * Forklift Frenzy), the rAF probe, Wake Lock and persistence of sessions.
 *
 * Bounded by design: each run keeps at most SOAK_SAMPLE_CAPACITY samples and
 * SOAK_VISIBILITY_CAPACITY visibility events regardless of duration.
 */

export type SoakScenario = 'career-job001' | 'forklift-shift01';
export type SoakStatus = 'warmup' | 'running' | 'completed' | 'stopped' | 'failed';

export const STANDARD_SOAK_MINUTES = [10, 20, 30] as const;
export type StandardSoakMinutes = (typeof STANDARD_SOAK_MINUTES)[number];

export const DEBUG_SOAK_MIN_SECONDS = 2;
export const DEBUG_SOAK_MAX_SECONDS = 120;
export const SOAK_SAMPLE_CAPACITY = 480;
export const SOAK_SESSION_CAPACITY = 6;
export const SOAK_VISIBILITY_CAPACITY = 80;

export const SOAK_SCENARIOS: readonly { id: SoakScenario; label: string; description: string }[] = [
  {
    id: 'career-job001',
    label: 'Career Job 001 — bay idle',
    description:
      'Starts Career Job 001, waits for warm-up, then idles in the live 3D bay (truck, Gaffer, venue and ambient audio). The shift is parked and the pre-soak save/shift state is restored when the run ends.',
  },
  {
    id: 'forklift-shift01',
    label: 'Forklift Frenzy — Shift 01 idle',
    description:
      'Opens the Forklift Frenzy garage overlay, starts Shift 01 and idles in the 3D yard with its engine/ambience audio. Returns to Home when the run ends.',
  },
];

export function soakScenarioLabel(id: SoakScenario): string {
  return SOAK_SCENARIOS.find((scenario) => scenario.id === id)?.label ?? id;
}

export interface SoakPlanInput {
  /** Real-device buttons: exactly 10, 20 or 30. */
  minutes?: number;
  /** Debug-only short duration in seconds (2–120). Never used by the 10/20/30 buttons. */
  seconds?: number;
  scenario?: SoakScenario;
}

export interface ResolvedSoakPlan {
  scenario: SoakScenario;
  requestedMs: number;
  debug: boolean;
  warmupMs: number;
  sampleIntervalMs: number;
  label: string;
}

export function isStandardSoakMinutes(value: unknown): value is StandardSoakMinutes {
  return value === 10 || value === 20 || value === 30;
}

export function isSoakScenario(value: unknown): value is SoakScenario {
  return value === 'career-job001' || value === 'forklift-shift01';
}

/**
 * Parse `?soak=<seconds>` from the URL. Only integer seconds in the debug range
 * are accepted; anything else is ignored so a typo cannot launch a surprise run.
 */
export function parseSoakSecondsParam(raw: string | null | undefined): number | null {
  if (typeof raw !== 'string' || !/^\d{1,3}$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < DEBUG_SOAK_MIN_SECONDS || value > DEBUG_SOAK_MAX_SECONDS) return null;
  return value;
}

/**
 * Turn a caller request into concrete timings.
 *
 * Real runs: 10 / 20 / 30 minutes wall-clock, 3 s warm-up, one sample every 5 s.
 * Debug runs: 2–120 s wall-clock, warm-up ≈ 15% (max 900 ms), sample interval
 * between 400 ms and 1000 ms so a short run still produces several samples.
 */
export function resolveSoakPlan(input: SoakPlanInput = {}): ResolvedSoakPlan {
  const scenario: SoakScenario = input.scenario ?? 'career-job001';
  if (!isSoakScenario(scenario)) throw new Error(`Unknown soak scenario: ${String(scenario)}`);
  if (input.seconds !== undefined) {
    const seconds = input.seconds;
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || !Number.isInteger(seconds)) {
      throw new Error('Debug soak seconds must be a whole number');
    }
    if (seconds < DEBUG_SOAK_MIN_SECONDS || seconds > DEBUG_SOAK_MAX_SECONDS) {
      throw new Error(`Debug soak seconds must be between ${DEBUG_SOAK_MIN_SECONDS} and ${DEBUG_SOAK_MAX_SECONDS}`);
    }
    const requestedMs = seconds * 1000;
    return {
      scenario,
      requestedMs,
      debug: true,
      warmupMs: Math.min(900, Math.max(200, Math.round(requestedMs * 0.15))),
      sampleIntervalMs: Math.max(400, Math.min(1000, Math.round(requestedMs / 4))),
      label: `${seconds}s debug soak`,
    };
  }
  const minutes = input.minutes;
  if (!isStandardSoakMinutes(minutes)) {
    throw new Error('Soak minutes must be one of 10, 20 or 30');
  }
  return {
    scenario,
    requestedMs: minutes * 60_000,
    debug: false,
    warmupMs: 3_000,
    sampleIntervalMs: 5_000,
    label: `${minutes}-minute soak`,
  };
}

/** A single interval sample. Nullable fields are honest N/A (e.g. JS heap on Safari). */
export interface SoakSample {
  /** Epoch ms when sampled. */
  t: number;
  /** Milliseconds since the soak started (includes warm-up). */
  elapsedMs: number;
  fps: number;
  avgMs: number;
  p95Ms: number;
  p99Ms: number;
  onePercentLowFps: number;
  /** Frames slower than 50 ms in this sample's interval. */
  longFrames: number;
  heapMb: number | null;
  drawCalls: number | null;
  triangles: number | null;
  geometries: number | null;
  textures: number | null;
  renderDpr: number | null;
  quality: string | null;
  visible: boolean;
  screen: string | null;
  modalKind: string | null;
  audio: SoakAudioSample | null;
}

export interface SoakAudioSample {
  contextState: string | null;
  unlocked: boolean;
  musicPlayingCue: string | null;
  musicSource: string | null;
  musicFailures: number;
  voiceActive: boolean;
  voiceEvent: string | null;
  voiceErrors: number;
  yardLoops: number;
  yardFailures: number;
}

export interface SoakVisibilityEvent {
  at: number;
  state: 'hidden' | 'visible';
}

export interface SoakHeapSummary {
  startMb: number | null;
  endMb: number | null;
  peakMb: number | null;
  deltaMb: number | null;
  samples: number;
}

export interface SoakRangeSummary {
  avg: number | null;
  max: number | null;
  samples: number;
}

export interface SoakSummary {
  sampleCount: number;
  /** Wall-clock span covered by the samples. */
  sampleSpanMs: number;
  avgFps: number;
  minFps: number;
  maxFps: number;
  avgFrameMs: number;
  /** Worst per-sample p95/p99 frame time (max across intervals). */
  worstP95Ms: number;
  worstP99Ms: number;
  /** Mean of each interval's 1%-low FPS. Documented as a mean, not a pooled percentile. */
  onePercentLowFpsMean: number;
  longFrames: number;
  heap: SoakHeapSummary;
  drawCalls: SoakRangeSummary;
  triangles: SoakRangeSummary;
  audio: { musicFailures: number; voiceErrors: number; yardFailures: number; samples: number } | null;
}

export interface SoakWakeLockInfo {
  supported: boolean;
  status: 'unsupported' | 'not-requested' | 'requesting' | 'granted' | 'denied' | 'released';
  error?: string | null;
}

export interface SoakSession {
  id: string;
  scenario: SoakScenario;
  scenarioLabel: string;
  debug: boolean;
  status: SoakStatus;
  requestedMs: number;
  warmupMs: number;
  sampleIntervalMs: number;
  startedAt: number;
  endedAt: number | null;
  elapsedMs: number;
  hiddenMs: number;
  visibilityEvents: SoakVisibilityEvent[];
  samples: SoakSample[];
  summary: SoakSummary;
  error: string | null;
  stopReason: string | null;
  notes: string[];
  wakeLock: SoakWakeLockInfo;
  /** Null when not checked; true when the save snapshot was byte-identical at the end. */
  saveUnchanged: boolean | null;
  /** How the scenario was re-armed after a visibility pause, when that happened. */
  rearm: string | null;
}

const EMPTY_SUMMARY: SoakSummary = {
  sampleCount: 0,
  sampleSpanMs: 0,
  avgFps: 0,
  minFps: 0,
  maxFps: 0,
  avgFrameMs: 0,
  worstP95Ms: 0,
  worstP99Ms: 0,
  onePercentLowFpsMean: 0,
  longFrames: 0,
  heap: { startMb: null, endMb: null, peakMb: null, deltaMb: null, samples: 0 },
  drawCalls: { avg: null, max: null, samples: 0 },
  triangles: { avg: null, max: null, samples: 0 },
  audio: null,
};

function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function rangeSummary(values: Array<number | null>): SoakRangeSummary {
  const clean = values.map(finiteOrNull).filter((value): value is number => value !== null);
  if (clean.length === 0) return { avg: null, max: null, samples: 0 };
  let sum = 0;
  let max = -Infinity;
  for (const value of clean) {
    sum += value;
    if (value > max) max = value;
  }
  return { avg: sum / clean.length, max, samples: clean.length };
}

/** Aggregate the bounded sample list. Pure; safe on an empty list. */
export function summarizeSoakSamples(samples: readonly SoakSample[]): SoakSummary {
  const n = samples.length;
  if (n === 0) return { ...EMPTY_SUMMARY, heap: { ...EMPTY_SUMMARY.heap }, drawCalls: { ...EMPTY_SUMMARY.drawCalls }, triangles: { ...EMPTY_SUMMARY.triangles } };
  let fpsSum = 0;
  let frameMsSum = 0;
  let minFps = Infinity;
  let maxFps = -Infinity;
  let worstP95 = 0;
  let worstP99 = 0;
  let lowSum = 0;
  let longFrames = 0;
  for (const sample of samples) {
    fpsSum += sample.fps;
    frameMsSum += sample.avgMs;
    if (sample.fps < minFps) minFps = sample.fps;
    if (sample.fps > maxFps) maxFps = sample.fps;
    if (sample.p95Ms > worstP95) worstP95 = sample.p95Ms;
    if (sample.p99Ms > worstP99) worstP99 = sample.p99Ms;
    lowSum += sample.onePercentLowFps;
    longFrames += Math.max(0, sample.longFrames || 0);
  }
  const heapValues = samples.map((sample) => finiteOrNull(sample.heapMb)).filter((value): value is number => value !== null);
  let heap: SoakHeapSummary = { startMb: null, endMb: null, peakMb: null, deltaMb: null, samples: 0 };
  if (heapValues.length > 0) {
    const startMb = heapValues[0] ?? null;
    const endMb = heapValues[heapValues.length - 1] ?? null;
    const peakMb = Math.max(...heapValues);
    heap = {
      startMb,
      endMb,
      peakMb,
      deltaMb: startMb !== null && endMb !== null ? endMb - startMb : null,
      samples: heapValues.length,
    };
  }
  const audioSamples = samples.map((sample) => sample.audio).filter((audio): audio is SoakAudioSample => audio !== null);
  const audio =
    audioSamples.length > 0
      ? {
          musicFailures: audioSamples.reduce((sum, audio) => sum + (audio.musicFailures || 0), 0),
          voiceErrors: audioSamples.reduce((sum, audio) => sum + (audio.voiceErrors || 0), 0),
          yardFailures: audioSamples.reduce((sum, audio) => sum + (audio.yardFailures || 0), 0),
          samples: audioSamples.length,
        }
      : null;
  return {
    sampleCount: n,
    sampleSpanMs: Math.max(0, (samples[n - 1]?.t ?? 0) - (samples[0]?.t ?? 0)),
    avgFps: fpsSum / n,
    minFps: Number.isFinite(minFps) ? minFps : 0,
    maxFps: Number.isFinite(maxFps) ? maxFps : 0,
    avgFrameMs: frameMsSum / n,
    worstP95Ms: worstP95,
    worstP99Ms: worstP99,
    onePercentLowFpsMean: lowSum / n,
    longFrames,
    heap,
    drawCalls: rangeSummary(samples.map((sample) => sample.drawCalls)),
    triangles: rangeSummary(samples.map((sample) => sample.triangles)),
    audio,
  };
}

export interface SoakTickResult {
  sampled: boolean;
  completed: boolean;
}

const NO_TICK: SoakTickResult = Object.freeze({ sampled: false, completed: false });

/**
 * One soak run. The panel drives `tick()` from a lightweight interval and
 * supplies a fresh `SoakSample` only when the run asks for one (so idle time
 * outside sampling does not allocate).
 */
export class SoakRun {
  readonly id: string;
  readonly plan: ResolvedSoakPlan;
  readonly startedAt: number;
  status: SoakStatus = 'warmup';
  endedAt: number | null = null;
  runningSince: number | null = null;
  readonly samples: SoakSample[] = [];
  readonly visibilityEvents: SoakVisibilityEvent[] = [];
  hiddenMs = 0;
  hiddenSince: number | null = null;
  error: string | null = null;
  stopReason: string | null = null;
  readonly notes: string[] = [];
  rearm: string | null = null;
  wakeLock: SoakWakeLockInfo = { supported: false, status: 'not-requested', error: null };
  saveUnchanged: boolean | null = null;
  private nextSampleAt = 0;
  private finalSampleTaken = false;

  constructor(plan: ResolvedSoakPlan, now: number, id?: string) {
    this.plan = plan;
    this.startedAt = now;
    this.id = id ?? `soak-${Math.round(now)}`;
    this.nextSampleAt = now + plan.warmupMs;
  }

  get active(): boolean {
    return this.status === 'warmup' || this.status === 'running';
  }

  /**
   * Observed wall-clock time. For a finished run this is the time of the tick
   * that observed the deadline (which is at/after the requested deadline; the
   * difference is the final sampling/observer lag, recorded honestly).
   */
  elapsedMs(now: number): number {
    if (this.endedAt !== null) return Math.max(0, this.endedAt - this.startedAt);
    return Math.max(0, now - this.startedAt);
  }

  remainingMs(now: number): number {
    return Math.max(0, this.startedAt + this.plan.requestedMs - now);
  }

  progress(now: number): number {
    return Math.min(1, Math.max(0, this.elapsedMs(now) / this.plan.requestedMs));
  }

  /**
   * Advance the state machine. `makeSample` is invoked at most once per call and
   * only when a sample is due. Returns whether a sample was taken and whether the
   * run completed.
   */
  tick(now: number, makeSample: (now: number, elapsedMs: number) => SoakSample): SoakTickResult {
    if (!this.active) return NO_TICK;
    const endAt = this.startedAt + this.plan.requestedMs;
    if (now >= endAt) {
      let sampled = false;
      if (!this.finalSampleTaken && this.samples.length < SOAK_SAMPLE_CAPACITY) {
        const last = this.samples[this.samples.length - 1];
        if (!last || now - last.t >= 250) {
          this.samples.push(makeSample(now, now - this.startedAt));
          sampled = true;
        }
        this.finalSampleTaken = true;
      }
      if (this.status === 'warmup') this.runningSince = this.startedAt + this.plan.warmupMs;
      this.status = 'completed';
      // Observed completion time (>= scheduled deadline). Requested duration is kept
      // separately in `plan.requestedMs`; hidden time counts inside this elapsed span.
      this.endedAt = now;
      return { sampled, completed: true };
    }
    if (this.status === 'warmup') {
      if (now < this.startedAt + this.plan.warmupMs) return NO_TICK;
      this.status = 'running';
      this.runningSince = now;
      this.nextSampleAt = now;
    }
    if (now < this.nextSampleAt) return NO_TICK;
    let sampled = false;
    if (this.samples.length < SOAK_SAMPLE_CAPACITY) {
      this.samples.push(makeSample(now, now - this.startedAt));
      sampled = true;
    }
    this.nextSampleAt = now + this.plan.sampleIntervalMs;
    return { sampled, completed: false };
  }

  /** Call from the panel's `visibilitychange` handler when the page becomes hidden. */
  noteHidden(now: number): void {
    if (!this.active || this.hiddenSince !== null) return;
    this.hiddenSince = now;
    this.pushVisibility({ at: now, state: 'hidden' });
  }

  /** Call when the page becomes visible again. Arms a sample 250 ms after resume. */
  noteVisible(now: number): void {
    if (this.hiddenSince === null) return;
    this.hiddenMs += Math.max(0, now - this.hiddenSince);
    this.hiddenSince = null;
    this.pushVisibility({ at: now, state: 'visible' });
    // Give the renderer a moment to settle after a resume before sampling again.
    if (this.active) this.nextSampleAt = now + 250;
  }

  private pushVisibility(event: SoakVisibilityEvent): void {
    if (this.visibilityEvents.length >= SOAK_VISIBILITY_CAPACITY) this.visibilityEvents.shift();
    this.visibilityEvents.push(event);
  }

  /** Stop a running soak. Returns false when the run already ended. */
  stop(now: number, reason = 'user'): boolean {
    if (!this.active) return false;
    if (this.hiddenSince !== null) {
      this.hiddenMs += Math.max(0, now - this.hiddenSince);
      this.hiddenSince = null;
    }
    this.status = 'stopped';
    this.endedAt = Math.max(this.startedAt, now);
    this.stopReason = reason;
    return true;
  }

  /** Mark the run failed (scenario could not start, sampler threw, …). */
  fail(now: number, message: string): void {
    if (!this.active) return;
    if (this.hiddenSince !== null) {
      this.hiddenMs += Math.max(0, now - this.hiddenSince);
      this.hiddenSince = null;
    }
    this.status = 'failed';
    this.endedAt = Math.max(this.startedAt, now);
    this.error = message;
  }

  note(message: string): void {
    this.notes.push(message);
    while (this.notes.length > 24) this.notes.shift();
  }

  summary(): SoakSummary {
    return summarizeSoakSamples(this.samples);
  }

  toSession(extra: Partial<Pick<SoakSession, 'wakeLock' | 'saveUnchanged' | 'rearm'>> = {}, now?: number): SoakSession {
    return {
      id: this.id,
      scenario: this.plan.scenario,
      scenarioLabel: soakScenarioLabel(this.plan.scenario),
      debug: this.plan.debug,
      status: this.status,
      requestedMs: this.plan.requestedMs,
      warmupMs: this.plan.warmupMs,
      sampleIntervalMs: this.plan.sampleIntervalMs,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      elapsedMs: this.elapsedMs(now ?? this.endedAt ?? this.startedAt + this.plan.requestedMs),
      hiddenMs: this.hiddenMs,
      visibilityEvents: this.visibilityEvents.map((event) => ({ ...event })),
      samples: this.samples.map((sample) => ({ ...sample, audio: sample.audio ? { ...sample.audio } : null })),
      summary: this.summary(),
      error: this.error,
      stopReason: this.stopReason,
      notes: [...this.notes],
      wakeLock: { ...(extra.wakeLock ?? this.wakeLock) },
      saveUnchanged: extra.saveUnchanged ?? this.saveUnchanged,
      rearm: extra.rearm ?? this.rearm,
    };
  }
}
