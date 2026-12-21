/**
 * Bounded frame telemetry for the LOAD OUT developer diagnostics panel.
 *
 * Pure TypeScript (no DOM): frame times arrive from a `requestAnimationFrame`
 * probe in the panel, are stored in a fixed-capacity ring, and summarized over
 * a rolling window. Memory stays flat for the life of the session.
 */

/** Rolling stats window for the live panel and the report summary. */
export const FRAME_WINDOW_MS = 60_000;
/** 60 s at 120 fps. Any extra frames overwrite the oldest ones. */
export const FRAME_RING_CAPACITY = 7200;
/**
 * A gap larger than this is a suspended tab, screen lock or debugger pause —
 * not a rendered frame. Counting it as a 20 s frame would poison every
 * percentile, so it is tracked as a skipped gap instead.
 */
export const RESUME_GAP_MS = 5_000;

export interface FrameStats {
  /** Number of frames included in the window. */
  samples: number;
  /** Wall-clock span from the first to the last sample in the window. */
  windowMs: number;
  /** Mean frame time over the frames actually rendered (not wall-clock gaps). */
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  worstMs: number;
  /** 1000 / avgMs — the usual "average FPS" for a frame-time window. */
  avgFps: number;
  /** Average FPS of the slowest 1% of frames (higher is better; 1% low). */
  onePercentLowFps: number;
  over16_7: number;
  over33_3: number;
  over50: number;
  /** Percentage of rendered frames slower than 33.3 ms. */
  longFramePct: number;
}

export interface FramePoint {
  at: number;
  dtMs: number;
}

export interface TelemetryHistoryPoint {
  /** Epoch milliseconds when the live sample was taken. */
  at: number;
  fps: number;
  avgMs: number;
  p95Ms: number;
  p99Ms: number;
  frameCount: number;
  heapMb: number | null;
  drawCalls: number | null;
  triangles: number | null;
}

export const EMPTY_FRAME_STATS: FrameStats = Object.freeze({
  samples: 0,
  windowMs: 0,
  avgMs: 0,
  p50Ms: 0,
  p95Ms: 0,
  p99Ms: 0,
  worstMs: 0,
  avgFps: 0,
  onePercentLowFps: 0,
  over16_7: 0,
  over33_3: 0,
  over50: 0,
  longFramePct: 0,
});

/** Nearest-rank percentile over an ascending sorted array. Returns 0 for an empty array. */
export function percentileSorted(sortedAsc: readonly number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const clamped = Math.min(100, Math.max(0, p));
  const rank = Math.ceil((clamped / 100) * sortedAsc.length);
  const index = Math.min(sortedAsc.length - 1, Math.max(0, rank - 1));
  return sortedAsc[index] ?? 0;
}

/**
 * Summarize a list of frame times in milliseconds.
 *
 * - p50/p95/p99 are nearest-rank percentiles of frame time.
 * - 1% low = 1000 / mean of the slowest ceil(n * 1%) frame times.
 * - Non-finite and <= 0 samples are ignored. Samples above `maxFrameMs` are
 *   ignored as resume gaps when a limit is supplied.
 */
export function computeFrameStats(samplesMs: readonly number[], maxFrameMs = Number.POSITIVE_INFINITY): FrameStats {
  const clean: number[] = [];
  for (const dt of samplesMs) {
    if (typeof dt !== 'number' || !Number.isFinite(dt) || dt <= 0 || dt > maxFrameMs) continue;
    clean.push(dt);
  }
  const n = clean.length;
  if (n === 0) return { ...EMPTY_FRAME_STATS };
  const sorted = [...clean].sort((a, b) => a - b);
  let sum = 0;
  for (const dt of clean) sum += dt;
  const avgMs = sum / n;
  const worstCount = Math.max(1, Math.ceil(n * 0.01));
  let worstSum = 0;
  for (let i = n - worstCount; i < n; i += 1) worstSum += sorted[i] ?? 0;
  const onePercentLowFps = worstSum > 0 ? 1000 / (worstSum / worstCount) : 0;
  let over16_7 = 0;
  let over33_3 = 0;
  let over50 = 0;
  for (const dt of clean) {
    if (dt > 16.7) over16_7 += 1;
    if (dt > 33.3) over33_3 += 1;
    if (dt > 50) over50 += 1;
  }
  return {
    samples: n,
    // Wall-clock span is filled in by FrameTelemetry.stats(), which has timestamps.
    windowMs: 0,
    avgMs,
    p50Ms: percentileSorted(sorted, 50),
    p95Ms: percentileSorted(sorted, 95),
    p99Ms: percentileSorted(sorted, 99),
    worstMs: sorted[n - 1] ?? 0,
    avgFps: avgMs > 0 ? 1000 / avgMs : 0,
    onePercentLowFps,
    over16_7,
    over33_3,
    over50,
    longFramePct: (over33_3 / n) * 100,
  };
}

/**
 * Fixed-size FIFO ring for plain values. `push` overwrites the oldest entry
 * once full, so retained memory never grows with session length.
 */
