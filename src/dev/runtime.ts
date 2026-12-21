/**
 * Defensive runtime adapters for the developer diagnostics panel.
 *
 * The panel must work even when an audio/performance/fit API is missing or is
 * still being changed by another engineer. Everything here reads through
 * optional chaining and try/catch, and private `LoadOutApp` fields are reached
 * only at runtime through `window.__loadout` (no app.ts imports).
 */

import type { EnvironmentInfo, GpuInfo, HeapSnapshot, RendererSnapshot } from './report';
import { BUILD } from './build-info';

export type AnyRecord = Record<string, any>;

export interface RuntimeYardLoop {
  readonly id?: string;
  readonly ready?: Promise<boolean>;
  readonly active?: boolean;
  setRate?: (rate: number) => void;
  setVolume?: (volume: number) => void;
  stop?: (fade?: number) => void;
}

export interface RuntimeAudio {
  getAudioDebugState?: () => AnyRecord | null;
  getVoicePlaybackState?: () => AnyRecord | null;
  getVoiceCues?: () => unknown[];
  getVoiceEvents?: () => string[];
  getYardSoundIds?: () => string[];
  getYardSoundStatus?: (id: string) => string;
  auditionGaffer?: (event: string, take?: 0 | 1) => AnyRecord | null;
  auditionYard?: (id: string, options?: { volume?: number; rate?: number }) => Promise<boolean>;
  playYard?: (id: string, options?: AnyRecord) => Promise<boolean>;
  startYardLoop?: (id: string, options?: AnyRecord) => RuntimeYardLoop | null;
  stopAllYard?: (options?: AnyRecord) => void;
  requestVoice?: (events: readonly string[], options?: AnyRecord) => AnyRecord | null;
  stopVoice?: () => void;
  stopMusic?: (fadeSec?: number) => void;
  getBusNode?: (bus: 'music' | 'sfx' | 'loop' | 'ambience') => AnyRecord | null;
  setMusicCue?: (cue: string) => void;
  getMusicCue?: () => string;
  seekMusic?: (positionSec?: number) => boolean;
  unlock?: () => Promise<void>;
  setSettings?: (settings: AnyRecord) => void;
  [key: string]: any;
}

export interface RuntimeShowroom {
  getDebugState?: () => AnyRecord;
  selectVehicle?: (id: string) => boolean;
  [key: string]: any;
}

export interface RuntimeApp {
  screen?: string;
  modalKind?: string | null;
  play?: AnyRecord | null;
  playLevel?: AnyRecord | null;
  playMode?: string | null;
  audio?: RuntimeAudio;
  scene?: AnyRecord;
  showroom?: RuntimeShowroom | null;
  forklift?: AnyRecord | null;
  truss?: AnyRecord | null;
  save?: AnyRecord;
  parked?: unknown;
  festival?: unknown;
  autoQuality?: string;
  overlayOpening?: string | null;
  modalDismissible?: boolean;
  modalDismissBehavior?: string;
  lastFrame?: number;
  [key: string]: any;
}

