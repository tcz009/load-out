import * as THREE from 'three';
import {rememberBorrowedResources,type Owned} from '../render/dispose-scene';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {cargoArtSpec,cargoArtUrl,fitCargoArt,type CargoArtSpec} from './cargo-art';
import { buildEquipmentModel } from '../render/equipment-models';
import {buildSupportPallet,supportPalletHeight,supportPalletVariant,PALLET_IDS,type PalletVariant} from '../render/pallet-models';
import { equipmentDef } from '../game/equipment';
import {
  FLEET_MODELS,
  FLATBED_FLEET_MODEL,
  FORKLIFT_FLEET_MODEL,
  FleetGlb,
  loadFleetGlb,
  type FleetCode,
} from '../render/fleet-glb';
import {
  FLEET_BED_TOP,
  FLEET_CELL,
  FLATBED_BLOCK,
  buildFlatbedFitReport,
  fitFlatbedGlb,
  flatbedDeckSurfaceY,
  type FlatbedFitPlan,
  type FleetFitReport,
} from '../render/fleet-fit';
import type { FlatbedSpec, ForkliftSpec, ForkliftLoadDef } from './forklift-data';
import { DROPSIDE_TRAVEL_SEC } from './flatbed-sizes';

export const CELL = FLEET_CELL;
export const BED_TOP = FLEET_BED_TOP;

/**
 * Measured outer X of the fitted DS35 `Sideboard-1` loading board in
 * truck-local metres: upright and at the Operate clip's full-down keyframe.
 * The existing 0.58 m forklift-side clearance is added when blocking.
 */
export const DROPSIDE_BOARD_OUTER = { up: 1.34, down: 1.78 } as const;
export { DROPSIDE_TRAVEL_SEC };
/** The supplied Operate clip's full-down keyframe for Sideboard-1. */
export const DROPSIDE_DOWN_QUATERNION = [0, 0, 0.8747889399528503, 0.48450422286987305] as const;

export type DropsidePhase = 'up' | 'opening' | 'down' | 'closing';

export interface DropsideState {
  supported: boolean;
  side: 'left' | null;
  phase: DropsidePhase;
  /** 0 = upright, 1 = fully hinged down. */
  progress: number;
  target: 'up' | 'down';
  source: 'glb' | 'procedural' | 'none';
  node: string | null;
  /** Current outer edge of the loading board in truck-local metres. */
  outerM: number;
  /** Left-side collision half-width including the 0.58 m forklift clearance. */
  blockHalfWidthM: number;
}

/** Probe height of the procedural fork blade top (mast pivot + carriage - fork half thickness). */
const PROCEDURAL_FORK_TOP = 0.12 + 0.34 - 0.18 + 0.075 / 2;
/** Fork blade top of the supplied GLB at its rest pose. */
const GLB_FORK_TOP_REST = 0.16 + 0.29 - 0.34 + 0.065;
/** Extra travel added to the GLB carriage so its fork top follows the procedural contact curve. */
const FORK_LIFT_OFFSET = PROCEDURAL_FORK_TOP - GLB_FORK_TOP_REST;

export type FleetGameplayStatus = 'loading' | 'glb' | 'fallback' | 'procedural';

export interface FleetGameplayState {
  code: FleetCode | null;
  assetId: string | null;
  status: FleetGameplayStatus;
  reason: string | null;
  /** Number of procedural visual roots switched off when the GLB activated. */
  hiddenProcedural: number;
}

function initialFleetState(code: FleetCode | null, reason: string | null = null): FleetGameplayState {
  return {
    code,
    assetId: code ? FLEET_MODELS[code].assetId : null,
    status: 'procedural',
    reason,
    hiddenProcedural: 0,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function beaconMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const found = new Set<THREE.MeshStandardMaterial>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      const standard = material as THREE.MeshStandardMaterial;
      if (standard && standard.isMeshStandardMaterial && /^Beacon/.test(standard.name)) found.add(standard);
    }
  });
  return [...found];
}

function hideProcedural(nodes: readonly THREE.Object3D[]): number {
  let hidden = 0;
  for (const node of nodes) {
    if (node.visible) hidden += 1;
    node.visible = false;
  }
  return hidden;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();
const sharedMaterials=new WeakSet<THREE.Material>();
export const isSharedForkliftMaterial=(m:THREE.Material)=>sharedMaterials.has(m);
const TAU = Math.PI * 2;

export function mat(color: string, rough = 0.68, metal = 0.05): THREE.MeshStandardMaterial {
  const key = `${color}:${rough}:${metal}`;
  let found = materials.get(key);
  if (!found) {
    found = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    materials.set(key, found);sharedMaterials.add(found);
  }
  return found;
}

export function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  color: string,
  opts: { metal?: number; rough?: number; shadow?: boolean; rot?: [number, number, number]; name?: string } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat(color, opts.rough ?? 0.68, opts.metal ?? 0.05));
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  mesh.castShadow = opts.shadow ?? true;
  mesh.receiveShadow = true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  radius: number,
  height: number,
  pos: [number, number, number],
  color: string,
  opts: { metal?: number; rough?: number; rot?: [number, number, number]; seg?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, opts.seg ?? 12),
    mat(color, opts.rough ?? 0.56, opts.metal ?? 0.15),
  );
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export interface ForkliftPose {
  steer: number;
  roll: number;
  lift: number;
  tilt: number;
  shift: number;
}

export interface ForkliftRig {
  root: THREE.Group;
  wheels: { pivot: THREE.Group; spin: THREE.Group; rear: boolean }[];
  mastPivot: THREE.Group;
  carriage: THREE.Group;
  chains: THREE.Mesh[];
  beaconMaterial: THREE.MeshStandardMaterial;
  liftTravel: number;
  wheelRadius: number;
  trackFront: number;
  trackRear: number;
  bodyTop: number;
  /** Honest fleet GLB state for this machine. */
  fleet: FleetGameplayState;
  fleetModel: FleetGlb | null;
  /** Lazy-load the mapped supplied GLB; never rejects, falls back to procedural. */
  loadFleetModel(): Promise<void>;
  /** Apply live controls to the GLB pivots when it is active (no-op otherwise). */
  syncFleet(pose: ForkliftPose): void;
  /** Pulse both the procedural and GLB beacon materials. */
  setBeaconGlow(glow: number): void;
  /** GLB ForkSocket anchor for carried cargo, or null while procedural. */
  forkSocket(): THREE.Object3D | null;
  dispose(): void;
}

