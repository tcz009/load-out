/**
 * Adaptive graphics quality for LOAD OUT (v2.3).
 *
 * Pure, render-agnostic state machine: it consumes raw requestAnimationFrame
 * deltas and decides when an "Auto" quality setting should step down or back up.
 * No DOM, Three.js or WebAudio access lives here, so the policy is deterministic
 * and cheap to unit-test with a synthetic clock.
 *
 * Policy summary (see ADAPTIVE_QUALITY_TUNING for the exact numbers):
 *  - Warm-up: ignore the first 2 s after a start or scene change so shader
 *    compilation and first-frame uploads are never mistaken for gameplay cost.
 *  - Interruptions: hidden tabs, paused play, debugger stalls and tab-switch
 *    gaps are excluded; sampling restarts with a fresh warm-up.
 *  - Outliers: a frame over 200 ms is an isolated stall only while it really is
 *    isolated (first of a consecutive streak, and the recent 8-frame window is
 *    below 25% long frames). It is dropped and sampling re-warms. Consecutive
 *    long frames (>= 2) or a high ratio of long frames are genuine sustained
 *    slowness and feed the normal warm-up / window / downgrade path, so a
 *    device stuck at 250-500 ms frames still steps down instead of resetting
 *    warm-up forever. Two or three long frames followed by healthy frames still
 *    cannot step quality down: the 2 s warm-up started by the first outlier has
 *    to expire and then a full 1.5 s window is judged.
 *  - Decisions use a 1.5 s frame-time window: average FPS, p95 frame time and
 *    slow-frame ratio. A downgrade needs the whole window to be slow
 *    (average below 52 FPS or p95 above 25 ms), so one isolated hitch cannot
 *    step quality down by itself.
 *  - Hysteresis: quality only recovers after 8 s of continuous good windows
 *    (average >= 58 FPS and p95 <= 20 ms), never inside the 4.5 s cooldown that
 *    follows every change. Recovery holds grow by 1.5x (capped at 24 s) when a
 *    recovered level fails again within 20 s, so the loop cannot ping-pong.
 *  - Manual high/medium/low is never touched. Switching back to Auto restarts
 *    at the automatic ceiling (high on fine pointers, medium on coarse/touch).
 *  - Scene changes reset windows, streaks and warm-up. The current automatic
 *    level is kept across the boundary to avoid a quality switch at load time,
 *    and is re-promoted only after the same sustained-good window as any other
 *    recovery.
 *
 * "Stable 60" here means a 60 Hz requestAnimationFrame budget: 16.67 ms per
 * frame. On 120 Hz displays the same thresholds are trivially satisfied and the
 * monitor stays at its ceiling. This is an in-page policy, not a claim that any
 * particular device sustains 60 FPS.
 */

export const ADAPTIVE_QUALITY_LEVELS = ['low', 'medium', 'high'] as const;
export type AdaptiveQualityLevel = (typeof ADAPTIVE_QUALITY_LEVELS)[number];
export type AdaptiveQualitySetting = AdaptiveQualityLevel | 'auto';

export interface AdaptiveQualityTuning {
  /** Length of one frame-time evaluation window. */
  windowMs: number;
  /** Samples ignored after a start, scene change or interruption. */
  warmupMs: number;
  /** No quality change is allowed this long after the previous one. */
  cooldownMs: number;
  /** A window with average FPS below this is a downgrade candidate. */
  downgradeFps: number;
  /** A window with p95 frame time above this (ms) is a downgrade candidate. */
  downgradeP95Ms: number;
  /** Recovery requires the window average to be at least this FPS. */
  recoverFps: number;
  /** Recovery requires the window p95 frame time to be at most this (ms). */
  recoverP95Ms: number;
  /** Continuous good windows needed before stepping quality back up. */
  recoverHoldMs: number;
  /** Upper bound for the recovery hold after repeated failed probes. */
  maxRecoverHoldMs: number;
  /** Multiplier applied to the recovery hold after a failed probe. */
  recoverBackoff: number;
  /** A downgrade within this long of an upgrade counts as a failed probe. */
  probeWindowMs: number;
  /** A frame longer than this (ms) is a long frame; isolated ones are outliers. */
  longFrameMs: number;
  /** This many consecutive long frames are treated as sustained slowness. */
  longFrameStreak: number;
  /** Long-frame share of the recent history that means sustained slowness. */
  longFrameRatio: number;
  /** How many recent frames are remembered for the long-frame ratio. */
  longFrameHistory: number;
  /** Minimum history before the ratio rule may classify a long frame. */
  longFrameMinHistory: number;
  /** A gap between samples longer than this (ms) is an interruption. */
  stallGapMs: number;
  /** Exponential frame-time average weight (diagnostics only). */
  ewmaAlpha: number;
  /** A frame over this (ms) is counted in slowFrameRatio (diagnostics). */
  slowFrameMs: number;
  /** Maximum retained adjustment history entries. */
  historyLimit: number;
}

