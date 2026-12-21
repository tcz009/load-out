import { describe, expect, it } from 'vitest';
import {
  ADAPTIVE_QUALITY_LEVELS,
  ADAPTIVE_QUALITY_TUNING,
  AdaptiveQualityMonitor,
  percentile,
  type AdaptiveQualityAdjustment,
  type AdaptiveQualitySampleInput,
} from '../src/game/adaptive-quality';

const F60 = 1000 / 60;
const F55 = 1000 / 55;
const F45 = 1000 / 45;
const SCENE = 'game:career:L001';

interface FeedOptions {
  from: number;
  durationMs: number;
  frameMs: number | ((index: number) => number);
  extra?: Partial<AdaptiveQualitySampleInput>;
}

interface FeedResult {
  end: number;
  adjustments: AdaptiveQualityAdjustment[];
  samples: number;
}

/** Feed a synthetic rAF stream where `nowMs` advances by exactly `dtMs` per frame. */
function feed(monitor: AdaptiveQualityMonitor, options: FeedOptions): FeedResult {
  let now = options.from;
  const end = options.from + options.durationMs;
  const adjustments: AdaptiveQualityAdjustment[] = [];
  let samples = 0;
  let index = 0;
  while (now < end) {
    const dt = typeof options.frameMs === 'function' ? options.frameMs(index) : options.frameMs;
    now += dt;
    const adjustment = monitor.sample({ nowMs: now, dtMs: dt, ...options.extra });
    if (adjustment) adjustments.push(adjustment);
    samples += 1;
    index += 1;
  }
  return { end: now, adjustments, samples };
}

/** Feed frames until the first adjustment (or `maxMs`), returning where it happened. */
function untilAdjustment(
  monitor: AdaptiveQualityMonitor,
  from: number,
  frameMs: number | ((index: number) => number),
  extra?: Partial<AdaptiveQualitySampleInput>,
  maxMs = 60_000,
): { end: number; adjustment: AdaptiveQualityAdjustment | null; adjustments: AdaptiveQualityAdjustment[]; elapsedMs: number } {
  let now = from;
  const limit = from + maxMs;
  const adjustments: AdaptiveQualityAdjustment[] = [];
  let index = 0;
  while (now < limit) {
    const dt = typeof frameMs === 'function' ? frameMs(index) : frameMs;
    now += dt;
    const adjustment = monitor.sample({ nowMs: now, dtMs: dt, ...extra });
    if (adjustment) adjustments.push(adjustment);
    if (adjustment) return { end: now, adjustment, adjustments, elapsedMs: now - from };
    index += 1;
  }
  return { end: now, adjustment: null, adjustments, elapsedMs: now - from };
}

function freshAuto(ceiling: 'high' | 'medium' | 'low' = 'high'): AdaptiveQualityMonitor {
  const monitor = new AdaptiveQualityMonitor();
  monitor.configureAuto(ceiling, 0);
  return monitor;
}