export function buildForklift(spec: ForkliftSpec, visual?: {counterbalanceForkHalfSpread?:number}): ForkliftRig {
  // Fictional visual fit for the existing compact game dolly's paired channels.
  // Does not modify machine physics or the authored default art for other jobs.
  const adjustedSpread=spec.id==='counterbalance'?visual?.counterbalanceForkHalfSpread:undefined;
  const proceduralSpread=adjustedSpread??.3;
  const root = new THREE.Group();
  root.name = `forklift-${spec.id}`;
  const heavy = spec.kind === 'heavy';
  const rough = spec.kind === 'rough';
  const electric = spec.kind === 'electric';
  const tele = spec.kind === 'telehandler';
  const width = heavy ? 1.46 : electric ? 1.04 : 1.2;
  const wheelRadius = rough ? 0.4 : heavy ? 0.33 : 0.28;
  const bodyY = wheelRadius + (rough ? 0.28 : 0.2);
  const frontZ = spec.wheelbase / 2;
  const rearZ = -spec.wheelbase / 2;
  const track = width / 2 - 0.12;
  const wheels: ForkliftRig['wheels'] = [];

  const wheel = (x: number, z: number, radius: number, rear: boolean, widthWheel = 0.26): void => {
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    const spin = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, widthWheel, 16), mat('#1e2431', 0.82, 0.1));
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    spin.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, widthWheel + 0.025, 12), mat(rough ? '#ffd44d' : '#e9eff8', 0.35, 0.55));
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
    for (let i = 0; i < 6; i += 1) {
      const bolt = addBox(spin, [0.035, radius * 0.13, 0.07], [Math.cos((i / 6) * TAU) * radius * 0.29, Math.sin((i / 6) * TAU) * radius * 0.29, widthWheel / 2 + 0.01], '#34425a');
      bolt.rotation.x = 0;
    }
    pivot.add(spin);
    root.add(pivot);
    wheels.push({ pivot, spin, rear });
  };

  wheel(-track, frontZ, wheelRadius, false);
  wheel(track, frontZ, wheelRadius, false);
  wheel(-track, rearZ, wheelRadius, true, 0.29);
  wheel(track, rearZ, wheelRadius, true, 0.29);

  // Chassis and body.
  addBox(root, [width, 0.28, spec.wheelbase + 0.25], [0, bodyY - 0.18, 0], '#27314a', { metal: 0.15 });
  addBox(root, [width, 0.58, spec.wheelbase - 0.12], [0, bodyY + 0.25, 0], spec.color, { metal: 0.04 });
  addBox(root, [width * 1.02, 0.23, 0.36], [0, bodyY + 0.1, -spec.wheelbase / 2 - 0.3], heavy ? '#38415f' : '#39435c', { metal: 0.22 });
  addBox(root, [width * 0.88, 0.39, 0.3], [0, bodyY + 0.55, -spec.wheelbase / 2 - 0.26], '#45506b', { metal: 0.1 });
  addBox(root, [width * 0.86, 0.09, spec.wheelbase * 0.64], [0, bodyY + 0.55, -0.08], spec.accent, { metal: 0.08 });
  addBox(root, [width * 0.64, 0.25, 0.55], [0, bodyY + 0.49, -0.46], '#2b3551');
  addBox(root, [width * 0.62, 0.12, 0.5], [0, bodyY + 0.56, -0.34], '#1d2538', { rough: 0.83 });
  addBox(root, [width * 0.58, 0.55, 0.14], [0, bodyY + 0.83, -0.66], '#1d2538', { rough: 0.83, rot: [-0.08, 0, 0] });

  // Safety orange side stripe, electric battery pack and occasional branded badge.
  addBox(root, [0.035, 0.18, spec.wheelbase * 0.72], [-width / 2 - 0.02, bodyY + 0.38, 0], '#f5f7ff');
  addBox(root, [0.035, 0.18, spec.wheelbase * 0.72], [width / 2 + 0.02, bodyY + 0.38, 0], '#f5f7ff');
  if (electric) addBox(root, [width * 0.88, 0.43, 0.38], [0, bodyY + 0.51, -spec.wheelbase / 2 + 0.15], '#1e4250', { metal: 0.2 });
  if (heavy) {
    for (let i = -1; i <= 1; i += 1) addBox(root, [0.09, 0.12, 0.34], [i * 0.26, bodyY + 0.7, -spec.wheelbase / 2 - 0.05], '#f0f4fb', { metal: 0.3 });
  }

  // Four-post overhead guard and roof.
  const guardH = 1.95;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(root, [0.075, 1.1, 0.075], [sx * (width / 2 - 0.07), bodyY + guardH / 2 + 0.22, sz * 0.56], '#27324a', { metal: 0.25 });
  }
  for (const sz of [-1, 1]) addBox(root, [width, 0.09, 0.085], [0, bodyY + guardH * 0.72, sz * 0.56], '#27324a', { metal: 0.25 });
  for (const sx of [-1, 1]) addBox(root, [0.085, 0.09, 1.15], [sx * (width / 2 - 0.07), bodyY + guardH * 0.72, 0], '#27324a', { metal: 0.25 });
  for (let i = -2; i <= 2; i += 1) addBox(root, [0.055, 0.045, 1.12], [i * 0.19, bodyY + guardH * 0.71, 0], spec.accent, { metal: 0.15 });

  // Steering wheel, dash and a tiny cup holder for the crew.
  addBox(root, [width * 0.8, 0.08, 0.26], [0, bodyY + 0.78, 0.27], '#1d263b');
  addCylinder(root, 0.07, 0.06, [0, bodyY + 0.88, 0.2], '#151c2c', { rot: [Math.PI / 2, 0, 0] });
  addCylinder(root, 0.025, 0.4, [0, bodyY + 0.93, 0.1], '#e9eff8', { rot: [0.38, 0, 0], metal: 0.4 });

  // Mast, carriage, chains, hydraulic rams and forks.
  const mastPivot = new THREE.Group();
  mastPivot.position.set(0, 0.12, frontZ + 0.47);
  root.add(mastPivot);
  const mastH = spec.mastHeight;
  const railX = width * 0.32;
  for (const sx of [-1, 1]) {
    addBox(mastPivot, [0.105, mastH, 0.14], [sx * railX, mastH / 2, 0], '#2f3b53', { metal: 0.25 });
    addBox(mastPivot, [0.035, mastH * 0.86, 0.08], [sx * railX + sx * 0.005, mastH / 2, 0.07], '#8797ac', { metal: 0.5 });
    addCylinder(mastPivot, 0.048, mastH * 0.72, [sx * railX * 0.56, mastH / 2 + 0.1, 0.22], '#dfe8f1', { metal: 0.75, rough: 0.28 });
  }
  addBox(mastPivot, [railX * 2 + 0.12, 0.11, 0.13], [0, mastH - 0.05, 0], '#2b3650', { metal: 0.22 });
  addBox(mastPivot, [railX * 2 + 0.1, 0.08, 0.11], [0, mastH * 0.5, 0], '#2b3650', { metal: 0.22 });
  if (tele) {
    addBox(mastPivot, [0.5, 0.28, 2.6], [0, mastH * 0.72, 0.9], spec.color, { rot: [0.16, 0, 0] });
    addBox(mastPivot, [0.32, 0.2, 2.8], [0, mastH * 0.72 + 0.15, 1.0], '#34445f', { rot: [0.16, 0, 0] });
  }
  const carriage = new THREE.Group();
  carriage.position.set(0, 0.34, 0.2);
  mastPivot.add(carriage);
  addBox(carriage, [railX * 2 + 0.2, 0.4, 0.09], [0, 0.16, 0], '#33415e', { metal: 0.25 });
  for (let i = -2; i <= 2; i += 1) addBox(carriage, [0.085, 0.47, 0.035], [i * 0.16, 0.16, 0.075], '#dce7f4', { metal: 0.25 });
  for (const sx of [-1, 1]) {
    addBox(carriage, [0.105, 0.075, spec.forkLength], [sx * proceduralSpread, -0.18, spec.forkLength / 2], '#cdd9e5', { metal: 0.65, rough: 0.3 });
    addBox(carriage, [0.105, 0.2, 0.13], [sx * proceduralSpread, -0.06, 0.02], '#c8d6e5', { metal: 0.6, rough: 0.35 });
    addBox(carriage, [0.05, 0.075, spec.forkLength * 0.8], [sx * proceduralSpread, -0.13, spec.forkLength / 2], '#9bafc5', { metal: 0.5 });
  }
  const chains: THREE.Mesh[] = [];
  for (const sx of [-1, 0, 1]) {
    const cy = addBox(mastPivot, [0.026, 0.02, 0.055], [sx * railX * 0.78, 1, 0.11], '#242c3d', { metal: 0.4, shadow: false });
    for (let i = -2; i <= 2; i += 1) addBox(cy, [0.05, 0.02, 0.06], [0, 0, i * 0.001], '#242c3d', { shadow: false });
    chains.push(cy);
  }
  const beaconMaterial = new THREE.MeshStandardMaterial({ color: '#ffbc21', emissive: '#ff9d00', emissiveIntensity: 0.5 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.16, 12), beaconMaterial);
  beacon.position.set(-width * 0.25, bodyY + guardH + 0.31, -0.34);
  root.add(beacon);
  addCylinder(root, 0.14, 0.035, [beacon.position.x, beacon.position.y - 0.11, beacon.position.z], '#2e3751', { seg: 14 });
  const beaconLight = new THREE.PointLight('#ffb020', 0.7, 5, 2);
  beaconLight.position.copy(beacon.position);
  root.add(beaconLight);

  // Little headlight eyes make the forklift read as friendly from a distance.
  for (const sx of [-1, 1]) {
    addCylinder(root, 0.075, 0.03, [sx * width * 0.28, bodyY + 0.53, spec.wheelbase / 2 + 0.17], '#fff5bc', { rot: [Math.PI / 2, 0, 0], metal: 0.05 });
  }

  root.traverse((child) => {
    if (child instanceof THREE.Mesh) child.castShadow = child.castShadow ?? true;
  });

  const liftTravel = Math.max(1.6, mastH - 1.15);
  // The showroom reuses this builder for trim variants with their own ids; only
  // the four active gameplay machine ids have a fleet mapping.
  const fleetCode = FORKLIFT_FLEET_MODEL[spec.id] ?? null;
  const fleetState: FleetGameplayState = initialFleetState(fleetCode);
  const proceduralNodes = [...root.children];
  let fleetGlb: FleetGlb | null = null;
  let fleetLoad: Promise<void> | null = null;
  let fleetToken = 0;
  let fleetDisposed = false;
  let fleetBeacons: THREE.MeshStandardMaterial[] = [];

  const rig: ForkliftRig = {
    root,
    wheels,
    mastPivot,
    carriage,
    chains,
    beaconMaterial,
    liftTravel,
    wheelRadius,
    trackFront: frontZ,
    trackRear: rearZ,
    bodyTop: bodyY + guardH * 0.72,
    fleet: fleetState,
    fleetModel: null,
    loadFleetModel,
    syncFleet,
    setBeaconGlow,
    forkSocket,
    dispose,
  };

  function markFallback(error: unknown): void {
    fleetState.status = 'fallback';
    fleetState.reason = errorMessage(error);
    fleetState.hiddenProcedural = 0;
    beaconLight.visible = true;
  }

  function activateFleet(glb: FleetGlb): void {
    const code = fleetCode;
    if (!code) throw new Error('No fleet mapping for this machine');
    if (FLEET_MODELS[code].family !== 'forklift') throw new Error(`Fleet ${code} is not a forklift model`);
    for (const name of ['MastTilt', 'SlideRails', 'Carriage', 'SideShift', 'ForkSocket']) {
      if (!glb.node(name)) throw new Error(`Fleet ${code} is missing ${name}`);
    }
    glb.root.position.set(0, 0, 0);
    glb.root.rotation.set(0, 0, 0);
    glb.root.scale.set(1, 1, 1);
    // F25 has a single Tines mesh containing both disconnected blades, centred
    // at ±.29 in the supplied art. Translate the individual blades, not the
    // whole fork frame. FleetGlb owns this instance's geometry.
    if(adjustedSpread!==undefined&&code==='F25'){
      const seen=new Set<THREE.BufferGeometry>();
      glb.node('Tines')?.traverse(o=>{
        const m=o as THREE.Mesh;
        if(!m.isMesh||seen.has(m.geometry))return;
        seen.add(m.geometry);
        const position=m.geometry.getAttribute('position');
        for(let i=0;i<position.count;i++){
          const x=position.getX(i);
          position.setX(i,x+Math.sign(x)*(adjustedSpread-.29));
        }
        position.needsUpdate=true;m.geometry.computeBoundingBox();m.geometry.computeBoundingSphere();
      });
    }
    glb.setShadows(true, true);
    glb.setPaint(spec.color);
    fleetBeacons = beaconMaterials(glb.root);
    root.add(glb.root);
    fleetGlb = glb;
    rig.fleetModel = glb;
    fleetState.hiddenProcedural = hideProcedural(proceduralNodes);
    fleetState.status = 'glb';
    fleetState.reason = null;
  }

  function loadFleetModel(): Promise<void> {
    if (fleetLoad) return fleetLoad;
    if (fleetDisposed) return Promise.resolve();
    if (!fleetCode) {
      fleetState.reason = `No fleet mapping for ${spec.id}`;
      return Promise.resolve();
    }
    // T9 is playable in Telehandler Crew, but not in a flatbed forklift shift.
    if (spec.future||spec.separateJob) {
      fleetState.reason = 'Dedicated machine: Telehandler Crew';
      return Promise.resolve();
    }
    const token = ++fleetToken;
    const code = fleetCode;
    fleetState.status = 'loading';
    fleetState.reason = null;
    // The real machine has no lamp of its own. One that shines only until it arrives makes every surface in sight be built twice.
    beaconLight.visible = false;
    fleetLoad = loadFleetGlb(code)
      .then((glb) => {
        if (fleetDisposed || token !== fleetToken) {
          glb.dispose();
          return;
        }
        try {
          activateFleet(glb);
        } catch (error) {
          glb.dispose();
          markFallback(error);
        }
      })
      .catch((error: unknown) => {
        if (fleetDisposed || token !== fleetToken) return;
        markFallback(error);
      });
    return fleetLoad;
  }

  function syncFleet(pose: ForkliftPose): void {
    const glb = fleetGlb;
    if (!glb) return;
    // Tilt the whole mast (the supplied Tilt clip rotates MastTilt, rest at 0).
    glb.rotate('MastTilt', 'x', -pose.tilt * 0.24);
    // Split the calibrated lift across the two supplied carriage stages so the
    // fork contact surface stays on the procedural 0.3175 + lift*liftTravel curve.
    const half = (FORK_LIFT_OFFSET + pose.lift * liftTravel) / 2;
    glb.translate('SlideRails', 'y', half);
    glb.translate('Carriage', 'y', half);
    glb.translate('SideShift', 'x', pose.shift * 0.3);
    for (const pair of glb.wheels) {
      if (pair.steer) glb.rotate(pair.steer.name, 'y', pair.rear ? pose.steer * 0.52 : 0);
      glb.rotate(pair.wheel.name, 'x', pose.roll * (pair.rear ? 1 : 1.05));
    }
  }

  function setBeaconGlow(glow: number): void {
    beaconMaterial.emissiveIntensity = glow;
    for (const material of fleetBeacons) material.emissiveIntensity = glow;
  }

  function forkSocket(): THREE.Object3D | null {
    return fleetGlb ? fleetGlb.node('ForkSocket') : null;
  }

  function dispose(): void {
    if (fleetDisposed) return;
    fleetDisposed = true;
    fleetToken += 1;
    if (fleetGlb) {
      fleetGlb.dispose();
      fleetGlb = null;
      rig.fleetModel = null;
    }
    fleetBeacons = [];
  }

  return rig;
}