export class BoundedRing<T> {
  private readonly items: (T | undefined)[];
  private head = 0;
  private count = 0;

  constructor(readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new Error('BoundedRing capacity must be a positive integer');
    this.items = new Array<T | undefined>(capacity);
  }

  push(item: T): void {
    this.items[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count += 1;
  }

  get size(): number {
    return this.count;
  }

  get last(): T | undefined {
    if (this.count === 0) return undefined;
    return this.items[(this.head - 1 + this.capacity) % this.capacity];
  }

  toArray(): T[] {
    const out: T[] = [];
    const start = (this.head - this.count + this.capacity) % this.capacity;
    for (let i = 0; i < this.count; i += 1) {
      const value = this.items[(start + i) % this.capacity];
      if (value !== undefined) out.push(value);
    }
    return out;
  }

  clear(): void {
    this.items.fill(undefined);
    this.head = 0;
    this.count = 0;
  }
}

/**
 * Fixed-capacity frame-time ring with a rolling-window summary.
 * Keeps a timestamp alongside every frame time so percentiles cover the last
 * 60 seconds of *wall clock*, regardless of frame rate.
 */
export class FrameTelemetry {
  private readonly atBuf: Float64Array;
  private readonly dtBuf: Float64Array;
  private head = 0;
  private count = 0;
  /** Total frames accepted since construction (does not wrap). */
  totalFrames = 0;
  /** Frames rejected as suspended-tab/gap samples. */
  skippedGaps = 0;
  /** Frames rejected because the value was non-finite or <= 0. */
  rejectedFrames = 0;

  constructor(readonly capacity: number = FRAME_RING_CAPACITY) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new Error('FrameTelemetry capacity must be a positive integer');
    this.atBuf = new Float64Array(capacity);
    this.dtBuf = new Float64Array(capacity);
  }

  reset(): void {
    this.atBuf.fill(0);
    this.dtBuf.fill(0);
    this.head = 0;
    this.count = 0;
    this.totalFrames = 0;
    this.skippedGaps = 0;
    this.rejectedFrames = 0;
  }

  get size(): number {
    return this.count;
  }

  /**
   * Record one rendered frame. `dtMs` is the raw rAF delta (not clamped), `now`
   * is the current rAF timestamp in milliseconds.
   */
  record(dtMs: number, now: number): boolean {
    if (!Number.isFinite(now)) return false;
    if (!Number.isFinite(dtMs) || dtMs <= 0) {
      this.rejectedFrames += 1;
      return false;
    }
    if (dtMs > RESUME_GAP_MS) {
      this.skippedGaps += 1;
      return false;
    }
    this.atBuf[this.head] = now;
    this.dtBuf[this.head] = dtMs;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count += 1;
    this.totalFrames += 1;
    return true;
  }

  /** All retained frames in chronological order. */
  private ordered(): FramePoint[] {
    const out: FramePoint[] = [];
    const start = (this.head - this.count + this.capacity) % this.capacity;
    for (let i = 0; i < this.count; i += 1) {
      const index = (start + i) % this.capacity;
      out.push({ at: this.atBuf[index] ?? 0, dtMs: this.dtBuf[index] ?? 0 });
    }
    return out;
  }

  /** Frames whose timestamp falls inside `[now - windowMs, now]`. */
  windowPoints(now: number, windowMs: number = FRAME_WINDOW_MS): FramePoint[] {
    const from = now - Math.max(0, windowMs);
    return this.ordered().filter((point) => point.at >= from && point.at <= now + 1);
  }

  stats(now: number, windowMs: number = FRAME_WINDOW_MS): FrameStats {
    const points = this.windowPoints(now, windowMs);
    if (points.length === 0) return { ...EMPTY_FRAME_STATS };
    const stats = computeFrameStats(
      points.map((point) => point.dtMs),
      RESUME_GAP_MS,
    );
    stats.windowMs = Math.max(0, (points[points.length - 1]?.at ?? now) - (points[0]?.at ?? now));
    return stats;
  }

  /**
   * Downsample the window for the canvas graph. When there are more frames than
   * `maxPoints`, each bucket keeps its worst (largest) frame time so spikes are
   * not hidden by averaging.
   */
  series(now: number, windowMs: number = FRAME_WINDOW_MS, maxPoints = 240): FramePoint[] {
    const points = this.windowPoints(now, windowMs);
    if (points.length <= maxPoints || maxPoints < 1) return points;
    const out: FramePoint[] = [];
    const bucketSize = points.length / maxPoints;
    for (let bucket = 0; bucket < maxPoints; bucket += 1) {
      const from = Math.floor(bucket * bucketSize);
      const to = Math.min(points.length, Math.max(from + 1, Math.floor((bucket + 1) * bucketSize)));
      let worst = points[from];
      for (let i = from + 1; i < to; i += 1) {
        if ((points[i]?.dtMs ?? 0) > (worst?.dtMs ?? 0)) worst = points[i];
      }
      if (worst) out.push({ at: worst.at, dtMs: worst.dtMs });
    }
    return out;
  }
}
