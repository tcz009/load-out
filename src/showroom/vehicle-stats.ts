/**
 * Pure model statistics and comparison helpers for the Vehicle Asset Studio.
 *
 * These helpers only read a THREE.Object3D graph — no WebGL context, renderer or DOM
 * is required — so they run in node-based Vitest and in the browser alike.
 *
 * Overlay objects (collision proxy meshes, attachment-point markers) are tagged with
 * `userData.vsOverlay = true` and are always excluded from model statistics, so the
 * triangle / vertex / texture numbers stay stable while the developer overlays are on.
 */
import * as THREE from 'three';
import {
  formatCount,
  formatEnvelope,
  groupLabel,
  statusLabel,
  statusShortLabel,
  type ShowroomVehicle,
  type VehicleDimensions,
} from './vehicle-catalog';

export interface TextureDetail {
  name: string;
  slot: string;
  width: number;
  height: number;
}

export interface BoundsSummary {
  min: [number, number, number];
  max: [number, number, number];
}

export interface ModelStats {
  triangles: number;
  vertices: number;
  meshes: number;
  materials: number;
  textures: number;
  textureDetails: TextureDetail[];
  lights: number;
  /** Visible meshes — the studio's estimate of per-pass draw calls for the model. */
  drawCalls: number;
  /** Measured bounding envelope of the rig at rest, in metres (X width, Z length, Y height). */
  dimensions: VehicleDimensions;
  bounds: BoundsSummary;
}

export interface CompareSubject {
  vehicle: ShowroomVehicle;
  /** Measured stats when a rig has been built; catalog envelope is used otherwise. */
  stats?: ModelStats | null;
  /** Active source state of the slot (glb / loading / fallback / procedural), when known. */
  fleet?: { model: string | null; status: string } | null;
}

export interface CompareRow {
  label: string;
  a: string;
  b: string;
}

const TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'transmissionMap',
  'thicknessMap',
  'anisotropyMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'matcap',
  'gradientMap',
] as const;

function isOverlay(object: THREE.Object3D): boolean {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    if (cursor.userData && cursor.userData.vsOverlay === true) return true;
    cursor = cursor.parent;
  }
  return false;
}

function isVisibleChain(object: THREE.Object3D): boolean {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    if (cursor.visible === false) return false;
    cursor = cursor.parent;
  }
  return true;
}

function eachModelNode(
  root: THREE.Object3D,
  visit: (object: THREE.Object3D) => void,
  options: { visibleOnly: boolean; skipOverlays: boolean },
): void {
  const walk = (object: THREE.Object3D): void => {
    if (options.skipOverlays && object.userData && object.userData.vsOverlay === true) return;
    if (options.visibleOnly && object.visible === false) return;
    visit(object);
    for (const child of object.children) walk(child);
  };
  walk(root);
}

/** Triangle and vertex count for one BufferGeometry. */
export function countGeometry(geometry: THREE.BufferGeometry): { triangles: number; vertices: number } {
  const position = geometry.getAttribute('position');
  const vertices = position ? position.count : 0;
  const index = geometry.getIndex();
  const triangles = index ? Math.floor(index.count / 3) : Math.floor(vertices / 3);
  return { triangles, vertices };
}

function materialList(material: THREE.Material | THREE.Material[]): THREE.Material[] {
  return Array.isArray(material) ? material : [material];
}

function safeTextureSize(texture: THREE.Texture): { width: number; height: number } {
  const image = texture.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | null | undefined;
  if (!image) return { width: 0, height: 0 };
  const width = Number(image.width ?? image.videoWidth ?? 0) || 0;
  const height = Number(image.height ?? image.videoHeight ?? 0) || 0;
  return { width, height };
}

/**
 * Measure a rig's model graph. Only visible, non-overlay geometry contributes.
 * `drawCalls` is the count of visible meshes (one per mesh, per pass).
 */