export interface FlatbedRig {
  root: THREE.Group;
  width: number;
  length: number;
  height: number;
  wheels: THREE.Object3D[];
  beaconMaterial: THREE.MeshStandardMaterial;
  /** Honest fleet GLB state for this lorry. */
  fleet: FleetGameplayState;
  fleetModel: FleetGlb | null;
  loadFleetModel(): Promise<void>;
  /** Spin all wheels (GLB nodes when active, procedural groups on fallback). */
  setWheelRoll(angle: number): void;
  /** Turn each wheel by the road the lorry has covered, over its own radius. Forwards is positive. */
  setWheelTravel(metres: number): void;
  setBeaconGlow(glow: number): void;
  /**
   * Top surface height for a cargo footprint centred at localZ. Flat decks are
   * always BED_TOP; SF44 returns the raised front deck height when a load lands
   * on its upper step (visual placement only, CargoState is unchanged).
   */
  deckSurfaceY(localZ: number, depth: number): number;
  /** Machine-readable flatbed fit / alignment report, or null while procedural. */
  getFitReport(): FleetFitReport | null;
  /**
   * Job-state controller for the 3.5T Dropside loading-side board. Supported
   * only for spec.style === 'dropside'; every other rig reports unsupported.
   */
  setDropsideOpen(open: boolean): void;
  updateDropside(dt: number): void;
  getDropsideState(): DropsideState;
  dispose(): void;
}

