import { describe, expect, it } from 'vitest';
import {
  BoundedRing,
  EMPTY_FRAME_STATS,
  FrameTelemetry,
  computeFrameStats,
  percentileSorted,
  type TelemetryHistoryPoint,
} from '../src/dev/telemetry';
import {
  DEBUG_SOAK_MAX_SECONDS,
  DEBUG_SOAK_MIN_SECONDS,
  SOAK_SAMPLE_CAPACITY,
  SOAK_SCENARIOS,
  STANDARD_SOAK_MINUTES,
  SoakRun,
  parseSoakSecondsParam,
  resolveSoakPlan,
  soakScenarioLabel,
  summarizeSoakSamples,
  type ResolvedSoakPlan,
  type SoakSample,
} from '../src/dev/soak';
import {
  REPORT_SCHEMA,
  buildDiagnosticsReport,
  reportFileStem,
  reportToJson,
  reportToMarkdown,
  reportToText,
  toJsonSafe,
  type ReportSections,
} from '../src/dev/report';
import {
  CATALOG_COUNTS,
  GAFFER_CUES,
  MUSIC_TRACKS,
  SHOWROOM_GROUPS,
  YARD_GROUPS_FOR_UI,
  YARD_SOUNDS,
  buildVehicleRows,
  careerShowroomVehicleId,
  gafferCategories,
  yardGroupOf,
  yardSoundsByGroup,
} from '../src/dev/catalog';
import { escapeHtml, fmtBytes, fmtClock, fmtDuration, fmtMs, fmtNumber, shorten } from '../src/dev/format';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function sample(overrides: Partial<SoakSample> = {}): SoakSample {
  return {
    t: 1_000,
    elapsedMs: 1_000,
    fps: 60,
    avgMs: 16.67,
    p95Ms: 18,
    p99Ms: 24,
    onePercentLowFps: 52,
    longFrames: 0,
    heapMb: 42.5,
    drawCalls: 180,
    triangles: 120_000,
    geometries: 60,
    textures: 20,
    renderDpr: 1,
    quality: 'high',
    visible: true,
    screen: 'game',
    modalKind: null,
    audio: {
      contextState: 'running',
      unlocked: true,
      musicPlayingCue: 'loading',
      musicSource: 'pack',
      musicFailures: 0,
      voiceActive: false,
      voiceEvent: null,
      voiceErrors: 0,
      yardLoops: 2,
      yardFailures: 0,
    },
    ...overrides,
  };
}

function makeSample(now: number, elapsed = 0): SoakSample {
  return sample({ t: now, elapsedMs: elapsed });
}

function debugPlan(overrides: Partial<ResolvedSoakPlan> = {}): ResolvedSoakPlan {
  return {
    scenario: 'career-job001',
    requestedMs: 10_000,
    debug: true,
    warmupMs: 1_000,
    sampleIntervalMs: 1_000,
    label: 'test soak',
    ...overrides,
  };
}

