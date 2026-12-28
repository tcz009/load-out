import * as THREE from 'three';
import { CAREER_FLEET_MODEL, FLATBED_FLEET_MODEL, FLEET_MODELS, type FleetCode, type FleetGlb } from './fleet-glb';
import { VEHICLES } from '../game/vehicles';
import type { VehicleDef } from '../game/types';
import { FLATBEDS, FORKLIFT_LEVELS, FORKLIFT_LOADS, type FlatbedSpec } from '../forklift/forklift-data';
import { CargoState } from '../game/board';
import { equipmentDef } from '../game/equipment';
import { CAREER_LEVELS } from '../game/levels/career';
import { dimsFor } from '../game/orientation';
import { FLEET_BED_TOP } from '../forklift/flatbed-sizes';

/**
 * Fleet v2.3 bay / flatbed fit.
 *
 * The playable cargo grids (career W×H×D, flatbed CargoState) are authoritative
 * and are never touched here. This module only decides where the supplied GLB
 * artwork sits inside those boundaries, measures the result, and reports it.
 *
 * Career enclosed fit ("suspension fit"):
 *   - X/Z are scaled so the supplied deck zone fills the bay footprint exactly.
 *   - Everything above the deck keeps the old Y scale so walls and roof
 *     underside still meet the bay ceiling (roof stays a loading cutaway).
 *   - Everything below the deck is re-mapped linearly into the 1.1 m gap
 *     between the road (GROUND_Y) and the deck floor (y = 0). Source ground
 *     lands on GROUND_Y, the deck stays at 0; only the chassis/suspension band
 *     is compressed. Wheel hubs are re-seated on the same map; the wheels
 *     themselves are never warped and hang on a node that cancels the uneven
 *     scale, so they stay round at every angle (see mountWheels).
 *
 * Flatbed fit:
 *   - The physical deck top is scaled to cover the cargo grid footprint
 *     exactly and pinned at BED_TOP; Y is scaled so the source ground plane
 *     (wheel bottoms) lands on y = 0.
 *   - The cab/front silhouette is kept inside the forklift blocking envelope
 *     that the game has always used for flatbeds. Where the scaled cab would
 *     poke out (DS35, FB75 and the SF44 tractor), only the region in front of
 *     the deck is compressed along Z, never the loading surface itself.
 *   - SF44 keeps both decks: the low main deck covers the rear 80% of the
 *     cargo grid and the raised front deck covers the front 20%, so the step
 *     lands exactly on the cargo-cell boundary at local z = +3.0 m.
 */

export const FLEET_GROUND_Y = -1.1;
export { FLEET_BED_TOP };
export const FLEET_CELL = 0.5;
/** source/fleet.json SF44 zone Deck0 (the raised front deck) spans 2.70 m. */
export const SF44_UPPER_ZONE_LENGTH = 2.7;
/** Physical deck boxes are slightly larger than the fleet.json load zones. */
export const FLATBED_DECK_INSET = { width: 0.095, length: 0.18 } as const;
/** Existing forklift blocking envelope around a flatbed (see stepForklift). */
export const FLATBED_BLOCK = { side: 0.58, rear: 0.55, front: 3.15 } as const;
/** SF44's low main deck covers the rear 80% of the cargo grid. */
export const SF44_LOW_GRID_FRACTION = 0.8;

export const FIT_TOLERANCE = {
  wheelContact: 0.02,
  deckY: 0.02,
  roofUnderside: 0.02,
  wallAlign: 0.3,
  bodyAboveGround: 0.02,
  doorIntrusion: 0.02,
  doorBeyondGrid: 0.6,
  silhouette: 0.02,
  cargoSupport: 0.01,
  supportSurface: 0.02,
  stepSurface: 0.02,
  upperStartZ: 0.02,
  upperEndZ: 0.02,
} as const;

export type FitVec3 = [number, number, number];

export interface FitBox {
  min: FitVec3;
  max: FitVec3;
}

export interface FitTransform {
  scale: FitVec3;
  position: FitVec3;
  rotationY: number;
}

export interface FitCheck {
  name: string;
  ok: boolean;
  tolerance: number;
  actual: number;
}

export interface FleetWheelContact {
  tag: string;
  bottomY: number;
  delta: number;
}

export interface FleetFitReport {
  kind: 'career' | 'flatbed';
  /** Gameplay vehicle id (`transit`, `dropside35`, ...). */
  id: string;
  code: FleetCode;
  label: string;
  /** True when measured from a live loaded GLB; false for the static plan. */
  measured: boolean;
  ok: boolean;
  /** Playable cargo grid in world metres (career cells are 1 m, flatbed cells 0.5 m). */
  grid: FitVec3;
  /** Cargo footprint/extents the game allows (career: bay [0..W]×[0..H]×[0..D]). */
  bay: FitBox;
  /** Measured visual AABB (or null in the static plan). */
  bounds: FitBox | null;
  /** Region the visual silhouette must stay inside. */
  envelope: FitBox;
  transform: FitTransform | null;
  /** Design deck surface height (career bay floor 0, flatbed BED_TOP 1.07). */
  deckY: number;
  /** Measured top surface at the cargo support probes. */
  deckActualY: number | null;
  groundY: number;
  /** SF44 raised front deck: top surface, first Z and last Z (truck-local, centre 0). */
  upperDeck: { y: number; startZ: number; endZ: number } | null;
  wheelContactDelta: number | null;
  wheelContact: FleetWheelContact[];
  doorClearance: {
    /** Closed door / slat geometry relative to the cargo bay (+Z local). */
    closedMinZ: number;
    closedMaxZ: number;
    beyondGridZ: number;
    /** True when the full-open pose hides every leaf (measured at GLB activation). */
    openHidden: boolean;
  } | null;
  cargoSupport: {
    x: [number, number];
    z: [number, number];
    /** Every grid-edge support probe landed on the expected deck surface. */
    edgeSupported: boolean;
    /** Unsupported strip metres: [rear, front, left, right]. */
    shortfall: [number, number, number, number];
  };
  /** Max cargo placement extents observed in the shipped levels for this vehicle. */
  cargoPlacement: {
    levels: number;
    pieces: number;
    x: [number, number];
    y: [number, number];
    z: [number, number];
    supportedPieces: number;
  } | null;
  overhang: { front: number; rear: number; side: number; belowGround: number } | null;
  checks: FitCheck[];
  notes: string[];
}

