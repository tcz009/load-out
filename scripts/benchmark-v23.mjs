#!/usr/bin/env node
// Controlled LOAD OUT steady-state benchmark (v2.3 polish). Headless Chromium + Metal GPU.
//
// Single target (historical behaviour):
//   node scripts/benchmark-v23.mjs --label before --port 4180 --repeats 3 --seconds 8 \
//        --soak 60 --out docs/perf/polish-before.json --shots .qa/polish-before
//
// Paired/interleaved target run (recommended for before/after under one load window):
//   node scripts/benchmark-v23.mjs \
//        --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4173" \
//        --repeats 3 --seconds 8 --soak 60 \
//        --out docs/perf/polish-paired.json --split docs/perf --shots .qa/polish
//
// In paired mode the target order alternates for every scene and repeat (AB, BA, AB ...),
// so slowly drifting host load is spread across both builds instead of favouring one.
// Each repeat uses a fresh browser context; loading, shader compilation and 3 s of warm-up
// are excluded before the 8 s rAF sample starts. The measured window/metric definitions are
// identical to .qa/polish-bench.mjs so old and new captures stay comparable.
//
// Extra options:
//   --scenes career,forklift,showroom,truss   limit scenes (or "none" for soak-only)
//   --quality auto|high|medium|low            pre-seed the saved quality setting before load
//   --soak-repeats 1 --soak-window 5000       soak length / window control
//   --base http://127.0.0.1:4180              alternative to --port for single target
//
// Optional `--split <dir>` (paired only) writes one single-target document per target,
// named `polish-<label>.json` (e.g. docs/perf/polish-before.json, polish-after.json).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Repo-local Playwright browsers live next to the checkout (../.pw-browsers), as used by
// `npm run test:e2e`. Default to them when the caller has not set the variable.
if (!process.env.PLAYWRIGHT_BROWSERS_PATH) {
  const localBrowsers = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.pw-browsers');
  if (fs.existsSync(localBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}
const { chromium } = await import('playwright');

const USAGE = `LOAD OUT v2.3 benchmark harness

Options:
  --label <name>              single-target label (default: run)
  --port <n>                  single-target port (default: 4180)
  --base <url>                single-target base URL (overrides --port)
  --interleave <l=url,l=url>  paired, order-alternating targets (e.g. before=http://127.0.0.1:4180,after=http://127.0.0.1:4173)
  --out <path>                JSON output (single default .qa/polish-<label>.json; paired default docs/perf/polish-paired.json)
  --shots <prefix>            screenshot prefix (single default .qa/polish-<label>; paired default .qa/polish)
  --split <dir>               paired only: also write <dir>/polish-<label>.json per target
  --repeats <n>               repeats per scene (default 3)
  --seconds <n>               steady-state seconds per run (default 8)
  --warmup <ms>               excluded warm-up per run (default 3000)
  --soak <s>                  career soak seconds per target (default 0 = off)
  --soak-repeats <n>          soak repetitions per target (default 1)
  --soak-window <ms>          soak sampling window (default 5000)
  --scenes <a,b,c|none>       scenes to measure (default career,forklift,showroom,truss)
  --quality <auto|high|medium|low>  saved quality setting seeded before load (default auto)
  --order ab|ba               paired run order for repeat 1 (alternates each repeat; default ab)
  --help                      this text
`;

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const args = Object.fromEntries(
  argv
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true] : null))
    .filter(Boolean),
);

const label = String(args.label || 'run');
const repeats = Math.max(0, Number(args.repeats ?? 3));
const seconds = Number(args.seconds ?? 8);
const warmupMs = Number(args.warmup ?? 3000);
const soakSeconds = Number(args.soak ?? 0);
const soakRepeats = Math.max(0, Number(args['soak-repeats'] ?? 1));
const soakWindowMs = Math.max(1000, Number(args['soak-window'] ?? 5000));
const requestedQuality = String(args.quality || 'auto');
if (!['auto', 'high', 'medium', 'low'].includes(requestedQuality)) throw new Error(`Invalid --quality ${requestedQuality}`);
const ALL_SCENES = ['career', 'forklift', 'showroom', 'truss'];
const scenesArg = String(args.scenes || ALL_SCENES.join(','));
const scenes = scenesArg === 'none' ? [] : scenesArg === 'all' ? [...ALL_SCENES] : scenesArg.split(',').map((s) => s.trim()).filter((s) => ALL_SCENES.includes(s));
if (scenesArg !== 'none' && scenesArg !== 'all' && scenes.length === 0) throw new Error(`No valid --scenes in "${scenesArg}"`);
if (!Number.isFinite(repeats) || !Number.isFinite(seconds) || seconds <= 0) throw new Error('Invalid --repeats/--seconds');

function parseInterleave(spec) {
  return String(spec)
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf('=');
      if (at <= 0 || at === pair.length - 1) throw new Error(`Invalid --interleave entry "${pair}" (expected label=http://...)`);
      return { label: pair.slice(0, at).trim(), base: pair.slice(at + 1).trim().replace(/\/+$/, '') };
    });
}

