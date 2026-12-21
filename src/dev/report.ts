/**
 * Diagnostics report builder (pure): JSON document + human-readable Markdown.
 * No network upload, no DOM. Used by the panel's download buttons and by
 * `window.__loadoutDiag.exportReport()`.
 */

import { fmtClock, fmtDuration, fmtBytes, fmtNumber, fmtMs } from './format';
import type { FrameStats, TelemetryHistoryPoint } from './telemetry';
import type { SoakSession } from './soak';

export const REPORT_SCHEMA = 'loadout.device-diagnostics/v1' as const;

export interface EnvironmentInfo {
  userAgent: string;
  platform: string;
  language: string;
  timezone: string;
  viewport: { width: number; height: number };
  screen: { width: number; height: number };
  dpr: number;
  standalone: boolean;
  online: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  touchPoints: number;
  visibility: string;
  hasFocus: boolean;
  orientation: string | null;
  connection: Record<string, unknown> | null;
  uaBrands: string[];
  isIos: boolean;
  isSafari: boolean;
  [key: string]: unknown;
}

export interface GpuInfo {
  available: boolean;
  vendor: string | null;
  renderer: string | null;
  unmasked: boolean;
  version: string | null;
  source: string;
  [key: string]: unknown;
}

export interface RendererSnapshot {
  calls: number | null;
  triangles: number | null;
  points: number | null;
  lines: number | null;
  geometries: number | null;
  textures: number | null;
  programs: number | null;
  [key: string]: unknown;
}

export interface HeapSnapshot {
  supported: boolean;
  usedBytes: number | null;
  totalBytes: number | null;
  limitBytes: number | null;
  note: string;
}

export interface VehicleReportRow {
  id: string;
  badge: string;
  name: string;
  group: string;
  fleet: string | null;
  assetId: string | null;
  status: string;
  statusLabel: string;
  triangles: number | null;
  assetKind: string;
  activeShowroom: boolean;
  fleetState?: string | null;
}

export interface AuditionAttempt {
  at: number;
  kind: 'gaffer' | 'yard-one-shot' | 'yard-loop' | 'yard-stop' | 'music-cue' | 'music-stop' | 'music-loop-test';
  id: string;
  take?: number | null;
  ok: boolean;
  error?: string | null;
  note?: string | null;
}

export interface MusicLoopTestResult {
  status: 'idle' | 'running' | 'completed' | 'stopped' | 'failed';
  cue: string | null;
  targetLoops: number;
  loopsObservedStart: number | null;
  loopsObservedEnd: number | null;
  loopsCompleted: number | null;
  loopStartSec: number | null;
  loopEndSec: number | null;
  positionStartSec: number | null;
  positionEndSec: number | null;
  elapsedMs: number;
  seamMode: string | null;
  seamCrossfadeMs: number | null;
  positionSource: 'engine' | 'estimated' | 'unavailable';
  loopCountSource: 'engine' | 'estimated' | 'unavailable';
  error: string | null;
}

export interface AuditionReportSection {
  voice: { attempts: number; ok: number; failed: number; last: AuditionAttempt | null };
  yard: { attempts: number; ok: number; failed: number; last: AuditionAttempt | null };
  music: { attempts: number; ok: number; failed: number; last: AuditionAttempt | null; loopTest: MusicLoopTestResult | null };
  log: AuditionAttempt[];
}

export interface AudioReportSection {
  available: boolean;
  /** Full, defensive snapshot of `AudioEngine.getAudioDebugState()` at export time. */
  state: Record<string, unknown> | null;
  /** Live voice playback snapshot from `getVoicePlaybackState()` when the engine exposes it. */
  playback: Record<string, unknown> | null;
  visibility: {
    hidden: boolean;
    state: string;
    hasFocus: boolean;
    events: { at: number; kind: string }[];
  };
  summary: Record<string, unknown>;
  note: string;
}

export interface TelemetryReportSection {
  summary: FrameStats;
  frameCount: number;
  skippedGaps: number;
  rejectedFrames: number;
  renderer: RendererSnapshot | null;
  heap: HeapSnapshot | null;
  quality: {
    setting: string | null;
    effective: string | null;
    dpr: number;
    renderDpr: number | null;
    canvas: { width: number; height: number } | null;
  };
  history: TelemetryHistoryPoint[];
}