export interface CareerFitPlan {
  code: FleetCode;
  transform: FitTransform;
  /** Source Deck0 world position and bay interior height before fitting. */
  source: {
    deck: FitVec3;
    deckSize: [number, number];
    interiorHeight: number;
    roofMinY: number;
  };
  /** Below-deck source-height compression factor. */
  belowDeckK: number;
}

export interface FlatbedFitPlan {
  code: FleetCode;
  transform: FitTransform;
  upperDeck: { y: number; startZ: number; endZ: number } | null;
  /** Region in front of the loading surface compressed along Z to stay inside the blocking envelope. */
  cabWarp: { startZ: number; factor: number; baseTipZ: number } | null;
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

function vec3(values: THREE.Vector3 | FitVec3): FitVec3 {
  if (Array.isArray(values)) return [round(values[0]), round(values[1]), round(values[2])];
  return [round(values.x), round(values.y), round(values.z)];
}

function boxOf(box: THREE.Box3): FitBox {
  return { min: vec3(box.min), max: vec3(box.max) };
}

/** Reset the GLB root to the supplied world transform (career uses rotationY = PI). */
export function applyFitTransform(root: THREE.Object3D, transform: FitTransform): void {
  root.rotation.set(0, transform.rotationY, 0);
  root.scale.set(transform.scale[0], transform.scale[1], transform.scale[2]);
  root.position.set(transform.position[0], transform.position[1], transform.position[2]);
  root.updateMatrixWorld(true);
}

/**
 * Apply a point warp expressed in source-model space (the loaded GLB frame with
 * its root at identity) to every vertex and re-seat every node origin through
 * the same warp. Because node origins are re-seated, spin/steer/lift pivots
 * stay on the warped surface instead of orbiting their old source positions.
 *
 * The fleet GLBs have no shared geometry and no rest rotations, so a simple
 * top-down re-seat + per-mesh old/new matrix pair is exact.
 */
function warpRestPose(glb: FleetGlb, warpSource: (point: THREE.Vector3) => void): void {
  const root = glb.root;
  const prevPosition = root.position.clone();
  const prevQuaternion = root.quaternion.clone();
  const prevScale = root.scale.clone();
  root.position.set(0, 0, 0);
  root.quaternion.identity();
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);

  const restPosition = new Map<THREE.Object3D, THREE.Vector3>();
  const restMatrix = new Map<THREE.Object3D, THREE.Matrix4>();
  root.traverse((node) => {
    restPosition.set(node, node.getWorldPosition(new THREE.Vector3()));
    restMatrix.set(node, node.matrixWorld.clone());
  });

  const inverse = new THREE.Matrix4();
  const place = (node: THREE.Object3D, parentWorld: THREE.Matrix4): void => {
    const original = restPosition.get(node)!;
    const desired = original.clone();
    warpSource(desired);
    inverse.copy(parentWorld).invert();
    node.position.copy(desired.applyMatrix4(inverse));
    node.updateMatrixWorld(true);
    for (const child of node.children) place(child, node.matrixWorld);
  };
  root.updateMatrixWorld(true);
  for (const child of root.children) place(child, root.matrixWorld);
  root.updateMatrixWorld(true);

  const vertex = new THREE.Vector3();
  const wheels = wheelMeshes(glb);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || wheels.has(mesh)) return;
    const geometry = mesh.geometry;
    const attribute = geometry.getAttribute('position') as THREE.BufferAttribute;
    const oldMatrix = restMatrix.get(mesh)!;
    const newInverse = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    for (let i = 0; i < attribute.count; i += 1) {
      vertex.fromBufferAttribute(attribute, i).applyMatrix4(oldMatrix);
      warpSource(vertex);
      vertex.applyMatrix4(newInverse);
      attribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    attribute.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  });

  // translate()/rotate() reset named nodes to `restPositions`; keep that table
  // in sync with the re-seated node origins.
  for (const [name, node] of glb.nodes) glb.restPositions.set(name, node.position.clone());
  root.position.copy(prevPosition);
  root.quaternion.copy(prevQuaternion);
  root.scale.copy(prevScale);
  root.updateMatrixWorld(true);
}

/**
 * Sits above one wheel's steer node and cancels the uneven scale of everything
 * over it. The fit stretches a lorry by different amounts along, across and up,
 * and some jobs stretch it again. Correcting that inside the turning wheel only
 * works in the parked pose, so it is done out here: what steers and what spins
 * below this node only ever sees one equal scale, and stays round.
 */
class WheelAxle extends THREE.Group {
  /** Tyre size against the lorry's own height scale: keeps the tread on the road. */
  size = 1;

  override updateMatrix(): void {
    const above = this.parent?.matrixWorld.elements;
    if (above) {
      const x = Math.hypot(above[0]!, above[1]!, above[2]!);
      const y = Math.hypot(above[4]!, above[5]!, above[6]!);
      const z = Math.hypot(above[8]!, above[9]!, above[10]!);
      if (x > 0 && y > 0 && z > 0) this.scale.set(y / x, 1, y / z).multiplyScalar(this.size);
    }
    super.updateMatrix();
  }

  override copy(source: this, recursive?: boolean): this {
    super.copy(source, recursive);
    this.size = source.size;
    return this;
  }
}

/** Meshes that belong to a wheel. Their shape is never warped, only their hub is moved. */
function wheelMeshes(glb: FleetGlb): Set<THREE.Object3D> {
  const meshes = new Set<THREE.Object3D>();
  for (const pair of glb.wheels) pair.wheel.traverse((node) => meshes.add(node));
  return meshes;
}

/**
 * Hang each wheel on a `WheelAxle`, sized so the tyre reaches from its fitted hub
 * to the road. The tyre keeps the width the fit gave it: width is along the
 * spin axis, so it cannot upset a turning wheel. `groundY` is in the same frame
 * as the fitted root.
 */