export const ADAPTIVE_QUALITY_TUNING: Readonly<AdaptiveQualityTuning> = Object.freeze({
  windowMs: 1500,
  warmupMs: 2000,
  cooldownMs: 4500,
  downgradeFps: 52,
  downgradeP95Ms: 25,
  recoverFps: 58,
  recoverP95Ms: 20,
  recoverHoldMs: 8000,
  maxRecoverHoldMs: 24000,
  recoverBackoff: 1.5,
  probeWindowMs: 20000,
  longFrameMs: 200,
  longFrameStreak: 2,
  longFrameRatio: 0.25,
  longFrameHistory: 8,
  longFrameMinHistory: 4,
  stallGapMs: 500,
  ewmaAlpha: 0.1,
  slowFrameMs: 25,
  historyLimit: 24,
});

export type AdaptiveQualityDirection = 'downgrade' | 'upgrade';
export type AdaptiveQualityReason = 'sustained-low-fps' | 'sustained-long-frames' | 'sustained-high-fps';

export interface AdaptiveQualityAdjustment {
  /** performance.now() timestamp of the decision. */
  atMs: number;
  sceneKey: string;
  from: AdaptiveQualityLevel;
  to: AdaptiveQualityLevel;
  direction: AdaptiveQualityDirection;
  reason: AdaptiveQualityReason;
  windowAvgFps: number;
  windowP95Ms: number;
  windowFrames: number;
  recoveryHoldMs: number;
}

export interface AdaptiveWindowStats {
  frames: number;
  elapsedMs: number;
  avgFps: number | null;
  p95Ms: number | null;
  slowFrameRatio: number | null;
  ewmaFps: number | null;
}

export type AdaptiveEvaluationVerdict = 'downgrade' | 'upgrade' | 'hold' | 'recovering' | 'at-limit';

export interface AdaptiveEvaluation {
  atMs: number;
  verdict: AdaptiveEvaluationVerdict;
  avgFps: number;
  p95Ms: number;
  slowFrameRatio: number;
  frames: number;
}

export interface AdaptiveQualitySnapshot {
  setting: AdaptiveQualitySetting;
  /** Quality actually in effect right now (manual setting, or automatic level). */
  active: AdaptiveQualityLevel;
  autoLevel: AdaptiveQualityLevel;
  ceiling: AdaptiveQualityLevel;
  phase: 'manual' | 'warming' | 'steady' | 'cooldown';
  sceneKey: string;
  tuning: AdaptiveQualityTuning;
  /** Monitor clock in ms (performance.now() time base). */
  clock: { nowMs: number; warmupUntilMs: number; cooldownUntilMs: number; lastSampleAtMs: number | null };
  window: AdaptiveWindowStats;
  recovery: { accumulatedMs: number; holdMs: number; lastUpgradeAtMs: number | null };
  cooldownRemainingMs: number;
  lastChange: AdaptiveQualityAdjustment | null;
  lastEvaluation: AdaptiveEvaluation | null;
  history: AdaptiveQualityAdjustment[];
  ignored: { hidden: number; paused: number; warmup: number; cooldown: number; outliers: number; longFrames: number; invalid: number };
  adjustments: number;
  sceneResets: number;
}

export interface AdaptiveQualitySampleInput {
  nowMs: number;
  /** Raw (unclamped) frame delta in milliseconds. */
  dtMs: number;
  hidden?: boolean;
  paused?: boolean;
  /** When provided, keeps the monitor's manual/auto mode in sync with settings. */
  setting?: AdaptiveQualitySetting;
  /** When it differs from the current key the monitor starts a fresh warm-up. */
  sceneKey?: string;
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Nearest-rank percentile on an unsorted list (matches the benchmark's p99 helper). */
export function percentile(values: readonly number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * fraction)));
  return sorted[index];
}

