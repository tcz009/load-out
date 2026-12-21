#!/usr/bin/env node
// Merge single-repeat paired LOAD OUT burst captures (scripts/benchmark-v23.mjs
// --repeats 1 --order ab|ba) into one paired document + its split before/after
// files. Used when external host load makes one long capture unreliable: each
// ~90 s burst is kept/discarded on its own evidence (per-run loadavg, hitches).
//
// Usage:
//   node scripts/merge-benchmark-bursts.mjs \
//     --out docs/perf/polish-paired-auto.json --split docs/perf \
//     --excluded ".qa/auto-bursts/r2-ab.json:load spike ..." \
//     .qa/auto-bursts/r1-ab.json .qa/auto-bursts/r2-ba.json .qa/auto-bursts/r3-ab.json
import fs from 'node:fs';

const argv = process.argv.slice(2);
const files = [];
let outPath = null;
let splitDir = null;
const excluded = [];
let orderArg = 'ab';
let soakFrom = null;
for (let i = 0; i < argv.length; i += 1) {
  const a = argv[i];
  if (a === '--out') outPath = argv[++i];
  else if (a === '--split') splitDir = argv[++i];
  else if (a === '--excluded') excluded.push(argv[++i]);
  else if (a === '--order') orderArg = argv[++i];
  else if (a === '--soak-from') soakFrom = argv[++i];
  else if (!a.startsWith('--')) files.push(a);
}
if (!files.length || !outPath) {
  console.error('Usage: node scripts/merge-benchmark-bursts.mjs --out <paired.json> [--split <dir>] [--excluded "file:reason"] <burst.json> [...]');
  process.exit(1);
}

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

// --- same aggregation code as scripts/benchmark-v23.mjs -------------------------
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
  agg.load = { maxLoad1: round(Math.max(...runs.map((r) => r.load?.atStart?.[0] ?? 0), 0)), meanLoad1: round(mean(runs.map((r) => r.load?.atStart?.[0] ?? 0))) };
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
    qualityLevels: unique(qualities),
    adaptiveAdjustments: unique(windows.map((w) => w.adaptiveAdjustments).filter((v) => v != null)).length ? Math.max(...windows.map((w) => w.adaptiveAdjustments ?? 0)) : null,
  };
}

function pickSummary(s) {
  if (!s) return null;
  return {
    avgFpsMean: s.avgFps, avgFpsMedian: s.median?.avgFps ?? null, avgFpsP95: s.p95?.avgFps ?? null,
    low1FpsMean: s.low1Fps, low1FpsMedian: s.median?.low1Fps ?? null, low1FpsP95: s.p95?.low1Fps ?? null,
    worst1PctMeanFpsMean: s.worst1PctMeanFps, worst1PctMeanFpsMedian: s.median?.worst1PctMeanFps ?? null,
    avgFrameMsMean: s.avgFrameMs, avgFrameMsMedian: s.median?.avgFrameMs ?? null,
    p95MsMean: s.p95Ms, p95MsMedian: s.median?.p95Ms ?? null, p99MsMean: s.p99Ms, p99MsMedian: s.median?.p99Ms ?? null,
    heapMBMean: s.heapMB, drawCallsMean: s.drawCalls, drawCallsMedian: s.median?.drawCalls ?? null, trianglesMedian: s.median?.triangles ?? null,
    activeAtEnd: s.quality?.activeAtEnd ?? [], activeAtStart: s.quality?.activeAtStart ?? [], rendererPixelRatios: s.quality?.rendererPixelRatios ?? [],
    adaptiveAdjustments: s.quality?.adaptiveAdjustmentsAtEnd ?? [], worstRun: s.worstRun, maxLoad1: s.load?.maxLoad1 ?? null,
  };
}

const docs = files.map((file) => ({ file, doc: JSON.parse(fs.readFileSync(file, 'utf8')) }));
for (const { file, doc } of docs) {
  if (doc.label !== 'paired' || !doc.targets?.before || !doc.targets?.after) throw new Error(`${file}: not a paired before/after capture`);
}

const first = docs[0].doc;
const targets = {};
for (const label of ['before', 'after']) {
  const src = docs.map(({ doc }) => doc.targets[label]);
  const merged = {
    label,
    base: src[0].base,
    version: src.find((t) => t.version)?.version ?? null,
    gpuRenderer: src.find((t) => t.gpuRenderer)?.gpuRenderer ?? null,
    environment: src.find((t) => t.environment)?.environment ?? null,
    load: {
      before: first.targets[label].load?.before ?? null,
      after: docs[docs.length - 1].doc.targets[label].load?.after ?? null,
      perRun: src.flatMap((t) => t.load?.perRun ?? []),
      perBurst: docs.map(({ file: f, doc }) => ({ file: f, before: doc.targets[label].load?.before ?? null, after: doc.targets[label].load?.after ?? null })),
    },
    scenes: {},
    soak: null,
    soakRuns: [],
    errors: [...new Set(src.flatMap((t) => t.errors ?? []))],
  };
  for (const scene of Object.keys(first.targets[label].scenes ?? {})) {
    const runs = [];
    let repeat = 1;
    for (let b = 0; b < docs.length; b += 1) {
      for (const run of docs[b].doc.targets[label].scenes?.[scene]?.runs ?? []) {
        runs.push({ ...run, repeat, burst: b + 1, burstFile: docs[b].file, burstOrder: orderForBurst(docs[b].doc, scene), originalRepeat: run.repeat });
        repeat += 1;
      }
    }
    merged.scenes[scene] = { runs, summary: aggregateScene(runs) };
  }
  for (let b = 0; b < docs.length; b += 1) {
    const t = docs[b].doc.targets[label];
    for (const run of t.soak?.runs ?? []) merged.soakRuns.push({ ...run, burst: b + 1, burstFile: docs[b].file });
  }
  if (merged.soakRuns.length) {
    merged.soak = {
      scene: 'career',
      seconds: merged.soakRuns[0].windows?.length ? merged.soakRuns[0].windows.length * (first.method.soakWindowMs ?? 5000) / 1000 : first.method.soakSeconds,
      warmupMs: first.method.warmupMs,
      windowMs: first.method.soakWindowMs ?? 5000,
      repeats: merged.soakRuns.length,
      runs: merged.soakRuns,
      summary: summarizeSoak(merged.soakRuns.flatMap((r) => r.windows ?? [])),
    };
  }
  targets[label] = merged;
}
function orderForBurst(doc, scene) {
  const slots = Object.values(doc.targets)
    .map((t) => ({ label: t.label, run: t.scenes?.[scene]?.runs?.[0] }))
    .filter((x) => x.run)
    .sort((a, b) => a.run.order - b.run.order);
  return slots.map((s) => (s.label === 'before' ? 'A' : 'B')).join('');
}

