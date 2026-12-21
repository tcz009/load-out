/**
 * LOAD OUT — developer diagnostics panel (lazy chunk).
 *
 * Mounted from src/main.ts only when diagnostics is enabled (`?diag=1`, the
 * 7-tap version gesture, or `?diag=1&soak=<seconds>`). Normal players never
 * import or execute this module and see no extra DOM.
 *
 * The panel is a full-screen, safe-area-aware, touch-first overlay above the
 * game. Everything lives under `#loadout-diag`; the game UI is made inert while
 * open and gameplay is paused (or its overlay's pause flag set) and resumed when
 * the panel closes. Nothing is uploaded anywhere: reports are built locally.
 */

import './diagnostics.css';
import {
  CATALOG_COUNTS,
  GAFFER_CUES,
  MUSIC_TRACKS,
  SHOWROOM_GROUPS,
  VEHICLE_GROUP_LABELS,
  YARD_GROUPS_FOR_UI,
  YARD_GROUP_LABELS,
  YARD_GROUP_NOTES,
  YARD_SOUNDS,
  buildVehicleRows,
  careerShowroomVehicleId,
  gafferCategories,
  yardSoundsByGroup,
  type GafferCueInfo,
  type MusicTrackInfo,
  type YardGroup,
  type YardSoundInfo,
} from './catalog';
import {
  escapeHtml,
  fmtBytes,
  fmtClock,
  fmtDuration,
  fmtFps,
  fmtMegabytes,
  fmtMs,
  fmtNumber,
  fmtPercent,
  isoAfter,
  round,
  shorten,
} from './format';
import {
  BoundedRing,
  EMPTY_FRAME_STATS,
  FRAME_RING_CAPACITY,
  FRAME_WINDOW_MS,
  FrameTelemetry,
  type FrameStats,
  type TelemetryHistoryPoint,
} from './telemetry';
import {
  DEBUG_SOAK_MAX_SECONDS,
  DEBUG_SOAK_MIN_SECONDS,
  SOAK_SAMPLE_CAPACITY,
  SOAK_SCENARIOS,
  STANDARD_SOAK_MINUTES,
  SoakRun,
  resolveSoakPlan,
  soakScenarioLabel,
  summarizeSoakSamples,
  type ResolvedSoakPlan,
  type SoakSample,
  type SoakScenario,
  type SoakSession,
  type SoakStatus,
  type SoakSummary,
  type SoakWakeLockInfo,
} from './soak';
import {
  REPORT_SCHEMA,
  buildDiagnosticsReport,
  reportFileStem,
  reportToJson,
  reportToMarkdown,
  reportToText,
  type AuditionAttempt,
  type DiagnosticsReport,
  type MusicLoopTestResult,
  type ReportSections,
} from './report';
import {
  asRecord,
  closeAllOverlays,
  closeVehicleStudio as runtimeCloseVehicleStudio,
  ensureVehicleStudio,
  errorMessage,
  getApp,
  getAudio,
  isForkliftPlaying,
  launchSoakScenario,
  leaveSoakScenario,
  pauseForDiagnostics,
  probeFleetFit,
  readAppDebug,
  readAudioDebug,
  readEnvironment,
  readGpu,
  readHeap,
  readHeapMb,
  readModalKind,
  readPlay,
  readQuality,
  readRendererSnapshot,
  readSaveSnapshot,
  readScreen,
  readVehiclesState,
  readVoicePlayback,
  rearmSoakAfterVisibility,
  restoreSoakStorage,
  resumeFromDiagnostics,
  snapshotSoakStorage,
  waitFor,
  type AnyRecord,
  type PauseTicket,
  type RuntimeApp,
  type RuntimeYardLoop,
  type StorageSnapshot,
} from './runtime';
import { BUILD } from './build-info';

export type DiagTab = 'telemetry' | 'audio' | 'gaffer' | 'sfx' | 'music' | 'vehicles' | 'soak' | 'report';

const TAB_ORDER: readonly DiagTab[] = ['telemetry', 'audio', 'gaffer', 'sfx', 'music', 'vehicles', 'soak', 'report'];
const TAB_LABELS: Record<DiagTab, string> = {
  telemetry: 'Telemetry',
  audio: 'Audio',
  gaffer: 'Gaffer',
  sfx: 'SFX',
  music: 'Music',
  vehicles: 'Vehicles',
  soak: 'Soak',
  report: 'Report',
};

const HISTORY_CAPACITY = 900;
const AUDIO_EVENT_CAPACITY = 60;
const AUDITION_LOG_CAPACITY = 24;
const MAX_GAFFER_ROWS = 100;
const MAX_SFX_ROWS = 64;
const MAX_VEHICLE_ROWS = 25;
const YARD_LOOP_FADE = 0.08;

export interface DiagnosticsOptions {
  /** Open immediately on mount (the `?diag=1` behaviour). */
  autoOpen?: boolean;
  /** Debug-only short soak in seconds (from `?diag=1&soak=5`), auto-started after mount. */
  autoSoakSeconds?: number | null;
  /** Default scenario for the auto soak. */
  autoSoakScenario?: SoakScenario;
}

export interface DiagnosticsState {
  enabled: true;
  open: boolean;
  activeTab: DiagTab;
  version: string;
  pausedForDiagnostics: PauseTicket['mode'];
  studioOpenedByDiag: boolean;
  soak: {
    active: boolean;
    starting: boolean;
    finishing: boolean;
    id: string | null;
    status: SoakStatus | null;
    scenario: SoakScenario | null;
    debug: boolean | null;
    elapsedMs: number | null;
    remainingMs: number | null;
    samples: number;
    wakeLock: SoakWakeLockInfo['status'] | null;
  };
  telemetry: { frames: number; samples: number; fps: number; avgMs: number; p95Ms: number; p99Ms: number; onePercentLowFps: number; historyPoints: number };
  audio: { available: boolean; contextState: string | null; unlocked: boolean | null; hidden: boolean | null };
  musicLoopTest: MusicLoopTestStatus;
  soakSessions: number;
  lastSoakSession: { id: string; status: SoakStatus; avgFps: number | null } | null;
  vehicleCounts: { total: number; glb: number; proceduralOnly: number };
  fitRows: number;
}

type MusicLoopTestStatus = MusicLoopTestResult['status'];

export interface DiagnosticsApi {
  readonly enabled: true;
  readonly version: string;
  open(): Promise<void>;
  close(): Promise<void>;
  toggle(): Promise<void>;
  state(): DiagnosticsState;
  getState(): DiagnosticsState;
  setTab(tab: DiagTab): boolean;
  startSoak(options?: { minutes?: number; seconds?: number; scenario?: SoakScenario }): Promise<{ ok: boolean; error?: string; id?: string }>;
  stopSoak(): Promise<{ ok: boolean; error?: string }>;
  exportReport(format?: 'json'): DiagnosticsReport;
  exportReport(format: 'markdown' | 'text'): string;
  downloadReport(format?: 'json' | 'markdown'): Promise<{ ok: boolean; filename?: string; error?: string }>;
  getTelemetry(): { stats: FrameStats; frameCount: number; skippedGaps: number; history: TelemetryHistoryPoint[] };
  getSoakState(): DiagnosticsState['soak'] & { scenarioLabel: string | null; lastSessionId: string | null };
  getSessions(): SoakSession[];
  getAudioSnapshot(): AnyRecord | null;
  getMusicLoopTest(): MusicLoopTestResult;
  auditionGaffer(event: string, take?: 0 | 1): Promise<{ ok: boolean; error?: string }>;
  stopVoice(): Promise<void>;
  auditionYard(id: string, options?: { volume?: number; rate?: number }): Promise<{ ok: boolean; error?: string }>;
  playMusic(cue: 'menu' | 'loading' | 'timed'): Promise<{ ok: boolean; error?: string }>;
  stopMusic(): Promise<{ ok: boolean; error?: string }>;
  runMusicLoopTest(cue?: 'menu' | 'loading' | 'timed'): Promise<MusicLoopTestResult>;
  openVehicleStudio(vehicleId?: string): Promise<{ ok: boolean; error?: string }>;
  closeVehicleStudio(): Promise<void>;
  refreshFitReports(): Promise<void>;
}

declare global {
  interface Window {
    __loadoutDiag?: DiagnosticsApi;
  }
}

// ---------------------------------------------------------------------------
// Small pure-ish display helpers
// ---------------------------------------------------------------------------