function mountWheels(glb: FleetGlb, groundY: number): void {
  glb.root.updateMatrixWorld(true);
  const hub = new THREE.Vector3();
  for (const pair of glb.wheels) {
    const steer = pair.steer!;
    const axle = new WheelAxle();
    axle.name = `Axle_${pair.tag}`;
    axle.size = (steer.getWorldPosition(hub).y - groundY) / (glb.root.scale.y * pair.radius);
    axle.position.copy(steer.position);
    steer.parent!.add(axle);
    axle.add(steer);
    steer.position.set(0, 0, 0);
    // rotate()/translate() reset named nodes to their rest pose.
    glb.restPositions.set(steer.name, steer.position.clone());
    const width = glb.root.scale.x / (glb.root.scale.y * axle.size);
    pair.wheel.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.scale(width, 1, 1);
    });
  }
  glb.root.updateMatrixWorld(true);
}

function requireNode(glb: FleetGlb, code: FleetCode, name: string): THREE.Object3D {
  const node = glb.node(name);
  if (!node) throw new Error(`Fleet ${code} is missing ${name}`);
  return node;
}

/** Fit one enclosed career GLB to the fixed bay. Applies the transform to glb.root. */
export function fitCareerGlb(glb: FleetGlb, vehicle: VehicleDef): CareerFitPlan {
  const code = CAREER_FLEET_MODEL[vehicle.id];
  if (!code) throw new Error(`No career fleet mapping for ${vehicle.id}`);
  const entry = FLEET_MODELS[code];
  if (!entry.deckSize) throw new Error(`Fleet ${code} is missing enclosed deck metadata`);
  const deckNode = glb.node('Deck0');
  const roofNode = glb.node('Roof');
  if (!deckNode || !roofNode) throw new Error(`Fleet ${code} is missing enclosed deck nodes`);
  glb.root.updateMatrixWorld(true);
  const deck = deckNode.getWorldPosition(new THREE.Vector3());
  const roofBounds = new THREE.Box3().setFromObject(roofNode);
  const interiorHeight = roofBounds.min.y - deck.y;
  const [W, H, D] = vehicle.grid;
  if (!(interiorHeight > 0.05) || !(deck.y > 0.05) || !(entry.deckSize[0] > 0.05) || !(entry.deckSize[1] > 0.05)) {
    throw new Error(`Fleet ${code} has invalid enclosed dimensions`);
  }
  const sy = H / interiorHeight;
  const sx = W / entry.deckSize[0];
  const sz = D / entry.deckSize[1];
  const transform: FitTransform = {
    scale: [sx, sy, sz],
    position: [W / 2 + sx * deck.x, -sy * deck.y, D / 2 + sz * deck.z],
    rotationY: Math.PI,
  };
  // Source Y -> world Y is -sy*deckY above the deck (so the roof underside
  // stays on the bay ceiling) and GROUND_Y + (1.1/deckY)*y below the deck (so
  // source ground lands on GROUND_Y and the deck floor stays at world 0).
  // In source space that is a compression of the below-deck band by k.
  const belowDeckK = -FLEET_GROUND_Y / (sy * deck.y);
  warpRestPose(glb, (point) => {
    if (point.y < deck.y) point.y = deck.y - (deck.y - point.y) * belowDeckK;
  });
  applyFitTransform(glb.root, transform);
  mountWheels(glb, FLEET_GROUND_Y);
  return {
    code,
    transform,
    source: {
      deck: vec3(deck),
      deckSize: [entry.deckSize[0], entry.deckSize[1]],
      interiorHeight: round(interiorHeight),
      roofMinY: round(roofBounds.min.y),
    },
    belowDeckK: round(belowDeckK * 10000) / 10000,
  };
}


/**
 * Fit one flatbed GLB to its cargo grid. Applies the transform to glb.root and
 * returns the deck-surface data needed by `deckSurfaceY`.
 */
export function fitFlatbedGlb(glb: FleetGlb, spec: FlatbedSpec): FlatbedFitPlan {
  const code = FLATBED_FLEET_MODEL[spec.id];
  if (!code) throw new Error(`No flatbed fleet mapping for ${spec.id}`);
  const entry = FLEET_MODELS[code];
  if (!entry.deckSize) throw new Error(`Fleet ${code} is missing flatbed deck metadata`);
  const isStep = code === 'SF44';
  const lowerNode = requireNode(glb, code, isStep ? 'Deck1' : 'Deck0');
  const upperNode = isStep ? requireNode(glb, code, 'Deck0') : null;
  glb.root.updateMatrixWorld(true);
  const lowerSrc = lowerNode.getWorldPosition(new THREE.Vector3());
  const upperSrc = upperNode ? upperNode.getWorldPosition(new THREE.Vector3()) : null;
  const [Wcells, Hcells, Dcells] = spec.grid;
  const W = Wcells * FLEET_CELL;
  const L = Dcells * FLEET_CELL;
  const H = Hcells * FLEET_CELL;
  const [zoneW, zoneLen] = entry.deckSize;
  const physicalW = zoneW + FLATBED_DECK_INSET.width;
  const physicalLow = zoneLen + FLATBED_DECK_INSET.length;
  const physicalUpper = isStep ? SF44_UPPER_ZONE_LENGTH + FLATBED_DECK_INSET.length : 0;

  const sx = W / physicalW;
  const sy = FLEET_BED_TOP / lowerSrc.y;
  let sz: number;
  let rootZ: number;
  let startZWorld: number;
  if (isStep) {
    sz = (L * SF44_LOW_GRID_FRACTION) / physicalLow;
    rootZ = -L / 2 - sz * (lowerSrc.z - physicalLow / 2);
    startZWorld = -L / 2 + L * SF44_LOW_GRID_FRACTION;
  } else {
    sz = L / physicalLow;
    rootZ = -sz * lowerSrc.z;
    startZWorld = L / 2;
  }
  const baseTransform: FitTransform = {
    scale: [sx, sy, sz],
    position: [-sx * lowerSrc.x, FLEET_BED_TOP - sy * lowerSrc.y, rootZ],
    rotationY: 0,
  };
  applyFitTransform(glb.root, baseTransform);
  const baseBounds = new THREE.Box3().setFromObject(glb.root);
  const allowedTipZ = L / 2 + FLATBED_BLOCK.front;
  let cabWarp: FlatbedFitPlan['cabWarp'] = null;
  if (baseBounds.max.z > allowedTipZ + 1e-4) {
    const factor = (allowedTipZ - startZWorld) / (baseBounds.max.z - startZWorld);
    cabWarp = { startZ: round(startZWorld), factor: round(factor * 10000) / 10000, baseTipZ: round(baseBounds.max.z) };
    const warpSourceZ = (sourceZ: number): number => {
      const worldZ = rootZ + sz * sourceZ;
      if (worldZ <= startZWorld) return sourceZ;
      const targetWorldZ = startZWorld + (worldZ - startZWorld) * factor;
      return (targetWorldZ - rootZ) / sz;
    };
    warpRestPose(glb, (point) => {
      point.z = warpSourceZ(point.z);
    });
    applyFitTransform(glb.root, baseTransform);
  }
  mountWheels(glb, 0);
  let upperDeck: FlatbedFitPlan['upperDeck'] = null;
  if (isStep) {
    upperDeck = {
      y: round(upperSrc!.y * sy),
      startZ: round(startZWorld),
      endZ: round(startZWorld + sz * physicalUpper),
    };
  }
  return { code, transform: baseTransform, upperDeck, cabWarp };
}

