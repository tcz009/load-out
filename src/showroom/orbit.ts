/**
 * Pure orbit-camera state for the Vehicle Asset Studio.
 *
 * No DOM or WebGL: this only maintains smoothed camera state (azimuth / elevation /
 * distance / target) and converts it to a position for a THREE camera. Drag, pinch,
 * wheel-zoom, pan and the Front / Side / Rear / 3-4 presets all funnel through here,
 * which keeps the interaction maths testable in node.
 *
 * Angle convention: the camera sits at
 *   target + distance * (sin(az) * cos(el), sin(el), cos(az) * cos(el))
 * so azimuth 0 looks at the FRONT of a vehicle (models face +Z), +PI/2 at its side,
 * and PI at its rear. `elevation` is measured up from the horizon in radians.
 */
import type * as THREE from 'three';
import { clamp } from './vehicle-stats';

export type ShowroomView = 'front' | 'side' | 'rear' | '3q' | 'free';

export interface OrbitState {
  azimuth: number;
  elevation: number;
  distance: number;
  target: [number, number, number];
}

export interface OrbitLimits {
  minElevation: number;
  maxElevation: number;
  minDistance: number;
  maxDistance: number;
  /** Allowed travel of the target away from the anchor, in metres. */
  panXZ: number;
  panY: number;
}

export const DEFAULT_ORBIT_LIMITS: OrbitLimits = {
  minElevation: 0.03,
  maxElevation: 1.32,
  minDistance: 2,
  maxDistance: 60,
  panXZ: 6,
  panY: 2.5,
};

export type OrbitPresetView = Exclude<ShowroomView, 'free'>;

export const VIEW_PRESETS: Record<OrbitPresetView, { azimuth: number; elevation: number }> = {
  front: { azimuth: 0, elevation: 0.13 },
  side: { azimuth: Math.PI / 2, elevation: 0.13 },
  rear: { azimuth: Math.PI, elevation: 0.15 },
  '3q': { azimuth: 0.62, elevation: 0.31 },
};

export const VIEW_ORDER: OrbitPresetView[] = ['front', 'side', 'rear', '3q'];

export const ORBIT_SENSITIVITY = 0.0062;
export const ELEVATION_SENSITIVITY = 0.0048;
export const WHEEL_ZOOM_FACTOR = 0.0014;

/** Keep an angle in (-PI, PI]. */
export function wrapAngle(angle: number): number {
  const tau = Math.PI * 2;
  let wrapped = ((angle + Math.PI) % tau + tau) % tau - Math.PI;
  if (wrapped <= -Math.PI) wrapped += tau;
  return wrapped;
}

/** Shortest signed angular delta from a to b. */
export function angleDelta(a: number, b: number): number {
  return wrapAngle(b - a);
}

export function orbitPosition(state: OrbitState, out?: [number, number, number]): [number, number, number] {
  const cosEl = Math.cos(state.elevation);
  const x = state.target[0] + state.distance * Math.sin(state.azimuth) * cosEl;
  const y = state.target[1] + state.distance * Math.sin(state.elevation);
  const z = state.target[2] + state.distance * Math.cos(state.azimuth) * cosEl;
  if (out) {
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return out;
  }
  return [x, y, z];
}

/**
 * Distance at which a bounding sphere of `radius` fits inside the view for the
 * given vertical FOV and aspect ratio. `margin` > 1 leaves breathing room.
 */
export function fitDistance(radius: number, fovDeg: number, aspect: number, margin = 1.08): number {
  const safeRadius = Math.max(0.1, radius);
  const vFov = (fovDeg * Math.PI) / 180;
  const safeAspect = Math.max(0.2, aspect);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * safeAspect);
  const vDistance = safeRadius / Math.sin(vFov / 2);
  const hDistance = safeRadius / Math.sin(hFov / 2);
  return Math.max(vDistance, hDistance) * margin;
}

/** Bounding sphere of a box (width along X, height along Y, length along Z). */
export function boxRadius(width: number, height: number, length: number): number {
  return 0.5 * Math.sqrt(width * width + height * height + length * length);
}

export interface OrbitRigOptions {
  state?: Partial<OrbitState>;
  limits?: Partial<OrbitLimits>;
  anchor?: [number, number, number];
  /** Exponential approach rate for smoothing (higher = snappier). */
  damping?: number;
  reducedMotion?: boolean;
}

/**
 * Smoothed orbit controller. `goal` is what input changes; `current` chases it in
 * `update(dt)`. With reduced motion enabled the chase is instantaneous.
 */
export class OrbitRig {
  goal: OrbitState;
  current: OrbitState;
  limits: OrbitLimits;
  anchor: [number, number, number];
  damping: number;
  reducedMotion: boolean;