export function buildFlatbed(spec: FlatbedSpec): FlatbedRig {
  const root = new THREE.Group();
  root.name = `flatbed-${spec.id}`;
  const width = spec.grid[0] * CELL;
  const length = spec.grid[2] * CELL;
  const body = spec.bodyColor ?? spec.stripeColor;
  const cabColor = spec.cabColor;
  const stripe = spec.stripeColor;
  const chassisY = 0.74;
  const wheels: THREE.Object3D[] = [];

  // Twin chassis rails, cross-members, fuel tank and mudguards.
  for (const sx of [-1, 1]) addBox(root, [0.18, 0.22, length + 1.4], [sx * width * 0.28, chassisY, length * 0.06], '#263149', { metal: 0.2 });
  for (let i = -2; i <= 2; i += 1) addBox(root, [width * 0.62, 0.14, 0.16], [0, chassisY, (i * length) / 5.5], '#2b3650');
  addCylinder(root, 0.22, 0.58, [width / 2 + 0.08, 0.55, -length * 0.12], '#c9d3df', { rot: [0, 0, Math.PI / 2], metal: 0.35 });

  // The flatbed floor and bright dropside / flat-deck perimeter.
  addBox(root, [width, 0.15, length], [0, BED_TOP - 0.075, 0], body, { metal: 0.1 });
  addBox(root, [width - 0.16, 0.1, length - 0.18], [0, BED_TOP + 0.02, 0], '#cfd7e3', { rough: 0.75 });
  let dropsidePivot: THREE.Group | null = null;
  for (const sx of [-1, 1]) {
    const sideH = spec.style === 'dropside' ? 0.46 : 0.23;
    const loadingBoard = spec.style === 'dropside' && sx === -1;
    let holder: THREE.Group = root;
    let offsetX = 0;
    let offsetY = 0;
    if (loadingBoard) {
      dropsidePivot = new THREE.Group();
      dropsidePivot.name = 'procedural-dropside-loading';
      dropsidePivot.position.set(-(width / 2 + 0.015), BED_TOP, 0);
      root.add(dropsidePivot);
      holder = dropsidePivot;
      offsetX = dropsidePivot.position.x;
      offsetY = dropsidePivot.position.y;
    }
    addBox(holder, [0.095, sideH, length], [sx * (width / 2 + 0.015) - offsetX, BED_TOP + sideH / 2 - offsetY, 0], body, { metal: 0.12 });
    addBox(holder, [0.12, 0.055, length + 0.04], [sx * (width / 2 + 0.025) - offsetX, BED_TOP + sideH + 0.025 - offsetY, 0], stripe);
    for (let i = 0; i < 3; i += 1) addBox(holder, [0.045, sideH * 0.82, 0.07], [sx * (width / 2 + 0.075) - offsetX, BED_TOP + sideH / 2 - offsetY, -length / 2 + 0.45 + (i * (length - 0.9)) / 2], '#f4f7ff', { metal: 0.2 });
    for (const z of [-length / 2 + 0.3, length / 2 - 0.3]) addBox(holder, [0.055, 0.06, 0.085], [sx * (width / 2 + 0.07) - offsetX, BED_TOP - 0.02 - offsetY, z], '#f3d451', { metal: 0.3 });
  }
  addBox(root, [width, 0.65, 0.12], [0, BED_TOP + 0.32, -length / 2 + 0.05], body);
  addBox(root, [width, 0.06, 0.16], [0, BED_TOP + 0.66, -length / 2 + 0.05], stripe);
  for (const sx of [-1, 1]) {
    addBox(root, [0.15, 0.18, 0.07], [sx * width * 0.35, BED_TOP - 0.08, -length / 2 - 0.02], '#ff563f', { rough: 0.3 });
    addBox(root, [0.11, 0.08, 0.035], [sx * width * 0.25, BED_TOP - 0.1, -length / 2 - 0.04], '#fff5c2');
  }
  addBox(root, [width * 0.72, 0.15, 0.12], [0, 0.55, -length / 2 - 0.02], stripe, { metal: 0.1 });

  if (spec.stepFrame) {
    // A stepped chassis skirt is enough to make this trailer instantly different from the artic.
    for (const sx of [-1, 1]) {
      addBox(root, [0.22, 0.2, length * 0.44], [sx * width * 0.42, 0.63, -length * 0.25], '#2a3856');
      addBox(root, [0.22, 0.33, length * 0.48], [sx * width * 0.42, 0.74, length * 0.19], '#2a3856');
      addBox(root, [0.26, 0.07, length * 0.48], [sx * width * 0.42, 0.57, length * 0.19], stripe);
    }
  }

  // Cab: bumper, grille, headlights, windscreen, mirrors and roof. Deliberately British and friendly.
  const cabW = width * 0.92;
  const cabZ = length / 2 + 1.3;
  const cabFloor = 0.72;
  addBox(root, [cabW, 0.38, 1.85], [0, cabFloor + 0.35, cabZ], cabColor, { metal: 0.05 });
  addBox(root, [cabW * 0.92, 0.9, 1.5], [0, cabFloor + 0.92, cabZ + 0.03], cabColor, { metal: 0.05 });
  addBox(root, [cabW * 0.84, 0.7, 1.45], [0, cabFloor + 1.58, cabZ + 0.03], cabColor, { metal: 0.05 });
  addBox(root, [cabW * 0.96, 0.14, 1.72], [0, cabFloor + 1.98, cabZ], stripe, { metal: 0.06 });
  addBox(root, [cabW * 0.86, 0.5, 0.035], [0, cabFloor + 1.58, cabZ + 0.76], '#1b3557', { rough: 0.2, metal: 0.15, rot: [-0.1, 0, 0] });
  addBox(root, [0.035, 0.53, 0.95], [-cabW / 2 + 0.025, cabFloor + 1.55, cabZ + 0.2], '#1b3557', { rough: 0.2, metal: 0.15 });
  addBox(root, [0.035, 0.53, 0.95], [cabW / 2 - 0.025, cabFloor + 1.55, cabZ + 0.2], '#1b3557', { rough: 0.2, metal: 0.15 });
  addBox(root, [cabW * 0.63, 0.4, 0.04], [0, cabFloor + 0.93, cabZ + 0.8], '#222f43', { rough: 0.26 });
  for (let i = -2; i <= 2; i += 1) addBox(root, [0.085, 0.38, 0.035], [i * 0.11, cabFloor + 0.93, cabZ + 0.83], '#c8d2e0', { metal: 0.3 });
  addBox(root, [cabW * 0.92, 0.25, 0.18], [0, cabFloor + 0.21, cabZ + 0.93], '#edf3fb', { metal: 0.2 });
  addBox(root, [cabW * 0.7, 0.12, 0.09], [0, cabFloor + 0.24, cabZ + 1.02], '#1d263b');
  for (const sx of [-1, 1]) {
    addBox(root, [0.22, 0.16, 0.05], [sx * cabW * 0.3, cabFloor + 0.56, cabZ + 0.93], '#fff5bc', { rough: 0.25 });
    addBox(root, [0.085, 0.3, 0.34], [sx * (cabW / 2 + 0.13), cabFloor + 1.53, cabZ + 0.56], '#263149', { metal: 0.25 });
    addBox(root, [0.21, 0.035, 0.035], [sx * (cabW / 2 + 0.02), cabFloor + 1.53, cabZ + 0.56], '#303c53');
    addBox(root, [0.06, 0.16, 0.06], [sx * (cabW / 2 + 0.2), cabFloor + 1.42, cabZ + 0.56], '#ffd64d');
    addCylinder(root, 0.19, 0.16, [sx * (cabW * 0.4), cabFloor + 0.28, cabZ - 0.2], '#c7d2df', { rot: [0, 0, Math.PI / 2], metal: 0.35 });
  }
  addBox(root, [cabW * 0.7, 0.06, 0.18], [0, cabFloor + 2.08, cabZ + 0.45], '#f4f7ff', { metal: 0.2 });
  addBox(root, [0.18, 0.14, 0.1], [0, cabFloor + 2.1, cabZ + 0.4], '#ffb81c', { rough: 0.3 });

  const beaconMaterial = new THREE.MeshStandardMaterial({ color: '#ffb725', emissive: '#ff9b00', emissiveIntensity: 0.35 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 10), beaconMaterial);
  beacon.position.set(-cabW * 0.3, cabFloor + 2.2, cabZ + 0.1);
  root.add(beacon);

  const addAxle = (z: number): void => {
    const r = spec.style === 'dropside' ? 0.34 : spec.style === 'artic' ? 0.49 : 0.41;
    for (const sx of [-1, 1]) {
      const group = new THREE.Group();
      group.position.set(sx * (width / 2 - 0.09), r, z);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.29, 16), mat('#1e2431', 0.8, 0.1));
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      group.add(tyre);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.32, 12), mat('#d8e3ee', 0.35, 0.5));
      rim.rotation.z = Math.PI / 2;
      group.add(rim);
      root.add(group);
      wheels.push(group);
      addBox(root, [r * 2.2, 0.1, r * 1.85], [sx * (width / 2 - 0.14), r * 1.65, z], '#24304a').rotation.z = sx * -0.07;
    }
    addCylinder(root, 0.055, width * 0.95, [0, r, z], '#8996a8', { rot: [0, 0, Math.PI / 2], metal: 0.4 });
  };
  addAxle(cabZ - 0.1);
  addAxle(-length / 2 + 1.05);
  if (spec.axles >= 3) addAxle(-length / 2 + 2.05);
  if (spec.style === 'artic') addAxle(cabZ - 1.45);

  const fleetCode = FLATBED_FLEET_MODEL[spec.id] ?? null;
  const fleetState: FleetGameplayState = initialFleetState(fleetCode);
  const proceduralNodes = [...root.children];
  let fleetGlb: FleetGlb | null = null;
  let fleetLoad: Promise<void> | null = null;
  let fleetToken = 0;
  let fleetDisposed = false;
  let fleetBeacons: THREE.MeshStandardMaterial[] = [];
  let fleetRoll = 0;
  let fleetTravel = 0;
  let fleetFitPlan: FlatbedFitPlan | null = null;
  let fleetFitReport: FleetFitReport | null = null;
  const dropsideSupported = spec.style === 'dropside';
  const dropsideFallbackDown = new THREE.Quaternion(...DROPSIDE_DOWN_QUATERNION);
  let dropsideProgress = 0;
  let dropsideTarget = 0;
  let dropsideNode: THREE.Object3D | null = null;
  let dropsideRestQuat: THREE.Quaternion | null = null;
  let dropsideDownQuat: THREE.Quaternion | null = null;

  function applyDropsidePose(): void {
    if (!dropsideSupported) return;
    const progress = Math.max(0, Math.min(1, dropsideProgress));
    if (dropsideNode && dropsideRestQuat && dropsideDownQuat) {
      dropsideNode.quaternion.slerpQuaternions(dropsideRestQuat, dropsideDownQuat, progress);
    } else if (dropsidePivot) {
      dropsidePivot.quaternion.set(0, 0, 0, 1).slerp(dropsideFallbackDown, progress);
    }
  }

  function bindDropsideFromGlb(glb: FleetGlb): void {
    if (!dropsideSupported) return;
    dropsideNode = glb.node('Sideboard-1');
    if (!dropsideNode) return;
    dropsideRestQuat = glb.restQuaternions.get('Sideboard-1')?.clone() ?? new THREE.Quaternion();
    dropsideDownQuat = dropsideFallbackDown.clone();
    const operate = glb.animations.find((clip) => clip.name === 'Operate');
    const track = operate?.tracks.find((candidate) => candidate.name === 'Sideboard-1.quaternion');
    if (track && track.times.length >= 2 && track.values.length >= 8) {
      const mid = track.times[Math.floor((track.times.length - 1) / 2)] ?? 0;
      let downIndex = 1;
      for (let i = 1; i < track.times.length; i += 1) {
        if (Math.abs(track.times[i]! - mid) < Math.abs(track.times[downIndex]! - mid)) downIndex = i;
      }
      dropsideRestQuat.fromArray(track.values as unknown as number[], 0);
      dropsideDownQuat.fromArray(track.values as unknown as number[], downIndex * 4);
    }
    applyDropsidePose();
  }

  const rig: FlatbedRig = {
    root,
    width,
    length,
    height: BED_TOP,
    wheels,
    beaconMaterial,
    fleet: fleetState,
    fleetModel: null,
    loadFleetModel,
    setWheelRoll,
    setWheelTravel,
    setBeaconGlow,
    deckSurfaceY,
    getFitReport,
    setDropsideOpen,
    updateDropside,
    getDropsideState,
    dispose,
  };

  function markFallback(error: unknown): void {
    fleetState.status = 'fallback';
    fleetState.reason = errorMessage(error);
    fleetState.hiddenProcedural = 0;
  }

  /**
   * Fit the flatbed GLB to the existing cargo grid and forklift blocking
   * envelope (see fitFlatbedGlb in render/fleet-fit.ts): the physical deck top
   * covers the grid at BED_TOP, source ground (wheel bottoms) lands on y = 0,
   * and any cab nose that would poke past the +3.15 m blocking allowance is
   * compressed ahead of the loading surface. SF44 keeps both decks: the low
   * Deck1 carries the rear 80% of the grid and the raised Deck0 the front 20%,
   * with the step exactly on the cargo-cell boundary at local z = +3.0 m.
   */
  function activateFleet(glb: FleetGlb): void {
    const code = fleetCode;
    if (!code) throw new Error('No fleet mapping for this lorry');
    if (FLEET_MODELS[code].family !== 'flatbed') throw new Error(`Fleet ${code} is not a flatbed model`);
    const plan = fitFlatbedGlb(glb, spec);
    glb.setShadows(true, true);
    glb.setPaint(spec.cabColor);
    fleetBeacons = beaconMaterials(glb.root);
    root.add(glb.root);
    fleetGlb = glb;
    rig.fleetModel = glb;
    fleetFitPlan = plan;
    fleetFitReport = buildFlatbedFitReport(spec, glb, plan);
    bindDropsideFromGlb(glb);
    fleetState.hiddenProcedural = hideProcedural(proceduralNodes);
    fleetState.status = 'glb';
    fleetState.reason = null;
    if (fleetRoll !== 0) setWheelRoll(fleetRoll);
    if (fleetTravel !== 0) setWheelTravel(fleetTravel);
  }

  function loadFleetModel(): Promise<void> {
    if (fleetLoad) return fleetLoad;
    if (fleetDisposed) return Promise.resolve();
    if (!fleetCode) {
      fleetState.reason = `No fleet mapping for ${spec.id}`;
      return Promise.resolve();
    }
    const token = ++fleetToken;
    const code = fleetCode;
    fleetState.status = 'loading';
    fleetState.reason = null;
    fleetLoad = loadFleetGlb(code)
      .then((glb) => {
        if (fleetDisposed || token !== fleetToken) {
          glb.dispose();
          return;
        }
        try {
          activateFleet(glb);
        } catch (error) {
          glb.dispose();
          markFallback(error);
        }
      })
      .catch((error: unknown) => {
        if (fleetDisposed || token !== fleetToken) return;
        markFallback(error);
      });
    return fleetLoad;
  }

  function setWheelRoll(angle: number): void {
    fleetRoll = angle;
    const glb = fleetGlb;
    if (glb) {
      for (const pair of glb.wheels) glb.rotate(pair.wheel.name, 'x', angle);
      return;
    }
    for (const wheel of wheels) wheel.rotation.x = angle;
  }

  function setWheelTravel(metres: number): void {
    fleetTravel = metres;
    if (fleetGlb) {
      fleetGlb.rollWheels(metres);
      return;
    }
    // Built wheels stand on the road, so the hub height is the radius.
    const scale = root.getWorldScale(new THREE.Vector3()).y;
    for (const wheel of wheels) wheel.rotation.x = metres / (wheel.position.y * scale);
  }

  function setBeaconGlow(glow: number): void {
    beaconMaterial.emissiveIntensity = glow;
    for (const material of fleetBeacons) material.emissiveIntensity = glow;
  }

  function setDropsideOpen(open: boolean): void {
    if (!dropsideSupported) return;
    dropsideTarget = open ? 1 : 0;
  }

  function updateDropside(dt: number): void {
    if (!dropsideSupported) return;
    const before = dropsideProgress;
    const step = Math.max(0, dt) / DROPSIDE_TRAVEL_SEC;
    if (dropsideProgress < dropsideTarget) dropsideProgress = Math.min(dropsideTarget, dropsideProgress + step);
    else if (dropsideProgress > dropsideTarget) dropsideProgress = Math.max(dropsideTarget, dropsideProgress - step);
    if (dropsideProgress !== before) applyDropsidePose();
  }

  function getDropsideState(): DropsideState {
    const halfWidth = width / 2;
    if (!dropsideSupported) {
      return {
        supported: false,
        side: null,
        phase: 'up',
        progress: 0,
        target: 'up',
        source: 'none',
        node: null,
        outerM: halfWidth,
        blockHalfWidthM: halfWidth + FLATBED_BLOCK.side,
      };
    }
    const progress = dropsideProgress;
    const phase: DropsidePhase = dropsideTarget > progress ? 'opening'
      : dropsideTarget < progress ? 'closing'
        : dropsideTarget === 1 ? 'down' : 'up';
    const outerM = DROPSIDE_BOARD_OUTER.up + (DROPSIDE_BOARD_OUTER.down - DROPSIDE_BOARD_OUTER.up) * progress;
    return {
      supported: true,
      side: 'left',
      phase,
      progress,
      target: dropsideTarget === 1 ? 'down' : 'up',
      source: dropsideNode ? 'glb' : 'procedural',
      node: dropsideNode ? 'Sideboard-1' : dropsidePivot ? dropsidePivot.name : null,
      outerM,
      blockHalfWidthM: outerM + FLATBED_BLOCK.side,
    };
  }

  function deckSurfaceY(localZ: number, depth: number): number {
    if (!fleetGlb || !fleetFitPlan) return BED_TOP;
    return flatbedDeckSurfaceY(fleetFitPlan.upperDeck, localZ, depth, BED_TOP);
  }

  function getFitReport(): FleetFitReport | null {
    return fleetFitReport ? (JSON.parse(JSON.stringify(fleetFitReport)) as FleetFitReport) : null;
  }

  function dispose(): void {
    if (fleetDisposed) return;
    fleetDisposed = true;
    fleetToken += 1;
    if (fleetGlb) {
      fleetGlb.dispose();
      fleetGlb = null;
      rig.fleetModel = null;
    }
    fleetBeacons = [];
    fleetFitPlan = null;
    fleetFitReport = null;
  }

  return rig;
}