function valueText(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : 'N/A';
  if (typeof value === 'string') return value.length > 0 ? value : '—';
  if (Array.isArray(value)) return value.length ? value.map((item) => valueText(item)).join(', ') : 'none';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '[object]';
    }
  }
  return String(value);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function boolOrNull(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function toneFor(value: unknown): 'good' | 'warn' | 'bad' | 'muted' {
  if (value === 'granted' || value === 'completed' || value === 'cached' || value === 'glb' || value === 'running') return 'good';
  if (value === 'pending' || value === 'loading' || value === 'warmup' || value === 'requested' || value === 'stopped' || value === 'released') return 'warn';
  if (value === 'failed' || value === 'denied' || value === 'fallback' || value === 'error') return 'bad';
  return 'muted';
}

function emptySummary(): SoakSummary {
  return summarizeSoakSamples([]);
}

function nowIso(): string {
  try {
    return new Date().toISOString();
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Panel controller
// ---------------------------------------------------------------------------

export class DiagnosticsPanel {
  private readonly app: RuntimeApp | null;
  private readonly root: HTMLDivElement;
  private readonly bodyEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly autoOpen: boolean;
  private readonly autoSoakSeconds: number | null;
  private autoSoakScenario: SoakScenario;
  private autoSoakStarted = false;

  private open_ = false;
  private activeTab: DiagTab = 'telemetry';
  private mounted = true;
  private closedForever = false;

  // Runtime diagnostics state
  private readonly telemetry = new FrameTelemetry(FRAME_RING_CAPACITY);
  private readonly history = new BoundedRing<TelemetryHistoryPoint>(HISTORY_CAPACITY);
  private rafHandle = 0;
  private lastRafAt = 0;
  private uiInterval: ReturnType<typeof setInterval> | null = null;
  private lastHistoryAt = 0;
  private env = readEnvironment();
  private gpu = readGpu(null);
  private mountTime = Date.now();
  private openedAt: number | null = null;
  private pausedTicket: PauseTicket = { mode: 'none', screenAtOpen: null, note: 'not opened yet' };
  private previousInert: boolean | null = null;
  private previousActiveElement: HTMLElement | null = null;
  private audioEvents: { at: number; kind: string }[] = [];
  private audioUnlockedByPanel = false;

  // Gaffer audition
  private gafferQuery = '';
  private gafferCategory = 'all';
  private gafferOptional: 'all' | 'required' | 'optional' = 'all';
  private voiceError: string | null = null;
  private lastVoiceNote: string | null = null;
  private voicePendingKey: string | null = null;

  // SFX audition
  private sfxQuery = '';
  private sfxGroup: YardGroup | 'all' = 'all';
  private sfxVolume = 1;
  private sfxRate = 1;
  private sfxLoops = new Map<string, { handle: RuntimeYardLoop; startedAt: number }>();
  private sfxLast: { kind: string; id: string; ok: boolean; error: string | null; at: number } | null = null;
  private sfxError: string | null = null;

  // Music
  private musicQuery: 'menu' | 'loading' | 'timed' = 'menu';
  private musicSelected: 'menu' | 'loading' | 'timed' = 'menu';
  private originalMusicCue: 'menu' | 'loading' | 'timed' | null = null;
  private musicBusMuted = false;
  private musicBusSavedGain: number | null = null;
  /** Cue the panel switched to for audition; null when the game owns the music cue. */
  private musicAuditionCue: 'menu' | 'loading' | 'timed' | null = null;
  private musicLoopPrevCue: 'menu' | 'loading' | 'timed' | null = null;
  private musicStoppedByPanel = false;
  private musicLast: { kind: string; id: string; ok: boolean; error: string | null; at: number } | null = null;
  private musicLoopTest: MusicLoopTestResult = emptyMusicLoopTest();
  private musicLoopToken = 0;
  private musicLoopStartedAt = 0;
  private musicLoopBusy = false;

  // Vehicles
  private vehicleQuery = '';
  private vehicleGroup: string = 'all';
  private openedStudioByDiag = false;
  private vehicleBusy = false;
  private vehicleMessage: { kind: 'ok' | 'error' | 'info'; text: string } | null = null;
  private fitStaticRows: AnyRecord[] | null = null;
  private fitRuntimeRows: AnyRecord[] = [];
  private fitSources: string[] = [];
  private fitNote = '';
  private fitLoading = false;
  private lastFitRefreshAt = 0;

  // Soak
  private soakScenario: SoakScenario = 'career-job001';
  private soakRun: SoakRun | null = null;
  private soakStarting = false;
  private soakFinalizing = false;
  private soakStorage: { storage: StorageSnapshot; beforeSaveRaw: string | null } | null = null;
  private soakSessions: SoakSession[] = [];
  private lastSoakSession: SoakSession | null = null;
  private soakError: string | null = null;
  private soakWakeLock: { sentinel: AnyRecord | null; info: SoakWakeLockInfo } = {
    sentinel: null,
    info: { supported: false, status: 'not-requested', error: null },
  };
  private soakBusyToken = 0;

  // Audition bookkeeping
  private auditionLog: AuditionAttempt[] = [];
  private auditionStats = {
    voice: { attempts: 0, ok: 0, failed: 0 },
    yard: { attempts: 0, ok: 0, failed: 0 },
    music: { attempts: 0, ok: 0, failed: 0 },
  };

  // Misc UI
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private reportPreviewAt = 0;

  constructor(app: RuntimeApp | null, options: DiagnosticsOptions = {}) {
    this.app = app ?? getApp();
    this.autoOpen = options.autoOpen !== false;
    this.autoSoakSeconds = typeof options.autoSoakSeconds === 'number' ? options.autoSoakSeconds : null;
    this.autoSoakScenario = options.autoSoakScenario ?? 'career-job001';
    this.soakScenario = this.autoSoakScenario;

    this.root = document.createElement('div');
    this.root.id = 'loadout-diag';
    this.root.className = 'diag-root';
    this.root.hidden = true;
    this.root.dataset.diagRoot = 'true';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'diag-title');
    this.root.innerHTML = this.shellHtml();
    document.body.appendChild(this.root);
    const body = this.root.querySelector<HTMLElement>('[data-diag-ref="body"]');
    const toast = this.root.querySelector<HTMLElement>('[data-diag-ref="toast"]');
    if (!body || !toast) throw new Error('Diagnostics shell failed to build');
    this.bodyEl = body;
    this.toastEl = toast;

    this.root.addEventListener('click', this.onRootClick);
    this.root.addEventListener('input', this.onRootInput);
    this.root.addEventListener('change', this.onRootInput);
    window.addEventListener('keydown', this.onWindowKeydown, true);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('focus', this.onWindowFocus);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
    this.audioEvents.push({ at: Date.now(), kind: `panel mounted · ${document.visibilityState}` });

    this.gpu = readGpu(this.app);
    this.originalMusicCue = this.currentMusicCue();
    this.musicSelected = this.originalMusicCue ?? 'menu';
    this.musicQuery = this.musicSelected;

    this.startFrameLoop();
    this.uiInterval = setInterval(() => this.onUiTick(), 250);
    // Preload the fleet-fit plan so a report exported from any tab includes fit rows.
    void this.refreshFitReports(false).catch(() => undefined);
  }

  // ------------------------------------------------------------------ shell

  private shellHtml(): string {
    const tabs = TAB_ORDER.map(
      (id) =>
        `<button type="button" class="diag-tab" role="tab" id="diag-tab-${id}" data-diag-action="tab" data-tab="${id}" aria-selected="${id === 'telemetry'}" aria-controls="diag-panel-${id}" tabindex="${id === 'telemetry' ? 0 : -1}"><span class="diag-tab-dot" aria-hidden="true"></span>${TAB_LABELS[id]}</button>`,
    ).join('');
    return `
      <div class="diag-shell">
        <header class="diag-header">
          <div class="diag-brand">
            <span class="diag-eyebrow">LOAD OUT · DEVICE DIAGNOSTICS · DEV ONLY</span>
            <h1 class="diag-title" id="diag-title">Diagnostics <span class="diag-ver" data-diag-ref="head-version">v—</span></h1>
          </div>
          <div class="diag-header-meta" aria-hidden="true">
            <span class="diag-head-chip" data-diag-ref="head-screen">—</span>
            <span class="diag-head-chip" data-diag-ref="head-fps" data-live="true">-- fps</span>
            <span class="diag-head-chip" data-diag-ref="head-dpr">DPR —</span>
          </div>
          <button type="button" class="diag-close" data-diag-action="close" aria-label="Close diagnostics and return to the game"><span aria-hidden="true">✕</span> Close</button>
        </header>
        <nav class="diag-tabs" role="tablist" aria-label="Diagnostics sections">${tabs}</nav>
        <div class="diag-livebar" data-diag-ref="livebar" data-state="idle" role="status" aria-live="polite">
          <span class="diag-livebar-dot" aria-hidden="true"></span>
          <span class="diag-livebar-text" data-diag-ref="livebar-text">Menu · nothing paused</span>
          <span class="diag-livebar-tag">No upload</span>
        </div>
        <main class="diag-body" data-diag-ref="body"></main>
        <footer class="diag-footer">
          <span class="diag-footer-text" data-diag-ref="footer-text">Local only · no network upload · ?diag=1</span>
          <button type="button" class="diag-close" data-diag-action="close" aria-label="Close diagnostics and resume the game"><span aria-hidden="true">✕</span> Close &amp; resume</button>
        </footer>
        <div class="diag-toast" data-diag-ref="toast" role="status" aria-live="polite"></div>
      </div>`;
  }

  // --------------------------------------------------------------- DOM helpers

  private ref<T extends HTMLElement = HTMLElement>(name: string): T | null {
    return this.root.querySelector<T>(`[data-diag-ref="${name}"]`);
  }

  private setText(name: string, text: string): void {
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-diag-ref="${name}"]`)) {
      if (el.textContent !== text) el.textContent = text;
    }
  }

  private setHtml(name: string, html: string): void {
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-diag-ref="${name}"]`)) {
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  }

  private setTone(refName: string, tone: 'good' | 'warn' | 'bad' | 'muted' | 'cyan' | null, statSelector = '.diag-stat, .diag-veh-state, .diag-stat-value, dd'): void {
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-diag-ref="${refName}"]`)) {
      const host = el.closest<HTMLElement>(statSelector);
      if (host) {
        if (tone === null) delete host.dataset.tone;
        else host.dataset.tone = tone;
      }
    }
  }

  private setBanner(name: string, kind: 'info' | 'ok' | 'warn' | 'error' | null, text = ''): void {
    const el = this.ref(name);
    if (!el) return;
    if (!kind || !text) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.dataset.kind = kind === 'warn' ? 'info' : kind;
    el.textContent = text;
  }

  private toast(text: string, kind: 'ok' | 'error' | 'info' = 'info', ms = 3200): void {
    this.toastEl.textContent = text;
    this.toastEl.dataset.kind = kind;
    this.toastEl.dataset.show = 'true';
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.dataset.show = 'false';
    }, ms);
  }

  // -------------------------------------------------------------- open / close

  async open(): Promise<void> {
    if (!this.mounted || this.open_) return;
    this.open_ = true;
    this.openedAt = Date.now();
    this.previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.pausedTicket = pauseForDiagnostics(this.app);
    this.previousInert = this.app ? Boolean((this.app as AnyRecord).inert) : null;
    try {
      if (this.app) (this.app as AnyRecord).inert = true;
    } catch {
      // ignore
    }
    document.documentElement.classList.add('diag-open');
    this.root.hidden = false;
    this.env = readEnvironment();
    if (!this.gpu.available) this.gpu = readGpu(this.app);
    this.originalMusicCue = this.currentMusicCue() ?? this.originalMusicCue;
    this.musicSelected = this.currentMusicCue() ?? this.musicSelected;
    this.musicAuditionCue = null;
    this.audioEvents.push({ at: Date.now(), kind: `panel opened (${this.pausedTicket.mode === 'none' ? 'no pause needed' : this.pausedTicket.note})` });
    this.lastHistoryAt = 0;
    this.renderActiveTab(false);
    this.refreshHeader();
    this.updateLivebar();
    this.lastRafAt = performance.now();
    // Focus the close button so Escape/Tab and screen readers land inside the dialog.
    const focusTarget = this.root.querySelector<HTMLElement>('.diag-header .diag-close') ?? this.root;
    try {
      focusTarget.focus({ preventScroll: true });
    } catch {
      // ignore
    }
    if (this.autoSoakSeconds !== null && !this.autoSoakStarted) {
      this.autoSoakStarted = true;
      void this.startSoak({ seconds: this.autoSoakSeconds, scenario: this.autoSoakScenario });
    }
  }

  async close(): Promise<void> {
    if (!this.open_) return;
    // Leaving the panel always finishes any active soak / loop test / audition cleanly.
    if (this.soakRun?.active || this.soakStarting) {
      await this.stopSoak('panel-closed');
      if (this.soakStarting) await waitFor(() => !this.soakStarting, 13_000);
    }
    this.stopLoopTest('panel-closed');
    await this.stopAllSfxLoops();
    this.stopVoiceAudition(false);
    // Un-mute a fallback music-bus mute, then restore the pre-audition game cue only
    // if the panel was the thing that changed it (the game may have re-cued for a soak/studio).
    this.restoreMusicBus();
    try {
      const current = this.currentMusicCue();
      if (this.musicStoppedByPanel && this.originalMusicCue) {
        // setMusicCue(same cue) restarts a stopped music source in the engine.
        getAudio(this.app)?.setMusicCue?.(this.originalMusicCue);
      } else if (
        this.musicAuditionCue &&
        current === this.musicAuditionCue &&
        this.originalMusicCue &&
        this.originalMusicCue !== current
      ) {
        getAudio(this.app)?.setMusicCue?.(this.originalMusicCue);
      }
    } catch {
      // ignore
    }
    this.musicAuditionCue = null;
    this.musicStoppedByPanel = false;
    // Close a studio this panel opened; leave a studio the user opened themselves.
    if (this.openedStudioByDiag && this.app && this.app.showroom) {
      await runtimeCloseVehicleStudio(this.app);
      this.openedStudioByDiag = false;
    }
    this.root.hidden = true;
    document.documentElement.classList.remove('diag-open');
    try {
      if (this.app && this.previousInert !== null) (this.app as AnyRecord).inert = this.previousInert;
    } catch {
      // ignore
    }
    const resumed = this.app ? resumeFromDiagnostics(this.app, this.pausedTicket) : false;
    this.pausedTicket = { mode: 'none', screenAtOpen: readScreen(this.app), note: 'closed' };
    this.audioEvents.push({ at: Date.now(), kind: `panel closed (${resumed ? 'gameplay resumed' : 'nothing to resume'})` });
    this.open_ = false;
    this.refreshHeader();
    const restore = this.previousActiveElement;
    this.previousActiveElement = null;
    try {
      if (restore && restore.isConnected) restore.focus({ preventScroll: true });
      else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } catch {
      // ignore
    }
  }

  async toggle(): Promise<void> {
    if (this.open_) await this.close();
    else await this.open();
  }

  private currentMusicCue(): 'menu' | 'loading' | 'timed' | null {
    try {
      const audio = getAudio(this.app);
      const cue = audio?.getMusicCue?.() ?? readAudioDebug(this.app)?.music?.requestedCue;
      return cue === 'menu' || cue === 'loading' || cue === 'timed' ? cue : null;
    } catch {
      return null;
    }
  }

  // ------------------------------------------------------------------- events

  private onRootClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    const trigger = target?.closest<HTMLElement>('[data-diag-action]');
    if (!trigger || !this.root.contains(trigger)) return;
    if (trigger instanceof HTMLButtonElement && trigger.disabled) return;
    const action = trigger.dataset.diagAction ?? '';
    event.preventDefault();
    this.handleAction(action, trigger, event);
  };

  private onRootInput = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const name = target.dataset.diagInput;
    if (!name) return;
    const input = target as HTMLInputElement;
    switch (name) {
      case 'gaffer-search':
        this.gafferQuery = input.value;
        this.renderGafferList();
        break;
      case 'gaffer-optional':
        this.gafferOptional = input.value === 'required' || input.value === 'optional' ? input.value : 'all';
        this.renderGafferList();
        break;
      case 'sfx-search':
        this.sfxQuery = input.value;
        this.renderSfxList();
        break;
      case 'sfx-volume':
        this.sfxVolume = this.clampRange(Number(input.value), 0.2, 2, 1);
        this.applySfxLoopParams();
        this.setText('sfx-volume-out', `${this.sfxVolume.toFixed(2)}×`);
        break;
      case 'sfx-rate':
        this.sfxRate = this.clampRange(Number(input.value), 0.65, 1.5, 1);
        this.applySfxLoopParams();
        this.setText('sfx-rate-out', `${this.sfxRate.toFixed(2)}×`);
        break;
      case 'veh-search':
        this.vehicleQuery = input.value;
        this.renderVehicleList();
        break;
      case 'soak-scenario':
        this.soakScenario = input.value === 'forklift-shift01' ? 'forklift-shift01' : 'career-job001';
        this.updateSoakRefs();
        break;
      default:
        break;
    }
  };

  private clampRange(value: number, min: number, max: number, fallback: number): number {
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, value));
  }

  /**
   * Capture-phase key handler: the panel sits above the game, so game shortcuts
   * (R, T, H, Enter, Escape, …) must not fire while typing in a diagnostics
   * input. Browser defaults (typing, Tab, Cmd+R) still work.
   */
  private onWindowKeydown = (event: KeyboardEvent): void => {
    if (!this.open_) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      void this.close();
      return;
    }
    if (event.key === 'Tab') {
      // Simple focus trap across the panel's visible controls.
      const focusables = Array.from(
        this.root.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.offsetParent !== null && !el.hidden && el.getAttribute('aria-hidden') !== 'true');
      if (focusables.length > 0) {
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const index = active ? focusables.indexOf(active) : -1;
        if (event.shiftKey && index <= 0) {
          event.preventDefault();
          focusables[focusables.length - 1]?.focus();
        } else if (!event.shiftKey && (index === -1 || index === focusables.length - 1)) {
          event.preventDefault();
          focusables[0]?.focus();
        }
      }
    }
    // Stop the game's window keydown listeners (bubble phase) from seeing the key.
    event.stopImmediatePropagation();
  };

  private onVisibilityChange = (): void => {
    const now = performance.now();
    if (document.hidden) {
      this.audioEvents.push({ at: Date.now(), kind: 'visibilitychange → hidden' });
      if (this.soakRun?.active) this.soakRun.noteHidden(now);
      if (this.musicLoopTest.status === 'running') {
        // Audio is interrupted while hidden; the loop test would read a frozen clock.
        this.stopLoopTest('page hidden');
      }
    } else {
      this.audioEvents.push({ at: Date.now(), kind: 'visibilitychange → visible' });
      this.lastRafAt = now;
      if (this.soakRun?.active) {
        const run = this.soakRun;
        run.noteVisible(now);
        const rearm = rearmSoakAfterVisibility(this.app ?? {}, run.plan.scenario);
        run.rearm = rearm;
        run.note(`visibility return: ${rearm}`);
        if (this.soakRun === run) void this.requestWakeLock(run);
      }
    }
    this.trimAudioEvents();
    this.refreshActiveUi();
  };

  private onWindowFocus = (): void => {
    this.audioEvents.push({ at: Date.now(), kind: 'window focus' });
    this.trimAudioEvents();
  };

  private onWindowBlur = (): void => {
    this.audioEvents.push({ at: Date.now(), kind: 'window blur' });
    this.trimAudioEvents();
  };

  private onPageHide = (): void => {
    this.audioEvents.push({ at: Date.now(), kind: 'pagehide' });
    void this.releaseWakeLock();
  };

  private onPageShow = (): void => {
    this.audioEvents.push({ at: Date.now(), kind: 'pageshow' });
    this.lastRafAt = performance.now();
  };

  private trimAudioEvents(): void {
    while (this.audioEvents.length > AUDIO_EVENT_CAPACITY) this.audioEvents.shift();
  }

  private handleAction(action: string, el: HTMLElement, _event: MouseEvent): void {
    switch (action) {
      case 'close':
        void this.close();
        break;
      case 'tab':
        this.setTab((el.dataset.tab ?? 'telemetry') as DiagTab);
        break;
      case 'audio-unlock':
        void this.unlockAudioFromPanel();
        break;
      case 'audio-refresh':
        this.refreshActiveUi();
        this.toast('Audio snapshot refreshed', 'info', 1400);
        break;
      case 'audio-copy':
        void this.copyText(JSON.stringify(readAudioDebug(this.app) ?? {}, null, 2), 'Audio debug JSON copied');
        break;
      case 'gaffer-play':
        void this.auditionGaffer(el.dataset.event ?? '', el.dataset.take === '1' ? 1 : 0);
        break;
      case 'gaffer-stop':
        this.stopVoiceAudition();
        break;
      case 'gaffer-category':
        this.gafferCategory = el.dataset.category ?? 'all';
        this.updateGafferChips();
        this.renderGafferList();
        break;
      case 'sfx-play':
        void this.auditionYard(el.dataset.id ?? '');
        break;
      case 'sfx-loop':
        void this.startSfxLoop(el.dataset.id ?? '');
        break;
      case 'sfx-loop-stop':
        this.stopSfxLoop(el.dataset.id ?? '', true);
        break;
      case 'sfx-stop-all':
        void this.stopAllSfxLoops(true);
        break;
      case 'sfx-group':
        this.sfxGroup = (el.dataset.group as YardGroup | 'all') || 'all';
        this.updateSfxGroupChips();
        this.renderSfxList();
        break;
      case 'music-play':
        void this.playMusic((el.dataset.cue ?? 'menu') as 'menu' | 'loading' | 'timed');
        break;
      case 'music-stop':
        void this.stopMusic();
        break;
      case 'music-loop-test':
        void this.runMusicLoopTest();
        break;
      case 'music-restore':
        void this.restoreGameMusic();
        break;
      case 'vehicle-select':
        void this.openVehicleStudio(el.dataset.vehicleId ?? undefined);
        break;
      case 'vehicle-open-studio':
        void this.openVehicleStudio();
        break;
      case 'vehicle-close-studio':
        void this.closeStudioFromPanel();
        break;
      case 'vehicle-refresh':
        void this.refreshFitReports(true);
        this.refreshActiveUi();
        break;
      case 'veh-group':
        this.vehicleGroup = el.dataset.group ?? 'all';
        this.updateVehicleChips();
        this.renderVehicleList();
        break;
      case 'soak-start':
        void this.startSoak({ minutes: Number(el.dataset.minutes ?? '10') });
        break;
      case 'soak-stop':
        void this.stopSoak('user');
        break;
      case 'soak-park-home':
        void this.parkShiftForSoak();
        break;
      case 'report-download':
        void this.downloadReport((el.dataset.format ?? 'json') as 'json' | 'markdown');
        break;
      case 'report-copy':
        void this.copyReportJson();
        break;
      case 'report-refresh':
        this.updateReportPreview();
        this.toast('Report preview refreshed', 'info', 1400);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------ tabs + rendering

  setTab(tab: DiagTab): boolean {
    if (!TAB_ORDER.includes(tab)) return false;
    if (tab === this.activeTab && this.bodyEl.childElementCount > 0) {
      this.refreshActiveUi();
      return true;
    }
    this.activeTab = tab;
    for (const button of this.root.querySelectorAll<HTMLElement>('[data-diag-action="tab"]')) {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', selected ? 'true' : 'false');
      button.tabIndex = selected ? 0 : -1;
    }
    this.renderActiveTab(false);
    this.refreshHeader();
    this.refreshActiveUi();
    return true;
  }

  private renderActiveTab(preserveScroll: boolean): void {
    const scrollTop = preserveScroll ? this.bodyEl.scrollTop : 0;
    this.bodyEl.innerHTML = this.panelHtml(this.activeTab);
    this.bodyEl.scrollTop = scrollTop;
    if (this.activeTab === 'telemetry') this.drawGraph();
    if (this.activeTab === 'vehicles') {
      this.updateVehicleRowStates();
      void this.refreshFitReports(false);
    }
    if (this.activeTab === 'soak') this.updateSoakRefs();
    if (this.activeTab === 'report') this.updateReportPreview();
    if (this.activeTab === 'gaffer') this.updateGafferRefs();
    if (this.activeTab === 'music') this.updateMusicRefs();
    if (this.activeTab === 'sfx') this.updateSfxRefs();
    if (this.activeTab === 'audio') this.updateAudioRefs();
  }

  private panelHtml(tab: DiagTab): string {
    const inner = (() => {
      switch (tab) {
        case 'telemetry':
          return this.telemetryPanelHtml();
        case 'audio':
          return this.audioPanelHtml();
        case 'gaffer':
          return this.gafferPanelHtml();
        case 'sfx':
          return this.sfxPanelHtml();
        case 'music':
          return this.musicPanelHtml();
        case 'vehicles':
          return this.vehiclesPanelHtml();
        case 'soak':
          return this.soakPanelHtml();
        case 'report':
          return this.reportPanelHtml();
        default:
          return '';
      }
    })();
    return `<section class="diag-panel" id="diag-panel-${tab}" data-diag-panel="${tab}" role="tabpanel" aria-labelledby="diag-tab-${tab}">${inner}</section>`;
  }

  // ---------------------------------------------------------------- frame loop

  private startFrameLoop(): void {
    this.lastRafAt = performance.now();
    const tick = (now: number): void => {
      if (!this.mounted) return;
      const dt = now - this.lastRafAt;
      this.lastRafAt = now;
      if (document.visibilityState !== 'hidden') this.telemetry.record(dt, now);
      this.rafHandle = requestAnimationFrame(tick);
    };
    this.rafHandle = requestAnimationFrame(tick);
  }

  private frameStatsNow(): FrameStats {
    return this.telemetry.stats(performance.now(), FRAME_WINDOW_MS);
  }

  // ------------------------------------------------------------------ UI tick

  private onUiTick(): void {
    if (!this.mounted) return;
    const now = performance.now();
    this.sampleHistory(now);
    this.tickSoak(now);
    this.refreshHeader();
    this.updateLivebar();
    if (!this.open_) return;
    this.refreshActiveUi();
  }

  private sampleHistory(now: number): void {
    if (now - this.lastHistoryAt < 1000) return;
    this.lastHistoryAt = now;
    if (this.telemetry.totalFrames === 0) return;
    const oneSecond = this.telemetry.stats(now, 1100);
    const summary = this.telemetry.stats(now, FRAME_WINDOW_MS);
    const stats = oneSecond.samples > 0 ? oneSecond : summary;
    const renderer = readRendererSnapshot(this.app);
    this.history.push({
      at: Date.now(),
      fps: round(stats.avgFps, 2),
      avgMs: round(stats.avgMs, 2),
      p95Ms: round(stats.p95Ms, 2),
      p99Ms: round(stats.p99Ms, 2),
      frameCount: stats.samples,
      heapMb: readHeapMb() === null ? null : round(readHeapMb() ?? 0, 2),
      drawCalls: renderer?.calls ?? null,
      triangles: renderer?.triangles ?? null,
    });
  }

  private refreshHeader(): void {
    this.setText('head-version', `v${this.appVersion()}`);
    this.setText('head-screen', (readScreen(this.app) ?? 'unknown').toUpperCase());
    const stats = this.frameStatsNow();
    this.setText('head-fps', stats.samples ? `${fmtNumber(stats.avgFps, 0)} fps` : '-- fps');
    this.setText('head-dpr', `DPR ${fmtNumber(window.devicePixelRatio || 1, 1)}`);
  }

  private appVersion(): string {
    try {
      return typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  private updateLivebar(): void {
    const bar = this.ref('livebar');
    const text = this.ref('livebar-text');
    if (!bar || !text) return;
    let state: 'idle' | 'paused' | 'soak' = 'idle';
    let message = 'Menu · nothing paused';
    if (this.soakRun?.active) {
      state = 'soak';
      const run = this.soakRun;
      const remaining = fmtClock(run.remainingMs(performance.now()));
      message = `Soak ${run.status === 'warmup' ? 'warm-up' : 'running'} · ${run.plan.label} · ${remaining} left · closing stops it`;
    } else if (this.soakStarting || this.soakFinalizing) {
      state = 'soak';
      message = this.soakStarting ? 'Soak · preparing scenario…' : 'Soak · wrapping up and restoring saves…';
    } else if (this.openedStudioByDiag && this.app?.showroom) {
      state = 'idle';
      message = 'Vehicle Asset Studio open behind this panel · closes with diagnostics';
    } else if (this.pausedTicket.mode === 'session' && readScreen(this.app) === 'game') {
      state = 'paused';
      message = 'Shift paused and parked · resumes when you close diagnostics';
    } else if (this.pausedTicket.mode === 'forklift' && this.app?.forklift) {
      state = 'paused';
      message = 'Forklift Frenzy paused · resumes when you close diagnostics';
    } else if (readModalKind(this.app)) {
      state = 'paused';
      message = `Game dialog open behind panel (${readModalKind(this.app)}) · untouched`;
    } else if (readScreen(this.app) === 'game') {
      state = 'paused';
      message = 'Shift is already paused or finished · nothing to resume on close';
    } else if (readScreen(this.app) === 'home') {
      message = 'Home menu · nothing paused';
    } else {
      message = `${readScreen(this.app) ?? 'unknown'} screen · nothing paused`;
    }
    bar.dataset.state = state;
    if (text.textContent !== message) text.textContent = message;
    const footer = this.ref('footer-text');
    if (footer) footer.textContent = `Diagnostics ${BUILD.diagnosticsVersion} · local only · no network upload · ${this.pausedTicket.mode !== 'none' ? 'gameplay paused' : 'gameplay unaffected'}`;
  }

  private refreshActiveUi(): void {
    if (!this.open_) return;
    switch (this.activeTab) {
      case 'telemetry':
        this.updateTelemetryRefs();
        this.drawGraph();
        break;
      case 'audio':
        this.updateAudioRefs();
        break;
      case 'gaffer':
        this.updateGafferRefs();
        break;
      case 'sfx':
        this.updateSfxRefs();
        break;
      case 'music':
        this.updateMusicRefs();
        break;
      case 'vehicles':
        this.updateVehicleRefs();
        break;
      case 'soak':
        this.updateSoakRefs();
        break;
      case 'report':
        break;
      default:
        break;
    }
  }

  // =========================================================================
  // 1. LIVE TELEMETRY
  // =========================================================================

  private telemetryPanelHtml(): string {
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-fps-hero">
          <span class="diag-fps-hero-value" data-diag-ref="tel-fps">--</span>
          <span class="diag-fps-hero-unit">fps · rolling 60 s</span>
          <span class="diag-fps-hero-delta" data-diag-ref="tel-delta">waiting for frames…</span>
        </div>
        <div class="diag-graph-wrap" style="margin-top:10px">
          <canvas class="diag-graph-canvas" data-diag-ref="tel-graph" aria-label="Frame time over the last 60 seconds"></canvas>
          <div class="diag-graph-legend">
            <span><i class="diag-legend-line"></i>frame time</span>
            <span><i class="diag-legend-warn"></i>16.7 ms budget</span>
            <span><i class="diag-legend-bad"></i>33.3 ms</span>
            <span data-diag-ref="tel-graph-range">—</span>
          </div>
        </div>
      </div>
      <div class="diag-grid diag-grid--4">
        <div class="diag-stat"><span class="diag-stat-label">Average</span><span class="diag-stat-value" data-diag-ref="tel-avg">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">p95 frame</span><span class="diag-stat-value" data-diag-ref="tel-p95">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">p99 frame</span><span class="diag-stat-value" data-diag-ref="tel-p99">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">1% low</span><span class="diag-stat-value" data-diag-ref="tel-1pct">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">Frames in window</span><span class="diag-stat-value" data-diag-ref="tel-frames">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">Frames counted</span><span class="diag-stat-value" data-diag-ref="tel-total">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">Skipped gaps</span><span class="diag-stat-value" data-diag-ref="tel-gaps">--</span></div>
        <div class="diag-stat"><span class="diag-stat-label">Over 33.3 ms</span><span class="diag-stat-value" data-diag-ref="tel-long">--</span></div>
      </div>
      <div class="diag-grid diag-grid--2">
        <div class="diag-card diag-card--flat">
          <div class="diag-card-head"><h2 class="diag-h">Renderer</h2><span class="diag-h-note" data-diag-ref="tel-renderer-src">—</span></div>
          <dl class="diag-kv">
            <dt>draw calls</dt><dd data-diag-ref="tel-draws">—</dd>
            <dt>triangles</dt><dd data-diag-ref="tel-tris">—</dd>
            <dt>geometries</dt><dd data-diag-ref="tel-geos">—</dd>
            <dt>textures</dt><dd data-diag-ref="tel-textures">—</dd>
            <dt>programs</dt><dd data-diag-ref="tel-programs">—</dd>
            <dt>canvas</dt><dd data-diag-ref="tel-canvas">—</dd>
            <dt>JS heap</dt><dd data-diag-ref="tel-heap">—</dd>
            <dt>heap limit</dt><dd data-diag-ref="tel-heap-limit">—</dd>
          </dl>
        </div>
        <div class="diag-card diag-card--flat">
          <div class="diag-card-head"><h2 class="diag-h">Quality &amp; DPR</h2><span class="diag-h-note" data-diag-ref="tel-scene-mode">—</span></div>
          <dl class="diag-kv">
            <dt>quality setting</dt><dd data-diag-ref="tel-q-setting">—</dd>
            <dt>effective quality</dt><dd data-diag-ref="tel-q-effective">—</dd>
            <dt>auto phase</dt><dd data-diag-ref="tel-q-phase">—</dd>
            <dt>device DPR</dt><dd data-diag-ref="tel-dpr">—</dd>
            <dt>render DPR</dt><dd data-diag-ref="tel-render-dpr">—</dd>
            <dt>viewport</dt><dd data-diag-ref="tel-viewport">—</dd>
          </dl>
        </div>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">GPU</h2><span class="diag-h-note" data-diag-ref="tel-gpu-source">—</span></div>
        <dl class="diag-kv">
          <dt>renderer</dt><dd data-diag-ref="tel-gpu-renderer">—</dd>
          <dt>vendor</dt><dd data-diag-ref="tel-gpu-vendor">—</dd>
          <dt>WebGL version</dt><dd data-diag-ref="tel-gpu-version">—</dd>
        </dl>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">Device &amp; browser</h2><span class="diag-h-note" data-diag-ref="tel-device-badge">—</span></div>
        <dl class="diag-kv">
          <dt>platform</dt><dd data-diag-ref="tel-platform">—</dd>
          <dt>screen</dt><dd data-diag-ref="tel-screen">—</dd>
          <dt>CPU threads</dt><dd data-diag-ref="tel-cpu">—</dd>
          <dt>device memory</dt><dd data-diag-ref="tel-mem">—</dd>
          <dt>visibility / focus</dt><dd data-diag-ref="tel-vis">—</dd>
          <dt>online</dt><dd data-diag-ref="tel-online">—</dd>
          <dt>user agent</dt><dd data-diag-ref="tel-ua">—</dd>
        </dl>
      </div>
      <p class="diag-note">Measured by this panel's own <code>requestAnimationFrame</code> probe. A frame gap over 5 s (screen lock, tab switch, debugger) is counted as a skipped gap, not as a frame time. JS heap uses <code>performance.memory</code> (Chromium only); Safari / iOS shows N/A.</p>`;
  }

  private updateTelemetryRefs(): void {
    const now = performance.now();
    const stats = this.telemetry.stats(now, FRAME_WINDOW_MS);
    const has = stats.samples > 0;
    const renderer = readRendererSnapshot(this.app);
    const quality = readQuality(this.app);
    const heap = readHeap();
    this.setText('tel-fps', has ? fmtNumber(stats.avgFps, 1) : '--');
    this.setText('tel-delta', has ? `avg ${fmtMs(stats.avgMs)} · worst ${fmtMs(stats.worstMs)} · ${stats.samples} frames` : 'waiting for frames…');
    this.setText('tel-avg', has ? fmtMs(stats.avgMs) : '--');
    this.setText('tel-p95', has ? fmtMs(stats.p95Ms) : '--');
    this.setText('tel-p99', has ? fmtMs(stats.p99Ms) : '--');
    this.setText('tel-1pct', has ? fmtFps(stats.onePercentLowFps, 1) : '--');
    this.setText('tel-frames', String(stats.samples));
    this.setText('tel-total', String(this.telemetry.totalFrames));
    this.setText('tel-gaps', String(this.telemetry.skippedGaps));
    this.setText('tel-long', has ? `${stats.over33_3} · ${fmtPercent(stats.longFramePct)}` : '--');
    this.setText('tel-graph-range', has ? `${fmtDuration(stats.windowMs)} window · ${this.telemetry.size} retained` : 'waiting for frames');
    this.setTone('tel-avg', !has ? null : stats.avgMs > 33.3 ? 'bad' : stats.avgMs > 16.7 ? 'warn' : 'good');
    this.setTone('tel-p95', !has ? null : stats.p95Ms > 33.3 ? 'bad' : stats.p95Ms > 16.7 ? 'warn' : 'good');
    this.setTone('tel-p99', !has ? null : stats.p99Ms > 50 ? 'bad' : stats.p99Ms > 33.3 ? 'warn' : 'good');
    this.setTone('tel-1pct', !has ? null : stats.onePercentLowFps < 30 ? 'bad' : stats.onePercentLowFps < 50 ? 'warn' : 'good');
    this.setTone('tel-long', !has ? null : stats.over33_3 > 0 ? 'warn' : 'good');

    const activeOverlay = this.app?.showroom ? 'showroom' : this.app?.forklift ? 'forklift' : this.app?.truss ? 'truss' : null;
    this.setText('tel-renderer-src', activeOverlay ? `${activeOverlay} renderer` : 'main scene renderer');
    this.setText('tel-draws', renderer?.calls !== null && renderer?.calls !== undefined ? String(renderer.calls) : 'N/A');
    this.setText('tel-tris', renderer?.triangles !== null && renderer?.triangles !== undefined ? renderer.triangles.toLocaleString('en-GB') : 'N/A');
    this.setText('tel-geos', renderer?.geometries !== null && renderer?.geometries !== undefined ? String(renderer.geometries) : 'N/A');
    this.setText('tel-textures', renderer?.textures !== null && renderer?.textures !== undefined ? String(renderer.textures) : 'N/A');
    this.setText('tel-programs', renderer?.programs !== null && renderer?.programs !== undefined ? String(renderer.programs) : 'N/A');
    this.setText('tel-canvas', quality.canvas ? `${quality.canvas.width} × ${quality.canvas.height} px` : 'N/A');
    this.setText('tel-heap', heap.supported ? fmtMegabytes(heap.usedBytes) : 'N/A — Safari');
    this.setText('tel-heap-limit', heap.supported ? fmtMegabytes(heap.limitBytes) : 'N/A');
    const heapHost = this.ref('tel-heap')?.closest<HTMLElement>('.diag-kv')?.querySelectorAll('dd')[6] ?? null;
    if (heapHost) heapHost.dataset.tone = heap.supported ? '' : 'warn';

    this.setText('tel-scene-mode', activeOverlay ? `overlay: ${activeOverlay}` : `screen: ${readScreen(this.app) ?? '—'}`);
    this.setText('tel-q-setting', quality.setting ?? 'N/A');
    this.setText('tel-q-effective', quality.effective ?? 'N/A');
    this.setText('tel-q-phase', quality.autoPhase ?? 'manual / n-a');
    this.setText('tel-dpr', fmtNumber(quality.dpr, 2));
    this.setText('tel-render-dpr', quality.renderDpr !== null ? fmtNumber(quality.renderDpr, 2) : 'N/A');
    this.setText('tel-viewport', `${window.innerWidth} × ${window.innerHeight} css px`);

    this.setText('tel-gpu-source', this.gpu.available ? this.gpu.source : 'unavailable');
    this.setText('tel-gpu-renderer', this.gpu.renderer ?? 'N/A');
    this.setText('tel-gpu-vendor', this.gpu.vendor ?? 'N/A');
    this.setText('tel-gpu-version', this.gpu.version ?? 'N/A');

    this.setText('tel-device-badge', `${this.env.isIos ? 'iOS' : this.env.platform || 'device'}${this.env.isSafari ? ' · Safari' : ''}`);
    this.setText('tel-platform', `${this.env.platform || 'unknown'} · ${this.env.language || '—'} · ${this.env.timezone || '—'}`);
    this.setText('tel-screen', `${this.env.screen.width} × ${this.env.screen.height} css px @ ${fmtNumber(this.env.dpr, 2)}`);
    this.setText('tel-cpu', this.env.hardwareConcurrency !== null ? `${this.env.hardwareConcurrency} threads` : 'N/A');
    this.setText('tel-mem', this.env.deviceMemoryGb !== null ? `${this.env.deviceMemoryGb} GB (coarse)` : 'N/A');
    this.setText('tel-vis', `${document.visibilityState} · ${document.hasFocus() ? 'focused' : 'unfocused'}${this.open_ ? ' · panel open' : ''}`);
    this.setText('tel-online', navigator.onLine ? 'yes' : 'no');
    this.setText('tel-ua', shorten(this.env.userAgent, 170));
  }

  private drawGraph(): void {
    const canvas = this.ref<HTMLCanvasElement>('tel-graph');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(rect.width * ratio);
    const h = Math.round(rect.height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const W = rect.width;
    const H = rect.height;
    const padL = 30;
    const padR = 6;
    const padT = 8;
    const padB = 16;
    const plotW = Math.max(1, W - padL - padR);
    const plotH = Math.max(1, H - padT - padB);
    const now = performance.now();
    const windowStart = now - FRAME_WINDOW_MS;
    const points = this.telemetry.series(now, FRAME_WINDOW_MS, Math.max(120, Math.floor(plotW / 2)));
    let maxMs = 50;
    for (const point of points) if (point.dtMs > maxMs) maxMs = point.dtMs;
    maxMs = Math.min(500, Math.ceil(maxMs / 25) * 25);
    const yFor = (ms: number): number => padT + plotH * (1 - Math.min(1, ms / maxMs));
    const xFor = (at: number): number => padL + plotW * Math.min(1, Math.max(0, (at - windowStart) / FRAME_WINDOW_MS));

    // Horizontal grid + labels.
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    const gridLines: Array<{ ms: number; color: string; dash: number[] }> = [
      { ms: 16.7, color: 'rgba(255,198,92,0.55)', dash: [4, 4] },
      { ms: 33.3, color: 'rgba(255,117,135,0.55)', dash: [4, 4] },
    ];
    if (maxMs <= 50) gridLines.push({ ms: 50, color: 'rgba(148,169,199,0.28)', dash: [] });
    ctx.textAlign = 'right';
    for (const line of gridLines) {
      if (line.ms > maxMs) continue;
      const y = yFor(line.ms);
      ctx.strokeStyle = line.color;
      ctx.setLineDash(line.dash);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillStyle = line.ms === 16.7 ? 'rgba(255,198,92,0.85)' : line.ms === 33.3 ? 'rgba(255,117,135,0.85)' : 'rgba(148,169,199,0.7)';
      ctx.fillText(line.ms === 16.7 ? '16.7' : line.ms === 33.3 ? '33.3' : String(line.ms), padL - 4, y);
    }
    ctx.setLineDash([]);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(148,169,199,0.55)';
    ctx.fillText('0 ms', padL, padT + plotH + 8);
    ctx.textAlign = 'right';
    ctx.fillText('now', padL + plotW, padT + plotH + 8);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(148,169,199,0.5)';
    ctx.fillText(`max ${maxMs} ms`, padL + 6, padT + 8);

    if (points.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(148,169,199,0.8)';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
      ctx.fillText('waiting for frames…', padL + plotW / 2, padT + plotH / 2);
      return;
    }

    // Filled area under the frame-time line.
    const gradient = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    gradient.addColorStop(0, 'rgba(95,231,255,0.34)');
    gradient.addColorStop(1, 'rgba(95,231,255,0.02)');
    ctx.beginPath();
    const first = points[0];
    ctx.moveTo(xFor(first?.at ?? windowStart), padT + plotH);
    for (const point of points) ctx.lineTo(xFor(point.at), yFor(point.dtMs));
    const lastPoint = points[points.length - 1];
    ctx.lineTo(xFor(lastPoint?.at ?? now), padT + plotH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Frame-time line.
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = xFor(point.at);
      const y = yFor(point.dtMs);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#5fe7ff';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Mark the slowest frames in red dots when they exceed 33.3 ms (kept sparse).
    ctx.fillStyle = '#ff7587';
    let marks = 0;
    for (const point of points) {
      if (point.dtMs > 33.3 && marks < 40) {
        ctx.beginPath();
        ctx.arc(xFor(point.at), yFor(point.dtMs), 1.8, 0, Math.PI * 2);
        ctx.fill();
        marks += 1;
      }
    }
  }

  // =========================================================================
  // 2. AUDIO STATUS
  // =========================================================================

  private audioPanelHtml(): string {
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Audio engine</h2><span class="diag-h-note" data-diag-ref="aud-avail">—</span></div>
        <div class="diag-grid diag-grid--4">
          <div class="diag-stat"><span class="diag-stat-label">Context</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-context">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Unlocked</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-unlocked">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Page hidden</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-hidden">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Voice active</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-voice-active">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Duck</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-duck">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Speaking</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-speaking">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Muted</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-muted">—</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Focus</span><span class="diag-stat-value diag-stat-value--sm" data-diag-ref="aud-focus">—</span></div>
        </div>
        <div class="diag-btn-row" style="margin-top:10px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--primary" data-diag-action="audio-unlock">Unlock audio</button>
          <button type="button" class="diag-btn diag-btn--sm" data-diag-action="audio-refresh">Refresh snapshot</button>
          <button type="button" class="diag-btn diag-btn--sm diag-btn--ghost" data-diag-action="audio-copy">Copy debug JSON</button>
        </div>
        <p class="diag-note" style="margin-top:8px">Any tap on the game normally calls <code>audio.unlock()</code>; the panel's buttons do the same. If the browser blocks autoplay the context stays <code>suspended</code> until a gesture lands.</p>
      </div>
      <div class="diag-card">
        <div class="diag-card-head"><h2 class="diag-h">Voice / Gaffer</h2><span class="diag-h-note" data-diag-ref="aud-voice-state">—</span></div>
        <dl class="diag-kv">
          <dt>current event</dt><dd data-diag-ref="aud-v-event">—</dd>
          <dt>take / file</dt><dd data-diag-ref="aud-v-take">—</dd>
          <dt>caption</dt><dd data-diag-ref="aud-v-caption">—</dd>
          <dt>playing / audible</dt><dd data-diag-ref="aud-v-playing">—</dd>
          <dt>busy / busyUntil</dt><dd data-diag-ref="aud-v-busy">—</dd>
          <dt>deliveries / ended</dt><dd data-diag-ref="aud-v-deliveries">—</dd>
          <dt>interrupted / errors</dt><dd data-diag-ref="aud-v-interrupted">—</dd>
          <dt>mode / enabled / subs</dt><dd data-diag-ref="aud-v-mode">—</dd>
          <dt>family friendly</dt><dd data-diag-ref="aud-v-family">—</dd>
          <dt>last error</dt><dd data-diag-ref="aud-v-lasterror">—</dd>
        </dl>
      </div>
      <div class="diag-card">
        <div class="diag-card-head"><h2 class="diag-h">Music</h2><span class="diag-h-note" data-diag-ref="aud-music-state">—</span></div>
        <dl class="diag-kv">
          <dt>requested / playing</dt><dd data-diag-ref="aud-m-requested">—</dd>
          <dt>source / track</dt><dd data-diag-ref="aud-m-source">—</dd>
          <dt>loop start → end</dt><dd data-diag-ref="aud-m-loop">—</dd>
          <dt>position / loop count</dt><dd data-diag-ref="aud-m-position">—</dd>
          <dt>Music PCM cache</dt><dd data-diag-ref="aud-m-pcm">—</dd>
          <dt>Pending / fading</dt><dd data-diag-ref="aud-m-pending">—</dd>
          <dt>Ambience / effects PCM cache</dt><dd data-diag-ref="aud-y-pcm">—</dd>
          <dt>seam mode / crossfade</dt><dd data-diag-ref="aud-m-seam">—</dd>
          <dt>loading / ducked</dt><dd data-diag-ref="aud-m-loading">—</dd>
          <dt>switches / failures</dt><dd data-diag-ref="aud-m-failures">—</dd>
          <dt>active / audible</dt><dd data-diag-ref="aud-m-active">—</dd>
        </dl>
      </div>
      <div class="diag-card">
        <div class="diag-card-head"><h2 class="diag-h">Yard (SFX, loops, ambience)</h2><span class="diag-h-note" data-diag-ref="aud-yard-state">—</span></div>
        <dl class="diag-kv">
          <dt>decoded / pending</dt><dd data-diag-ref="aud-y-decoded">—</dd>
          <dt>failed ids / failures</dt><dd data-diag-ref="aud-y-failed">—</dd>
          <dt>fallbacks / plays</dt><dd data-diag-ref="aud-y-fallbacks">—</dd>
          <dt>active loops / one-shots</dt><dd data-diag-ref="aud-y-active">—</dd>
          <dt>loops started</dt><dd data-diag-ref="aud-y-loops">—</dd>
          <dt>ambience / rain</dt><dd data-diag-ref="aud-y-ambience">—</dd>
          <dt>buffers / max</dt><dd data-diag-ref="aud-y-buffers">—</dd>
          <dt>last fallback</dt><dd data-diag-ref="aud-y-lastfallback">—</dd>
          <dt>last error</dt><dd data-diag-ref="aud-y-lasterror">—</dd>
        </dl>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">Gains &amp; counters</h2><span class="diag-h-note">effective after master / mute / duck</span></div>
        <dl class="diag-kv">
          <dt>master / music</dt><dd data-diag-ref="aud-g-master">—</dd>
          <dt>sfx / voice</dt><dd data-diag-ref="aud-g-sfx">—</dd>
          <dt>ambience</dt><dd data-diag-ref="aud-g-ambience">—</dd>
          <dt>counters</dt><dd data-diag-ref="aud-counters">—</dd>
          <dt>preferences</dt><dd data-diag-ref="aud-prefs">—</dd>
        </dl>
      </div>
      <div class="diag-card">
        <div class="diag-card-head"><h2 class="diag-h">Interruption / background status</h2><span class="diag-h-note" data-diag-ref="aud-int-state">—</span></div>
        <dl class="diag-kv">
          <dt>document</dt><dd data-diag-ref="aud-int-doc">—</dd>
          <dt>interrupted</dt><dd data-diag-ref="aud-int-flag">—</dd>
          <dt>resume blocked</dt><dd data-diag-ref="aud-int-resume">—</dd>
          <dt>interruption</dt><dd data-diag-ref="aud-int-detail">—</dd>
        </dl>
        <div class="diag-card-head" style="margin-top:10px;margin-bottom:4px"><h3 class="diag-h">Visibility &amp; focus log</h3><span class="diag-h-note">latest ${AUDIO_EVENT_CAPACITY} events</span></div>
        <div class="diag-note diag-mono" data-diag-ref="aud-events" style="font-size:10px;line-height:1.6;max-height:150px;overflow:auto"></div>
        <p class="diag-note" style="margin-top:6px">Game policy: hiding the page pauses a shift and suspends the shared AudioContext; returning resumes audio and shows the app's pause dialog. Interrupted HTMLAudio voice is ended; Web Audio loops resume.</p>
      </div>`;
  }

  private updateAudioRefs(): void {
    const dbg = readAudioDebug(this.app);
    const playback = readVoicePlayback(this.app);
    const audio = getAudio(this.app);
    this.setText('aud-avail', dbg ? 'engine attached' : audio ? 'engine present · no snapshot' : 'engine unavailable');
    if (!dbg) {
      for (const refName of ['aud-context', 'aud-unlocked', 'aud-hidden', 'aud-voice-active', 'aud-duck', 'aud-speaking', 'aud-muted', 'aud-focus']) this.setText(refName, '—');
      return;
    }
    const voice = asRecord(dbg.voice) ?? {};
    const music = asRecord(dbg.music) ?? {};
    const yard = asRecord(dbg.yard) ?? {};
    const counters = asRecord(dbg.counters) ?? {};
    const gains = asRecord(dbg.gains) ?? {};
    const countersText = Object.entries(counters)
      .map(([key, value]) => `${key}=${valueText(value)}`)
      .join(' · ');
    const muted = dbg.muted === true;
    this.setText('aud-context', valueText(dbg.contextState ?? 'not created'));
    this.setTone('aud-context', dbg.contextState === 'running' ? 'good' : dbg.contextState === 'suspended' || dbg.contextState === 'interrupted' ? 'warn' : !dbg.contextState ? 'muted' : 'bad');
    this.setText('aud-unlocked', valueText(dbg.unlocked));
    this.setTone('aud-unlocked', dbg.unlocked === true ? 'good' : 'warn');
    this.setText('aud-hidden', valueText(dbg.hidden));
    this.setTone('aud-hidden', dbg.hidden === true ? 'warn' : 'good');
    this.setText('aud-voice-active', valueText(dbg.voiceActive ?? voice.active));
    this.setTone('aud-voice-active', dbg.voiceActive === true || voice.active === true ? 'cyan' : 'muted');
    this.setText('aud-duck', valueText(music.ducked));
    this.setTone('aud-duck', music.ducked === true ? 'warn' : 'muted');
    this.setText('aud-speaking', valueText(dbg.speaking));
    this.setText('aud-muted', valueText(muted));
    this.setTone('aud-muted', muted ? 'bad' : 'good');
    this.setText('aud-focus', `${document.hasFocus() ? 'focused' : 'unfocused'} · ${document.visibilityState}`);

    this.setText('aud-voice-state', voice.active === true ? `playing · ${valueText(voice.currentEvent)}` : voice.busy === true ? 'busy / cooling down' : 'idle');
    this.setText('aud-v-event', valueText(voice.currentEvent ?? voice.lastEvent));
    this.setText('aud-v-take', `${voice.currentTake === null || voice.currentTake === undefined ? '—' : voice.currentTake === 0 ? 'A' : `#${voice.currentTake + 1}`} · ${valueText(voice.currentFile)}`);
    this.setText('aud-v-caption', voice.currentCaption ? shorten(voice.currentCaption, 120) : '—');
    this.setText('aud-v-playing', `${valueText(voice.playing ?? voice.active)} · ${playback ? `audible=${valueText(playback.audible)} t=${fmtNumber(numberOrNull(playback.currentTime), 2)}s` : 'no playback state API'}`);
    this.setText('aud-v-busy', `${valueText(voice.busy)} · ${valueText(voice.busyUntil)}`);
    this.setText('aud-v-deliveries', `${valueText(voice.deliveries)} / ${valueText(voice.ended)}`);
    this.setText('aud-v-interrupted', `${valueText(voice.interrupted)} / ${valueText(voice.errors)}`);
    this.setText('aud-v-mode', `${valueText(voice.mode)} / voice=${valueText(voice.voiceEnabled)} / subs=${valueText(voice.subtitles)}`);
    this.setText('aud-v-family', valueText(voice.familyFriendly));
    this.setText('aud-v-lasterror', voice.lastError ? shorten(voice.lastError, 120) : 'none');
    this.setTone('aud-v-lasterror', voice.lastError ? 'bad' : null);

    this.setText('aud-music-state', music.audible === true ? 'audible' : music.active === true ? 'active · not audible' : 'idle');
    this.setText('aud-m-requested', `${valueText(music.requestedCue)} → ${valueText(music.playingCue)}`);
    this.setText('aud-m-source', `${valueText(music.source)} · ${valueText(music.actualTrack)}`);
    this.setText('aud-m-loop', `${fmtNumber(numberOrNull(music.loopStart), 2)} → ${fmtNumber(numberOrNull(music.loopEnd), 2)} s`);
    const pos = numberOrNull(music.positionSec);
    const loopCount = numberOrNull(music.loopCount);
    this.setText('aud-m-position', `${pos !== null ? `${pos.toFixed(2)} s` : 'position N/A'} · ${loopCount !== null ? `loops ${loopCount}` : 'loop count N/A'}`);
    const pcmSize = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
      ? (v / 1048576).toFixed(2) + ' MiB' : 'N/A';
    this.setText('aud-m-pcm', pcmSize(music.cacheBytes) + ' · tracks ' + valueText(music.cachedTracks));
    this.setText('aud-m-pending', valueText(music.pendingTracks) + ' / ' + valueText(music.fadingSources));
    this.setText('aud-y-pcm', pcmSize(yard.ambienceCacheBytes) + ' / ' + pcmSize(yard.effectsCacheBytes));
    this.setText('aud-m-seam', `${valueText(music.seamMode)} · ${music.seamCrossfadeMs !== undefined && music.seamCrossfadeMs !== null ? `${fmtNumber(numberOrNull(music.seamCrossfadeMs), 1)} ms` : 'N/A'}`);
    this.setText('aud-m-loading', `${valueText(music.loading)} · ducked=${valueText(music.ducked)}`);
    this.setText('aud-m-failures', `${valueText(music.switches)} / ${valueText(music.failures)}`);
    this.setText('aud-m-active', `${valueText(music.active)} / ${valueText(music.audible)}`);

    this.setText('aud-yard-state', `decoded ${valueText(yard.decoded)} · loops ${valueText(yard.activeLoops)} · failures ${valueText(yard.failures)}`);
    this.setText('aud-y-decoded', `${valueText(yard.decoded)} / ${valueText(yard.pending)}`);
    this.setText('aud-y-failed', `${valueText(yard.failed)} / ${valueText(yard.failures)}${Array.isArray(yard.failedIds) && yard.failedIds.length > 0 ? ` · ${yard.failedIds.join(', ')}` : ''}`);
    this.setTone('aud-y-failed', (numberOrNull(yard.failures) ?? 0) > 0 ? 'bad' : null);
    this.setText('aud-y-fallbacks', `${valueText(yard.fallbacks)} / ${valueText(yard.plays)}`);
    this.setText('aud-y-active', `${valueText(yard.activeLoops)} / ${valueText(yard.activeOneShots)}${Array.isArray(yard.activeLoopIds) && yard.activeLoopIds.length > 0 ? ` · ${yard.activeLoopIds.join(', ')}` : ''}`);
    this.setText('aud-y-loops', valueText(yard.loopsStarted));
    this.setText('aud-y-ambience', `${valueText(yard.ambience)} · rain=${valueText(yard.rain)}${yard.ambienceRequested && yard.ambienceRequested !== yard.ambience ? ` (wanted ${yard.ambienceRequested})` : ''}`);
    this.setText('aud-y-buffers', `${valueText(yard.bufferCount)} / ${valueText(yard.maxBuffers)}`);
    this.setText('aud-y-lastfallback', yard.lastFallback ? shorten(JSON.stringify(yard.lastFallback), 110) : 'none');
    this.setText('aud-y-lasterror', yard.lastError ? shorten(yard.lastError, 120) : 'none');
    this.setTone('aud-y-lasterror', yard.lastError ? 'bad' : null);

    this.setText('aud-g-master', `${fmtNumber(numberOrNull(gains.master), 3)} / ${fmtNumber(numberOrNull(gains.music), 3)}`);
    this.setText('aud-g-sfx', `${fmtNumber(numberOrNull(gains.sfx), 3)} / ${fmtNumber(numberOrNull(gains.voice), 3)}`);
    this.setText('aud-g-ambience', fmtNumber(numberOrNull(gains.ambience), 3));
    this.setText('aud-counters', countersText || '—');
    const settings = asRecord(dbg.settings) ?? {};
    this.setText(
      'aud-prefs',
      `master ${fmtNumber(numberOrNull(settings.masterVolume), 2)} · music ${fmtNumber(numberOrNull(settings.musicVolume), 2)} · sfx ${fmtNumber(numberOrNull(settings.sfxVolume), 2)} · amb ${fmtNumber(numberOrNull(settings.ambienceVolume), 2)} · voice ${fmtNumber(numberOrNull(settings.voiceVolume), 2)} · banter ${valueText(settings.banterFrequency)} · muteAll=${valueText(settings.muteAll)}`,
    );

    const interrupted = dbg.interrupted;
    const resumeBlocked = dbg.resumeBlocked;
    const interruption = asRecord(dbg.interruption);
    this.setText('aud-int-state', dbg.hidden === true ? 'backgrounded / suspended' : dbg.contextState === 'running' ? 'running' : valueText(dbg.contextState));
    this.setText('aud-int-doc', `${document.visibilityState} · hidden=${document.hidden} · focus=${document.hasFocus()}`);
    this.setText('aud-int-flag', valueText(interrupted ?? 'not exposed'));
    this.setText('aud-int-resume', valueText(resumeBlocked ?? 'not exposed'));
    this.setText('aud-int-detail', interruption ? shorten(JSON.stringify(interruption), 180) : 'not exposed by this engine build');
    const eventsEl = this.ref('aud-events');
    if (eventsEl) {
      const html = this.audioEvents
        .slice(-18)
        .reverse()
        .map((event) => {
          let clock = '';
          try {
            clock = new Date(event.at).toISOString().slice(11, 19);
          } catch {
            clock = '—';
          }
          return `<div>${escapeHtml(clock)} · ${escapeHtml(event.kind)}</div>`;
        })
        .join('');
      if (eventsEl.innerHTML !== html) eventsEl.innerHTML = html || '<span class="diag-dim">No events yet.</span>';
    }
  }

  private async unlockAudioFromPanel(): Promise<void> {
    const result = await this.ensureAudioUnlocked();
    if (result.ok) {
      this.audioUnlockedByPanel = true;
      this.toast('Audio context unlocked / running', 'ok', 1800);
    } else {
      this.toast(result.error ?? 'Audio could not be unlocked', 'error', 3200);
    }
    this.audioEvents.push({ at: Date.now(), kind: result.ok ? 'manual audio unlock → running' : `manual audio unlock failed: ${result.error ?? ''}` });
    this.trimAudioEvents();
    this.refreshActiveUi();
  }

  private async ensureAudioUnlocked(): Promise<{ ok: boolean; error?: string }> {
    const audio = getAudio(this.app);
    if (!audio) return { ok: false, error: 'Audio engine is unavailable.' };
    try {
      if (typeof audio.unlock === 'function') await audio.unlock();
    } catch {
      // fall through to the state check
    }
    const dbg = readAudioDebug(this.app);
    if (dbg && (dbg.unlocked === true || dbg.contextState === 'running')) return { ok: true };
    let contextState: unknown = dbg?.contextState;
    try {
      if (typeof audio.unlock === 'function') await audio.unlock();
      contextState = readAudioDebug(this.app)?.contextState ?? contextState;
    } catch {
      // ignore
    }
    if (contextState === 'running') return { ok: true };
    if (contextState === 'suspended') return { ok: false, error: 'Audio context is suspended. Tap again or check that the device is not muted.' };
    return { ok: false, error: 'Audio is locked by the browser. Tap the panel once more (a user gesture is required), or check Settings → Mute all.' };
  }

  // =========================================================================
  // 3. GAFFER AUDITION
  // =========================================================================

  private gafferPanelHtml(): string {
    const hasAudition = typeof getAudio(this.app)?.auditionGaffer === 'function';
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Gaffer audition</h2><span class="diag-h-note">${GAFFER_CUES.length} cues · ${CATALOG_COUNTS.gafferTakes} takes</span></div>
        <div class="diag-banner" data-diag-ref="gaffer-banner" data-kind="info"${hasAudition ? ' hidden' : ''}>${hasAudition ? '' : 'Exact-take audition API is not present in this build: A/B fall back to the director with force, so the director may pick the alternate take.'}</div>
        <div class="diag-row" data-diag-ref="gaffer-now" style="background:rgba(5,13,24,0.5)">
          <div class="diag-row-main">
            <div class="diag-row-top"><span class="diag-id" data-diag-ref="gaffer-current-event">No cue playing</span><span data-diag-ref="gaffer-current-tags"></span></div>
            <p class="diag-row-caption" data-diag-ref="gaffer-current-caption">Tap A or B on any cue to audition that take through the real voice path (voice bus, duck, subtitle and mouth listener).</p>
            <div class="diag-row-meta" data-diag-ref="gaffer-current-meta"></div>
          </div>
        </div>
        <div class="diag-btn-row" style="margin-top:8px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--danger" data-diag-action="gaffer-stop">Stop voice</button>
          <span class="diag-tag" data-diag-ref="gaffer-capability">${hasAudition ? 'exact take A/B' : 'director fallback'}</span>
          <span class="diag-tag" data-diag-ref="gaffer-playback">idle</span>
          <span class="diag-list-count" data-diag-ref="gaffer-count">${GAFFER_CUES.length} of ${GAFFER_CUES.length} cues</span>
        </div>
        <p class="diag-note" style="margin-top:6px;color:var(--diag-red)" data-diag-ref="gaffer-error" hidden></p>
        <p class="diag-note" data-diag-ref="gaffer-last" style="margin-top:6px"></p>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-toolbar">
          <input class="diag-input diag-search" type="search" data-diag-input="gaffer-search" placeholder="Search event, caption or category…" aria-label="Search Gaffer cues" autocomplete="off" spellcheck="false" value="${escapeHtml(this.gafferQuery)}" />
          <select class="diag-select" data-diag-input="gaffer-optional" aria-label="Filter required or optional cues" style="width:auto;min-width:132px">
            <option value="all"${this.gafferOptional === 'all' ? ' selected' : ''}>All cues</option>
            <option value="required"${this.gafferOptional === 'required' ? ' selected' : ''}>Required only</option>
            <option value="optional"${this.gafferOptional === 'optional' ? ' selected' : ''}>Optional only</option>
          </select>
        </div>
        <div class="diag-chips" data-diag-ref="gaffer-categories" style="margin-top:8px">${this.gafferCategoryChipsHtml()}</div>
      </div>
      <div class="diag-list" data-diag-ref="gaffer-list">${this.gafferListHtml()}</div>
      <p class="diag-note">Auditions use the live <code>AudioEngine</code>: the normal voice bus, music duck, subtitle and Gaffer mouth listener fire. The director's cooldowns and schedules are not advanced. <strong>Stop voice</strong> interrupts the take.</p>`;
  }

  private gafferCategoryChipsHtml(): string {
    const categories = gafferCategories();
    const chips = [{ id: 'all', label: 'All', count: GAFFER_CUES.length }].concat(
      categories.map((category) => ({ id: category, label: category, count: GAFFER_CUES.filter((cue) => cue.category === category).length })),
    );
    return chips
      .map(
        (chip) =>
          `<button type="button" class="diag-chip-btn" data-diag-action="gaffer-category" data-category="${escapeHtml(chip.id)}" aria-pressed="${this.gafferCategory === chip.id}">${escapeHtml(chip.label)} <span class="diag-chip-count">${chip.count}</span></button>`,
      )
      .join('');
  }

  private updateGafferChips(): void {
    for (const chip of this.root.querySelectorAll<HTMLElement>('[data-diag-action="gaffer-category"]')) {
      chip.setAttribute('aria-pressed', chip.dataset.category === this.gafferCategory ? 'true' : 'false');
    }
  }

  private filteredGafferCues(): GafferCueInfo[] {
    const query = this.gafferQuery.trim().toLowerCase();
    return GAFFER_CUES.filter((cue) => {
      if (this.gafferCategory !== 'all' && cue.category !== this.gafferCategory) return false;
      if (this.gafferOptional === 'required' && cue.optional) return false;
      if (this.gafferOptional === 'optional' && !cue.optional) return false;
      if (!query) return true;
      return `${cue.event} ${cue.category} ${cue.caption}`.toLowerCase().includes(query);
    }).slice(0, MAX_GAFFER_ROWS);
  }

  private gafferListHtml(): string {
    const cues = this.filteredGafferCues();
    if (cues.length === 0) return `<div class="diag-empty">No Gaffer cues match this search / filter.</div>`;
    return cues
      .map((cue) => {
        const takes = cue.takes
          .slice(0, 2)
          .map(
            (take, index) =>
              `<button type="button" class="diag-btn diag-btn--sm" data-diag-action="gaffer-play" data-event="${escapeHtml(cue.event)}" data-take="${index}" aria-label="Play ${escapeHtml(cue.event)} take ${index === 0 ? 'A' : 'B'}">${index === 0 ? 'A' : 'B'} <span class="diag-btn-sub">${fmtNumber(take.seconds, 2)}s</span></button>`,
          )
          .join('');
        return `<li class="diag-row" data-cue-row="${escapeHtml(cue.event)}">
          <div class="diag-row-main">
            <div class="diag-row-top">
              <code class="diag-id">${escapeHtml(cue.event)}</code>
              <span class="diag-tag">${escapeHtml(cue.category)}</span>
              ${cue.optional ? '<span class="diag-tag" data-tone="violet">optional</span>' : '<span class="diag-tag" data-tone="cyan">required</span>'}
              <span class="diag-tag">cooldown ${fmtNumber(cue.cooldownSec, 0)}s</span>
              <span class="diag-tag">priority ${cue.priority}</span>
            </div>
            <p class="diag-row-caption">${escapeHtml(cue.caption)}</p>
            <div class="diag-row-meta">${cue.takes.map((take, index) => `${index === 0 ? 'A' : 'B'}: ${escapeHtml(take.file)} (${fmtNumber(take.seconds, 2)} s)`).join(' · ')}</div>
          </div>
          <div class="diag-row-actions">${takes}</div>
        </li>`;
      })
      .join('');
  }

  private renderGafferList(): void {
    const list = this.ref('gaffer-list');
    if (list) list.innerHTML = this.gafferListHtml();
    const cues = this.filteredGafferCues();
    this.setText('gaffer-count', `${cues.length} of ${GAFFER_CUES.length} cues`);
    this.updateGafferChips();
    this.updateGafferRefs();
  }

  private updateGafferRefs(): void {
    const dbg = readAudioDebug(this.app);
    const voice = asRecord(dbg?.voice) ?? {};
    const playback = readVoicePlayback(this.app);
    const currentEvent = (voice.currentEvent as string | null) ?? null;
    const currentTake = numberOrNull(voice.currentTake);
    const currentFile = voice.currentFile as string | null;
    const audible = voice.active === true;
    let eventLabel = 'No cue playing';
    let caption = 'Tap A or B on any cue to audition that take through the real voice path (voice bus, duck, subtitle and mouth listener).';
    let tags = '';
    let meta = '';
    if (currentEvent) {
      eventLabel = currentEvent;
      const cue = GAFFER_CUES.find((candidate) => candidate.event === currentEvent);
      caption = (voice.currentCaption as string | null) ?? cue?.caption ?? '';
      tags = `${cue ? `<span class="diag-tag">${escapeHtml(cue.category)}</span>` : ''}${currentTake !== null ? `<span class="diag-tag" data-tone="cyan">take ${currentTake === 0 ? 'A' : 'B'}</span>` : ''}${voice.textOnly === true ? '<span class="diag-tag" data-tone="amber">text only</span>' : '<span class="diag-tag" data-tone="green">audible path</span>'}${playback?.fallback && playback.fallback !== 'none' ? `<span class="diag-tag" data-tone="amber">fallback: ${escapeHtml(valueText(playback.fallback))}</span>` : ''}`;
      meta = `${currentFile ? escapeHtml(currentFile) : '—'}${playback && typeof playback.currentTime === 'number' ? ` · ${fmtNumber(playback.currentTime, 2)} / ${fmtNumber(numberOrNull(playback.duration), 2)} s` : ''}`;
      if (playback && (typeof playback.amplitude === 'number' || typeof playback.rms === 'number')) {
        meta += ` · rms ${fmtNumber(numberOrNull(playback.rms), 3)} · amp ${fmtNumber(numberOrNull(playback.amplitude), 3)}`;
      }
    }
    this.setText('gaffer-current-event', eventLabel);
    this.setHtml('gaffer-current-tags', tags);
    this.setText('gaffer-current-caption', shorten(caption, 240));
    this.setText('gaffer-current-meta', meta);
    this.setText('gaffer-playback', audible ? `playing · ${valueText(voice.currentEvent)}` : voice.busy === true ? 'busy' : 'idle');
    this.setHtml('gaffer-capability', typeof getAudio(this.app)?.auditionGaffer === 'function' ? 'exact take A/B' : 'director fallback');
    this.setBanner('gaffer-banner', typeof getAudio(this.app)?.auditionGaffer === 'function' ? null : 'info', 'Exact-take audition API is not present in this build: A/B fall back to the director with force, so the director may pick the alternate take.');
    const err = this.voiceError ?? (voice.lastError as string | null) ?? null;
    const errEl = this.ref('gaffer-error');
    if (errEl) {
      errEl.hidden = !err;
      errEl.textContent = err ? `Voice error: ${shorten(err, 200)}` : '';
    }
    const lastEl = this.ref('gaffer-last');
    if (lastEl) {
      lastEl.textContent = this.lastVoiceNote ?? '';
      lastEl.hidden = !this.lastVoiceNote;
    }
    // Mark the row for the cue that is currently playing.
    for (const row of this.root.querySelectorAll<HTMLElement>('[data-cue-row]')) {
      const active = Boolean(currentEvent) && row.dataset.cueRow === currentEvent;
      if ((row.dataset.active === 'true') !== active) row.dataset.active = active ? 'true' : 'false';
    }
  }

  async auditionGaffer(event: string, take: 0 | 1 = 0): Promise<{ ok: boolean; error?: string }> {
    const cue = GAFFER_CUES.find((candidate) => candidate.event === event);
    if (!cue) {
      this.voiceError = `Unknown Gaffer cue: ${event}`;
      this.updateGafferRefs();
      return { ok: false, error: this.voiceError };
    }
    const audio = getAudio(this.app);
    if (!audio) {
      this.voiceError = 'Audio engine is unavailable.';
      this.updateGafferRefs();
      return { ok: false, error: this.voiceError };
    }
    this.voicePendingKey = `${event}:${take}`;
    const unlocked = await this.ensureAudioUnlocked();
    if (!unlocked.ok) {
      this.voicePendingKey = null;
      this.voiceError = unlocked.error ?? 'Audio is locked.';
      this.recordAudition('gaffer', event, false, { take, error: this.voiceError });
      this.updateGafferRefs();
      return { ok: false, error: this.voiceError };
    }
    let delivery: AnyRecord | null = null;
    let via: 'audition' | 'director' = 'audition';
    try {
      if (typeof audio.auditionGaffer === 'function') {
        delivery = asRecord(audio.auditionGaffer(event, take));
      } else if (typeof audio.requestVoice === 'function') {
        via = 'director';
        delivery = asRecord(audio.requestVoice([event], { force: true, mode: 'chatty' }));
      } else {
        this.voicePendingKey = null;
        this.voiceError = 'This audio engine exposes neither auditionGaffer() nor requestVoice().';
        this.recordAudition('gaffer', event, false, { take, error: this.voiceError });
        this.updateGafferRefs();
        return { ok: false, error: this.voiceError };
      }
    } catch (error) {
      this.voicePendingKey = null;
      this.voiceError = errorMessage(error);
      this.recordAudition('gaffer', event, false, { take, error: this.voiceError });
      this.updateGafferRefs();
      return { ok: false, error: this.voiceError };
    }
    this.voicePendingKey = null;
    if (!delivery) {
      const dbg = readAudioDebug(this.app);
      const voice = asRecord(dbg?.voice) ?? {};
      let reason = 'The engine returned no delivery.';
      if (via === 'director') {
        if (voice.voiceEnabled === false && voice.subtitles === false) reason = 'Voice and subtitles are both off in Settings — enable one to audition.';
        else if (voice.mode === 'off') reason = 'Banter frequency is Off in Settings.';
        else if (voice.busy === true || voice.active === true) reason = 'The voice channel is busy — press Stop voice, then try again.';
        else reason = 'The director refused this audition.';
      } else {
        reason = 'auditionGaffer() returned null (unknown cue, invalid take, hidden page, or engine disposed).';
      }
      this.voiceError = reason;
      this.recordAudition('gaffer', event, false, { take, error: reason });
      this.updateGafferRefs();
      return { ok: false, error: reason };
    }
    const deliveredTake = numberOrNull(delivery.take) ?? take;
    const fallback = typeof delivery.fallback === 'string' ? delivery.fallback : 'none';
    const audible = delivery.audible !== false;
    this.voiceError = null;
    const bits: string[] = [];
    bits.push(`Played ${event} · ${deliveredTake === 0 ? 'A' : 'B'}`);
    if (via === 'director') {
      bits.push(
        deliveredTake === take
          ? 'via director fallback (matched requested take this time)'
          : `via director fallback — engine chose take ${deliveredTake === 0 ? 'A' : 'B'} instead of requested ${take === 0 ? 'A' : 'B'}`,
      );
    }
    if (!audible) bits.push('delivered text-only (voice is disabled)');
    if (fallback !== 'none') bits.push(`fallback: ${fallback}${delivery.fallbackClip ? ` → ${String(delivery.fallbackClip)}` : ''}`);
    this.lastVoiceNote = `Last: ${bits.join(' · ')} · ${fmtNumber(numberOrNull(delivery.seconds), 2)} s · ${String(delivery.file ?? '?')}`;
    this.recordAudition('gaffer', event, true, { take: deliveredTake, note: via === 'director' ? 'director fallback' : fallback !== 'none' ? `fallback:${fallback}` : null });
    this.updateGafferRefs();
    // If the engine exposes a playback state, pick up its currentTime / fallback on the next ticks automatically.
    void readVoicePlayback(this.app);
    return { ok: true };
  }

  private stopVoiceAudition(announce = true): void {
    const audio = getAudio(this.app);
    try {
      audio?.stopVoice?.();
    } catch {
      // ignore
    }
    this.voicePendingKey = null;
    this.lastVoiceNote = 'Voice stopped.';
    if (announce) {
      this.toast('Voice stopped', 'info', 1400);
      this.updateGafferRefs();
    }
  }

  // =========================================================================
  // 4. SFX AUDITION
  // =========================================================================

  private sfxPanelHtml(): string {
    const hasAuditionYard = typeof getAudio(this.app)?.auditionYard === 'function';
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Yard SFX audition</h2><span class="diag-h-note">${YARD_SOUNDS.length} sounds · ${CATALOG_COUNTS.yardLoopRows} loop rows</span></div>
        <div class="diag-banner" data-diag-ref="sfx-banner" data-kind="info" hidden></div>
        <div class="diag-toolbar" style="margin-top:8px;align-items:flex-end">
          <label class="diag-field" style="flex:1 1 130px"><span class="diag-field-label">Volume <output data-diag-ref="sfx-volume-out">${this.sfxVolume.toFixed(2)}×</output></span><input class="diag-input" type="range" data-diag-input="sfx-volume" min="0.2" max="2" step="0.05" value="${this.sfxVolume}" aria-label="SFX audition volume" /></label>
          <label class="diag-field" style="flex:1 1 130px"><span class="diag-field-label">Rate <output data-diag-ref="sfx-rate-out">${this.sfxRate.toFixed(2)}×</output></span><input class="diag-input" type="range" data-diag-input="sfx-rate" min="0.65" max="1.5" step="0.05" value="${this.sfxRate}" aria-label="SFX audition playback rate" /></label>
        </div>
        <div class="diag-btn-row" style="margin-top:8px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--danger" data-diag-action="sfx-stop-all">Stop all loops</button>
          <span class="diag-tag" data-diag-ref="sfx-loop-count">0 loops active</span>
          <span class="diag-list-count" data-diag-ref="sfx-count">${YARD_SOUNDS.length} of ${YARD_SOUNDS.length}</span>
        </div>
        <p class="diag-note" data-diag-ref="sfx-last" style="margin-top:6px">No audition yet.</p>
        <p class="diag-note" data-diag-ref="sfx-counters" style="margin-top:4px"></p>
        <p class="diag-note" style="margin-top:4px">${hasAuditionYard ? 'One-shots call <code>auditionYard(id)</code>; loops use <code>startYardLoop(id)</code> and stay active until stopped. All audio goes through the live engine buses.' : 'This engine build has no <code>auditionYard()</code>; one-shots use <code>playYard(id)</code> and loops use <code>startYardLoop(id)</code>.'}</p>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-toolbar"><input class="diag-input diag-search" type="search" data-diag-input="sfx-search" placeholder="Search sound id or label…" aria-label="Search Yard sounds" autocomplete="off" spellcheck="false" value="${escapeHtml(this.sfxQuery)}" /></div>
        <div class="diag-chips" data-diag-ref="sfx-groups" style="margin-top:8px">${this.sfxGroupChipsHtml()}</div>
      </div>
      <div class="diag-list" data-diag-ref="sfx-list">${this.sfxListHtml()}</div>
      <p class="diag-note">Status comes from <code>getYardSoundStatus(id)</code> when exposed: <em>unknown</em> = never requested, <em>pending</em> = fetching/decoding, <em>cached</em> = decoded buffer ready, <em>failed</em> = missing/corrupt (the engine falls back to synth). Failures and fallbacks are counted by the engine and shown above.</p>`;
  }

  private sfxGroupChipsHtml(): string {
    const chips: Array<{ id: YardGroup | 'all'; label: string; count: number }> = [
      { id: 'all', label: 'All', count: YARD_SOUNDS.length },
      ...YARD_GROUPS_FOR_UI.map((group) => ({ id: group, label: YARD_GROUP_LABELS[group], count: yardSoundsByGroup(group).length })),
    ];
    return chips
      .map(
        (chip) =>
          `<button type="button" class="diag-chip-btn" data-diag-action="sfx-group" data-group="${chip.id}" aria-pressed="${this.sfxGroup === chip.id}">${escapeHtml(chip.label)} <span class="diag-chip-count">${chip.count}</span></button>`,
      )
      .join('');
  }

  private updateSfxGroupChips(): void {
    for (const chip of this.root.querySelectorAll<HTMLElement>('[data-diag-action="sfx-group"]')) {
      chip.setAttribute('aria-pressed', chip.dataset.group === this.sfxGroup ? 'true' : 'false');
    }
  }

  private filteredSfxSounds(): YardSoundInfo[] {
    const query = this.sfxQuery.trim().toLowerCase();
    return YARD_SOUNDS.filter((sound) => {
      if (this.sfxGroup !== 'all' && sound.group !== this.sfxGroup) return false;
      if (!query) return true;
      return `${sound.id} ${sound.label} ${sound.group}`.toLowerCase().includes(query);
    }).slice(0, MAX_SFX_ROWS);
  }

  private sfxListHtml(): string {
    const sounds = this.filteredSfxSounds();
    if (sounds.length === 0) return `<div class="diag-empty">No Yard sounds match this search / group.</div>`;
    return sounds
      .map((sound) => {
        const active = this.sfxLoops.has(sound.id);
        return `<li class="diag-row" data-sfx-row="${escapeHtml(sound.id)}" data-group="${sound.group}">
          <div class="diag-row-main">
            <div class="diag-row-top">
              <code class="diag-id">${escapeHtml(sound.id)}</code>
              <span class="diag-tag">${escapeHtml(YARD_GROUP_LABELS[sound.group])}</span>
              ${sound.loop ? '<span class="diag-tag" data-tone="violet">loop row</span>' : ''}
              <span class="diag-tag" data-sfx-state="${escapeHtml(sound.id)}" data-tone="muted">—</span>
            </div>
            <div class="diag-row-meta">${escapeHtml(sound.label)} · ${fmtNumber(sound.seconds, 2)} s · gain ${fmtNumber(sound.gain, 2)} · ${escapeHtml(sound.file)}</div>
          </div>
          <div class="diag-row-actions">
            <button type="button" class="diag-btn diag-btn--sm" data-diag-action="sfx-play" data-id="${escapeHtml(sound.id)}" aria-label="Play ${escapeHtml(sound.id)} one-shot">Play</button>
            <button type="button" class="diag-btn diag-btn--sm diag-btn--go" data-diag-action="sfx-loop" data-id="${escapeHtml(sound.id)}" aria-label="Start looping ${escapeHtml(sound.id)}"${sound.loop ? '' : ' disabled title="This row is a one-shot sound"'}${active ? ' hidden' : ''}>Loop</button>
            <button type="button" class="diag-btn diag-btn--sm diag-btn--warn" data-diag-action="sfx-loop-stop" data-id="${escapeHtml(sound.id)}" aria-label="Stop looping ${escapeHtml(sound.id)}"${active ? '' : ' hidden'}>Stop loop</button>
          </div>
        </li>`;
      })
      .join('');
  }

  private renderSfxList(): void {
    const list = this.ref('sfx-list');
    if (list) list.innerHTML = this.sfxListHtml();
    const sounds = this.filteredSfxSounds();
    this.setText('sfx-count', `${sounds.length} of ${YARD_SOUNDS.length}`);
    this.updateSfxGroupChips();
    this.updateSfxRefs();
  }

  private updateSfxRefs(): void {
    const dbg = readAudioDebug(this.app);
    const yard = asRecord(dbg?.yard) ?? {};
    const audio = getAudio(this.app);
    const statuses: Record<string, string> = {};
    if (typeof audio?.getYardSoundStatus === 'function') {
      for (const sound of YARD_SOUNDS) {
        let state = 'unknown';
        try {
          state = String(audio.getYardSoundStatus(sound.id) ?? 'unknown');
        } catch {
          state = 'unknown';
        }
        statuses[sound.id] = state;
      }
    }
    for (const badge of this.root.querySelectorAll<HTMLElement>('[data-sfx-state]')) {
      const id = badge.dataset.sfxState ?? '';
      const loopActive = this.sfxLoops.has(id);
      const base = statuses[id];
      let label: string;
      let tone: 'good' | 'warn' | 'bad' | 'muted' = 'muted';
      if (loopActive) {
        label = 'looping';
        tone = 'good';
      } else if (base === 'cached' || base === 'idle') {
        label = base === 'cached' ? 'loaded' : 'idle';
        tone = base === 'cached' ? 'good' : 'muted';
      } else if (base === 'pending') {
        label = 'loading…';
        tone = 'warn';
      } else if (base === 'failed') {
        label = 'failed';
        tone = 'bad';
      } else if (base === undefined) {
        label = yard.decoded !== undefined ? 'not requested' : 'state N/A';
      } else {
        label = 'not requested';
      }
      if (badge.textContent !== label) badge.textContent = label;
      badge.dataset.tone = tone;
    }
    for (const row of this.root.querySelectorAll<HTMLElement>('[data-sfx-row]')) {
      const id = row.dataset.sfxRow ?? '';
      const active = this.sfxLoops.has(id);
      const loopBtn = row.querySelector<HTMLButtonElement>('[data-diag-action="sfx-loop"]');
      const stopBtn = row.querySelector<HTMLButtonElement>('[data-diag-action="sfx-loop-stop"]');
      if (loopBtn && !loopBtn.disabled) loopBtn.hidden = active;
      if (stopBtn) stopBtn.hidden = !active;
    }
    let activeCount = this.sfxLoops.size;
    // The engine may also report loops started elsewhere; our Stop-all only owns the ones we started.
    this.setText('sfx-loop-count', `${activeCount} loop${activeCount === 1 ? '' : 's'} active`);
    this.setText('sfx-counters', `yard: decoded ${valueText(yard.decoded)} · pending ${valueText(yard.pending)} · failed ${valueText(yard.failed)} · failures ${valueText(yard.failures)} · fallbacks ${valueText(yard.fallbacks)} · plays ${valueText(yard.plays)} · loops ${valueText(yard.activeLoops)} · ambience ${valueText(yard.ambience)}${yard.rain ? ' + rain' : ''}${yard.lastError ? ` · last error: ${shorten(String(yard.lastError), 90)}` : ''}`);
    const last = this.sfxLast;
    this.setText(
      'sfx-last',
      last ? `Last: ${last.kind === 'loop' ? 'loop start ' : last.kind === 'loop-stop' ? 'loop stop ' : ''}${last.id} → ${last.ok ? 'ok' : `failed${last.error ? `: ${last.error}` : ''}`}${this.sfxError ? ` · ${this.sfxError}` : ''}` : 'No audition yet.',
    );
    const problems: string[] = [];
    if (!audio) problems.push('Audio engine unavailable.');
    if (dbg && (numberOrNull(yard.failures) ?? 0) > 0) problems.push(`Yard reported ${valueText(yard.failures)} failure(s) / ${valueText(yard.fallbacks)} fallback(s).`);
    if (this.sfxError) problems.push(this.sfxError);
    this.setBanner('sfx-banner', problems.length ? 'error' : null, problems.join(' '));
  }

  async auditionYard(id: string, options: { volume?: number; rate?: number } = {}): Promise<{ ok: boolean; error?: string }> {
    const audio = getAudio(this.app);
    if (!audio) {
      this.sfxError = 'Audio engine unavailable.';
      this.setSfxLast('one-shot', id, false, this.sfxError);
      return { ok: false, error: this.sfxError };
    }
    const unlocked = await this.ensureAudioUnlocked();
    if (!unlocked.ok) {
      this.sfxError = unlocked.error ?? 'Audio is locked.';
      this.setSfxLast('one-shot', id, false, this.sfxError);
      return { ok: false, error: this.sfxError };
    }
    const volume = options.volume ?? this.sfxVolume;
    const rate = options.rate ?? this.sfxRate;
    let ok = false;
    let error: string | null = null;
    try {
      if (typeof audio.auditionYard === 'function') {
        ok = Boolean(await audio.auditionYard(id, { volume, rate }));
      } else if (typeof audio.playYard === 'function') {
        ok = Boolean(await audio.playYard(id, { volume, rate }));
      } else {
        error = 'This engine exposes neither auditionYard() nor playYard().';
      }
    } catch (caught) {
      error = errorMessage(caught);
    }
    if (!ok && !error) {
      const yard = asRecord(readAudioDebug(this.app)?.yard) ?? {};
      error = yard.lastError ? String(yard.lastError) : 'Engine returned false (missing or corrupt sample, or audio locked).';
    }
    this.sfxError = ok ? null : error;
    this.setSfxLast('one-shot', id, ok, error);
    this.recordAudition('yard-one-shot', id, ok, { error, note: `one-shot vol ${volume} rate ${rate}` });
    this.updateSfxRefs();
    return ok ? { ok: true } : { ok: false, error: error ?? 'Playback failed' };
  }

  async startSfxLoop(id: string): Promise<{ ok: boolean; error?: string }> {
    const audio = getAudio(this.app);
    if (!audio || typeof audio.startYardLoop !== 'function') {
      this.sfxError = 'startYardLoop() is not available.';
      this.setSfxLast('loop', id, false, this.sfxError);
      return { ok: false, error: this.sfxError };
    }
    if (this.sfxLoops.has(id)) return { ok: true };
    const unlocked = await this.ensureAudioUnlocked();
    if (!unlocked.ok) {
      this.sfxError = unlocked.error ?? 'Audio is locked.';
      this.setSfxLast('loop', id, false, this.sfxError);
      return { ok: false, error: this.sfxError };
    }
    let handle: RuntimeYardLoop | null = null;
    try {
      handle = audio.startYardLoop(id, { volume: this.sfxVolume, rate: this.sfxRate, fadeIn: YARD_LOOP_FADE });
    } catch (caught) {
      this.sfxError = errorMessage(caught);
    }
    if (!handle) {
      const error = this.sfxError ?? 'startYardLoop() returned no handle.';
      this.sfxError = error;
      this.setSfxLast('loop', id, false, error);
      this.recordAudition('yard-loop', id, false, { error, note: 'loop start' });
      this.updateSfxRefs();
      return { ok: false, error };
    }
    this.sfxLoops.set(id, { handle, startedAt: performance.now() });
    this.sfxError = null;
    this.setSfxLast('loop', id, true, null);
    this.recordAudition('yard-loop', id, true, { note: `loop start vol ${this.sfxVolume} rate ${this.sfxRate}` });
    this.updateSfxRefs();
    if (handle.ready && typeof handle.ready.then === 'function') {
      void handle.ready
        .then((ready) => {
          const current = this.sfxLoops.get(id);
          if (current?.handle !== handle) return;
          if (!ready) {
            this.sfxLoops.delete(id);
            const yard = asRecord(readAudioDebug(this.app)?.yard) ?? {};
            this.sfxError = yard.lastError ? String(yard.lastError) : `Loop ${id} failed to start (missing or corrupt sample; engine fallback may be running).`;
            this.setSfxLast('loop', id, false, this.sfxError);
            this.recordAudition('yard-loop', id, false, { error: this.sfxError, note: 'loop start failed after load' });
            this.updateSfxRefs();
          }
        })
        .catch(() => undefined);
    }
    return { ok: true };
  }

  private stopSfxLoop(id: string, announce = false): void {
    const entry = this.sfxLoops.get(id);
    if (!entry) return;
    try {
      entry.handle.stop?.(YARD_LOOP_FADE);
    } catch {
      // ignore
    }
    this.sfxLoops.delete(id);
    this.setSfxLast('loop-stop', id, true, null);
    this.recordAudition('yard-stop', id, true, { note: 'loop stopped' });
    if (announce) {
      this.updateSfxRefs();
    }
  }

  private async stopAllSfxLoops(announce = false): Promise<void> {
    const ids = [...this.sfxLoops.keys()];
    for (const id of ids) this.stopSfxLoop(id, false);
    if (ids.length > 0 && announce) {
      this.toast(`Stopped ${ids.length} loop${ids.length === 1 ? '' : 's'}`, 'info', 1500);
      this.updateSfxRefs();
    }
  }

  private setSfxLast(kind: string, id: string, ok: boolean, error: string | null): void {
    this.sfxLast = { kind, id, ok, error, at: Date.now() };
  }

  private applySfxLoopParams(): void {
    for (const [, entry] of this.sfxLoops) {
      try {
        entry.handle.setVolume?.(this.sfxVolume);
        entry.handle.setRate?.(this.sfxRate);
      } catch {
        // ignore
      }
    }
  }

  // =========================================================================
  // 5. MUSIC LOOP TESTING
  // =========================================================================

  private musicPanelHtml(): string {
    const hasSeek = typeof getAudio(this.app)?.seekMusic === 'function';
    const cueCards = MUSIC_TRACKS.map(
      (track) => `<div class="diag-card diag-card--flat" data-music-card="${track.id}" style="padding:10px">
        <div class="diag-row-top">
          <code class="diag-id">${track.id}</code>
          <span class="diag-tag">${track.bpm} bpm</span>
          <span class="diag-tag">${escapeHtml(track.genre)}</span>
        </div>
        <div class="diag-veh-name" style="margin-top:3px">${escapeHtml(track.title)}</div>
        <div class="diag-row-meta" style="margin:3px 0 7px">${track.bars} bars · ${track.loopStart.toFixed(2)} → ${track.loopEnd.toFixed(2)} s (${track.loopSeconds.toFixed(2)} s loop) · ${escapeHtml(track.file)}</div>
        <button type="button" class="diag-btn diag-btn--sm${track.id === this.musicSelected ? ' diag-btn--primary' : ''}" data-diag-action="music-play" data-cue="${track.id}">Play ${track.id}</button>
      </div>`,
    ).join('');
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Night Shift music loops</h2><span class="diag-h-note">${MUSIC_TRACKS.length} supplied cues</span></div>
        <div class="diag-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">${cueCards}</div>
        <div class="diag-btn-row" style="margin-top:10px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--danger" data-diag-action="music-stop">Stop music</button>
          <button type="button" class="diag-btn diag-btn--sm" data-diag-action="music-restore">Restore game cue</button>
          <span class="diag-tag" data-diag-ref="music-last-cue">—</span>
        </div>
        <p class="diag-note" data-diag-ref="music-last" style="margin-top:6px">No music audition yet.</p>
        <p class="diag-note" style="margin-top:4px">Play switches the real shared music engine to that cue (pack m4a → legacy → synth fallback). <strong>Stop music</strong> fades the engine source when <code>stopMusic()</code> is exposed; otherwise it mutes the music bus for the audition and restores it on the next play or close. <strong>Restore game cue</strong> returns to the cue the game was using before the panel opened.</p>
      </div>
      <div class="diag-card">
        <div class="diag-card-head"><h2 class="diag-h">Live music state</h2><span class="diag-h-note" data-diag-ref="music-state-chip">—</span></div>
        <div class="diag-meter" style="margin-bottom:8px"><i data-diag-ref="music-progress"></i></div>
        <dl class="diag-kv">
          <dt>requested / playing</dt><dd data-diag-ref="music-requested">—</dd>
          <dt>source / track</dt><dd data-diag-ref="music-source">—</dd>
          <dt>loop start → end</dt><dd data-diag-ref="music-loop">—</dd>
          <dt>position → loop count</dt><dd data-diag-ref="music-position">—</dd>
          <dt>seeks / seam</dt><dd data-diag-ref="music-seam">—</dd>
          <dt>loading / ducked</dt><dd data-diag-ref="music-loading">—</dd>
          <dt>switches / failures</dt><dd data-diag-ref="music-failures">—</dd>
          <dt>active / audible</dt><dd data-diag-ref="music-active">—</dd>
        </dl>
      </div>
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Loop wrap test</h2><span class="diag-h-note" data-diag-ref="music-test-chip">idle</span></div>
        <p class="diag-note">Seeks 0.35 s before <code>loopEnd</code> and waits for the engine's <code>loopCount</code> to increment — twice. Reports loop count, loop range, seam mode and crossfade. It verifies the engine crosses the authored loop boundary; it is <strong>not</strong> an audible seam-quality claim.</p>
        <div class="diag-btn-row" style="margin-top:8px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--go" data-diag-action="music-loop-test"${hasSeek ? '' : ' disabled'}>Run loop test (2 wraps)</button>
          <span class="diag-tag">${hasSeek ? 'seekMusic() available' : 'seekMusic() not exposed in this build'}</span>
        </div>
        <div data-diag-ref="music-test-card" style="margin-top:8px">${this.musicTestCardHtml()}</div>
      </div>`;
  }

  private emptyMusicLoopResult(): MusicLoopTestResult {
    return emptyMusicLoopTest();
  }

  private updateMusicRefs(): void {
    const dbg = readAudioDebug(this.app);
    const m = asRecord(dbg?.music) ?? {};
    const audio = getAudio(this.app);
    const requested = valueText(m.requestedCue ?? audio?.getMusicCue?.());
    const playing = valueText(m.playingCue);
    this.setHtml('music-last-cue', `game cue: ${escapeHtml(valueText(this.originalMusicCue))}`);
    this.setText('music-state-chip', m.audible === true ? 'audible' : m.active === true ? 'active · not audible' : 'idle');
    this.setText('music-requested', `${requested} → ${playing}`);
    this.setText('music-source', `${valueText(m.source)} · ${valueText(m.actualTrack)}`);
    const loopStart = numberOrNull(m.loopStart) ?? 0;
    const loopEnd = numberOrNull(m.loopEnd);
    this.setText('music-loop', `${loopStart.toFixed(2)} → ${loopEnd !== null ? loopEnd.toFixed(2) : 'N/A'} s`);
    const pos = numberOrNull(m.positionSec);
    const loopCount = numberOrNull(m.loopCount);
    this.setText('music-position', `${pos !== null ? `${pos.toFixed(2)} s` : 'position N/A'} · loops ${loopCount !== null ? loopCount : 'N/A'}`);
    const progress = this.ref('music-progress');
    if (progress) {
      const pct = pos !== null && loopEnd !== null && loopEnd > loopStart ? Math.min(100, Math.max(0, ((pos - loopStart) / (loopEnd - loopStart)) * 100)) : 0;
      progress.style.width = `${pct.toFixed(1)}%`;
    }
    this.setText('music-seam', `${valueText(m.seeks)} · ${valueText(m.seamMode)} · ${m.seamCrossfadeMs !== undefined && m.seamCrossfadeMs !== null ? `${fmtNumber(numberOrNull(m.seamCrossfadeMs), 1)} ms` : 'N/A'}`);
    this.setText('music-loading', `${valueText(m.loading)} · ducked=${valueText(m.ducked)}`);
    this.setText('music-failures', `${valueText(m.switches)} / ${valueText(m.failures)}`);
    this.setText('music-active', `${valueText(m.active)} / ${valueText(m.audible)}`);
    const last = this.musicLast;
    this.setText(
      'music-last',
      `${last ? `Last: ${last.kind} ${last.id} → ${last.ok ? 'ok' : `failed${last.error ? `: ${last.error}` : ''}`}` : 'No music audition yet.'}${this.musicBusMuted ? ' · music bus muted for audition (Stop fallback)' : ''}${this.musicLoopBusy ? ' · loop test running…' : ''}`,
    );
    for (const card of this.root.querySelectorAll<HTMLElement>('[data-music-card]')) {
      const id = card.dataset.musicCard;
      card.dataset.active = id === m.playingCue || id === m.requestedCue ? 'true' : 'false';
    }
    this.updateMusicTestCard();
  }

  private musicTestCardHtml(): string {
    const t = this.musicLoopTest;
    const chip = this.ref('music-test-chip');
    if (chip) chip.textContent = t.status;
    if (t.status === 'idle') return '<p class="diag-note">No loop test yet. A test takes roughly 1–2 seconds once the cue is playing.</p>';
    const rows: unknown[][] = [
      ['status', t.status],
      ['cue', t.cue ?? '—'],
      ['loops completed', `${t.loopsCompleted ?? 0} / ${t.targetLoops}`],
      ['loopCount start → end', `${t.loopsObservedStart ?? 'N/A'} → ${t.loopsObservedEnd ?? 'N/A'}`],
      ['loopStart → loopEnd', `${t.loopStartSec !== null ? t.loopStartSec.toFixed(2) : 'N/A'} → ${t.loopEndSec !== null ? t.loopEndSec.toFixed(2) : 'N/A'} s`],
      ['position start → end', `${t.positionStartSec !== null ? t.positionStartSec.toFixed(2) : 'N/A'} → ${t.positionEndSec !== null ? t.positionEndSec.toFixed(2) : 'N/A'} s`],
      ['elapsed', fmtDuration(t.elapsedMs)],
      ['seam mode / crossfade', `${t.seamMode ?? 'not exposed'} / ${t.seamCrossfadeMs !== null ? `${fmtNumber(t.seamCrossfadeMs, 1)} ms` : 'not exposed'}`],
      ['progress source', `${t.positionSource} / ${t.loopCountSource}`],
    ];
    if (t.error) rows.push(['error', t.error]);
    return `<dl class="diag-kv">${rows.map(([key, value]) => `<dt>${escapeHtml(String(key))}</dt><dd${key === 'error' ? ' data-tone="bad"' : ''}>${escapeHtml(valueText(value))}</dd>`).join('')}</dl>`;
  }

  private updateMusicTestCard(): void {
    const host = this.ref('music-test-card');
    if (host) {
      const html = this.musicTestCardHtml();
      if (host.innerHTML !== html) host.innerHTML = html;
    }
    const chip = this.ref('music-test-chip');
    if (chip && chip.textContent !== this.musicLoopTest.status) chip.textContent = this.musicLoopTest.status;
    const button = this.root.querySelector<HTMLButtonElement>('[data-diag-action="music-loop-test"]');
    if (button) {
      button.disabled = this.musicLoopBusy || typeof getAudio(this.app)?.seekMusic !== 'function';
      button.dataset.busy = this.musicLoopBusy ? 'true' : 'false';
    }
  }

  private restoreMusicBus(): void {
    if (!this.musicBusMuted) return;
    const audio = getAudio(this.app);
    try {
      const bus = asRecord(audio?.getBusNode?.('music'));
      const gain = asRecord(bus?.gain);
      if (gain) {
        const ctx = asRecord(bus?.context);
        const now = numberOrNull(ctx?.currentTime) ?? 0;
        try {
          if (typeof gain.cancelScheduledValues === 'function') gain.cancelScheduledValues(now);
          if (typeof gain.setTargetAtTime === 'function') gain.setTargetAtTime(this.musicBusSavedGain ?? 1, now, 0.02);
          else gain.value = this.musicBusSavedGain ?? 1;
        } catch {
          gain.value = this.musicBusSavedGain ?? 1;
        }
      }
    } catch {
      // ignore
    }
    this.musicBusMuted = false;
    this.musicBusSavedGain = null;
  }

  async playMusic(cue: 'menu' | 'loading' | 'timed'): Promise<{ ok: boolean; error?: string }> {
    const audio = getAudio(this.app);
    if (!audio || typeof audio.setMusicCue !== 'function') {
      const error = 'Audio engine / setMusicCue() is unavailable.';
      this.musicLast = { kind: 'music', id: cue, ok: false, error, at: Date.now() };
      this.recordAudition('music-cue', cue, false, { error });
      this.updateMusicRefs();
      return { ok: false, error };
    }
    const unlocked = await this.ensureAudioUnlocked();
    if (!unlocked.ok) {
      const error = unlocked.error ?? 'Audio is locked.';
      this.musicLast = { kind: 'music', id: cue, ok: false, error, at: Date.now() };
      this.recordAudition('music-cue', cue, false, { error });
      this.updateMusicRefs();
      return { ok: false, error };
    }
    this.restoreMusicBus();
    if (!this.musicAuditionCue) this.originalMusicCue = this.currentMusicCue() ?? cue;
    this.musicAuditionCue = cue;
    this.musicSelected = cue;
    this.musicQuery = cue;
    try {
      audio.setMusicCue(cue);
    } catch (caught) {
      const error = errorMessage(caught);
      this.musicLast = { kind: 'music', id: cue, ok: false, error, at: Date.now() };
      this.recordAudition('music-cue', cue, false, { error });
      this.updateMusicRefs();
      return { ok: false, error };
    }
    // Wait for the real engine to report the cue playing (or its documented fallback).
    const ready = await waitFor(() => {
      const m = asRecord(readAudioDebug(this.app)?.music) ?? {};
      return m.requestedCue === cue && m.playingCue === cue && m.loading !== true;
    }, 20_000);
    const m = asRecord(readAudioDebug(this.app)?.music) ?? {};
    if (!ready) {
      const error = m.loading === true ? `Timed out loading the ${cue} cue (still loading after 20 s).` : `The ${cue} cue did not start (requested ${valueText(m.requestedCue)}, playing ${valueText(m.playingCue)}).`;
      this.musicLast = { kind: 'music', id: cue, ok: false, error, at: Date.now() };
      this.recordAudition('music-cue', cue, false, { error });
      this.updateMusicRefs();
      return { ok: false, error };
    }
    const fallbackNote = m.source !== 'pack' ? `source=${valueText(m.source)} (engine fallback)` : null;
    this.musicStoppedByPanel = false;
    this.musicLast = { kind: 'music', id: cue, ok: true, error: null, at: Date.now() };
    this.recordAudition('music-cue', cue, true, { note: fallbackNote ?? 'pack' });
    if (this.activeTab === 'music') this.renderActiveTab(false);
    this.updateMusicRefs();
    return { ok: true };
  }

  async stopMusic(): Promise<{ ok: boolean; error?: string }> {
    const audio = getAudio(this.app);
    if (!audio) return { ok: false, error: 'Audio engine unavailable.' };
    let ok = false;
    let error: string | null = null;
    try {
      if (typeof audio.stopMusic === 'function') {
        await audio.stopMusic(0.15);
        ok = true;
      } else {
        const good = this.muteMusicBusFallback();
        if (!good) error = 'This engine exposes neither stopMusic() nor a music bus to mute.';
        else ok = true;
      }
    } catch (caught) {
      error = errorMessage(caught);
    }
    if (ok) this.musicStoppedByPanel = true;
    this.musicLast = { kind: 'music-stop', id: 'stop', ok, error, at: Date.now() };
    this.recordAudition('music-stop', 'music', ok, { error });
    this.updateMusicRefs();
    return ok ? { ok: true } : { ok: false, error: error ?? 'Stop failed' };
  }

  private muteMusicBusFallback(): boolean {
    const audio = getAudio(this.app);
    try {
      const bus = asRecord(audio?.getBusNode?.('music'));
      const gain = asRecord(bus?.gain);
      if (!gain) return false;
      this.musicBusSavedGain = numberOrNull(gain.value) ?? 1;
      const ctx = asRecord(bus?.context);
      const now = numberOrNull(ctx?.currentTime) ?? 0;
      try {
        if (typeof gain.cancelScheduledValues === 'function') gain.cancelScheduledValues(now);
        if (typeof gain.setTargetAtTime === 'function') gain.setTargetAtTime(0, now, 0.02);
        else gain.value = 0;
      } catch {
        gain.value = 0;
      }
      this.musicBusMuted = true;
      return true;
    } catch {
      return false;
    }
  }

  async restoreGameMusic(): Promise<void> {
    this.restoreMusicBus();
    const cue = this.originalMusicCue ?? 'menu';
    const result = await this.playMusic(cue);
    if (result.ok) {
      this.originalMusicCue = cue;
      this.musicAuditionCue = null;
      this.toast(`Restored game music cue: ${cue}`, 'ok', 1600);
    }
  }

  private stopLoopTest(reason: string): void {
    if (!this.musicLoopBusy) return;
    this.musicLoopToken += 1;
    this.musicLoopBusy = false;
    if (this.musicLoopTest.status === 'running') {
      this.musicLoopTest = { ...this.musicLoopTest, status: 'stopped', error: `Stopped: ${reason}`, elapsedMs: this.musicLoopStartedAt ? Math.round(performance.now() - this.musicLoopStartedAt) : 0 };
      this.recordAudition('music-loop-test', this.musicLoopTest.cue ?? 'music', false, { error: `stopped: ${reason}` });
    }
    try {
      const audio = getAudio(this.app);
      const back = this.musicLoopPrevCue ?? this.originalMusicCue;
      if (back) audio?.setMusicCue?.(back);
      else if (this.musicLoopTest.cue) audio?.setMusicCue?.(this.musicLoopTest.cue);
    } catch {
      // ignore
    }
    this.musicLoopPrevCue = null;
    if (this.musicAuditionCue && this.musicAuditionCue !== this.originalMusicCue) {
      // keep the audition marker so close() restores the game's cue
    }
  }

  async runMusicLoopTest(cueOverride?: 'menu' | 'loading' | 'timed'): Promise<MusicLoopTestResult> {
    if (this.musicLoopBusy) return this.musicLoopTest;
    const audio = getAudio(this.app);
    if (!audio) {
      this.musicLoopTest = { ...emptyMusicLoopTest(), status: 'failed', error: 'Audio engine unavailable.' };
      this.updateMusicRefs();
      return this.musicLoopTest;
    }
    const unlocked = await this.ensureAudioUnlocked();
    if (!unlocked.ok) {
      this.musicLoopTest = { ...emptyMusicLoopTest(), status: 'failed', error: unlocked.error ?? 'Audio is locked.' };
      this.updateMusicRefs();
      return this.musicLoopTest;
    }
    if (typeof audio.seekMusic !== 'function') {
      this.musicLoopTest = {
        ...emptyMusicLoopTest(),
        status: 'failed',
        cue: cueOverride ?? this.musicSelected,
        error: 'seekMusic() is not exposed by this engine build, so the automated loop wrap test cannot run.',
      };
      this.updateMusicRefs();
      return this.musicLoopTest;
    }
    const cue = cueOverride ?? (this.musicSelected || this.currentMusicCue() || 'menu');
    const prevCue = this.currentMusicCue() ?? this.originalMusicCue ?? 'menu';
    const test: MusicLoopTestResult = { ...emptyMusicLoopTest(), status: 'running', cue, targetLoops: 2 };
    this.musicLoopTest = test;
    this.musicLoopBusy = true;
    this.musicLoopToken += 1;
    const token = this.musicLoopToken;
    this.musicLoopStartedAt = performance.now();
    this.restoreMusicBus();
    this.musicStoppedByPanel = false;
    this.musicLoopPrevCue = prevCue;
    if (!this.musicAuditionCue) this.originalMusicCue = prevCue;
    this.musicAuditionCue = prevCue;
    this.musicSelected = cue;
    this.musicLoopTest = test;
    this.updateMusicTestCard();
    if (this.activeTab === 'music') this.updateMusicRefs();
    const finish = async (): Promise<void> => {
      test.elapsedMs = Math.round(performance.now() - this.musicLoopStartedAt);
      if (token === this.musicLoopToken) {
        this.musicLoopBusy = false;
        this.musicLoopTest = { ...test };
        try {
          audio.setMusicCue?.(prevCue);
        } catch {
          // ignore
        }
        this.musicLoopPrevCue = null;
        this.musicAuditionCue = prevCue === this.originalMusicCue ? null : prevCue;
        this.recordAudition('music-loop-test', test.cue ?? cue, test.status === 'completed', { error: test.error, note: test.status === 'completed' ? `${test.loopsCompleted} wraps` : undefined });
        this.musicLast = { kind: 'music-loop-test', id: test.cue ?? cue, ok: test.status === 'completed', error: test.error, at: Date.now() };
        this.updateMusicRefs();
        if (this.activeTab === 'music') this.renderActiveTab(false);
      }
    };
    try {
      audio.setMusicCue?.(cue);
      const ready = await waitFor(() => {
        if (token !== this.musicLoopToken) return true;
        const m = asRecord(readAudioDebug(this.app)?.music) ?? {};
        return m.playingCue === cue && m.loading !== true && m.source === 'pack' && typeof m.loopEnd === 'number';
      }, 20_000);
      if (token !== this.musicLoopToken) {
        await finish();
        return this.musicLoopTest;
      }
      let m = asRecord(readAudioDebug(this.app)?.music) ?? {};
      if (!ready) {
        if (m.playingCue === cue && m.source && m.source !== 'pack') {
          test.error = `Engine fell back to ${valueText(m.source)} audio for ${cue}, so there are no pack loop points to test.`;
        } else {
          test.error = `Timed out waiting for the ${cue} cue to play from the pack (requested ${valueText(m.requestedCue)}, playing ${valueText(m.playingCue)}).`;
        }
        test.status = 'failed';
        await finish();
        return this.musicLoopTest;
      }
      test.loopStartSec = numberOrNull(m.loopStart) ?? 0;
      test.loopEndSec = numberOrNull(m.loopEnd);
      test.seamMode = typeof m.seamMode === 'string' ? m.seamMode : null;
      test.seamCrossfadeMs = numberOrNull(m.seamCrossfadeMs);
      test.positionSource = typeof m.positionSec === 'number' ? 'engine' : 'unavailable';
      test.loopCountSource = typeof m.loopCount === 'number' ? 'engine' : 'unavailable';
      test.loopsObservedStart = numberOrNull(m.loopCount);
      test.positionStartSec = numberOrNull(m.positionSec);
      this.musicLoopTest = { ...test };
      if (this.activeTab === 'music') this.renderActiveTab(false);
      if (test.loopEndSec === null) {
        test.status = 'failed';
        test.error = 'Engine did not expose loopEnd (source may be the synth fallback).';
        await finish();
        return this.musicLoopTest;
      }
      if (test.positionSource === 'unavailable' || test.loopCountSource === 'unavailable') {
        test.status = 'failed';
        test.error = 'Engine does not expose positionSec and loopCount yet; cannot verify loop wraps.';
        await finish();
        return this.musicLoopTest;
      }
      for (let wrap = 1; wrap <= test.targetLoops; wrap += 1) {
        if (token !== this.musicLoopToken) break;
        const seekTo = Math.max(test.loopStartSec + 0.05, test.loopEndSec - 0.35);
        let seekOk = false;
        try {
          seekOk = Boolean(audio.seekMusic(seekTo));
        } catch {
          seekOk = false;
        }
        if (!seekOk) {
          test.error = `seekMusic(${seekTo.toFixed(2)}) returned false on wrap ${wrap}.`;
          test.status = 'failed';
          break;
        }
        if (wrap === 1) {
          // seekMusic() resets loopCount to 0 synchronously: read the post-seek baseline
          // immediately (a timeout here would be starved by slow frames and miss the wrap).
          const afterSeek = asRecord(readAudioDebug(this.app)?.music) ?? {};
          test.loopsObservedStart = numberOrNull(afterSeek.loopCount) ?? 0;
          this.musicLoopTest = { ...test };
        }
        const wrapped = await waitFor(() => {
          if (token !== this.musicLoopToken) return true;
          const next = asRecord(readAudioDebug(this.app)?.music) ?? {};
          m = next;
          return typeof next.loopCount === 'number' && next.loopCount > 0;
        }, 4_500);
        if (token !== this.musicLoopToken) break;
        if (!wrapped) {
          test.error = `Loop wrap ${wrap} was not observed within 4.5 s (position ${typeof m.positionSec === 'number' ? m.positionSec.toFixed(2) : 'N/A'} s).`;
          test.status = 'failed';
          break;
        }
        test.loopsCompleted = wrap;
        test.loopsObservedEnd = numberOrNull(m.loopCount);
        test.positionEndSec = numberOrNull(m.positionSec);
        test.seamMode = typeof m.seamMode === 'string' ? m.seamMode : test.seamMode;
        test.seamCrossfadeMs = numberOrNull(m.seamCrossfadeMs) ?? test.seamCrossfadeMs;
        this.musicLoopTest = { ...test };
        this.updateMusicTestCard();
        await new Promise<void>((resolve) => setTimeout(resolve, 140));
      }
      if (token === this.musicLoopToken) {
        if (test.status === 'running') test.status = 'completed';
        this.musicLoopTest = { ...test };
      }
    } catch (caught) {
      test.status = 'failed';
      test.error = errorMessage(caught);
      this.musicLoopTest = { ...test };
    }
    await finish();
    return this.musicLoopTest;
  }

  // =========================================================================
  // 6. VEHICLE INSPECTION
  // =========================================================================

  private vehiclesPanelHtml(): string {
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Vehicle inspection</h2><span class="diag-h-note" data-diag-ref="veh-counts">${CATALOG_COUNTS.showroomVehicles} vehicles · ${CATALOG_COUNTS.glbVehicles} GLBs</span></div>
        <div class="diag-banner" data-diag-ref="veh-message" hidden></div>
        <dl class="diag-kv">
          <dt>Active studio</dt><dd data-diag-ref="veh-active-studio">not open</dd>
          <dt>Studio fleet state</dt><dd data-diag-ref="veh-studio-fleet">—</dd>
          <dt>Career fleet</dt><dd data-diag-ref="veh-career">—</dd>
          <dt>Career model state</dt><dd data-diag-ref="veh-career-state">—</dd>
        </dl>
        <div class="diag-btn-row" style="margin-top:8px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--primary" data-diag-action="vehicle-open-studio">Open Vehicle Asset Studio</button>
          <button type="button" class="diag-btn diag-btn--sm" data-diag-action="vehicle-close-studio" hidden>Close studio</button>
          <button type="button" class="diag-btn diag-btn--sm diag-btn--ghost" data-diag-action="vehicle-refresh">Refresh fit reports</button>
        </div>
        <p class="diag-note" style="margin-top:6px">Selecting a row opens the real Vehicle Asset Studio on that vehicle. If a shift is active it is parked first so it can be resumed from Home. The studio closes with this panel if the panel opened it. During a soak, studio buttons are disabled — stop the soak first.</p>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">Fleet bay fit reports</h2><span class="diag-h-note" data-diag-ref="veh-fit-source">—</span></div>
        <div data-diag-ref="veh-fit"><p class="diag-note">Checking for the fleet-fit API…</p></div>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-toolbar">
          <input class="diag-input diag-search" type="search" data-diag-input="veh-search" placeholder="Search vehicle, fleet code, badge…" aria-label="Search showroom vehicles" autocomplete="off" spellcheck="false" value="${escapeHtml(this.vehicleQuery)}" />
          <span class="diag-list-count" data-diag-ref="veh-list-count"></span>
        </div>
        <div class="diag-chips" data-diag-ref="veh-groups" style="margin-top:8px">${this.vehicleChipsHtml()}</div>
      </div>
      <div class="diag-veh-grid" data-diag-ref="veh-list">${this.vehicleListHtml()}</div>
      <p class="diag-note">Catalog: ${CATALOG_COUNTS.fleetModels} supplied GLB models → ${CATALOG_COUNTS.showroomVehicles} showroom slots (${CATALOG_COUNTS.glbVehicles} mapped, ${CATALOG_COUNTS.showroomVehicles - CATALOG_COUNTS.glbVehicles} procedural-only). Triangles are the supplied source counts; live active-model status comes from <code>getDebugState()</code> / the studio.</p>`;
  }

  private vehicleChipsHtml(): string {
    const groups: Array<{ id: string; label: string; count: number }> = [
      { id: 'all', label: 'All', count: CATALOG_COUNTS.showroomVehicles },
      ...SHOWROOM_GROUPS.map((group) => ({ id: group.id, label: group.label, count: buildVehicleRows().filter((row) => row.group === group.id).length })),
    ];
    return groups
      .map(
        (group) =>
          `<button type="button" class="diag-chip-btn" data-diag-action="veh-group" data-group="${group.id}" aria-pressed="${this.vehicleGroup === group.id}">${escapeHtml(group.label)} <span class="diag-chip-count">${group.count}</span></button>`,
      )
      .join('');
  }

  private updateVehicleChips(): void {
    for (const chip of this.root.querySelectorAll<HTMLElement>('[data-diag-action="veh-group"]')) {
      chip.setAttribute('aria-pressed', chip.dataset.group === this.vehicleGroup ? 'true' : 'false');
    }
  }

  private filteredVehicles() {
    const query = this.vehicleQuery.trim().toLowerCase();
    const state = readVehiclesState(this.app);
    const careerShowroomId = careerShowroomVehicleId(state.careerVehicleId);
    const rows = buildVehicleRows(state.showroomVehicleId, state.showroomFleetStates, careerShowroomId);
    return rows.filter((row) => {
      if (this.vehicleGroup !== 'all' && row.group !== this.vehicleGroup) return false;
      if (!query) return true;
      return `${row.id} ${row.name} ${row.badge} ${row.fleet ?? 'procedural'} ${row.group} ${row.statusLabel}`.toLowerCase().includes(query);
    });
  }

  private vehicleListHtml(): string {
    const rows = this.filteredVehicles();
    if (rows.length === 0) return `<div class="diag-empty">No showroom vehicles match this search / group.</div>`;
    return rows
      .map((row) => {
        const groupLabel = VEHICLE_GROUP_LABELS[row.group] ?? row.group;
        const stateText = row.fleetState ?? (row.fleet ? 'not loaded' : 'procedural-only');
        return `<div class="diag-veh" data-vehicle-row="${escapeHtml(row.id)}" data-active="${row.activeShowroom}">
          <div class="diag-veh-top">
            <span class="diag-veh-badge">${escapeHtml(row.badge)}</span>
            <span class="diag-veh-name">${escapeHtml(row.name)}</span>
            <span class="diag-tag" data-tone="${row.status === 'gameplay' ? 'cyan' : row.status === 'showroom-variant' ? 'violet' : 'amber'}">${escapeHtml(row.statusLabel)}</span>
            <span class="diag-tag" data-vehicle-active-tag${row.activeShowroom ? '' : ' hidden'}>viewing</span>
          </div>
          <div class="diag-veh-meta">
            ${escapeHtml(row.id)} · ${escapeHtml(groupLabel)} · fleet <strong>${escapeHtml(row.fleet ?? 'procedural')}</strong> · ${row.triangles !== null ? `${row.triangles.toLocaleString('en-GB')} tris` : 'no GLB'} · ${row.assetId ? escapeHtml(row.assetId) : 'procedural rig'}
          </div>
          <div class="diag-veh-bottom">
            <span class="diag-veh-state" data-vehicle-state="${escapeHtml(row.id)}" data-tone="${toneFor(row.fleetState ?? (row.fleet ? 'idle' : 'procedural-only'))}">${escapeHtml(stateText)}</span>
            <button type="button" class="diag-btn diag-btn--sm" data-diag-action="vehicle-select" data-vehicle-id="${escapeHtml(row.id)}">Select in studio</button>
          </div>
        </div>`;
      })
      .join('');
  }

  private renderVehicleList(): void {
    const list = this.ref('veh-list');
    if (list) list.innerHTML = this.vehicleListHtml();
    const rows = this.filteredVehicles();
    this.setText('veh-list-count', `${rows.length} of ${CATALOG_COUNTS.showroomVehicles} vehicles`);
    this.updateVehicleChips();
    this.updateVehicleRowStates();
    this.updateVehicleRefs();
  }

  private updateVehicleRowStates(): void {
    const state = readVehiclesState(this.app);
    for (const row of this.root.querySelectorAll<HTMLElement>('[data-vehicle-row]')) {
      const id = row.dataset.vehicleRow ?? '';
      const active = state.showroomVehicleId === id;
      row.dataset.active = active ? 'true' : 'false';
      const tag = row.querySelector<HTMLElement>('[data-vehicle-active-tag]');
      if (tag) tag.hidden = !active;
      const stateEl = row.querySelector<HTMLElement>('[data-vehicle-state]');
      if (stateEl) {
        let label = state.showroomFleetStates[id] ?? null;
        if (!label) {
          if (state.careerVehicleId && careerShowroomVehicleId(state.careerVehicleId) === id) {
            const fleet = asRecord(state.career?.fleet);
            label = `career: ${valueText(fleet?.status ?? 'active')}`;
          } else {
            const base = buildVehicleRows(state.showroomVehicleId, state.showroomFleetStates, careerShowroomVehicleId(state.careerVehicleId)).find((candidate) => candidate.id === id);
            label = base?.fleetState ?? (base?.fleet ? 'not loaded' : 'procedural-only');
          }
        }
        const tone = label.startsWith('career:') ? 'cyan' : toneFor(label.replace(/^career:\s*/, ''));
        if (stateEl.textContent !== label) stateEl.textContent = label;
        if (stateEl.dataset.tone !== tone) stateEl.dataset.tone = tone;
      }
    }
  }

  private updateVehicleRefs(): void {
    const state = readVehiclesState(this.app);
    const showroom = state.activeShowroom;
    const fleet = asRecord(showroom?.fleet) ?? null;
    const soakActive = Boolean(this.soakRun?.active || this.soakStarting || this.soakFinalizing);
    this.setText('veh-counts', `${CATALOG_COUNTS.showroomVehicles} vehicles · ${CATALOG_COUNTS.glbVehicles} GLBs · ${CATALOG_COUNTS.showroomVehicles - CATALOG_COUNTS.glbVehicles} procedural-only`);
    this.setText(
      'veh-active-studio',
      showroom ? `${valueText(showroom.vehicleName)} (${valueText(showroom.vehicleId)}) · ${showroom.ready ? 'ready' : 'loading'}${showroom.error ? ` · error: ${shorten(String(showroom.error), 80)}` : ''}` : 'not open',
    );
    this.setTone('veh-studio-fleet', fleet?.status === 'glb' ? 'good' : fleet?.status === 'fallback' ? 'bad' : fleet?.status === 'procedural' ? 'muted' : 'warn');
    this.setText('veh-studio-fleet', fleet ? `${valueText(fleet.status)} · model ${valueText(fleet.model)} · ${valueText(fleet.source)}${fleet.reason ? ` · ${shorten(String(fleet.reason), 80)}` : ''}` : '—');
    const careerFleet = asRecord(state.career?.fleet) ?? null;
    this.setText('veh-career', state.career?.vehicleId ? `${valueText(state.career.vehicleId)}${state.career.playLevelId ? ` · ${valueText(state.career.playLevelId)}` : ''}` : 'no active career truck');
    this.setText('veh-career-state', careerFleet ? `${valueText(careerFleet.status)} · model ${valueText(careerFleet.model)} · ${valueText(careerFleet.source)}${careerFleet.reason ? ` · ${shorten(String(careerFleet.reason), 80)}` : ''}` : '—');
    this.setTone('veh-career-state', careerFleet?.status === 'glb' ? 'good' : careerFleet?.status === 'fallback' ? 'bad' : 'muted');

    const msg = this.vehicleMessage;
    this.setBanner('veh-message', msg ? (msg.kind === 'ok' ? 'ok' : msg.kind === 'error' ? 'error' : 'info') : null, msg?.text ?? '');
    const openBtn = this.root.querySelector<HTMLButtonElement>('[data-diag-action="vehicle-open-studio"]');
    if (openBtn) {
      openBtn.disabled = soakActive || this.vehicleBusy;
      openBtn.dataset.busy = this.vehicleBusy ? 'true' : 'false';
      openBtn.textContent = this.vehicleBusy ? 'Opening studio…' : showroom ? 'Focus Vehicle Asset Studio' : 'Open Vehicle Asset Studio';
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-diag-action="vehicle-select"]')) {
      button.disabled = soakActive || this.vehicleBusy;
      if (soakActive) button.title = 'Stop the soak before opening the Vehicle Asset Studio';
    }
    const closeBtn = this.root.querySelector<HTMLButtonElement>('[data-diag-action="vehicle-close-studio"]');
    if (closeBtn) closeBtn.hidden = !showroom;
    if (soakActive && !msg) this.setBanner('veh-message', 'info', 'Soak running: studio controls are locked until the soak stops, so the run is not disturbed.');
    this.updateVehicleRowStates();
    this.updateFitHtml();
  }

  private updateFitHtml(): void {
    const host = this.ref('veh-fit');
    if (!host) return;
    const rows = this.fitRuntimeRows;
    this.setText('veh-fit-source', this.fitSources.length ? this.fitSources.join(' + ') : 'no fit API yet');
    if (this.fitLoading && rows.length === 0) {
      host.innerHTML = '<p class="diag-note">Reading fleet-fit reports…</p>';
      return;
    }
    if (rows.length === 0) {
      host.innerHTML = `<p class="diag-note">${escapeHtml(this.fitNote || 'No fleet bay fit API present in this build. When the fleet-fit getters expose career / flatbed rows, they will appear here.')}</p>`;
      return;
    }
    const career = rows.filter((row) => row.kind === 'career');
    const flatbed = rows.filter((row) => row.kind === 'flatbed');
    const rowHtml = (row: AnyRecord) => {
      const checks = Array.isArray(row.checks) ? (row.checks as AnyRecord[]) : [];
      const failed = checks.filter((check) => check.ok === false);
      const ok = row.ok !== false;
      const names = checks.map((check) => `${check.ok === false ? '✗' : '✓'} ${valueText(check.name)}`).join(' · ');
      return `<div class="diag-row" style="flex-direction:column;align-items:stretch;gap:4px">
        <div class="diag-row-top">
          <span class="diag-id">${escapeHtml(valueText(row.label ?? row.id))}</span>
          <span class="diag-tag" data-tone="${ok ? 'green' : 'red'}">${escapeHtml(valueText(row.code))}</span>
          <span class="diag-tag" data-tone="${row.measured === true ? 'cyan' : 'amber'}">${row.measured === true ? 'measured' : 'planned'}</span>
          <span class="diag-tag" data-tone="${ok ? 'green' : 'red'}">${ok ? 'fit ok' : `${failed.length || 'some'} check${failed.length === 1 ? '' : 's'} failed`}</span>
        </div>
        <div class="diag-row-meta">${escapeHtml(valueText(row.kind))} · checks: ${escapeHtml(shorten(names || 'none reported', 300))}</div>
        ${Array.isArray(row.notes) && row.notes.length > 0 ? `<div class="diag-row-meta">${escapeHtml(shorten(row.notes.join(' · '), 300))}</div>` : ''}
      </div>`;
    };
    host.innerHTML = `
      <div class="diag-grid diag-grid--2" style="margin-bottom:8px">
        <div class="diag-stat"><span class="diag-stat-label">Career fit rows</span><span class="diag-stat-value">${career.length} <small>${career.filter((row) => row.measured === true).length} measured</small></span></div>
        <div class="diag-stat"><span class="diag-stat-label">Flatbed fit rows</span><span class="diag-stat-value">${flatbed.length} <small>${flatbed.filter((row) => row.measured === true).length} measured</small></span></div>
      </div>
      <div class="diag-list">${[...career, ...flatbed].map(rowHtml).join('')}</div>
      <p class="diag-note" style="margin-top:6px">Fleet bay fit reports are computed by the fleet-fit module; <em>planned</em> rows use design bounds, <em>measured</em> rows only appear once the truck's GLB is active. ${escapeHtml(this.fitNote)}</p>`;
  }

  async refreshFitReports(force = false): Promise<void> {
    if (this.fitLoading) return;
    const now = performance.now();
    if (!force && now - this.lastFitRefreshAt < 2000 && this.fitRuntimeRows.length > 0) return;
    this.lastFitRefreshAt = now;
    this.fitLoading = true;
    const sources: string[] = [];
    let rows: AnyRecord[] = [];
    try {
      // Static plan (all 11 vehicles) when the fleet-fit module exposes it. Kept dynamic
      // so the diagnostics chunk still builds if the module lands later.
      if (this.fitStaticRows === null) {
        try {
          const mod = await import('../render/fleet-fit');
          const plan = typeof mod.getFleetFitPlan === 'function' ? mod.getFleetFitPlan() : null;
          if (Array.isArray(plan)) {
            this.fitStaticRows = plan as AnyRecord[];
            sources.push('getFleetFitPlan (static plan)');
          } else {
            this.fitStaticRows = [];
          }
        } catch {
          this.fitStaticRows = null;
        }
      }
      if (this.fitStaticRows && this.fitStaticRows.length > 0) {
        rows = [...this.fitStaticRows];
        sources.push('getFleetFitPlan (static plan)');
      }
      // Runtime rows: career scene + active forklift shift; overlay by kind+code.
      const overlay: AnyRecord[] = [];
      const app = this.app as AnyRecord | null;
      const scene = asRecord(app?.scene);
      try {
        const career = typeof scene?.getFleetFitReport === 'function' ? scene.getFleetFitReport() : null;
        if (career && Array.isArray((career as AnyRecord).rows)) {
          overlay.push(...((career as AnyRecord).rows as AnyRecord[]));
          sources.push('scene.getFleetFitReport()');
        }
      } catch {
        // ignore
      }
      try {
        const ff = asRecord(app?.forklift);
        const fr = ff && typeof ff.getFleetFitReport === 'function' ? ff.getFleetFitReport() : null;
        if (fr && Array.isArray((fr as AnyRecord).rows)) {
          overlay.push(...((fr as AnyRecord).rows as AnyRecord[]));
          sources.push('forklift.getFleetFitReport()');
        }
      } catch {
        // ignore
      }
      const probe = probeFleetFit(this.app);
      if (probe.data && Array.isArray(probe.data.rows) && overlay.length === 0) {
        overlay.push(...(probe.data.rows as AnyRecord[]));
        if (probe.source) sources.push(probe.source);
      }
      for (const row of overlay) {
        const key = `${valueText(row.kind)}:${valueText(row.code)}:${valueText(row.id)}`;
        const index = rows.findIndex((candidate) => `${valueText(candidate.kind)}:${valueText(candidate.code)}:${valueText(candidate.id)}` === key);
        if (index >= 0) rows[index] = row;
        else rows.push(row);
      }
      this.fitRuntimeRows = rows;
      this.fitSources = [...new Set(sources)];
      this.fitNote = overlay.length > 0 ? `${overlay.length} measured/runtime row${overlay.length === 1 ? '' : 's'} overlaid by kind + code.` : rows.length > 0 ? 'Showing the static design plan until truck rigs are built.' : 'No fleet bay fit API is present in this build.';
    } catch (caught) {
      this.fitNote = `Fleet-fit probe failed: ${errorMessage(caught)}`;
    } finally {
      this.fitLoading = false;
      this.lastFitRefreshAt = performance.now();
    }
    if (this.activeTab === 'vehicles' && this.open_) {
      this.updateFitHtml();
      this.setText('veh-fit-source', this.fitSources.length ? this.fitSources.join(' + ') : 'no fit API yet');
    }
  }

  async openVehicleStudio(vehicleId?: string): Promise<{ ok: boolean; error?: string }> {
    if (this.soakRun?.active || this.soakStarting || this.soakFinalizing) {
      const error = 'A soak is running. Stop it before opening the Vehicle Asset Studio.';
      this.vehicleMessage = { kind: 'error', text: error };
      this.updateVehicleRefs();
      return { ok: false, error };
    }
    if (!this.app) return { ok: false, error: 'Game is unavailable.' };
    if (this.vehicleBusy) return { ok: false, error: 'Studio is already opening.' };
    this.vehicleBusy = true;
    this.vehicleMessage = null;
    this.updateVehicleRefs();
    const result = await ensureVehicleStudio(this.app, vehicleId ?? null);
    this.vehicleBusy = false;
    if (result.ok) {
      if (result.openedNow) {
        this.openedStudioByDiag = true;
      }
      if (this.pausedTicket.mode === 'session' && readScreen(this.app) === 'home') {
        this.pausedTicket = { mode: 'none', screenAtOpen: 'home', note: 'left the paused shift for the studio' };
      }
      if (this.pausedTicket.mode === 'forklift' && !this.app.forklift) {
        this.pausedTicket = { mode: 'none', screenAtOpen: readScreen(this.app), note: 'left Forklift Frenzy for the studio' };
      }
      this.vehicleMessage = {
        kind: 'ok',
        text: result.openedNow ? `Opened Vehicle Asset Studio${vehicleId ? ` on ${vehicleId}` : ''}. Telemetry now reads the studio renderer.` : `Selected ${vehicleId ?? 'the current vehicle'} in the open studio.`,
      };
      this.audioEvents.push({ at: Date.now(), kind: `studio opened via diagnostics${vehicleId ? ` → ${vehicleId}` : ''}` });
      this.trimAudioEvents();
      this.originalMusicCue = this.currentMusicCue() ?? 'menu';
      this.musicAuditionCue = null;
      this.updateLivebar();
      this.updateVehicleRefs();
      return { ok: true };
    }
    this.vehicleMessage = { kind: 'error', text: result.error };
    this.updateVehicleRefs();
    this.toast(result.error, 'error', 3200);
    return { ok: false, error: result.error };
  }

  async closeStudioFromPanel(): Promise<void> {
    if (!this.app) return;
    await runtimeCloseVehicleStudio(this.app);
    this.openedStudioByDiag = false;
    this.vehicleMessage = { kind: 'info', text: 'Vehicle Asset Studio closed.' };
    this.updateVehicleRefs();
  }

  // =========================================================================
  // 7. SOAK TESTS
  // =========================================================================

  private soakPanelHtml(): string {
    const scenario = SOAK_SCENARIOS.find((item) => item.id === this.soakScenario) ?? SOAK_SCENARIOS[0];
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Soak test</h2><span class="diag-h-note" data-diag-ref="soak-mode-tag">real wall-clock</span></div>
        <label class="diag-field">
          <span class="diag-field-label">Scenario</span>
          <select class="diag-select" data-diag-input="soak-scenario" aria-label="Soak scenario">
            ${SOAK_SCENARIOS.map((item) => `<option value="${item.id}"${item.id === this.soakScenario ? ' selected' : ''}>${escapeHtml(item.label)}</option>`).join('')}
          </select>
        </label>
        <p class="diag-note" style="margin-top:5px" data-diag-ref="soak-scenario-desc">${escapeHtml(scenario.description)}</p>
        <div class="diag-soak-buttons" style="margin-top:10px">
          ${STANDARD_SOAK_MINUTES.map(
            (minutes) =>
              `<button type="button" class="diag-soak-btn" data-diag-action="soak-start" data-minutes="${minutes}"><strong>${minutes}</strong><small>minutes · real clock</small></button>`,
          ).join('')}
        </div>
        <div class="diag-banner" data-diag-ref="soak-error" data-kind="error" hidden></div>
        <p class="diag-note" style="margin-top:8px"><strong>Debug short runs:</strong> open <code>?diag=1&amp;soak=5</code> or call <code>window.__loadoutDiag.startSoak({ seconds: 5 })</code> (${DEBUG_SOAK_MIN_SECONDS}–${DEBUG_SOAK_MAX_SECONDS} s). The three buttons above always run real 10 / 20 / 30-minute wall-clock soaks; a debug run is labelled as such in the session and report.</p>
        <div class="diag-btn-row" style="margin-top:8px">
          <button type="button" class="diag-btn diag-btn--sm diag-btn--danger" data-diag-action="soak-stop">Stop soak</button>
          <button type="button" class="diag-btn diag-btn--sm" data-diag-action="soak-park-home" hidden>Park shift &amp; return Home</button>
          <span class="diag-tag" data-diag-ref="soak-wake-chip">Wake Lock: —</span>
        </div>
      </div>
      <div data-diag-ref="soak-status">${this.soakStatusHtml()}</div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">Soak sessions</h2><span class="diag-h-note" data-diag-ref="soak-session-count">${this.soakSessions.length} recorded · last ${Math.min(6, this.soakSessions.length)} kept</span></div>
        <div data-diag-ref="soak-sessions">${this.soakSessionsHtml()}</div>
      </div>
      <div class="diag-card diag-card--flat">
        <h2 class="diag-h">Policy: visibility, wake lock, saves</h2>
        <ul class="diag-note" style="margin:6px 0 0;padding-left:18px">
          <li><strong>Wall clock.</strong> The countdown runs from the start tap to the requested deadline even if the page is hidden. Real buttons: 10 / 20 / 30 minutes. Debug runs (2–120 s) are API/URL-only and marked <code>debug: true</code>.</li>
          <li><strong>Hidden page.</strong> Sampling pauses; the hidden span is recorded as a visibility gap and excluded from frame samples. On return the app's visibility pause dialog is dismissed to resume the same shift (or Job 001 is restarted if it ended). The soak still completes at its wall-clock deadline.</li>
          <li><strong>Wake Lock.</strong> <code>navigator.wakeLock.request('screen')</code> is requested on start and re-requested on return. Status is shown here and in the session/report; if unsupported or denied, the screen may sleep and the gap is recorded honestly.</li>
          <li><strong>Saves.</strong> The pre-soak <code>save</code>, parked shift, and forklift/truss storage are snapshotted and restored when the run ends. The idle soak does not complete a level. A pre-existing parked shift is preserved. <code>saveUnchanged</code> records whether the save bytes stayed identical.</li>
          <li><strong>One run.</strong> A second start is refused while a soak is starting, running, or finishing. Closing the panel stops an active soak (recorded as <code>stopped · panel-closed</code>).</li>
          <li><strong>Bounded data.</strong> At most ${SOAK_SAMPLE_CAPACITY} samples, ${AUDIO_EVENT_CAPACITY} audio events, ${HISTORY_CAPACITY} one-second history points and 6 sessions are kept.</li>
        </ul>
      </div>`;
  }

  private soakStatusHtml(): string {
    const now = performance.now();
    const run = this.soakRun;
    if (this.soakStarting) {
      return `<div class="diag-card diag-card--accent" data-soak-status="starting"><div class="diag-soak-state"><span class="diag-soak-state-label">STARTING</span></div><p class="diag-sub">Preparing the ${escapeHtml(soakScenarioLabel(this.soakScenario))} scenario, snapshotting saves…</p></div>`;
    }
    if (this.soakFinalizing) {
      return `<div class="diag-card diag-card--accent" data-soak-status="finishing"><div class="diag-soak-state"><span class="diag-soak-state-label">FINISHING</span></div><p class="diag-sub">Stopping audio, leaving the scenario and restoring the pre-soak save/shift snapshot…</p></div>`;
    }
    if (run && run.active) {
      const remaining = run.remainingMs(now);
      const progress = run.progress(now) * 100;
      const last = run.samples[run.samples.length - 1] ?? null;
      const live = last ?? null;
      return `<div class="diag-card diag-card--accent" data-soak-status="${run.status}">
        <div class="diag-soak-state">
          <span class="diag-soak-state-label">${run.status === 'warmup' ? 'WARM-UP' : 'RUNNING'}</span>
          <span class="diag-tag" data-tone="${run.plan.debug ? 'amber' : 'green'}">${run.plan.debug ? 'debug short run' : 'real wall-clock'}</span>
          <span class="diag-tag">${escapeHtml(soakScenarioLabel(run.plan.scenario))}</span>
        </div>
        <div class="diag-fps-hero" style="margin:7px 0 8px">
          <span class="diag-countdown" data-diag-ref="soak-countdown">${fmtClock(remaining)}</span>
          <span class="diag-fps-hero-unit">remaining of ${fmtDuration(run.plan.requestedMs)}</span>
          <span class="diag-fps-hero-delta">${fmtDuration(run.elapsedMs(now))} elapsed</span>
        </div>
        <div class="diag-progress" data-state="${run.status}" role="progressbar" aria-label="Soak progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}"><i style="width:${progress.toFixed(1)}%"></i></div>
        <div class="diag-grid" style="margin-top:9px">
          <div class="diag-stat"><span class="diag-stat-label">Samples</span><span class="diag-stat-value">${run.samples.length}<small>/ ${SOAK_SAMPLE_CAPACITY} cap</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">FPS · last sample</span><span class="diag-stat-value">${live ? fmtNumber(live.fps, 1) : '—'}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Avg frame</span><span class="diag-stat-value">${live ? fmtNumber(live.avgMs, 1) : '—'}<small>ms</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">p95 frame</span><span class="diag-stat-value">${live ? fmtNumber(live.p95Ms, 1) : '—'}<small>ms</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">Draw calls</span><span class="diag-stat-value">${live && live.drawCalls !== null ? live.drawCalls : 'N/A'}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Triangles</span><span class="diag-stat-value">${live && live.triangles !== null ? live.triangles.toLocaleString('en-GB') : 'N/A'}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">JS heap</span><span class="diag-stat-value">${live && live.heapMb !== null ? `${fmtNumber(live.heapMb, 1)} MB` : 'N/A (Safari)'}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Hidden gaps</span><span class="diag-stat-value">${run.visibilityEvents.length}<small>· ${fmtDuration(run.hiddenMs)}</small></span></div>
        </div>
        <dl class="diag-kv" style="margin-top:9px">
          <dt>plan</dt><dd>${run.plan.debug ? `debug ${run.plan.requestedMs / 1000}s` : `${run.plan.requestedMs / 60000} min real clock`} · warm-up ${fmtDuration(run.plan.warmupMs)} · every ${fmtDuration(run.plan.sampleIntervalMs)}</dd>
          <dt>wake lock</dt><dd data-tone="${toneFor(this.soakWakeLock.info.status)}">${escapeHtml(this.soakWakeLock.info.status)}${this.soakWakeLock.info.error ? ` — ${escapeHtml(shorten(this.soakWakeLock.info.error, 100))}` : ''}${this.soakWakeLock.info.supported ? '' : ' (not supported by this browser)'}</dd>
          <dt>rearm</dt><dd>${escapeHtml(run.rearm ?? 'no visibility pause yet')}</dd>
          <dt>scenario state</dt><dd>${escapeHtml(this.soakLiveStateLabel())}</dd>
        </dl>
        ${run.notes.length ? `<p class="diag-note" style="margin-top:6px">${run.notes.map((note) => escapeHtml(note)).join(' · ')}</p>` : ''}
      </div>`;
    }
    const session = this.lastSoakSession;
    if (session) {
      const s = session.summary;
      return `<div class="diag-card ${session.status === 'completed' ? 'diag-card--accent' : 'diag-card--warn'}" data-soak-status="${session.status}">
        <div class="diag-soak-state">
          <span class="diag-soak-state-label">${escapeHtml(session.status.toUpperCase())}</span>
          <span class="diag-tag" data-tone="${session.debug ? 'amber' : 'green'}">${session.debug ? 'debug short run' : 'real wall-clock'}</span>
          <span class="diag-tag">${escapeHtml(session.scenarioLabel)}</span>
          <span class="diag-list-count">${escapeHtml(session.id)}</span>
        </div>
        <div class="diag-fps-hero" style="margin:7px 0 8px">
          <span class="diag-countdown">${fmtDuration(session.elapsedMs)}</span>
          <span class="diag-fps-hero-unit">wall clock · requested ${fmtDuration(session.requestedMs)}</span>
        </div>
        <div class="diag-progress" data-state="${session.status}"><i style="width:${(session.elapsedMs / Math.max(1, session.requestedMs) * 100).toFixed(1)}%"></i></div>
        <div class="diag-grid" style="margin-top:9px">
          <div class="diag-stat"><span class="diag-stat-label">Avg FPS</span><span class="diag-stat-value">${fmtNumber(s.avgFps, 1)}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Min FPS</span><span class="diag-stat-value">${fmtNumber(s.minFps, 1)}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Avg frame</span><span class="diag-stat-value">${fmtNumber(s.avgFrameMs, 1)}<small>ms</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">Worst p95</span><span class="diag-stat-value">${fmtNumber(s.worstP95Ms, 1)}<small>ms</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">Worst p99</span><span class="diag-stat-value">${fmtNumber(s.worstP99Ms, 1)}<small>ms</small></span></div>
          <div class="diag-stat"><span class="diag-stat-label">1% low (mean)</span><span class="diag-stat-value">${fmtNumber(s.onePercentLowFpsMean, 1)}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">Samples</span><span class="diag-stat-value">${s.sampleCount}</span></div>
          <div class="diag-stat"><span class="diag-stat-label">&gt;50 ms frames</span><span class="diag-stat-value">${s.longFrames}</span></div>
        </div>
        <dl class="diag-kv" style="margin-top:9px">
          <dt>JS heap</dt><dd>${s.heap.samples ? `${fmtNumber(s.heap.startMb, 1)} → ${fmtNumber(s.heap.endMb, 1)} MB · peak ${fmtNumber(s.heap.peakMb, 1)} · Δ ${fmtNumber(s.heap.deltaMb, 1)} MB` : 'N/A (not exposed by this browser)'}</dd>
          <dt>draw calls</dt><dd>${s.drawCalls.samples ? `avg ${fmtNumber(s.drawCalls.avg, 0)} · max ${fmtNumber(s.drawCalls.max, 0)}` : 'N/A'}</dd>
          <dt>triangles</dt><dd>${s.triangles.samples ? `avg ${fmtNumber(s.triangles.avg, 0)} · max ${fmtNumber(s.triangles.max, 0)}` : 'N/A'}</dd>
          <dt>audio</dt><dd>${s.audio ? `music failures ${s.audio.musicFailures} · voice errors ${s.audio.voiceErrors} · yard failures ${s.audio.yardFailures}` : 'N/A'}</dd>
          <dt>hidden gaps</dt><dd>${session.visibilityEvents.length} event${session.visibilityEvents.length === 1 ? '' : 's'} · ${fmtDuration(session.hiddenMs)}${session.rearm ? ` · rearm: ${escapeHtml(session.rearm)}` : ''}</dd>
          <dt>wake lock</dt><dd data-tone="${toneFor(session.wakeLock.status)}">${escapeHtml(session.wakeLock.status)}${session.wakeLock.error ? ` — ${escapeHtml(shorten(session.wakeLock.error, 100))}` : ''}</dd>
          <dt>save snapshot</dt><dd data-tone="${session.saveUnchanged === true ? 'good' : session.saveUnchanged === false ? 'warn' : ''}">${session.saveUnchanged === null ? 'not checked' : session.saveUnchanged ? 'unchanged — restored identically' : 'changed during run — restored from snapshot'}</dd>
          <dt>end</dt><dd>${session.stopReason ? `stopped: ${escapeHtml(session.stopReason)}` : session.error ? `failed: ${escapeHtml(session.error)}` : 'completed at the wall-clock deadline'}</dd>
        </dl>
        ${session.notes.length ? `<p class="diag-note" style="margin-top:6px">${session.notes.map((note) => escapeHtml(note)).join(' · ')}</p>` : ''}
        <p class="diag-note" style="margin-top:6px">${session.status === 'completed' ? 'Idle Job 001 does not complete the level. Home screen restored; the pre-soak save/shift snapshot was restored.' : 'Run stopped/failed. Scenario left, pre-soak save/shift snapshot restored.'}</p>
      </div>`;
    }
    const blockers: string[] = [];
    if (readScreen(this.app) === 'game') blockers.push('An active shift is in progress — use “Park shift & return Home” below first.');
    else if (isForkliftPlaying(this.app)) blockers.push('A Forklift Frenzy shift is in progress — park it / exit to Home first.');
    return `<div class="diag-card diag-card--flat" data-soak-status="idle">
      <div class="diag-soak-state"><span class="diag-soak-state-label">IDLE</span><span class="diag-tag">no soak running</span></div>
      <p class="diag-sub">Pick a scenario and press 10, 20 or 30 minutes. The run starts Career Job 001 (or Forklift Frenzy Shift 01), warms up, samples every ${fmtDuration(5000)}, and restores the pre-soak saves when it ends.</p>
      ${blockers.length ? `<div class="diag-banner" style="margin-top:8px">${blockers.map((line) => escapeHtml(line)).join(' ')}</div>` : ''}
    </div>`;
  }

  private soakLiveStateLabel(): string {
    const app = this.app;
    if (!app) return 'game unavailable';
    if (this.soakRun?.plan.scenario === 'forklift-shift01') {
      return isForkliftPlaying(app) ? 'Forklift Frenzy Shift 01 running' : app.forklift ? 'Forklift Frenzy open' : 'Forklift Frenzy missing';
    }
    const screen = readScreen(app);
    const play = readPlay(app);
    return `${screen ?? '—'} · shift ${valueText(play?.status)}${play?.paused === true ? ' (paused)' : ''}${readModalKind(app) ? ` · dialog ${readModalKind(app)}` : ''}`;
  }

  private soakSessionsHtml(): string {
    if (this.soakSessions.length === 0) return '<p class="diag-note">No completed sessions yet in this panel session.</p>';
    const items = [...this.soakSessions].reverse();
    return `<div class="diag-list">${items
      .map((session) => {
        const s = session.summary;
        return `<div class="diag-row">
          <div class="diag-row-main">
            <div class="diag-row-top">
              <code class="diag-id">${escapeHtml(session.id)}</code>
              <span class="diag-tag" data-tone="${session.status === 'completed' ? 'green' : 'amber'}">${escapeHtml(session.status)}</span>
              <span class="diag-tag" data-tone="${session.debug ? 'amber' : 'green'}">${session.debug ? `debug ${session.requestedMs / 1000}s` : `${session.requestedMs / 60000} min`}</span>
            </div>
            <div class="diag-row-meta">${escapeHtml(session.scenarioLabel)} · wall ${fmtDuration(session.elapsedMs)} · avg ${fmtNumber(s.avgFps, 1)} fps · min ${fmtNumber(s.minFps, 1)} · ${s.sampleCount} samples · heap Δ ${s.heap.deltaMb !== null ? `${fmtNumber(s.heap.deltaMb, 1)} MB` : 'N/A'} · hidden ${fmtDuration(session.hiddenMs)}</div>
          </div>
        </div>`;
      })
      .join('')}</div>`;
  }

  private updateSoakRefs(): void {
    const app = this.app;
    const soakActive = Boolean(this.soakRun?.active || this.soakStarting || this.soakFinalizing);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-diag-action="soak-start"]')) {
      button.disabled = soakActive;
    }
    const select = this.root.querySelector<HTMLSelectElement>('[data-diag-input="soak-scenario"]');
    if (select) {
      select.disabled = soakActive;
      if (select.value !== this.soakScenario) select.value = this.soakScenario;
    }
    const desc = this.ref('soak-scenario-desc');
    if (desc) desc.textContent = SOAK_SCENARIOS.find((item) => item.id === this.soakScenario)?.description ?? '';
    const stopBtn = this.root.querySelector<HTMLButtonElement>('[data-diag-action="soak-stop"]');
    if (stopBtn) stopBtn.disabled = !(this.soakRun?.active || this.soakStarting);
    const parkBtn = this.root.querySelector<HTMLButtonElement>('[data-diag-action="soak-park-home"]');
    if (parkBtn) {
      const needsPark = !soakActive && (readScreen(app) === 'game' || isForkliftPlaying(app) || Boolean(app?.forklift));
      parkBtn.hidden = !needsPark;
    }
    const modeTag = this.ref('soak-mode-tag');
    if (modeTag) {
      const run = this.soakRun;
      modeTag.textContent = run ? (run.plan.debug ? `debug short run · ${run.plan.requestedMs / 1000}s` : `${run.plan.requestedMs / 60000}-minute real wall-clock`) : 'real wall-clock 10 / 20 / 30 min';
    }
    const wakeChip = this.ref('soak-wake-chip');
    if (wakeChip) wakeChip.textContent = `Wake Lock: ${this.soakWakeLock.info.status}${this.soakWakeLock.info.supported ? '' : ' (unsupported)'}`;
    const errEl = this.ref('soak-error');
    if (errEl) {
      errEl.hidden = !this.soakError;
      errEl.textContent = this.soakError ?? '';
    }
    this.setHtml('soak-status', this.soakStatusHtml());
    this.setHtml('soak-sessions', this.soakSessionsHtml());
    this.setText('soak-session-count', `${this.soakSessions.length} recorded · last ${Math.min(6, this.soakSessions.length)} kept`);
  }

  private async requestWakeLock(run: SoakRun): Promise<void> {
    const nav = navigator as Navigator & { wakeLock?: { request?: (type: string) => Promise<AnyRecord> } };
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      this.soakWakeLock = { sentinel: null, info: { supported: false, status: 'unsupported', error: 'navigator.wakeLock is not available in this browser' } };
      run.wakeLock = { ...this.soakWakeLock.info };
      return;
    }
    if (this.soakWakeLock.sentinel) {
      this.soakWakeLock.info = { supported: true, status: 'granted', error: null };
      run.wakeLock = { ...this.soakWakeLock.info };
      return;
    }
    this.soakWakeLock.info = { supported: true, status: 'requesting', error: null };
    run.wakeLock = { ...this.soakWakeLock.info };
    try {
      const sentinel = await nav.wakeLock.request('screen');
      if (this.soakRun !== run || !run.active) {
        try {
          await sentinel.release?.();
        } catch {
          // ignore
        }
        return;
      }
      this.soakWakeLock = { sentinel, info: { supported: true, status: 'granted', error: null } };
      run.wakeLock = { ...this.soakWakeLock.info };
      try {
        sentinel.addEventListener?.('release', () => {
          if (this.soakWakeLock.sentinel === sentinel) this.soakWakeLock.sentinel = null;
          if (this.soakRun === run && run.active) {
            this.soakWakeLock.info = { supported: true, status: 'released', error: 'released by the browser (tab hidden or system)' };
            run.wakeLock = { ...this.soakWakeLock.info };
          }
        });
      } catch {
        // ignore listener errors
      }
    } catch (caught) {
      this.soakWakeLock = { sentinel: null, info: { supported: true, status: 'denied', error: errorMessage(caught) } };
      run.wakeLock = { ...this.soakWakeLock.info };
    }
    if (this.activeTab === 'soak' && this.open_) this.updateSoakRefs();
  }

  private async releaseWakeLock(): Promise<void> {
    const sentinel = this.soakWakeLock.sentinel;
    this.soakWakeLock.sentinel = null;
    if (sentinel && typeof sentinel.release === 'function') {
      try {
        await sentinel.release();
      } catch {
        // ignore
      }
    }
    if (this.soakWakeLock.info.status === 'granted' || this.soakWakeLock.info.status === 'requesting') {
      this.soakWakeLock.info = { ...this.soakWakeLock.info, status: 'released', error: null };
    }
  }

  private buildSoakSample(t: number, elapsedMs: number): SoakSample {
    const app = this.app;
    const run = this.soakRun;
    const interval = run?.plan.sampleIntervalMs ?? 5000;
    const windowMs = Math.max(1000, Math.min(FRAME_WINDOW_MS, interval + 400));
    const stats = this.telemetry.stats(t, windowMs);
    const renderer = readRendererSnapshot(app);
    const quality = readQuality(app);
    const dbg = readAudioDebug(app);
    const yard = asRecord(dbg?.yard) ?? {};
    const voice = asRecord(dbg?.voice) ?? {};
    const music = asRecord(dbg?.music) ?? {};
    const heapMb = readHeapMb();
    return {
      t: Date.now(),
      elapsedMs: Math.round(elapsedMs),
      fps: round(stats.avgFps, 2),
      avgMs: round(stats.avgMs, 2),
      p95Ms: round(stats.p95Ms, 2),
      p99Ms: round(stats.p99Ms, 2),
      onePercentLowFps: round(stats.onePercentLowFps, 2),
      longFrames: stats.over50,
      heapMb: heapMb === null ? null : round(heapMb, 2),
      drawCalls: renderer?.calls ?? null,
      triangles: renderer?.triangles ?? null,
      geometries: renderer?.geometries ?? null,
      textures: renderer?.textures ?? null,
      renderDpr: quality.renderDpr,
      quality: quality.effective ?? quality.setting ?? null,
      visible: !document.hidden,
      screen: readScreen(app),
      modalKind: readModalKind(app),
      audio: dbg
        ? {
            contextState: typeof dbg.contextState === 'string' ? dbg.contextState : null,
            unlocked: dbg.unlocked === true,
            musicPlayingCue: typeof music.playingCue === 'string' ? music.playingCue : null,
            musicSource: typeof music.source === 'string' ? music.source : null,
            musicFailures: numberOrNull(music.failures) ?? 0,
            voiceActive: voice.active === true,
            voiceEvent: typeof voice.currentEvent === 'string' ? voice.currentEvent : null,
            voiceErrors: numberOrNull(voice.errors) ?? 0,
            yardLoops: numberOrNull(asRecord(dbg.active)?.yardLoops) ?? 0,
            yardFailures: numberOrNull(yard.failures) ?? 0,
          }
        : null,
    };
  }

  private tickSoak(now: number): void {
    const run = this.soakRun;
    if (!run || !run.active || this.soakFinalizing || this.soakStarting) return;
    if (document.hidden) return;
    try {
      const result = run.tick(now, (t, elapsed) => this.buildSoakSample(t, elapsed));
      if (result.sampled) {
        // A new sample landed; the soak card rebuilds on the next updateSoakRefs().
        if (this.activeTab === 'soak' && this.open_) this.updateSoakRefs();
      }
      if (result.completed) void this.finalizeSoak('completed');
    } catch (caught) {
      run.fail(now, `Sampler error: ${errorMessage(caught)}`);
      void this.finalizeSoak('failed', errorMessage(caught));
    }
  }

  async startSoak(options: { minutes?: number; seconds?: number; scenario?: SoakScenario } = {}): Promise<{ ok: boolean; error?: string; id?: string }> {
    if (this.soakRun?.active || this.soakStarting || this.soakFinalizing) {
      const error = 'A soak is already running (or finishing). Stop it before starting another.';
      this.soakError = error;
      if (this.activeTab === 'soak' && this.open_) this.updateSoakRefs();
      return { ok: false, error };
    }
    let plan: ResolvedSoakPlan;
    try {
      plan = resolveSoakPlan({
        minutes: options.minutes,
        seconds: options.seconds,
        scenario: options.scenario ?? this.soakScenario,
      });
    } catch (caught) {
      const error = errorMessage(caught);
      this.soakError = error;
      if (this.activeTab === 'soak' && this.open_) this.updateSoakRefs();
      return { ok: false, error };
    }
    const app = this.app;
    if (!app) return { ok: false, error: 'Game is unavailable.' };
    if (document.hidden) return { ok: false, error: 'The page is hidden. Bring it back to the foreground before starting a soak.' };
    if (readScreen(app) === 'game' || isForkliftPlaying(app)) {
      const error = 'An active shift is in progress. Park it and return Home before starting a soak.';
      this.soakError = error;
      if (this.activeTab === 'soak' && this.open_) this.updateSoakRefs();
      return { ok: false, error };
    }
    this.soakScenario = plan.scenario;
    this.soakError = null;
    this.soakStarting = true;
    this.soakFinalizing = false;
    const token = ++this.soakBusyToken;
    // Snapshot saves before anything starts (after pre-checks, before overlay teardown).
    const storage = snapshotSoakStorage(app);
    const beforeSaveRaw = readSaveSnapshot();
    this.soakStorage = { storage, beforeSaveRaw };
    if (this.open_) {
      this.setTab('soak');
      this.updateSoakRefs();
    }
    let launched: { ok: true } | { ok: false; error: string };
    try {
      launched = await launchSoakScenario(app, plan.scenario);
    } catch (caught) {
      launched = { ok: false, error: errorMessage(caught) };
    }
    if (token !== this.soakBusyToken) {
      // close() ran while launching: undo whatever the scenario start left behind.
      try {
        await leaveSoakScenario(app, plan.scenario);
      } catch {
        // ignore
      }
      try {
        restoreSoakStorage(app, storage, beforeSaveRaw);
      } catch {
        // ignore
      }
      this.soakStorage = null;
      this.soakStarting = false;
      if (this.open_ && this.activeTab === 'soak') this.updateSoakRefs();
      return { ok: false, error: 'Soak start was cancelled because the panel closed.' };
    }
    if (!launched.ok) {
      this.soakStarting = false;
      this.soakError = launched.error;
      try {
        await leaveSoakScenario(app, plan.scenario);
      } catch {
        // ignore
      }
      try {
        restoreSoakStorage(app, storage, beforeSaveRaw);
      } catch {
        // ignore
      }
      this.soakStorage = null;
      if (this.open_ && this.activeTab === 'soak') this.updateSoakRefs();
      return { ok: false, error: launched.error };
    }
    const run = new SoakRun(plan, performance.now());
    this.soakRun = run;
    this.soakStarting = false;
    // The app has switched its own music cue for the scenario; treat that as the new baseline.
    this.originalMusicCue = this.currentMusicCue() ?? this.originalMusicCue;
    this.musicAuditionCue = null;
    this.soakWakeLock = { sentinel: null, info: { supported: false, status: 'not-requested', error: null } };
    run.wakeLock = { ...this.soakWakeLock.info };
    run.note(`scenario ${soakScenarioLabel(plan.scenario)} started`);
    void this.requestWakeLock(run);
    this.audioEvents.push({ at: Date.now(), kind: `soak started · ${plan.label} · ${plan.scenario}` });
    this.trimAudioEvents();
    if (this.open_) {
      if (this.activeTab !== 'soak') this.setTab('soak');
      else this.renderActiveTab(false);
      this.updateSoakRefs();
    }
    return { ok: true, id: run.id };
  }

  async stopSoak(reason = 'user'): Promise<{ ok: boolean; error?: string }> {
    if (this.soakStarting) {
      // Signal the in-flight start to clean up after its scenario launch resolves;
      // it owns clearing `soakStarting` once teardown + restore have run.
      this.soakBusyToken += 1;
      this.soakError = 'Soak start was cancelled.';
      if (this.open_ && this.activeTab === 'soak') this.updateSoakRefs();
      return { ok: false, error: 'Soak start was cancelled.' };
    }
    const run = this.soakRun;
    if (!run || !run.active) return { ok: false, error: 'No soak is running.' };
    if (this.soakFinalizing) return { ok: false, error: 'The soak is already finishing.' };
    // Capture a final tail sample if there is meaningful time since the last one.
    const now = performance.now();
    try {
      const last = run.samples[run.samples.length - 1];
      if (run.status === 'running' && (!last || now - last.t >= 400) && run.samples.length < SOAK_SAMPLE_CAPACITY) {
        run.samples.push(this.buildSoakSample(now, now - run.startedAt));
      }
    } catch {
      // a missing tail sample is fine
    }
    run.stop(now, reason);
    await this.finalizeSoak('stopped');
    return { ok: true };
  }

  private async finalizeSoak(outcome: 'completed' | 'stopped' | 'failed', error?: string): Promise<void> {
    const run = this.soakRun;
    if (!run || this.soakFinalizing) return;
    this.soakFinalizing = true;
    if (this.open_ && this.activeTab === 'soak') this.updateSoakRefs();
    try {
      if (outcome === 'failed' && run.active) run.fail(performance.now(), error ?? 'Soak failed');
      await this.releaseWakeLock();
      run.wakeLock = { ...this.soakWakeLock.info };
      try {
        await leaveSoakScenario(this.app ?? ({} as RuntimeApp), run.plan.scenario);
      } catch {
        // Best effort: still restore saves below.
      }
      let saveUnchanged: boolean | null = null;
      if (this.app && this.soakStorage) {
        try {
          saveUnchanged = restoreSoakStorage(this.app, this.soakStorage.storage, this.soakStorage.beforeSaveRaw);
        } catch {
          saveUnchanged = null;
        }
      }
      run.saveUnchanged = saveUnchanged;
      const session = run.toSession({ wakeLock: run.wakeLock, saveUnchanged, rearm: run.rearm });
      this.soakSessions.push(session);
      while (this.soakSessions.length > 6) this.soakSessions.shift();
      this.lastSoakSession = session;
      this.soakRun = null;
      this.soakStorage = null;
      this.audioEvents.push({ at: Date.now(), kind: `soak ${session.status} · ${session.id} · ${fmtDuration(session.elapsedMs)} · ${session.samples.length} samples` });
      this.trimAudioEvents();
      if (this.pausedTicket.mode === 'session' && readScreen(this.app) === 'home') {
        this.pausedTicket = { mode: 'none', screenAtOpen: 'home', note: 'soak ended at home' };
      }
    } catch (caught) {
      this.soakError = `Soak wrap-up error: ${errorMessage(caught)}`;
      run.fail(performance.now(), this.soakError);
    } finally {
      this.soakFinalizing = false;
    }
    if (this.open_) {
      if (this.activeTab === 'soak') this.renderActiveTab(false);
      this.updateLivebar();
      this.refreshHeader();
    }
  }

  async parkShiftForSoak(): Promise<void> {
    const app = this.app;
    if (!app || this.soakRun?.active || this.soakStarting || this.soakFinalizing) return;
    try {
      if (app.forklift) {
        if (isForkliftPlaying(app) || this.pausedTicket.mode === 'forklift') {
          const ff = asRecord(app.forklift);
          if (ff) ff.paused = false;
        }
        await closeAllOverlays(app);
      }
      if (readScreen(app) === 'game') {
        try {
          app.parkShift?.();
          app.goHome?.();
        } catch {
          // ignore
        }
        await waitFor(() => readScreen(app) === 'home', 2500);
      }
      if (readModalKind(app)) {
        try {
          app.closeModalInternal?.();
        } catch {
          // ignore
        }
      }
    } finally {
      this.pausedTicket = { mode: 'none', screenAtOpen: readScreen(app), note: 'left the shift for a soak' };
      this.originalMusicCue = this.currentMusicCue() ?? 'menu';
      this.musicAuditionCue = null;
      this.soakError = null;
      if (this.open_ && this.activeTab === 'soak') this.renderActiveTab(false);
      this.updateLivebar();
    }
  }

  // =========================================================================
  // 8. REPORT EXPORT
  // =========================================================================

  private reportPanelHtml(): string {
    const notes = buildDiagnosticsReport(this.buildReportSections()).notes;
    return `
      <div class="diag-card diag-card--accent">
        <div class="diag-card-head"><h2 class="diag-h">Diagnostics report</h2><span class="diag-h-note">local only · no upload</span></div>
        <p class="diag-note">Builds a JSON or Markdown report from live panel state: app version, device/browser, GPU, settings, telemetry summary + 1 s history, audio state, audition results, soak sessions and vehicle fit. Nothing leaves the device.</p>
        <div class="diag-btn-row" style="margin-top:10px">
          <button type="button" class="diag-btn diag-btn--primary" data-diag-action="report-download" data-format="json">Download JSON</button>
          <button type="button" class="diag-btn" data-diag-action="report-download" data-format="markdown">Download Markdown</button>
          <button type="button" class="diag-btn" data-diag-action="report-copy">Copy JSON</button>
          <button type="button" class="diag-btn diag-btn--ghost" data-diag-action="report-refresh">Refresh preview</button>
        </div>
        <div class="diag-banner" data-diag-ref="report-message" data-kind="ok" hidden></div>
        <p class="diag-note" style="margin-top:8px">On iPhone Safari a blob download may open in a new tab or ask where to save; <strong>Copy JSON</strong> is the reliable fallback. API: <code>window.__loadoutDiag.exportReport()</code> returns the same object and <code>.exportReport('markdown')</code> the Markdown string.</p>
      </div>
      <div class="diag-card diag-card--flat">
        <div class="diag-card-head"><h2 class="diag-h">Preview</h2><span class="diag-h-note" data-diag-ref="report-meta">—</span></div>
        <pre class="diag-pre" data-diag-ref="report-preview">Building report preview…</pre>
      </div>
      <div class="diag-card diag-card--flat">
        <h2 class="diag-h">Limitations &amp; privacy</h2>
        <ul class="diag-note" style="margin:6px 0 0;padding-left:18px">${notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>
      </div>`;
  }

  private updateReportPreview(): void {
    const preview = this.ref('report-preview');
    const meta = this.ref('report-meta');
    if (!preview) return;
    try {
      const report = this.buildReport();
      const json = JSON.stringify(report);
      const sizeKb = json.length / 1024;
      if (meta) meta.textContent = `${report.generatedAt} · ${sizeKb.toFixed(1)} KB JSON · ${report.telemetry.history.length} history pts · ${report.soak.sessions.length} soak sessions`;
      const summary = {
        schema: report.schema,
        generatedAt: report.generatedAt,
        app: report.app,
        environment: {
          viewport: report.environment.viewport,
          dpr: report.environment.dpr,
          isIos: report.environment.isIos,
          isSafari: report.environment.isSafari,
          userAgent: shorten(report.environment.userAgent, 90),
        },
        gpu: report.gpu,
        settings: report.settings,
        telemetry: {
          summary: report.telemetry.summary,
          frameCount: report.telemetry.frameCount,
          skippedGaps: report.telemetry.skippedGaps,
          quality: report.telemetry.quality,
          renderer: report.telemetry.renderer,
          heap: report.telemetry.heap,
          historyPoints: report.telemetry.history.length,
          historyTail: report.telemetry.history.slice(-3),
        },
        audio: { available: report.audio.available, summary: report.audio.summary, visibilityEvents: report.audio.visibility.events.length },
        audition: { ...report.audition, log: `[${report.audition.log.length} attempts in full report]` },
        soak: { active: report.soak.active ? { id: report.soak.active.id, status: report.soak.active.status } : null, sessions: report.soak.sessions.length, last: report.soak.sessions[report.soak.sessions.length - 1]?.summary ?? null },
        vehicles: { total: report.vehicles.total, glbCount: report.vehicles.glbCount, activeShowroom: report.vehicles.activeShowroom ? 'open' : null, fleetFit: report.vehicles.fleetFit && Array.isArray(report.vehicles.fleetFit.rows) ? `${report.vehicles.fleetFit.rows.length} rows` : null },
        notes: `${report.notes.length} notes in full report`,
      };
      preview.textContent = JSON.stringify(summary, null, 2);
      this.reportPreviewAt = Date.now();
    } catch (caught) {
      preview.textContent = `Report preview failed: ${errorMessage(caught)}`;
    }
  }

  private buildAuditionSection() {
    return {
      voice: { ...this.auditionStats.voice, last: this.lastAudition('voice') },
      yard: { ...this.auditionStats.yard, last: this.lastAudition('yard') },
      music: { ...this.auditionStats.music, last: this.lastAudition('music'), loopTest: this.musicLoopTest.status === 'idle' ? null : { ...this.musicLoopTest } },
      log: this.auditionLog.map((attempt) => ({ ...attempt })),
    };
  }

  private lastAudition(area: 'voice' | 'yard' | 'music'): AuditionAttempt | null {
    for (let i = this.auditionLog.length - 1; i >= 0; i -= 1) {
      const attempt = this.auditionLog[i];
      if (!attempt) continue;
      if (area === 'voice' && attempt.kind === 'gaffer') return attempt;
      if (area === 'yard' && (attempt.kind === 'yard-one-shot' || attempt.kind === 'yard-loop' || attempt.kind === 'yard-stop')) return attempt;
      if (area === 'music' && (attempt.kind === 'music-cue' || attempt.kind === 'music-stop' || attempt.kind === 'music-loop-test')) return attempt;
    }
    return null;
  }

  private recordAudition(kind: AuditionAttempt['kind'], id: string, ok: boolean, extra: { take?: number | null; error?: string | null; note?: string | null } = {}): void {
    const area: 'voice' | 'yard' | 'music' | null = kind === 'gaffer' ? 'voice' : kind.startsWith('yard') ? 'yard' : kind.startsWith('music') ? 'music' : null;
    if (area) {
      if (kind === 'yard-stop') {
        // Stopping a loop is not an audition attempt; only the log records it.
      } else {
        this.auditionStats[area].attempts += 1;
        if (ok) this.auditionStats[area].ok += 1;
        else this.auditionStats[area].failed += 1;
      }
    }
    const attempt: AuditionAttempt = {
      at: Date.now(),
      kind,
      id,
      take: extra.take ?? null,
      ok,
      error: extra.error ?? null,
      note: extra.note ?? null,
    };
    this.auditionLog.push(attempt);
    while (this.auditionLog.length > AUDITION_LOG_CAPACITY) this.auditionLog.shift();
  }

  private buildReportSections(): ReportSections {
    const app = this.app;
    const dbg = readAudioDebug(app);
    const audioSummary: Record<string, unknown> = {};
    if (dbg) {
      const voice = asRecord(dbg.voice) ?? {};
      const music = asRecord(dbg.music) ?? {};
      const yard = asRecord(dbg.yard) ?? {};
      Object.assign(audioSummary, {
        contextState: dbg.contextState ?? null,
        unlocked: dbg.unlocked ?? null,
        hidden: dbg.hidden ?? null,
        disposed: dbg.disposed ?? null,
        muted: dbg.muted ?? null,
        speaking: dbg.speaking ?? null,
        voiceActive: dbg.voiceActive ?? null,
        active: dbg.active ?? null,
        audible: dbg.audible ?? null,
        voiceEvent: voice.currentEvent ?? null,
        voiceBusy: voice.busy ?? null,
        voiceEnabled: voice.voiceEnabled ?? null,
        subtitles: voice.subtitles ?? null,
        banterMode: voice.mode ?? null,
        lastVoiceError: voice.lastError ?? null,
        musicRequestedCue: music.requestedCue ?? null,
        musicPlayingCue: music.playingCue ?? null,
        musicSource: music.source ?? null,
        musicActualTrack: music.actualTrack ?? null,
        musicLoopStart: music.loopStart ?? null,
        musicLoopEnd: music.loopEnd ?? null,
        musicPositionSec: music.positionSec ?? null,
        musicLoopCount: music.loopCount ?? null,
        musicSeamMode: music.seamMode ?? null,
        musicSeamCrossfadeMs: music.seamCrossfadeMs ?? null,
        musicSwitches: music.switches ?? null,
        musicFailures: music.failures ?? null,
        musicDucked: music.ducked ?? null,
        yardDecoded: yard.decoded ?? null,
        yardPending: yard.pending ?? null,
        yardActiveLoops: yard.activeLoops ?? null,
        yardAmbience: yard.ambience ?? null,
        yardRain: yard.rain ?? null,
        yardFailures: yard.failures ?? null,
        yardFallbacks: yard.fallbacks ?? null,
        yardPlays: yard.plays ?? null,
        yardLastError: yard.lastError ?? null,
        interrupted: dbg.interrupted ?? null,
        resumeBlocked: dbg.resumeBlocked ?? null,
        counters: dbg.counters ?? null,
      });
    }
    const now = performance.now();
    const stats = this.telemetry.stats(now, FRAME_WINDOW_MS);
    const quality = readQuality(app);
    const env = readEnvironment();
    this.env = env;
    const vehicleState = readVehiclesState(app);
    const gafferCount = GAFFER_CUES.length;
    void gafferCount;
    // Merge fit rows synchronously from cached data.
    const audit = this.buildAuditionSection();
    const activeRun = this.soakRun;
    const activeSession = activeRun
      ? activeRun.toSession({ wakeLock: activeRun.wakeLock, saveUnchanged: null, rearm: activeRun.rearm }, performance.now())
      : null;
    return {
      generatedAt: new Date().toISOString(),
      app: {
        name: 'LOAD OUT – Event Crew Simulator',
        version: this.appVersion(),
        screen: readScreen(app),
        mode: typeof readAppDebug(app)?.playMode === 'string' ? String(readAppDebug(app)?.playMode) : null,
      },
      environment: env,
      gpu: { ...this.gpu },
      settings: {
        game: (readAppDebug(app)?.settings as Record<string, unknown> | undefined) ?? {},
        audio: (dbg?.settings as Record<string, unknown> | undefined) ?? {},
        quality,
        audioPreferences: (dbg?.settings as Record<string, unknown> | undefined) ?? null,
      },
      telemetry: {
        summary: stats,
        frameCount: this.telemetry.totalFrames,
        skippedGaps: this.telemetry.skippedGaps,
        rejectedFrames: this.telemetry.rejectedFrames,
        renderer: readRendererSnapshot(app),
        heap: readHeap(),
        quality: {
          setting: quality.setting,
          effective: quality.effective,
          dpr: quality.dpr,
          renderDpr: quality.renderDpr,
          canvas: quality.canvas,
        },
        history: this.history.toArray(),
      },
      audio: {
        available: Boolean(dbg),
        state: dbg ? (JSON.parse(JSON.stringify(dbg, (_key, value) => (typeof value === 'number' && !Number.isFinite(value) ? null : value))) as Record<string, unknown>) : null,
        playback: readVoicePlayback(app),
        visibility: {
          hidden: document.hidden,
          state: document.visibilityState,
          hasFocus: document.hasFocus(),
          events: this.audioEvents.map((event) => ({ ...event })),
        },
        summary: audioSummary,
        note: 'Full engine snapshot is in audio.state. JS-dependent playhead fields are null when the engine does not expose them.',
      },
      audition: audit,
      soak: {
        active: activeSession,
        sessions: this.soakSessions.map((session) => session),
      },
      vehicles: (() => {
        let fitRows = this.fitRuntimeRows;
        let fitSources = this.fitSources;
        let fitNote = this.fitNote;
        if (fitRows.length === 0) {
          // Fall back to a synchronous runtime probe even if the async fit refresh has not landed yet.
          const probe = probeFleetFit(app);
          if (probe.data && Array.isArray(probe.data.rows)) {
            fitRows = probe.data.rows as AnyRecord[];
            fitSources = probe.source ? [probe.source] : [];
            fitNote = `source: ${probe.source ?? 'runtime'}`;
          }
        }
        return {
          total: CATALOG_COUNTS.showroomVehicles,
          glbCount: CATALOG_COUNTS.glbVehicles,
          proceduralOnly: buildVehicleRows().filter((row) => row.fleet === null).map((row) => row.id),
          rows: buildVehicleRows(vehicleState.showroomVehicleId, vehicleState.showroomFleetStates, careerShowroomVehicleId(vehicleState.careerVehicleId)),
          activeShowroom: vehicleState.activeShowroom,
          career: vehicleState.career,
          fleetFit: fitRows.length > 0 ? { sources: [...fitSources], note: fitNote, rows: fitRows } : null,
          fitNote: fitNote || 'No fleet bay fit API is present in this build.',
        };
      })(),
      notes: [],
    };
  }

  buildReport(): DiagnosticsReport {
    return buildDiagnosticsReport(this.buildReportSections());
  }

  async downloadReport(format: 'json' | 'markdown' = 'json'): Promise<{ ok: boolean; filename?: string; error?: string }> {
    try {
      const report = this.buildReport();
      const stem = reportFileStem(report);
      const filename = `${stem}.${format === 'json' ? 'json' : 'md'}`;
      const text = format === 'json' ? reportToJson(report) : reportToMarkdown(report);
      const blob = new Blob([text], { type: format === 'json' ? 'application/json' : 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        try {
          anchor.remove();
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      }, 4000);
      this.setBanner('report-message', 'ok', `Download started: ${filename} (${(text.length / 1024).toFixed(1)} KB). If nothing happens, use Copy JSON.`);
      this.toast(`Download started: ${filename}`, 'ok', 2600);
      return { ok: true, filename };
    } catch (caught) {
      const error = errorMessage(caught);
      this.setBanner('report-message', 'error', `Export failed: ${error}`);
      this.toast(`Export failed: ${error}`, 'error', 3200);
      return { ok: false, error };
    }
  }

  async copyReportJson(): Promise<void> {
    try {
      const text = reportToJson(this.buildReport());
      await this.copyText(text, `Report JSON copied (${(text.length / 1024).toFixed(1)} KB)`);
      this.setBanner('report-message', 'ok', 'Report JSON copied to the clipboard. Paste it into a note or message to share.');
    } catch (caught) {
      this.setBanner('report-message', 'error', `Copy failed: ${errorMessage(caught)}. Use Download JSON instead.`);
      this.toast('Copy failed', 'error', 2600);
    }
  }

  private async copyText(text: string, okMessage: string): Promise<void> {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        this.toast(okMessage, 'ok', 2200);
        return;
      }
    } catch {
      // fall through to the textarea fallback
    }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      area.style.pointerEvents = 'none';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      if (!ok) throw new Error('execCommand("copy") returned false');
      this.toast(okMessage, 'ok', 2200);
    } catch (caught) {
      this.toast(`Copy failed: ${errorMessage(caught)}`, 'error', 3000);
    }
  }

  // =========================================================================
  // Public API / state
  // =========================================================================

  state(): DiagnosticsState {
    const now = performance.now();
    const stats = this.telemetry.stats(now, FRAME_WINDOW_MS);
    const dbg = readAudioDebug(this.app);
    const run = this.soakRun;
    const last = this.lastSoakSession;
    return {
      enabled: true,
      open: this.open_,
      activeTab: this.activeTab,
      version: this.appVersion(),
      pausedForDiagnostics: this.pausedTicket.mode,
      studioOpenedByDiag: this.openedStudioByDiag,
      soak: {
        active: Boolean(run?.active),
        starting: this.soakStarting,
        finishing: this.soakFinalizing,
        id: run?.id ?? null,
        status: run?.status ?? last?.status ?? null,
        scenario: run?.plan.scenario ?? this.soakScenario,
        debug: run?.plan.debug ?? null,
        elapsedMs: run ? Math.round(run.elapsedMs(now)) : null,
        remainingMs: run ? Math.round(run.remainingMs(now)) : null,
        samples: run?.samples.length ?? 0,
        wakeLock: this.soakWakeLock.info.status,
      },
      telemetry: {
        frames: this.telemetry.totalFrames,
        samples: stats.samples,
        fps: round(stats.avgFps, 2),
        avgMs: round(stats.avgMs, 2),
        p95Ms: round(stats.p95Ms, 2),
        p99Ms: round(stats.p99Ms, 2),
        onePercentLowFps: round(stats.onePercentLowFps, 2),
        historyPoints: this.history.size,
      },
      audio: {
        available: Boolean(dbg),
        contextState: typeof dbg?.contextState === 'string' ? dbg.contextState : null,
        unlocked: boolOrNull(dbg?.unlocked),
        hidden: boolOrNull(dbg?.hidden),
      },
      musicLoopTest: this.musicLoopTest.status,
      soakSessions: this.soakSessions.length,
      lastSoakSession: last ? { id: last.id, status: last.status, avgFps: last.summary.sampleCount ? round(last.summary.avgFps, 2) : null } : null,
      vehicleCounts: { total: CATALOG_COUNTS.showroomVehicles, glb: CATALOG_COUNTS.glbVehicles, proceduralOnly: CATALOG_COUNTS.showroomVehicles - CATALOG_COUNTS.glbVehicles },
      fitRows: this.fitRuntimeRows.length,
    };
  }

  getTelemetry(): { stats: FrameStats; frameCount: number; skippedGaps: number; history: TelemetryHistoryPoint[] } {
    const stats = this.frameStatsNow();
    return { stats: stats.samples ? stats : { ...EMPTY_FRAME_STATS }, frameCount: this.telemetry.totalFrames, skippedGaps: this.telemetry.skippedGaps, history: this.history.toArray() };
  }

  getSessions(): SoakSession[] {
    return this.soakSessions.map((session) => ({ ...session }));
  }

  getMusicLoopTest(): MusicLoopTestResult {
    return { ...this.musicLoopTest };
  }

  createApi(): DiagnosticsApi {
    const panel = this;
    return {
      enabled: true,
      version: this.appVersion(),
      open: () => panel.open(),
      close: () => panel.close(),
      toggle: () => panel.toggle(),
      state: () => panel.state(),
      getState: () => panel.state(),
      setTab: (tab) => panel.setTab(tab),
      startSoak: (options) => panel.startSoak(options),
      stopSoak: () => panel.stopSoak('api'),
      exportReport: ((format: 'json' | 'markdown' | 'text' = 'json') => {
        const report = panel.buildReport();
        if (format === 'markdown') return reportToMarkdown(report);
        if (format === 'text') return reportToText(report);
        return report;
      }) as DiagnosticsApi['exportReport'],
      downloadReport: (format) => panel.downloadReport(format),
      getTelemetry: () => panel.getTelemetry(),
      getSoakState: () => {
        const state = panel.state();
        return {
          ...state.soak,
          scenarioLabel: panel.soakRun ? soakScenarioLabel(panel.soakRun.plan.scenario) : panel.lastSoakSession?.scenarioLabel ?? null,
          lastSessionId: panel.lastSoakSession?.id ?? null,
        };
      },
      getSessions: () => panel.getSessions(),
      getAudioSnapshot: () => readAudioDebug(panel.app),
      getMusicLoopTest: () => panel.getMusicLoopTest(),
      auditionGaffer: (event, take = 0) => panel.auditionGaffer(event, take),
      stopVoice: async () => {
        panel.stopVoiceAudition(false);
      },
      auditionYard: (id, options) => panel.auditionYard(id, options),
      playMusic: (cue) => panel.playMusic(cue),
      stopMusic: () => panel.stopMusic(),
      runMusicLoopTest: (cue) => panel.runMusicLoopTest(cue),
      openVehicleStudio: (vehicleId) => panel.openVehicleStudio(vehicleId),
      closeVehicleStudio: () => panel.closeStudioFromPanel(),
      refreshFitReports: () => panel.refreshFitReports(true),
    };
  }

  destroy(): void {
    if (!this.mounted) return;
    this.mounted = false;
    if (this.uiInterval) clearInterval(this.uiInterval);
    this.uiInterval = null;
    cancelAnimationFrame(this.rafHandle);
    this.root.removeEventListener('click', this.onRootClick);
    this.root.removeEventListener('input', this.onRootInput);
    this.root.removeEventListener('change', this.onRootInput);
    window.removeEventListener('keydown', this.onWindowKeydown, true);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('focus', this.onWindowFocus);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    try {
      document.documentElement.classList.remove('diag-open');
    } catch {
      // ignore
    }
    this.root.remove();
    if (typeof window !== 'undefined' && window.__loadoutDiag === this.createApiRef) delete window.__loadoutDiag;
  }

  private createApiRef: DiagnosticsApi | null = null;
  setApiRef(api: DiagnosticsApi): void {
    this.createApiRef = api;
  }
}

function emptyMusicLoopTest(): MusicLoopTestResult {
  return {
    status: 'idle',
    cue: null,
    targetLoops: 2,
    loopsObservedStart: null,
    loopsObservedEnd: null,
    loopsCompleted: null,
    loopStartSec: null,
    loopEndSec: null,
    positionStartSec: null,
    positionEndSec: null,
    elapsedMs: 0,
    seamMode: null,
    seamCrossfadeMs: null,
    positionSource: 'unavailable',
    loopCountSource: 'unavailable',
    error: null,
  };
}

// ---------------------------------------------------------------------------
// Lazy entry point
// ---------------------------------------------------------------------------

/**
 * Mount the diagnostics panel and publish `window.__loadoutDiag`.
 * Called only from the lazy import in src/main.ts when diagnostics is enabled.
 */
export function mountDiagnostics(options: DiagnosticsOptions = {}): DiagnosticsApi {
  const existing = typeof window !== 'undefined' ? window.__loadoutDiag : undefined;
  if (existing) return existing;
  const app = getApp();
  const panel = new DiagnosticsPanel(app, options);
  const api = panel.createApi();
  panel.setApiRef(api);
  window.__loadoutDiag = api;
  if (options.autoOpen !== false) {
    void panel.open();
  }
  // Expose the panel instance for tests/debug only via the enabled API surface;
  // no DOM is created before this module is imported.
  (api as unknown as { __panel?: DiagnosticsPanel }).__panel = panel;
  return api;
}