  constructor(options: OrbitRigOptions = {}) {
    const start: OrbitState = {
      azimuth: options.state?.azimuth ?? VIEW_PRESETS['3q'].azimuth,
      elevation: options.state?.elevation ?? VIEW_PRESETS['3q'].elevation,
      distance: options.state?.distance ?? 10,
      target: [...(options.state?.target ?? [0, 1.2, 0])] as [number, number, number],
    };
    this.goal = { ...start, target: [...start.target] as [number, number, number] };
    this.current = { ...start, target: [...start.target] as [number, number, number] };
    this.limits = { ...DEFAULT_ORBIT_LIMITS, ...(options.limits ?? {}) };
    this.anchor = options.anchor ? [...options.anchor] as [number, number, number] : [...start.target] as [number, number, number];
    this.damping = options.damping ?? 15;
    this.reducedMotion = options.reducedMotion ?? false;
    this.clampGoal();
  }

  setLimits(partial: Partial<OrbitLimits>): void {
    this.limits = { ...this.limits, ...partial };
    this.clampGoal();
  }

  /** Move the pan anchor (camera target centre for the current framing). */
  setAnchor(anchor: [number, number, number], target?: [number, number, number]): void {
    this.anchor = [...anchor] as [number, number, number];
    this.goal.target = target ? [...target] as [number, number, number] : [...anchor] as [number, number, number];
    this.clampGoal();
    if (this.reducedMotion) this.snap();
  }

  /** Jump both goal and current to an explicit state (used when refitting). */
  snapTo(partial: Partial<OrbitState>): void {
    this.goal = { ...this.goal, ...partial, target: [...(partial.target ?? this.goal.target)] as [number, number, number] };
    this.clampGoal();
    this.snap();
  }

  /** Ease the goal toward an explicit state; `immediate` snaps when reduced motion is on. */
  easeTo(partial: Partial<OrbitState>, immediate = false): void {
    this.goal = { ...this.goal, ...partial, target: [...(partial.target ?? this.goal.target)] as [number, number, number] };
    this.clampGoal();
    if (immediate || this.reducedMotion) this.snap();
  }