const interleaveSpec = args.interleave ?? args.targets;
const paired = Boolean(interleaveSpec && interleaveSpec !== true);
const targets = paired
  ? parseInterleave(interleaveSpec)
  : [{ label, base: String(args.base ?? `http://127.0.0.1:${Number(args.port ?? 4180)}`).replace(/\/+$/, '') }];
if (targets.length < 2 && paired) throw new Error('--interleave needs at least two label=url targets');
if (targets.length > 4) throw new Error('--interleave supports at most four targets');
const targetLabels = targets.map((t) => t.label);
if (new Set(targetLabels).size !== targetLabels.length) throw new Error('Target labels must be unique');

const runOrder = String(args.order || 'ab').toLowerCase();
if (!['ab', 'ba'].includes(runOrder)) throw new Error(`Invalid --order ${runOrder}`);
const outPath = String(args.out || (paired ? 'docs/perf/polish-paired.json' : `.qa/polish-${label}.json`));
const shotPrefix = String(args.shots || (paired ? '.qa/polish' : `.qa/polish-${label}`));
const splitDir = args.split ? String(args.split) : null;
if (splitDir && !paired) throw new Error('--split only applies to --interleave runs');

const startedAt = new Date();
const startedHr = process.hrtime.bigint();
const loadavg = () => os.loadavg().map((n) => +n.toFixed(2));
const round = (value, digits = 2) => (typeof value === 'number' && Number.isFinite(value) ? +value.toFixed(digits) : value);
const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const percentile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * fraction)))];
};
const regressionSlope = (points) => {
  const n = points.length;
  if (n < 2) return null;
  const sumX = points.reduce((a, p) => a + p.x, 0);
  const sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0);
  const sumXX = points.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumXX - sumX * sumX;
  return denom === 0 ? null : (n * sumXY - sumX * sumY) / denom;
};
const unique = (values) => [...new Set(values)];

const method = {
  browser: 'headless Chromium via Playwright',
  gpu: 'ANGLE Metal (--use-angle=metal --enable-gpu --ignore-gpu-blocklist)',
  viewport: '390x844 mobile, isMobile+hasTouch, deviceScaleFactor 2',
  warmupMs,
  steadySeconds: seconds,
  repeats,
  soakSeconds,
  soakRepeats,
  soakWindowMs,
  requestedQuality,
  order: paired ? `paired/interleaved: target order alternates per scene and repeat (${runOrder.toUpperCase()} first, then the reverse, ...)` : 'single target, repeats in order',
  sampling:
    'One requestAnimationFrame observer per run after warm-up. The first interval (from observer start to first frame) is dropped. Loading, asset decode, first-render shader compilation and the warm-up window are excluded. Fresh browser context per run.',
  metricDefinitions: {
    avgFps: '1000 / arithmetic mean of rAF frame intervals',
    avgFrameMs: 'arithmetic mean of rAF frame intervals',
    medianMs: 'median frame interval',
    p95Ms: 'nearest-rank p95 frame interval',
    p99Ms: 'nearest-rank p99 frame interval',
    low1Fps: '1000 / nearest-rank p99 frame interval (1% low FPS)',
    worst1PctMeanFps: '1000 / mean of the slowest max(1, ceil(1% of frames)) intervals',
    heapMB: 'performance.memory.usedJSHeapSize (Chromium JS heap; not RSS, not a phone measurement)',
    drawCalls: 'renderer.info.render.calls read immediately after the sample window',
    triangles: 'renderer.info.render.triangles read immediately after the sample window',
    load: 'os.loadavg() 1/5/15-minute values, sampled before/after each run and at target start/end',
    quality: 'active quality + renderer pixel ratio captured at run start and run end; adaptive state is null on builds without getPerformanceDebugState()',
  },
  notes:
    'Warm-up and loading/shader compilation are excluded. A repeat is a fresh context. Frame stats cover one continuous rAF sample. Quality/DPR state is recorded at both ends of each run so a quality change during measurement is visible. Summary means match .qa/polish-bench.mjs; summary.median and summary.p95 are across-repeat statistics. No physical iPhone is measured.',
};

const environment = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  cpuModel: os.cpus()[0]?.model ?? null,
  cpuCount: os.cpus().length,
  totalMemMB: Math.round(os.totalmem() / 1048576),
  loadavgStart: loadavg(),
};

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--js-flags=--expose-gc',
  ],
});

const errors = [];
for (const target of targets) {
  target.version = null;
  target.gpuRenderer = null;
  target.environment = null;
  target.scenes = {};
  target.soak = null;
  target.errors = [];
  target.load = { before: loadavg(), after: null, perRun: [] };
  target.runs = [];
  target.soakRuns = [];
}
const allErrors = () => [...new Set(targets.flatMap((t) => t.errors))];