function fixtureReportSections(): ReportSections {
  const history: TelemetryHistoryPoint[] = [
    { at: 1_700_000_000_000, fps: 59.5, avgMs: 16.8, p95Ms: 19.2, p99Ms: 25.1, frameCount: 59, heapMb: 41.2, drawCalls: 178, triangles: 118_000 },
    { at: 1_700_000_001_000, fps: 58.2, avgMs: 17.2, p95Ms: 20.1, p99Ms: 31.4, frameCount: 58, heapMb: 41.6, drawCalls: 181, triangles: 119_100 },
  ];
  const stats = computeFrameStats([16.7, 16.8, 17.1, 19.4, 33.5, 22.2, 16.6, 18.1, 16.9, 17.0]);
  return {
    generatedAt: '2026-12-21T07:00:00.000Z',
    app: { name: 'LOAD OUT – Event Crew Simulator', version: '2.3.0', screen: 'home', mode: null },
    environment: {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      language: 'en-GB',
      timezone: 'Europe/London',
      viewport: { width: 390, height: 844 },
      screen: { width: 390, height: 844 },
      dpr: 3,
      standalone: true,
      online: true,
      hardwareConcurrency: 6,
      deviceMemoryGb: null,
      touchPoints: 5,
      visibility: 'visible',
      hasFocus: true,
      orientation: 'portrait-primary',
      connection: null,
      uaBrands: [],
      isIos: true,
      isSafari: true,
    },
    gpu: { available: true, vendor: 'Apple', renderer: 'Apple GPU', unmasked: true, version: 'WebGL 2.0', source: 'WEBGL_debug_renderer_info' },
    settings: { game: { quality: 'auto', subtitles: true }, audio: { muteAll: false } },
    telemetry: {
      summary: stats,
      frameCount: 720,
      skippedGaps: 1,
      rejectedFrames: 0,
      renderer: { calls: 180, triangles: 120_000, points: 0, lines: 0, geometries: 60, textures: 20, programs: 4 },
      heap: { supported: false, usedBytes: null, totalBytes: null, limitBytes: null, note: 'not exposed' },
      quality: { setting: 'auto', effective: 'high', dpr: 3, renderDpr: 1.5, canvas: { width: 390, height: 500 } },
      history,
    },
    audio: {
      available: true,
      state: { contextState: 'running', unlocked: true, music: { playingCue: 'menu' } },
      playback: null,
      visibility: { hidden: false, state: 'visible', hasFocus: true, events: [{ at: 1_700_000_000_000, kind: 'panel opened' }] },
      summary: { contextState: 'running', unlocked: true, musicPlayingCue: 'menu', yardFailures: 0 },
      note: 'test note',
    },
    audition: {
      voice: { attempts: 2, ok: 2, failed: 0, last: { at: 1_700_000_000_100, kind: 'gaffer', id: 'banter.tea', take: 0, ok: true, error: null, note: null } },
      yard: { attempts: 1, ok: 1, failed: 0, last: { at: 1_700_000_000_200, kind: 'yard-one-shot', id: 'machine.diesel_idle', take: null, ok: true, error: null, note: null } },
      music: {
        attempts: 1,
        ok: 1,
        failed: 0,
        last: { at: 1_700_000_000_300, kind: 'music-loop-test', id: 'menu', take: null, ok: true, error: null, note: '2 wraps' },
        loopTest: {
          status: 'completed',
          cue: 'menu',
          targetLoops: 2,
          loopsObservedStart: 0,
          loopsObservedEnd: 1,
          loopsCompleted: 2,
          loopStartSec: 0,
          loopEndSec: 57.31342403628118,
          positionStartSec: 56.9,
          positionEndSec: 0.14,
          elapsedMs: 1_240,
          seamMode: 'bridge',
          seamCrossfadeMs: 12,
          positionSource: 'engine',
          loopCountSource: 'engine',
          error: null,
        },
      },
      log: [{ at: 1_700_000_000_100, kind: 'gaffer', id: 'banter.tea', take: 0, ok: true, error: null, note: null }],
    },
    soak: {
      active: null,
      sessions: [
        {
          id: 'soak-1234',
          scenario: 'career-job001',
          scenarioLabel: soakScenarioLabel('career-job001'),
          debug: true,
          status: 'completed',
          requestedMs: 5_000,
          warmupMs: 750,
          sampleIntervalMs: 1_000,
          startedAt: 1_000,
          endedAt: 6_000,
          elapsedMs: 5_000,
          hiddenMs: 0,
          visibilityEvents: [],
          samples: [sample(), sample({ t: 2_600, elapsedMs: 2_600 }), sample({ t: 4_600, elapsedMs: 4_600, heapMb: 43.1, fps: 58 })],
          summary: summarizeSoakSamples([sample(), sample({ t: 2_600, elapsedMs: 2_600 }), sample({ t: 4_600, elapsedMs: 4_600, heapMb: 43.1, fps: 58 })]),
          error: null,
          stopReason: null,
          notes: ['scenario started'],
          wakeLock: { supported: true, status: 'denied', error: 'requires a gesture' },
          saveUnchanged: true,
          rearm: null,
        },
      ],
    },
    vehicles: {
      total: 25,
      glbCount: 23,
      proceduralOnly: ['curtain18', 'crane18'],
      rows: buildVehicleRows('counterbalance', { counterbalance: 'glb' }, 'box75'),
      activeShowroom: { open: true, vehicleId: 'counterbalance', vehicleName: 'Standard Counterbalance', fleet: { status: 'glb', model: 'F25' } },
      career: { vehicleId: 'rigid7_5', fleet: { status: 'glb', model: 'BX75' } },
      fleetFit: { sources: ['scene.getFleetFitReport()'], rows: [{ kind: 'career', id: 'rigid7_5', code: 'BX75', label: '7.5T Box', ok: true, measured: true, checks: [{ name: 'envelope', ok: true }] }] },
      fitNote: 'test fit',
    },
    notes: ['Extra test note'],
  };
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

describe('diagnostics format helpers', () => {
  it('formats durations, clocks, bytes and numbers safely', () => {
    expect(fmtDuration(950)).toBe('0.9 s');
    expect(fmtDuration(60_000)).toBe('1 min');
    expect(fmtDuration(72_000)).toBe('1 min 12 s');
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(5_000)).toBe('0:05');
    expect(fmtClock(3_661_000)).toBe('1:01:01');
    expect(fmtBytes(1024)).toBe('1.0 KB');
    expect(fmtBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(fmtNumber(Number.NaN)).toBe('N/A');
    expect(fmtMs(16.666)).toBe('16.7 ms');
    expect(fmtDuration(Number.NaN)).toBe('N/A');
  });

  it('escapes HTML and shortens long strings without cutting the ellipsis off', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">&\'')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;');
    expect(escapeHtml(null)).toBe('');
    expect(shorten('abcdefghij', 5)).toBe('abcd…');
    expect(shorten('abc', 5)).toBe('abc');
  });
});

// ---------------------------------------------------------------------------
// Telemetry
// ---------------------------------------------------------------------------