export interface VehicleReportSection {
  total: number;
  glbCount: number;
  proceduralOnly: string[];
  rows: VehicleReportRow[];
  activeShowroom: Record<string, unknown> | null;
  career: Record<string, unknown> | null;
  fleetFit: Record<string, unknown> | null;
  fitNote: string;
}

export interface ReportSections {
  generatedAt?: string;
  app: { name: string; version: string; screen: string | null; mode: string | null };
  environment: EnvironmentInfo;
  gpu: GpuInfo;
  settings: Record<string, unknown>;
  telemetry: TelemetryReportSection;
  audio: AudioReportSection;
  audition: AuditionReportSection;
  soak: { active: SoakSession | null; sessions: SoakSession[] };
  vehicles: VehicleReportSection;
  notes?: string[];
}

export interface DiagnosticsReport {
  schema: typeof REPORT_SCHEMA;
  generatedAt: string;
  app: ReportSections['app'];
  environment: EnvironmentInfo;
  gpu: GpuInfo;
  settings: Record<string, unknown>;
  telemetry: TelemetryReportSection;
  audio: AudioReportSection;
  audition: AuditionReportSection;
  soak: { active: SoakSession | null; sessions: SoakSession[] };
  vehicles: VehicleReportSection;
  notes: string[];
}

export const REPORT_HISTORY_CAP = 900;
export const REPORT_AUDITION_LOG_CAP = 24;
export const REPORT_SOAK_SESSION_CAP = 6;

const DEFAULT_NOTES = [
  'No network upload: this report is built and downloaded entirely on the device.',
  'JS heap is only available where the browser exposes performance.memory (Chromium); Safari/iOS shows N/A.',
  'GPU strings come from WEBGL_debug_renderer_info when the browser allows it; otherwise the masked WebGL renderer string is reported.',
  'Frame stats are a rolling 60 s window at export time; 1% low is the average FPS of the slowest 1% of frames in that window.',
  'Soak runs are wall-clock. Intervals where the page was hidden are recorded as visibility gaps and are not sampled.',
  'Debug soak durations (2–120 s) are for automated tests only; the 10/20/30-minute buttons always run real wall-clock time.',
];

/**
 * Deep-copy a value into JSON-safe primitives: NaN/Infinity → null, functions and
 * undefined are dropped, Errors become {name,message}, cycles become "[circular]".
 * Also detaches the report from live engine objects.
 */
export function toJsonSafe(value: unknown, stack: WeakSet<object> = new WeakSet()): unknown {
  if (value === null) return null;
  const kind = typeof value;
  if (kind === 'number') return Number.isFinite(value as number) ? value : null;
  if (kind === 'string' || kind === 'boolean') return value;
  if (kind === 'undefined' || kind === 'function' || kind === 'symbol' || kind === 'bigint') return null;
  if (kind !== 'object') return null;
  const obj = value as object;
  if (stack.has(obj)) return '[circular]';
  stack.add(obj);
  try {
    if (Array.isArray(obj)) return obj.map((item) => toJsonSafe(item, stack));
    if (obj instanceof Error) return { name: obj.name, message: obj.message };
    if (obj instanceof Date) return Number.isFinite(obj.getTime()) ? obj.toISOString() : null;
    if (obj instanceof Map) {
      return Array.from(obj.entries()).map(([key, item]) => [toJsonSafe(key, stack), toJsonSafe(item, stack)]);
    }
    if (obj instanceof Set) return Array.from(obj).map((item) => toJsonSafe(item, stack));
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof item === 'undefined' || typeof item === 'function' || typeof item === 'symbol') continue;
      out[key] = toJsonSafe(item, stack);
    }
    return out;
  } finally {
    stack.delete(obj);
  }
}