export interface CargoVisual {
  group: THREE.Group;
  model: THREE.Object3D;
  dims: [number, number, number];
  borrowed:ReadonlySet<Owned>;loadArt:()=>Promise<void>;disposeArt:()=>void;artState:'procedural'|'loading'|'glb'|'fallback';
}

/** Compact offline visuals for the four mismatched load skins; real GLBs
 * replace them on availability. No simulation values are derived here. */
function cargoArtFallback(spec:CargoArtSpec){
  const g=new THREE.Group(),steel='#b9c6cf',dark='#434d58',blue='#376dac';
  const box=(size:[number,number,number],pos:[number,number,number],color:string)=>addBox(g,size,pos,color,{rough:.75});
  if(spec.assetId==='heras-stillage'){
    box([3.0,.16,1.2],[0,.10,0],blue);
    for(const x of [-1.42,1.42])for(const z of [-.5,.5])box([.10,.75,.10],[x,.43,z],blue);
    for(const x of [-1.42,1.42])box([.1,.1,1.2],[x,.55,0],blue);
    for(let j=0;j<4;j++){const z=(j-1.5)*.24;
      for(const x of [-1.32,1.32])box([.06,1.55,.06],[x,.91,z],steel);
      for(const y of [.19,1.65])box([2.7,.06,.06],[0,y,z],steel);
      for(let x=-1.24;x<1.3;x+=.20)box([.016,1.42,.017],[x,.91,z],steel);
      for(let y=.31;y<1.6;y+=.18)box([2.64,.015,.016],[0,y,z],steel);
    }
  }else if(spec.assetId==='mojo-front-barrier'){
    box([1.55,.07,1.0],[0,.035,0],steel);
    box([1.48,.94,.09],[0,.57,-.13],dark);
    for(let x=-.65;x<=.70;x+=.055)box([.019,.92,.02],[x,.57,-.07],steel);
    for(const x of [-.73,0,.73])box([.065,1.0,.07],[x,.59,-.13],steel);
    for(const y of [.115,1.07])box([1.55,.07,.08],[0,y,-.13],steel);
    for(const x of [-.65,.65]){const brace=box([.055,1.02,.055],[x,.49,-.3],steel);brace.rotation.x=-.42;}
  }else if(spec.assetId==='flooring-heavy-trackway-mat'){
    box([3.22,.12,1.54],[0,.06,0],dark);
    for(let x=-1.52;x<1.55;x+=.22)for(let z=-.65;z<.71;z+=.24)box([.12,.023,.10],[x,.13,z],'#59616a');
    for(const x of [-1.48,1.48])for(const z of [-.66,.66])box([.17,.04,.18],[x,.13,z],steel);
  }else if(spec.assetId==='festival-ballast'){
    box([1.10,.87,.80],[0,.435,0],'#b0afb0');
    for(const x of [-.26,.26]){box([.04,.13,.04],[x,.91,0],dark);box([.18,.04,.04],[x+.07,.98,0],dark);box([.04,.13,.04],[x+.14,.91,0],dark);}
  }else throw new Error('No fallback cargo art for '+spec.assetId);
  return g;
}

