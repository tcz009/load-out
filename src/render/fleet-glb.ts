import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../assets';

/**
 * Explicit DeepSeek Fleet v1.1 model map.
 *
 * Asset IDs are authoritative; filenames are never used to guess a model.  The
 * same "rigid18"/"artic44" basename exists in two families, so every consumer
 * asks this map (or the gameplay/showroom maps below) for a concrete code.
 */
export type FleetCode =
  | 'PV35' | 'LU35' | 'BX75' | 'BX18' | 'AB44'
  | 'F25' | 'E18' | 'H30' | 'RT' | 'T9'
  | 'DS35' | 'FB75' | 'FB18' | 'FB26' | 'AF44' | 'SF44'
  | 'D35' | 'H50' | 'TC' | 'T14' | 'CS44' | 'LC26' | 'BX26';

export type FleetFamily = 'forklift' | 'telehandler' | 'flatbed' | 'enclosed';

export interface FleetModelEntry {
  code: FleetCode;
  assetId: string;
  family: FleetFamily;
  triangles: number;
  bytes: number;
  /** Family-facing wheel/steer node prefix used by the supplied asset. */
  steering: 'forklift' | 'telehandler' | 'truck';
  /** True when the asset has a separate Roof node for cutaway treatment. */
  hasRoof: boolean;
  /** Supplied clip names, retained for the showroom demonstration. */
  clips: readonly string[];
  /** Source deck centre (x,y,z) from source/fleet.json, or null for machines. */
  deck: readonly [number, number, number] | null;
  /** Source deck footprint (width,length) from source/fleet.json. */
  deckSize: readonly [number, number] | null;
}

const S = (code: FleetCode, assetId: string, family: FleetFamily, triangles: number, bytes: number, steering: FleetModelEntry['steering'], hasRoof: boolean, clips: string[], deck: readonly [number,number,number] | null = null, deckSize: readonly [number,number] | null = null): FleetModelEntry => ({ code, assetId, family, triangles, bytes, steering, hasRoof, clips, deck, deckSize });