async function openPage(target) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  });
  if (requestedQuality !== 'auto') {
    await context.addInitScript((quality) => {
      try {
        const key = 'loadout.save.v1';
        const raw = localStorage.getItem(key);
        const save = raw ? JSON.parse(raw) : { version: 1 };
        save.settings = { ...(save.settings || {}), quality };
        localStorage.setItem(key, JSON.stringify(save));
      } catch {
        // A storage failure only means the default auto quality is used.
      }
    }, requestedQuality);
  }
  const page = await context.newPage();
  page.on('pageerror', (e) => target.errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) target.errors.push('console:' + m.text());
  });
  await page.goto(target.base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__loadoutReady === true, undefined, { timeout: 60000 });
  return { context, page };
}

async function gpuInfo(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return null;
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
}

const getInfo = (scene) => (page) =>
  page.evaluate((scene) => {
    const a = window.__loadout;
    const r = scene === 'showroom' ? a.showroom?.renderer : scene === 'forklift' ? a.forklift?.renderer : scene === 'truss' ? a.truss?.scene?.renderer : a.scene?.renderer;
    const i = r?.info;
    if (!i) return null;
    return {
      calls: i.render.calls,
      triangles: i.render.triangles,
      points: i.render.points,
      lines: i.render.lines ?? 0,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      programs: i.programs?.length ?? null,
      pixelRatio: r.getPixelRatio ? +r.getPixelRatio().toFixed(3) : null,
      canvas: r.domElement ? { width: r.domElement.width, height: r.domElement.height } : null,
    };
  }, scene);

/** Quality/DPR/audio/gaffer state. Works on v2.2.0 (no getPerformanceDebugState) too. */
const getState = (scene) => (page) =>
  page.evaluate((scene) => {
    const a = window.__loadout;
    let dbg = null;
    try {
      dbg = typeof a?.getDebugState === 'function' ? a.getDebugState() : null;
    } catch {
      dbg = null;
    }
    let perf = null;
    try {
      perf = typeof a?.getPerformanceDebugState === 'function' ? a.getPerformanceDebugState() : null;
    } catch {
      perf = null;
    }
    let r = null;
    if (scene === 'showroom') r = a?.showroom?.renderer;
    else if (scene === 'forklift') r = a?.forklift?.renderer;
    else if (scene === 'truss') r = a?.truss?.scene?.renderer;
    else r = a?.scene?.renderer;
    let overlay = null;
    try {
      if (scene === 'forklift') {
        const s = a?.forklift?.getDebugState?.();
        overlay = s ? { mode: s.mode ?? null, fleetStatus: s.fleet?.forklift?.status ?? null } : null;
      } else if (scene === 'showroom') {
        const s = a?.showroom?.getDebugState?.();
        overlay = s
          ? { ready: s.ready ?? null, vehicleId: s.vehicleId ?? null, fleetStatus: s.fleet?.status ?? null, compareSecondId: s.compare?.secondId ?? null, compareFleetStatus: s.compareFleet?.status ?? null }
          : null;
      } else if (scene === 'truss') {
        const s = a?.truss?.getDebugState?.();
        overlay = s ? { screen: s.screen ?? null, levelId: s.levelId ?? null, mode: s.mode ?? null } : null;
      }
    } catch {
      overlay = null;
    }
    const audio = dbg?.audio
      ? {
          playingMusicCue: dbg.audio.playingMusicCue ?? null,
          musicSource: dbg.audio.musicSource ?? null,
          activeLoopIds: Array.isArray(dbg.audio.activeLoopIds) ? [...dbg.audio.activeLoopIds] : [],
          voiceBusy: dbg.audio.voiceBusy ?? null,
        }
      : null;
    const fleet = scene === 'career' && dbg?.fleet ? { status: dbg.fleet.fleet?.status ?? dbg.fleet.status ?? null, model: dbg.fleet.fleet?.model ?? null } : null;
    return {
      settingsQuality: dbg?.settings?.quality ?? null,
      resolvedQuality: perf?.resolvedQuality ?? null,
      activeQuality: perf?.active ?? null,
      autoLevel: perf?.autoLevel ?? null,
      ceiling: perf?.ceiling ?? null,
      phase: perf?.phase ?? null,
      adaptive: perf
        ? {
            adjustments: perf.adjustments,
            history: perf.history,
            lastChange: perf.lastChange,
            lastEvaluation: perf.lastEvaluation,
            ignored: perf.ignored,
            window: perf.window,
            recovery: perf.recovery,
            cooldownRemainingMs: perf.cooldownRemainingMs,
            sceneKey: perf.sceneKey,
            tuning: perf.tuning,
          }
        : null,
      devicePixelRatio: window.devicePixelRatio || 1,
      rendererPixelRatio: r ? +r.getPixelRatio().toFixed(3) : null,
      canvas: r?.domElement ? { width: r.domElement.width, height: r.domElement.height } : null,
      overlay,
      fleet,
      audio,
    };
  }, scene);