  snap(): void {
    this.current = { ...this.goal, target: [...this.goal.target] as [number, number, number] };
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) this.snap();
  }

  /** Apply a camera drag in pixels. */
  orbitBy(dxPixels: number, dyPixels: number): void {
    this.goal.azimuth = wrapAngle(this.goal.azimuth - dxPixels * ORBIT_SENSITIVITY);
    this.goal.elevation = clamp(
      this.goal.elevation + dyPixels * ELEVATION_SENSITIVITY,
      this.limits.minElevation,
      this.limits.maxElevation,
    );
  }

  /** Multiply the goal distance (factor < 1 zooms in). */
  zoomBy(factor: number): void {
    this.goal.distance = clamp(this.goal.distance * factor, this.limits.minDistance, this.limits.maxDistance);
  }

  /** Set an absolute goal distance. */
  setDistance(distance: number): void {
    this.goal.distance = clamp(distance, this.limits.minDistance, this.limits.maxDistance);
  }

  /**
   * Pan the target in the camera's screen plane. Dragging right moves the model
   * right; dragging down moves the model down — hence the inverted signs.
   */
  panByPixels(dxPixels: number, dyPixels: number, viewportHeight: number, fovDeg = 36): void {
    const height = Math.max(1, viewportHeight);
    const worldPerPixel = (2 * this.goal.distance * Math.tan((fovDeg * Math.PI) / 360)) / height;
    const az = this.goal.azimuth;
    const right: [number, number, number] = [Math.cos(az), 0, -Math.sin(az)];
    const up: [number, number, number] = [
      -Math.sin(az) * Math.sin(this.goal.elevation),
      Math.cos(this.goal.elevation),
      -Math.cos(az) * Math.sin(this.goal.elevation),
    ];
    const dx = dxPixels * worldPerPixel;
    const dy = dyPixels * worldPerPixel;
    this.goal.target[0] -= right[0] * dx;
    this.goal.target[1] -= right[1] * dx;
    this.goal.target[2] -= right[2] * dx;
    this.goal.target[0] += up[0] * dy;
    this.goal.target[1] += up[1] * dy;
    this.goal.target[2] += up[2] * dy;
    this.clampTarget();
  }

  /** Snap the goal target back to the anchor without changing angles. */
  resetPan(): void {
    this.goal.target = [...this.anchor] as [number, number, number];
  }

  /** True when the goal still equals the preset's angles (so the view chip can say Front etc.). */
  matchesPreset(view: OrbitPresetView, tolerance = 0.02): boolean {
    const preset = VIEW_PRESETS[view];
    return (
      Math.abs(angleDelta(this.goal.azimuth, preset.azimuth)) < tolerance &&
      Math.abs(this.goal.elevation - preset.elevation) < tolerance
    );
  }

  clampGoal(): void {
    this.goal.azimuth = wrapAngle(this.goal.azimuth);
    this.goal.elevation = clamp(this.goal.elevation, this.limits.minElevation, this.limits.maxElevation);
    this.goal.distance = clamp(this.goal.distance, this.limits.minDistance, this.limits.maxDistance);
    this.clampTarget();
  }

  private clampTarget(): void {
    const [ax, ay, az] = this.anchor;
    this.goal.target[0] = clamp(this.goal.target[0], ax - this.limits.panXZ, ax + this.limits.panXZ);
    this.goal.target[1] = clamp(this.goal.target[1], ay - this.limits.panY, ay + this.limits.panY);
    this.goal.target[2] = clamp(this.goal.target[2], az - this.limits.panXZ, az + this.limits.panXZ);
  }

  /** Advance the smoothing. Returns true when it changed. */
  update(dtSeconds: number): boolean {
    if (this.reducedMotion) {
      const changed = !this.statesEqual();
      this.snap();
      return changed;
    }
    const dt = Math.max(0, Math.min(0.1, dtSeconds));
    const k = 1 - Math.exp(-this.damping * dt);
    const before = this.current.azimuth + this.current.elevation + this.current.distance
      + this.current.target[0] + this.current.target[1] + this.current.target[2];
    const azDelta = angleDelta(this.current.azimuth, this.goal.azimuth);
    this.current.azimuth = wrapAngle(this.current.azimuth + azDelta * k);
    this.current.elevation += (this.goal.elevation - this.current.elevation) * k;
    this.current.distance += (this.goal.distance - this.current.distance) * k;
    for (let i = 0; i < 3; i += 1) {
      this.current.target[i] += (this.goal.target[i] - this.current.target[i]) * k;
    }
    // Settle tiny residuals so the camera stops exactly on the goal.
    const settled =
      Math.abs(angleDelta(this.current.azimuth, this.goal.azimuth)) < 0.0004 &&
      Math.abs(this.goal.elevation - this.current.elevation) < 0.0004 &&
      Math.abs(this.goal.distance - this.current.distance) < 0.002 &&
      Math.abs(this.goal.target[0] - this.current.target[0]) < 0.002 &&
      Math.abs(this.goal.target[1] - this.current.target[1]) < 0.002 &&
      Math.abs(this.goal.target[2] - this.current.target[2]) < 0.002;
    if (settled) this.snap();
    const after = this.current.azimuth + this.current.elevation + this.current.distance
      + this.current.target[0] + this.current.target[1] + this.current.target[2];
    return before !== after;
  }

  private statesEqual(): boolean {
    return (
      Math.abs(angleDelta(this.current.azimuth, this.goal.azimuth)) < 1e-6 &&
      Math.abs(this.current.elevation - this.goal.elevation) < 1e-6 &&
      Math.abs(this.current.distance - this.goal.distance) < 1e-6 &&
      Math.abs(this.current.target[0] - this.goal.target[0]) < 1e-6 &&
      Math.abs(this.current.target[1] - this.goal.target[1]) < 1e-6 &&
      Math.abs(this.current.target[2] - this.goal.target[2]) < 1e-6
    );
  }

  /** Write the current state onto a Three camera (position + lookAt). */
  applyToCamera(camera: THREE.PerspectiveCamera): void {
    const [x, y, z] = orbitPosition(this.current);
    camera.position.set(x, y, z);
    camera.lookAt(this.current.target[0], this.current.target[1], this.current.target[2]);
  }

  snapshot(): OrbitState & { azimuthDeg: number; elevationDeg: number } {
    return {
      azimuth: round4(this.current.azimuth),
      elevation: round4(this.current.elevation),
      distance: round2(this.current.distance),
      target: [round2(this.current.target[0]), round2(this.current.target[1]), round2(this.current.target[2])],
      azimuthDeg: Math.round((this.current.azimuth * 180) / Math.PI),
      elevationDeg: Math.round((this.current.elevation * 180) / Math.PI),
    };
  }

  goalSnapshot(): OrbitState {
    return {
      azimuth: round4(this.goal.azimuth),
      elevation: round4(this.goal.elevation),
      distance: round2(this.goal.distance),
      target: [round2(this.goal.target[0]), round2(this.goal.target[1]), round2(this.goal.target[2])],
    };
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}