export function asRecord(value: unknown): AnyRecord | null {
  return value !== null && typeof value === 'object' ? (value as AnyRecord) : null;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function getApp(): RuntimeApp | null {
  try {
    const raw = (globalThis as unknown as { __loadout?: unknown }).__loadout;
    return asRecord(raw) as RuntimeApp | null;
  } catch {
    return null;
  }
}

export function getAudio(app: RuntimeApp | null = getApp()): RuntimeAudio | null {
  return asRecord(app?.audio) as RuntimeAudio | null;
}

/** Full `AudioEngine.getAudioDebugState()` snapshot, or null when unavailable. */
export function readAudioDebug(app: RuntimeApp | null = getApp()): AnyRecord | null {
  try {
    const audio = getAudio(app);
    if (!audio || typeof audio.getAudioDebugState !== 'function') return null;
    return asRecord(audio.getAudioDebugState());
  } catch {
    return null;
  }
}

export function readVoicePlayback(app: RuntimeApp | null = getApp()): AnyRecord | null {
  try {
    const audio = getAudio(app);
    if (!audio || typeof audio.getVoicePlaybackState !== 'function') return null;
    return asRecord(audio.getVoicePlaybackState());
  } catch {
    return null;
  }
}

export function readAppDebug(app: RuntimeApp | null = getApp()): AnyRecord | null {
  try {
    if (app && typeof app.getDebugState === 'function') return asRecord(app.getDebugState());
  } catch {
    // ignore: the debug surface must never break the panel
  }
  return null;
}

export function readScreen(app: RuntimeApp | null = getApp()): string | null {
  const dbg = readAppDebug(app);
  const screen = dbg?.screen ?? app?.screen;
  return typeof screen === 'string' ? screen : null;
}

export function readModalKind(app: RuntimeApp | null = getApp()): string | null {
  const dbg = readAppDebug(app);
  const kind = dbg?.modalKind ?? app?.modalKind;
  return typeof kind === 'string' ? kind : null;
}

export function readPlay(app: RuntimeApp | null = getApp()): AnyRecord | null {
  return asRecord(app?.play);
}

/** True while a normal career/mode shift is being played (not paused, no modal). */
export function isShiftPlaying(app: RuntimeApp | null = getApp()): boolean {
  const play = readPlay(app);
  return readScreen(app) === 'game' && Boolean(play) && play?.status === 'playing' && play?.paused !== true && readModalKind(app) === null;
}

export function isForkliftPlaying(app: RuntimeApp | null = getApp()): boolean {
  const ff = asRecord(app?.forklift);
  if (!ff) return false;
  let mode = ff.mode;
  if (typeof mode !== 'string') {
    try {
      mode = ff.getDebugState?.().mode;
    } catch {
      mode = undefined;
    }
  }
  return mode === 'play';
}

export async function waitFor(predicate: () => boolean, timeoutMs = 8000, intervalMs = 60): Promise<boolean> {
  const start = Date.now();
  for (;;) {
    let ok = false;
    try {
      ok = predicate();
    } catch {
      ok = false;
    }
    if (ok) return true;
    if (Date.now() - start >= timeoutMs) return false;
    await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
  }
}

// ---------------------------------------------------------------------------
// Pause / resume when the panel opens and closes
// ---------------------------------------------------------------------------

export interface PauseTicket {
  mode: 'none' | 'session' | 'forklift';
  /** The exact session object we paused, so we never resume a different shift. */
  playRef?: unknown;
  screenAtOpen: string | null;
  note: string;
}

/**
 * Pause the gameplay the panel was opened over.
 *
 * - Career/mode shift: pause the session clock, park the shift, stop world loops.
 *   The 3D bay keeps rendering so telemetry still measures real frames.
 * - Forklift Frenzy shift: set its `paused` flag so its elapsed timer stops.
 * - An already-open modal (e.g. the pause dialog) is left exactly as it was.
 */
export function pauseForDiagnostics(app: RuntimeApp | null = getApp()): PauseTicket {
  if (!app) return { mode: 'none', screenAtOpen: null, note: 'app unavailable' };
  const screen = readScreen(app);
  if (screen === 'game') {
    const play = readPlay(app);
    if (play && play.status === 'playing' && play.paused !== true && readModalKind(app) === null) {
      try {
        if (typeof app.stopWorldAudio === 'function') app.stopWorldAudio();
      } catch {
        // best effort: pausing the clock is the important part
      }
      try {
        if (typeof play.pause === 'function') play.pause();
      } catch {
        // ignore
      }
      try {
        if (typeof app.parkShift === 'function') app.parkShift();
      } catch {
        // ignore
      }
      return { mode: 'session', playRef: play, screenAtOpen: screen, note: 'paused the active shift and parked it' };
    }
    return { mode: 'none', screenAtOpen: screen, note: readModalKind(app) ? 'a game dialog was already open' : 'shift was already paused or ended' };
  }
  if (isForkliftPlaying(app)) {
    const ff = asRecord(app.forklift);
    if (ff && ff.paused !== true) {
      try {
        if (typeof ff.clearInputs === 'function') ff.clearInputs();
        ff.paused = true;
      } catch {
        // ignore
      }
      return { mode: 'forklift', screenAtOpen: screen, note: 'paused the Forklift Frenzy shift' };
    }
  }
  return { mode: 'none', screenAtOpen: screen, note: 'nothing to pause' };
}

/**
 * Undo `pauseForDiagnostics`. Idempotent; safe if the user changed screens while
 * the panel was open (then there is nothing to resume and it returns false).
 */
export function resumeFromDiagnostics(app: RuntimeApp | null, ticket: PauseTicket): boolean {
  if (!app || ticket.mode === 'none') return false;
  if (ticket.mode === 'forklift') {
    const ff = asRecord(app.forklift);
    if (!ff) return false;
    try {
      ff.paused = false;
      if (typeof ff.clearInputs === 'function') ff.clearInputs();
      ff.lastTime = performance.now();
    } catch {
      // ignore
    }
    return true;
  }
  // session
  if (app.play !== ticket.playRef) return false;
  const play = readPlay(app);
  if (!play || play.status !== 'playing') return false;
  if (readScreen(app) !== 'game') return false;
  // The app's visibility handler opens its own pause dialog while hidden. If it
  // is sitting behind the panel on return, dismiss it: its dismiss behaviour is
  // "resume", which restarts the shift clock and the world audio beds cleanly.
  if (readModalKind(app) === 'pause') {
    try {
      if (typeof app.dismissModal === 'function') {
        app.dismissModal();
        return true;
      }
      if (typeof app.closeModalInternal === 'function') app.closeModalInternal();
    } catch {
      // fall through to direct resume
    }
  }
  try {
    if (play.paused === true && typeof play.resume === 'function') play.resume();
  } catch {
    // ignore
  }
  try {
    if (typeof app.resumeWorldAudio === 'function') app.resumeWorldAudio();
  } catch {
    // ignore
  }
  return true;
}

/**
 * Leave a shift so the studio (which only opens from the menu) can be shown.
 * The shift is paused, its world audio stopped, and it is parked — never left
 * running behind the studio, and resumable from Home afterwards.
 */
function leaveGameForStudio(app: RuntimeApp): void {
  const play = readPlay(app);
  try {
    if (readModalKind(app) === 'pause') {
      // Close the visibility pause dialog without its "resume" behaviour.
      if (typeof app.closeModalInternal === 'function') app.closeModalInternal();
    }
  } catch {
    // ignore
  }
  try {
    if (play && play.status === 'playing' && play.paused !== true && typeof play.pause === 'function') play.pause();
  } catch {
    // ignore
  }
  try {
    if (typeof app.stopWorldAudio === 'function') app.stopWorldAudio();
  } catch {
    // ignore
  }
  try {
    if (typeof app.parkShift === 'function') app.parkShift();
  } catch {
    // ignore
  }
  try {
    if (typeof app.goHome === 'function') app.goHome();
  } catch {
    // ignore
  }
}

/** Close any app overlay (studio, Forklift Frenzy, Truss Master) and wait for teardown. */
export async function closeAllOverlays(app: RuntimeApp): Promise<void> {
  if (app.showroom) {
    try {
      app.closeVehicleShowroom?.();
    } catch {
      // ignore
    }
    await waitFor(() => !app.showroom, 4000);
  }
  if (app.forklift) {
    try {
      app.closeForkliftFrenzy?.();
    } catch {
      // ignore
    }
    await waitFor(() => !app.forklift, 4000);
  }
  if (app.truss) {
    try {
      app.closeTrussMaster?.();
    } catch {
      // ignore
    }
    await waitFor(() => !app.truss, 4000);
  }
  if (app.overlayOpening) await waitFor(() => !app.overlayOpening, 3000);
}

/**
 * Open the Vehicle Asset Studio on a specific vehicle. Works from Home or from a
 * paused shift (the shift is parked first so nothing is lost) and from an empty
 * or unrelated overlay. Returns whether this call opened the studio.
 */
export async function ensureVehicleStudio(
  app: RuntimeApp,
  vehicleId: string | null,
): Promise<{ ok: true; openedNow: boolean } | { ok: false; error: string }> {
  try {
    if (app.showroom) {
      if (vehicleId) app.showroom.selectVehicle?.(vehicleId);
      return { ok: true, openedNow: false };
    }
    if (app.overlayOpening) await waitFor(() => !app.overlayOpening, 3000);
    await closeAllOverlays(app);
    if (readModalKind(app)) {
      try {
        app.closeModalInternal?.();
      } catch {
        // ignore
      }
    }
    if (readScreen(app) === 'game') {
      leaveGameForStudio(app);
      await waitFor(() => readScreen(app) === 'home', 2500);
      if (readScreen(app) === 'game') return { ok: false, error: 'Could not leave the active shift to open the studio.' };
    }
    if (typeof app.openVehicleShowroom !== 'function') return { ok: false, error: 'openVehicleShowroom() is not available on this build.' };
    await app.openVehicleShowroom();
    const opened = await waitFor(() => Boolean(app.showroom), 20_000);
    if (!opened) return { ok: false, error: 'Vehicle Asset Studio did not open.' };
    if (vehicleId) {
      try {
        const studio = asRecord(app.showroom) as RuntimeShowroom | null;
        studio?.selectVehicle?.(vehicleId);
      } catch {
        // selection is best effort; the studio is still usable
      }
    }
    return { ok: true, openedNow: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function closeVehicleStudio(app: RuntimeApp): Promise<void> {
  if (!app.showroom) return;
  try {
    app.closeVehicleShowroom?.();
  } catch {
    // ignore
  }
  await waitFor(() => !app.showroom, 4000);
  try {
    app.deactivateOverlay?.();
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Soak scenario launch / teardown / visibility re-arm
// ---------------------------------------------------------------------------

export async function launchSoakScenario(
  app: RuntimeApp,
  scenario: 'career-job001' | 'forklift-shift01',
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await closeAllOverlays(app);
    if (readModalKind(app)) {
      try {
        app.closeModalInternal?.();
      } catch {
        // ignore
      }
    }
    if (readScreen(app) === 'game') {
      return { ok: false, error: 'An active shift is in progress. Park it and return Home before starting a soak.' };
    }
    if (app.overlayOpening) await waitFor(() => !app.overlayOpening, 3000);
    if (scenario === 'career-job001') {
      if (typeof app.debugStartCareer !== 'function') return { ok: false, error: 'debugStartCareer() is not available on this build.' };
      app.debugStartCareer(1);
      const started = await waitFor(() => readScreen(app) === 'game' && Boolean(app.play), 9000);
      if (!started) return { ok: false, error: 'Career Job 001 did not start.' };
      await waitFor(() => readPlay(app)?.status === 'playing', 5000);
      return { ok: true };
    }
    if (readScreen(app) !== 'home') {
      try {
        app.goHome?.();
      } catch {
        // ignore
      }
      await waitFor(() => readScreen(app) === 'home', 2500);
    }
    if (typeof app.openForkliftFrenzy !== 'function') return { ok: false, error: 'openForkliftFrenzy() is not available on this build.' };
    app.openForkliftFrenzy();
    const opened = await waitFor(() => Boolean(app.forklift), 9000);
    if (!opened) return { ok: false, error: 'Forklift Frenzy did not open.' };
    const ff = asRecord(app.forklift);
    if (ff && typeof ff.startLevel === 'function') {
      try {
        ff.startLevel(0);
      } catch {
        // fall back to the real tile click below
      }
    }
    let playing = await waitFor(() => isForkliftPlaying(app), 2500);
    if (!playing) {
      const tile = document.querySelector<HTMLElement>('.ff-level[data-index="0"]');
      if (tile) tile.click();
      playing = await waitFor(() => isForkliftPlaying(app), 5000);
    }
    if (!playing) return { ok: false, error: 'Forklift Frenzy Shift 01 did not start.' };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Leave the soak scenario without touching saves (the caller restores snapshots). */
export async function leaveSoakScenario(app: RuntimeApp, scenario: 'career-job001' | 'forklift-shift01'): Promise<void> {
  if (scenario === 'forklift-shift01') {
    if (app.forklift) {
      try {
        app.closeForkliftFrenzy?.();
      } catch {
        // ignore
      }
      await waitFor(() => !app.forklift, 4000);
    }
    if (readScreen(app) !== 'home') {
      try {
        app.goHome?.();
      } catch {
        // ignore
      }
    }
    return;
  }
  try {
    if (typeof app.parkShift === 'function') app.parkShift();
  } catch {
    // ignore
  }
  try {
    if (typeof app.goHome === 'function') app.goHome();
  } catch {
    // ignore
  }
  await waitFor(() => readScreen(app) === 'home', 2500);
}

/**
 * Re-arm a soak scenario after the page becomes visible again.
 *
 * Career: the app's own visibility handler pauses the shift and opens its pause
 * dialog; dismissing that dialog resumes the shift, clock and audio. If the
 * shift is gone, restart Job 001. Forklift: the overlay clears its own paused
 * flag on visibilitychange, so there is nothing to do.
 */
export function rearmSoakAfterVisibility(app: RuntimeApp, scenario: 'career-job001' | 'forklift-shift01'): string {
  if (scenario === 'forklift-shift01') {
    return app.forklift ? 'Forklift Frenzy self-resumed on visibilitychange' : 'Forklift Frenzy overlay was missing on return';
  }
  try {
    if (readModalKind(app) === 'pause') {
      if (typeof app.dismissModal === 'function') {
        app.dismissModal();
        return 'dismissed the visibility pause dialog (resumed shift and world audio)';
      }
      app.closeModalInternal?.();
      const play = readPlay(app);
      if (play?.paused === true) play.resume?.();
      app.resumeWorldAudio?.();
      return 'closed the visibility pause dialog and resumed the shift';
    }
    if (readScreen(app) === 'game' && readPlay(app)?.status === 'playing') {
      const play = readPlay(app);
      if (play?.paused === true) play.resume?.();
      app.resumeWorldAudio?.();
      return 'resumed the paused shift';
    }
    if (typeof app.debugStartCareer === 'function') {
      app.debugStartCareer(1);
      return 'restarted Career Job 001 after the shift was no longer active';
    }
  } catch {
    // fall through
  }
  return 'could not re-arm the shift';
}

// ---------------------------------------------------------------------------
// Telemetry sources: environment, GPU, heap, renderer, quality
// ---------------------------------------------------------------------------

export function isIosDevice(): boolean {
  try {
    const ua = navigator.userAgent || '';
    const touchMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
    return /iPad|iPhone|iPod/.test(ua) || touchMac;
  } catch {
    return false;
  }
}

export function isSafariBrowser(): boolean {
  try {
    const ua = navigator.userAgent || '';
    if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return false;
    return /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\/|OPR\//.test(ua);
  } catch {
    return false;
  }
}

export function readEnvironment(): EnvironmentInfo {
  const env: EnvironmentInfo = {
    userAgent: '',
    platform: '',
    language: '',
    timezone: '',
    viewport: { width: 0, height: 0 },
    screen: { width: 0, height: 0 },
    dpr: 1,
    standalone: false,
    online: false,
    hardwareConcurrency: null,
    deviceMemoryGb: null,
    touchPoints: 0,
    visibility: 'unknown',
    hasFocus: false,
    orientation: null,
    connection: null,
    uaBrands: [],
    isIos: false,
    isSafari: false,
  };
  try {
    const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { brands?: { brand: string; version?: string }[] }; standalone?: boolean };
    env.userAgent = nav.userAgent || '';
    env.platform = nav.platform || '';
    env.language = nav.language || '';
    try {
      env.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      env.timezone = '';
    }
    env.viewport = { width: window.innerWidth, height: window.innerHeight };
    env.screen = { width: window.screen?.width ?? 0, height: window.screen?.height ?? 0 };
    env.dpr = window.devicePixelRatio || 1;
    try {
      env.standalone = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    } catch {
      env.standalone = nav.standalone === true;
    }
    env.online = typeof navigator.onLine === 'boolean' ? navigator.onLine : false;
    env.hardwareConcurrency = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null;
    env.deviceMemoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
    env.touchPoints = typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
    env.visibility = document.visibilityState || (document.hidden ? 'hidden' : 'visible');
    env.hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : false;
    try {
      env.orientation = screen.orientation?.type ?? (window.innerHeight > window.innerWidth ? 'portrait' : 'landscape');
    } catch {
      env.orientation = window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    }
    try {
      const conn = (nav as unknown as { connection?: AnyRecord }).connection;
      if (conn) {
        env.connection = {
          effectiveType: conn.effectiveType ?? null,
          downlinkMbps: typeof conn.downlink === 'number' ? conn.downlink : null,
          rttMs: typeof conn.rtt === 'number' ? conn.rtt : null,
          saveData: typeof conn.saveData === 'boolean' ? conn.saveData : null,
        };
      }
    } catch {
      env.connection = null;
    }
    try {
      env.uaBrands = (nav.userAgentData?.brands ?? []).map((brand) => `${brand.brand} ${brand.version ?? ''}`.trim());
    } catch {
      env.uaBrands = [];
    }
    env.isIos = isIosDevice();
    env.isSafari = isSafariBrowser();
  } catch {
    // keep the defaults
  }
  return env;
}

/** GPU strings via WEBGL_debug_renderer_info; falls back to the masked WebGL renderer. */
export function readGpu(app: RuntimeApp | null = getApp()): GpuInfo {
  const info: GpuInfo = { available: false, vendor: null, renderer: null, unmasked: false, version: null, source: 'unavailable' };
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let temporary: HTMLCanvasElement | null = null;
  let usingTemp = false;
  try {
    const ctx = app?.scene?.renderer?.getContext?.();
    if (ctx && typeof ctx.getParameter === 'function') gl = ctx as WebGLRenderingContext;
  } catch {
    gl = null;
  }
  if (!gl) {
    try {
      temporary = document.createElement('canvas');
      temporary.width = 1;
      temporary.height = 1;
      gl = (temporary.getContext('webgl2') || temporary.getContext('webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null;
      usingTemp = Boolean(gl);
    } catch {
      gl = null;
    }
  }
  if (gl) {
    try {
      info.available = true;
      info.version = String(gl.getParameter(gl.VERSION) ?? '') || null;
      let vendor: unknown = null;
      let renderer: unknown = null;
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info') as { UNMASKED_VENDOR_WEBGL?: number; UNMASKED_RENDERER_WEBGL?: number } | null;
        if (ext && ext.UNMASKED_RENDERER_WEBGL !== undefined) {
          vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL as number);
          renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL as number);
          if (vendor || renderer) info.unmasked = true;
        }
      } catch {
        // debug extension blocked: fall back to masked strings
      }
      if (!info.unmasked) {
        try {
          vendor = gl.getParameter(gl.VENDOR);
          renderer = gl.getParameter(gl.RENDERER);
        } catch {
          // ignore
        }
      }
      info.vendor = vendor === null || vendor === undefined ? null : String(vendor);
      info.renderer = renderer === null || renderer === undefined ? null : String(renderer);
      info.source = info.unmasked ? 'WEBGL_debug_renderer_info' : 'masked-webgl-renderer';
    } catch {
      info.source = info.available ? 'webgl-parameter-error' : 'unavailable';
    }
    if (usingTemp && temporary) {
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext?.();
      } catch {
        // ignore
      }
    }
  }
  return info;
}

/** JS heap from the non-standard `performance.memory` (Chromium only). */
export function readHeap(): HeapSnapshot {
  try {
    const memory = (performance as unknown as { memory?: { usedJSHeapSize?: number; totalJSHeapSize?: number; jsHeapSizeLimit?: number } }).memory;
    if (memory && typeof memory.usedJSHeapSize === 'number' && Number.isFinite(memory.usedJSHeapSize)) {
      return {
        supported: true,
        usedBytes: memory.usedJSHeapSize,
        totalBytes: typeof memory.totalJSHeapSize === 'number' ? memory.totalJSHeapSize : null,
        limitBytes: typeof memory.jsHeapSizeLimit === 'number' ? memory.jsHeapSizeLimit : null,
        note: 'performance.memory (Chromium)',
      };
    }
  } catch {
    // fall through
  }
  return {
    supported: false,
    usedBytes: null,
    totalBytes: null,
    limitBytes: null,
    note: 'performance.memory is not exposed by this browser (Safari / iOS report N/A)',
  };
}

export function readHeapMb(): number | null {
  const heap = readHeap();
  if (!heap.supported || heap.usedBytes === null) return null;
  return heap.usedBytes / (1024 * 1024);
}

/** The renderer that is drawing right now (overlay renderer while an overlay is open). */
export function activeRenderer(app: RuntimeApp | null = getApp()): AnyRecord | null {
  if (!app) return null;
  if (app.showroom) return asRecord(app.showroom.renderer);
  if (app.forklift) return asRecord(app.forklift.renderer);
  if (app.truss) {
    const truss = asRecord(app.truss);
    return asRecord(truss?.renderer) ?? asRecord(truss?.scene?.renderer) ?? asRecord(truss?.stage?.renderer) ?? null;
  }
  return asRecord(app.scene?.renderer);
}

export function readRendererSnapshot(app: RuntimeApp | null = getApp()): RendererSnapshot | null {
  try {
    const renderer = activeRenderer(app);
    if (!renderer) return null;
    const info = asRecord(renderer.info);
    if (!info) return null;
    const render = asRecord(info.render) ?? {};
    const memory = asRecord(info.memory) ?? {};
    const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
    return {
      calls: num(render.calls),
      triangles: num(render.triangles),
      points: num(render.points),
      lines: num(render.lines),
      geometries: num(memory.geometries),
      textures: num(memory.textures),
      programs: Array.isArray(info.programs) ? info.programs.length : null,
    };
  } catch {
    return null;
  }
}

export interface QualitySnapshot {
  setting: string | null;
  effective: string | null;
  dpr: number;
  renderDpr: number | null;
  canvas: { width: number; height: number } | null;
  autoPhase?: string | null;
  pixelRatioCap?: number | null;
}

export function readQuality(app: RuntimeApp | null = getApp()): QualitySnapshot {
  let perf: AnyRecord | null = null;
  try {
    if (app && typeof app.getPerformanceDebugState === 'function') perf = asRecord(app.getPerformanceDebugState());
  } catch {
    perf = null;
  }
  const dbg = readAppDebug(app);
  const renderer = activeRenderer(app);
  let renderDpr: number | null = null;
  try {
    if (renderer && typeof renderer.getPixelRatio === 'function') {
      const value = renderer.getPixelRatio();
      if (typeof value === 'number' && Number.isFinite(value)) renderDpr = value;
    }
  } catch {
    renderDpr = null;
  }
  let canvas: { width: number; height: number } | null = null;
  try {
    const el = renderer?.domElement as HTMLCanvasElement | undefined;
    if (el && typeof el.width === 'number') canvas = { width: el.width, height: el.height };
    else if (perf?.canvas) canvas = { width: Number(perf.canvas.width) || 0, height: Number(perf.canvas.height) || 0 };
  } catch {
    canvas = null;
  }
  const setting = (perf?.setting as string | undefined) ?? (dbg?.settings?.quality as string | undefined) ?? null;
  let effective: string | null = null;
  if (typeof perf?.resolvedQuality === 'string') effective = perf.resolvedQuality;
  else if (typeof dbg?.performance?.resolvedQuality === 'string') effective = dbg.performance.resolvedQuality;
  else if (typeof app?.scene?.currentQuality === 'string') effective = app.scene.currentQuality;
  else if (typeof app?.autoQuality === 'string') effective = app.autoQuality;
  return {
    setting,
    effective,
    dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    renderDpr: renderDpr ?? (typeof perf?.rendererPixelRatio === 'number' ? perf.rendererPixelRatio : null),
    canvas,
    autoPhase: typeof perf?.phase === 'string' ? perf.phase : null,
    pixelRatioCap: typeof perf?.pixelRatioCap === 'number' ? perf.pixelRatioCap : null,
  };
}

// ---------------------------------------------------------------------------
// Vehicles: active showroom / career fleet state / optional fit reports
// ---------------------------------------------------------------------------

export interface VehiclesRuntimeState {
  activeShowroom: AnyRecord | null;
  showroomVehicleId: string | null;
  showroomFleetState: string | null;
  showroomFleetStates: Record<string, string | null>;
  career: AnyRecord | null;
  careerVehicleId: string | null;
  careerVehicleName: string | null;
  fleetFit: AnyRecord | null;
  fitSource: string | null;
  fitNote: string;
}

/** Defensive probe for the Fleet bay fit reports (fleet-fit engineer's API, if present). */
export function probeFleetFit(app: RuntimeApp | null): { data: AnyRecord | null; source: string | null } {
  if (!app) return { data: null, source: null };
  const dbg = readAppDebug(app);
  const attempts: Array<[string, () => unknown]> = [
    ['window.__loadoutFleetFit()', () => (globalThis as AnyRecord).__loadoutFleetFit?.()],
    ['window.__loadoutFleetFitDebug()', () => (globalThis as AnyRecord).__loadoutFleetFitDebug?.()],
    ['window.__loadoutFitReports', () => (globalThis as AnyRecord).__loadoutFitReports],
    ['app.getFleetFitDebugState()', () => app.getFleetFitDebugState?.()],
    ['app.getFleetFitReport()', () => app.getFleetFitReport?.()],
    ['app.getFitReports()', () => app.getFitReports?.()],
    ['app.fleetFitReports', () => app.fleetFitReports],
    ['app.fitReports', () => app.fitReports],
    ['app.scene.getFleetFitDebugState()', () => app.scene?.getFleetFitDebugState?.()],
    ['app.scene.getFleetFitReport()', () => app.scene?.getFleetFitReport?.()],
    ['app.forklift.getFleetFitReport()', () => app.forklift?.getFleetFitReport?.()],
    ['app.scene.getFitReports()', () => app.scene?.getFitReports?.()],
    ['app.scene.fleetFitReports', () => app.scene?.fleetFitReports],
    ['app.scene.bayFitReports', () => app.scene?.bayFitReports],
    ['app.getDebugState().fleetFit', () => dbg?.fleetFit],
    ['app.getDebugState().fitReports', () => dbg?.fitReports],
    ['app.getDebugState().fleet.fitReports', () => dbg?.fleet?.fitReports],
    ['app.getDebugState().fleet.fit', () => dbg?.fleet?.fit],
    ['app.showroom.getDebugState().fleetFit', () => app.showroom?.getDebugState?.()?.fleetFit],
    ['app.showroom.getDebugState().fit', () => app.showroom?.getDebugState?.()?.fit],
  ];
  for (const [source, read] of attempts) {
    try {
      const value = read();
      if (value !== null && value !== undefined && (typeof value === 'object' || typeof value === 'string')) {
        if (typeof value === 'object' && Object.keys(value as object).length === 0) continue;
        return { data: typeof value === 'string' ? { summary: value } : (value as AnyRecord), source };
      }
    } catch {
      // try the next candidate
    }
  }
  return { data: null, source: null };
}

export function readVehiclesState(app: RuntimeApp | null = getApp()): VehiclesRuntimeState {
  const dbg = readAppDebug(app);
  let activeShowroom: AnyRecord | null = null;
  let showroomVehicleId: string | null = null;
  let showroomFleetState: string | null = null;
  const showroomFleetStates: Record<string, string | null> = {};
  try {
    const sr = asRecord(app?.showroom);
    if (sr && typeof sr.getDebugState === 'function') {
      const state = asRecord(sr.getDebugState());
      if (state) {
        showroomVehicleId = typeof state.vehicleId === 'string' ? state.vehicleId : null;
        showroomFleetState = typeof state.fleet?.status === 'string' ? state.fleet.status : null;
        activeShowroom = {
          open: Boolean(state.open),
          ready: Boolean(state.ready),
          error: state.error ?? null,
          vehicleId: state.vehicleId ?? null,
          vehicleName: state.vehicleName ?? null,
          group: state.group ?? null,
          fleet: state.fleet ?? null,
          compare: state.compare ?? null,
          compareFleet: state.compareFleet ?? null,
          stats: state.stats ?? null,
          viewport: state.viewport ?? null,
          errors: Array.isArray(state.errors) ? state.errors.slice(-8) : [],
        };
        if (showroomVehicleId && showroomFleetState) showroomFleetStates[showroomVehicleId] = showroomFleetState;
        const secondId = state.compare?.secondId;
        if (typeof secondId === 'string' && state.compareFleet?.status) showroomFleetStates[secondId] = state.compareFleet.status;
      }
    }
  } catch {
    // ignore
  }
  let career: AnyRecord | null = null;
  let careerVehicleId: string | null = null;
  let careerVehicleName: string | null = null;
  try {
    const fleet = asRecord(dbg?.fleet);
    if (fleet) {
      career = {
        vehicleId: fleet.vehicleId ?? null,
        fleet: fleet.fleet ?? null,
        playLevelId: dbg?.playLevelId ?? null,
        playMode: dbg?.playMode ?? null,
        screen: dbg?.screen ?? null,
      };
      careerVehicleId = typeof fleet.vehicleId === 'string' ? fleet.vehicleId : null;
      if (careerVehicleId) {
        const model = asRecord(fleet.fleet);
        careerVehicleName = typeof model?.name === 'string' ? model.name : null;
      }
    }
  } catch {
    career = null;
  }
  const fit = probeFleetFit(app);
  return {
    activeShowroom,
    showroomVehicleId,
    showroomFleetState,
    showroomFleetStates,
    career,
    careerVehicleId,
    careerVehicleName,
    fleetFit: fit.data,
    fitSource: fit.source,
    fitNote: fit.data ? `source: ${fit.source ?? 'runtime'}` : 'No fleet bay fit API is present in this build.',
  };
}

// ---------------------------------------------------------------------------
// Soak storage snapshot / restore (protect saves & parked shifts)
// ---------------------------------------------------------------------------

export const SOAK_STORAGE_KEYS = ['loadout.save.v1', 'loadout.active-shift.v1', 'loadout.forklift.v1', 'loadout.truss.v1'] as const;

export interface StorageSnapshot {
  entries: Record<string, string | null>;
  parked: unknown;
  festival: unknown;
  saveRef: unknown;
  saveClone: AnyRecord | null;
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage may be unavailable; the report records saveUnchanged: null
  }
}

export function snapshotSoakStorage(app: RuntimeApp): StorageSnapshot {
  const entries: Record<string, string | null> = {};
  for (const key of SOAK_STORAGE_KEYS) entries[key] = safeGetItem(key);
  let saveClone: AnyRecord | null = null;
  try {
    saveClone = app.save ? (JSON.parse(JSON.stringify(app.save)) as AnyRecord) : null;
  } catch {
    saveClone = null;
  }
  return { entries, parked: app.parked ?? null, festival: app.festival ?? null, saveRef: app.save, saveClone };
}

export function readSaveSnapshot(): string | null {
  return safeGetItem('loadout.save.v1');
}

/**
 * Restore every storage key touched by a soak plus the app's in-memory parked
 * shift / save object. Returns true when the save bytes are identical to the
 * pre-soak snapshot (the normal case for an idle soak).
 */
export function restoreSoakStorage(app: RuntimeApp, snapshot: StorageSnapshot, beforeSaveRaw: string | null): boolean {
  const afterSave = safeGetItem('loadout.save.v1');
  const saveUnchanged = afterSave === beforeSaveRaw;
  for (const key of SOAK_STORAGE_KEYS) safeSetItem(key, snapshot.entries[key] ?? null);
  try {
    app.parked = snapshot.parked;
    app.festival = snapshot.festival;
    if (!saveUnchanged && snapshot.saveClone) app.save = snapshot.saveClone;
  } catch {
    // ignore
  }
  // The home screen caches whether a parked shift exists; re-render it after restoring.
  try {
    if (typeof app.renderHomeScreen === 'function') app.renderHomeScreen();
  } catch {
    // ignore
  }
  return saveUnchanged;
}

/** Build metadata for the report. */
export function appInfo(app: RuntimeApp | null): { name: string; version: string; screen: string | null; mode: string | null } {
  let version = 'unknown';
  try {
    const fromDefine = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
    if (fromDefine) version = fromDefine;
    else {
      const pill = typeof document !== 'undefined' ? document.querySelector('#version-pill')?.textContent ?? '' : '';
      version = pill.replace(/^v/i, '').trim() || 'unknown';
    }
  } catch {
    version = 'unknown';
  }
  const dbg = readAppDebug(app);
  return {
    name: 'LOAD OUT – Event Crew Simulator',
    version,
    screen: readScreen(app),
    mode: typeof dbg?.playMode === 'string' ? dbg.playMode : null,
  };
}

export { BUILD };