/** Build the final report document, applying size bounds and JSON-safe copies. */
export function buildDiagnosticsReport(sections: ReportSections): DiagnosticsReport {
  const environment = toJsonSafe(sections.environment) as EnvironmentInfo;
  const gpu = toJsonSafe(sections.gpu) as GpuInfo;
  const telemetry = toJsonSafe(sections.telemetry) as TelemetryReportSection;
  telemetry.history = (telemetry.history ?? []).slice(-REPORT_HISTORY_CAP);
  const audio = toJsonSafe(sections.audio) as AudioReportSection;
  audio.visibility.events = (audio.visibility.events ?? []).slice(-60);
  const audition = toJsonSafe(sections.audition) as AuditionReportSection;
  audition.log = (audition.log ?? []).slice(-REPORT_AUDITION_LOG_CAP);
  const sessions = (sections.soak.sessions ?? []).slice(-REPORT_SOAK_SESSION_CAP).map((session) => toJsonSafe(session) as SoakSession);
  const active = sections.soak.active ? (toJsonSafe(sections.soak.active) as SoakSession) : null;
  const vehicles = toJsonSafe(sections.vehicles) as VehicleReportSection;
  const notes: string[] = [];
  for (const note of [...DEFAULT_NOTES, ...(sections.notes ?? [])]) {
    if (typeof note === 'string' && note.length > 0 && !notes.includes(note)) notes.push(note);
  }
  const generatedAt = sections.generatedAt ?? new Date().toISOString();
  return {
    schema: REPORT_SCHEMA,
    generatedAt,
    app: toJsonSafe(sections.app) as ReportSections['app'],
    environment,
    gpu,
    settings: toJsonSafe(sections.settings) as Record<string, unknown>,
    telemetry,
    audio,
    audition,
    soak: { active, sessions },
    vehicles,
    notes,
  };
}

/** Pretty JSON string (2-space indent). Always valid JSON for a built report. */
export function reportToJson(report: DiagnosticsReport, pretty = true): string {
  return JSON.stringify(report, null, pretty ? 2 : 0);
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return '—';
  const text = String(value).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
  return text.length === 0 ? '—' : text;
}