if (soakFrom) {
  const soakDoc = JSON.parse(fs.readFileSync(soakFrom, 'utf8'));
  for (const label of ['before', 'after']) {
    const s = soakDoc.targets?.[label]?.soak;
    if (!s) throw new Error(`${soakFrom}: no ${label}.soak`);
    targets[label].soak = s;
    targets[label].soakMergedFrom = soakFrom;
  }
}

const perScene = {};
for (const scene of Object.keys(targets.before.scenes)) {
  const before = pickSummary(targets.before.scenes[scene].summary);
  const after = pickSummary(targets.after.scenes[scene].summary);
  const delta = {};
  for (const key of ['avgFpsMean', 'avgFpsMedian', 'low1FpsMean', 'low1FpsMedian', 'worst1PctMeanFpsMean', 'avgFrameMsMean', 'avgFrameMsMedian', 'p95MsMean', 'p99MsMean', 'heapMBMean', 'drawCallsMean']) {
    if (typeof before?.[key] === 'number' && typeof after?.[key] === 'number') delta[key] = round(after[key] - before[key]);
  }
  perScene[scene] = { before, after, delta_after: delta };
}
let soakComparison = null;
if (targets.before.soak?.summary && targets.after.soak?.summary) {
  const b = targets.before.soak.summary;
  const a = targets.after.soak.summary;
  const pickSoak = (s) => ({ fpsMean: s.fps.mean, low1FpsMean: s.low1Fps.mean, heapFirst: s.heapMB.first, heapLast: s.heapMB.last, heapGrowthMB: s.heapMB.growthMB, heapSlopeMBPerMin: s.heapMB.slopeMBPerMin, calls: s.calls, geometries: s.geometries, textures: s.textures });
  soakComparison = { before: pickSoak(b), after: pickSoak(a), delta_after: { heapGrowthMB: round((a.heapMB.growthMB ?? 0) - (b.heapMB.growthMB ?? 0)), heapSlopeMBPerMin: round((a.heapMB.slopeMBPerMin ?? 0) - (b.heapMB.slopeMBPerMin ?? 0)) } };
}

const document = {
  label: 'paired',
  mergedFromBursts: files,
  excludedBursts: excluded,
  at: first.at,
  finishedAt: docs[docs.length - 1].doc.finishedAt,
  durationMs: docs.reduce((total, { doc }) => total + (doc.durationMs ?? 0), 0),
  targetOrder: ['before', 'after'],
  method: { ...first.method, order: `paired/interleaved single-repeat bursts (${docs.map(({ doc }) => orderForBurst(doc, 'career')).join(', ')}); each burst is an independent fresh-context capture; see burstOrder on every run`, repeats: docs.length },
  environment: first.environment,
  targets,
  comparison: { perScene, soak: soakComparison },
  errors: [...new Set(Object.values(targets).flatMap((t) => t.errors))],
};

function flattenTarget(target) {
  return {
    label: target.label,
    at: document.at,
    finishedAt: document.finishedAt,
    durationMs: document.durationMs,
    version: target.version,
    base: target.base,
    method: document.method,
    environment: { ...document.environment, target: target.environment },
    load: target.load,
    gpuRenderer: target.gpuRenderer,
    scenes: target.scenes,
    soak: target.soak,
    errors: target.errors,
    mergedFromBursts: files,
    excludedBursts: excluded,
  };
}

fs.mkdirSync(outPath.split('/').slice(0, -1).join('/') || '.', { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(document, null, 2) + '\n');
if (splitDir) {
  fs.mkdirSync(splitDir, { recursive: true });
  for (const label of ['before', 'after']) {
    const single = flattenTarget(targets[label]);
    single.pairedWith = [label === 'before' ? 'after' : 'before'];
    single.pairedRun = outPath;
    single.targetOrder = ['before', 'after'];
    fs.writeFileSync(`${splitDir}/polish-${label}.json`, JSON.stringify(single, null, 2) + '\n');
  }
}
console.log('WROTE', outPath, splitDir ? `(+ ${splitDir}/polish-before.json, ${splitDir}/polish-after.json)` : '', `from ${files.length} bursts`, 'excluded', excluded.length);
