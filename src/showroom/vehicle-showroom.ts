/**
 * LOAD OUT — Vehicle Asset Studio (`VehicleShowroom`)
 *
 * A developer-facing interactive 3D vehicle library, delivered as a reusable overlay.
 * The host app owns the requestAnimationFrame loop: construct the showroom, call
 * `update(dt)` every frame, and call `destroy()` when leaving. The showroom owns its
 * fixed full-screen root/canvas, its own THREE.WebGLRenderer, scene, UI and input —
 * it never starts its own rAF loop.
 *
 * Integration (Home → Studio):
 *   const showroom = new VehicleShowroom(appElement, { audio, onExit: () => close() });
 *   // in the app's existing animation loop:
 *   showroom.update(dt);
 *   // on close:
 *   showroom.destroy();
 *
 * Honest scope: every vehicle is an original procedural Three.js model. No GLB,
 * glTF or Blender source exists, and the inspector says so. Telehandler classes and
 * the diesel / 5T / box / curtainsider / crane machines are showroom-only: they are
 * not wired into Forklift Frenzy physics, collision or saves.
 */
import * as THREE from 'three';
import type { AudioEngine } from '../game/audio';
import './showroom.css';
import {
  ALL_ATTACHMENT_IDS,
  ATTACHMENTS,
  LIVERIES,
  SHOWROOM_GROUPS,
  SHOWROOM_VEHICLES,
  VEHICLE_COLOURS,
  attachmentById,
  attachmentsFor,
  cardMeta,
  colorOptionsFor,
  defaultVehicleId,
  effectiveAttachment,
  formatCount,
  formatEnvelope,
  groupLabel,
  liveryById,
  maxSteerRadians,
  provenanceLine,
  resolveColorHex,
  resolveLivery,
  statusLabel,
  statusShortLabel,
  steerLabel,
  vehicleById,
  vehicleOrThrow,
  vehiclesByGroup,
  type AttachmentId,
  type ColorOption,
  type LiveryId,
  type ShowroomVehicle,
  type SteerMode,
  type VehicleDimensions,
  type VehicleGroup,
} from './vehicle-catalog';
import {
  FrameRateMeter,
  clamp,
  compareRows,
  computeModelStats,
  describeTextures,
  roundTo,
  type ModelStats,
} from './vehicle-stats';
import {
  OrbitRig,
  VIEW_PRESETS,
  WHEEL_ZOOM_FACTOR,
  fitDistance,
  type OrbitPresetView,
  type ShowroomView,
} from './orbit';
import { buildShowroomRig, telehandlerSpec, type ShowroomRigHandle } from './showroom-models';
import { createFleetRig, type FleetVehicleRig } from './fleet-rig';
import {
  DEFAULT_CONTROLS,
  DEFAULT_OVERLAYS,
  type ControlState,
  type DebugStats,
  type FleetDebugState,
  type FleetSourceStatus,
  type LayoutMode,
  type LiveMetrics,
  type MobileTab,
  type OrbitSnapshot,
  type OverlayState,
  type ScreenshotInfo,
  type ShowroomDebugState,
} from './showroom-types';

/* -------------------------------------------------------------------------- */
/* Public options                                                              */
/* -------------------------------------------------------------------------- */

export interface ShowroomOptions {
  audio: AudioEngine;
  onExit: () => void;
}

type SfxName = Parameters<AudioEngine['play']>[0];

/* -------------------------------------------------------------------------- */
/* Constants                                                                   */
/* -------------------------------------------------------------------------- */

const FOV = 36;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 140;
const COMPARE_GAP = 0.6;
const DEFAULT_VIEW: OrbitPresetView = '3q';
const HUD_INTERVAL = 0.2;
const MAX_ERRORS = 12;
const MIN_STAGE_HEIGHT = 150;

type ActionName =
  | 'compare'
  | 'clean'
  | 'close-clean'
  | 'screenshot'
  | 'exit'
  | 'reset'
  | 'zoom-in'
  | 'zoom-out'
  | 'view-front'
  | 'view-side'
  | 'view-rear'
  | 'view-3q'
  | 'pan-mode'
  | 'swap-compare';

interface RigBox {
  /** Bounding-box centre in rig-local X / Z (metres). */
  cx: number;
  cz: number;
  halfW: number;
  halfL: number;
  halfH: number;
}

interface StageFraming {
  /** One box for a single vehicle, two for compare mode. */
  boxes: [RigBox, RigBox | null];
}

function sameBox(a: RigBox, b: RigBox): boolean {
  return (
    Math.abs(a.cx - b.cx) < 0.002 &&
    Math.abs(a.cz - b.cz) < 0.002 &&
    Math.abs(a.halfW - b.halfW) < 0.002 &&
    Math.abs(a.halfL - b.halfL) < 0.002 &&
    Math.abs(a.halfH - b.halfH) < 0.002
  );
}

function sameFraming(a: StageFraming, b: StageFraming): boolean {
  if (sameBox(a.boxes[0], b.boxes[0]) === false) return false;
  if (!a.boxes[1] !== !b.boxes[1]) return false;
  if (a.boxes[1] && b.boxes[1] && !sameBox(a.boxes[1], b.boxes[1])) return false;
  return true;
}

function framingMaxHalfW(framing: StageFraming): number {
  return Math.max(framing.boxes[0].halfW, framing.boxes[1]?.halfW ?? 0);
}

function framingMaxHalfH(framing: StageFraming): number {
  return Math.max(framing.boxes[0].halfH, framing.boxes[1]?.halfH ?? 0);
}

type ControlUiKey =
  | 'steer'
  | 'spin'
  | 'beacon'
  | 'lights'
  | 'lift'
  | 'tilt'
  | 'sideShift'
  | 'boomExtend'
  | 'boomElevation'
  | 'attachmentTilt'
  | 'stabiliser'
  | 'demo'
  | 'crane';

const NUMERIC_CONTROL_MAP: Record<string, keyof ControlState> = {
  steer: 'steer',
  lift: 'lift',
  tilt: 'mastTiltDeg',
  sideShift: 'sideShift',
  boomExtend: 'boomExtend',
  boomElevation: 'boomElevationDeg',
  attachmentTilt: 'attachmentTiltDeg',
  crane: 'crane',
};

const TOGGLE_CONTROL_MAP: Record<string, keyof ControlState> = {
  spin: 'spinTest',
  beacon: 'beacon',
  lights: 'lights',
  stabiliser: 'stabiliser',
  demo: 'demo',
};

/* -------------------------------------------------------------------------- */
/* Small helpers                                                               */
/* -------------------------------------------------------------------------- */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const linear = (value: number): number => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  // Above ~0.179 luminance, dark ink has the better WCAG contrast; below it, white does.
  return luminance > 0.179;
}

function clampControlsFor(vehicle: ShowroomVehicle, controls: ControlState): void {
  controls.steer = clamp(controls.steer, -1, 1);
  controls.lift = clamp(controls.lift, 0, 1);
  controls.mastTiltDeg = clamp(controls.mastTiltDeg, -6, 12);
  controls.sideShift = clamp(controls.sideShift, -1, 1);
  controls.boomExtend = clamp(controls.boomExtend, 0, 1);
  controls.attachmentTiltDeg = clamp(controls.attachmentTiltDeg, -22, 26);
  controls.crane = clamp(controls.crane, 0, 1);
  const maxElevation = vehicle.features.boom && vehicle.build.family === 'telehandler'
    ? telehandlerSpec(vehicle.build.teleId).maxElevationDeg
    : 0;
  controls.boomElevationDeg = clamp(controls.boomElevationDeg, 0, Math.max(0, maxElevation));
  if (!vehicle.features.steerModes.includes(controls.steerMode)) controls.steerMode = 'front';
  if (!(vehicle.attachments as string[]).includes(controls.attachmentId)) {
    controls.attachmentId = vehicle.defaultAttachment;
  }
}

function pickCompareCandidate(vehicleId: string): string {
  const current = vehicleOrThrow(vehicleId);
  const sameGroup = SHOWROOM_VEHICLES.filter((v) => v.group === current.group);
  const index = sameGroup.findIndex((v) => v.id === current.id);
  const next = sameGroup[(index + 1) % sameGroup.length];
  if (next && next.id !== current.id) return next.id;
  return SHOWROOM_VEHICLES.find((v) => v.id !== current.id)?.id ?? current.id;
}

/* -------------------------------------------------------------------------- */
/* Inline icons (stroke, currentColor)                                         */
/* -------------------------------------------------------------------------- */

function icon(name: string): string {
  const paths: Record<string, string> = {
    compare: '<path d="M4 7h14m0 0-3.2-3.2M18 7l-3.2 3.2M20 17H6m0 0 3.2 3.2M6 17l3.2-3.2"/>',
    eye: '<path d="M2.6 12S6.2 5.6 12 5.6 21.4 12 21.4 12 17.8 18.4 12 18.4 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="2.7"/>',
    download: '<path d="M12 3.5v11m0 0 4-4m-4 4-4-4M4.5 19.5h15"/>',
    close: '<path d="m5.5 5.5 13 13m0-13-13 13"/>',
    reset: '<path d="M4.5 4.5v5.2h5.2M5 9.7a7.7 7.7 0 1 1 1.7 7.8"/>',
    swap: '<path d="M4 8h15m0 0-3.6-3.6M19 8l-3.6 3.6M20 16H5m0 0 3.6 3.6M5 16l3.6-3.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    pan: '<path d="M12 3v18M3 12h18M12 3 9.4 5.6M12 3l2.6 2.6M12 21l-2.6-2.6M12 21l2.6-2.6M3 12l2.6-2.6M3 12l2.6 2.6M21 12l-2.6-2.6M21 12l-2.6 2.6"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
    sliders: '<path d="M5 7h9m3 0h2M5 17h3m3 0h8M5 12h14"/><circle cx="16" cy="7" r="1.8"/><circle cx="10" cy="17" r="1.8"/><circle cx="10" cy="12" r="1.8"/>',
    palette: '<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.4 0 2-.8 2-1.8 0-1.6-.9-1.9-.9-3 0-1 .8-1.8 1.9-1.8h1.6a4 4 0 0 0 4-3.9c0-3.9-3.7-7.1-8.6-7.1Z"/><circle cx="7.7" cy="11.4" r="1"/><circle cx="9.8" cy="7.6" r="1"/><circle cx="14.3" cy="7.2" r="1"/>',
    info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 10.8v5.4M12 7.6v.2"/>',
    arrow: '<path d="M5 12h14m0 0-4.5-4.5M19 12l-4.5 4.5"/>',
  };
  return `<svg class="vs-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] ?? ''}</svg>`;
}

/* -------------------------------------------------------------------------- */
/* Fleet source labels (truthful active-source wording)                       */
/* -------------------------------------------------------------------------- */

const FLEET_ASSET_VERSION = '1.1.0';
const NO_FLEET_STATE: FleetDebugState = {
  model: null,
  status: 'procedural',
  assetId: null,
  source: 'procedural',
  reason: null,
};

/** Short pill label for the active source state, e.g. `GLB · F25` or `FALLBACK · F25`. */
function fleetBadge(state: FleetDebugState): string {
  switch (state.status) {
    case 'glb':
      return `GLB · ${state.model}`;
    case 'loading':
      return `LOADING GLB · ${state.model}`;
    case 'fallback':
      return `FALLBACK · ${state.model}`;
    default:
      return 'PROCEDURAL ONLY';
  }
}

function fleetBadgeClass(state: FleetDebugState): string {
  switch (state.status) {
    case 'glb':
      return 'vs-pill-fleet';
    case 'loading':
      return 'vs-pill-fleet vs-pill-loading';
    case 'fallback':
      return 'vs-pill-fallback';
    default:
      return 'vs-pill-procedural';
  }
}

function activeModelText(state: FleetDebugState): string {
  switch (state.status) {
    case 'glb':
      return `DeepSeek Fleet v1.1 GLB · ${state.model}`;
    case 'loading':
      return `Procedural fallback shown while ${state.model} GLB loads`;
    case 'fallback':
      return `Procedural fallback · ${state.model} GLB unavailable`;
    default:
      return 'Procedural only · no supplied GLB for this slot';
  }
}

function activeVersionText(vehicle: ShowroomVehicle, state: FleetDebugState): string {
  if (state.status === 'glb') return `Fleet v1.1 · asset v${FLEET_ASSET_VERSION} · ${state.model}`;
  if (state.status === 'fallback') return `Showroom v${vehicle.version} · procedural fallback`;
  return `Showroom v${vehicle.version} · procedural`;
}

function activeSourceText(vehicle: ShowroomVehicle, state: FleetDebugState): string {
  // `vehicle.source` already names the supplied GLB, the shared loader and the
  // procedural fallback rig, so one canonical string avoids duplicated provenance.
  if (state.status === 'fallback') {
    return `Procedural fallback active · ${vehicle.source}`;
  }
  return vehicle.source;
}

function activeProvenanceText(vehicle: ShowroomVehicle, state: FleetDebugState): string {
  switch (state.status) {
    case 'glb':
      return `DeepSeek Fleet v1.1 GLB ${state.model} · paint + vertex colours · procedural rig hidden (0 draw calls)`;
    case 'loading':
      return `Procedural fallback shown while Fleet v1.1 ${state.model} GLB loads`;
    case 'fallback':
      return `Procedural fallback · Fleet v1.1 ${state.model} GLB could not be loaded`;
    default:
      return provenanceLine(vehicle);
  }
}

/** True when the supplied candidate GLB is mapped for this slot (catalog mirror). */
function isFleetMapped(vehicle: ShowroomVehicle): boolean {
  return vehicle.fleet !== null;
}

/* -------------------------------------------------------------------------- */
/* VehicleShowroom                                                             */
/* -------------------------------------------------------------------------- */

export class VehicleShowroom {
  readonly root: HTMLDivElement;

  private readonly host: HTMLElement;
  private readonly audio: AudioEngine;
  private readonly onExit: () => void;

  /* Renderer / scene */
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly orbit: OrbitRig;
  private keyLight: THREE.DirectionalLight | null = null;
  private stageRing: THREE.Mesh | null = null;
  private backdropTexture: THREE.Texture | null = null;
  private floorTexture: THREE.Texture | null = null;

  /* Rigs (procedural fallback + lazy supplied GLB layer, one wrapper per slot) */
  private rigA: FleetVehicleRig | null = null;
  private rigB: FleetVehicleRig | null = null;
  private modelStatsA: ModelStats | null = null;
  private modelStatsB: ModelStats | null = null;

  /* State */
  private vehicleId: string = defaultVehicleId();
  private colorId = 'factory';
  private liveryId: LiveryId = 'factory';
  private controls: ControlState = { ...DEFAULT_CONTROLS };
  private requestedOverlays: OverlayState = { ...DEFAULT_OVERLAYS };
  private compareSecondId: string | null = null;
  private cleanMode = false;
  private view: ShowroomView = DEFAULT_VIEW;
  private panMode = false;
  private mobileTab: MobileTab | 'none' = 'library';
  private layoutMode: LayoutMode = 'desktop';
  private demoSnapshot: ControlState | null = null;
  private reducedMotion = false;
  private time = 0;
  private hudClock = 0;

  /* Viewport */
  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastAspect = 0;
  private stageRect = { x: 0, y: 0, width: 0, height: 0 };
  private lastRootW = 0;
  private lastRootH = 0;
  private lastDpr = 0;
  private orbitCenter: [number, number, number] = [0, 1, 0];
  private fitDistance = 10;
  private autoFrame = true;
  private framedOnce = false;
  private framing: StageFraming = { boxes: [{ cx: 0, cz: 0, halfW: 0.7, halfL: 2.2, halfH: 1.8 }, null] };

  /* Telemetry */
  private readonly meter = new FrameRateMeter(30);
  private live = { drawCalls: 0, triangles: 0, programs: 0, geometries: 0, textures: 0 };
  private screenshots = 0;
  private lastScreenshot: ScreenshotInfo | null = null;
  private errors: string[] = [];
  private screenshotBusy = false;
  private toastTimer: number | null = null;
  private ready = false;
  private destroyed = false;
  private error: string | null = null;