/** Pure deck surface lookup shared by the rig and the fit report. */
export function flatbedDeckSurfaceY(
  upperDeck: FlatbedFitPlan['upperDeck'],
  localZ: number,
  depth: number,
  bedTop = FLEET_BED_TOP,
): number {
  if (!upperDeck) return bedTop;
  const z0 = localZ - depth / 2;
  const z1 = localZ + depth / 2;
  if (z0 >= upperDeck.startZ) return upperDeck.y;
  if (z1 <= upperDeck.startZ) return bedTop;
  return localZ > upperDeck.startZ ? upperDeck.y : bedTop;
}

/**
 * Reports and probes are measured in the rig-local frame (the parent of
 * `glb.root`): flatbed rigs live at `truck.x` in Forklift Frenzy, so plain
 * world-space bounds/probes would be shifted by the truck's world X.
 */
function localFrameOf(glb: FleetGlb): { toLocal: THREE.Matrix4; toWorld: THREE.Matrix4 } {
  const parent = glb.root.parent;
  const toWorld = new THREE.Matrix4();
  if (parent) {
    parent.updateMatrixWorld(true);
    toWorld.copy(parent.matrixWorld);
  }
  return { toWorld, toLocal: toWorld.clone().invert() };
}

function toLocalPoint(glb: FleetGlb, point: THREE.Vector3): THREE.Vector3 {
  return point.clone().applyMatrix4(localFrameOf(glb).toLocal);
}

function localBox(glb: FleetGlb, object: THREE.Object3D): THREE.Box3 {
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(object);
  return box.applyMatrix4(localFrameOf(glb).toLocal);
}

/** Downward ray probe (rig-local x/z) against the loaded GLB; top deck hit below maxY or null. */
export function probeDeckSurfaceY(glb: FleetGlb, x: number, z: number, maxY = 2.4): number | null {
  glb.root.updateMatrixWorld(true);
  const { toWorld, toLocal } = localFrameOf(glb);
  const origin = new THREE.Vector3(x, 12, z).applyMatrix4(toWorld);
  const direction = new THREE.Vector3(0, -1, 0).transformDirection(toWorld);
  const ray = new THREE.Raycaster(origin, direction, 0, 30);
  const hits = ray.intersectObject(glb.root, true);
  let best: number | null = null;
  const point = new THREE.Vector3();
  for (const hit of hits) {
    point.copy(hit.point).applyMatrix4(toLocal);
    if (point.y <= maxY && (best === null || point.y > best)) best = point.y;
  }
  return best === null ? null : best;
}

function measureWheels(glb: FleetGlb, groundY: number): { contacts: FleetWheelContact[]; delta: number } {
  glb.root.updateMatrixWorld(true);
  const contacts: FleetWheelContact[] = [];
  let delta = 0;
  for (const pair of glb.wheels) {
    const bounds = localBox(glb, pair.wheel);
    const bottomY = round(bounds.min.y);
    const d = round(bottomY - groundY);
    contacts.push({ tag: pair.tag, bottomY, delta: d });
    delta = Math.max(delta, Math.abs(d));
  }
  return { contacts, delta: round(delta) };
}

function measureNonWheelMinY(glb: FleetGlb): number {
  const wheelSet = new Set<THREE.Object3D>();
  for (const pair of glb.wheels) {
    pair.steer?.traverse((node) => wheelSet.add(node));
    pair.wheel.traverse((node) => wheelSet.add(node));
  }
  let minY = Infinity;
  glb.root.updateMatrixWorld(true);
  glb.root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || wheelSet.has(mesh)) return;
    let cursor: THREE.Object3D | null = mesh;
    let inWheel = false;
    while (cursor) {
      if (wheelSet.has(cursor)) { inWheel = true; break; }
      cursor = cursor.parent;
    }
    if (inWheel) return;
    const bounds = localBox(glb, mesh);
    if (!bounds.isEmpty()) minY = Math.min(minY, bounds.min.y);
  });
  return minY;
}

function careerObservedPlacement(vehicleId: string): FleetFitReport['cargoPlacement'] {
  const levels = CAREER_LEVELS.filter((level) => level.vehicleId === vehicleId);
  if (!levels.length) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let pieces = 0;
  let supported = 0;
  for (const level of levels) {
    const vehicleGrid = VEHICLES.find((candidate) => candidate.id === vehicleId)?.grid ?? [0, 0, 0];
    for (const piece of level.solution) {
      const def = equipmentDef(piece.typeId);
      const dims = dimsFor(piece.up, piece.yaw, def.dims);
      const x0 = piece.pos[0], x1 = x0 + dims[0];
      const y0 = piece.pos[1], y1 = y0 + dims[1];
      const z0 = piece.pos[2], z1 = z0 + dims[2];
      minX = Math.min(minX, x0); maxX = Math.max(maxX, x1);
      minY = Math.min(minY, y0); maxY = Math.max(maxY, y1);
      minZ = Math.min(minZ, z0); maxZ = Math.max(maxZ, z1);
      pieces += 1;
      const inBay = x0 >= -0.001 && x1 <= vehicleGrid[0] + 0.001 && y0 >= -0.001 && y1 <= vehicleGrid[1] + 0.001 && z0 >= -0.001 && z1 <= vehicleGrid[2] + 0.001;
      if (inBay) supported += 1;
    }
  }
  return {
    levels: levels.length,
    pieces,
    x: [round(minX), round(maxX)],
    y: [round(minY), round(maxY)],
    z: [round(minZ), round(maxZ)],
    supportedPieces: supported,
  };
}