async function prepare(page, scene) {
  if (scene === 'career') {
    await page.locator('[data-action="open-next"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => window.__loadout.getDebugState().screen === 'game', undefined, { timeout: 30000 });
    await page
      .waitForFunction(
        () => {
          const s = window.__loadout.getDebugState();
          return s.fleet?.fleet?.status === 'glb' || s.fleet?.fleet?.status === 'fallback';
        },
        undefined,
        { timeout: 30000 },
      )
      .catch(() => {});
  } else if (scene === 'forklift') {
    await page.locator('[data-action="open-forklift-frenzy"]').click();
    await page.locator('.ff-level[data-index="0"]').click();
    await page.waitForFunction(() => window.__loadout.forklift?.mode === 'play', undefined, { timeout: 30000 });
    await page
      .waitForFunction(
        () => {
          const s = window.__loadout.forklift.getDebugState?.();
          return s?.fleet?.forklift?.status === 'glb' || s?.fleet?.forklift?.status === 'fallback';
        },
        undefined,
        { timeout: 30000 },
      )
      .catch(() => {});
  } else if (scene === 'showroom') {
    await page.locator('[data-action="open-vehicle-showroom"]').click();
    await page.waitForFunction(() => window.__loadout.showroom?.getDebugState().ready === true, undefined, { timeout: 60000 });
    await page
      .waitForFunction(
        () => {
          const s = window.__loadout.showroom.getDebugState();
          return s.vehicleId === 'counterbalance' && s.fleet?.status === 'glb';
        },
        undefined,
        { timeout: 60000 },
      )
      .catch(() => {});
    await page.locator('[data-vs-tab="finish"]').click();
    await page.locator('[data-vs-action="compare"]').click();
    await page.locator('[data-vs="compare-select"]').selectOption('tele-14m');
    await page
      .waitForFunction(
        () => {
          const s = window.__loadout.showroom.getDebugState();
          return s.compare?.secondId === 'tele-14m' && s.compareFleet?.status === 'glb';
        },
        undefined,
        { timeout: 60000 },
      )
      .catch(() => {});
  } else if (scene === 'truss') {
    await page.locator('[data-action="open-truss-master"]').click();
    await page.waitForFunction(() => window.__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60000 });
    await page.evaluate(() => window.__loadout.truss.debugStartLevel('goalpost', 'build'));
    await page.waitForFunction(() => window.__loadout.truss.getDebugState().screen === 'play', undefined, { timeout: 30000 });
  }
}

// Same sampling implementation and metric definitions as .qa/polish-bench.mjs.
const sample = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const dts = [];
        let last = performance.now();
        const start = last;
        function frame(t) {
          dts.push(t - last);
          last = t;
          if (t - start < ms) requestAnimationFrame(frame);
          else {
            dts.shift();
            const sorted = [...dts].sort((a, b) => a - b);
            const n = dts.length;
            const sum = dts.reduce((a, b) => a + b, 0);
            const q = (f) => sorted[Math.min(n - 1, Math.floor(n * f))];
            const worstN = Math.max(1, Math.ceil(n * 0.01));
            const worstMean = dts
              .slice()
              .sort((a, b) => b - a)
              .slice(0, worstN)
              .reduce((a, b) => a + b, 0) / worstN;
            resolve({
              frames: n,
              elapsedMs: +(t - start).toFixed(1),
              avgFps: +(1000 / (sum / n)).toFixed(1),
              avgFrameMs: +(sum / n).toFixed(2),
              medianMs: +q(0.5).toFixed(2),
              p95Ms: +q(0.95).toFixed(2),
              p99Ms: +q(0.99).toFixed(2),
              maxMs: +Math.max(...dts).toFixed(2),
              low1Fps: +(1000 / q(0.99)).toFixed(1),
              worst1PctMeanFps: +(1000 / worstMean).toFixed(1),
              heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
            });
          }
        }
        requestAnimationFrame(frame);
      }),
    ms,
  );

function shotPath(target, scene, rep) {
  return paired ? `${shotPrefix}-${target.label}-${scene}-r${rep}.png` : `${shotPrefix}-${scene}-r${rep}.png`;
}