function mdTable(headers: string[], rows: unknown[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((row) => `| ${row.map((value) => cell(value)).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}

function humanBytes(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A';
  return fmtBytes(value);
}

function humanBool(value: unknown): string {
  return value === true ? 'yes' : value === false ? 'no' : '—';
}

function listOrNone(items: unknown, max = 8): string {
  if (!Array.isArray(items) || items.length === 0) return 'none';
  const shown = items.slice(0, max).map((item) => String(item));
  return shown.join(', ') + (items.length > max ? ` (+${items.length - max} more)` : '');
}

function soakSummaryLines(session: SoakSession): string[] {
  const s = session.summary;
  const lines: string[] = [];
  lines.push(
    mdTable(
      ['Field', 'Value'],
      [
        ['Scenario', session.scenarioLabel ?? session.scenario],
        ['Mode', session.debug ? 'debug short run (not a 10/20/30-minute button)' : 'standard wall-clock run'],
        ['Status', session.status],
        ['Requested', fmtDuration(session.requestedMs)],
        ['Elapsed (wall clock)', fmtDuration(session.elapsedMs)],
        ['Warm-up', fmtDuration(session.warmupMs)],
        ['Sample interval', fmtDuration(session.sampleIntervalMs)],
        ['Samples', `${s.sampleCount} (span ${fmtDuration(s.sampleSpanMs)})`],
        ['FPS (mean of samples)', fmtNumber(s.avgFps, 1)],
        ['FPS (min / max sample)', `${fmtNumber(s.minFps, 1)} / ${fmtNumber(s.maxFps, 1)}`],
        ['Frame time avg', fmtMs(s.avgFrameMs)],
        ['Worst p95 / p99', `${fmtMs(s.worstP95Ms)} / ${fmtMs(s.worstP99Ms)}`],
        ['1% low (mean of samples)', fmtNumber(s.onePercentLowFpsMean, 1)],
        ['Frames > 50 ms', s.longFrames],
        ['JS heap start → end (peak)', s.heap.samples ? `${fmtNumber(s.heap.startMb, 1)} → ${fmtNumber(s.heap.endMb, 1)} MB (peak ${fmtNumber(s.heap.peakMb, 1)} MB, Δ ${fmtNumber(s.heap.deltaMb, 1)} MB)` : 'N/A'],
        ['Draw calls avg / max', s.drawCalls.samples ? `${fmtNumber(s.drawCalls.avg, 0)} / ${fmtNumber(s.drawCalls.max, 0)}` : 'N/A'],
        ['Triangles avg / max', s.triangles.samples ? `${fmtNumber(s.triangles.avg, 0)} / ${fmtNumber(s.triangles.max, 0)}` : 'N/A'],
        ['Visibility gaps', session.visibilityEvents.length ? `${session.visibilityEvents.length} events, hidden ${fmtDuration(session.hiddenMs)}` : 'none'],
        ['Wake Lock', `${session.wakeLock.status}${session.wakeLock.error ? ` (${session.wakeLock.error})` : ''}`],
        ['Save snapshot unchanged', session.saveUnchanged === null ? 'not checked' : humanBool(session.saveUnchanged)],
        ['Rearm after visibility', session.rearm ?? '—'],
        ['Stop reason / error', session.stopReason ?? session.error ?? '—'],
      ],
    ),
  );
  if (session.notes.length > 0) lines.push('', ...session.notes.map((note) => `- ${note}`));
  return lines;
}

/** Human-readable Markdown version of the same report (no raw 267-line logs). */
export function reportToMarkdown(report: DiagnosticsReport): string {
  const out: string[] = [];
  out.push('# LOAD OUT — Device diagnostics report', '');
  out.push(`- Generated: ${report.generatedAt}`);
  out.push(`- Schema: ${report.schema}`);
  out.push(`- App: ${report.app.name} v${report.app.version} (screen: ${report.app.screen ?? '—'}, mode: ${report.app.mode ?? '—'})`, '');

  out.push('## Device and browser', '');
  out.push(
    mdTable(
      ['Field', 'Value'],
      [
        ['User agent', report.environment.userAgent],
        ['Platform', report.environment.platform],
        ['Language / timezone', `${report.environment.language} / ${report.environment.timezone}`],
        ['Viewport', `${report.environment.viewport.width} × ${report.environment.viewport.height} @ DPR ${report.environment.dpr}`],
        ['Screen', `${report.environment.screen.width} × ${report.environment.screen.height}`],
        ['Standalone PWA', humanBool(report.environment.standalone)],
        ['Online', humanBool(report.environment.online)],
        ['CPU threads', report.environment.hardwareConcurrency ?? 'N/A'],
        ['Device memory', report.environment.deviceMemoryGb !== null ? `${report.environment.deviceMemoryGb} GB` : 'N/A'],
        ['Touch points', report.environment.touchPoints],
        ['Visibility / focus', `${report.environment.visibility} / ${humanBool(report.environment.hasFocus)}`],
        ['iOS / Safari', `${humanBool(report.environment.isIos)} / ${humanBool(report.environment.isSafari)}`],
        ['Connection', report.environment.connection ? JSON.stringify(report.environment.connection) : 'N/A'],
      ],
    ),
    '',
  );

  out.push('## GPU', '');
  out.push(
    mdTable(
      ['Field', 'Value'],
      [
        ['WebGL available', humanBool(report.gpu.available)],
        ['Vendor', report.gpu.vendor ?? 'N/A'],
        ['Renderer', report.gpu.renderer ?? 'N/A'],
        ['Unmasked (debug extension)', humanBool(report.gpu.unmasked)],
        ['Source', report.gpu.source],
        ['Version', report.gpu.version ?? 'N/A'],
      ],
    ),
    '',
  );

  out.push('## Settings snapshot', '');
  out.push('```json', JSON.stringify(report.settings, null, 2), '```', '');

  out.push('## Live telemetry (rolling 60 s window at export)', '');
  const t = report.telemetry;
  const summary = t.summary;
  out.push(
    mdTable(
      ['Metric', 'Value'],
      [
        ['Frames in window', summary.samples],
        ['Window span', summary.windowMs > 0 ? fmtDuration(summary.windowMs) : '—'],
        ['Average FPS', fmtNumber(summary.avgFps, 1)],
        ['1% low FPS', fmtNumber(summary.onePercentLowFps, 1)],
        ['Frame time avg / p50 / p95 / p99 / worst', `${fmtMs(summary.avgMs)} / ${fmtMs(summary.p50Ms)} / ${fmtMs(summary.p95Ms)} / ${fmtMs(summary.p99Ms)} / ${fmtMs(summary.worstMs)}`],
        ['Frames > 16.7 / 33.3 / 50 ms', `${summary.over16_7} / ${summary.over33_3} / ${summary.over50}`],
        ['Frames since panel opened', t.frameCount],
        ['Skipped resume gaps', t.skippedGaps],
        ['Quality setting → effective', `${t.quality.setting ?? '—'} → ${t.quality.effective ?? '—'}`],
        ['DPR / render pixel ratio', `${t.quality.dpr} / ${t.quality.renderDpr ?? 'N/A'}`],
        ['Canvas size', t.quality.canvas ? `${t.quality.canvas.width} × ${t.quality.canvas.height}` : 'N/A'],
        ['Draw calls', t.renderer?.calls ?? 'N/A'],
        ['Triangles', t.renderer?.triangles ?? 'N/A'],
        ['Geometries / textures', t.renderer ? `${t.renderer.geometries ?? 'N/A'} / ${t.renderer.textures ?? 'N/A'}` : 'N/A'],
        ['JS heap', t.heap ? (t.heap.supported ? `${humanBytes(t.heap.usedBytes)} / limit ${humanBytes(t.heap.limitBytes)}` : 'N/A (not exposed by this browser)') : 'N/A (not exposed by this browser)'],
        ['1 s history points', t.history.length],
      ],
    ),
    '',
  );
  if (t.history.length > 0) {
    const tail = t.history.slice(-20);
    out.push(`Recent 1 s history (latest ${tail.length} of ${t.history.length}; full series in JSON):`, '');
    out.push(
      mdTable(
        ['Time', 'FPS', 'Avg ms', 'p95 ms', 'p99 ms', 'Heap MB', 'Draws', 'Tris'],
        tail.map((point) => [
          new Date(point.at).toISOString().slice(11, 19),
          fmtNumber(point.fps, 1),
          fmtNumber(point.avgMs, 1),
          fmtNumber(point.p95Ms, 1),
          fmtNumber(point.p99Ms, 1),
          point.heapMb === null ? 'N/A' : fmtNumber(point.heapMb, 1),
          point.drawCalls ?? 'N/A',
          point.triangles ?? 'N/A',
        ]),
      ),
      '',
    );
  }

  out.push('## Audio state', '');
  const a = report.audio;
  out.push(`- Engine snapshot available: ${humanBool(a.available)}`);
  const av = a.summary ?? {};
  const summaryRows: unknown[][] = [];
  for (const key of Object.keys(av)) {
    const value = av[key];
    if (value !== null && typeof value === 'object') summaryRows.push([key, JSON.stringify(value)]);
    else summaryRows.push([key, value]);
  }
  if (summaryRows.length > 0) out.push('', mdTable(['Field', 'Value'], summaryRows), '');
  out.push(`- Visibility: ${a.visibility.state} (hidden: ${humanBool(a.visibility.hidden)}, focus: ${humanBool(a.visibility.hasFocus)})`);
  if (a.visibility.events.length > 0) {
    out.push(`- Visibility/focus events: ${a.visibility.events.map((event) => `${new Date(event.at).toISOString().slice(11, 19)} ${event.kind}`).join(', ')}`);
  }
  out.push(`- ${a.note}`, '');

  out.push('## Audition and loop-test results', '');
  const au = report.audition;
  out.push(
    mdTable(
      ['Area', 'Attempts', 'OK', 'Failed', 'Last'],
      [
        ['Gaffer voice', au.voice.attempts, au.voice.ok, au.voice.failed, au.voice.last ? `${au.voice.last.id}${au.voice.last.take !== null && au.voice.last.take !== undefined ? ` take ${au.voice.last.take === 0 ? 'A' : 'B'}` : ''} → ${au.voice.last.ok ? 'ok' : `failed: ${au.voice.last.error ?? 'unknown'}`}` : '—'],
        ['Yard SFX', au.yard.attempts, au.yard.ok, au.yard.failed, au.yard.last ? `${au.yard.last.kind} ${au.yard.last.id} → ${au.yard.last.ok ? 'ok' : `failed: ${au.yard.last.error ?? 'unknown'}`}` : '—'],
        ['Music', au.music.attempts, au.music.ok, au.music.failed, au.music.last ? `${au.music.last.kind} ${au.music.last.id} → ${au.music.last.ok ? 'ok' : `failed: ${au.music.last.error ?? 'unknown'}`}` : '—'],
      ],
    ),
    '',
  );
  if (au.log.length > 0) {
    out.push(
      mdTable(
        ['Time', 'Kind', 'Id', 'Take', 'Result', 'Detail'],
        au.log.slice(-12).map((attempt) => [
          new Date(attempt.at).toISOString().slice(11, 19),
          attempt.kind,
          attempt.id,
          attempt.take === null || attempt.take === undefined ? '—' : attempt.take === 0 ? 'A' : 'B',
          attempt.ok ? 'ok' : 'FAILED',
          attempt.error ?? attempt.note ?? '',
        ]),
      ),
      '',
    );
  }
  const loopTest = au.music.loopTest;
  if (loopTest && loopTest.status !== 'idle') {
    out.push('### Music loop test', '');
    out.push(
      mdTable(
        ['Field', 'Value'],
        [
          ['Status', loopTest.status],
          ['Cue', loopTest.cue ?? '—'],
          ['Target loops', loopTest.targetLoops],
          ['Loops observed start → end', `${loopTest.loopsObservedStart ?? 'N/A'} → ${loopTest.loopsObservedEnd ?? 'N/A'}`],
          ['Loops completed', loopTest.loopsCompleted ?? 'N/A'],
          ['Loop start → end (s)', `${loopTest.loopStartSec ?? 'N/A'} → ${loopTest.loopEndSec ?? 'N/A'}`],
          ['Position start → end (s)', `${loopTest.positionStartSec ?? 'N/A'} → ${loopTest.positionEndSec ?? 'N/A'}`],
          ['Elapsed', fmtDuration(loopTest.elapsedMs)],
          ['Seam mode / crossfade', `${loopTest.seamMode ?? 'not exposed'} / ${loopTest.seamCrossfadeMs ?? 'not exposed'} ms`],
          ['Position / loop-count source', `${loopTest.positionSource} / ${loopTest.loopCountSource}`],
          ['Error', loopTest.error ?? '—'],
        ],
      ),
      '',
    );
  }

  out.push('## Soak sessions', '');
  if (!report.soak.active && report.soak.sessions.length === 0) {
    out.push('No soak sessions recorded in this panel session.', '');
  } else {
    if (report.soak.active) {
      out.push('### Active soak', '', ...soakSummaryLines(report.soak.active), '');
    }
    report.soak.sessions.forEach((session, index) => {
      out.push(`### Session ${index + 1}: ${session.id}`, '', ...soakSummaryLines(session), '');
    });
  }

  out.push('## Vehicles', '');
  const v = report.vehicles;
  out.push(`- Catalog: ${v.total} showroom vehicles, ${v.glbCount} mapped to supplied GLBs; procedural-only: ${v.proceduralOnly.join(', ') || 'none'}`);
  out.push(`- Active showroom: ${v.activeShowroom ? JSON.stringify(v.activeShowroom) : 'not open'}`);
  out.push(`- Career fleet state: ${v.career ? JSON.stringify(v.career) : 'not available'}`);
  out.push(`- Fleet fit reports: ${v.fleetFit ? 'present (see JSON)' : 'no fit API present in this build'} — ${v.fitNote}`);
  out.push('');
  out.push(
    mdTable(
      ['Badge', 'Vehicle', 'Group', 'Fleet', 'Triangles', 'Status', 'Active'],
      v.rows.map((row) => [row.badge, row.name, row.group, row.fleet ?? 'procedural', row.triangles ?? '—', row.statusLabel, row.activeShowroom ? 'yes' : '']),
    ),
    '',
  );

  out.push('## Notes and limits', '');
  for (const note of report.notes) out.push(`- ${note}`);
  out.push('');
  return out.join('\n');
}

/** Export a compact text summary (Markdown without the table formatting). */
export function reportToText(report: DiagnosticsReport): string {
  return reportToMarkdown(report)
    .replace(/\|/g, ' ')
    .replace(/^#+\s*/gm, '')
    .replace(/^---[\s|:-]*$/gm, '')
    .replace(/\n{3,}/g, '\n\n');
}

/** Filename stem, e.g. `loadout-diagnostics-2026-12-21T06-55-00`. */
export function reportFileStem(report: DiagnosticsReport): string {
  return `loadout-diagnostics-${report.generatedAt.replace(/[:.]/g, '-').replace(/Z$/, 'Z')}`;
}

/** Small helper used in the report notes: current time in a readable clock form. */
export function reportGeneratedClock(report: DiagnosticsReport): string {
  return fmtClock(Date.parse(report.generatedAt) || 0);
}