function levelIndex(level: AdaptiveQualityLevel): number {
  return ADAPTIVE_QUALITY_LEVELS.indexOf(level);
}

function emptyIgnored(): AdaptiveQualitySnapshot['ignored'] {
  return { hidden: 0, paused: 0, warmup: 0, cooldown: 0, outliers: 0, longFrames: 0, invalid: 0 };
}

export class AdaptiveQualityMonitor {
  private readonly tuning: AdaptiveQualityTuning;

  private settingValue: AdaptiveQualitySetting = 'auto';
  private ceilingIndex: number = ADAPTIVE_QUALITY_LEVELS.length - 1;
  private levelIndexValue: number = ADAPTIVE_QUALITY_LEVELS.length - 1;
  private sceneKey = '';

  private warmupUntilMs = 0;
  private cooldownUntilMs = 0;
  private lastNowMs: number | null = null;
  private interrupted = false;

  private windowStartMs = 0;
  private windowFrames: number[] = [];
  private ewmaMs: number | null = null;
  private longStreak = 0;
  private recentLongFlags: boolean[] = [];

  private recoveryAccumMs = 0;
  private recoveryHoldMs: number;
  private lastUpgradeAtMs: number | null = null;
  private lastChange: AdaptiveQualityAdjustment | null = null;
  private lastEvaluation: AdaptiveEvaluation | null = null;
  private history: AdaptiveQualityAdjustment[] = [];
  private ignored = emptyIgnored();
  private adjustmentCount = 0;
  private sceneResetCount = 0;

  constructor(tuning: Partial<AdaptiveQualityTuning> = {}) {
    this.tuning = { ...ADAPTIVE_QUALITY_TUNING, ...tuning };
    this.recoveryHoldMs = this.tuning.recoverHoldMs;
  }

  get tuningValues(): AdaptiveQualityTuning {
    return { ...this.tuning };
  }

  get setting(): AdaptiveQualitySetting {
    return this.settingValue;
  }

  /** The automatic level (ignores a manual setting). */
  get level(): AdaptiveQualityLevel {
    return ADAPTIVE_QUALITY_LEVELS[this.levelIndexValue];
  }

  get ceiling(): AdaptiveQualityLevel {
    return ADAPTIVE_QUALITY_LEVELS[this.ceilingIndex];
  }

  /** The quality currently in effect: manual setting when set, else the automatic level. */
  get active(): AdaptiveQualityLevel {
    return this.settingValue === 'auto' ? this.level : this.settingValue;
  }

  get historyEntries(): AdaptiveQualityAdjustment[] {
    return [...this.history];
  }

  /**
   * Start (or restart) Auto mode at the supplied ceiling. Used at app boot,
   * save reset, and when the player explicitly picks Auto again.
   */
  configureAuto(ceiling: AdaptiveQualityLevel, nowMs: number): void {
    this.settingValue = 'auto';
    this.ceilingIndex = levelIndex(ceiling);
    this.levelIndexValue = this.ceilingIndex;
    this.sceneKey = '';
    this.sceneResetCount = 0;
    this.history = [];
    this.lastChange = null;
    this.lastEvaluation = null;
    this.ignored = emptyIgnored();
    this.adjustmentCount = 0;
    this.resetSampling(nowMs);
  }

  /**
   * Sync the monitor with the saved quality setting. Manual levels suspend all
   * automatic adjustments; returning to Auto restarts at the automatic ceiling.
   */
  setSetting(setting: AdaptiveQualitySetting, nowMs: number, autoCeiling?: AdaptiveQualityLevel): void {
    if (setting === this.settingValue) {
      // Routine syncs (applyQualityFromSettings) must never rewrite the ceiling:
      // after Auto has stepped down, `autoQuality` is the current level, not a new
      // ceiling. Only configureAuto() / an explicit Auto pick sets the ceiling.
      return;
    }
    this.settingValue = setting;
    if (setting === 'auto') {
      // Explicit return to Auto: restart at the existing ceiling unless the caller
      // supplied the device-appropriate ceiling (set-quality / tests do).
      if (autoCeiling) this.ceilingIndex = levelIndex(autoCeiling);
      this.levelIndexValue = this.ceilingIndex;
      this.history = [];
      this.lastChange = null;
      this.lastEvaluation = null;
      this.adjustmentCount = 0;
      this.ignored = emptyIgnored();
      this.resetSampling(nowMs);
      return;
    }
    // Manual: stop collecting; the automatic level is left alone so it can be
    // inspected in diagnostics, but it is never applied while manual is active.
    this.windowFrames = [];
    this.ewmaMs = null;
    this.lastNowMs = nowMs;
    this.interrupted = false;
    this.lastEvaluation = null;
    this.recoveryAccumMs = 0;
    this.cooldownUntilMs = 0;
    this.longStreak = 0;
    this.recentLongFlags = [];
  }