function aggregateScene(runs) {
  const nums = (getter) => runs.map(getter).filter((value) => typeof value === 'number' && Number.isFinite(value));
  const fields = {
    avgFps: (r) => r.avgFps,
    low1Fps: (r) => r.low1Fps,
    worst1PctMeanFps: (r) => r.worst1PctMeanFps,
    avgFrameMs: (r) => r.avgFrameMs,
    medianMs: (r) => r.medianMs,
    p95Ms: (r) => r.p95Ms,
    p99Ms: (r) => r.p99Ms,
    maxMs: (r) => r.maxMs,
    heapMB: (r) => r.heapMB,
    drawCalls: (r) => r.renderer?.calls,
    triangles: (r) => r.renderer?.triangles,
    geometries: (r) => r.renderer?.geometries,
    textures: (r) => r.renderer?.textures,
  };
  const byField = {};
  for (const [key, getter] of Object.entries(fields)) byField[key] = nums(getter);
  const avg = (key) => round(mean(byField[key]));
  const agg = {
    runs: runs.length,
    // Historical summary keys (.qa/polish-bench.mjs) are means across runs.
    avgFps: avg('avgFps'),
    low1Fps: avg('low1Fps'),
    worst1PctMeanFps: avg('worst1PctMeanFps'),
    avgFrameMs: avg('avgFrameMs'),
    p95Ms: avg('p95Ms'),
    p99Ms: avg('p99Ms'),
    heapMB: avg('heapMB'),
    drawCalls: avg('drawCalls'),
    triangles: avg('triangles'),
  };
  const stats = (values) => ({ mean: round(mean(values)), median: round(median(values)), p95: round(percentile(values, 0.95)), min: round(values.length ? Math.min(...values) : null), max: round(values.length ? Math.max(...values) : null) });
  agg.stats = {};
  for (const key of Object.keys(fields)) agg.stats[key] = stats(byField[key]);
  agg.median = Object.fromEntries(Object.keys(fields).map((key) => [key, round(median(byField[key]))]));
  agg.p95 = Object.fromEntries(Object.keys(fields).map((key) => [key, round(percentile(byField[key], 0.95))]));

  const qualities = runs.map((r) => r.quality).filter(Boolean);
  const unique = (values) => [...new Set(values)];
  agg.quality = {
    settings: unique(qualities.map((q) => q.settingsQuality).filter((v) => v != null)),
    activeAtEnd: unique(qualities.map((q) => q.activeQuality ?? q.resolvedQuality).filter((v) => v != null)),
    activeAtStart: unique(runs.map((r) => r.qualityAtStart?.activeQuality ?? r.qualityAtStart?.resolvedQuality).filter((v) => v != null)),
    rendererPixelRatios: unique(qualities.map((q) => q.rendererPixelRatio ?? null).filter((v) => v != null)),
    devicePixelRatio: unique(qualities.map((q) => q.devicePixelRatio).filter((v) => v != null)),
    adaptiveAdjustmentsAtEnd: qualities.map((q) => q.adaptive?.adjustments ?? null),
    adaptiveHistory: qualities.flatMap((q) => q.adaptive?.history ?? []),
    lastEvaluation: qualities.map((q) => q.adaptive?.lastEvaluation ?? null),
  };
  agg.load = {
    maxLoad1: round(Math.max(...runs.map((r) => r.load?.atStart?.[0] ?? 0), 0)),
    meanLoad1: round(mean(runs.map((r) => r.load?.atStart?.[0] ?? 0))),
  };
  agg.worstRun = runs.reduce((worst, run, index) => (run.avgFps < worst.avgFps ? { run: index + 1, avgFps: run.avgFps, maxMs: run.maxMs, low1Fps: run.low1Fps } : worst), { run: runs[0]?.repeat ?? 0, avgFps: runs[0]?.avgFps ?? null, maxMs: runs[0]?.maxMs ?? null, low1Fps: runs[0]?.low1Fps ?? null });
  return agg;
}

function summarizeSoak(windows) {
  const col = (key) => windows.map((w) => w[key]).filter((value) => typeof value === 'number' && Number.isFinite(value));
  const firstLast = (values) => ({ first: values[0] ?? null, last: values[values.length - 1] ?? null, min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null });
  const heaps = col('heapMB');
  const heapPairs = windows.filter((w) => typeof w.heapMB === 'number').map((w) => ({ x: w.atSec, y: w.heapMB }));
  const slope = regressionSlope(heapPairs);
  const fps = col('avgFps');
  const low1 = col('low1Fps');
  const worst1 = col('worst1PctMeanFps');
  const calls = col('calls');
  const triangles = col('triangles');
  const geometries = col('geometries');
  const textures = col('textures');
  const qualities = windows.map((w) => w.quality ?? w.autoLevel).filter((v) => v != null);
  return {
    windows: windows.length,
    durationSec: windows.length ? windows[windows.length - 1].atSec : 0,
    fps: { ...firstLast(fps), mean: round(mean(fps)), median: round(median(fps)), min: round(fps.length ? Math.min(...fps) : null), max: round(fps.length ? Math.max(...fps) : null) },
    low1Fps: { ...firstLast(low1), mean: round(mean(low1)), min: round(low1.length ? Math.min(...low1) : null) },
    worst1PctMeanFps: { ...firstLast(worst1), mean: round(mean(worst1)), min: round(worst1.length ? Math.min(...worst1) : null) },
    heapMB: {
      first: heaps[0] ?? null,
      last: heaps[heaps.length - 1] ?? null,
      min: heaps.length ? Math.min(...heaps) : null,
      max: heaps.length ? Math.max(...heaps) : null,
      growthMB: heaps.length ? round(heaps[heaps.length - 1] - heaps[0]) : null,
      peakDeltaFromFirstMB: heaps.length ? round(Math.max(...heaps) - heaps[0]) : null,
      slopeMBPerMin: slope == null ? null : round(slope * 60, 3),
      values: heaps,
    },
    calls: { ...firstLast(calls) },
    triangles: { ...firstLast(triangles) },
    geometries: { ...firstLast(geometries) },
    textures: { ...firstLast(textures) },
    maxMs: { max: round(windows.length ? Math.max(...windows.map((w) => w.maxMs)) : null), p95: round(percentile(windows.map((w) => w.maxMs), 0.95)) },
    qualityLevels: [...new Set(qualities)],
    adaptiveAdjustments: unique((windows.map((w) => w.adaptiveAdjustments).filter((v) => v != null))).length ? Math.max(...windows.map((w) => w.adaptiveAdjustments ?? 0)) : null,
  };
}