function flatbedObservedPlacement(flatbedKey: string, spec: FlatbedSpec): FleetFitReport['cargoPlacement'] {
  const levels = FORKLIFT_LEVELS.filter((level) => level.trucks.some((truck) => truck.flatbedId === flatbedKey));
  if (!levels.length) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let pieces = 0;
  let supported = 0;
  const W = spec.grid[0] * FLEET_CELL;
  const L = spec.grid[2] * FLEET_CELL;
  for (const level of levels) {
    for (const truck of level.trucks) {
      if (truck.flatbedId !== flatbedKey) continue;
      const state = new CargoState(spec);
      let index = 0;
      for (const entry of truck.cargo) {
        const load = FORKLIFT_LOADS[entry.loadId];
        if (!load) continue;
        for (let k = 0; k < entry.count; k += 1) {
          const place = state.findBestPlacement(load.equipmentType);
          if (!place) continue;
          state.place({ uid: `obs-${index}`, typeId: load.equipmentType, pos: place.pos, up: place.up, yaw: place.yaw });
          const dims = state.dimsOf(load.equipmentType, place.up, place.yaw);
          const x0 = (place.pos[0] - spec.grid[0] / 2) * FLEET_CELL;
          const x1 = x0 + dims[0] * FLEET_CELL;
          const y0 = place.pos[1] * FLEET_CELL;
          const y1 = y0 + dims[1] * FLEET_CELL;
          const z0 = (place.pos[2] - spec.grid[2] / 2) * FLEET_CELL;
          const z1 = z0 + dims[2] * FLEET_CELL;
          minX = Math.min(minX, x0); maxX = Math.max(maxX, x1);
          minY = Math.min(minY, y0); maxY = Math.max(maxY, y1);
          minZ = Math.min(minZ, z0); maxZ = Math.max(maxZ, z1);
          pieces += 1;
          // A shipped placement is supported when its footprint is a single
          // cargo-cell-aligned rectangle inside the legal grid (and, on SF44,
          // it does not straddle the step boundary at local z = +3.0).
          const inGrid = x0 >= -W / 2 - 0.001 && x1 <= W / 2 + 0.001 && z0 >= -L / 2 - 0.001 && z1 <= L / 2 + 0.001;
          const straddlesStep = spec.id === 'forklift-stepframe' && z0 < 3.0 && z1 > 3.0;
          if (inGrid && !straddlesStep) supported += 1;
          index += 1;
        }
      }
    }
  }
  return {
    levels: levels.length,
    pieces,
    x: [round(minX), round(maxX)],
    y: [round(minY), round(maxY)],
    z: [round(minZ), round(maxZ)],
    supportedPieces: supported,
  };
}

function fitBoxMin(min: FitVec3, max: FitVec3): FitBox {
  return { min, max };
}

function careerEnvelope(vehicle: VehicleDef): FitBox {
  const [W, H, D] = vehicle.grid;
  // The cargo bay itself. The cab is allowed to sit in front (-Z) and the rear
  // doors/tail lift behind (+Z); those are measured separately in `overhang`.
  return fitBoxMin([0, 0, 0], [W, H, D]);
}

function flatbedEnvelope(spec: FlatbedSpec): FitBox {
  const W = spec.grid[0] * FLEET_CELL;
  const L = spec.grid[2] * FLEET_CELL;
  return fitBoxMin(
    [-W / 2 - FLATBED_BLOCK.side, 0, -L / 2 - FLATBED_BLOCK.rear],
    [W / 2 + FLATBED_BLOCK.side, 6, L / 2 + FLATBED_BLOCK.front],
  );
}

function careerBay(vehicle: VehicleDef): FitBox {
  const [W, H, D] = vehicle.grid;
  return fitBoxMin([0, 0, 0], [W, H, D]);
}

function flatbedBay(spec: FlatbedSpec): FitBox {
  const W = spec.grid[0] * FLEET_CELL;
  const H = spec.grid[1] * FLEET_CELL;
  const L = spec.grid[2] * FLEET_CELL;
  return fitBoxMin([-W / 2, 0, -L / 2], [W / 2, FLEET_BED_TOP + H, L / 2]);
}

function check(name: string, actual: number, tolerance: number): FitCheck {
  const clean = round(actual);
  return { name, ok: Math.abs(clean) <= tolerance + 1e-9, tolerance, actual: clean };
}