  /* DOM refs */
  private readonly canvas: HTMLCanvasElement;
  private topbar!: HTMLElement;
  private library!: HTMLElement;
  private inspector!: HTMLElement;
  private viewbar!: HTMLElement;
  private dock!: HTMLElement;
  private caption!: HTMLElement;
  private banner!: HTMLElement;
  private cleanExit!: HTMLElement;
  private toast!: HTMLElement;
  private liveRegion!: HTMLElement;
  private compareSelect!: HTMLSelectElement;
  private libraryList!: HTMLElement;
  private infoBody!: HTMLElement;
  private finishBody!: HTMLElement;
  private controlsBody!: HTMLElement;
  private compareCard!: HTMLElement;
  private compareTable!: HTMLElement;
  private captionBadge!: HTMLElement;
  private captionName!: HTMLElement;
  private captionSub!: HTMLElement;
  private captionStatus!: HTMLElement;
  private captionSource!: HTMLElement;
  private bannerAName!: HTMLElement;
  private bannerBName!: HTMLElement;
  private inspectorPill!: HTMLElement;

  /* Pointer state */
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragMode: 'orbit' | 'pan' | null = null;
  private dragMoved = 0;

  /* Observers / listeners */
  private resizeObserver: ResizeObserver | null = null;
  private motionQuery: MediaQueryList | null = null;
  private readonly onMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    this.orbit.setReducedMotion(event.matches);
  };

  constructor(host: HTMLElement, options: ShowroomOptions) {
    this.host = host;
    this.audio = options.audio;
    this.onExit = options.onExit;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, CAMERA_NEAR, CAMERA_FAR);
    this.root = document.createElement('div');
    this.root.className = 'vs-root';
    this.root.dataset.vsRoot = '';
    this.root.dataset.layout = 'desktop';
    this.root.dataset.tab = 'library';
    this.root.dataset.clean = 'false';
    this.root.dataset.compare = 'false';
    this.root.dataset.pan = 'false';
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Fleet Showroom — interactive 3D vehicle library');

    this.root.innerHTML = this.template();
    host.appendChild(this.root);
    this.canvas = this.root.querySelector<HTMLCanvasElement>('.vs-canvas')!;

    // Media query for reduced motion (safe on older Safari without addEventListener).
    try {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = Boolean(this.motionQuery.matches);
      if (typeof this.motionQuery.addEventListener === 'function') {
        this.motionQuery.addEventListener('change', this.onMotionChange);
      } else if (typeof (this.motionQuery as MediaQueryList & { addListener?: (cb: (e: MediaQueryListEvent) => void) => void }).addListener === 'function') {
        (this.motionQuery as MediaQueryList & { addListener: (cb: (e: MediaQueryListEvent) => void) => void }).addListener(this.onMotionChange);
      }
    } catch {
      this.reducedMotion = false;
    }

    // Start from the default vehicle's defaults.
    const first = vehicleOrThrow(this.vehicleId);
    this.liveryId = first.defaultLivery;
    this.controls = { ...DEFAULT_CONTROLS, attachmentId: first.defaultAttachment, steerMode: 'front' };

    this.orbit = new OrbitRig({
      state: {
        azimuth: VIEW_PRESETS['3q'].azimuth,
        elevation: VIEW_PRESETS['3q'].elevation,
        distance: 10,
        target: [0, 1.2, 0],
      },
      reducedMotion: this.reducedMotion,
      damping: 15,
    });

    // WebGL can be unavailable (very old device, disabled WebGL). Fail gracefully and
    // keep the exit route usable instead of throwing out of the Home click handler.
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'WebGL renderer could not be created';
      this.renderer = null;
      this.showFallback();
      return;
    }

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.cacheDom();
    this.buildStage();
    this.renderLibrary();
    this.bindEvents();
    this.mountPrimary(this.vehicleId);
    this.syncAllUi();
    this.layout(true);
    this.renderNow();
    this.ready = true;
    this.root.dataset.ready = 'true';
    this.updateLiveReadouts();
  }

  /* ====================================================================== */
  /* Public API                                                              */
  /* ====================================================================== */

  /**
   * Advance the studio by `dt` seconds and draw one frame. Driven by the host app's
   * existing rAF loop — the showroom never schedules its own frame loop.
   */
  update(dt: number): void {
    if (this.destroyed || !this.renderer || this.error) return;
    const raw = Number.isFinite(dt) ? dt : 0;
    const step = Math.max(0, Math.min(0.1, raw));
    if (step > 0) this.meter.sample(step);
    this.time += step;

    if (this.controls.demo) this.stepDemo();
    this.orbit.update(step);

    const frame = { controls: this.controls, dt: step, time: this.time, reducedMotion: this.reducedMotion };
    if (this.rigA) this.rigA.update(frame);
    if (this.rigB) this.rigB.update(frame);

    // Live pose framing: a raised telehandler boom zooms the camera out and lifts the
    // look-at point so the fork tip stays on screen. Compare rigs always sit left and
    // right of the screen for the current azimuth (they turn around the target).
    this.applyLiveFraming();
    this.placeRigs(this.orbit.current.azimuth);
    this.updateStageRing(this.framing);

    const cameraState = this.orbit.current;
    this.camera.position.set(...this.cameraPositionFor(cameraState));
    this.camera.lookAt(cameraState.target[0], cameraState.target[1], cameraState.target[2]);

    this.renderNow();

    this.hudClock += step;
    if (this.hudClock >= HUD_INTERVAL) {
      this.hudClock = 0;
      this.updateLiveReadouts();
    }
  }

  /** Remove the overlay, release every Three.js resource and all listeners. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.root.dataset.ready = 'false';
    this.clearToast();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    if (this.motionQuery) {
      try {
        if (typeof this.motionQuery.removeEventListener === 'function') {
          this.motionQuery.removeEventListener('change', this.onMotionChange);
        } else if (typeof (this.motionQuery as MediaQueryList & { removeListener?: (cb: (e: MediaQueryListEvent) => void) => void }).removeListener === 'function') {
          (this.motionQuery as MediaQueryList & { removeListener: (cb: (e: MediaQueryListEvent) => void) => void }).removeListener(this.onMotionChange);
        }
      } catch {
        /* ignore */
      }
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.detachCanvasInput();

    this.disposeRigs();
    this.disposeStage();
    if (this.renderer) {
      try {
        this.renderer.dispose();
        this.renderer.forceContextLoss();
      } catch {
        /* the context may already be gone */
      }
      this.renderer = null;
    }
    this.root.remove();
  }

  /** Snapshot for debugging and E2E. Contains no references to live objects. */
  getDebugState(): ShowroomDebugState {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const second = this.compareSecondId ? vehicleById(this.compareSecondId) ?? null : null;
    const compareEnabled = this.compareSecondId !== null && second !== null;
    const effectiveOverlays: OverlayState = this.cleanMode
      ? { wireframe: false, collisionProxy: false, attachmentMarkers: false }
      : { ...this.requestedOverlays };
    const orbitSnap = this.orbit.snapshot();
    const orbit: OrbitSnapshot = {
      azimuth: orbitSnap.azimuth,
      elevation: orbitSnap.elevation,
      polar: orbitSnap.elevation,
      distance: orbitSnap.distance,
      target: orbitSnap.target,
      azimuthDeg: orbitSnap.azimuthDeg,
      elevationDeg: orbitSnap.elevationDeg,
    };
    const fleetA = this.fleetStateOf('A');
    const fleetB = compareEnabled ? this.fleetStateOf('B') : null;
    const statsA = this.rigA && this.modelStatsA ? this.toDebugStats(this.rigA, this.modelStatsA, vehicle) : null;
    const statsB = this.rigB && this.modelStatsB && second ? this.toDebugStats(this.rigB, this.modelStatsB, second) : null;
    const rows = compareEnabled && second
      ? compareRows(
          { vehicle, stats: this.modelStatsA, fleet: fleetA },
          { vehicle: second, stats: this.modelStatsB, fleet: fleetB },
        )
      : [];
    return {
      open: !this.destroyed && !this.error,
      ready: this.ready,
      error: this.error,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      group: vehicle.group,
      vehicleIds: SHOWROOM_VEHICLES.map((v) => v.id),
      compare: { enabled: compareEnabled, secondId: second?.id ?? null, secondName: second?.name ?? null },
      fleet: { ...fleetA },
      compareFleet: fleetB ? { ...fleetB } : null,
      cleanMode: this.cleanMode,
      view: this.view,
      orbit,
      orbitGoal: this.orbit.goalSnapshot(),
      colorId: this.colorId,
      colorHex: resolveColorHex(vehicle, this.colorId),
      liveryId: this.liveryId,
      attachmentId: effectiveAttachment(vehicle, this.controls.attachmentId),
      controls: { ...this.controls, attachmentId: effectiveAttachment(vehicle, this.controls.attachmentId) },
      overlays: effectiveOverlays,
      requestedOverlays: { ...this.requestedOverlays },
      stats: statsA,
      compareStats: statsB,
      metrics: this.rigA ? this.rigA.getMetrics() : null,
      compareMetrics: this.rigB ? this.rigB.getMetrics() : null,
      screenshotCount: this.screenshots,
      lastScreenshot: this.lastScreenshot ? { ...this.lastScreenshot } : null,
      reducedMotion: this.reducedMotion,
      viewport: {
        width: this.width,
        height: this.height,
        dpr: this.dpr,
        mode: this.layoutMode,
        stage: { ...this.stageRect },
      },
      mobile: {
        tab: this.mobileTab,
        panelOpen: this.layoutMode === 'mobile' && this.mobileTab !== 'none',
        dockVisible: this.layoutMode === 'mobile' && !this.cleanMode,
      },
      compareSummary: rows,
      errors: [...this.errors],
      destroyed: this.destroyed,
    };
  }

  /* ----------------------------- Public controls ------------------------- */

  /** Select a catalog vehicle by id (the primary / A vehicle). */
  selectVehicle(id: string): boolean {
    const next = vehicleById(id);
    if (!next) return false;
    if (id === this.vehicleId) return true;
    if (this.controls.demo) this.stopDemo(true);
    this.autoFrame = true;
    this.mountPrimary(id);
    this.colorId = 'factory';
    this.liveryId = next.defaultLivery;
    this.controls.attachmentId = next.defaultAttachment;
    clampControlsFor(next, this.controls);
    if (this.compareSecondId === id) {
      this.compareSecondId = pickCompareCandidate(id);
    }
    this.disposeRigB();
    if (this.compareSecondId) this.mountCompareRig(this.compareSecondId);
    this.applyFinish();
    this.syncAllUi();
    this.refreshFraming({ zoom: true, pan: true });
    this.layout();
    this.updateLiveReadouts();
    this.sfx('select');
    this.announce(`Selected ${next.name}. ${next.classLabel}.`);
    return true;
  }

  /** Switch camera preset: front, side, rear, 3-4 or reset. */
  setView(view: OrbitPresetView | 'reset'): void {
    const target: OrbitPresetView = view === 'reset' ? DEFAULT_VIEW : view;
    this.autoFrame = true;
    const preset = VIEW_PRESETS[target];
    const aspect = this.stageRect.width / Math.max(1, this.stageRect.height);
    const fit = this.fitDistanceFor(preset.azimuth, preset.elevation, aspect);
    this.fitDistance = fit;
    this.orbit.easeTo({ azimuth: preset.azimuth, elevation: preset.elevation, distance: fit, target: [...this.orbitCenter] });
    this.view = target;
    this.panMode = false;
    this.root.dataset.pan = 'false';
    this.syncViewButtons();
    this.syncControlButtons();
    this.sfx('rotate');
    this.announce(`${target === '3q' ? 'Three-quarter' : target[0].toUpperCase() + target.slice(1)} view.`);
  }

  /** Reset the camera to the three-quarter view and clear pan/zoom. */
  resetView(): void {
    this.setView('reset');
  }

  /** Enable compare mode with a second vehicle, or pass null to leave compare mode. */
  setCompare(secondId: string | null): void {
    let nextId = secondId;
    if (nextId && nextId === this.vehicleId) nextId = pickCompareCandidate(this.vehicleId);
    if (nextId && !vehicleById(nextId)) nextId = null;
    if (nextId === this.compareSecondId) return;
    this.compareSecondId = nextId;
    this.disposeRigB();
    if (nextId) this.mountCompareRig(nextId);
    this.applyOverlays();
    this.syncAllUi();
    this.refreshFraming({ zoom: true, pan: true });
    this.layout();
    this.updateLiveReadouts();
    this.sfx(nextId ? 'place' : 'click');
    this.announce(nextId ? `Comparing ${vehicleOrThrow(this.vehicleId).name} with ${vehicleOrThrow(nextId).name}.` : 'Compare mode off.');
  }

  /** Wireframe / collision proxy / attachment markers. */
  setOverlay(name: keyof OverlayState, on: boolean): void {
    if (!(name in this.requestedOverlays)) return;
    this.requestedOverlays[name] = on;
    this.applyOverlays();
    this.syncControlButtons();
    this.sfx('tick');
  }

  /** Body colour choice (factory, or one of VEHICLE_COLOURS ids). */
  setColor(colorId: string): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const allowed = colorOptionsFor(vehicle).some((option) => option.id === colorId);
    this.colorId = allowed ? colorId : 'factory';
    this.applyFinish();
    this.syncFinishButtons();
    this.sfx('tick');
  }

  /** Livery choice for the primary vehicle. */
  setLivery(liveryId: string): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const allowed = LIVERIES.some((livery) => livery.id === liveryId);
    this.liveryId = allowed ? (liveryId as LiveryId) : vehicle.defaultLivery;
    this.applyFinish();
    this.syncFinishButtons();
    this.sfx('tick');
  }

  /** Mount an attachment on the primary vehicle. */
  setAttachment(id: AttachmentId): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    if (!(vehicle.attachments as string[]).includes(id)) return;
    if (this.controls.demo) this.stopDemo(true);
    this.controls.attachmentId = id;
    this.syncControls();
    this.updateLiveReadouts();
    this.sfx('place');
    this.announce(`${attachmentById(id).name} mounted.`);
  }

  /** Merge partial control changes (used by E2E/debug and by the UI). */
  setControls(partial: Partial<ControlState>): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    if (partial.demo !== undefined) {
      if (partial.demo) this.startDemo();
      else this.stopDemo(true);
      return;
    }
    if (this.controls.demo) this.stopDemo(true);
    Object.assign(this.controls, partial);
    clampControlsFor(vehicle, this.controls);
    this.syncControls();
    this.updateLiveReadouts();
  }

  /** Enter or leave clean presentation mode. */
  setCleanMode(on: boolean): void {
    if (this.cleanMode === on) return;
    this.cleanMode = on;
    this.applyOverlays();
    this.syncChrome();
    this.layout();
    this.syncControlButtons();
    if (on) {
      this.clearToast();
      try {
        this.cleanExit.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
      this.announce('Clean presentation view. Press Escape to exit.');
    } else {
      const cleanButton = this.root.querySelector<HTMLButtonElement>('[data-vs-action="clean"]');
      try {
        cleanButton?.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
      this.announce('Developer overlays restored.');
    }
  }

  /**
   * Compose a clean PNG of the current 3D stage with a brand footer and download it.
   * Resolves with metadata for E2E; returns null if a canvas could not be created.
   */
  async takeScreenshot(): Promise<ScreenshotInfo | null> {
    if (this.destroyed || !this.renderer || this.error || this.screenshotBusy) return null;
    this.screenshotBusy = true;
    try {
      // Make sure the drawing buffer holds the current stage rect.
      this.renderNow();
      const stage = this.stageRect;
      const dpr = this.renderer.getPixelRatio();
      const srcX = Math.round(stage.x * dpr);
      const srcY = Math.round(stage.y * dpr);
      const srcW = Math.max(1, Math.round(stage.width * dpr));
      const srcH = Math.max(1, Math.round(stage.height * dpr));
      const outW = Math.max(960, Math.min(1600, Math.round(stage.width * 2)));
      const ratio = stage.height / Math.max(1, stage.width);
      const outH = Math.round(outW * ratio);
      const footer = Math.max(74, Math.round(outW * 0.072));
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH + footer;
      const ctx = out.getContext('2d');
      if (!ctx) {
        this.showToast('PNG export is not available in this browser.');
        return null;
      }
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(0, 0, outW, outH + footer);
      ctx.drawImage(this.canvas, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

      // Footer strip.
      const vehicle = vehicleOrThrow(this.vehicleId);
      const compare = this.compareSecondId ? vehicleById(this.compareSecondId) : null;
      const f = footer / 110;
      const grad = ctx.createLinearGradient(0, outH, outW, outH);
      grad.addColorStop(0, '#0d152b');
      grad.addColorStop(0.5, '#101b36');
      grad.addColorStop(1, '#0d152b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, outH, outW, footer);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(0, outH, outW, Math.max(3, Math.round(4 * f)));
      // Amber corner mark.
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(Math.round(34 * f), outH + Math.round(30 * f), Math.round(7 * f), Math.round(52 * f));
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(Math.round(46 * f), outH + Math.round(30 * f), Math.round(3 * f), Math.round(52 * f));

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff8e7';
      ctx.font = `900 ${Math.round(34 * f)}px 'Nunito', 'Arial Rounded MT Bold', Arial, sans-serif`;
      ctx.fillText('LOAD OUT  ·  FLEET SHOWROOM', Math.round(68 * f), outH + Math.round(46 * f), outW * 0.56);

      ctx.fillStyle = '#b9c7e6';
      ctx.font = `700 ${Math.round(19 * f)}px 'Nunito', 'Arial Rounded MT Bold', Arial, sans-serif`;
      const subtitle = compare
        ? `A · ${vehicle.name}   vs   B · ${compare.name}`
        : `${vehicle.badge} · ${vehicle.name} · ${vehicle.classLabel}`;
      ctx.fillText(subtitle, Math.round(68 * f), outH + Math.round(82 * f), outW * 0.6);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff8e7';
      ctx.font = `900 ${Math.round(21 * f)}px 'Nunito', 'Arial Rounded MT Bold', Arial, sans-serif`;
      ctx.fillText(
        compare ? `${formatCount((this.modelStatsA?.triangles ?? 0) + (this.modelStatsB?.triangles ?? 0))} tris combined` : `${formatCount(this.modelStatsA?.triangles ?? 0)} triangles`,
        outW - Math.round(34 * f),
        outH + Math.round(44 * f),
      );
      ctx.fillStyle = '#8fe3ff';
      ctx.font = `800 ${Math.round(16 * f)}px 'Nunito', 'Arial Rounded MT Bold', Arial, sans-serif`;
      ctx.fillText(
        `PROCEDURAL · MODEL v${vehicle.version} · NO GLB SOURCE · IN-ENGINE CAPTURE`,
        outW - Math.round(34 * f),
        outH + Math.round(78 * f),
      );

      const filename = compare
        ? `load-out-vehicle-${vehicle.id}-vs-${compare.id}.png`
        : `load-out-vehicle-${vehicle.id}.png`;

      let blob: Blob | null = null;
      try {
        blob = await new Promise<Blob | null>((resolve) => out.toBlob((value) => resolve(value), 'image/png'));
      } catch {
        blob = null;
      }
      let downloaded = false;
      let bytes = blob?.size ?? 0;
      let downloadAttempted = false;
      try {
        const href = blob ? URL.createObjectURL(blob) : out.toDataURL('image/png');
        if (!blob) {
          const encoded = href.split(',')[1] ?? '';
          bytes = Math.round((encoded.length * 3) / 4);
        }
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.download = filename;
        anchor.rel = 'noopener';
        anchor.style.position = 'fixed';
        anchor.style.left = '-9999px';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        downloadAttempted = true;
        downloaded = true;
        if (blob) {
          window.setTimeout(() => URL.revokeObjectURL(href), 5000);
        }
      } catch (error) {
        this.noteError(`Screenshot download failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      this.screenshots += 1;
      this.lastScreenshot = {
        filename,
        bytes,
        width: outW,
        height: outH + footer,
        downloadAttempted,
        downloaded,
        at: Date.now(),
      };
      this.sfx('star');
      this.showToast(downloaded ? `PNG saved — ${filename}` : 'PNG composed but the download was blocked.');
      this.announce(downloaded ? `Screenshot saved as ${filename}.` : 'Screenshot could not be downloaded.');
      this.updateLiveReadouts();
      return { ...this.lastScreenshot };
    } catch (error) {
      this.noteError(`Screenshot failed: ${error instanceof Error ? error.message : String(error)}`);
      this.showToast('Screenshot failed — see the console for details.');
      return null;
    } finally {
      this.screenshotBusy = false;
    }
  }

  /* ====================================================================== */
  /* Template                                                                */
  /* ====================================================================== */

  private template(): string {
    return `
      <canvas class="vs-canvas" id="vs-canvas" tabindex="0" role="application"
        aria-label="Interactive 3D vehicle viewer. Drag to orbit. Scroll or pinch to zoom. Hold Shift, right-drag, or use two fingers to pan. Arrow keys orbit, plus and minus zoom, and the number keys pick views."></canvas>

      <header class="vs-topbar">
        <div class="vs-brand">
          <span class="vs-brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
          <div class="vs-brand-copy">
            <p class="vs-kicker">LOAD OUT · v2.1 · IN-ENGINE ASSETS</p>
            <h1>Fleet Showroom</h1>
          </div>
        </div>
        <div class="vs-top-actions" role="toolbar" aria-label="Studio actions">
          <button type="button" class="vs-btn vs-btn-ghost" data-vs-action="compare" aria-pressed="false" aria-label="Compare two vehicles" title="Compare two vehicles">${icon('compare')}<span class="vs-btn-label">Compare</span></button>
          <button type="button" class="vs-btn vs-btn-ghost" data-vs-action="clean" aria-label="Enter clean presentation view" title="Clean presentation view (C)">${icon('eye')}<span class="vs-btn-label">Clean view</span></button>
          <button type="button" class="vs-btn vs-btn-ghost" data-vs-action="screenshot" aria-label="Save a PNG screenshot" title="Save PNG screenshot">${icon('download')}<span class="vs-btn-label">Save PNG</span></button>
          <button type="button" class="vs-btn vs-btn-exit" data-vs-action="exit" aria-label="Exit Fleet Showroom" title="Exit studio (Esc)">${icon('close')}<span class="vs-btn-label">Exit</span></button>
        </div>
      </header>

      <aside class="vs-library" aria-label="Vehicle library">
        <div class="vs-panel-head">
          <div>
            <p class="vs-eyebrow">Library</p>
            <h2>Choose a machine</h2>
          </div>
          <span class="vs-count">${SHOWROOM_VEHICLES.length} vehicles</span>
        </div>
        <div class="vs-library-scroll" data-vs="library-list" role="group" aria-label="Vehicle list"></div>
        <p class="vs-library-note"><span class="vs-note-dot" aria-hidden="true"></span>Supplied DeepSeek Fleet v1.1 GLBs load lazily; the original procedural rigs remain the fallback. No texture atlases.</p>
      </aside>

      <aside class="vs-inspector" aria-label="Vehicle inspector and animation lab">
        <div class="vs-panel-head">
          <div>
            <p class="vs-eyebrow">Inspector</p>
            <h2>Model &amp; animation lab</h2>
          </div>
          <span class="vs-pill vs-pill-procedural" data-vs="inspector-pill">PROCEDURAL</span>
        </div>
        <div class="vs-inspector-scroll">
          <section class="vs-card vs-card-compare" data-vs-card="compare" aria-labelledby="vs-compare-h" hidden>
            <div class="vs-card-head"><h3 id="vs-compare-h">Compare stats</h3><span class="vs-hint">A vs B</span></div>
            <div class="vs-compare-table-wrap" data-vs="compare-table"></div>
          </section>
          <section class="vs-card" data-vs-card="info" aria-labelledby="vs-info-h">
            <div class="vs-card-head"><h3 id="vs-info-h">Model facts</h3><span class="vs-hint">measured + live</span></div>
            <div data-vs="info-body"></div>
          </section>
          <section class="vs-card" data-vs-card="finish" aria-labelledby="vs-finish-h">
            <div class="vs-card-head"><h3 id="vs-finish-h">Finish</h3><span class="vs-hint" data-vs="finish-hint">vehicle A</span></div>
            <div data-vs="finish-body"></div>
          </section>
          <section class="vs-card" data-vs-card="controls" aria-labelledby="vs-controls-h">
            <div class="vs-card-head"><h3 id="vs-controls-h">Animation lab</h3><span class="vs-hint" data-vs="controls-hint">cosmetic motion</span></div>
            <div data-vs="controls-body"></div>
            <div class="vs-overlays" role="group" aria-label="Developer overlays">
              <p class="vs-subhead">Developer overlays <span class="vs-hint">hidden in clean view</span></p>
              <div class="vs-toggle-row">
                <button type="button" class="vs-toggle" data-vs-overlay="wireframe" aria-pressed="false">${icon('grid')}<span>Wireframe</span></button>
                <button type="button" class="vs-toggle" data-vs-overlay="collisionProxy" aria-pressed="false">${icon('info')}<span>Collision proxy</span></button>
                <button type="button" class="vs-toggle" data-vs-overlay="attachmentMarkers" aria-pressed="false">${icon('arrow')}<span>Attachment markers</span></button>
              </div>
            </div>
          </section>
        </div>
      </aside>

      <div class="vs-stage-notice" data-vs="stage-notice" role="status" hidden></div>
      <div class="vs-caption" data-vs="caption">
        <span class="vs-caption-badge" data-vs="caption-badge">F02</span>
        <span class="vs-caption-copy"><strong data-vs="caption-name">Standard Counterbalance</strong><small data-vs="caption-sub">Forklifts · 2.5 t</small></span>
        <span class="vs-chip vs-chip-status" data-vs="caption-status">Gameplay rig</span>
        <span class="vs-chip vs-chip-source" data-vs="caption-source">PROCEDURAL</span>
      </div>

      <div class="vs-compare-banner" data-vs="compare-banner" hidden>
        <div class="vs-cmp-side"><span class="vs-cmp-tag">A</span><strong data-vs="cmp-a-name"></strong></div>
        <span class="vs-cmp-vs" aria-hidden="true">VS</span>
        <div class="vs-cmp-side"><span class="vs-cmp-tag">B</span><strong data-vs="cmp-b-name"></strong></div>
        <div class="vs-cmp-tools">
          <button type="button" class="vs-iconbtn" data-vs-action="swap-compare" aria-label="Swap vehicle A and B" title="Swap A and B">${icon('swap')}</button>
          <label class="vs-cmp-select-label" for="vs-compare-select">
            <span class="vs-sr-only">Vehicle B — compare with</span>
            <select id="vs-compare-select" class="vs-select" data-vs="compare-select" aria-label="Vehicle B — compare with"></select>
          </label>
        </div>
      </div>

      <div class="vs-viewbar" role="toolbar" aria-label="Camera views and zoom">
        <div class="vs-viewbar-group" role="group" aria-label="Camera views">
          <button type="button" class="vs-viewbtn" data-vs-action="view-front" aria-pressed="false" title="Front view (1)">Front</button>
          <button type="button" class="vs-viewbtn" data-vs-action="view-side" aria-pressed="false" title="Side view (2)">Side</button>
          <button type="button" class="vs-viewbtn" data-vs-action="view-rear" aria-pressed="false" title="Rear view (3)">Rear</button>
          <button type="button" class="vs-viewbtn" data-vs-action="view-3q" aria-pressed="false" title="Three-quarter view (4)">3/4</button>
          <button type="button" class="vs-viewbtn" data-vs-action="reset" title="Reset camera (0)">${icon('reset')}<span>Reset</span></button>
        </div>
        <div class="vs-viewbar-group" role="group" aria-label="Zoom and pan">
          <button type="button" class="vs-viewbtn vs-iconbtn" data-vs-action="zoom-out" aria-label="Zoom out" title="Zoom out (−)">${icon('minus')}</button>
          <button type="button" class="vs-viewbtn vs-iconbtn" data-vs-action="zoom-in" aria-label="Zoom in" title="Zoom in (+)">${icon('plus')}</button>
          <button type="button" class="vs-viewbtn vs-iconbtn" data-vs-action="pan-mode" aria-pressed="false" aria-label="Pan mode — drag to pan" title="Pan mode: drag to pan (P)">${icon('pan')}<span class="vs-pan-label">Pan</span></button>
        </div>
      </div>

      <nav class="vs-dock" aria-label="Studio panels">
        <button type="button" class="vs-dock-btn" data-vs-tab="library" aria-pressed="true">${icon('grid')}<span>Library</span></button>
        <button type="button" class="vs-dock-btn" data-vs-tab="controls" aria-pressed="false">${icon('sliders')}<span>Controls</span></button>
        <button type="button" class="vs-dock-btn" data-vs-tab="finish" aria-pressed="false">${icon('palette')}<span>Finish</span></button>
        <button type="button" class="vs-dock-btn" data-vs-tab="info" aria-pressed="false">${icon('info')}<span>Info</span></button>
      </nav>

      <button type="button" class="vs-clean-exit" data-vs-action="close-clean">${icon('close')}<span>Exit clean view</span></button>
      <div class="vs-toast" data-vs="toast" role="status" aria-live="polite" aria-atomic="true"></div>
      <div class="vs-sr-only" aria-live="polite" data-vs="live"></div>
    `;
  }

  private showFallback(): void {
    const message = this.error ?? 'WebGL is not available.';
    this.root.innerHTML = `
      <div class="vs-fallback" role="alert">
        <p class="vs-eyebrow">LOAD OUT · FLEET SHOWROOM</p>
        <h1>The 3D studio could not start</h1>
        <p>This browser or device could not create a WebGL context (${escapeHtml(message)}). The vehicle models need WebGL to draw. Try a current version of Chrome, Safari or Firefox with hardware acceleration enabled.</p>
        <button type="button" class="vs-btn vs-btn-primary" data-vs-action="exit">Back to Home</button>
      </div>`;
    this.root.dataset.ready = 'false';
    this.root.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-vs-action="exit"]')) {
        this.sfx('click');
        this.onExit();
      }
    });
  }

  /* ====================================================================== */
  /* DOM + stage setup                                                       */
  /* ====================================================================== */

  private cacheDom(): void {
    const q = <T extends HTMLElement>(selector: string): T => {
      const found = this.root.querySelector<T>(selector);
      if (!found) throw new Error(`VehicleShowroom: missing element ${selector}`);
      return found;
    };
    this.topbar = q('.vs-topbar');
    this.library = q('.vs-library');
    this.inspector = q('.vs-inspector');
    this.viewbar = q('.vs-viewbar');
    this.dock = q('.vs-dock');
    this.caption = q('.vs-caption');
    this.banner = q('.vs-compare-banner');
    this.cleanExit = q('.vs-clean-exit');
    this.toast = q('.vs-toast');
    this.liveRegion = q('[data-vs="live"]');
    this.compareSelect = q<HTMLSelectElement>('[data-vs="compare-select"]');
    this.libraryList = q('[data-vs="library-list"]');
    this.infoBody = q('[data-vs="info-body"]');
    this.finishBody = q('[data-vs="finish-body"]');
    this.controlsBody = q('[data-vs="controls-body"]');
    this.compareCard = q('[data-vs-card="compare"]');
    this.compareTable = q('[data-vs="compare-table"]');
    this.captionBadge = q('[data-vs="caption-badge"]');
    this.captionName = q('[data-vs="caption-name"]');
    this.captionSub = q('[data-vs="caption-sub"]');
    this.captionStatus = q('[data-vs="caption-status"]');
    this.captionSource = q('[data-vs="caption-source"]');
    this.bannerAName = q('[data-vs="cmp-a-name"]');
    this.bannerBName = q('[data-vs="cmp-b-name"]');
    this.inspectorPill = q('[data-vs="inspector-pill"]');
  }

  private buildStage(): void {
    const renderer = this.renderer!;
    const scene = this.scene;
    scene.background = new THREE.Color('#0a1020');
    scene.fog = new THREE.Fog('#0a1020', 34, 96);

    // Screen-space backdrop gradient (procedural, drawn on a canvas).
    const backdrop = this.makeBackdropTexture();
    if (backdrop) {
      this.backdropTexture = backdrop;
      scene.background = backdrop;
    }

    // Lights: soft hemisphere fill + warm key with shadows + cool fill + amber rim.
    const hemi = new THREE.HemisphereLight('#c3d5ff', '#1a1a2b', 1.25);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff1d8', 2.5);
    key.position.set(6.5, 11.5, 8.5);
    key.castShadow = true;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 46;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    scene.add(key);
    scene.add(key.target);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight('#6fc6ff', 0.75);
    fill.position.set(-8, 5.5, -4.5);
    scene.add(fill);
    const rim = new THREE.DirectionalLight('#ff9d5c', 0.85);
    rim.position.set(-3.5, 4.5, -9.5);
    scene.add(rim);

    // Studio floor disc with procedural radial texture.
    const floorTex = this.makeFloorTexture();
    this.floorTexture = floorTex;
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: floorTex ?? null,
      roughness: 0.6,
      metalness: 0.3,
    });
    floorMaterial.name = 'vs-floor';
    const floor = new THREE.Mesh(new THREE.CircleGeometry(58, 72), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.004;
    floor.receiveShadow = true;
    floor.name = 'vs-floor';
    scene.add(floor);

    // Thin amber stage ellipse under the framed vehicle(s); scaled in updateStageRing().
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    ringMaterial.name = 'vs-stage-ring';
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 128), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    ring.renderOrder = 2;
    ring.name = 'vs-stage-ring';
    scene.add(ring);
    this.stageRing = ring;

    renderer.setClearColor('#0a1020', 1);
  }

  private makeBackdropTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const sky = ctx.createRadialGradient(256, 236, 20, 256, 256, 390);
      sky.addColorStop(0, '#263a63');
      sky.addColorStop(0.42, '#182747');
      sky.addColorStop(0.78, '#0c1428');
      sky.addColorStop(1, '#050911');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 512);
      // Soft amber glow low on the horizon behind the stage.
      const glow = ctx.createRadialGradient(256, 322, 10, 256, 322, 280);
      glow.addColorStop(0, 'rgba(255, 176, 64, 0.12)');
      glow.addColorStop(0.55, 'rgba(255, 150, 60, 0.04)');
      glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 512, 512);
      const texture = new THREE.CanvasTexture(canvas);
      texture.name = 'vs-backdrop';
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      return texture;
    } catch {
      return null;
    }
  }

  private makeFloorTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const cx = 512;
      const cy = 512;
      const base = ctx.createRadialGradient(cx, cy, 24, cx, cy, 512);
      base.addColorStop(0, '#324773');
      base.addColorStop(0.28, '#25375d');
      base.addColorStop(0.6, '#172543');
      base.addColorStop(1, '#0a1122');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 1024, 1024);

      // Concentric calibration rings.
      const rings = [0.16, 0.235, 0.31, 0.4, 0.47, 0.5];
      rings.forEach((radius, index) => {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1024, 0, Math.PI * 2);
        ctx.strokeStyle = index === rings.length - 1 ? 'rgba(255, 212, 59, 0.34)' : 'rgba(160, 190, 255, 0.13)';
        ctx.lineWidth = index === rings.length - 1 ? 2.5 : 1.5;
        ctx.stroke();
      });
      // Tick marks around the outer ring.
      for (let i = 0; i < 72; i += 1) {
        const angle = (i / 72) * Math.PI * 2;
        const long = i % 6 === 0;
        const r0 = 0.5 * 1024;
        const r1 = (long ? 0.522 : 0.512) * 1024;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
        ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.strokeStyle = long ? 'rgba(255, 212, 59, 0.55)' : 'rgba(160, 190, 255, 0.24)';
        ctx.lineWidth = long ? 3 : 1.5;
        ctx.stroke();
      }
      // Faint crosshair + dot grid.
      ctx.strokeStyle = 'rgba(150, 180, 255, 0.07)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, 30);
      ctx.lineTo(cx, 994);
      ctx.moveTo(30, cy);
      ctx.lineTo(994, cy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(160, 190, 255, 0.11)';
      for (let gx = -4; gx <= 4; gx += 1) {
        for (let gy = -4; gy <= 4; gy += 1) {
          if (gx === 0 && gy === 0) continue;
          ctx.beginPath();
          ctx.arc(cx + gx * 104, cy + gy * 104, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.name = 'vs-floor';
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      return texture;
    } catch {
      return null;
    }
  }

  /* ====================================================================== */
  /* Rig lifecycle                                                           */
  /* ====================================================================== */

  private mountPrimary(id: string): void {
    if (this.rigA) {
      this.scene.remove(this.rigA.root);
      this.rigA.dispose();
      this.rigA = null;
    }
    this.vehicleId = id;
    const vehicle = vehicleOrThrow(id);
    if (!vehicle.features.steerModes.includes(this.controls.steerMode)) this.controls.steerMode = 'front';
    clampControlsFor(vehicle, this.controls);
    try {
      const base = buildShowroomRig(vehicle);
      const rig = createFleetRig(vehicle, base, { onChange: (state) => this.handleFleetChange('A', state) });
      this.rigA = rig;
      rig.root.position.set(0, 0, 0);
      this.scene.add(rig.root);
      rig.setColors(resolveColorHex(vehicle, this.colorId), resolveLivery(vehicle, this.liveryId));
      this.modelStatsA = rig.stats;
      rig.update({ controls: this.controls, dt: 0, time: this.time, reducedMotion: this.reducedMotion });
    } catch (error) {
      this.rigA = null;
      this.modelStatsA = null;
      this.noteError(`Failed to build ${vehicle.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
    this.applyOverlays();
    this.root.dataset.fleet = this.rigA?.fleetState.status ?? 'procedural';
    // Wait for the supplied vehicle; only show the alternate rig after a real failure.
    this.rigA?.requestFleet();
  }

  private mountCompareRig(id: string): void {
    const vehicle = vehicleById(id);
    if (!vehicle) return;
    try {
      const base = buildShowroomRig(vehicle);
      const rig = createFleetRig(vehicle, base, { onChange: (state) => this.handleFleetChange('B', state) });
      this.rigB = rig;
      rig.setColors(vehicle.factoryColour, resolveLivery(vehicle, vehicle.defaultLivery));
      this.scene.add(rig.root);
      this.modelStatsB = rig.stats;
      rig.update({ controls: this.controls, dt: 0, time: this.time, reducedMotion: this.reducedMotion });
    } catch (error) {
      this.rigB = null;
      this.modelStatsB = null;
      this.noteError(`Failed to build compare vehicle ${vehicle.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
    this.applyOverlays();
    this.rigB?.requestFleet();
  }

  /** Active-source state for slot A or B (safe default when no rig is mounted). */
  private fleetStateOf(slot: 'A' | 'B'): FleetDebugState {
    const rig = slot === 'A' ? this.rigA : this.rigB;
    return rig ? rig.fleetState : { ...NO_FLEET_STATE };
  }

  /**
   * Called by the fleet wrapper whenever its active source changes (loading → glb,
   * loading → fallback, or procedural-only). Re-measures stats/bounds, re-frames the
   * camera and refreshes the parts of the UI that talk about the active model, without
   * rebuilding the controls DOM (so an in-progress slider drag keeps focus).
   */
  private handleFleetChange(slot: 'A' | 'B', _state: FleetDebugState): void {
    if (this.destroyed) return;
    const rig = slot === 'A' ? this.rigA : this.rigB;
    if (!rig) return;
    if (slot === 'A') this.modelStatsA = rig.stats;
    else this.modelStatsB = rig.stats;
    this.root.dataset.fleet = this.rigA?.fleetState.status ?? 'procedural';
    // During construction the stage rect is still 0×0; the constructor's layout() call
    // immediately follows and does the first framing / UI sync.
    if (this.stageRect.width < 2 || this.stageRect.height < 2) return;
    this.applyFinish();
    this.applyOverlays();
    this.refreshFraming({});
    this.layout();
    this.syncCaption();
    this.renderInfo();
    this.renderFinish();
    this.renderCompareCard();
    this.renderCompareSelect();
    this.syncControlAvailability();
    this.updateLiveReadouts();
  }

  private disposeRigB(): void {
    if (!this.rigB) return;
    this.scene.remove(this.rigB.root);
    this.rigB.dispose();
    this.rigB = null;
    this.modelStatsB = null;
  }

  private disposeRigs(): void {
    if (this.rigA) {
      this.scene.remove(this.rigA.root);
      this.rigA.dispose();
      this.rigA = null;
    }
    this.disposeRigB();
    this.modelStatsA = null;
  }

  private disposeStage(): void {
    // Everything the studio added to the scene is owned by it (the rigs were removed
    // above), so a full traverse is safe. Shared `mat()` originals from forklift-rigs
    // were never attached to showroom meshes — every material was cloned first.
    const materials = new Set<THREE.Material>();
    const geometries = new Set<THREE.BufferGeometry>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) {
        if (mesh.geometry) geometries.add(mesh.geometry);
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of list) {
          if (!material) continue;
          materials.add(material);
          for (const key of Object.keys(material)) {
            const value = (material as unknown as Record<string, unknown>)[key];
            if (value instanceof THREE.Texture) textures.add(value);
          }
        }
      }
    });
    for (const texture of textures) texture.dispose();
    this.backdropTexture?.dispose();
    this.floorTexture?.dispose();
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
    this.scene.clear();
    this.stageRing = null;
    this.keyLight = null;
    this.backdropTexture = null;
    this.floorTexture = null;
  }

  /* ====================================================================== */
  /* Framing + rendering                                                     */
  /* ====================================================================== */

  /** Bounding box of a rig in its own local space (from measured stats, centred). */
  private restBoxFrom(stats: ModelStats | null, fallback: VehicleDimensions): RigBox {
    if (stats && stats.bounds) {
      const { min, max } = stats.bounds;
      return {
        cx: (min[0] + max[0]) / 2,
        cz: (min[2] + max[2]) / 2,
        halfW: (max[0] - min[0]) / 2,
        halfL: (max[2] - min[2]) / 2,
        halfH: (max[1] - min[1]) / 2,
      };
    }
    return { cx: 0, cz: 0, halfW: fallback.widthM / 2, halfL: fallback.lengthM / 2, halfH: fallback.heightM / 2 };
  }

  /** Rest-pose framing boxes (A, and B when comparing). */
  private restFraming(): StageFraming {
    const boxA = this.restBoxFrom(this.modelStatsA, vehicleOrThrow(this.vehicleId).dimensions);
    const boxB = this.rigB && this.modelStatsB
      ? this.restBoxFrom(this.modelStatsB, vehicleOrThrow(this.compareSecondId ?? this.vehicleId).dimensions)
      : null;
    return { boxes: [boxA, boxB] };
  }

  /**
   * Grow a rig's box to include its live fork tip when a boom is raised or extended.
   * The telehandler metrics are local to the rig origin, so the extents stay valid
   * wherever compare mode has placed the root.
   */
  private liveFramingFrom(framing: StageFraming): StageFraming {
    const grow = (box: RigBox, rig: ShowroomRigHandle | null): RigBox => {
      if (!rig) return box;
      const m = rig.getMetrics();
      if (m.tipHeightM === null || m.tipReachM === null) return box;
      const zMin = box.cz - box.halfL;
      const zMaxRest = box.cz + box.halfL;
      const zMax = Math.max(zMaxRest, m.tipReachM + 0.3);
      const top = Math.max(box.halfH * 2, m.tipHeightM + 0.3);
      return {
        cx: box.cx,
        cz: (zMin + zMax) / 2,
        halfW: box.halfW,
        halfL: (zMax - zMin) / 2,
        halfH: top / 2,
      };
    };
    const nextA = grow(framing.boxes[0], this.rigA);
    const nextB = framing.boxes[1] ? grow(framing.boxes[1], this.rigB) : null;
    const next: StageFraming = { boxes: [nextA, nextB] };
    return sameFraming(next, framing) ? framing : next;
  }

  /**
   * Place the rigs in world space for the current framing and azimuth.
   * Single mode normalises the measured bounding-box centre to the world origin.
   * Compare mode puts box A and box B left / right of the screen on the camera's
   * right axis (so they stay side by side even when the view orbits to the side),
   * separated by COMPARE_GAP and never overlapping.
   */
  private placeRigs(azimuth: number): void {
    if (!this.rigA) return;
    const [a, b] = this.framing.boxes;
    if (!this.rigB || !b) {
      this.rigA.root.position.set(-a.cx, 0, -a.cz);
      return;
    }
    const sinA = Math.abs(Math.sin(azimuth));
    const cosA = Math.abs(Math.cos(azimuth));
    const projA = a.halfW * cosA + a.halfL * sinA;
    const projB = b.halfW * cosA + b.halfL * sinA;
    const offset = Math.max(projA, projB) + COMPARE_GAP / 2;
    const rx = Math.cos(azimuth);
    const rz = -Math.sin(azimuth);
    this.rigA.root.position.set(-offset * rx - a.cx, 0, -offset * rz - a.cz);
    this.rigB.root.position.set(offset * rx - b.cx, 0, offset * rz - b.cz);
  }

  /**
   * Camera distance that fits the current framing: projected half-extents, a depth
   * term so near corners are not cropped by perspective, and vertical FOV / aspect.
   */
  private fitDistanceFor(azimuth: number, elevation: number, aspect: number): number {
    const { boxes } = this.framing;
    const sinA = Math.abs(Math.sin(azimuth));
    const cosA = Math.abs(Math.cos(azimuth));
    let projHalf = 0;
    let depth = 0;
    let maxHalfH = 0;
    for (const box of boxes) {
      if (!box) continue;
      projHalf = Math.max(projHalf, box.halfW * cosA + box.halfL * sinA);
      depth = Math.max(depth, box.halfW * sinA + box.halfL * cosA);
      maxHalfH = Math.max(maxHalfH, box.halfH);
    }
    const compare = boxes[1] !== null;
    // Compare: the two boxes straddle the view centre on the camera-right axis, so
    // the combined lateral half-extent is 2 * projectedHalf + gap / 2.
    const horizontal = compare ? 2 * projHalf + COMPARE_GAP / 2 : projHalf;
    const vertical = maxHalfH * Math.cos(elevation) + depth * Math.sin(elevation);
    const tanV = Math.tan((FOV * Math.PI) / 360);
    const tanH = tanV * Math.max(0.25, aspect);
    // Leave visual breathing room inside the model stage, not merely inside the screen.
    const insetX = this.layoutMode === 'mobile' ? 0.82 : 0.90;
    const insetY = this.layoutMode === 'mobile' ? 0.83 : 0.90;
    const dH = horizontal / (tanH * insetX);
    const dV = vertical / (tanV * insetY);
    const distance = Math.max(dH, dV, 2.5) * 1.03 + depth * 0.9;
    return clamp(distance, 3.2, 80);
  }

  /**
   * Recompute framing for the current stage/aspect. Preserves the user's zoom level
   * and pan unless reset. `zoom: true` returns to the fitted distance; `pan: true`
   * recentres on the orbit anchor.
   */
  private refreshFraming(reset: { zoom?: boolean; pan?: boolean } = {}): void {
    if (!this.rigA) return;
    const oldCenter = this.orbitCenter;
    const oldFit = this.fitDistance;
    const oldGoal = this.orbit.goal;
    const panOffset: [number, number, number] = reset.pan
      ? [0, 0, 0]
      : [oldGoal.target[0] - oldCenter[0], oldGoal.target[1] - oldCenter[1], oldGoal.target[2] - oldCenter[2]];
    this.framing = this.liveFramingFrom(this.restFraming());
    const maxHalfH = framingMaxHalfH(this.framing);
    this.orbitCenter = [0, Math.max(0.55, maxHalfH * 0.9), 0];
    this.placeRigs(this.orbit.goal.azimuth);
    const aspect = this.stageRect.width / Math.max(1, this.stageRect.height);
    const fit = this.fitDistanceFor(this.orbit.goal.azimuth, this.orbit.goal.elevation, aspect);
    const zoomFactor = reset.zoom || oldFit <= 0 ? 1 : clamp(this.orbit.goal.distance / oldFit, 0.25, 3);
    this.fitDistance = fit;
    this.orbit.setLimits({
      minDistance: fit * 0.28,
      maxDistance: fit * 2.7,
      panXZ: Math.max(1.2, framingMaxHalfW(this.framing) * 1.5),
      panY: Math.max(0.8, maxHalfH * 1.2),
    });
    const target: [number, number, number] = [
      this.orbitCenter[0] + panOffset[0],
      this.orbitCenter[1] + panOffset[1],
      this.orbitCenter[2] + panOffset[2],
    ];
    this.orbit.setAnchor(this.orbitCenter, target);
    this.orbit.snapTo({ distance: fit * zoomFactor, target });
    this.updateStageRing(this.framing);
    this.updateShadowFraming(this.framing);
    this.lastAspect = aspect;
  }

  /**
   * Keep the camera framing in step with the animated pose (telehandler boom). Scales
   * the current and goal distances together so the user's relative zoom is preserved,
   * and shifts the look-at target up with the boom.
   */
  private applyLiveFraming(): void {
    if (!this.rigA) return;
    const live = this.liveFramingFrom(this.restFraming());
    if (sameFraming(live, this.framing)) return;
    this.framing = live;
    const aspect = this.stageRect.width / Math.max(1, this.stageRect.height);
    const fit = this.fitDistanceFor(this.orbit.goal.azimuth, this.orbit.goal.elevation, aspect);
    const oldFit = this.fitDistance > 0 ? this.fitDistance : fit;
    const ratio = fit / oldFit;
    const maxHalfH = framingMaxHalfH(live);
    const newCenterY = Math.max(0.55, maxHalfH * 0.9);
    const dy = newCenterY - this.orbitCenter[1];
    this.fitDistance = fit;
    this.orbitCenter = [0, newCenterY, 0];
    const goal = this.orbit.goal;
    const current = this.orbit.current;
    goal.distance = clamp(goal.distance * ratio, fit * 0.28, fit * 2.7);
    current.distance = clamp(current.distance * ratio, fit * 0.28, fit * 2.7);
    goal.target[1] += dy;
    current.target[1] += dy;
    this.orbit.setLimits({
      minDistance: fit * 0.28,
      maxDistance: fit * 2.7,
      panXZ: Math.max(1.2, framingMaxHalfW(live) * 1.6),
      panY: Math.max(0.8, maxHalfH * 1.2),
    });
    this.orbit.setAnchor(this.orbitCenter, goal.target);
    // Keep the live target within the new anchor bounds without snapping a running ease.
    for (let i = 0; i < 3; i += 1) {
      const span = i === 1 ? this.orbit.limits.panY : this.orbit.limits.panXZ;
      current.target[i] = clamp(current.target[i], this.orbitCenter[i] - span, this.orbitCenter[i] + span);
    }
    this.updateStageRing(live);
    this.updateShadowFraming(live);
  }

  private updateStageRing(framing: StageFraming): void {
    if (!this.stageRing) return;
    this.stageRing.position.set(0, 0.012, 0);
    const [a, b] = framing.boxes;
    if (b) {
      const az = this.orbit.current.azimuth;
      const doBox = (box: RigBox): number => box.halfW * Math.abs(Math.cos(az)) + box.halfL * Math.abs(Math.sin(az));
      const radius = 2 * Math.max(doBox(a), doBox(b)) + COMPARE_GAP / 2 + 0.95;
      this.stageRing.scale.set(radius, radius, 1);
      return;
    }
    this.stageRing.scale.set(Math.max(1.2, a.halfW + 0.95), Math.max(1.2, a.halfL + 0.95), 1);
  }

  private updateShadowFraming(framing: StageFraming): void {
    if (!this.keyLight) return;
    const [a, b] = framing.boxes;
    let halfW = a.halfW;
    let halfL = a.halfL;
    let halfH = a.halfH;
    if (b) {
      halfW = Math.max(halfW, b.halfW);
      halfL = Math.max(halfL, b.halfL);
      halfH = Math.max(halfH, b.halfH);
    }
    const radius = Math.hypot(halfW, halfL, halfH);
    const span = Math.max(4.5, b ? radius * 2 + 2.2 : radius + 2.4);
    const cam = this.keyLight.shadow.camera;
    cam.left = -span;
    cam.right = span;
    cam.top = span + 2;
    cam.bottom = -span;
    cam.updateProjectionMatrix();
  }

  private cameraPositionFor(state: { azimuth: number; elevation: number; distance: number; target: [number, number, number] }): [number, number, number] {
    const cosEl = Math.cos(state.elevation);
    return [
      state.target[0] + state.distance * Math.sin(state.azimuth) * cosEl,
      state.target[1] + state.distance * Math.sin(state.elevation),
      state.target[2] + state.distance * Math.cos(state.azimuth) * cosEl,
    ];
  }

  private renderNow(): void {
    const renderer = this.renderer;
    if (!renderer || this.destroyed) return;
    const rect = this.stageRect;
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const rootH = this.height || this.root.clientHeight || window.innerHeight;
    const x = Math.round(rect.x);
    const y = Math.round(rect.y);
    const glY = Math.max(0, rootH - (y + h));
    renderer.setScissorTest(true);
    renderer.setViewport(x, glY, w, h);
    renderer.setScissor(x, glY, w, h);
    const aspect = w / h;
    if (Math.abs(this.camera.aspect - aspect) > 1e-4) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    const current = this.orbit.current;
    // Preset transitions pass through wider silhouettes than either endpoint.
    // Keep those intermediate angles fitted; manual inspection can still zoom or pan.
    const fit = this.autoFrame ? this.fitDistanceFor(current.azimuth, current.elevation, aspect) : 0;
    const [cx, cy, cz] = this.cameraPositionFor({ ...current, distance: Math.max(current.distance, fit) });
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(current.target[0], current.target[1], current.target[2]);
    renderer.render(this.scene, this.camera);
    const info = renderer.info;
    this.live = {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      programs: info.programs?.length ?? 0,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    };
  }

  /* ====================================================================== */
  /* Layout                                                                  */
  /* ====================================================================== */

  private onWindowResize = (): void => {
    this.handleResize();
  };

  private handleResize(): void {
    if (this.destroyed || this.error || !this.renderer) return;
    this.layout(true);
  }

  /**
   * Size the renderer to the full root and compute the visible "stage window" from
   * the measured chrome (top bar, side panels or mobile sheet, view bar). The canvas
   * stays full-screen; the renderer's viewport/scissor is aimed at the stage window.
   */
  private layout(force = false): void {
    if (this.destroyed || this.error || !this.renderer) return;
    const rootEl = this.root;
    const W = rootEl.clientWidth || window.innerWidth;
    const H = rootEl.clientHeight || window.innerHeight;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const cap = coarse ? 1.5 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);

    const nextMode: LayoutMode = W >= 1024 || (W > H && H <= 640) ? 'desktop' : 'mobile';
    if (nextMode !== this.layoutMode) {
      this.layoutMode = nextMode;
      rootEl.dataset.layout = nextMode;
    }
    rootEl.dataset.tab = this.mobileTab;
    rootEl.dataset.clean = this.cleanMode ? 'true' : 'false';
    rootEl.dataset.compare = this.compareSecondId ? 'true' : 'false';

    const sizeChanged = W !== this.lastRootW || H !== this.lastRootH || dpr !== this.lastDpr;
    if (sizeChanged) {
      this.width = W;
      this.height = H;
      this.dpr = dpr;
      this.lastRootW = W;
      this.lastRootH = H;
      this.lastDpr = dpr;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(W, H, false);
    }

    const rootBox = rootEl.getBoundingClientRect();
    const measure = (node: HTMLElement | null): { left: number; top: number; right: number; bottom: number; width: number; height: number; shown: boolean } | null => {
      if (!node) return null;
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      const shown = style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
      return {
        left: box.left - rootBox.left,
        top: box.top - rootBox.top,
        right: box.right - rootBox.left,
        bottom: box.bottom - rootBox.top,
        width: box.width,
        height: box.height,
        shown,
      };
    };

    let nextStage: { x: number; y: number; width: number; height: number };
    if (this.cleanMode) {
      // Clean presentation: the 3D stage fills the screen; only the exit pill floats.
      nextStage = { x: 0, y: 0, width: W, height: H };
      this.caption.hidden = true;
      this.banner.hidden = true;
    } else {
      const topbar = measure(this.topbar);
      const lib = measure(this.library);
      const insp = measure(this.inspector);
      const dock = measure(this.dock);
      const areaTop = topbar?.shown ? topbar.bottom : 0;
      let areaLeft = 0;
      let areaRight = W;
      let areaBottom = H;
      if (this.layoutMode === 'desktop') {
        if (lib?.shown) areaLeft = lib.right;
        if (insp?.shown) areaRight = insp.left;
        areaBottom = H;
      } else {
        const sheet = lib?.shown ? lib : insp?.shown ? insp : null;
        if (sheet) areaBottom = sheet.top - 2;
        else if (dock?.shown) areaBottom = dock.top - 2;
      }
      const viewbarH = 54;
      const viewbarTop = Math.round(areaBottom - viewbarH - 6);
      this.viewbar.style.left = `${Math.round(areaLeft + 4)}px`;
      this.viewbar.style.width = `${Math.round(Math.max(120, areaRight - areaLeft - 8))}px`;
      this.viewbar.style.top = `${viewbarTop}px`;

      this.caption.hidden = Boolean(this.compareSecondId);
      this.banner.hidden = !this.compareSecondId;
      this.caption.style.left = `${Math.round(areaLeft + 14)}px`;
      // Never let the caption pill run underneath a side panel on narrow stages.
      this.caption.style.maxWidth = `${Math.max(150, Math.round(areaRight - areaLeft - 28))}px`;
      let topInset = 0;
      if (this.compareSecondId) {
        this.banner.style.left = `${Math.round(areaLeft + 8)}px`;
        this.banner.style.width = `${Math.round(Math.max(120, areaRight - areaLeft - 16))}px`;
        this.banner.style.top = `${Math.round(areaTop + 4)}px`;
        topInset = this.banner.offsetHeight + 12;
      } else {
        // Reserve the caption's strip above the 3D stage so a raised boom never ends up
        // hidden behind the caption pill.
        this.caption.style.top = `${Math.round(areaTop + 6)}px`;
        topInset = this.caption.offsetHeight + 14;
      }
      const stageTop = areaTop + topInset;
      const stageBottom = viewbarTop - 4;
      nextStage = {
        x: areaLeft,
        y: stageTop,
        width: Math.max(160, areaRight - areaLeft),
        height: Math.max(MIN_STAGE_HEIGHT, stageBottom - stageTop),
      };
    }

    const aspect = nextStage.width / Math.max(1, nextStage.height);
    const aspectChanged = Math.abs(aspect - this.lastAspect) > 0.0005;
    this.stageRect = nextStage;
    this.root.style.setProperty('--vs-stage-center-x', `${nextStage.x + nextStage.width / 2}px`);
    this.root.style.setProperty('--vs-stage-center-y', `${nextStage.y + nextStage.height / 2}px`);

    if (force || aspectChanged || !this.rigA) {
      // First framing must not inherit the constructor's default look-at as a pan offset.
      this.refreshFraming(this.framedOnce ? {} : { zoom: true, pan: true });
      this.framedOnce = true;
      this.lastAspect = aspect;
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /* ====================================================================== */
  /* Library / caption / info / finish / controls render                     */
  /* ====================================================================== */

  private renderLibrary(): void {
    const groups = SHOWROOM_GROUPS.map((group) => {
      const vehicles = SHOWROOM_VEHICLES.filter((vehicle) => vehicle.group === group.id);
      const buttons = vehicles
        .map((vehicle) => {
          const isNew = vehicle.status !== 'gameplay';
          return `
            <button type="button" class="vs-vehicle" data-vs-vehicle="${vehicle.id}" aria-pressed="false"
              aria-label="Select ${escapeHtml(vehicle.name)}. ${escapeHtml(vehicle.classLabel)}. ${escapeHtml(statusLabel(vehicle.status))}.${isFleetMapped(vehicle) ? ' Supplied DeepSeek Fleet v1.1 GLB with procedural fallback.' : ' Procedural only.'}">
              <span class="vs-vehicle-badge" style="--badge:${vehicle.factoryColour};--badge-ink:${isLightHex(vehicle.factoryColour) ? '#07101f' : '#ffffff'}">${vehicle.badge}</span>
              <span class="vs-vehicle-copy">
                <span class="vs-vehicle-name">${escapeHtml(vehicle.short)}</span>
                <span class="vs-vehicle-meta">${escapeHtml(cardMeta(vehicle))}</span>
              </span>
              ${isNew || isFleetMapped(vehicle)
                ? `<span class="vs-vehicle-tags">${isFleetMapped(vehicle) ? '<span class="vs-vehicle-tag vs-tag-glb">GLB</span>' : ''}${isNew ? '<span class="vs-vehicle-tag">SHOWROOM</span>' : ''}</span>`
                : ''}
            </button>`;
        })
        .join('');
      return `
        <div class="vs-group" role="group" aria-label="${escapeHtml(group.label)}" data-vs-group="${group.id}">
          <h3 class="vs-group-head"><span>${escapeHtml(group.label)}</span><span class="vs-group-count">${vehicles.length}</span></h3>
          <p class="vs-group-blurb">${escapeHtml(group.blurb)}</p>
          <div class="vs-vehicle-list">${buttons}</div>
        </div>`;
    }).join('');
    this.libraryList.innerHTML = groups;
  }

  private syncLibrarySelection(): void {
    const active = this.root.querySelector<HTMLElement>(`[data-vs-vehicle="${this.vehicleId}"]`);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-vehicle]')) {
      const on = button.dataset.vsVehicle === this.vehicleId;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (active && this.layoutMode === 'mobile') {
      try {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {
        /* older browsers */
      }
    }
  }

  private syncChrome(): void {
    const compareOn = this.compareSecondId !== null;
    this.root.dataset.clean = this.cleanMode ? 'true' : 'false';
    this.root.dataset.compare = compareOn ? 'true' : 'false';
    this.root.dataset.tab = this.mobileTab;
    this.root.dataset.pan = this.panMode ? 'true' : 'false';
    this.caption.hidden = this.cleanMode || compareOn;
    this.banner.hidden = this.cleanMode || !compareOn;
    const compareBtn = this.root.querySelector<HTMLButtonElement>('[data-vs-action="compare"]');
    compareBtn?.setAttribute('aria-pressed', compareOn ? 'true' : 'false');
    const cleanBtn = this.root.querySelector<HTMLButtonElement>('[data-vs-action="clean"]');
    if (cleanBtn) cleanBtn.setAttribute('aria-pressed', this.cleanMode ? 'true' : 'false');
    this.syncTabButtons();
  }

  private syncTabButtons(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-tab]')) {
      const on = this.layoutMode === 'mobile' && this.mobileTab === button.dataset.vsTab;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
  }

  private syncCaption(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const fleet = this.fleetStateOf('A');
    this.captionBadge.textContent = vehicle.badge;
    this.captionBadge.style.setProperty('--badge', vehicle.factoryColour);
    this.captionBadge.style.setProperty('--badge-ink', isLightHex(vehicle.factoryColour) ? '#07101f' : '#ffffff');
    this.captionName.textContent = vehicle.name;
    this.captionSub.textContent = fleet.status === 'fallback'
      ? 'Detailed model unavailable · preview only'
      : `${groupLabel(vehicle.group)} · ${vehicle.classLabel}`;
    const notice = this.root.querySelector<HTMLElement>('[data-vs="stage-notice"]');
    const loading = fleet.status === 'loading' || this.fleetStateOf('B').status === 'loading';
    if (notice) {
      notice.hidden = !loading;
      const copy = this.compareSecondId ? 'Loading comparison…' : 'Loading vehicle…';
      if (notice.textContent !== copy) notice.textContent = copy;
    }
    this.captionStatus.textContent = statusShortLabel(vehicle.status);
    this.captionStatus.dataset.status = vehicle.status;
    this.captionSource.textContent = fleetBadge(fleet);
    this.captionSource.dataset.fleet = fleet.status;
    this.captionSource.title = activeModelText(fleet);
    this.inspectorPill.textContent = fleetBadge(fleet);
    this.inspectorPill.dataset.fleet = fleet.status;
    this.inspectorPill.className = `vs-pill ${fleetBadgeClass(fleet)}`;
    this.inspectorPill.title = `${activeModelText(fleet)} — ${activeProvenanceText(vehicle, fleet)}`;
  }

  private renderInfo(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const stats = this.modelStatsA;
    const fleet = this.fleetStateOf('A');
    const measured = stats?.dimensions ?? vehicle.dimensions;
    const textureSummary = stats ? describeTextures(stats) : '—';
    const detailList = stats && stats.textureDetails.length > 0
      ? `<ul class="vs-texture-list">${stats.textureDetails
          .map((detail) => `<li><span>${escapeHtml(detail.name)}</span><span>${detail.width}×${detail.height} · ${escapeHtml(detail.slot)}</span></li>`)
          .join('')}</ul>`
      : '';
    const fleetLines: string[] = [];
    if (fleet.status === 'glb') {
      fleetLines.push(
        `Active model: supplied DeepSeek Fleet v1.1 GLB ${fleet.model} (${fleet.assetId}). Body colour swatches recolour the paint material only; supplied vertex colours (trim, rubber, glass, lights) are preserved. Livery colour roles apply to the procedural fallback only.`,
      );
      if (vehicle.features.attachments) {
        fleetLines.push('Pallet forks are the supplied GLB forks. The other four attachments are the studio’s original procedural carriage attachments mounted on the supplied fork heel.');
      }
    } else if (fleet.status === 'loading') {
      fleetLines.push(`Loading supplied DeepSeek Fleet v1.1 GLB ${fleet.model} (${fleet.assetId}); the procedural fallback is shown meanwhile.`);
    } else if (fleet.status === 'fallback') {
      fleetLines.push(`Supplied DeepSeek Fleet v1.1 GLB ${fleet.model} could not be loaded — ${fleet.reason ?? 'unavailable'}. Showing the procedural fallback; the studio stays fully usable.`);
    } else {
      fleetLines.push('No supplied DeepSeek Fleet v1.1 GLB is mapped to this slot; original procedural geometry only.');
    }
    const caveats = [...fleetLines, ...vehicle.caveats.filter((line) => !line.startsWith('Supplied model:'))]
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join('');
    const activeModel = activeModelText(fleet);
    this.infoBody.innerHTML = `
      <div class="vs-info-head">
        <span class="vs-info-badge" style="--badge:${vehicle.factoryColour};--badge-ink:${isLightHex(vehicle.factoryColour) ? '#07101f' : '#ffffff'}">${vehicle.badge}</span>
        <div>
          <h3 class="vs-info-name">${escapeHtml(vehicle.name)}</h3>
          <p class="vs-info-class">${escapeHtml(vehicle.classLabel)}</p>
        </div>
      </div>
      <p class="vs-info-tagline">${escapeHtml(vehicle.tagline)}</p>
      <div class="vs-pill-row">
        <span class="vs-pill ${fleetBadgeClass(fleet)}" data-vs="fleet-pill" data-fleet="${fleet.status}">${escapeHtml(fleetBadge(fleet))}</span>
        <span class="vs-pill vs-pill-status" data-status="${vehicle.status}">${escapeHtml(statusLabel(vehicle.status))}</span>
        <span class="vs-pill vs-pill-ghost">Showroom v${escapeHtml(vehicle.version)}</span>
      </div>
      <dl class="vs-stat-grid">
        <div class="vs-stat vs-stat-wide"><dt>Measured envelope · L × W × H</dt><dd>${formatEnvelope(measured)}</dd></div>
        <div class="vs-stat"><dt>Triangles</dt><dd>${stats ? formatCount(stats.triangles) : '—'}</dd></div>
        <div class="vs-stat"><dt>Vertices</dt><dd>${stats ? formatCount(stats.vertices) : '—'}</dd></div>
        <div class="vs-stat"><dt>Meshes</dt><dd>${stats ? formatCount(stats.meshes) : '—'}</dd></div>
        <div class="vs-stat"><dt>Materials</dt><dd>${stats ? formatCount(stats.materials) : '—'}</dd></div>
        <div class="vs-stat"><dt>Draw calls live</dt><dd><span data-vs-live="drawCalls">—</span></dd></div>
        <div class="vs-stat"><dt>Frame triangles</dt><dd><span data-vs-live="trianglesLive">—</span></dd></div>
        <div class="vs-stat"><dt>FPS · mean</dt><dd><span data-vs-live="fps">—</span></dd></div>
        <div class="vs-stat"><dt>Frame time</dt><dd><span data-vs-live="frameMs">—</span></dd></div>
        <div class="vs-stat vs-stat-wide"><dt>Texture info</dt><dd>${escapeHtml(textureSummary)}${detailList}</dd></div>
        <div class="vs-stat"><dt>Payload class</dt><dd>${formatCount(vehicle.payloadKg)} kg</dd></div>
        <div class="vs-stat"><dt>Lift class</dt><dd>${vehicle.liftHeightM === null ? '—' : `${vehicle.liftHeightM.toFixed(1)} m`}</dd></div>
        <div class="vs-stat"><dt>Lights in rig</dt><dd>${stats ? stats.lights : '—'}</dd></div>
        <div class="vs-stat"><dt>Overlay meshes</dt><dd>excluded</dd></div>
      </dl>
      <dl class="vs-meta-list">
        <div><dt>Active model</dt><dd data-vs="active-model" data-fleet="${fleet.status}">${escapeHtml(activeModel)}</dd></div>
        <div><dt>Fleet asset</dt><dd><code data-vs="fleet-asset">${escapeHtml(fleet.assetId ? `${fleet.model} · ${fleet.assetId}` : '—')}</code></dd></div>
        <div><dt>Drive</dt><dd>${escapeHtml(vehicle.drive)}</dd></div>
        <div><dt>Model version</dt><dd>${escapeHtml(activeVersionText(vehicle, fleet))}</dd></div>
        <div><dt>Source</dt><dd><code>${escapeHtml(activeSourceText(vehicle, fleet))}</code></dd></div>
        <div><dt>Status</dt><dd>${escapeHtml(statusLabel(vehicle.status))} (${escapeHtml(vehicle.status)}) · ${escapeHtml(fleet.status)}</dd></div>
        <div><dt>Provenance</dt><dd>${escapeHtml(activeProvenanceText(vehicle, fleet))}</dd></div>
        <div><dt>Live sample</dt><dd><span data-vs-live="sample">—</span></dd></div>
      </dl>
      <div class="vs-caveats">
        <p class="vs-subhead">Honest notes</p>
        <ul>${caveats}</ul>
      </div>
      <p class="vs-disclaimer">Measurements are taken from the active in-engine model (the supplied GLB once loaded, otherwise the procedural fallback) with its default attachment; hidden overlays are excluded. Payload and lift figures are showroom class envelopes, not engineering data.</p>
    `;
  }

  private renderFinish(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const activeColor = this.colorId;
    const options = colorOptionsFor(vehicle);
    const swatches = options
      .map((option: ColorOption) => {
        const active = option.id === activeColor;
        const tickColor = isLightHex(option.hex) ? '#0b1220' : '#ffffff';
        return `<button type="button" class="vs-swatch${active ? ' is-active' : ''}" data-vs-color="${option.id}" aria-pressed="${active}" aria-label="Body colour: ${escapeHtml(option.name)} (${option.hex})" title="${escapeHtml(option.name)} · ${option.hex}">
          <span class="vs-swatch-dot" style="background:${option.hex};--tick:${tickColor}">${active ? '<span class="vs-swatch-tick" aria-hidden="true">✓</span>' : ''}</span>
          <span class="vs-swatch-label">${option.id === 'factory' ? 'Factory' : escapeHtml(option.name.split(' ')[0])}</span>
        </button>`;
      })
      .join('');
    const activeLivery = liveryById(this.liveryId);
    const liveryButtons = LIVERIES.map((livery) => {
      const active = livery.id === this.liveryId;
      const preview = vehicle.group === 'commercial'
        ? [livery.cab ?? vehicle.factoryCab, livery.stripe ?? vehicle.factoryStripe]
        : [livery.accent ?? vehicle.factoryAccent, vehicle.factoryColour];
      return `<button type="button" class="vs-livery${active ? ' is-active' : ''}" data-vs-livery="${livery.id}" aria-pressed="${active}" aria-label="Livery: ${escapeHtml(livery.name)}. ${escapeHtml(livery.description)}">
        <span class="vs-livery-dots" aria-hidden="true"><i style="background:${preview[0]}"></i><i style="background:${preview[1]}"></i></span>
        <span class="vs-livery-name">${escapeHtml(livery.name)}</span>
        ${active ? '<span class="vs-livery-check" aria-hidden="true">✓</span>' : ''}
      </button>`;
    }).join('');
    const activeQuick = activeColor === 'factory'
      ? 'Factory finish'
      : options.find((option) => option.id === activeColor)?.name ?? 'Factory finish';
    this.finishBody.innerHTML = `
      <p class="vs-subhead">Body colour <output class="vs-inline-out" data-vs-out="color">${escapeHtml(activeQuick)}</output></p>
      <div class="vs-swatches" role="group" aria-label="Body colour">${swatches}</div>
      <p class="vs-subhead">Livery <span class="vs-hint">${vehicle.group === 'commercial' ? 'cab + stripe' : 'accent + trim'}</span></p>
      <div class="vs-livery-list" role="group" aria-label="Livery">${liveryButtons}</div>
      <p class="vs-livery-desc">${escapeHtml(activeLivery.description)}</p>
      ${this.fleetStateOf('A').status === 'glb'
        ? '<p class="vs-fleet-note" data-vs="livery-glb-note">The supplied GLB has no livery material: livery colour roles apply to the procedural fallback only. Body colour swatches recolour the supplied paint material; vertex colours are kept.</p>'
        : ''}
    `;
  }

  private renderControls(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const c = this.controls;
    const sections: string[] = [];

    if (vehicle.features.attachments) {
      const chosen = effectiveAttachment(vehicle, c.attachmentId);
      const chips = attachmentsFor(vehicle)
        .map((attachment) => `<button type="button" class="vs-chipbtn${chosen === attachment.id ? ' is-active' : ''}" data-vs-attachment="${attachment.id}" aria-pressed="${chosen === attachment.id}" aria-label="Mount ${escapeHtml(attachment.name)}">${escapeHtml(attachment.short)}</button>`)
        .join('');
      sections.push(`
        <div class="vs-control-section">
          <p class="vs-subhead">Attachment <span class="vs-hint">interchangeable</span></p>
          <div class="vs-chips" role="group" aria-label="Attachment">${chips}</div>
          <p class="vs-att-note" data-vs="att-note">${escapeHtml(attachmentById(chosen).description)}</p>
        </div>`);
    }

    const toggles: string[] = [];
    toggles.push(this.toggleButton('spin', 'Wheel spin + steer', c.spinTest, 'Wheels spin and the steering sweeps through its range — the steering / spin test.'));
    toggles.push(this.toggleButton('beacon', 'Beacon', c.beacon, 'Toggle the amber beacon and its glow.'));
    toggles.push(this.toggleButton('lights', 'Work lights', c.lights, 'Toggle the headlights and roof work lights.'));
    let stabiliserDisabled = false;
    if (vehicle.features.stabilisers) {
      const canStabilise = this.rigA ? this.rigA.stabilisersAvailable() : true;
      stabiliserDisabled = !canStabilise;
      const description = canStabilise
        ? 'Deploy or raise the stabiliser outriggers.'
        : 'The active supplied GLB has no outrigger nodes; stabilisers work on the T14 GLB and on the procedural fallback.';
      toggles.push(this.toggleButton('stabiliser', 'Stabilisers', c.stabiliser, description, !canStabilise));
    }
    void stabiliserDisabled;
    toggles.push(this.toggleButton('demo', 'Auto demo', c.demo, 'Run an automatic showcase pose loop. Any manual control stops the demo.'));

    const sliders: string[] = [];
    sliders.push(this.sliderRow('steer', 'Steer', -1, 1, 0.01, c.steer, 'Steer input'));
    if (vehicle.features.mast) {
      sliders.push(this.sliderRow('lift', 'Mast lift', 0, 1, 0.01, c.lift, 'Mast lift'));
      sliders.push(this.sliderRow('tilt', 'Mast tilt', -6, 12, 1, c.mastTiltDeg, 'Mast tilt in degrees'));
      sliders.push(this.sliderRow('sideShift', 'Side shift', -1, 1, 0.01, c.sideShift, 'Side shift'));
    }
    if (vehicle.features.boom) {
      const maxElevation = vehicle.build.family === 'telehandler' ? telehandlerSpec(vehicle.build.teleId).maxElevationDeg : 70;
      sliders.push(this.sliderRow('boomElevation', 'Boom elevation', 0, maxElevation, 1, c.boomElevationDeg, 'Boom elevation in degrees'));
      sliders.push(this.sliderRow('boomExtend', 'Boom extension', 0, 1, 0.01, c.boomExtend, 'Boom extension'));
    }
    if (vehicle.features.attachmentTilt) {
      sliders.push(this.sliderRow('attachmentTilt', 'Attachment tilt', -22, 26, 1, c.attachmentTiltDeg, 'Attachment tilt in degrees'));
    }
    if (vehicle.features.crane) {
      sliders.push(this.sliderRow('crane', 'Loader crane', 0, 1, 0.01, c.crane, 'Loader crane fold and deploy'));
    }

    let steerModes = '';
    if (vehicle.features.steerModes.length > 0) {
      const labels: Record<SteerMode, string> = { front: 'Front', four: 'Four-wheel', crab: 'Crab' };
      const buttons = vehicle.features.steerModes
        .map((mode) => `<button type="button" class="vs-chipbtn${c.steerMode === mode ? ' is-active' : ''}" data-vs-control="steerMode-${mode}" aria-pressed="${c.steerMode === mode}" aria-label="${labels[mode]} steering">${labels[mode]}</button>`)
        .join('');
      steerModes = `<div class="vs-control-section"><p class="vs-subhead">Steering program <span class="vs-hint">telehandler</span></p><div class="vs-chips" role="group" aria-label="Steering program">${buttons}</div></div>`;
    }

    sections.push(`<div class="vs-control-section"><p class="vs-subhead">Showcase motion</p><div class="vs-toggle-row">${toggles.join('')}</div></div>`);
    sections.push(`<div class="vs-control-section"><p class="vs-subhead">Motion controls</p><div class="vs-sliders">${sliders.join('')}</div></div>`);
    if (steerModes) sections.push(steerModes);
    this.controlsBody.innerHTML = sections.join('');
    this.controlsBody.dataset.vehicle = vehicle.id;
  }

  private toggleButton(key: string, label: string, pressed: boolean, description: string, disabled = false): string {
    return `<button type="button" class="vs-toggle${pressed ? ' is-active' : ''}${disabled ? ' is-disabled' : ''}" data-vs-control="${key}" aria-pressed="${disabled ? 'false' : pressed}" aria-disabled="${disabled ? 'true' : 'false'}"${disabled ? ' disabled' : ''} aria-label="${escapeHtml(label)}. ${escapeHtml(description)}" title="${escapeHtml(description)}"><span class="vs-toggle-dot" aria-hidden="true"></span><span>${escapeHtml(label)}</span></button>`;
  }

  /**
   * Enable/disable the stabiliser toggle to match the active layer: the supplied TC
   * and T9 GLBs have no Leg/Pad nodes (only T14 does); the procedural fallback does.
   */
  private syncControlAvailability(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    if (!vehicle.features.stabilisers) return;
    const canStabilise = this.rigA ? this.rigA.stabilisersAvailable() : true;
    const button = this.root.querySelector<HTMLButtonElement>('[data-vs-control="stabiliser"]');
    if (!button) return;
    button.disabled = !canStabilise;
    button.classList.toggle('is-disabled', !canStabilise);
    button.setAttribute('aria-disabled', canStabilise ? 'false' : 'true');
    if (!canStabilise) {
      button.setAttribute('aria-pressed', 'false');
      button.classList.remove('is-active');
    }
    const description = canStabilise
      ? 'Deploy or raise the stabiliser outriggers.'
      : 'The active supplied GLB has no outrigger nodes; stabilisers work on the T14 GLB and on the procedural fallback.';
    button.title = description;
    button.setAttribute('aria-label', `Stabilisers. ${description}`);
  }

  private sliderRow(key: string, label: string, min: number, max: number, step: number, value: number, ariaLabel: string): string {
    const id = `vs-ctl-${key}`;
    return `<div class="vs-field">
      <div class="vs-field-head"><label for="${id}">${escapeHtml(label)}</label><output for="${id}" data-vs-out="${key}">—</output></div>
      <input id="${id}" class="vs-range" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-vs-control="${key}" data-min="${min}" data-max="${max}" aria-label="${escapeHtml(ariaLabel)}">
    </div>`;
  }

  private renderCompareSelect(): void {
    const groups = SHOWROOM_GROUPS.map((group) => {
      const options = SHOWROOM_VEHICLES.filter((vehicle) => vehicle.group === group.id && vehicle.id !== this.vehicleId)
        .map((vehicle) => `<option value="${vehicle.id}">${escapeHtml(vehicle.name)}</option>`)
        .join('');
      return `<optgroup label="${escapeHtml(group.label)}">${options}</optgroup>`;
    }).join('');
    this.compareSelect.innerHTML = groups;
    if (this.compareSecondId) this.compareSelect.value = this.compareSecondId;
  }

  private renderCompareCard(): void {
    const second = this.compareSecondId ? vehicleById(this.compareSecondId) : null;
    const a = vehicleOrThrow(this.vehicleId);
    this.bannerAName.textContent = a.name;
    this.bannerBName.textContent = second ? second.name : 'Choose a vehicle';
    if (!second) {
      this.compareCard.hidden = true;
      this.compareTable.innerHTML = '';
      return;
    }
    this.compareCard.hidden = false;
    const rows = compareRows(
      { vehicle: a, stats: this.modelStatsA, fleet: this.fleetStateOf('A') },
      { vehicle: second, stats: this.modelStatsB, fleet: this.fleetStateOf('B') },
    );
    this.compareTable.innerHTML = `
      <table class="vs-cmp-table">
        <caption class="vs-sr-only">Comparison of vehicle A, ${escapeHtml(a.name)}, and vehicle B, ${escapeHtml(second.name)}</caption>
        <thead><tr><th scope="col">Spec</th><th scope="col"><span class="vs-cmp-col">A</span><span class="vs-cmp-headname">${escapeHtml(a.short)}</span></th><th scope="col"><span class="vs-cmp-col">B</span><span class="vs-cmp-headname">${escapeHtml(second.short)}</span></th></tr></thead>
        <tbody>${rows.map((row) => `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(row.a)}</td><td>${escapeHtml(row.b)}</td></tr>`).join('')}</tbody>
      </table>`;
  }

  private syncAllUi(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    this.root.dataset.vehicle = vehicle.id;
    this.syncChrome();
    this.syncLibrarySelection();
    this.syncCaption();
    this.renderInfo();
    this.renderFinish();
    this.renderControls();
    this.renderCompareSelect();
    this.renderCompareCard();
    this.applyFinish();
    this.syncViewButtons();
    this.syncControlButtons();
    this.syncControlAvailability();
    this.root.dataset.fleet = this.rigA?.fleetState.status ?? 'procedural';
  }

  /** Update swatch / livery pressed states and ticks in place (keeps keyboard focus). */
  private syncFinishButtons(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const options = colorOptionsFor(vehicle);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-color]')) {
      const id = button.dataset.vsColor ?? 'factory';
      const on = id === this.colorId;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      const dot = button.querySelector<HTMLElement>('.vs-swatch-dot');
      const option = options.find((item) => item.id === id);
      if (dot && option) {
        dot.style.setProperty('--tick', isLightHex(option.hex) ? '#0b1220' : '#ffffff');
        dot.textContent = on ? '✓' : '';
      }
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-livery]')) {
      const id = button.dataset.vsLivery ?? 'factory';
      const on = id === this.liveryId;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      let check = button.querySelector<HTMLElement>('.vs-livery-check');
      if (on && !check) {
        check = document.createElement('span');
        check.className = 'vs-livery-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        button.appendChild(check);
      } else if (!on && check) {
        check.remove();
      }
    }
    const activeLivery = liveryById(this.liveryId);
    const colorOut = this.root.querySelector<HTMLElement>('[data-vs-out="color"]');
    if (colorOut) {
      colorOut.textContent = this.colorId === 'factory'
        ? 'Factory finish'
        : options.find((option) => option.id === this.colorId)?.name ?? 'Factory finish';
    }
    const desc = this.root.querySelector<HTMLElement>('.vs-livery-desc');
    if (desc) desc.textContent = activeLivery.description;
  }

  private applyFinish(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    if (this.rigA) {
      this.rigA.setColors(resolveColorHex(vehicle, this.colorId), resolveLivery(vehicle, this.liveryId));
    }
  }

  private applyOverlays(): void {
    const effective: OverlayState = this.cleanMode
      ? { wireframe: false, collisionProxy: false, attachmentMarkers: false }
      : this.requestedOverlays;
    for (const rig of [this.rigA, this.rigB]) {
      if (!rig) continue;
      rig.setWireframe(effective.wireframe);
      rig.setCollisionProxy(effective.collisionProxy);
      rig.setMarkers(effective.attachmentMarkers);
    }
  }

  /* ====================================================================== */
  /* Sync small UI states + readouts                                         */
  /* ====================================================================== */

  private syncViewButtons(): void {
    const map: Record<string, ShowroomView> = {
      'view-front': 'front',
      'view-side': 'side',
      'view-rear': 'rear',
      'view-3q': '3q',
    };
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-action]')) {
      const action = button.dataset.vsAction ?? '';
      if (action in map) {
        const on = this.view === map[action];
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        button.classList.toggle('is-active', on);
      }
    }
    const panBtn = this.root.querySelector<HTMLButtonElement>('[data-vs-action="pan-mode"]');
    panBtn?.setAttribute('aria-pressed', this.panMode ? 'true' : 'false');
    panBtn?.classList.toggle('is-active', this.panMode);
  }

  private syncControlButtons(): void {
    const c = this.controls;
    const vehicle = vehicleOrThrow(this.vehicleId);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-overlay]')) {
      const key = button.dataset.vsOverlay as keyof OverlayState;
      const on = Boolean(this.requestedOverlays[key]);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-tab]')) {
      const on = this.layoutMode === 'mobile' && this.mobileTab === button.dataset.vsTab;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-attachment]')) {
      const on = button.dataset.vsAttachment === effectiveAttachment(vehicle, c.attachmentId);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-control]')) {
      const key = button.dataset.vsControl ?? '';
      if (key.startsWith('steerMode-')) {
        const mode = key.slice('steerMode-'.length);
        const on = c.steerMode === mode;
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        button.classList.toggle('is-active', on);
        continue;
      }
      const toggleKey = TOGGLE_CONTROL_MAP[key];
      if (!toggleKey) continue;
      const on = Boolean(c[toggleKey]);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
    const demoHint = document.querySelector<HTMLElement>('[data-vs="controls-hint"]');
    if (demoHint) demoHint.textContent = this.compareSecondId ? 'controls apply to A' : 'cosmetic motion';
  }

  private syncControls(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    clampControlsFor(vehicle, this.controls);
    // If the control DOM was built for another vehicle, rebuild it.
    if (this.controlsBody.dataset.vehicle !== vehicle.id) this.renderControls();
    this.syncControlButtons();
    const attachNote = this.root.querySelector<HTMLElement>('[data-vs="att-note"]');
    if (attachNote) attachNote.textContent = attachmentById(effectiveAttachment(vehicle, this.controls.attachmentId)).description;
    this.updateControlOutputs();
  }

  private updateControlOutputs(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const c = this.controls;
    const metrics = this.rigA ? this.rigA.getMetrics() : null;
    const setOut = (key: string, text: string): void => {
      const out = this.root.querySelector<HTMLElement>(`[data-vs-out="${key}"]`);
      if (out) out.textContent = text;
    };
    // Keep range inputs and toggle buttons in sync (demo animates the controls).
    for (const input of this.root.querySelectorAll<HTMLInputElement>('input[data-vs-control]')) {
      const key = input.dataset.vsControl ?? '';
      const stateKey = NUMERIC_CONTROL_MAP[key];
      if (!stateKey) continue;
      const value = Number(c[stateKey]);
      if (document.activeElement !== input && Number.isFinite(value) && Number(input.value) !== value) {
        input.value = String(value);
      }
      input.setAttribute('aria-valuetext', this.outputTextFor(key));
      input.disabled = c.demo && key !== 'steer' ? false : false;
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-control]')) {
      const key = button.dataset.vsControl ?? '';
      if (key.startsWith('steerMode-')) continue;
      const toggleKey = TOGGLE_CONTROL_MAP[key];
      if (!toggleKey) continue;
      const on = Boolean(c[toggleKey]);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
    setOut('steer', c.spinTest ? 'Steer sweep active' : steerLabel(vehicle, c.steer));
    setOut('lift', metrics?.carriageHeightM != null ? `${metrics.carriageHeightM.toFixed(2)} m` : `${Math.round(c.lift * 100)}%`);
    setOut('tilt', `${Math.round(c.mastTiltDeg)}°`);
    setOut('sideShift', `${(c.sideShift * 0.3).toFixed(2)} m`);
    setOut('boomElevation', `${Math.round(c.boomElevationDeg)}°`);
    setOut(
      'boomExtend',
      metrics?.tipHeightM != null
        ? `${Math.round(c.boomExtend * 100)}% · ${metrics.tipHeightM.toFixed(2)} m tip`
        : `${Math.round(c.boomExtend * 100)}%`,
    );
    setOut('attachmentTilt', `${Math.round(c.attachmentTiltDeg)}°`);
    setOut('crane', `${Math.round(c.crane * 100)}% open`);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-control]')) {
      const key = button.dataset.vsControl ?? '';
      if (key.startsWith('steerMode-')) {
        const mode = key.slice('steerMode-'.length);
        const on = c.steerMode === mode;
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        button.classList.toggle('is-active', on);
      }
    }
  }

  private outputTextFor(key: string): string {
    const out = this.root.querySelector<HTMLElement>(`[data-vs-out="${key}"]`);
    return out?.textContent ?? '';
  }

  private updateLiveReadouts(): void {
    if (this.destroyed) return;
    const statsA = this.rigA && this.modelStatsA ? this.toDebugStats(this.rigA, this.modelStatsA, vehicleOrThrow(this.vehicleId)) : null;
    const set = (name: string, text: string): void => {
      for (const node of this.root.querySelectorAll<HTMLElement>(`[data-vs-live="${name}"]`)) node.textContent = text;
    };
    if (statsA) {
      set('drawCalls', String(statsA.drawCallsLive));
      set('trianglesLive', formatCount(statsA.trianglesLive));
      set('fps', statsA.frames > 0 ? `${statsA.fps} fps` : 'warming up');
      set('frameMs', statsA.frames > 0 ? `${statsA.frameMs.toFixed(1)} ms` : '—');
      set('sample', statsA.frames > 0 ? `${statsA.frames}-frame rolling mean · DPR ${this.dpr.toFixed(2)}` : 'waiting for frames');
    }
    this.updateControlOutputs();
    // While the demo runs, buttons toggle themselves; keep pressed states honest.
    const c = this.controls;
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-vs-control]')) {
      const key = button.dataset.vsControl ?? '';
      if (key.startsWith('steerMode-')) continue;
      const toggleKey = TOGGLE_CONTROL_MAP[key];
      if (!toggleKey) continue;
      const on = Boolean(c[toggleKey]);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.classList.toggle('is-active', on);
    }
  }

  /* ====================================================================== */
  /* Demo + control changes                                                  */
  /* ====================================================================== */

  private startDemo(): void {
    if (this.controls.demo) return;
    const vehicle = vehicleOrThrow(this.vehicleId);
    this.demoSnapshot = { ...this.controls, demo: false };
    this.controls.demo = true;
    this.controls.spinTest = true;
    this.controls.beacon = true;
    this.controls.lights = true;
    if (vehicle.features.stabilisers) this.controls.stabiliser = true;
    this.syncControls();
    this.sfx('select');
    this.announce('Auto demo running. Change any control to stop.');
  }

  private stopDemo(restore: boolean): void {
    if (!this.controls.demo && !this.demoSnapshot) return;
    if (restore && this.demoSnapshot) {
      const restored = this.demoSnapshot;
      this.controls = { ...restored, demo: false };
      clampControlsFor(vehicleOrThrow(this.vehicleId), this.controls);
    } else {
      this.controls.demo = false;
    }
    this.demoSnapshot = null;
    this.syncControls();
  }

  private stepDemo(): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    const t = this.time;
    this.controls.spinTest = true;
    this.controls.beacon = true;
    this.controls.lights = true;
    if (vehicle.features.boom) {
      const maxElevation = vehicle.build.family === 'telehandler' ? telehandlerSpec(vehicle.build.teleId).maxElevationDeg : 65;
      this.controls.boomExtend = 0.5 - 0.5 * Math.cos(t * 0.72);
      this.controls.boomElevationDeg = maxElevation * (0.3 + 0.34 * (0.5 - 0.5 * Math.cos(t * 0.52)));
      this.controls.attachmentTiltDeg = Math.sin(t * 0.8) * 11;
      if (vehicle.features.stabilisers) this.controls.stabiliser = true;
    } else if (vehicle.features.mast) {
      this.controls.lift = 0.5 - 0.5 * Math.cos(t * 0.9);
      this.controls.mastTiltDeg = 2 + Math.sin(t * 0.7) * 6;
      this.controls.sideShift = Math.sin(t * 0.62) * 0.65;
    }
    if (vehicle.features.crane) {
      this.controls.crane = 0.5 - 0.5 * Math.cos(t * 0.58);
    }
  }

  /** Apply one control change coming from the UI or `setControls`. */
  private applyControlInput(key: string, value: number | boolean | string): void {
    const vehicle = vehicleOrThrow(this.vehicleId);
    if (key === 'demo') {
      if (value === true || value === 'true') this.startDemo();
      else this.stopDemo(true);
      return;
    }
    if (this.controls.demo) this.stopDemo(true);
    if (key.startsWith('steerMode-')) {
      const mode = key.slice('steerMode-'.length);
      if ((vehicle.features.steerModes as string[]).includes(mode)) {
        this.controls.steerMode = mode as SteerMode;
        this.sfx('tick');
        this.announce(`${mode === 'four' ? 'Four-wheel' : mode === 'crab' ? 'Crab' : 'Front'} steering selected.`);
      }
      this.syncControls();
      return;
    }
    const toggleKey = TOGGLE_CONTROL_MAP[key];
    if (toggleKey) {
      (this.controls as unknown as Record<string, boolean>)[toggleKey] = Boolean(value);
      if (key === 'spin' && value) this.sfx('wheels');
      else this.sfx('tick');
      this.syncControls();
      return;
    }
    const stateKey = NUMERIC_CONTROL_MAP[key];
    if (stateKey) {
      if (key === 'steer' && this.controls.spinTest) this.controls.spinTest = false;
      (this.controls as unknown as Record<string, number>)[stateKey] = Number(value);
      clampControlsFor(vehicle, this.controls);
      this.syncControls();
    }
  }

  /* ====================================================================== */
  /* Events                                                                  */
  /* ====================================================================== */

  private bindEvents(): void {
    this.root.addEventListener('click', this.onRootClick);
    this.root.addEventListener('input', this.onRootInput);
    this.root.addEventListener('change', this.onRootChange);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    this.attachCanvasInput();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.destroyed) return;
        this.layout(true);
      });
      this.resizeObserver.observe(this.root);
    }
  }

  private attachCanvasInput(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('dblclick', this.onDoubleClick);
  }

  private detachCanvasInput(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('dblclick', this.onDoubleClick);
  }

  private onRootClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const actionEl = target.closest<HTMLElement>('[data-vs-action]');
    if (actionEl) {
      const action = actionEl.dataset.vsAction as ActionName;
      this.handleAction(action);
      return;
    }
    const tabEl = target.closest<HTMLElement>('[data-vs-tab]');
    if (tabEl) {
      this.handleTab(tabEl.dataset.vsTab as MobileTab);
      return;
    }
    const vehicleEl = target.closest<HTMLElement>('[data-vs-vehicle]');
    if (vehicleEl) {
      const id = vehicleEl.dataset.vsVehicle ?? '';
      this.selectVehicle(id);
      return;
    }
    const colorEl = target.closest<HTMLElement>('[data-vs-color]');
    if (colorEl) {
      this.setColor(colorEl.dataset.vsColor ?? 'factory');
      return;
    }
    const liveryEl = target.closest<HTMLElement>('[data-vs-livery]');
    if (liveryEl) {
      this.setLivery(liveryEl.dataset.vsLivery ?? 'factory');
      return;
    }
    const attachmentEl = target.closest<HTMLElement>('[data-vs-attachment]');
    if (attachmentEl) {
      this.setAttachment(attachmentEl.dataset.vsAttachment as AttachmentId);
      return;
    }
    const overlayEl = target.closest<HTMLElement>('[data-vs-overlay]');
    if (overlayEl) {
      const key = overlayEl.dataset.vsOverlay as keyof OverlayState;
      this.setOverlay(key, !this.requestedOverlays[key]);
      return;
    }
    const controlEl = target.closest<HTMLElement>('[data-vs-control]');
    if (controlEl && controlEl.tagName === 'BUTTON') {
      const key = controlEl.dataset.vsControl ?? '';
      if (key.startsWith('steerMode-')) {
        this.applyControlInput(key, '');
      } else {
        const toggleKey = TOGGLE_CONTROL_MAP[key];
        if (toggleKey) this.applyControlInput(key, !this.controls[toggleKey]);
        else if (key === 'demo') this.applyControlInput('demo', !this.controls.demo);
      }
    }
  };

  private onRootInput = (event: Event): void => {
    const target = event.target as HTMLInputElement | null;
    if (!target || target.tagName !== 'INPUT' || target.type !== 'range') return;
    const key = target.dataset.vsControl;
    if (key) this.applyControlInput(key, Number(target.value));
  };

  private onRootChange = (event: Event): void => {
    const target = event.target as HTMLElement | null;
    if (target && target.matches('select[data-vs="compare-select"]')) {
      const value = (target as HTMLSelectElement).value;
      this.setCompare(value || null);
    }
  };

  private handleTab(tab: MobileTab): void {
    if (this.layoutMode !== 'mobile') return;
    this.mobileTab = this.mobileTab === tab ? 'none' : tab;
    this.root.dataset.tab = this.mobileTab;
    this.syncTabButtons();
    this.syncChrome();
    this.layout(true);
    this.sfx('click');
  }

  private handleAction(action: ActionName): void {
    switch (action) {
      case 'compare':
        this.setCompare(this.compareSecondId ? null : pickCompareCandidate(this.vehicleId));
        break;
      case 'clean':
        this.setCleanMode(true);
        this.sfx('click');
        break;
      case 'close-clean':
        this.setCleanMode(false);
        this.sfx('click');
        break;
      case 'screenshot':
        this.sfx('click');
        void this.takeScreenshot();
        break;
      case 'exit':
        this.sfx('click');
        this.onExit();
        break;
      case 'swap-compare':
        this.swapCompare();
        break;
      case 'reset':
        this.resetView();
        break;
      case 'zoom-in':
        this.manualOrbit().zoomBy(0.86);
        this.sfx('tick');
        break;
      case 'zoom-out':
        this.manualOrbit().zoomBy(1.16);
        this.sfx('tick');
        break;
      case 'pan-mode':
        this.panMode = !this.panMode;
        this.root.dataset.pan = this.panMode ? 'true' : 'false';
        this.syncViewButtons();
        this.sfx('tick');
        this.announce(this.panMode ? 'Pan mode on. Drag to pan the view.' : 'Pan mode off. Drag to orbit.');
        break;
      case 'view-front':
        this.setView('front');
        break;
      case 'view-side':
        this.setView('side');
        break;
      case 'view-rear':
        this.setView('rear');
        break;
      case 'view-3q':
        this.setView('3q');
        break;
      default:
        break;
    }
  }

  private swapCompare(): void {
    if (!this.compareSecondId) return;
    const oldA = this.vehicleId;
    const oldB = this.compareSecondId;
    if (this.controls.demo) this.stopDemo(true);
    this.compareSecondId = null;
    this.disposeRigB();
    this.colorId = 'factory';
    this.liveryId = vehicleOrThrow(oldB).defaultLivery;
    this.controls.attachmentId = vehicleOrThrow(oldB).defaultAttachment;
    this.mountPrimary(oldB);
    clampControlsFor(vehicleOrThrow(oldB), this.controls);
    this.compareSecondId = oldA;
    this.mountCompareRig(oldA);
    this.applyFinish();
    this.syncAllUi();
    this.refreshFraming({ zoom: true, pan: true });
    this.layout();
    this.updateLiveReadouts();
    this.sfx('place');
    this.announce(`Swapped. Vehicle A is now ${vehicleOrThrow(oldB).name}.`);
  }

  private sfx(name: SfxName): void {
    try {
      this.audio.play(name);
    } catch {
      /* audio is a nice-to-have; never let it break the studio */
    }
  }

  private announce(message: string): void {
    if (this.liveRegion) this.liveRegion.textContent = message;
  }

  private showToast(message: string): void {
    if (!this.toast) return;
    this.toast.textContent = message;
    this.toast.classList.add('is-on');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast?.classList.remove('is-on');
      this.toastTimer = null;
    }, 2800);
  }

  private clearToast(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toast?.classList.remove('is-on');
  }

  private noteError(message: string): void {
    if (this.errors.length >= MAX_ERRORS) this.errors.shift();
    this.errors.push(message);
    try {
      console.warn('[Fleet Showroom]', message);
    } catch {
      /* ignore */
    }
  }

  /* ----------------------------- Pointer / wheel ------------------------- */

  private canvasPoint(event: PointerEvent | WheelEvent | MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private manualOrbit(): OrbitRig {
    this.autoFrame = false;
    return this.orbit;
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    const point = this.canvasPoint(event);
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size === 1) {
      this.dragMode = this.panMode || event.shiftKey || event.button === 1 || event.button === 2 ? 'pan' : 'orbit';
      this.dragMoved = 0;
      this.root.dataset.dragging = this.dragMode;
    } else {
      this.dragMode = null;
      this.root.dataset.dragging = 'gesture';
    }
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    // Do NOT focus the canvas on pointer input: keyboard shortcuts are handled on
    // window, and focusing here would leave a persistent :focus-visible ring around
    // the full-screen canvas after a touch drag. Keyboard users reach the canvas with
    // Tab, which shows the focus ring as intended.
    if (event.pointerType === 'mouse') event.preventDefault();
  };

  private onPointerMove = (event: PointerEvent): void => {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const point = this.canvasPoint(event);
    if (this.pointers.size >= 2) {
      // Pinch zoom + two-finger pan around the midpoint of the two tracked pointers.
      const entries = [...this.pointers.entries()];
      const other = entries.find(([id]) => id !== event.pointerId);
      const prevMidX = (previous.x + (other?.[1].x ?? event.clientX)) / 2;
      const prevMidY = (previous.y + (other?.[1].y ?? event.clientY)) / 2;
      const prevDist = Math.hypot(previous.x - (other?.[1].x ?? previous.x), previous.y - (other?.[1].y ?? previous.y));
      this.pointers.set(event.pointerId, point);
      const newMidX = (point.x + (other?.[1].x ?? point.x)) / 2;
      const newMidY = (point.y + (other?.[1].y ?? point.y)) / 2;
      const newDist = Math.hypot(point.x - (other?.[1].x ?? point.x), point.y - (other?.[1].y ?? point.y));
      if (other && prevDist > 4 && newDist > 4) this.manualOrbit().zoomBy(prevDist / newDist);
      this.manualOrbit().panByPixels(newMidX - prevMidX, newMidY - prevMidY, this.stageRect.height, FOV);
      this.dragMoved += Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y);
      event.preventDefault();
      return;
    }
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    this.pointers.set(event.pointerId, point);
    if (dx === 0 && dy === 0) return;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    if (this.dragMode === 'pan' || this.panMode || event.shiftKey) {
      this.manualOrbit().panByPixels(dx, dy, this.stageRect.height, FOV);
    } else if (this.dragMode === 'orbit') {
      this.manualOrbit().orbitBy(dx, dy);
      if (this.view !== 'free') {
        this.view = 'free';
        this.syncViewButtons();
      }
    }
    event.preventDefault();
  };

  private onPointerUp = (event: PointerEvent): void => {
    const had = this.pointers.delete(event.pointerId);
    try {
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    if (this.pointers.size === 0) {
      delete this.root.dataset.dragging;
      this.dragMode = null;
    } else if (this.pointers.size === 1) {
      // One finger remains after a pinch: resume single-pointer orbit.
      this.dragMode = this.panMode ? 'pan' : 'orbit';
      this.root.dataset.dragging = this.dragMode;
    }
    if (had && this.dragMoved > 0 && this.dragMoved < 5) {
      /* tiny tap — nothing to do */
    }
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    let delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= 400;
    const capped = clamp(delta, -420, 420);
    this.manualOrbit().zoomBy(Math.exp(capped * WHEEL_ZOOM_FACTOR));
  };

  private onContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  private onDoubleClick = (event: MouseEvent): void => {
    event.preventDefault();
    this.resetView();
  };

  /* ----------------------------- Keyboard -------------------------------- */

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.destroyed) return;
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName ?? '';
    const isForm = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || Boolean(target?.isContentEditable);
    if (event.key === 'Escape') {
      if (this.cleanMode) {
        event.preventDefault();
        this.setCleanMode(false);
        return;
      }
      if (isForm) {
        (target as HTMLElement).blur();
        return;
      }
      event.preventDefault();
      this.sfx('click');
      this.onExit();
      return;
    }
    if (isForm) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      if (this.panMode || event.shiftKey) {
        const px = key === 'ArrowLeft' ? -34 : key === 'ArrowRight' ? 34 : 0;
        const py = key === 'ArrowUp' ? -34 : key === 'ArrowDown' ? 34 : 0;
        this.manualOrbit().panByPixels(px, py, this.stageRect.height, FOV);
      } else {
        if (key === 'ArrowLeft') this.manualOrbit().orbitBy(22, 0);
        else if (key === 'ArrowRight') this.manualOrbit().orbitBy(-22, 0);
        else if (key === 'ArrowUp') this.manualOrbit().orbitBy(0, -22);
        else this.manualOrbit().orbitBy(0, 22);
        if (this.view !== 'free') {
          this.view = 'free';
          this.syncViewButtons();
        }
      }
      return;
    }
    switch (key) {
      case '+':
      case '=':
        event.preventDefault();
        this.manualOrbit().zoomBy(0.86);
        break;
      case '-':
      case '_':
        event.preventDefault();
        this.manualOrbit().zoomBy(1.16);
        break;
      case '0':
      case 'Home':
        event.preventDefault();
        this.resetView();
        break;
      case '1':
        event.preventDefault();
        this.setView('front');
        break;
      case '2':
        event.preventDefault();
        this.setView('side');
        break;
      case '3':
        event.preventDefault();
        this.setView('rear');
        break;
      case '4':
        event.preventDefault();
        this.setView('3q');
        break;
      case 'c':
      case 'C':
        event.preventDefault();
        this.setCleanMode(!this.cleanMode);
        this.sfx('click');
        break;
      case 'p':
      case 'P':
        event.preventDefault();
        this.handleAction('pan-mode');
        break;
      default:
        break;
    }
  };

  /* ====================================================================== */
  /* Debug helpers                                                           */
  /* ====================================================================== */

  private toDebugStats(rig: FleetVehicleRig, stats: ModelStats, vehicle: ShowroomVehicle): DebugStats {
    const fleet = rig.fleetState;
    const isGlb = fleet.status === 'glb';
    return {
      ...stats,
      drawCallsLive: this.live.drawCalls,
      trianglesLive: this.live.triangles,
      fps: this.meter.fps,
      frameMs: roundTo(this.meter.frameMs, 1),
      frames: this.meter.frames,
      modelVersion: isGlb
        ? `Fleet v1.1 · asset v${FLEET_ASSET_VERSION} · ${fleet.model}`
        : `Showroom v${vehicle.version} · procedural${fleet.status === 'fallback' ? ' fallback' : ''}`,
      source: isGlb
        ? `DeepSeek Fleet v1.1 GLB (${fleet.assetId}) via src/render/fleet-glb.ts`
        : vehicle.source,
      status: isGlb
        ? `glb (${fleet.model})`
        : fleet.status === 'fallback'
          ? `procedural fallback (${fleet.model} GLB unavailable)`
          : fleet.status === 'loading'
            ? `procedural fallback while ${fleet.model} GLB loads`
            : statusLabel(vehicle.status),
      assetKind: isGlb ? 'fleet-glb' : 'procedural',
      provenance: activeProvenanceText(vehicle, fleet),
    };
  }
}

/* Re-export catalog helpers/types for convenience so hosts can import from one place. */
export { FleetVehicleRig, createFleetRig, FORKLIFT_CALIBRATION, TELE_EXTENSION_CALIBRATION, T14_STABILISER_CALIBRATION, CRANE_CALIBRATION } from './fleet-rig';
export type { FleetRigOptions } from './fleet-rig';
export {
  SHOWROOM_VEHICLES,
  SHOWROOM_GROUPS,
  ATTACHMENTS,
  LIVERIES,
  VEHICLE_COLOURS,
  vehicleById,
  vehiclesByGroup,
  attachmentById,
  attachmentsFor,
  cardMeta,
  colorOptionsFor,
  resolveColorHex,
  resolveLivery,
  effectiveAttachment,
  statusLabel,
  statusShortLabel,
  provenanceLine,
  formatCount,
  formatEnvelope,
  groupLabel,
  compareRows,
  computeModelStats,
  describeTextures,
  FrameRateMeter,
  OrbitRig,
  VIEW_PRESETS,
  buildShowroomRig,
};

export type {
  FleetDebugState,
  FleetSourceStatus,
  ShowroomVehicle,
  VehicleGroup,
  AttachmentId,
  LiveryId,
  SteerMode,
  ControlState,
  OverlayState,
  DebugStats,
  LiveMetrics,
  ShowroomDebugState,
  ScreenshotInfo,
  ModelStats,
};