/** All 23 supplied GLBs. 16 have a planned v2.0 slot; 7 are added for showroom candidates. */
export const FLEET_MODELS: Readonly<Record<FleetCode, FleetModelEntry>> = {
  E18: S('E18', 'model.forklift.compact-electric', 'forklift', 4636, 354292, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  F25: S('F25', 'model.forklift.counterbalance', 'forklift', 4776, 366420, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  D35: S('D35', 'model.forklift.diesel-35', 'forklift', 4940, 377716, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  H50: S('H50', 'model.forklift.heavy-5t', 'forklift', 5124, 389268, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  RT: S('RT', 'model.forklift.rough-terrain', 'forklift', 5872, 451776, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  TC: S('TC', 'model.telehandler.compact', 'telehandler', 5148, 399692, 'telehandler', false, ['Steer',  'Operate']),
  T9: S('T9', 'model.forklift.telehandler', 'telehandler', 5192, 403272, 'telehandler', false, ['Steer',  'Operate']),
  T14: S('T14', 'model.telehandler.14m', 'telehandler', 5444, 429496, 'telehandler', false, ['Steer',  'Operate',  'Stabilise']),
  DS35: S('DS35', 'model.flatbed.dropside35', 'flatbed', 5228, 410120, 'truck', false, ['Steer',  'Operate'], [0, 0.89, -1.931], [1.978, 3.52]),
  FB75: S('FB75', 'model.flatbed.flatbed75', 'flatbed', 5688, 439872, 'truck', false, ['Steer'], [0, 1.113, -2.341], [2.298, 4.34]),
  FB18: S('FB18', 'model.flatbed.rigid18', 'flatbed', 5856, 452952, 'truck', false, ['Steer'], [0, 1.18, -3.336], [2.298, 6.33]),
  FB26: S('FB26', 'model.flatbed.rigid26', 'flatbed', 7220, 548500, 'truck', false, ['Steer'], [0, 1.18, -4.201], [2.298, 8.06]),
  AF44: S('AF44', 'model.flatbed.artic44', 'flatbed', 11540, 856828, 'truck', false, ['Steer',  'Turn'], [0, 0.162, -4.94], [2.298, 12.37]),
  SF44: S('SF44', 'model.flatbed.stepframe', 'flatbed', 11696, 869948, 'truck', false, ['Steer',  'Turn'], [0, 0.162, -6.38], [2.298, 9.49]),
  H30: S('H30', 'model.forklift.heavy-duty', 'forklift', 4908, 376392, 'forklift', false, ['Steer',  'Tilt',  'Operate',  'Shift']),
  PV35: S('PV35', 'model.vehicle.transit', 'enclosed', 5636, 442588, 'truck', true, ['Steer',  'Operate'], [0, 0.89, -1.931], [1.838, 3.52]),
  LU35: S('LU35', 'model.vehicle.luton', 'enclosed', 5452, 437404, 'truck', true, ['Steer',  'Operate',  'Stow',  'Lower'], [0, 0.89, -1.931], [1.978, 3.52]),
  BX75: S('BX75', 'model.vehicle.rigid7_5', 'enclosed', 6564, 548464, 'truck', true, ['Steer',  'Operate',  'Stow',  'Lower'], [0, 1.113, -2.341], [2.298, 4.34]),
  BX18: S('BX18', 'model.vehicle.rigid18', 'enclosed', 6316, 504820, 'truck', true, ['Steer',  'Operate',  'Stow',  'Lower'], [0, 1.18, -3.336], [2.298, 6.33]),
  AB44: S('AB44', 'model.vehicle.artic44', 'enclosed', 11596, 873948, 'truck', true, ['Steer',  'Turn',  'Operate'], [0, 0.162, -4.94], [2.298, 12.37]),
  CS44: S('CS44', 'model.vehicle.curtainsider44', 'enclosed', 13932, 1143300, 'truck', true, ['Steer',  'Turn',  'Operate'], [0, 0.162, -4.94], [2.298, 12.37]),
  LC26: S('LC26', 'model.vehicle.crane26', 'flatbed', 7928, 614484, 'truck', false, ['Steer',  'Operate',  'Stabilise'], [0, 1.18, -4.886], [2.298, 8.06]),
  BX26: S('BX26', 'model.vehicle.box26', 'enclosed', 7608, 594704, 'truck', true, ['Steer',  'Operate',  'Stow',  'Lower'], [0, 1.18, -4.201], [2.298, 8.06]),
};

/** Old showroom IDs -> supplied model code. 16 of the 18 v2.0 entries are covered; curtain18/crane18 stay procedural. */
export const SHOWROOM_FLEET_MODEL: Readonly<Record<string, FleetCode>> = {
  'compact-electric': 'E18', counterbalance: 'F25', 'diesel-35': 'D35', 'heavy-duty': 'H30', 'heavy-5t': 'H50', 'rough-terrain': 'RT',
  'tele-compact': 'TC', 'tele-9m': 'T9', 'tele-14m': 'T14',
  dropside35: 'DS35', flatbed75: 'FB75', rigid18: 'FB18', rigid26: 'FB26', artic44: 'AF44', stepframe: 'SF44', box75: 'BX75',
  curtainsider44: 'CS44', crane26: 'LC26', box26: 'BX26',
  'transit-panel': 'PV35', luton: 'LU35', 'box18': 'BX18', 'box44': 'AB44',
};

/** Career LOAD OUT vehicle id -> supplied model code. */
export const CAREER_FLEET_MODEL: Readonly<Record<string, FleetCode>> = {
  transit: 'PV35', luton: 'LU35', rigid7_5: 'BX75', rigid18: 'BX18', artic44: 'AB44',
};

/** Forklift Frenzy machine id -> supplied model code. */
export const FORKLIFT_FLEET_MODEL: Readonly<Record<string, FleetCode>> = {
  counterbalance: 'F25', 'compact-electric': 'E18', 'heavy-duty': 'H30', 'rough-terrain': 'RT', telehandler: 'T9',
};

/** Forklift Frenzy flatbed id -> supplied model code. */
export const FLATBED_FLEET_MODEL: Readonly<Record<string, FleetCode>> = {
  'forklift-dropside35': 'DS35',
  'forklift-flatbed75': 'FB75',
  'forklift-rigid18': 'FB18',
  'forklift-rigid26': 'FB26',
  'forklift-artic44': 'AF44',
  'forklift-stepframe': 'SF44',
};

export function fleetByAsset(assetId: string): FleetModelEntry | null {
  for (const entry of Object.values(FLEET_MODELS)) if (entry.assetId === assetId) return entry;
  return null;
}

export function fleetForCode(code: FleetCode): FleetModelEntry { return FLEET_MODELS[code]; }

export interface FleetGlbStats {
  triangles: number;
  vertices: number;
  meshes: number;
  materials: number;
  textures: number;
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

export interface FleetWheelPair {
  tag: string;
  steer: THREE.Object3D | null;
  wheel: THREE.Object3D;
  rear: boolean;
  /** Tyre radius in the supplied model's own metres. */
  radius: number;
}

/**
 * One loaded GLB instance. Geometry/materials/textures belong to this instance
 * only, so dispose() is safe on vehicle switch and never touches another rig.
 */
export class FleetGlb {
  readonly code: FleetCode;
  readonly assetId: string;
  readonly family: FleetFamily;
  readonly root: THREE.Group;
  readonly nodes = new Map<string, THREE.Object3D>();
  readonly restPositions = new Map<string, THREE.Vector3>();
  readonly restQuaternions = new Map<string, THREE.Quaternion>();
  readonly wheels: FleetWheelPair[] = [];
  readonly paintMaterials: THREE.MeshStandardMaterial[] = [];
  /** Supplied GLTF animation clips, available to rig-specific controllers. */
  readonly animations: readonly THREE.AnimationClip[];
  readonly stats: FleetGlbStats;
  private disposed = false;

  constructor(code: FleetCode, root: THREE.Group, stats: FleetGlbStats, animations: readonly THREE.AnimationClip[] = []) {
    this.code = code;
    this.assetId = FLEET_MODELS[code].assetId;
    this.family = FLEET_MODELS[code].family;
    this.root = root;
    this.stats = stats;
    this.animations = animations;
    root.name = `fleet-glb-${code}`;
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      if (node.name) {
        this.nodes.set(node.name, node);
        this.restPositions.set(node.name, node.position.clone());
        this.restQuaternions.set(node.name, node.quaternion.clone());
      }
      if ((node as THREE.Mesh).isMesh) {
        const materials = Array.isArray((node as THREE.Mesh).material) ? ((node as THREE.Mesh).material as THREE.Material[]) : [(node as THREE.Mesh).material as THREE.Material];
        for (const material of materials) {
          if ((material as THREE.MeshStandardMaterial).name === 'paint' && !this.paintMaterials.includes(material as THREE.MeshStandardMaterial)) {
            this.paintMaterials.push(material as THREE.MeshStandardMaterial);
          }
        }
      }
    });
    for (const node of this.nodes.values()) {
      if (!node.name.startsWith('Steer_')) continue;
      const tag = node.name.slice('Steer_'.length);
      const wheel = node.children.find((child) => child.name.startsWith('Wheel_')) ?? null;
      if (!wheel) continue;
      const tyre = new THREE.Box3().setFromObject(wheel);
      this.wheels.push({ tag, steer: node, wheel, rear: /Back|_BL|_BR/.test(tag), radius: (tyre.max.y - tyre.min.y) / 2 });
    }
  }

  node(name: string): THREE.Object3D | null { return this.nodes.get(name) ?? null; }

  /** Rotate a named node around an axis relative to its supplied rest pose. */
  rotate(name: string, axis: 'x' | 'y' | 'z', angle: number): void {
    const node = this.nodes.get(name);
    if (!node) return;
    const rest = this.restQuaternions.get(name) ?? new THREE.Quaternion();
    const spin = new THREE.Quaternion().setFromAxisAngle(axis === 'x' ? new THREE.Vector3(1, 0, 0) : axis === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), angle);
    node.quaternion.copy(rest).multiply(spin);
  }

  /**
   * Turn every wheel as far as `metres` of road would, each by its own tyre
   * size as drawn. Positive is forwards (cab first).
   */
  rollWheels(metres: number): void {
    for (const pair of this.wheels) this.rotate(pair.wheel.name, 'x', metres / drawnTyreRadius(pair));
  }

  /** Offset a named node on one local axis relative to its supplied rest pose. */
  translate(name: string, axis: 'x' | 'y' | 'z', delta: number): void {
    const node = this.nodes.get(name);
    if (!node) return;
    const rest = this.restPositions.get(name) ?? new THREE.Vector3();
    node.position.copy(rest);
    node.position[axis] += delta;
  }

  setVisible(name: string, visible: boolean): void {
    const node = this.nodes.get(name);
    if (node) node.visible = visible;
  }

  setPaint(hex: string): void {
    for (const material of this.paintMaterials) material.color.set(hex);
  }

  setWireframe(on: boolean): void {
    const seen = new Set<THREE.Material>();
    this.root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        if (seen.has(material)) continue;
        seen.add(material);
        (material as THREE.MeshStandardMaterial).wireframe = on;
      }
    });
  }

  setShadows(cast: boolean, receive: boolean): void {
    this.root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) if (material) materials.add(material);
    });
    for (const material of materials) {
      for (const value of Object.values(material)) {
        const texture = value as THREE.Texture | null;
        if (texture && texture.isTexture) texture.dispose();
      }
      material.dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    this.root.removeFromParent();
    this.nodes.clear();
    this.restPositions.clear();
    this.restQuaternions.clear();
    this.wheels.length = 0;
    this.paintMaterials.length = 0;
  }
}