/** Measure a fitted career GLB and build its fit report. */
export function buildCareerFitReport(
  vehicle: VehicleDef,
  glb: FleetGlb,
  plan: CareerFitPlan,
  context: { openHidden?: boolean } = {},
): FleetFitReport {
  const [W, H, D] = vehicle.grid;
  const groundY = FLEET_GROUND_Y;
  glb.root.updateMatrixWorld(true);
  const bounds3 = localBox(glb, glb.root);
  const bounds = boxOf(bounds3);
  const deckWorld = toLocalPoint(glb, requireNode(glb, plan.code, 'Deck0').getWorldPosition(new THREE.Vector3()));
  const roofMinY = localBox(glb, requireNode(glb, plan.code, 'Roof')).min.y;
  const wheels = measureWheels(glb, groundY);
  const bodyMinY = measureNonWheelMinY(glb);
  const scale = plan.transform.scale;
  const deckZone = FLEET_MODELS[plan.code].deckSize!;

  // Measured cargo support: ray probes at the four bay corners, edge midpoints and centre.
  const insetX = 0.02;
  const insetZ = 0.02;
  const probes: [number, number][] = [
    [insetX, insetZ], [W - insetX, insetZ], [insetX, D - insetZ], [W - insetX, D - insetZ],
    [W / 2, insetZ], [W / 2, D - insetZ], [insetX, D / 2], [W - insetX, D / 2], [W / 2, D / 2],
  ];
  const probeY = probes.map(([x, z]) => probeDeckSurfaceY(glb, x, z, 1.2));
  const hits = probeY.filter((value): value is number => value !== null);
  const deckActualY = hits.length ? round(hits.reduce((sum, value) => sum + value, 0) / hits.length) : null;
  const edgeSupported = probeY.every((value) => value !== null && Math.abs(value) <= FIT_TOLERANCE.supportSurface);
  const supportX: [number, number] = [round(deckWorld.x - (deckZone[0] * scale[0]) / 2), round(deckWorld.x + (deckZone[0] * scale[0]) / 2)];
  const supportZ: [number, number] = [round(deckWorld.z - (deckZone[1] * scale[2]) / 2), round(deckWorld.z + (deckZone[1] * scale[2]) / 2)];
  const shortfall: [number, number, number, number] = [
    round(Math.max(0, supportZ[0] - 0)), round(Math.max(0, D - supportZ[1])),
    round(Math.max(0, supportX[0] - 0)), round(Math.max(0, W - supportX[1])),
  ];

  // Doors / roller shutter: closed extents relative to the cargo bay.
  const leafNames = [...glb.nodes.keys()].filter((name) => /^Door-1$|^Door1$|^Slat\d+$/.test(name));
  let closedMinZ = Infinity;
  let closedMaxZ = -Infinity;
  for (const name of leafNames) {
    const node = glb.node(name);
    if (!node) continue;
    const box = localBox(glb, node);
    closedMinZ = Math.min(closedMinZ, box.min.z);
    closedMaxZ = Math.max(closedMaxZ, box.max.z);
  }
  const doorClearance = leafNames.length
    ? {
        closedMinZ: round(closedMinZ),
        closedMaxZ: round(closedMaxZ),
        beyondGridZ: round(closedMaxZ - D),
        openHidden: context.openHidden ?? false,
      }
    : null;

  // Side walls: outer X of the two wall groups that remain visible in the cutaway.
  const wallNames = [...glb.nodes.keys()].filter((name) => /^Wall-1_|^Wall1_|^Slider1_/.test(name));
  const wallBox = new THREE.Box3();
  for (const name of wallNames) {
    const node = glb.node(name);
    if (node) wallBox.union(localBox(glb, node));
  }
  const wallDelta = wallBox.isEmpty() ? 0 : Math.max(Math.abs(wallBox.min.x - 0), Math.abs(wallBox.max.x - W));

  const checks: FitCheck[] = [
    check('deck_y_at_bay_floor', (deckActualY ?? NaN) - 0, FIT_TOLERANCE.deckY),
    check('roof_underside_at_bay_ceiling', roofMinY - H, FIT_TOLERANCE.roofUnderside),
    check('wheel_contact_ground', wheels.delta, FIT_TOLERANCE.wheelContact),
    check('body_above_road', Math.min(0, bodyMinY - groundY), FIT_TOLERANCE.bodyAboveGround),
    check('walls_align_to_bay', wallDelta, FIT_TOLERANCE.wallAlign),
    check('cargo_support_covers_bay', Math.max(...shortfall), FIT_TOLERANCE.cargoSupport),
    check('cargo_floor_probe_y', (deckActualY ?? NaN) - 0, FIT_TOLERANCE.supportSurface),
  ];
  if (doorClearance) {
    checks.push(check('closed_doors_clear_cargo_bay', Math.max(0, D - closedMinZ), FIT_TOLERANCE.doorIntrusion));
    checks.push(check('closed_doors_within_bay_overhang', Math.max(0, closedMaxZ - D), FIT_TOLERANCE.doorBeyondGrid));
    if (context.openHidden !== undefined) checks.push({ name: 'open_doors_hidden', ok: context.openHidden, tolerance: 0, actual: context.openHidden ? 0 : 1 });
  }
  const placement = careerObservedPlacement(vehicle.id);
  if (placement) {
    const overflow = Math.max(0, W - placement.x[1], placement.x[0], H - placement.y[1], placement.y[0], D - placement.z[1], placement.z[0]);
    checks.push(check('shipped_cargo_inside_bay', overflow, FIT_TOLERANCE.cargoSupport));
  }

  return {
    kind: 'career',
    id: vehicle.id,
    code: plan.code,
    label: vehicle.name,
    measured: true,
    ok: checks.every((item) => item.ok),
    grid: [W, H, D],
    bay: careerBay(vehicle),
    bounds,
    envelope: careerEnvelope(vehicle),
    transform: { scale: [...plan.transform.scale] as FitVec3, position: [...plan.transform.position] as FitVec3, rotationY: plan.transform.rotationY },
    deckY: 0,
    deckActualY,
    groundY,
    upperDeck: null,
    wheelContactDelta: wheels.delta,
    wheelContact: wheels.contacts,
    doorClearance,
    cargoSupport: { x: supportX, z: supportZ, edgeSupported, shortfall },
    cargoPlacement: placement,
    overhang: {
      front: round(-bounds.min[2]),
      rear: round(bounds.max[2] - D),
      side: round(Math.max(-bounds.min[0], bounds.max[0] - W, 0)),
      belowGround: round(Math.max(0, groundY - bounds.min[1])),
    },
    checks,
    notes: [
      `below-deck source Y compressed by ${plan.belowDeckK} so source ground maps to GROUND_Y and the deck stays at 0`,
      'roof underside stays on the bay ceiling; Roof is hidden during loading (cutaway)',
    ],
  };
}