describe('adaptive quality — pure state machine', () => {
  it('exposes a frozen, documented default tuning table', () => {
    expect(Object.isFrozen(ADAPTIVE_QUALITY_TUNING)).toBe(true);
    expect(ADAPTIVE_QUALITY_TUNING.warmupMs).toBeGreaterThanOrEqual(1500);
    expect(ADAPTIVE_QUALITY_TUNING.recoverHoldMs).toBeGreaterThan(ADAPTIVE_QUALITY_TUNING.downgradeFps > 0 ? ADAPTIVE_QUALITY_TUNING.windowMs : 0);
    expect(ADAPTIVE_QUALITY_TUNING.recoverHoldMs).toBeGreaterThan(ADAPTIVE_QUALITY_TUNING.windowMs * 3);
    expect(ADAPTIVE_QUALITY_TUNING.longFrameMs).toBe(200);
    expect(ADAPTIVE_QUALITY_TUNING.longFrameStreak).toBe(2);
    expect(ADAPTIVE_QUALITY_TUNING.longFrameRatio).toBeGreaterThan(0);
    expect(ADAPTIVE_QUALITY_TUNING.longFrameRatio).toBeLessThan(0.5);
    expect(ADAPTIVE_QUALITY_TUNING.longFrameMinHistory).toBeLessThanOrEqual(ADAPTIVE_QUALITY_TUNING.longFrameHistory);
    expect(ADAPTIVE_QUALITY_TUNING.downgradeFps).toBeLessThan(ADAPTIVE_QUALITY_TUNING.recoverFps);
    expect(ADAPTIVE_QUALITY_TUNING.downgradeFps).toBeGreaterThanOrEqual(50);
    expect(ADAPTIVE_QUALITY_TUNING.downgradeFps).toBeLessThanOrEqual(55);
    expect(ADAPTIVE_QUALITY_TUNING.recoverFps).toBeGreaterThanOrEqual(58);
    expect(ADAPTIVE_QUALITY_LEVELS).toEqual(['low', 'medium', 'high']);
    expect(percentile([10, 20, 30, 40], 0.95)).toBe(40);
    expect(percentile([], 0.95)).toBe(0);
  });

  it('stays at high on a healthy 60 FPS stream and never oscillates', () => {
    const monitor = freshAuto('high');
    const run = feed(monitor, { from: 0, durationMs: 30_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toEqual([]);
    expect(monitor.level).toBe('high');
    expect(monitor.active).toBe('high');
    const snap = monitor.snapshot(run.end);
    expect(snap.phase).toBe('steady');
    expect(snap.adjustments).toBe(0);
    expect(snap.ignored.warmup).toBeGreaterThan(0);
    expect(snap.lastEvaluation?.verdict).toBe('at-limit');
    expect(snap.lastEvaluation?.avgFps).toBeGreaterThanOrEqual(59);
  });

  it('also stays put on a 120 Hz stream (60 Hz budget is trivially met)', () => {
    const monitor = freshAuto('high');
    const run = feed(monitor, { from: 0, durationMs: 12_000, frameMs: 1000 / 120, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toEqual([]);
    expect(monitor.level).toBe('high');
  });

  it('steps high → medium → low on sustained slow frames, with cooldown between steps and never below low', () => {
    const monitor = freshAuto('high');
    const slow = feed(monitor, { from: 0, durationMs: 16_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(slow.adjustments.map((entry) => `${entry.from}>${entry.to}:${entry.reason}`)).toEqual([
      'high>medium:sustained-low-fps',
      'medium>low:sustained-low-fps',
    ]);
    expect(monitor.level).toBe('low');
    expect(monitor.active).toBe('low');

    const [first, second] = slow.adjustments;
    // Warm-up (2 s) + at most one full window (1.5 s) before the first step.
    expect(first.atMs).toBeGreaterThanOrEqual(3400);
    expect(first.atMs).toBeLessThan(6000);
    // The second step cannot happen before the 4.5 s cooldown and a new window.
    expect(second.atMs - first.atMs).toBeGreaterThanOrEqual(4400);
    expect(second.atMs - first.atMs).toBeLessThanOrEqual(7000);
    expect(second.recoveryHoldMs).toBe(ADAPTIVE_QUALITY_TUNING.recoverHoldMs);
    expect(second.windowAvgFps).toBeLessThan(ADAPTIVE_QUALITY_TUNING.downgradeFps);

    // Still slow at the floor: no further adjustments, verdict is at-limit.
    const more = feed(monitor, { from: slow.end, durationMs: 12_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(more.adjustments).toEqual([]);
    expect(monitor.snapshot(more.end).lastEvaluation?.verdict).toBe('at-limit');
    expect(monitor.historyEntries).toHaveLength(2);
    expect(monitor.snapshot(more.end).ignored.cooldown).toBeGreaterThan(0);
  });

  it('detects sustained long frames from p95 even when average FPS stays above 52', () => {
    const monitor = freshAuto('high');
    // 8 fast frames at 15 ms then one 35 ms frame: average ≈ 58 FPS, p95 = 35 ms.
    const jitter = (index: number): number => (index % 9 === 8 ? 35 : 15);
    const run = feed(monitor, { from: 0, durationMs: 7_000, frameMs: jitter, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toHaveLength(1);
    const [adjustment] = run.adjustments;
    expect(adjustment.from).toBe('high');
    expect(adjustment.to).toBe('medium');
    expect(adjustment.reason).toBe('sustained-long-frames');
    expect(adjustment.windowAvgFps).toBeGreaterThan(55);
    expect(adjustment.windowP95Ms).toBeGreaterThan(ADAPTIVE_QUALITY_TUNING.downgradeP95Ms);
  });

  it('tolerates a brief shiver or an isolated long frame without stepping down', () => {
    const monitor = freshAuto('high');
    // Healthy stream with a few 40 ms frames inside one window still averages ~57 FPS
    // with a clean p95, so it belongs to the hold band, not the downgrade band.
    const shiver = (index: number): number => (index % 30 === 29 ? 40 : F60);
    const run = feed(monitor, { from: 0, durationMs: 9_000, frameMs: shiver, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toEqual([]);
    expect(monitor.level).toBe('high');

    // One 350 ms stall is treated as an outlier: the partial window is dropped and
    // sampling re-warms instead of charging the stall to the current level.
    const beforeStall = run.end;
    const stallAt = beforeStall + 350;
    expect(monitor.sample({ nowMs: stallAt, dtMs: 350, sceneKey: SCENE })).toBeNull();
    expect(monitor.snapshot(stallAt).ignored.outliers).toBe(1);
    expect(monitor.level).toBe('high');
    const afterStall = feed(monitor, { from: stallAt, durationMs: 3_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(afterStall.adjustments).toEqual([]);
    expect(monitor.level).toBe('high');
    const tail = feed(monitor, { from: afterStall.end, durationMs: 2_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(tail.adjustments).toHaveLength(1);
    expect(tail.adjustments[0].direction).toBe('downgrade');
    expect(tail.adjustments[0].atMs - stallAt).toBeGreaterThanOrEqual(3500);
  });

  it.each([250, 300, 400, 500])('treats sustained %i ms frames as real slowness instead of outliers (still downgrades)', (frameMs) => {
    const monitor = freshAuto('high');
    const run = feed(monitor, { from: 0, durationMs: 13_000, frameMs, extra: { sceneKey: SCENE } });
    // At 250-500 ms per frame every frame is over the 200 ms outlier threshold. Only
    // the first isolated one is dropped; the run must still step down to the floor.
    expect(run.adjustments.length).toBeGreaterThanOrEqual(1);
    expect(run.adjustments[0]).toMatchObject({ from: 'high', to: 'medium', direction: 'downgrade', reason: 'sustained-low-fps' });
    expect(run.adjustments[0].windowAvgFps).toBeLessThan(10);
    expect(run.adjustments[0].windowP95Ms).toBeGreaterThanOrEqual(frameMs - 0.6);
    expect(monitor.level).toBe('low');
    const snap = monitor.snapshot(run.end);
    expect(snap.ignored.outliers).toBe(1);
    expect(snap.ignored.longFrames).toBeGreaterThan(5);
    // The first downgrade needs 2 s warm-up + a 1.5 s window, not the old endless reset.
    expect(run.adjustments[0].atMs).toBeLessThan(frameMs * 20);
  });

  it('also downgrades when long frames alternate with normal ones (high ratio, no consecutive streak)', () => {
    const monitor = freshAuto('high');
    // 300 ms, 16.7 ms, 300 ms, 16.7 ms ... ≈ 6.3 FPS average: no two long frames are
    // consecutive, so only the recent-history ratio can detect it as sustained.
    const alternating = (index: number): number => (index % 2 === 0 ? 300 : F60);
    const run = feed(monitor, { from: 0, durationMs: 12_000, frameMs: alternating, extra: { sceneKey: SCENE } });
    expect(run.adjustments.length).toBeGreaterThanOrEqual(1);
    expect(run.adjustments[0]).toMatchObject({ from: 'high', to: 'medium', direction: 'downgrade', reason: 'sustained-low-fps' });
    expect(run.adjustments[0].windowAvgFps).toBeLessThan(12);
    expect(monitor.level).toBe('low');
    const snap = monitor.snapshot(run.end);
    expect(snap.ignored.outliers).toBeLessThanOrEqual(2);
    expect(snap.ignored.longFrames).toBeGreaterThan(5);
  });

  it('still tolerates a short burst of 2-3 long frames (e.g. a compile/GC hiccup) followed by healthy frames', () => {
    for (const burst of [2, 3]) {
      const monitor = freshAuto('high');
      const warm = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
      let now = warm.end;
      for (let i = 0; i < burst; i += 1) {
        now += 300;
        expect(monitor.sample({ nowMs: now, dtMs: 300, sceneKey: SCENE })).toBeNull();
      }
      const after = feed(monitor, { from: now, durationMs: 6_000, frameMs: F60, extra: { sceneKey: SCENE } });
      expect(after.adjustments).toEqual([]);
      expect(monitor.level).toBe('high');
      const snap = monitor.snapshot(after.end);
      // Only the first frame of the burst was an isolated outlier; the rest were
      // sustained long frames, but the 2 s warm-up expired before a slow window formed.
      expect(snap.ignored.outliers).toBe(1);
      expect(snap.ignored.longFrames).toBe(burst - 1);
      expect(snap.lastEvaluation?.verdict).toBe('at-limit');
    }
  });

  it('routine setSetting("auto") syncs never lower the ceiling, so a downgraded Auto can recover fully', () => {
    const monitor = freshAuto('high');
    // high → medium, then app-style sync with no ceiling argument.
    let step = untilAdjustment(monitor, 0, F45, { sceneKey: SCENE });
    expect(step.adjustment).toMatchObject({ from: 'high', to: 'medium', direction: 'downgrade' });
    monitor.setSetting('auto', step.end);
    expect(monitor.snapshot(step.end).ceiling).toBe('high');

    // medium → low, sync again (autoQuality is now "low"; this must not become the ceiling).
    step = untilAdjustment(monitor, step.end, F45, { sceneKey: SCENE });
    expect(step.adjustment).toMatchObject({ from: 'medium', to: 'low', direction: 'downgrade' });
    monitor.setSetting('auto', step.end);
    expect(monitor.snapshot(step.end).ceiling).toBe('high');
    expect(monitor.level).toBe('low');

    // Sustained good frames: low → medium, sync, then medium → high.
    let recovered = untilAdjustment(monitor, step.end, F60, { sceneKey: SCENE }, 60_000);
    expect(recovered.adjustment).toMatchObject({ from: 'low', to: 'medium', direction: 'upgrade', reason: 'sustained-high-fps' });
    monitor.setSetting('auto', recovered.end);
    expect(monitor.snapshot(recovered.end).ceiling).toBe('high');

    recovered = untilAdjustment(monitor, recovered.end, F60, { sceneKey: SCENE }, 60_000);
    expect(recovered.adjustment).toMatchObject({ from: 'medium', to: 'high', direction: 'upgrade', reason: 'sustained-high-fps' });
    expect(monitor.level).toBe('high');
    expect(monitor.snapshot(recovered.end).ceiling).toBe('high');
    expect(monitor.historyEntries.map((entry) => entry.to)).toEqual(['medium', 'low', 'medium', 'high']);
  });

  it('returning to Auto from manual keeps the existing automatic ceiling when no new ceiling is supplied', () => {
    const monitor = freshAuto('medium');
    monitor.setSetting('low', 1000);
    expect(monitor.active).toBe('low');
    monitor.setSetting('auto', 2000); // no ceiling argument: keep medium, restart there
    expect(monitor.ceiling).toBe('medium');
    expect(monitor.level).toBe('medium');
    expect(monitor.active).toBe('medium');
  });

  it('holds inside the hysteresis band and recovers only after 8 s of sustained >=58 FPS', () => {
    const monitor = freshAuto('high');
    // Stop at the first slow window: high → medium (a second slow window would reach low).
    const firstStep = untilAdjustment(monitor, 0, F45, { sceneKey: SCENE });
    expect(firstStep.adjustment?.from).toBe('high');
    expect(monitor.level).toBe('medium');

    // 55 FPS sits between the downgrade (52) and recovery (58) thresholds: hold.
    const second = monitor;
    const band = feed(second, { from: firstStep.end, durationMs: 30_000, frameMs: F55, extra: { sceneKey: SCENE } });
    expect(band.adjustments).toEqual([]);
    expect(second.level).toBe('medium');

    // 60 FPS recovers, but only once the 4.5 s cooldown and 8 s recovery hold are met.
    const goodStart = band.end;
    const recovery = feed(second, { from: goodStart, durationMs: 20_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(recovery.adjustments).toHaveLength(1);
    const [upgrade] = recovery.adjustments;
    expect(upgrade.from).toBe('medium');
    expect(upgrade.to).toBe('high');
    expect(upgrade.reason).toBe('sustained-high-fps');
    // 8 s of good windows (6 × ~1.5 s, with the first frame of each window
    // excluded from its elapsed time) lands just under 10 s here.
    expect(upgrade.atMs - goodStart).toBeGreaterThanOrEqual(9_000);
    expect(upgrade.atMs - goodStart).toBeLessThanOrEqual(11_500);
    expect(second.level).toBe('high');

    // At the ceiling with good frames: nothing more to do, ever.
    const settle = feed(second, { from: recovery.end, durationMs: 20_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(settle.adjustments).toEqual([]);
    expect(second.snapshot(settle.end).lastEvaluation?.verdict).toBe('at-limit');
  });

  it('never upgrades above a coarse-pointer (medium) automatic ceiling', () => {
    const monitor = freshAuto('medium');
    const slow = feed(monitor, { from: 0, durationMs: 15_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(slow.adjustments.map((entry) => `${entry.from}>${entry.to}`)).toEqual(['medium>low']);
    expect(monitor.level).toBe('low');
    expect(monitor.ceiling).toBe('medium');

    const good = feed(monitor, { from: slow.end, durationMs: 20_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(good.adjustments.map((entry) => `${entry.from}>${entry.to}`)).toEqual(['low>medium']);
    expect(monitor.level).toBe('medium');

    const extra = feed(monitor, { from: good.end, durationMs: 20_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(extra.adjustments).toEqual([]);
    expect(monitor.level).toBe('medium');
  });

  it('never fights a manual high/medium/low setting and restarts Auto at its ceiling', () => {
    const monitor = freshAuto('high');
    const warm = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    expect(monitor.level).toBe('high');

    // Manual LOW stays low while the scene is at 45 FPS; the automatic level is untouched in diagnostics.
    monitor.setSetting('low', warm.end);
    let run = feed(monitor, { from: warm.end, durationMs: 15_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toEqual([]);
    expect(monitor.active).toBe('low');
    expect(monitor.level).toBe('high');
    expect(monitor.snapshot(run.end).phase).toBe('manual');
    expect(monitor.snapshot(run.end).setting).toBe('low');

    // Manual HIGH is not downgraded even under sustained slowness.
    monitor.setSetting('high', run.end);
    run = feed(monitor, { from: run.end, durationMs: 15_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(run.adjustments).toEqual([]);
    expect(monitor.active).toBe('high');
    expect(monitor.active).toBe(monitor.level);
    expect(monitor.snapshot(run.end).phase).toBe('manual');

    // Back to Auto: restart at the ceiling, re-warm, then behave normally.
    monitor.setSetting('auto', run.end, 'high');
    expect(monitor.active).toBe('high');
    expect(monitor.snapshot(run.end).phase).toBe('warming');
    const slowResume = feed(monitor, { from: run.end, durationMs: 3_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(slowResume.adjustments).toEqual([]);
    const later = feed(monitor, { from: slowResume.end, durationMs: 4_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(later.adjustments.map((entry) => entry.from)).toEqual(['high']);

    // `sample({ setting })` keeps the monitor in sync just like setSetting.
    const sync = freshAuto('high');
    feed(sync, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    const manual = feed(sync, { from: 4000, durationMs: 8_000, frameMs: F45, extra: { sceneKey: SCENE, setting: 'medium' } });
    expect(manual.adjustments).toEqual([]);
    expect(sync.active).toBe('medium');
    expect(sync.setting).toBe('medium');
  });

  it('ignores hidden tabs, pause and initial warm-up before judging slow frames', () => {
    const monitor = freshAuto('high');
    const warm = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    let now = warm.end;

    // Hidden tab: rAF throttles or stops; these samples must not count.
    for (let i = 0; i < 12; i += 1) {
      now += 100;
      expect(monitor.sample({ nowMs: now, dtMs: 100, hidden: true, sceneKey: SCENE })).toBeNull();
    }
    // Paused play: same treatment.
    for (let i = 0; i < 12; i += 1) {
      now += 100;
      expect(monitor.sample({ nowMs: now, dtMs: 100, paused: true, sceneKey: SCENE })).toBeNull();
    }
    const afterPause = monitor.snapshot(now);
    expect(afterPause.ignored.hidden).toBe(12);
    expect(afterPause.ignored.paused).toBe(12);
    expect(monitor.level).toBe('high');
    expect(afterPause.adjustments).toBe(0);

    // The first 2 s after resuming are warm-up, even at 45 FPS: no downgrade yet.
    const resumed = feed(monitor, { from: now, durationMs: 3_100, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(resumed.adjustments).toEqual([]);
    expect(monitor.level).toBe('high');
    expect(monitor.snapshot(resumed.end).ignored.warmup).toBeGreaterThan(0);

    const judged = feed(monitor, { from: resumed.end, durationMs: 2_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(judged.adjustments).toHaveLength(1);
    expect(judged.adjustments[0].direction).toBe('downgrade');
  });

  it('restarts warm-up after a long sampling gap instead of blaming the gap', () => {
    const monitor = freshAuto('high');
    const warm = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    const gapAt = warm.end + 3_000;
    // One frame after a 3 s stall: the gap exceeds stallGapMs, so sampling re-warms.
    expect(monitor.sample({ nowMs: gapAt, dtMs: F60, sceneKey: SCENE })).toBeNull();
    expect(monitor.level).toBe('high');
    const early = feed(monitor, { from: gapAt, durationMs: 3_200, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(early.adjustments).toEqual([]);
    const later = feed(monitor, { from: early.end, durationMs: 2_000, frameMs: F45, extra: { sceneKey: SCENE } });
    expect(later.adjustments).toHaveLength(1);
    expect(later.adjustments[0].atMs - gapAt).toBeGreaterThanOrEqual(3500);
  });

  it('ignores zero, negative and NaN deltas', () => {
    const monitor = freshAuto('high');
    const good = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    let now = good.end;
    for (const dt of [0, -16, Number.NaN, Number.POSITIVE_INFINITY]) {
      now += 100;
      expect(monitor.sample({ nowMs: now, dtMs: dt, sceneKey: SCENE })).toBeNull();
    }
    const snap = monitor.snapshot(now);
    expect(snap.ignored.invalid).toBe(4);
    expect(snap.adjustments).toBe(0);
    expect(monitor.level).toBe('high');
  });

  it('resets windows, streaks and backoff on a scene change while keeping the current level', () => {
    const monitor = freshAuto('high');
    const firstStep = untilAdjustment(monitor, 0, F45, { sceneKey: 'game:career:L001' });
    expect(firstStep.adjustment?.from).toBe('high');
    expect(firstStep.adjustment?.sceneKey).toBe('game:career:L001');
    expect(monitor.level).toBe('medium');

    // Scene change: partial window is dropped, warm-up restarts, level is retained.
    const resetAt = firstStep.end;
    monitor.resetScene('game:career:L002', resetAt);
    const snap = monitor.snapshot(resetAt);
    expect(snap.sceneResets).toBeGreaterThanOrEqual(1);
    expect(snap.sceneKey).toBe('game:career:L002');
    expect(snap.phase).toBe('warming');
    expect(snap.autoLevel).toBe('medium');

    // Slow frames during warm-up after the reset cannot step quality down.
    const justAfter = feed(monitor, { from: resetAt, durationMs: 3_100, frameMs: F45, extra: { sceneKey: 'game:career:L002' } });
    expect(justAfter.adjustments).toEqual([]);
    expect(monitor.level).toBe('medium');

    // Once judged it downgrades normally, and the history records the new scene.
    const judged = feed(monitor, { from: justAfter.end, durationMs: 2_000, frameMs: F45, extra: { sceneKey: 'game:career:L002' } });
    expect(judged.adjustments).toHaveLength(1);
    expect(judged.adjustments[0].from).toBe('medium');
    expect(judged.adjustments[0].to).toBe('low');
    expect(judged.adjustments[0].sceneKey).toBe('game:career:L002');

    // Good frames on the new scene re-promote only after the normal recovery hold.
    const goodStart = judged.end;
    const recovery = untilAdjustment(monitor, goodStart, F60, { sceneKey: 'game:career:L002' }, 40_000);
    expect(recovery.adjustment?.from).toBe('low');
    expect(recovery.adjustment?.to).toBe('medium');
    expect(recovery.elapsedMs).toBeGreaterThanOrEqual(10_000);
  });

  it('resets the scene key automatically when sample() sees a new sceneKey', () => {
    const monitor = freshAuto('high');
    const a = feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: 'A' } });
    expect(monitor.snapshot(a.end).sceneKey).toBe('A');
    const b = feed(monitor, { from: a.end, durationMs: 1_000, frameMs: F60, extra: { sceneKey: 'B' } });
    expect(monitor.snapshot(b.end).sceneKey).toBe('B');
    expect(monitor.snapshot(b.end).sceneResets).toBeGreaterThanOrEqual(2);
    expect(monitor.snapshot(b.end).ignored.warmup).toBeGreaterThan(0);
  });

  it('backs off recovery after a failed probe: holds grow 8s → 12s → 18s → 24s (cap)', () => {
    const monitor = freshAuto('high');
    let now = 0;
    const holds: number[] = [];
    const holdsAtDowngrade: number[] = [];

    // First slow window: high → medium; the base hold is 8 s.
    let step = untilAdjustment(monitor, now, F45, { sceneKey: SCENE });
    expect(step.adjustment?.from).toBe('high');
    holds.push(monitor.snapshot(step.end).recovery.holdMs);
    now = step.end;

    for (let probe = 0; probe < 5; probe += 1) {
      // Sustained good frames bring the level back up (taking the enlarged hold).
      const recovered = untilAdjustment(monitor, now, F60, { sceneKey: SCENE }, 60_000);
      expect(recovered.adjustment?.direction).toBe('upgrade');
      const waited = recovered.elapsedMs;
      expect(waited).toBeGreaterThanOrEqual(ADAPTIVE_QUALITY_TUNING.cooldownMs + holds[holds.length - 1] - 500);
      now = recovered.end;

      // Slow frames immediately after the upgrade: failed probe, downgrade again.
      const failed = untilAdjustment(monitor, now, F45, { sceneKey: SCENE });
      expect(failed.adjustment?.direction).toBe('downgrade');
      expect(failed.adjustment?.from).toBe('high');
      expect(failed.adjustment?.to).toBe('medium');
      holdsAtDowngrade.push(failed.adjustment!.recoveryHoldMs);
      now = failed.end;
      holds.push(monitor.snapshot(now).recovery.holdMs);
    }

    expect(holds).toEqual([8000, 12000, 18000, 24000, 24000, 24000]);
    expect(holdsAtDowngrade).toEqual([12000, 18000, 24000, 24000, 24000]);
    expect(monitor.snapshot(now).recovery.holdMs).toBe(ADAPTIVE_QUALITY_TUNING.maxRecoverHoldMs);
  });

  it('scene reset also resets a backed-off recovery hold', () => {
    const monitor = freshAuto('high');
    const first = untilAdjustment(monitor, 0, F45, { sceneKey: 'L001' });
    const recovered = untilAdjustment(monitor, first.end, F60, { sceneKey: 'L001' }, 40_000);
    expect(recovered.adjustment?.direction).toBe('upgrade');
    const failed = untilAdjustment(monitor, recovered.end, F45, { sceneKey: 'L001' });
    expect(failed.adjustment?.recoveryHoldMs).toBe(12000);
    expect(monitor.snapshot(failed.end).recovery.holdMs).toBe(12000);
    monitor.resetScene('L002', failed.end);
    expect(monitor.snapshot(failed.end).recovery.holdMs).toBe(8000);
  });

  it('exposes serialisable diagnostics for the app debug surface', () => {
    const monitor = freshAuto('high');
    const run = feed(monitor, { from: 0, durationMs: 16_000, frameMs: F45, extra: { sceneKey: SCENE } });
    const snap = monitor.snapshot(run.end);
    expect(snap.setting).toBe('auto');
    expect(snap.active).toBe('low');
    expect(snap.autoLevel).toBe('low');
    expect(snap.ceiling).toBe('high');
    expect(snap.history).toHaveLength(2);
    expect(snap.history[0]).toMatchObject({ from: 'high', to: 'medium', direction: 'downgrade', reason: 'sustained-low-fps' });
    expect(snap.history[1]).toMatchObject({ from: 'medium', to: 'low', direction: 'downgrade' });
    expect(snap.lastChange).toEqual(snap.history[1]);
    expect(snap.lastEvaluation?.verdict).toBe('at-limit');
    expect(snap.window.avgFps).toBeGreaterThan(0);
    expect(snap.tuning).toEqual(ADAPTIVE_QUALITY_TUNING);
    expect(snap.ignored.warmup).toBeGreaterThan(0);
    expect(snap.adjustments).toBe(2);
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
  });

  it('manual snapshot exposes the manual level while autoLevel stays independent', () => {
    const monitor = freshAuto('high');
    feed(monitor, { from: 0, durationMs: 4_000, frameMs: F60, extra: { sceneKey: SCENE } });
    monitor.setSetting('medium', 4000);
    const snap = monitor.snapshot(5000);
    expect(snap).toMatchObject({ setting: 'medium', active: 'medium', autoLevel: 'high', ceiling: 'high', phase: 'manual' });
  });
});