describe('computeFrameStats', () => {
  it('returns the zeroed empty summary for no usable samples', () => {
    expect(computeFrameStats([])).toEqual(EMPTY_FRAME_STATS);
    const dirty = computeFrameStats([0, -4, Number.NaN, Number.POSITIVE_INFINITY]);
    expect(dirty.samples).toBe(0);
    expect(dirty.avgFps).toBe(0);
  });

  it('computes avg/p50/p95/p99, one-percent low and over-budget counts', () => {
    const stats = computeFrameStats([10, 10, 10, 100]);
    expect(stats.samples).toBe(4);
    expect(stats.avgMs).toBeCloseTo(32.5, 5);
    expect(stats.avgFps).toBeCloseTo(1000 / 32.5, 5);
    expect(stats.p50Ms).toBe(10);
    // Nearest-rank: ceil(0.95 * 4) = 4 → the 4th value.
    expect(stats.p95Ms).toBe(100);
    expect(stats.p99Ms).toBe(100);
    expect(stats.worstMs).toBe(100);
    // The slowest ceil(1%) = 1 frame is 100 ms → 10 fps.
    expect(stats.onePercentLowFps).toBeCloseTo(10, 5);
    expect(stats.over16_7).toBe(1);
    expect(stats.over33_3).toBe(1);
    expect(stats.over50).toBe(1);
    expect(stats.longFramePct).toBe(25);
  });

  it('uses the slowest ceil(n * 1%) frames for the 1% low', () => {
    const samples = Array.from({ length: 200 }, (_, index) => (index < 198 ? 16 : 100));
    const stats = computeFrameStats(samples);
    // ceil(200 * 0.01) = 2 → mean of the two 100 ms frames = 100 ms → 10 fps.
    expect(stats.onePercentLowFps).toBeCloseTo(10, 5);
    expect(stats.avgFps).toBeGreaterThan(50);
    expect(stats.p95Ms).toBeLessThan(20);
  });

  it('ignores resume gaps when a max frame limit is supplied', () => {
    const stats = computeFrameStats([16, 16, 6000, 16], 5000);
    expect(stats.samples).toBe(3);
    expect(stats.worstMs).toBe(16);
  });

  it('percentileSorted is nearest-rank and empty-safe', () => {
    expect(percentileSorted([], 50)).toBe(0);
    expect(percentileSorted([1, 2, 3, 4, 5], 0)).toBe(1);
    expect(percentileSorted([1, 2, 3, 4, 5], 100)).toBe(5);
    expect(percentileSorted([1, 2, 3, 4, 5], 50)).toBe(3);
  });
});

describe('FrameTelemetry ring buffer', () => {
  it('summarizes frames in the rolling window using timestamps', () => {
    const telemetry = new FrameTelemetry(16);
    // Old frame outside the 60 s window (now = 70_100 ms → window starts at 10_100 ms).
    telemetry.record(500, 1_000);
    // Current frames.
    for (let i = 0; i < 6; i += 1) telemetry.record(16, 50_000 + i * 16);
    const stats = telemetry.stats(70_100, 60_000);
    expect(stats.samples).toBe(6);
    expect(stats.avgFps).toBeCloseTo(62.5, 5);
    expect(stats.p95Ms).toBe(16);
    expect(stats.onePercentLowFps).toBeCloseTo(62.5, 5);
    expect(stats.windowMs).toBeGreaterThan(0);
    // A 5 s window at t=50_100 excludes everything: the last frame is at 50_080 → inside a 5 s window.
    expect(telemetry.stats(50_100, 5_000).samples).toBeGreaterThan(0);
    // Far in the future, the window is empty.
    expect(telemetry.stats(1_000_000, 60_000).samples).toBe(0);
  });

  it('overwrites the oldest frame when full and stays bounded', () => {
    const telemetry = new FrameTelemetry(3);
    telemetry.record(10, 100);
    telemetry.record(20, 200);
    telemetry.record(30, 300);
    telemetry.record(40, 400);
    expect(telemetry.size).toBe(3);
    expect(telemetry.totalFrames).toBe(4);
    const points = telemetry.series(500, 60_000);
    expect(points.map((point) => point.dtMs)).toEqual([20, 30, 40]);
    const stats = telemetry.stats(500, 60_000);
    expect(stats.samples).toBe(3);
    expect(stats.avgMs).toBeCloseTo(30, 5);
  });

  it('counts resume gaps and invalid frames separately instead of poisoning stats', () => {
    const telemetry = new FrameTelemetry(8);
    telemetry.record(16, 100);
    expect(telemetry.record(7000, 200)).toBe(false);
    expect(telemetry.record(0, 300)).toBe(false);
    expect(telemetry.record(-5, 400)).toBe(false);
    expect(telemetry.record(Number.NaN, 500)).toBe(false);
    expect(telemetry.record(16, 600)).toBe(true);
    expect(telemetry.skippedGaps).toBe(1);
    expect(telemetry.rejectedFrames).toBe(3);
    expect(telemetry.totalFrames).toBe(2);
    const stats = telemetry.stats(700, 60_000);
    expect(stats.samples).toBe(2);
    expect(stats.worstMs).toBe(16);
  });

  it('downsamples the graph series by worst frame per bucket, preserving spikes', () => {
    const telemetry = new FrameTelemetry(100);
    for (let i = 0; i < 100; i += 1) telemetry.record(i === 42 ? 80 : 16, 1_000 + i * 10);
    const series = telemetry.series(2_100, 60_000, 10);
    expect(series.length).toBeLessThanOrEqual(10);
    expect(Math.max(...series.map((point) => point.dtMs))).toBe(80);
    // No downsampling when there is room.
    expect(telemetry.series(2_100, 60_000, 500).length).toBe(100);
  });

  it('resets cleanly', () => {
    const telemetry = new FrameTelemetry(4);
    telemetry.record(16, 100);
    telemetry.record(8000, 200);
    telemetry.reset();
    expect(telemetry.size).toBe(0);
    expect(telemetry.totalFrames).toBe(0);
    expect(telemetry.skippedGaps).toBe(0);
    expect(telemetry.stats(300, 60_000).samples).toBe(0);
  });
});

describe('BoundedRing', () => {
  it('keeps insertion order while overwriting the oldest entry', () => {
    const ring = new BoundedRing<number>(3);
    expect(ring.size).toBe(0);
    expect(ring.last).toBeUndefined();
    ring.push(1);
    ring.push(2);
    ring.push(3);
    expect(ring.toArray()).toEqual([1, 2, 3]);
    expect(ring.last).toBe(3);
    ring.push(4);
    ring.push(5);
    expect(ring.size).toBe(3);
    expect(ring.toArray()).toEqual([3, 4, 5]);
    expect(ring.last).toBe(5);
    ring.clear();
    expect(ring.toArray()).toEqual([]);
    expect(ring.last).toBeUndefined();
  });

  it('rejects a non-positive capacity', () => {
    expect(() => new BoundedRing<number>(0)).toThrow();
    expect(() => new BoundedRing<number>(1.5)).toThrow();
  });
});

