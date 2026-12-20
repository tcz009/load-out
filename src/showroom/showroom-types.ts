/**
 * Shared public types for the LOAD OUT Vehicle Asset Studio.
 * Kept free of DOM / WebGL imports so tests can use them directly.
 */
import type { AttachmentId, ShowroomVehicle, SteerMode, VehicleGroup } from './vehicle-catalog';
import type { ModelStats } from './vehicle-stats';
import type { OrbitState, ShowroomView } from './orbit';

export type TelehandlerId = 'tele-compact' | 'tele-9m' | 'tele-14m';

export type MobileTab = 'library' | 'controls' | 'finish' | 'info';
export type LayoutMode = 'desktop' | 'mobile';

/** Full animation / finish state of the studio. Shared by every mounted rig. */
export interface ControlState {
  /** Manual steering input, -1..1 (ignored while the steer sweep test runs). */
  steer: number;
  /** Wheel spin plus automatic steering sweep — the "wheels steer / spin test". */
  spinTest: boolean;
  beacon: boolean;
  lights: boolean;
  /** Mast lift, 0..1 (counterbalance forklifts). */
  lift: number;
  /** Mast tilt in degrees: negative = back, positive = forward (counterbalance). */
  mastTiltDeg: number;
  /** Side shift, -1..1. */
  sideShift: number;
  /** Telescopic boom extension, 0..1. */
  boomExtend: number;
  /** Boom elevation in degrees, 0..max for the telehandler class. */
  boomElevationDeg: number;
  /** Telehandler attachment head tilt in degrees: negative = dump, positive = curl / tilt back. */
  attachmentTiltDeg: number;
  /** Deploy the stabiliser outriggers. */
  stabiliser: boolean;
  steerMode: SteerMode;
  attachmentId: AttachmentId;
  /** Loader crane fold/deploy, 0..1 (crane18 procedural fallback, crane26 GLB/fallback). */
  crane: number;
  /** Auto demo: the studio animates a showcase pose loop. */
  demo: boolean;
}

export const DEFAULT_CONTROLS: ControlState = {
  steer: 0,
  spinTest: false,
  beacon: false,
  lights: false,
  lift: 0,
  mastTiltDeg: 0,
  sideShift: 0,
  boomExtend: 0,
  boomElevationDeg: 0,
  attachmentTiltDeg: 0,
  stabiliser: false,
  steerMode: 'front',
  attachmentId: 'pallet-forks',
  crane: 0,
  demo: false,
};

export interface OverlayState {
  wireframe: boolean;
  collisionProxy: boolean;
  attachmentMarkers: boolean;
}

export const DEFAULT_OVERLAYS: OverlayState = {
  wireframe: false,
  collisionProxy: false,
  attachmentMarkers: false,
};

/** Metrics updated by each rig every frame; handy for readouts and E2E. */
export interface LiveMetrics {
  /** Live fork-tip height above the floor, metres (telehandler only). */
  tipHeightM: number | null;
  /** Live fork-tip forward reach from the machine origin, metres (telehandler only). */
  tipReachM: number | null;
  /** Live carriage height above the floor, metres (counterbalance only). */
  carriageHeightM: number | null;
  boomElevationDeg: number;
  boomExtend: number;
  attachmentTiltDeg: number;
  stabiliserAmount: number;
  /** Effective steering angle shown by the wheels, degrees. */
  effectiveSteerDeg: number;
  rollRad: number;
}

/** Where the currently visible model came from. */
export type FleetSourceStatus = 'glb' | 'loading' | 'fallback' | 'procedural';

/**
 * Truthful active-source state for one slot (A or B).
 *  - `glb`        : supplied DeepSeek Fleet v1.1 GLB is attached and the procedural rig is hidden.
 *  - `loading`    : GLB is being fetched; the procedural rig is shown meanwhile.
 *  - `fallback`   : a GLB is mapped for this slot but could not be loaded/parsed; procedural rig is shown.
 *  - `procedural` : no supplied GLB exists for this slot (curtain18, crane18); original procedural rig only.
 */
export interface FleetDebugState {
  /** Supplied fleet model code (e.g. 'F25'), or null when no GLB is mapped. */
  model: string | null;
  status: FleetSourceStatus;
  assetId: string | null;
  source: 'DeepSeek Fleet v1.1' | 'procedural';
  /** Human-readable error when status === 'fallback' (null otherwise). */
  reason: string | null;
}

export interface ScreenshotInfo {
  filename: string;
  bytes: number;
  width: number;
  height: number;
  downloadAttempted: boolean;
  downloaded: boolean;
  at: number;
}

/** Stats block shown in the inspector and returned by getDebugState(). */
export interface DebugStats extends ModelStats {
  drawCallsLive: number;
  trianglesLive: number;
  fps: number;
  frameMs: number;
  frames: number;
  modelVersion: string;
  source: string;
  status: string;
  assetKind: string;
  provenance: string;
}

export interface OrbitSnapshot extends OrbitState {
  /** Alias of `elevation` (radians above the horizon) kept for the debug contract. */
  polar: number;
  azimuthDeg: number;
  elevationDeg: number;
}

export interface ShowroomDebugState {
  open: boolean;
  ready: boolean;
  error: string | null;
  vehicleId: string;
  vehicleName: string;
  group: VehicleGroup;
  vehicleIds: string[];
  compare: { enabled: boolean; secondId: string | null; secondName: string | null };
  /** Active-source state of vehicle A: supplied GLB, loading, fallback or procedural-only. */
  fleet: FleetDebugState;
  /** Active-source state of compare vehicle B, or null when compare mode is off. */
  compareFleet: FleetDebugState | null;
  cleanMode: boolean;
  view: ShowroomView;
  orbit: OrbitSnapshot;
  orbitGoal: OrbitState;
  colorId: string;
  colorHex: string;
  liveryId: string;
  attachmentId: AttachmentId;
  controls: ControlState;
  overlays: OverlayState;
  requestedOverlays: OverlayState;
  stats: DebugStats | null;
  compareStats: DebugStats | null;
  metrics: LiveMetrics | null;
  compareMetrics: LiveMetrics | null;
  screenshotCount: number;
  lastScreenshot: ScreenshotInfo | null;
  reducedMotion: boolean;
  viewport: {
    width: number;
    height: number;
    dpr: number;
    mode: LayoutMode;
    stage: { x: number; y: number; width: number; height: number };
  };
  mobile: { tab: MobileTab | 'none'; panelOpen: boolean; dockVisible: boolean };
  compareSummary: { label: string; a: string; b: string }[];
  errors: string[];
  destroyed: boolean;
}

/** Options accepted by VehicleShowroom. */
export interface ShowroomOptions {
  audio: AudioAdapter;
  onExit: () => void;
}

/**
 * Structural subset of the app's AudioEngine used by the studio. The real
 * AudioEngine satisfies it; tests can pass a tiny stub.
 */
export interface AudioAdapter {
  play(name: 'click' | 'select' | 'place' | 'rotate' | 'tick' | 'pickup' | 'drop' | 'tip' | 'undo' | 'invalid' | 'strap' | 'horn' | 'doors' | 'tailLift' | 'wheels' | 'complete' | 'star' | 'rankUp'): void;
}

/** Type guard kept here so runtime code and tests can share it. */
export function isShowroomVehicle(value: unknown): value is ShowroomVehicle {
  return Boolean(value && typeof value === 'object' && 'id' in value && 'build' in value);
}