/** Tyre radius in world metres, whatever scale the scene has put on the vehicle. */
export function drawnTyreRadius(pair: FleetWheelPair): number {
  const hub = pair.wheel.parent!;
  hub.updateWorldMatrix(true, false);
  const e = hub.matrixWorld.elements;
  return pair.radius * Math.hypot(e[4]!, e[5]!, e[6]!);
}

let loader: GLTFLoader | null = null;

function fleetLoader(): GLTFLoader {
  loader ??= new GLTFLoader();
  return loader;
}

/**
 * Fetch + parse a supplied fleet GLB through the versioned asset registry URL.
 * Rejects on 404/corrupt JSON so callers can keep the procedural rig and count
 * a real fallback; no partial scene is ever returned.
 */
export async function loadFleetGlb(code: FleetCode): Promise<FleetGlb> {
  const entry = FLEET_MODELS[code];
  let url: string;
  try {
    url = assetUrl(entry.assetId as never);
  } catch (error) {
    throw new Error(`Fleet asset ${entry.assetId} is not registered: ${error instanceof Error ? error.message : String(error)}`);
  }
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(`Fleet ${code} network failure (${url}): ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!response.ok) throw new Error(`Fleet ${code} ${entry.assetId} unavailable (HTTP ${response.status})`);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 20) throw new Error(`Fleet ${code} GLB is truncated (${buffer.byteLength} bytes)`);
  let scene: THREE.Group;
  let animations: readonly THREE.AnimationClip[] = [];
  try {
    const gltf = await fleetLoader().parseAsync(buffer, '');
    scene = gltf.scene;
    animations = gltf.animations;
  } catch (error) {
    throw new Error(`Fleet ${code} GLB could not be parsed: ${error instanceof Error ? error.message : String(error)}`);
  }
  const triangles = { count: 0 };
  const vertices = { count: 0 };
  let meshes = 0;
  const materials = new Set<THREE.Material>();
  let textures = 0;
  const seenTextures = new Set<THREE.Texture>();
  scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    const geom = mesh.geometry;
    const position = geom.getAttribute('position');
    if (geom.index) triangles.count += Math.floor(geom.index.count / 3);
    else if (position) triangles.count += Math.floor(position.count / 3);
    if (position) vertices.count += position.count;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        const texture = value as THREE.Texture | null;
        if (texture && texture.isTexture && !seenTextures.has(texture)) {
          seenTextures.add(texture);
          textures += 1;
        }
      }
    }
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const stats: FleetGlbStats = {
    triangles: triangles.count,
    vertices: vertices.count,
    meshes,
    materials: materials.size,
    textures,
    bounds: { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] },
  };
  return new FleetGlb(code, scene, stats, animations);
}

export interface FleetBounds { min: [number, number, number]; max: [number, number, number]; }

/** Read a subtree's world-space bounds (used by tests and calibration). */
export function fleetBounds(root: THREE.Object3D): FleetBounds {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  return { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}