// ---------------------------------------------------------------------------
// Soak plan + state machine
// ---------------------------------------------------------------------------

describe('soak plans', () => {
  it('exposes the real 10/20/30-minute buttons as fixed wall-clock plans', () => {
    expect([...STANDARD_SOAK_MINUTES]).toEqual([10, 20, 30]);
    for (const minutes of STANDARD_SOAK_MINUTES) {
      const plan = resolveSoakPlan({ minutes });
      expect(plan.requestedMs).toBe(minutes * 60_000);
      expect(plan.debug).toBe(false);
      expect(plan.warmupMs).toBe(3_000);
      expect(plan.sampleIntervalMs).toBe(5_000);
      expect(plan.scenario).toBe('career-job001');
      expect(plan.label).toBe(`${minutes}-minute soak`);
    }
  });

  it('never accepts a debug duration through the minutes field', () => {
    expect(() => resolveSoakPlan({ minutes: 1 })).toThrow(/10, 20 or 30/);
    expect(() => resolveSoakPlan({ minutes: 0.1 })).toThrow();
    expect(() => resolveSoakPlan({ minutes: 45 })).toThrow();
    expect(() => resolveSoakPlan({ minutes: 5 })).toThrow();
  });

  it('accepts only whole debug seconds in the documented range', () => {
    expect(DEBUG_SOAK_MIN_SECONDS).toBe(2);
    expect(DEBUG_SOAK_MAX_SECONDS).toBe(120);
    const plan = resolveSoakPlan({ seconds: 5 });
    expect(plan.requestedMs).toBe(5_000);
    expect(plan.debug).toBe(true);
    expect(plan.warmupMs).toBe(750);
    expect(plan.sampleIntervalMs).toBe(1_000);
    expect(plan.label).toBe('5s debug soak');
    expect(() => resolveSoakPlan({ seconds: 1 })).toThrow();
    expect(() => resolveSoakPlan({ seconds: 121 })).toThrow();
    expect(() => resolveSoakPlan({ seconds: 2.5 })).toThrow();
    expect(() => resolveSoakPlan({ seconds: Number.NaN })).toThrow();
  });

  it('parseSoakSecondsParam accepts integer seconds only', () => {
    expect(parseSoakSecondsParam('5')).toBe(5);
    expect(parseSoakSecondsParam('2')).toBe(2);
    expect(parseSoakSecondsParam('120')).toBe(120);
    expect(parseSoakSecondsParam('1')).toBeNull();
    expect(parseSoakSecondsParam('121')).toBeNull();
    expect(parseSoakSecondsParam('5.5')).toBeNull();
    expect(parseSoakSecondsParam('abc')).toBeNull();
    expect(parseSoakSecondsParam('')).toBeNull();
    expect(parseSoakSecondsParam(null)).toBeNull();
    expect(parseSoakSecondsParam('-5')).toBeNull();
  });

  it('validates scenarios', () => {
    expect(SOAK_SCENARIOS.map((scenario) => scenario.id)).toEqual(['career-job001', 'forklift-shift01']);
    expect(resolveSoakPlan({ seconds: 5, scenario: 'forklift-shift01' }).scenario).toBe('forklift-shift01');
    expect(() => resolveSoakPlan({ seconds: 5, scenario: 'nope' as never })).toThrow(/Unknown soak scenario/);
    expect(soakScenarioLabel('career-job001')).toContain('Career Job 001');
  });
});