  /** Begin a fresh sampling epoch for a scene (e.g. next career level). */
  resetScene(sceneKey: string, nowMs: number): void {
    this.sceneKey = sceneKey;
    this.sceneResetCount += 1;
    this.lastEvaluation = null;
    this.resetSampling(nowMs);
  }

  /** Stop monitoring (menus, overlays) without counting ignored samples. */
  suspend(nowMs: number): void {
    this.windowFrames = [];
    this.ewmaMs = null;
    this.recoveryAccumMs = 0;
    this.lastNowMs = nowMs;
    this.interrupted = true;
    this.longStreak = 0;
    this.recentLongFlags = [];
  }

  /**
   * Feed one rAF frame. Returns the adjustment when the quality level changed on
   * this sample, otherwise null. The new level is always readable via `level`.
   */
  sample(input: AdaptiveQualitySampleInput): AdaptiveQualityAdjustment | null {
    const { nowMs } = input;
    const dtMs = input.dtMs;

    if (input.setting !== undefined && input.setting !== this.settingValue) {
      this.setSetting(input.setting, nowMs);
    }
    if (input.sceneKey !== undefined && input.sceneKey !== this.sceneKey) {
      this.resetScene(input.sceneKey, nowMs);
    }
    if (this.settingValue !== 'auto') {
      this.lastNowMs = nowMs;
      return null;
    }
    if (input.hidden || input.paused) {
      if (input.hidden) this.ignored.hidden += 1;
      else this.ignored.paused += 1;
      this.windowFrames = [];
      this.ewmaMs = null;
      this.recoveryAccumMs = 0;
      this.lastNowMs = nowMs;
      this.interrupted = true;
      this.longStreak = 0;
      this.recentLongFlags = [];
      return null;
    }

    if (this.interrupted) {
      this.interrupted = false;
      this.beginWarmup(nowMs);
    }
    if (this.lastNowMs !== null && nowMs - this.lastNowMs > this.tuning.stallGapMs) {
      // The loop was not sampling (tab switch, debugger, long task). Start over
      // rather than charge the gap to the current quality level.
      this.longStreak = 0;
      this.recentLongFlags = [];
      this.beginWarmup(nowMs);
    }
    this.lastNowMs = nowMs;

    if (!Number.isFinite(dtMs) || dtMs <= 0) {
      this.ignored.invalid += 1;
      return null;
    }
    const isLongFrame = dtMs > this.tuning.longFrameMs;
    this.recentLongFlags.push(isLongFrame);
    if (this.recentLongFlags.length > this.tuning.longFrameHistory) {
      this.recentLongFlags.splice(0, this.recentLongFlags.length - this.tuning.longFrameHistory);
    }
    if (isLongFrame) {
      this.longStreak += 1;
      const historyEnough = this.recentLongFlags.length >= this.tuning.longFrameMinHistory;
      const longCount = this.recentLongFlags.reduce((total, flag) => total + (flag ? 1 : 0), 0);
      const sustained = this.longStreak >= this.tuning.longFrameStreak || (historyEnough && longCount / this.recentLongFlags.length >= this.tuning.longFrameRatio);
      if (!sustained) {
        // An isolated huge frame is a stall, not a sustained frame budget. Drop
        // the partial window and re-warm so the stall cannot itself trigger a step.
        this.ignored.outliers += 1;
        this.beginWarmup(nowMs);
        return null;
      }
      // Consecutive / frequent long frames are real sustained slowness: fall
      // through to the normal warm-up, cooldown and window judgement below.
      this.ignored.longFrames += 1;
    } else {
      this.longStreak = 0;
    }
    if (nowMs < this.warmupUntilMs) {
      this.ignored.warmup += 1;
      return null;
    }
    if (nowMs < this.cooldownUntilMs) {
      this.ignored.cooldown += 1;
      return null;
    }

    if (this.windowFrames.length === 0) this.windowStartMs = nowMs;
    this.windowFrames.push(dtMs);
    if (this.ewmaMs === null) this.ewmaMs = dtMs;
    else this.ewmaMs += this.tuning.ewmaAlpha * (dtMs - this.ewmaMs);

    const elapsedMs = nowMs - this.windowStartMs;
    if (elapsedMs < this.tuning.windowMs) return null;
    return this.evaluate(nowMs, elapsedMs);
  }