export function computeModelStats(root: THREE.Object3D): ModelStats {
  root.updateWorldMatrix(true, true);
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  let lights = 0;
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const textureDetails: TextureDetail[] = [];
  const box = new THREE.Box3();
  const tempBox = new THREE.Box3();
  let hasBounds = false;

  eachModelNode(
    root,
    (object) => {
      if ((object as THREE.Light).isLight === true) {
        lights += 1;
        return;
      }
      if ((object as THREE.Mesh).isMesh !== true) return;
      const mesh = object as THREE.Mesh;
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!geometry || !geometry.getAttribute('position')) return;
      const counts = countGeometry(geometry);
      triangles += counts.triangles;
      vertices += counts.vertices;
      meshes += 1;
      for (const material of materialList(mesh.material)) {
        if (!material) continue;
        materials.add(material);
        for (const slot of TEXTURE_SLOTS) {
          const candidate = (material as unknown as Record<string, unknown>)[slot];
          if (candidate instanceof THREE.Texture && !textures.has(candidate)) {
            textures.add(candidate);
            const size = safeTextureSize(candidate);
            textureDetails.push({
              name: candidate.name || slot,
              slot,
              width: size.width,
              height: size.height,
            });
          }
        }
      }
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        tempBox.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        if (hasBounds) box.union(tempBox);
        else {
          box.copy(tempBox);
          hasBounds = true;
        }
      }
    },
    { visibleOnly: true, skipOverlays: true },
  );

  const min = hasBounds ? box.min : new THREE.Vector3(0, 0, 0);
  const max = hasBounds ? box.max : new THREE.Vector3(0, 0, 0);
  const dimensions: VehicleDimensions = {
    lengthM: round2(max.z - min.z),
    widthM: round2(max.x - min.x),
    heightM: round2(max.y - min.y),
  };
  return {
    triangles,
    vertices,
    meshes,
    materials: materials.size,
    textures: textures.size,
    textureDetails,
    lights,
    drawCalls: meshes,
    dimensions,
    bounds: {
      min: [round3(min.x), round3(min.y), round3(min.z)],
      max: [round3(max.x), round3(max.y), round3(max.z)],
    },
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Total triangles / vertices under a root, including hidden meshes, ignoring overlays. */
export function countModelTriangles(root: THREE.Object3D): { triangles: number; vertices: number; meshes: number } {
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  eachModelNode(
    root,
    (object) => {
      if ((object as THREE.Mesh).isMesh !== true) return;
      const mesh = object as THREE.Mesh;
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!geometry) return;
      const counts = countGeometry(geometry);
      triangles += counts.triangles;
      vertices += counts.vertices;
      meshes += 1;
    },
    { visibleOnly: false, skipOverlays: true },
  );
  return { triangles, vertices, meshes };
}

/** Unique materials currently attached to visible, non-overlay meshes. */
export function collectModelMaterials(root: THREE.Object3D): THREE.Material[] {
  const found = new Map<string, THREE.Material>();
  eachModelNode(
    root,
    (object) => {
      if ((object as THREE.Mesh).isMesh !== true) return;
      const mesh = object as THREE.Mesh;
      for (const material of materialList(mesh.material)) {
        if (material && !found.has(material.uuid)) found.set(material.uuid, material);
      }
    },
    { visibleOnly: true, skipOverlays: true },
  );
  return [...found.values()];
}

/** True when the object is not an overlay and is visible through its ancestor chain. */
export function isModelVisible(object: THREE.Object3D): boolean {
  return !isOverlay(object) && isVisibleChain(object);
}

/** Compact human-readable texture summary for the inspector. */
export function describeTextures(stats: Pick<ModelStats, 'textures' | 'textureDetails'>): string {
  if (stats.textures === 0) return 'None — flat PBR colour materials';
  const details = stats.textureDetails
    .slice(0, 3)
    .map((detail) => `${detail.width}×${detail.height}`)
    .join(', ');
  const extra = stats.textureDetails.length > 3 ? `, +${stats.textureDetails.length - 3} more` : '';
  return `${stats.textures} texture${stats.textures === 1 ? '' : 's'} · ${details}${extra}`;
}