describe('SoakRun state machine', () => {
  it('warms up, samples at the interval and completes at the wall-clock deadline', () => {
    const plan = debugPlan({ requestedMs: 5_000, warmupMs: 750, sampleIntervalMs: 1_000 });
    const run = new SoakRun(plan, 1_000, 'soak-test');
    expect(run.id).toBe('soak-test');
    expect(run.status).toBe('warmup');
    expect(run.active).toBe(true);

    const make = (now: number, elapsed: number) => sample({ t: now, elapsedMs: elapsed });
    let result = run.tick(1_500, make);
    expect(result).toEqual({ sampled: false, completed: false });
    expect(run.status).toBe('warmup');

    // Warm-up ends at 1_750; the first sample is taken immediately on the transition tick.
    result = run.tick(1_750, make);
    expect(result.sampled).toBe(true);
    expect(run.status).toBe('running');
    expect(run.samples).toHaveLength(1);
    expect(run.samples[0]?.elapsedMs).toBe(750);

    expect(run.tick(2_500, make).sampled).toBe(false);
    expect(run.tick(2_750, make).sampled).toBe(true);
    expect(run.samples).toHaveLength(2);
    expect(run.tick(3_750, make).sampled).toBe(true);
    expect(run.tick(4_750, make).sampled).toBe(true);

    result = run.tick(6_000, make);
    expect(result.completed).toBe(true);
    expect(run.status).toBe('completed');
    expect(run.endedAt).toBe(6_000); // startedAt + requestedMs, not the late tick time
    expect(run.elapsedMs(99_999)).toBe(5_000);
    expect(run.active).toBe(false);
    // A final tail sample is captured at the deadline (1.25 s after the last one).
    expect(run.samples).toHaveLength(5);
    expect(run.tick(9_999, make)).toEqual({ sampled: false, completed: false });
    const session = run.toSession({ wakeLock: { supported: false, status: 'unsupported' }, saveUnchanged: true, rearm: null });
    expect(session.status).toBe('completed');
    expect(session.debug).toBe(true);
    expect(session.samples).toHaveLength(5);
    expect(session.summary.sampleCount).toBe(5);
  });

  it('does not take a duplicate final sample when the last sample is recent', () => {
    const plan = debugPlan({ requestedMs: 4_000, warmupMs: 500, sampleIntervalMs: 1_000 });
    const run = new SoakRun(plan, 0);
    // tick at 500 → sample; 1500, 2500, 3500 → samples; deadline 4000 is only 500 ms later → tail sample taken.
    run.tick(500, makeSample);
    run.tick(1_500, makeSample);
    run.tick(2_500, makeSample);
    run.tick(3_500, makeSample);
    run.tick(4_000, makeSample);
    expect(run.samples).toHaveLength(5);
    const plan2 = debugPlan({ requestedMs: 3_700, warmupMs: 500, sampleIntervalMs: 1_000 });
    const run2 = new SoakRun(plan2, 0);
    run2.tick(500, makeSample);
    run2.tick(1_500, makeSample);
    run2.tick(2_500, makeSample);
    run2.tick(3_500, makeSample);
    // At the deadline (3_700) the last sample is only 200 ms old → no duplicate tail sample.
    run2.tick(3_700, makeSample);
    expect(run2.samples).toHaveLength(4);
    expect(run2.status).toBe('completed');
  });

  it('caps the sample list at SOAK_SAMPLE_CAPACITY no matter how long it runs', () => {
    const plan = debugPlan({ requestedMs: 1_000_000, warmupMs: 0, sampleIntervalMs: 1 });
    const run = new SoakRun(plan, 0);
    for (let t = 0; t < 900; t += 1) run.tick(t, (now, elapsed) => sample({ t: now, elapsedMs: elapsed }));
    expect(run.samples).toHaveLength(SOAK_SAMPLE_CAPACITY);
    expect(run.status).toBe('running');
  });

  it('records hidden gaps without sampling them and re-arms 250 ms after return', () => {
    const plan = debugPlan({ requestedMs: 10_000, warmupMs: 0, sampleIntervalMs: 1_000 });
    const run = new SoakRun(plan, 0);
    run.tick(1_000, makeSample); // first sample
    run.noteHidden(2_000);
    run.noteHidden(2_100); // idempotent while hidden
    run.noteVisible(2_500);
    expect(run.hiddenMs).toBe(500);
    expect(run.visibilityEvents).toEqual([
      { at: 2_000, state: 'hidden' },
      { at: 2_500, state: 'visible' },
    ]);
    expect(run.tick(2_600, makeSample).sampled).toBe(false);
    expect(run.tick(2_760, makeSample).sampled).toBe(true);
    expect(run.samples).toHaveLength(2);
    expect(run.samples[1]?.t).toBe(2_760);
    expect(run.tick(11_000, makeSample).completed).toBe(true);
    const session = run.toSession();
    expect(session.hiddenMs).toBe(500);
    expect(session.visibilityEvents).toHaveLength(2);
  });

  it('caps visibility events', () => {
    const run = new SoakRun(debugPlan({ requestedMs: 60_000 }), 0);
    for (let i = 0; i < 200; i += 1) {
      run.noteHidden(i * 10);
      run.noteVisible(i * 10 + 2);
    }
    expect(run.visibilityEvents.length).toBeLessThanOrEqual(80);
    expect(run.hiddenMs).toBe(400);
  });

  it('records the observed wall-clock end and counts hidden time inside it when the deadline passes while hidden', () => {
    const run = new SoakRun(debugPlan({ requestedMs: 4_000, warmupMs: 0, sampleIntervalMs: 1_000 }), 0);
    run.tick(500, makeSample);
    run.noteHidden(1_000);
    // The page comes back after the deadline; the next visible tick completes the run at the observed time.
    run.noteVisible(6_000);
    expect(run.hiddenMs).toBe(5_000);
    const result = run.tick(6_100, makeSample);
    expect(result.completed).toBe(true);
    expect(run.status).toBe('completed');
    expect(run.endedAt).toBe(6_100);
    expect(run.elapsedMs(99_999)).toBe(6_100);
    const session = run.toSession();
    expect(session.requestedMs).toBe(4_000);
    expect(session.elapsedMs).toBe(6_100);
    expect(session.hiddenMs).toBe(5_000);
    expect(session.endedAt).toBe(6_100);
  });

  it('stops once, records the reason and ignores further ticks', () => {
    const run = new SoakRun(debugPlan({ requestedMs: 10_000, warmupMs: 0 }), 0);
    run.tick(100, makeSample);
    expect(run.stop(1_000, 'user')).toBe(true);
    expect(run.status).toBe('stopped');
    expect(run.endedAt).toBe(1_000);
    expect(run.stopReason).toBe('user');
    expect(run.stop(2_000)).toBe(false);
    expect(run.tick(9_000, makeSample)).toEqual({ sampled: false, completed: false });
    const session = run.toSession();
    expect(session.status).toBe('stopped');
    expect(session.stopReason).toBe('user');
    expect(session.elapsedMs).toBe(1_000);
  });

  it('fails with a message and keeps completed samples', () => {
    const run = new SoakRun(debugPlan({ requestedMs: 10_000, warmupMs: 0 }), 0);
    run.tick(500, makeSample);
    run.fail(900, 'scenario vanished');
    expect(run.status).toBe('failed');
    expect(run.error).toBe('scenario vanished');
    const session = run.toSession();
    expect(session.status).toBe('failed');
    expect(session.error).toBe('scenario vanished');
    expect(session.samples).toHaveLength(1);
  });
});