async function runScene(target, scene, rep, orderIndex, orderCount) {
  let context = null;
  let page = null;
  const loadBefore = loadavg();
  const started = Date.now();
  try {
    const opened = await openPage(target);
    context = opened.context;
    page = opened.page;
    if (!target.version) target.version = (await page.locator('#version-pill').innerText().catch(() => '')).trim();
    if (!target.gpuRenderer) target.gpuRenderer = await gpuInfo(page);
    if (!target.environment) {
      target.environment = await page.evaluate(() => ({
        devicePixelRatio: window.devicePixelRatio,
        screen: { width: window.screen.width, height: window.screen.height },
        hardwareConcurrency: navigator.hardwareConcurrency ?? null,
        deviceMemory: navigator.deviceMemory ?? null,
        userAgent: navigator.userAgent,
      }));
    }
    await prepare(page, scene);
    await page.waitForTimeout(warmupMs); // excluded: loading, shader compilation, first-audio setup
    const loadAtStart = loadavg();
    const qualityAtStart = await getState(scene)(page);
    const steady = await sample(page, seconds * 1000);
    const quality = await getState(scene)(page);
    const info = await getInfo(scene)(page);
    const loadAtEnd = loadavg();
    await page.screenshot({ path: shotPath(target, scene, rep) });
    const entry = {
      repeat: rep,
      order: orderIndex,
      pairOrder: paired ? `${orderIndex + 1}/${orderCount}` : null,
      startedAt: new Date(started).toISOString(),
      durationMs: Date.now() - started,
      ...steady,
      renderer: info,
      quality,
      qualityAtStart,
      load: { before: loadBefore, atStart: loadAtStart, atEnd: loadAtEnd },
    };
    target.scenes[scene] ??= { runs: [] };
    target.scenes[scene].runs.push(entry);
    target.runs.push({ scene, repeat: rep, order: orderIndex, loadAtStart, avgFps: steady.avgFps });
    target.load.perRun.push({ scene, repeat: rep, order: orderIndex, before: loadBefore, atStart: loadAtStart, atEnd: loadAtEnd });
    console.log(
      target.label,
      rep,
      scene,
      JSON.stringify({
        avgFps: steady.avgFps,
        low1Fps: steady.low1Fps,
        worst1PctMeanFps: steady.worst1PctMeanFps,
        avgFrameMs: steady.avgFrameMs,
        p95Ms: steady.p95Ms,
        p99Ms: steady.p99Ms,
        maxMs: steady.maxMs,
        heapMB: steady.heapMB,
        calls: info?.calls ?? null,
        tris: info?.triangles ?? null,
        dpr: quality?.rendererPixelRatio ?? null,
        quality: quality?.activeQuality ?? quality?.resolvedQuality ?? null,
        settings: quality?.settingsQuality ?? null,
        autoAdjustments: quality?.adaptive?.adjustments ?? null,
        load1: loadAtStart[0],
      }),
    );
  } catch (e) {
    const message = `${scene} repeat ${rep}: ${e instanceof Error ? e.message : e}`;
    target.errors.push(message);
    console.log('ERROR', target.label, scene, rep, String(e).slice(0, 400));
  } finally {
    if (context) await context.close().catch(() => {});
  }
}