/** Measure a fitted flatbed GLB and build its fit report. */
export function buildFlatbedFitReport(spec: FlatbedSpec, glb: FleetGlb, plan: FlatbedFitPlan): FleetFitReport {
  const [Wc, Hc, Dc] = spec.grid;
  const W = Wc * FLEET_CELL;
  const H = Hc * FLEET_CELL;
  const L = Dc * FLEET_CELL;
  const groundY = 0;
  glb.root.updateMatrixWorld(true);
  const bounds3 = localBox(glb, glb.root);
  const bounds = boxOf(bounds3);
  const wheels = measureWheels(glb, groundY);
  const scale = plan.transform.scale;
  const entry = FLEET_MODELS[plan.code];
  const zone = entry.deckSize!;
  const physicalW = zone[0] + FLATBED_DECK_INSET.width;
  const physicalLow = zone[1] + FLATBED_DECK_INSET.length;
  const lower = toLocalPoint(glb, requireNode(glb, plan.code, plan.code === 'SF44' ? 'Deck1' : 'Deck0').getWorldPosition(new THREE.Vector3()));
  const upper = plan.upperDeck ? toLocalPoint(glb, requireNode(glb, plan.code, 'Deck0').getWorldPosition(new THREE.Vector3())) : null;

  const supportMinX = lower.x - (physicalW * scale[0]) / 2;
  const supportMaxX = lower.x + (physicalW * scale[0]) / 2;
  let supportMinZ: number;
  let supportMaxZ: number;
  if (plan.upperDeck) {
    supportMinZ = plan.upperDeck.startZ - physicalLow * scale[2];
    supportMaxZ = plan.upperDeck.endZ;
  } else {
    supportMinZ = lower.z - (physicalLow * scale[2]) / 2;
    supportMaxZ = lower.z + (physicalLow * scale[2]) / 2;
  }
  const shortfall: [number, number, number, number] = [
    round(Math.max(0, supportMinZ - -L / 2)),
    round(Math.max(0, L / 2 - supportMaxZ)),
    round(Math.max(0, supportMinX - -W / 2)),
    round(Math.max(0, W / 2 - supportMaxX)),
  ];

  // Probe the actual deck top surfaces at cargo-cell centres: cargo is always
  // placed on 0.5 m cells, so the four corner cells, edge cells and the centre
  // prove the support surface underneath every legal edge placement. On SF44
  // the cells either side of the step (z=2.75 low, z=3.25 raised) are probed
  // separately so the two-level surface is measured, not assumed.
  const cx = W / 2 - FLEET_CELL / 2;
  const lowEdgeZ = plan.upperDeck ? plan.upperDeck.startZ - FLEET_CELL / 2 : L / 2 - FLEET_CELL / 2;
  const probes: { x: number; z: number; expected: number }[] = plan.upperDeck
    ? [
        { x: -cx, z: -L / 2 + FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: cx, z: -L / 2 + FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: -cx, z: lowEdgeZ, expected: FLEET_BED_TOP },
        { x: cx, z: lowEdgeZ, expected: FLEET_BED_TOP },
        { x: 0, z: 0, expected: FLEET_BED_TOP },
        { x: -cx, z: plan.upperDeck.startZ + FLEET_CELL / 2, expected: plan.upperDeck.y },
        { x: cx, z: plan.upperDeck.startZ + FLEET_CELL / 2, expected: plan.upperDeck.y },
        { x: -cx, z: L / 2 - FLEET_CELL / 2, expected: plan.upperDeck.y },
        { x: cx, z: L / 2 - FLEET_CELL / 2, expected: plan.upperDeck.y },
        { x: 0, z: L / 2 - FLEET_CELL / 2, expected: plan.upperDeck.y },
      ]
    : [
        { x: -cx, z: -L / 2 + FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: cx, z: -L / 2 + FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: -cx, z: L / 2 - FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: cx, z: L / 2 - FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: 0, z: -L / 2 + FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: 0, z: L / 2 - FLEET_CELL / 2, expected: FLEET_BED_TOP },
        { x: -cx, z: 0, expected: FLEET_BED_TOP },
        { x: cx, z: 0, expected: FLEET_BED_TOP },
        { x: 0, z: 0, expected: FLEET_BED_TOP },
      ];
  const probeResults = probes.map((probe) => ({ ...probe, hit: probeDeckSurfaceY(glb, probe.x, probe.z, 2.6) }));
  const lowHits = probeResults.filter((probe) => probe.expected === FLEET_BED_TOP && probe.hit !== null).map((probe) => probe.hit!);
  const deckActualY = lowHits.length ? round(lowHits.reduce((sum, value) => sum + value, 0) / lowHits.length) : null;
  const edgeSupported = probeResults.every((probe) => probe.hit !== null && Math.abs(probe.hit - probe.expected) <= FIT_TOLERANCE.supportSurface);
  const upperActual = plan.upperDeck
    ? (() => {
        const hits = probeResults.filter((probe) => probe.expected === plan.upperDeck!.y && probe.hit !== null).map((probe) => probe.hit!);
        return hits.length ? round(hits.reduce((sum, value) => sum + value, 0) / hits.length) : null;
      })()
    : null;
  const lowSupportMaxZ = lower.z + (physicalLow * scale[2]) / 2;

  const checks: FitCheck[] = [
    check('deck_y_at_bed_top', (deckActualY ?? NaN) - FLEET_BED_TOP, FIT_TOLERANCE.deckY),
    check('wheel_contact_ground', wheels.delta, FIT_TOLERANCE.wheelContact),
    check('cargo_support_covers_grid', Math.max(...shortfall), FIT_TOLERANCE.cargoSupport),
    check('deck_probes_match_surface', edgeSupported ? 0 : 1, 0),
    check('silhouette_inside_x_envelope', Math.max(0, -W / 2 - FLATBED_BLOCK.side - bounds.min[0], bounds.max[0] - (W / 2 + FLATBED_BLOCK.side)), FIT_TOLERANCE.silhouette),
    check('silhouette_inside_rear_envelope', Math.max(0, -L / 2 - FLATBED_BLOCK.rear - bounds.min[2]), FIT_TOLERANCE.silhouette),
    check('silhouette_inside_front_envelope', Math.max(0, bounds.max[2] - (L / 2 + FLATBED_BLOCK.front)), FIT_TOLERANCE.silhouette),
    check('no_geometry_below_ground', Math.max(0, -bounds.min[1]), FIT_TOLERANCE.silhouette),
  ];
  if (plan.upperDeck) {
    checks.push(check('sf44_upper_deck_top', (upperActual ?? NaN) - plan.upperDeck.y, FIT_TOLERANCE.stepSurface));
    checks.push(check('sf44_step_on_cell_boundary', plan.upperDeck.startZ - 3.0, FIT_TOLERANCE.upperStartZ));
    checks.push(check('sf44_low_deck_reaches_step', lowSupportMaxZ - plan.upperDeck.startZ, FIT_TOLERANCE.upperStartZ));
    checks.push(check('sf44_upper_deck_covers_front_cells', Math.max(0, L / 2 - plan.upperDeck.endZ), FIT_TOLERANCE.upperEndZ));
  }
  const placement = flatbedObservedPlacement(Object.entries(FLATBEDS).find(([, candidate]) => candidate === spec)?.[0] ?? spec.id, spec);
  if (placement) {
    const unsupported = placement.pieces - placement.supportedPieces;
    checks.push(check('shipped_cargo_placements_supported', unsupported, 0));
  }

  return {
    kind: 'flatbed',
    id: spec.id,
    code: plan.code,
    label: spec.name,
    measured: true,
    ok: checks.every((item) => item.ok),
    grid: [W, H, L],
    bay: flatbedBay(spec),
    bounds,
    envelope: flatbedEnvelope(spec),
    transform: { scale: [...plan.transform.scale] as FitVec3, position: [...plan.transform.position] as FitVec3, rotationY: plan.transform.rotationY },
    deckY: FLEET_BED_TOP,
    deckActualY,
    groundY,
    upperDeck: plan.upperDeck ? { y: upperActual ?? plan.upperDeck.y, startZ: plan.upperDeck.startZ, endZ: plan.upperDeck.endZ } : null,
    wheelContactDelta: wheels.delta,
    wheelContact: wheels.contacts,
    doorClearance: null,
    cargoSupport: {
      x: [round(supportMinX), round(supportMaxX)],
      z: [round(supportMinZ), round(supportMaxZ)],
      edgeSupported,
      shortfall,
    },
    cargoPlacement: placement,
    overhang: {
      front: round(bounds.max[2] - L / 2),
      rear: round(-L / 2 - bounds.min[2]),
      side: round(Math.max(-bounds.min[0] - W / 2, bounds.max[0] - W / 2, 0)),
      belowGround: round(Math.max(0, -bounds.min[1])),
    },
    checks,
    notes: plan.upperDeck
      ? [
          `two-level deck: low main deck at ${FLEET_BED_TOP} m covers local z [${round(supportMinZ)}, ${plan.upperDeck.startZ}], raised deck at ${plan.upperDeck.y} m covers z [${plan.upperDeck.startZ}, ${plan.upperDeck.endZ}]; step lands on cargo-cell boundary z=3.0`,
          'placement surface uses the footprint centre when a manual footprint straddles the step; shipped FF010 auto-placements never straddle',
          `step riser band is centred on z=${plan.upperDeck.startZ}; a probe exactly on the edge reads ${probeDeckSurfaceY(glb, 0, plan.upperDeck.startZ, 2.6) ?? 'n/a'} m (riser lip sits slightly above the raised deck)`,
        ]
      : [
          `deck top pinned at BED_TOP ${FLEET_BED_TOP} m; physical deck scaled to cover the ${W} m × ${L} m cargo grid`,
          plan.cabWarp
            ? `cab/front ahead of z=${plan.cabWarp.startZ} compressed along Z by ${plan.cabWarp.factor} to stay inside the forklift blocking envelope (+${FLATBED_BLOCK.front} m)`
            : 'scaled cab already sits inside the forklift blocking envelope; no cab compression needed',
        ],
  };
}

