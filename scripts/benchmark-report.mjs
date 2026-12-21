#!/usr/bin/env node
// Markdown summary helper for paired LOAD OUT benchmark captures (v2.3).
// Usage: node scripts/benchmark-report.mjs docs/perf/polish-paired-auto.json
// Prints a header, per-scene before/after tables, quality/DPR state, order/load and soak stats.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/benchmark-report.mjs <paired-or-single.json>');
  process.exit(1);
}
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const isPaired = Boolean(doc.targets);
const targets = isPaired ? Object.values(doc.targets) : [doc];
const labels = targets.map((t) => t.label);
const method = isPaired ? doc.method : doc.method;
const fmt = (value, digits = 1) => (typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '—');
const fmtInt = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value).toLocaleString('en-US') : '—');
const pct = (value) => (typeof value === 'number' && Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${value.toFixed(1)}` : '—');

const out = [];
out.push(`### Capture \`${file}\``);
out.push('');
out.push(`- finished: ${doc.finishedAt ?? doc.at}; duration: ${Math.round((doc.durationMs ?? 0) / 1000)} s; targets: ${labels.join(' → ')}; versions: ${targets.map((t) => `${t.label} ${t.version ?? '?'}`).join(', ')}`);
out.push(`- GPU: ${targets.map((t) => t.gpuRenderer).filter(Boolean)[0] ?? '—'}`);
out.push(`- method: repeats ${method.repeats}, steady ${method.steadySeconds}s, warm-up ${method.warmupMs} ms, soak ${method.soakSeconds}s ×${method.soakRepeats ?? 1}, requested quality \`${method.requestedQuality ?? 'auto'}\`, order: ${method.order}`);
if (isPaired) out.push(`- errors: ${doc.errors?.length ?? 0}`);
out.push('');

// Per-run load averages
const loadRows = [];
for (const target of targets) {
  for (const run of target.load?.perRun ?? []) {
    if (run.scene === 'soak') continue;
    loadRows.push({ target: target.label, scene: run.scene, repeat: run.repeat, value: run.atStart?.[0] ?? null });
  }
}
if (loadRows.length) {
  const byTarget = {};
  for (const row of loadRows) {
    if (row.value == null) continue;
    (byTarget[row.target] ??= []).push(row.value);
  }
  out.push(`- 1-min loadavg at run start (before warm-up): ${Object.entries(byTarget)
    .map(([label, values]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      return `${label} min ${fmt(Math.min(...values), 1)} / median ${fmt(median, 1)} / max ${fmt(Math.max(...values), 1)}`;
    })
    .join('; ')}`);
  out.push('');
}

// Scene performance table
const sceneNames = [...new Set(targets.flatMap((t) => Object.keys(t.scenes ?? {})))];
for (const scene of sceneNames) {
  const entries = targets.map((t) => [t.label, t.scenes?.[scene]?.summary]).filter(([, s]) => s);
  if (!entries.length) continue;
  out.push(`#### Scene: ${scene}`);
  out.push('');
  const pick = (s, key, stat) => {
    const value = s.stats?.[key]?.[stat];
    if (typeof value === 'number') return value;
    if (stat === 'mean' && typeof s[key] === 'number') return s[key];
    return undefined;
  };
  const metrics = [
    ['avgFPS — mean', 'avgFps', 'mean', 1],
    ['avgFPS — median', 'avgFps', 'median', 1],
    ['avgFPS — min / max', 'avgFps', 'range', 1],
    ['1% low FPS — mean', 'low1Fps', 'mean', 1],
    ['1% low FPS — median', 'low1Fps', 'median', 1],
    ['1% low FPS — min', 'low1Fps', 'min', 1],
    ['worst-1% mean FPS — median', 'worst1PctMeanFps', 'median', 1],
    ['worst-1% mean FPS — min', 'worst1PctMeanFps', 'min', 1],
    ['avg frame ms — mean', 'avgFrameMs', 'mean', 2],
    ['avg frame ms — median', 'avgFrameMs', 'median', 2],
    ['p95 frame ms — mean', 'p95Ms', 'mean', 2],
    ['p95 frame ms — median', 'p95Ms', 'median', 2],
    ['p99 frame ms — mean', 'p99Ms', 'mean', 2],
    ['p99 frame ms — median', 'p99Ms', 'median', 2],
    ['max frame ms — mean', 'maxMs', 'mean', 2],
    ['max frame ms — worst single repeat', 'maxMs', 'max', 2],
    ['JS heap MB — mean', 'heapMB', 'mean', 1],
    ['JS heap MB — median', 'heapMB', 'median', 1],
    ['draw calls — mean', 'drawCalls', 'mean', 0],
    ['draw calls — median', 'drawCalls', 'median', 0],
    ['triangles — median', 'triangles', 'median', 0],
    ['geometries — median', 'geometries', 'median', 0],
    ['textures — median', 'textures', 'median', 0],
  ];
  out.push(`| Metric | ${labels.map((l) => l).join(' | ')} |`);
  out.push(`|---|${labels.map(() => '---:').join('|')}|`);
  for (const [name, key, stat, digits] of metrics) {
    const cells = entries.map(([, s]) => {
      if (stat === 'range') {
        const min = pick(s, key, 'min');
        const max = pick(s, key, 'max');
        return typeof min === 'number' && typeof max === 'number' ? `${fmt(min, digits)} / ${fmt(max, digits)}` : '—';
      }
      const value = pick(s, key, stat);
      return typeof value === 'number' ? fmt(value, digits) : '—';
    });
    out.push(`| ${name} | ${cells.join(' | ')} |`);
  }
  // worst single-repeat values for honesty
  const worstCells = entries.map(([, s]) => (s.worstRun ? `run ${s.worstRun.run}: ${fmt(s.worstRun.avgFps, 1)} FPS / max ${fmt(s.worstRun.maxMs, 1)} ms` : '—'));
  out.push(`| worst repeat | ${worstCells.join(' | ')} |`);
  out.push('');
  // Quality / DPR
  out.push('| Quality / DPR state | ' + labels.join(' | ') + ' |');
  out.push(`|---|${labels.map(() => '---:').join('|')}|`);
  for (const [name, fn] of [
    ['saved setting', (s) => (s.quality?.settings ?? []).join(', ') || '—'],
    ['active at start', (s) => (s.quality?.activeAtStart ?? []).join(', ') || '—'],
    ['active at end', (s) => (s.quality?.activeAtEnd ?? []).join(', ') || '—'],
    ['renderer pixel ratio', (s) => (s.quality?.rendererPixelRatios ?? []).map((v) => v.toFixed(2)).join(', ') || '—'],
    ['device pixel ratio', (s) => (s.quality?.devicePixelRatio ?? []).join(', ') || '—'],
    ['adaptive adjustments at end', (s) => (s.quality?.adaptiveAdjustmentsAtEnd ?? []).map((v) => (v == null ? 'n/a' : v)).join(', ') || '—'],
    ['adaptive history count', (s) => s.quality?.adaptiveHistory?.length ?? 0],
    ['max 1-min loadavg', (s) => fmt(s.load?.maxLoad1, 1)],
  ]) {
    out.push(`| ${name} | ${entries.map(([, s]) => fn(s)).join(' | ')} |`);
  }
  out.push('');
}

// Soak table
const soakTargets = targets.filter((t) => t.soak?.summary);
if (soakTargets.length) {
  out.push(`#### Soak (${soakTargets[0].soak.scene}, ${soakTargets[0].soak.seconds}s, ${soakTargets[0].soak.windowMs ?? method.soakWindowMs} ms windows)`);
  out.push('');
  out.push(`| Metric | ${soakTargets.map((t) => t.label).join(' | ')} |`);
  out.push(`|---|${soakTargets.map(() => '---:').join('|')}|`);
  const rows = [
    ['FPS mean', (s) => fmt(s.fps.mean, 2)],
    ['FPS min', (s) => fmt(s.fps.min, 2)],
    ['1% low FPS mean', (s) => fmt(s.low1Fps.mean, 2)],
    ['1% low FPS min', (s) => fmt(s.low1Fps.min, 2)],
    ['worst-1% mean FPS (mean)', (s) => fmt(s.worst1PctMeanFps.mean, 2)],
    ['worst-1% mean FPS (min)', (s) => fmt(s.worst1PctMeanFps.min, 2)],
    ['heap first → last (MB)', (s) => `${fmt(s.heapMB.first, 1)} → ${fmt(s.heapMB.last, 1)}`],
    ['heap growth (MB)', (s) => pct(s.heapMB.growthMB)],
    ['heap peak Δ from first (MB)', (s) => fmt(s.heapMB.peakDeltaFromFirstMB, 1)],
    ['heap slope (MB/min, linear fit)', (s) => fmt(s.heapMB.slopeMBPerMin, 3)],
    ['draw calls first → last', (s) => `${s.calls.first ?? '—'} → ${s.calls.last ?? '—'}`],
    ['triangles first → last', (s) => `${fmtInt(s.triangles.first)} → ${fmtInt(s.triangles.last)}`],
    ['geometries first → last', (s) => `${s.geometries.first ?? '—'} → ${s.geometries.last ?? '—'}`],
    ['textures first → last', (s) => `${s.textures.first ?? '—'} → ${s.textures.last ?? '—'}`],
    ['worst window maxMs', (s) => fmt(s.maxMs.max, 1)],
    ['quality levels seen', (s) => (s.qualityLevels ?? []).join(', ') || '—'],
    ['adaptive adjustments', (s) => s.adaptiveAdjustments ?? 'n/a'],
  ];
  for (const [name, fn] of rows) out.push(`| ${name} | ${soakTargets.map((t) => fn(t.soak.summary)).join(' | ')} |`);
  out.push('');
}

// Run order table
if (isPaired) {
  const orderLines = [];
  const scenes0 = targets[0].scenes ?? {};
  for (const scene of Object.keys(scenes0)) {
    for (let rep = 1; rep <= (scenes0[scene].runs?.length ?? 0); rep += 1) {
      const slots = targets
        .map((t) => ({ label: t.label, run: t.scenes?.[scene]?.runs?.find((r) => r.repeat === rep) }))
        .filter((x) => x.run)
        .sort((a, b) => a.run.order - b.run.order);
      orderLines.push(`${scene} r${rep}: ${slots.map((s) => `${s.label} (load1 ${fmt(s.run.load?.atStart?.[0], 1)})`).join(' → ')}`);
    }
  }
  out.push('#### Captured order and load at each run');
  out.push('');
  for (const line of orderLines) out.push(`- ${line}`);
  out.push('');
  if (doc.comparison) {
    out.push('#### After − before deltas (median-based where available)');
    out.push('');
    for (const [scene, entry] of Object.entries(doc.comparison.perScene ?? {})) {
      out.push(`- ${scene}: ${JSON.stringify(entry.delta_after ?? entry.delta ?? {})}`);
    }
    out.push('');
  }
}
console.log(out.join('\n'));