async function runSoak(target, runIndex, orderIndex, orderCount) {
  let context = null;
  let page = null;
  const loadBefore = loadavg();
  try {
    const opened = await openPage(target);
    context = opened.context;
    page = opened.page;
    if (!target.version) target.version = (await page.locator('#version-pill').innerText().catch(() => '')).trim();
    if (!target.gpuRenderer) target.gpuRenderer = await gpuInfo(page);
    await prepare(page, 'career'); // heavy career Job001 scene
    await page.waitForTimeout(warmupMs);
    const windows = [];
    const count = Math.ceil((soakSeconds * 1000) / soakWindowMs);
    for (let i = 0; i < count; i += 1) {
      const steady = await sample(page, soakWindowMs);
      const info = await getInfo('career')(page);
      const state = await getState('career')(page);
      const entry = {
        atSec: +(((i + 1) * soakWindowMs) / 1000).toFixed(1),
        ...steady,
        calls: info?.calls ?? null,
        triangles: info?.triangles ?? null,
        geometries: info?.geometries ?? null,
        textures: info?.textures ?? null,
        rendererPixelRatio: info?.pixelRatio ?? null,
        quality: state?.activeQuality ?? state?.resolvedQuality ?? null,
        autoLevel: state?.autoLevel ?? null,
        adaptiveAdjustments: state?.adaptive?.adjustments ?? null,
      };
      windows.push(entry);
      console.log(target.label, 'soak', entry.atSec, steady.avgFps, steady.heapMB, entry.calls);
    }
    const run = { run: runIndex + 1, order: orderIndex, pairOrder: paired ? `${orderIndex + 1}/${orderCount}` : null, windows, summary: summarizeSoak(windows), load: { before: loadBefore, after: loadavg() } };
    target.soakRuns.push(run);
    target.load.perRun.push({ scene: 'soak', repeat: runIndex + 1, order: orderIndex, before: loadBefore, after: loadavg() });
    console.log(target.label, 'soak summary', JSON.stringify({ fpsMean: run.summary.fps.mean, heapGrowthMB: run.summary.heapMB.growthMB, heapSlopeMBPerMin: run.summary.heapMB.slopeMBPerMin, calls: run.summary.calls, geometries: run.summary.geometries, textures: run.summary.textures }));
  } catch (e) {
    target.errors.push('soak: ' + (e instanceof Error ? e.message : e));
    console.log('ERROR soak', target.label, String(e).slice(0, 400));
  } finally {
    if (context) await context.close().catch(() => {});
  }
}

// ---- main loop --------------------------------------------------------------
for (let rep = 1; rep <= repeats; rep += 1) {
  for (const scene of scenes) {
    // Default AB, BA, AB ...; `--order ba` starts with BA so separate single-repeat
    // bursts can pair an AB pass with a BA pass without reordering the target list.
    const flip = (rep % 2 === 0) !== (runOrder === 'ba');
    const order = paired && flip ? [...targets].reverse() : targets;
    for (let pos = 0; pos < order.length; pos += 1) await runScene(order[pos], scene, rep, paired ? pos : 0, order.length);
  }
}
if (soakSeconds > 0 && soakRepeats > 0) {
  for (let run = 0; run < soakRepeats; run += 1) {
    const flip = (run % 2 === 1) !== (runOrder === 'ba');
    const order = paired && flip ? [...targets].reverse() : targets;
    for (let pos = 0; pos < order.length; pos += 1) await runSoak(order[pos], run, paired ? pos : 0, order.length);
  }
}

for (const target of targets) {
  target.load.after = loadavg();
  for (const [scene, s] of Object.entries(target.scenes)) s.summary = aggregateScene(s.runs);
  if (target.soakRuns.length) {
    target.soak = {
      scene: 'career',
      seconds: soakSeconds,
      warmupMs,
      windowMs: soakWindowMs,
      repeats: target.soakRuns.length,
      runs: target.soakRuns,
      summary: target.soakRuns.length === 1 ? target.soakRuns[0].summary : null,
    };
    if (target.soakRuns.length > 1) {
      target.soak.summary = summarizeSoak(target.soakRuns.flatMap((r) => r.windows.map((w, i) => ({ ...w, atSec: +(i + 1) * (soakWindowMs / 1000) }))));
    }
  }
  target.errors = [...new Set(target.errors)];
}

const finishedAt = new Date();
const durationMs = Number((Number(process.hrtime.bigint() - startedHr) / 1e6).toFixed(0));
environment.loadavgEnd = loadavg();

function flattenTarget(target) {
  return {
    label: target.label,
    at: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs,
    version: target.version,
    base: target.base,
    method,
    environment: { ...environment, target: target.environment },
    load: { before: target.load.before, after: target.load.after, perRun: target.load.perRun },
    gpuRenderer: target.gpuRenderer,
    scenes: target.scenes,
    soak: target.soak,
    errors: target.errors,
  };
}

function pickSummary(s) {
  if (!s) return null;
  return {
    avgFpsMean: s.avgFps,
    avgFpsMedian: s.median?.avgFps ?? null,
    avgFpsP95: s.p95?.avgFps ?? null,
    low1FpsMean: s.low1Fps,
    low1FpsMedian: s.median?.low1Fps ?? null,
    low1FpsP95: s.p95?.low1Fps ?? null,
    worst1PctMeanFpsMean: s.worst1PctMeanFps,
    worst1PctMeanFpsMedian: s.median?.worst1PctMeanFps ?? null,
    avgFrameMsMean: s.avgFrameMs,
    avgFrameMsMedian: s.median?.avgFrameMs ?? null,
    p95MsMean: s.p95Ms,
    p95MsMedian: s.median?.p95Ms ?? null,
    p99MsMean: s.p99Ms,
    p99MsMedian: s.median?.p99Ms ?? null,
    heapMBMean: s.heapMB,
    drawCallsMean: s.drawCalls,
    drawCallsMedian: s.median?.drawCalls ?? null,
    trianglesMedian: s.median?.triangles ?? null,
    activeAtEnd: s.quality?.activeAtEnd ?? [],
    activeAtStart: s.quality?.activeAtStart ?? [],
    rendererPixelRatios: s.quality?.rendererPixelRatios ?? [],
    adaptiveAdjustments: s.quality?.adaptiveAdjustmentsAtEnd ?? [],
    worstRun: s.worstRun,
    maxLoad1: s.load?.maxLoad1 ?? null,
  };
}