  snapshot(nowMs?: number): AdaptiveQualitySnapshot {
    const now = nowMs ?? this.lastNowMs ?? 0;
    const window = this.windowStats(now);
    let phase: AdaptiveQualitySnapshot['phase'];
    if (this.settingValue !== 'auto') phase = 'manual';
    else if (now < this.warmupUntilMs) phase = 'warming';
    else if (now < this.cooldownUntilMs) phase = 'cooldown';
    else phase = 'steady';
    return {
      setting: this.settingValue,
      active: this.active,
      autoLevel: this.level,
      ceiling: this.ceiling,
      phase,
      sceneKey: this.sceneKey,
      tuning: { ...this.tuning },
      clock: {
        nowMs: round(now, 1),
        warmupUntilMs: round(this.warmupUntilMs, 1),
        cooldownUntilMs: round(this.cooldownUntilMs, 1),
        lastSampleAtMs: this.lastNowMs === null ? null : round(this.lastNowMs, 1),
      },
      window,
      recovery: {
        accumulatedMs: round(this.recoveryAccumMs, 1),
        holdMs: this.recoveryHoldMs,
        lastUpgradeAtMs: this.lastUpgradeAtMs,
      },
      cooldownRemainingMs: Math.max(0, round(this.cooldownUntilMs - now, 1)),
      lastChange: this.lastChange ? { ...this.lastChange } : null,
      lastEvaluation: this.lastEvaluation ? { ...this.lastEvaluation } : null,
      history: this.history.map((entry) => ({ ...entry })),
      ignored: { ...this.ignored },
      adjustments: this.adjustmentCount,
      sceneResets: this.sceneResetCount,
    };
  }

  // ----- internals ------------------------------------------------------------

  private resetSampling(nowMs: number): void {
    this.windowFrames = [];
    this.ewmaMs = null;
    this.longStreak = 0;
    this.recentLongFlags = [];
    this.recoveryAccumMs = 0;
    this.recoveryHoldMs = this.tuning.recoverHoldMs;
    this.lastUpgradeAtMs = null;
    this.cooldownUntilMs = 0;
    this.lastNowMs = nowMs;
    this.interrupted = false;
    this.warmupUntilMs = nowMs + this.tuning.warmupMs;
  }

  private beginWarmup(nowMs: number): void {
    this.windowFrames = [];
    this.ewmaMs = null;
    this.recoveryAccumMs = 0;
    this.warmupUntilMs = nowMs + this.tuning.warmupMs;
  }

  private windowStats(now: number): AdaptiveWindowStats {
    const frames = this.windowFrames;
    if (frames.length === 0) {
      return { frames: 0, elapsedMs: 0, avgFps: null, p95Ms: null, slowFrameRatio: null, ewmaFps: this.ewmaMs ? round(1000 / this.ewmaMs, 1) : null };
    }
    const sum = frames.reduce((total, dt) => total + dt, 0);
    const p95 = percentile(frames, 0.95);
    const slow = frames.filter((dt) => dt > this.tuning.slowFrameMs).length;
    return {
      frames: frames.length,
      elapsedMs: round(Math.max(0, now - this.windowStartMs), 1),
      avgFps: round(1000 / (sum / frames.length), 1),
      p95Ms: round(p95, 1),
      slowFrameRatio: round(slow / frames.length, 3),
      ewmaFps: this.ewmaMs ? round(1000 / this.ewmaMs, 1) : null,
    };
  }