describe('summarizeSoakSamples', () => {
  it('handles an empty list without producing NaN', () => {
    const summary = summarizeSoakSamples([]);
    expect(summary.sampleCount).toBe(0);
    expect(summary.avgFps).toBe(0);
    expect(summary.heap.startMb).toBeNull();
    expect(summary.drawCalls.avg).toBeNull();
    expect(summary.audio).toBeNull();
  });

  it('aggregates FPS, worst percentiles, heap, draw calls and audio failures', () => {
    const samples = [
      sample({ t: 1_000, fps: 60, avgMs: 16.6, p95Ms: 20, p99Ms: 30, onePercentLowFps: 50, longFrames: 1, heapMb: 40, drawCalls: 180, triangles: 100_000 }),
      sample({ t: 2_000, fps: 50, avgMs: 20, p95Ms: 28, p99Ms: 40, onePercentLowFps: 42, longFrames: 2, heapMb: 44, drawCalls: 200, triangles: 110_000 }),
      sample({ t: 3_000, fps: 55, avgMs: 18.2, p95Ms: 24, p99Ms: 35, onePercentLowFps: 45, longFrames: 0, heapMb: 46, drawCalls: 190, triangles: 120_000 }),
    ];
    const summary = summarizeSoakSamples(samples);
    expect(summary.sampleCount).toBe(3);
    expect(summary.sampleSpanMs).toBe(2_000);
    expect(summary.avgFps).toBeCloseTo(55, 5);
    expect(summary.minFps).toBe(50);
    expect(summary.maxFps).toBe(60);
    expect(summary.avgFrameMs).toBeCloseTo((16.6 + 20 + 18.2) / 3, 5);
    expect(summary.worstP95Ms).toBe(28);
    expect(summary.worstP99Ms).toBe(40);
    expect(summary.onePercentLowFpsMean).toBeCloseTo((50 + 42 + 45) / 3, 5);
    expect(summary.longFrames).toBe(3);
    expect(summary.heap).toEqual({ startMb: 40, endMb: 46, peakMb: 46, deltaMb: 6, samples: 3 });
    expect(summary.drawCalls).toEqual({ avg: 190, max: 200, samples: 3 });
    expect(summary.triangles).toEqual({ avg: 110_000, max: 120_000, samples: 3 });
    expect(summary.audio).toEqual({ musicFailures: 0, voiceErrors: 0, yardFailures: 0, samples: 3 });
  });

  it('reports nulls, not fake numbers, when heap/draw-call data is absent (Safari)', () => {
    const samples = [
      sample({ heapMb: null, drawCalls: null, triangles: null, audio: null, fps: 59, p95Ms: 19, p99Ms: 22, onePercentLowFps: 48, longFrames: 0 }),
      sample({ heapMb: null, drawCalls: null, triangles: null, audio: null, fps: 57, p95Ms: 21, p99Ms: 25, onePercentLowFps: 46, longFrames: 1 }),
    ];
    const summary = summarizeSoakSamples(samples);
    expect(summary.heap).toEqual({ startMb: null, endMb: null, peakMb: null, deltaMb: null, samples: 0 });
    expect(summary.drawCalls).toEqual({ avg: null, max: null, samples: 0 });
    expect(summary.triangles).toEqual({ avg: null, max: null, samples: 0 });
    expect(summary.audio).toBeNull();
    expect(summary.avgFps).toBeCloseTo(58, 5);
    expect(summary.longFrames).toBe(1);
    expect(Number.isFinite(summary.avgFrameMs)).toBe(true);
  });

  it('sums audio failure counters across samples that expose them', () => {
    const samples = [
      sample({ audio: { contextState: 'running', unlocked: true, musicPlayingCue: 'menu', musicSource: 'pack', musicFailures: 1, voiceActive: false, voiceEvent: null, voiceErrors: 2, yardLoops: 0, yardFailures: 0 } }),
      sample({ audio: null }),
      sample({ audio: { contextState: 'running', unlocked: true, musicPlayingCue: 'menu', musicSource: 'pack', musicFailures: 2, voiceActive: false, voiceEvent: null, voiceErrors: 3, yardLoops: 0, yardFailures: 4 } }),
    ];
    const summary = summarizeSoakSamples(samples);
    expect(summary.audio).toEqual({ musicFailures: 3, voiceErrors: 5, yardFailures: 4, samples: 2 });
  });
});

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