/** Static design/plan rows for all 5 career trucks and 6 flatbeds (no GLB needed). */
export function getFleetFitPlan(): FleetFitReport[] {
  const rows: FleetFitReport[] = [];
  for (const vehicle of VEHICLES) {
    const code = CAREER_FLEET_MODEL[vehicle.id];
  if (!code) throw new Error(`No career fleet mapping for ${vehicle.id}`);
    rows.push({
      kind: 'career',
      id: vehicle.id,
      code,
      label: vehicle.name,
      measured: false,
      ok: true,
      grid: [vehicle.grid[0], vehicle.grid[1], vehicle.grid[2]],
      bay: careerBay(vehicle),
      bounds: null,
      envelope: careerEnvelope(vehicle),
      transform: null,
      deckY: 0,
      deckActualY: null,
      groundY: FLEET_GROUND_Y,
      upperDeck: null,
      wheelContactDelta: null,
      wheelContact: [],
      doorClearance: null,
      cargoSupport: { x: [0, vehicle.grid[0]], z: [0, vehicle.grid[2]], edgeSupported: true, shortfall: [0, 0, 0, 0] },
      cargoPlacement: careerObservedPlacement(vehicle.id),
      overhang: null,
      checks: [],
      notes: ['design target: deck fills bay footprint at Y=0, roof underside at bay ceiling H, wheels on GROUND_Y via below-deck suspension compression'],
    });
  }
  for (const [key, spec] of Object.entries(FLATBEDS)) {
    const code = FLATBED_FLEET_MODEL[spec.id];
    if (!code) throw new Error(`No flatbed fleet fit mapping for ${spec.id}`);
    const W = spec.grid[0] * FLEET_CELL;
    const L = spec.grid[2] * FLEET_CELL;
    const isStep = code === 'SF44';
    const upperDeck = isStep
      ? { y: round(FLEET_BED_TOP * (1.24 / 0.899)), startZ: round(-L / 2 + L * SF44_LOW_GRID_FRACTION), endZ: round(-L / 2 + L * SF44_LOW_GRID_FRACTION + 0.18 * (8 / 9.67) + 2.7 * (8 / 9.67)) }
      : null;
    rows.push({
      kind: 'flatbed',
      id: spec.id,
      code,
      label: spec.name,
      measured: false,
      ok: true,
      grid: [W, spec.grid[1] * FLEET_CELL, L],
      bay: flatbedBay(spec),
      bounds: null,
      envelope: flatbedEnvelope(spec),
      transform: null,
      deckY: FLEET_BED_TOP,
      deckActualY: null,
      groundY: 0,
      upperDeck,
      wheelContactDelta: null,
      wheelContact: [],
      doorClearance: null,
      cargoSupport: isStep
        ? { x: [-W / 2, W / 2], z: [-L / 2, upperDeck!.endZ], edgeSupported: true, shortfall: [0, 0, 0, 0] }
        : { x: [-W / 2, W / 2], z: [-L / 2, L / 2], edgeSupported: true, shortfall: [0, 0, 0, 0] },
      cargoPlacement: flatbedObservedPlacement(key, spec),
      overhang: null,
      checks: [],
      notes: ['design target: physical deck covers cargo grid at BED_TOP, wheels on y=0, silhouette inside the existing forklift blocking envelope'],
    });
  }
  return rows;
}