  private evaluate(nowMs: number, elapsedMs: number): AdaptiveQualityAdjustment | null {
    const frames = this.windowFrames;
    const n = frames.length;
    const sum = frames.reduce((total, dt) => total + dt, 0);
    const avgFps = 1000 / (sum / n);
    const p95Ms = percentile(frames, 0.95);
    const slowFrameRatio = frames.filter((dt) => dt > this.tuning.slowFrameMs).length / n;

    const slow = avgFps < this.tuning.downgradeFps || p95Ms > this.tuning.downgradeP95Ms;
    const good = avgFps >= this.tuning.recoverFps && p95Ms <= this.tuning.recoverP95Ms;
    const atFloor = this.levelIndexValue <= 0;
    const atCeiling = this.levelIndexValue >= this.ceilingIndex;

    this.lastEvaluation = {
      atMs: round(nowMs, 1),
      verdict: 'hold',
      avgFps: round(avgFps, 1),
      p95Ms: round(p95Ms, 1),
      slowFrameRatio: round(slowFrameRatio, 3),
      frames: n,
    };

    if (slow && !atFloor) {
      const reason: AdaptiveQualityReason = avgFps < this.tuning.downgradeFps ? 'sustained-low-fps' : 'sustained-long-frames';
      this.lastEvaluation.verdict = 'downgrade';
      return this.adjust(-1, nowMs, avgFps, p95Ms, n, reason);
    }
    if (slow) {
      this.recoveryAccumMs = 0;
      this.lastEvaluation.verdict = 'at-limit';
      this.resetWindow(nowMs);
      return null;
    }
    if (good && !atCeiling) {
      this.recoveryAccumMs += elapsedMs;
      if (this.recoveryAccumMs >= this.recoveryHoldMs) {
        this.lastEvaluation.verdict = 'upgrade';
        return this.adjust(1, nowMs, avgFps, p95Ms, n, 'sustained-high-fps');
      }
      this.lastEvaluation.verdict = 'recovering';
    } else if (good) {
      this.lastEvaluation.verdict = 'at-limit';
      this.recoveryAccumMs = 0;
    } else {
      // In the hysteresis band (>= 52 but < 58 FPS, or acceptable average with a
      // noisier p95): hold the current level and reset any recovery progress.
      this.recoveryAccumMs = 0;
      this.lastEvaluation.verdict = 'hold';
    }
    this.resetWindow(nowMs);
    return null;
  }

  private adjust(
    direction: 1 | -1,
    nowMs: number,
    avgFps: number,
    p95Ms: number,
    frames: number,
    reason: AdaptiveQualityReason,
  ): AdaptiveQualityAdjustment {
    const from = ADAPTIVE_QUALITY_LEVELS[this.levelIndexValue];
    this.levelIndexValue = Math.max(0, Math.min(this.ceilingIndex, this.levelIndexValue + direction));
    const to = ADAPTIVE_QUALITY_LEVELS[this.levelIndexValue];

    if (direction < 0) {
      // A downgrade close after an upgrade means the recovered level was too
      // optimistic: wait longer before probing it again.
      if (this.lastUpgradeAtMs !== null && nowMs - this.lastUpgradeAtMs <= this.tuning.probeWindowMs) {
        this.recoveryHoldMs = Math.min(
          this.tuning.maxRecoverHoldMs,
          Math.round(this.recoveryHoldMs * this.tuning.recoverBackoff),
        );
      }
      this.lastUpgradeAtMs = null;
    } else {
      this.lastUpgradeAtMs = nowMs;
    }

    const adjustment: AdaptiveQualityAdjustment = {
      atMs: round(nowMs, 1),
      sceneKey: this.sceneKey,
      from,
      to,
      direction: direction < 0 ? 'downgrade' : 'upgrade',
      reason,
      windowAvgFps: round(avgFps, 1),
      windowP95Ms: round(p95Ms, 1),
      windowFrames: frames,
      recoveryHoldMs: this.recoveryHoldMs,
    };
    this.adjustmentCount += 1;
    this.lastChange = adjustment;
    this.history.push(adjustment);
    if (this.history.length > this.tuning.historyLimit) this.history.splice(0, this.history.length - this.tuning.historyLimit);

    this.recoveryAccumMs = 0;
    this.cooldownUntilMs = nowMs + this.tuning.cooldownMs;
    this.resetWindow(nowMs);
    return { ...adjustment };
  }

  private resetWindow(nowMs: number): void {
    this.windowFrames = [];
    this.ewmaMs = null;
    this.windowStartMs = nowMs;
  }
}

export { levelIndex as adaptiveQualityLevelIndex };