function buildComparison() {
  if (!paired) return null;
  const first = targets[0];
  const rest = targets.slice(1);
  const perScene = {};
  for (const scene of Object.keys(first.scenes)) {
    const before = pickSummary(first.scenes[scene].summary);
    perScene[scene] = { before };
    for (const other of rest) {
      const after = pickSummary(other.scenes[scene]?.summary);
      const delta = {};
      for (const key of ['avgFpsMean', 'avgFpsMedian', 'low1FpsMean', 'low1FpsMedian', 'worst1PctMeanFpsMean', 'avgFrameMsMean', 'avgFrameMsMedian', 'p95MsMean', 'p99MsMean', 'heapMBMean', 'drawCallsMean']) {
        if (typeof before?.[key] === 'number' && typeof after?.[key] === 'number') delta[key] = round(after[key] - before[key]);
      }
      perScene[scene][other.label] = after;
      perScene[scene][`delta_${other.label}`] = delta;
    }
  }
  const soak = {};
  const b = first.soak?.summary;
  if (b) {
    soak.before = { fpsMean: b.fps.mean, low1FpsMean: b.low1Fps.mean, heapFirst: b.heapMB.first, heapLast: b.heapMB.last, heapGrowthMB: b.heapMB.growthMB, heapSlopeMBPerMin: b.heapMB.slopeMBPerMin, calls: b.calls, geometries: b.geometries, textures: b.textures };
    for (const other of rest) {
      const a = other.soak?.summary;
      if (!a) continue;
      soak[other.label] = { fpsMean: a.fps.mean, low1FpsMean: a.low1Fps.mean, heapFirst: a.heapMB.first, heapLast: a.heapMB.last, heapGrowthMB: a.heapMB.growthMB, heapSlopeMBPerMin: a.heapMB.slopeMBPerMin, calls: a.calls, geometries: a.geometries, textures: a.textures };
      soak[`delta_${other.label}`] = { heapGrowthMB: round((a.heapMB.growthMB ?? 0) - (b.heapMB.growthMB ?? 0)), heapSlopeMBPerMin: round((a.heapMB.slopeMBPerMin ?? 0) - (b.heapMB.slopeMBPerMin ?? 0)) };
    }
  }
  return { perScene, soak: Object.keys(soak).length ? soak : null };
}

fs.mkdirSync(outPath.split('/').slice(0, -1).join('/') || '.', { recursive: true });
let document;
if (paired) {
  document = {
    label: 'paired',
    at: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs,
    targetOrder: targetLabels,
    method,
    environment,
    targets: Object.fromEntries(targets.map((t) => [t.label, flattenTarget(t)])),
    comparison: buildComparison(),
    errors: allErrors(),
  };
  fs.writeFileSync(outPath, JSON.stringify(document, null, 2) + '\n');
  if (splitDir) {
    fs.mkdirSync(splitDir, { recursive: true });
    for (const target of targets) {
      const single = flattenTarget(target);
      single.pairedWith = targetLabels.filter((l) => l !== target.label);
      single.pairedRun = outPath;
      single.targetOrder = targetLabels;
      fs.writeFileSync(`${splitDir}/polish-${target.label}.json`, JSON.stringify(single, null, 2) + '\n');
    }
  }
  console.log('WROTE', outPath, splitDir ? `(+ ${splitDir}/polish-<label>.json)` : '', 'errors', document.errors.length);
} else {
  const target = targets[0];
  document = flattenTarget(target);
  fs.writeFileSync(outPath, JSON.stringify(document, null, 2) + '\n');
  console.log('WROTE', outPath, 'errors', document.errors.length);
}

// Keep a concise index of captures inside the repo for the report and reruns.
try {
  const capturesDir = '.qa/perf-captures';
  fs.mkdirSync(capturesDir, { recursive: true });
  fs.writeFileSync(
    `${capturesDir}/${String(outPath).replace(/[\\/]/g, '_')}.meta.json`,
    JSON.stringify({ out: outPath, at: startedAt.toISOString(), targets: targetLabels, quality: requestedQuality, scenes, repeats, seconds, warmupMs, soakSeconds, soakRepeats, environment, gpu: targets.map((t) => t.gpuRenderer), versions: targets.map((t) => ({ label: t.label, version: t.version })), errors: allErrors() }, null, 2) + '\n',
  );
} catch {
  // The meta index is a convenience only; the main capture is already written.
}

await browser.close();
process.exitCode = allErrors().length ? 2 : 0;