describe('diagnostics catalog', () => {
  it('has all 100 Gaffer cues with two takes each and the expected categories', () => {
    expect(GAFFER_CUES).toHaveLength(100);
    expect(CATALOG_COUNTS.gafferCues).toBe(100);
    expect(CATALOG_COUNTS.gafferTakes).toBe(200);
    for (const cue of GAFFER_CUES) {
      expect(cue.event.length).toBeGreaterThan(0);
      expect(cue.caption.length).toBeGreaterThan(0);
      expect(typeof cue.optional).toBe('boolean');
      expect(cue.takes.length).toBe(2);
      for (const take of cue.takes) {
        expect(take.file.length).toBeGreaterThan(0);
        expect(take.seconds).toBeGreaterThan(0);
      }
    }
    expect(gafferCategories()).toEqual(['tutorial', 'truck', 'mistake', 'forklift', 'truss', 'banter', 'reward', 'secret']);
    expect(new Set(GAFFER_CUES.map((cue) => cue.event)).size).toBe(100);
  });

  it('has all 77 Yard sounds grouped machine/kit/venue/animal with 26 loop rows', () => {
    expect(YARD_SOUNDS).toHaveLength(77);
    expect(CATALOG_COUNTS.yardSounds).toBe(77);
    expect(CATALOG_COUNTS.yardLoopRows).toBe(26);
    expect(YARD_GROUPS_FOR_UI).toEqual(['machine', 'kit', 'venue', 'animal']);
    expect(yardSoundsByGroup('machine')).toHaveLength(24);
    expect(yardSoundsByGroup('kit')).toHaveLength(33);
    expect(yardSoundsByGroup('venue')).toHaveLength(10);
    expect(yardSoundsByGroup('animal')).toHaveLength(10);
    expect(new Set(YARD_SOUNDS.map((sound) => sound.id)).size).toBe(77);
    for (const sound of YARD_SOUNDS) {
      expect(sound.group).toBe(yardGroupOf(sound.id));
      expect(sound.label.length).toBeGreaterThan(0);
      expect(sound.seconds).toBeGreaterThan(0);
      expect(sound.file.endsWith('.wav') || sound.file.endsWith('.mp3') || sound.file.endsWith('.m4a')).toBe(true);
    }
    expect(YARD_SOUNDS.filter((sound) => sound.loop)).toHaveLength(26);
    expect(yardSoundsByGroup('venue').filter((sound) => sound.loop)).toHaveLength(9);
    expect(yardSoundsByGroup('venue').filter((sound) => !sound.loop).map(sound=>sound.id)).toEqual(['venue.nye_crowd_cheer']);
  });

  it('has the 3 music cues with authored loop points', () => {
    expect(MUSIC_TRACKS).toHaveLength(3);
    expect(CATALOG_COUNTS.musicTracks).toBe(3);
    expect(MUSIC_TRACKS.map((track) => track.id)).toEqual(['menu', 'loading', 'timed']);
    for (const track of MUSIC_TRACKS) {
      expect(track.loopEnd).toBeGreaterThan(track.loopStart);
      expect(track.loopSeconds).toBeCloseTo(track.loopEnd - track.loopStart, 6);
      expect(track.loopEnd).toBeGreaterThan(40);
    }
  });

  it('lists all 25 showroom vehicles and 23 GLB mappings, including both procedural-only entries', () => {
    expect(CATALOG_COUNTS.showroomVehicles).toBe(25);
    expect(CATALOG_COUNTS.glbVehicles).toBe(23);
    expect(CATALOG_COUNTS.fleetModels).toBe(23);
    expect(SHOWROOM_GROUPS.map((group) => group.id)).toEqual(['forklift', 'telehandler', 'commercial']);
    const rows = buildVehicleRows(null, {}, null);
    expect(rows).toHaveLength(25);
    expect(rows.filter((row) => row.fleet !== null)).toHaveLength(23);
    expect(rows.filter((row) => row.fleet === null).map((row) => row.id).sort()).toEqual(['crane18', 'curtain18']);
    for (const row of rows) {
      expect(row.badge.length).toBeGreaterThan(0);
      expect(row.name.length).toBeGreaterThan(0);
      expect(row.statusLabel.length).toBeGreaterThan(0);
      if (row.fleet) {
        expect(row.triangles).toBeGreaterThan(0);
        expect(row.assetId).toContain('model.');
      } else {
        expect(row.triangles).toBeNull();
        expect(row.assetId).toBeNull();
      }
    }
    // Active + fleet-state overlays are reflected per row.
    const active = buildVehicleRows('counterbalance', { counterbalance: 'glb' }, 'box75');
    expect(active.find((row) => row.id === 'counterbalance')?.activeShowroom).toBe(true);
    expect(active.find((row) => row.id === 'counterbalance')?.fleetState).toBe('glb');
    expect(active.filter((row) => row.activeShowroom)).toHaveLength(1);
    expect(careerShowroomVehicleId('rigid7_5')).toBe('box75');
    expect(careerShowroomVehicleId('transit')).toBe('transit-panel');
    expect(careerShowroomVehicleId(null)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

describe('toJsonSafe', () => {
  it('turns non-finite numbers into null, drops functions/undefined and handles cycles', () => {
    const source: Record<string, unknown> = {
      ok: 1,
      nan: Number.NaN,
      inf: Number.POSITIVE_INFINITY,
      fn: () => 1,
      undef: undefined,
      text: 'x',
      nested: [1, Number.NaN, { deep: true }],
    };
    source.self = source;
    const clean = toJsonSafe(source) as Record<string, unknown>;
    expect(clean.ok).toBe(1);
    expect(clean.nan).toBeNull();
    expect(clean.inf).toBeNull();
    expect('fn' in clean).toBe(false);
    expect('undef' in clean).toBe(false);
    expect(clean.self).toBe('[circular]');
    expect(clean.nested).toEqual([1, null, { deep: true }]);
    // shared, non-circular references are not mislabelled as cycles
    const shared = { a: 1 };
    const twice = toJsonSafe({ x: shared, y: shared }) as Record<string, unknown>;
    expect(twice.x).toEqual({ a: 1 });
    expect(twice.y).toEqual({ a: 1 });
  });

  it('serializes Errors and Dates and detaches from live objects', () => {
    const error = new Error('boom');
    const clean = toJsonSafe({ when: new Date('2026-12-21T07:00:00.000Z'), error }) as Record<string, unknown>;
    expect(clean.error).toEqual({ name: 'Error', message: 'boom' });
    expect(clean.when).toBe('2026-12-21T07:00:00.000Z');
  });
});

describe('diagnostics report', () => {
  it('builds a JSON-safe report with the schema, sections and bounded history', () => {
    const sections = fixtureReportSections();
    sections.telemetry.history = Array.from({ length: 1_200 }, (_, index) => ({ ...sections.telemetry.history[0]!, at: 1_700_000_000_000 + index * 1_000 }));
    const report = buildDiagnosticsReport(sections);
    expect(report.schema).toBe(REPORT_SCHEMA);
    expect(report.generatedAt).toBe('2026-12-21T07:00:00.000Z');
    expect(report.app.version).toBe('2.3.0');
    expect(report.environment.viewport).toEqual({ width: 390, height: 844 });
    expect(report.gpu.renderer).toBe('Apple GPU');
    expect(report.telemetry.summary.samples).toBe(10);
    expect(report.telemetry.history).toHaveLength(900);
    expect(report.audio.available).toBe(true);
    expect(report.audition.voice.last?.id).toBe('banter.tea');
    expect(report.audition.music.loopTest?.loopsCompleted).toBe(2);
    expect(report.soak.sessions).toHaveLength(1);
    expect(report.soak.sessions[0]?.summary.sampleCount).toBe(3);
    expect(report.vehicles.total).toBe(25);
    expect(report.vehicles.rows.filter((row) => row.activeShowroom)).toHaveLength(1);
    expect(report.vehicles.fleetFit?.rows).toHaveLength(1);
    expect(report.notes.some((note) => note.includes('No network upload'))).toBe(true);
    expect(report.notes).toContain('Extra test note');
    // JSON round trip must be valid and lossless for the scalar fields.
    const json = reportToJson(report);
    const parsed = JSON.parse(json) as typeof report;
    expect(parsed.schema).toBe(REPORT_SCHEMA);
    expect(parsed.app).toEqual(report.app);
    expect(parsed.telemetry.history).toHaveLength(900);
    expect(parsed.soak.sessions[0]?.id).toBe('soak-1234');
    // No undefined / NaN strings sneak into the JSON.
    expect(json).not.toContain('undefined');
    expect(json).not.toContain('NaN');
  });

  it('caps soak sessions and audition logs', () => {
    const sections = fixtureReportSections();
    const base = sections.soak.sessions[0]!;
    sections.soak.sessions = Array.from({ length: 12 }, (_, index) => ({ ...base, id: `soak-${index}` }));
    sections.audition.log = Array.from({ length: 80 }, (_, index) => ({ at: index, kind: 'gaffer' as const, id: `cue-${index}`, take: 0, ok: true, error: null, note: null }));
    const report = buildDiagnosticsReport(sections);
    expect(report.soak.sessions).toHaveLength(6);
    expect(report.soak.sessions[0]?.id).toBe('soak-6');
    expect(report.soak.sessions[5]?.id).toBe('soak-11');
    expect(report.audition.log).toHaveLength(24);
    expect(report.audition.log[0]?.id).toBe('cue-56');
  });

  it('renders a human-readable Markdown report covering the brief', () => {
    const report = buildDiagnosticsReport(fixtureReportSections());
    const markdown = reportToMarkdown(report);
    for (const heading of [
      '# LOAD OUT — Device diagnostics report',
      '## Device and browser',
      '## GPU',
      '## Settings snapshot',
      '## Live telemetry',
      '## Audio state',
      '## Audition and loop-test results',
      '### Music loop test',
      '## Soak sessions',
      '## Vehicles',
      '## Notes and limits',
    ]) {
      expect(markdown).toContain(heading);
    }
    expect(markdown).toContain('Apple GPU');
    expect(markdown).toContain('soak-1234');
    expect(markdown).toContain('banter.tea');
    expect(markdown).toContain('Standard Counterbalance');
    expect(markdown).toContain('57.31');
    expect(markdown).toContain('No network upload');
    expect(markdown).toContain('debug short run');
    // Markdown table cells escape pipes and collapse newlines.
    const piped = JSON.parse(reportToJson(report)) as typeof report;
    piped.environment.platform = 'iPhone | test\nline';
    const pipedMarkdown = reportToMarkdown(piped);
    expect(pipedMarkdown).toContain('iPhone \\| test line');
    expect(markdown.split('\n').filter((line) => line.startsWith('|')).length).toBeGreaterThan(30);
    const text = reportToText(report);
    expect(text).not.toContain('| ---');
    expect(text).toContain('Device and browser');
  });

  it('handles a minimal report with no soak, no heap and no fit API', () => {
    const sections = fixtureReportSections();
    sections.telemetry.heap = null;
    sections.telemetry.renderer = null;
    sections.soak.sessions = [];
    sections.vehicles.fleetFit = null;
    sections.vehicles.fitNote = 'No fleet bay fit API is present in this build.';
    sections.audition.music.loopTest = null;
    const report = buildDiagnosticsReport(sections);
    expect(report.soak.sessions).toHaveLength(0);
    expect(report.telemetry.heap).toBeNull();
    expect(report.vehicles.fleetFit).toBeNull();
    const md = reportToMarkdown(report);
    expect(md).toContain('No soak sessions recorded in this panel session.');
    expect(md).toContain('no fit API present in this build');
    expect(md).toContain('N/A (not exposed by this browser)');
    expect(() => JSON.parse(reportToJson(report))).not.toThrow();
  });

  it('reportFileStem is filesystem-friendly and keeps the Z suffix', () => {
    const report = buildDiagnosticsReport(fixtureReportSections());
    const stem = reportFileStem(report);
    expect(stem).toMatch(/^loadout-diagnostics-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/);
    expect(stem).not.toContain(':');
    expect(stem).not.toContain('.');
  });
});