/** Existing kit model wrapped in a bright pallet, scaled from LOAD OUT cells to forklift world metres. */
export function buildCargoVisual(load: ForkliftLoadDef): CargoVisual {
  const def = equipmentDef(load.equipmentType);
  const outer = new THREE.Group();
  outer.name = `ff-load-${load.id}`;
  outer.scale.setScalar(CELL);
  const [w, h, d] = def.dims;
  const pallet=buildSupportPallet(w,h,d,supportPalletVariant(load.id));outer.add(pallet);
  const spec=cargoArtSpec(load.id);
  // Native kit files are streamed on first use, so show the right kind of load
  // even in a cold/offline session. The feet use the existing rubber-foot
  // prototype; these other small fallbacks represent the labelled stock only.
  let fallbackTemplate:THREE.Group|null=null;
  const fallback=spec&&!spec.procedural?(fallbackTemplate=cargoArtFallback(spec)):null;
  const model = spec?fitCargoArt(fallback??buildEquipmentModel(load.equipmentType),[w,h,d],spec):buildEquipmentModel(load.equipmentType).clone(true);
  const ownPallet=load.equipmentType==='cable-ramp-pallet'||PALLET_IDS.includes(load.equipmentType as PalletVariant);
  if(!spec&&!ownPallet){
    // Fit the stock above the open support, retaining original collision dimensions.
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    const bottom=-h/2+supportPalletHeight(h),stackOffset=load.id.startsWith('steeldeck_')?.3:0,scale=Math.min(1,(h-supportPalletHeight(h)-stackOffset)/Math.max(.001,size.y));
    model.scale.y*=scale;model.position.y=bottom-bounds.min.y*scale;
  }
  if (load.id.startsWith('steeldeck_')) {
    // A forklift "stack" should look like several decks, not a single lonely slab.
    const second = model.clone(true);
    second.position.y += 0.3;
    outer.add(second);
  }
  outer.add(model);
  if(spec)pallet.visible=spec.keepPallet;
  else if(ownPallet)pallet.visible=false;
  const assetId=spec?.assetId??(load.equipmentType==='base_plate_dolly'?'base-plate-dolly':load.equipmentType);
  const url=spec?.procedural?undefined:cargoArtUrl(assetId);
  let alive=true,owned:THREE.Group|null=null;
  const dispose=(g:THREE.Group)=>{const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();g.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);}}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());};
  // Fallback boxes use the long-lived shared mat() cache; only their own
  // geometries are disposable here, never the shared material instances.
  const releaseFallback=()=>{if(fallbackTemplate){model.removeFromParent();const geo=new Set<THREE.BufferGeometry>();fallbackTemplate.traverse(o=>{if(o instanceof THREE.Mesh)geo.add(o.geometry);});geo.forEach(g=>g.dispose());fallbackTemplate=null;}};
  const borrowed=new Set<Owned>();rememberBorrowedResources(pallet,borrowed);if(!fallbackTemplate)rememberBorrowedResources(model,borrowed);else model.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(isSharedForkliftMaterial(m))borrowed.add(m);});
  const art:CargoVisual={group:outer,model,borrowed,dims:[w,h,d],artState:'procedural',async loadArt(){
    if(!url||!alive)return;art.artState='loading';
    let root:THREE.Group|null=null;
    try{
      root=(await new GLTFLoader().loadAsync(url)).scene;
      if(!alive){dispose(root);return;}
      let fitted:THREE.Group;
      if(spec)fitted=fitCargoArt(root,[w,h,d],spec);
      else{const b=new THREE.Box3().setFromObject(root),size=b.getSize(new THREE.Vector3()),centre=b.getCenter(new THREE.Vector3()),scale=Math.min(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z));root.position.sub(centre).multiplyScalar(scale);root.scale.multiplyScalar(scale);if(ownPallet)root.position.y-=(h-size.y*scale)/2;fitted=root;}
      fitted.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
      model.visible=false;releaseFallback();pallet.visible=spec?.keepPallet??false;
      outer.add(fitted);owned=fitted;art.artState='glb';
    }catch{if(root)dispose(root);if(alive)art.artState='fallback';}
  },disposeArt(){alive=false;releaseFallback();if(owned){owned.removeFromParent();dispose(owned);owned=null;}}};return art;
}