/** Comparison table rows for two vehicles. Missing sides show an em dash. */
export function compareRows(a: CompareSubject | null, b: CompareSubject | null): CompareRow[] {
  const pick = (subject: CompareSubject | null, fn: (s: CompareSubject) => string): string =>
    subject ? fn(subject) : '—';
  const dims = (s: CompareSubject): string =>
    formatEnvelope(s.stats ? s.stats.dimensions : s.vehicle.dimensions);
  const lift = (s: CompareSubject): string =>
    s.vehicle.liftHeightM === null ? 'No mast / boom' : `${s.vehicle.liftHeightM.toFixed(1)} m class`;
  const payload = (s: CompareSubject): string => `${formatCount(s.vehicle.payloadKg)} kg`;
  const triangles = (s: CompareSubject): string => (s.stats ? formatCount(s.stats.triangles) : '—');
  const vertices = (s: CompareSubject): string => (s.stats ? formatCount(s.stats.vertices) : '—');
  const meshes = (s: CompareSubject): string => (s.stats ? formatCount(s.stats.meshes) : '—');
  const textures = (s: CompareSubject): string => (s.stats ? String(s.stats.textures) : '—');
  const attachments = (s: CompareSubject): string =>
    s.vehicle.attachments.length === 0 ? 'None' : `${s.vehicle.attachments.length} interchangeable`;
  const activeModel = (s: CompareSubject): string => {
    const fleet = s.fleet;
    if (!fleet) return s.vehicle.fleet ? `Fleet v1.1 GLB ${s.vehicle.fleet} + fallback` : 'Procedural only';
    if (fleet.status === 'glb') return `GLB · ${fleet.model}`;
    if (fleet.status === 'loading') return `Loading ${fleet.model} GLB · procedural fallback`;
    if (fleet.status === 'fallback') return `Procedural fallback · ${fleet.model} GLB unavailable`;
    return 'Procedural only';
  };
  const rows: CompareRow[] = [
    { label: 'Group', a: pick(a, (s) => groupLabel(s.vehicle.group)), b: pick(b, (s) => groupLabel(s.vehicle.group)) },
    { label: 'Class', a: pick(a, (s) => s.vehicle.classLabel), b: pick(b, (s) => s.vehicle.classLabel) },
    { label: 'Active model', a: pick(a, activeModel), b: pick(b, activeModel) },
    { label: 'Payload class', a: pick(a, payload), b: pick(b, payload) },
    { label: 'Lift class', a: pick(a, lift), b: pick(b, lift) },
    { label: 'Envelope · L × W × H', a: pick(a, dims), b: pick(b, dims) },
    { label: 'Triangles', a: pick(a, triangles), b: pick(b, triangles) },
    { label: 'Vertices', a: pick(a, vertices), b: pick(b, vertices) },
    { label: 'Meshes', a: pick(a, meshes), b: pick(b, meshes) },
    { label: 'Textures', a: pick(a, textures), b: pick(b, textures) },
    { label: 'Attachments', a: pick(a, attachments), b: pick(b, attachments) },
    { label: 'Drive', a: pick(a, (s) => s.vehicle.drive), b: pick(b, (s) => s.vehicle.drive) },
    { label: 'Model status', a: pick(a, (s) => statusShortLabel(s.vehicle.status)), b: pick(b, (s) => statusShortLabel(s.vehicle.status)) },
    { label: 'Model version', a: pick(a, (s) => `v${s.vehicle.version}`), b: pick(b, (s) => `v${s.vehicle.version}`) },
  ];
  return rows;
}

/** Rolling frame-time window used for the live FPS / frame-ms readout. */
export class FrameRateMeter {
  private readonly window: number[] = [];
  private readonly capacity: number;

  constructor(capacity = 30) {
    this.capacity = Math.max(1, Math.floor(capacity));
  }

  /** Add one frame duration in seconds. Non-finite and non-positive values are ignored. */
  sample(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return;
    this.window.push(dtSeconds);
    if (this.window.length > this.capacity) this.window.shift();
  }

  reset(): void {
    this.window.length = 0;
  }

  get frames(): number {
    return this.window.length;
  }

  /** Mean frame time in milliseconds over the rolling window (0 before any sample). */
  get frameMs(): number {
    if (this.window.length === 0) return 0;
    const total = this.window.reduce((sum, value) => sum + value, 0);
    return (total / this.window.length) * 1000;
  }

  /** Rounded frames per second derived from the mean frame time (0 before any sample). */
  get fps(): number {
    const ms = this.frameMs;
    if (ms <= 0) return 0;
    return Math.round(1000 / ms);
  }

  snapshot(): { fps: number; frameMs: number; frames: number } {
    return { fps: this.fps, frameMs: Math.round(this.frameMs * 10) / 10, frames: this.frames };
  }
}

/** Clamp helper shared by the orbit and control code. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Round to a sensible display precision. */
export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
