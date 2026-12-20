/**
 * Vehicle Asset Studio — showroom rig assembly.
 *
 * Reuses the existing Forklift Frenzy rig builders (`buildForklift`, `buildFlatbed`)
 * without touching them, adds the showroom-only classes (3.5T diesel, 5T heavy, three
 * telehandler classes, box / curtainsider / loader-crane commercial variants), and
 * wraps every machine in one animation contract.
 *
 * Pipeline per rig:
 *   1. build raw geometry (shared `mat()` materials from forklift-rigs)
 *   2. build all interchangeable attachments + family trim
 *   3. clone every material (so colour, livery, wireframe and lights never leak back
 *      into the gameplay rigs), tagging the body / accent / cab / stripe / lamp roles
 *   4. add canvas decals and number plates (browser only; skipped in node tests)
 *   5. add hidden-by-default collision proxy + attachment-point marker overlays
 *   6. measure deterministic model stats (overlays excluded)
 *   7. return a handle with update / colours / overlays / metrics / dispose
 *
 * Nothing here changes Forklift Frenzy data, physics, collision or saves.
 */
import * as THREE from 'three';
import {
  BED_TOP,
  addBox,
  addCylinder,
  buildFlatbed,
  buildForklift,
  mat,
  type FlatbedRig,
  type ForkliftRig,
} from '../forklift/forklift-rigs';
import { FLATBEDS, FORKLIFTS, type FlatbedSpec, type ForkliftSpec } from '../forklift/forklift-data';
import { buildAttachmentGroup } from './attachments';
import {
  buildTelehandlerParts,
  teleTipDistance,
  telehandlerSpec,
  type TelehandlerParts,
} from './telehandler-rig';
import {
  attachmentById,
  attachmentsFor,
  effectiveAttachment,
  resolveColorHex,
  resolveLivery,
  steerFactors,
  maxSteerRadians,
  type AttachmentId,
  type ResolvedLivery,
  type ShowroomVehicle,
} from './vehicle-catalog';
import { clamp, computeModelStats, type ModelStats } from './vehicle-stats';
import type { ControlState, LiveMetrics, OverlayState } from './showroom-types';

/* -------------------------------------------------------------------------- */
/* Public handle                                                               */
/* -------------------------------------------------------------------------- */

export interface RigFrame {
  controls: ControlState;
  dt: number;
  time: number;
  reducedMotion: boolean;
}

export interface ShowroomRigHandle {
  vehicle: ShowroomVehicle;
  root: THREE.Group;
  /** Measured once at build with the default attachment; overlays excluded. */
  stats: ModelStats;
  update(frame: RigFrame): void;
  setColors(bodyHex: string, livery: ResolvedLivery): void;
  setWireframe(on: boolean): void;
  setCollisionProxy(on: boolean): void;
  setMarkers(on: boolean): void;
  getMetrics(): LiveMetrics;
  dispose(): void;
}

const ZERO_METRICS: LiveMetrics = {
  tipHeightM: null,
  tipReachM: null,
  carriageHeightM: null,
  boomElevationDeg: 0,
  boomExtend: 0,
  attachmentTiltDeg: 0,
  stabiliserAmount: 0,
  effectiveSteerDeg: 0,
  rollRad: 0,
};

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/* -------------------------------------------------------------------------- */
/* Small canvas helpers (guarded so node tests can build rigs without a DOM)   */
/* -------------------------------------------------------------------------- */

const FONT_STACK = "'Nunito', 'Arial Rounded MT Bold', Arial, sans-serif";

function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined' || !document || typeof document.createElement !== 'function') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    return { canvas, ctx };
  } catch {
    return null;
  }
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function finishTexture(canvas: HTMLCanvasElement, name: string): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = name;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Dark navy brand badge with amber stripe — legible on every body colour. */
function makeBrandTexture(vehicle: ShowroomVehicle): THREE.CanvasTexture | null {
  const made = createCanvas(640, 168);
  if (!made) return null;
  const { canvas, ctx } = made;
  // Transparent canvas; draw the badge.
  ctx.clearRect(0, 0, 640, 168);
  roundedRectPath(ctx, 4, 8, 632, 152, 28);
  ctx.fillStyle = 'rgba(11, 18, 38, 0.93)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffd43b';
  ctx.stroke();
  // Amber chevron block.
  ctx.fillStyle = '#ffd43b';
  roundedRectPath(ctx, 30, 38, 18, 92, 9);
  ctx.fill();
  roundedRectPath(ctx, 58, 38, 10, 92, 5);
  ctx.fill();
  // Brand line.
  ctx.fillStyle = '#fff8e7';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `900 66px ${FONT_STACK}`;
  ctx.fillText('LOAD OUT', 94, 70);
  // Fleet strap line.
  ctx.fillStyle = '#ffd43b';
  ctx.font = `800 26px ${FONT_STACK}`;
  const fleet = `EVENT CREW  ·  ${vehicle.badge}  ·  ${vehicle.short.toUpperCase()}`;
  ctx.fillText(fleet, 98, 122, 510);
  return finishTexture(canvas, `vs-brand-${vehicle.id}`);
}

/** UK-style number plate. */
function makePlateTexture(text: string): THREE.CanvasTexture | null {
  const made = createCanvas(256, 64);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.fillStyle = '#f3f0e4';
  ctx.fillRect(0, 0, 256, 64);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#101728';
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#101728';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 38px ${FONT_STACK}`;
  ctx.fillText(text.slice(0, 12), 128, 35, 224);
  return finishTexture(canvas, `vs-plate-${text.replace(/\s+/g, '-').toLowerCase()}`);
}

/** Small dark pill label used by the attachment-point markers. */
function makeMarkerTexture(text: string, color: string): THREE.CanvasTexture | null {
  const made = createCanvas(256, 62);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.clearRect(0, 0, 256, 62);
  roundedRectPath(ctx, 3, 3, 250, 56, 16);
  ctx.fillStyle = 'rgba(6, 12, 26, 0.9)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = '#f4f7ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 26px ${FONT_STACK}`;
  ctx.fillText(text.toUpperCase().slice(0, 18), 128, 33, 224);
  return finishTexture(canvas, `vs-marker-${text.toLowerCase().replace(/\s+/g, '-')}`);
}

function normaliseHex(value: string): string {
  let hex = value.trim().toLowerCase();
  if (!hex.startsWith('#')) hex = `#${hex}`;
  if (hex.length === 4) hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  return hex;
}

/* -------------------------------------------------------------------------- */
/* Material cloning and roles                                                 */
/* -------------------------------------------------------------------------- */

interface MaterialSet {
  /** Every cloned material on the rig. */
  all: THREE.Material[];
  /** Cloned materials per recolourable role. */
  role: Record<string, THREE.MeshStandardMaterial[]>;
  cloneOf(original: THREE.Material): THREE.Material;
  lightMats: THREE.MeshStandardMaterial[];
}

/**
 * Clone every material on a rig so the studio can recolour, wireframe and light it
 * without touching the shared `mat()` cache used by Forklift Frenzy gameplay.
 * Materials are assigned roles by matching their original colour to the vehicle's
 * body / accent / cab / stripe hexes; the existing lamp colour becomes `light`.
 */
function cloneForShowroom(root: THREE.Object3D, roleHexes: Record<string, string>): MaterialSet {
  const roleByHex = new Map<string, string>();
  for (const [role, hex] of Object.entries(roleHexes)) roleByHex.set(normaliseHex(hex), role);
  roleByHex.set(normaliseHex('#fff5bc'), 'light');

  const clones = new Map<THREE.Material, THREE.Material>();
  const all: THREE.Material[] = [];
  const role: Record<string, THREE.MeshStandardMaterial[]> = {};

  const cloneOf = (original: THREE.Material): THREE.Material => {
    const existing = clones.get(original);
    if (existing) return existing;
    const copy = original.clone();
    clones.set(original, copy);
    all.push(copy);
    const std = copy as THREE.MeshStandardMaterial;
    if (std.color && typeof std.color.getHexString === 'function') {
      const roleName = roleByHex.get(normaliseHex(`#${std.color.getHexString()}`));
      if (roleName) {
        (role[roleName] ??= []).push(std);
        copy.userData.vsRole = roleName;
      }
    }
    return copy;
  };

  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh !== true) return;
    const mesh = object as THREE.Mesh;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOf) : cloneOf(mesh.material);
  });

  return { all, role, cloneOf, lightMats: role.light ?? [] };
}

function applyRoleColours(set: MaterialSet, roleHexes: Record<string, string>): void {
  for (const [role, hex] of Object.entries(roleHexes)) {
    for (const material of set.role[role] ?? []) material.color.set(hex);
  }
}

function setMaterialWireframe(set: MaterialSet, on: boolean): void {
  for (const material of set.all) {
    const candidate = material as THREE.MeshStandardMaterial;
    if ('wireframe' in candidate) candidate.wireframe = on;
    material.needsUpdate = true;
  }
}

/* -------------------------------------------------------------------------- */
/* Decals, markers, collision proxy, disposal                                  */
/* -------------------------------------------------------------------------- */

type Facing = '+x' | '-x' | '+z' | '-z';

function addDecalPlane(
  parent: THREE.Object3D,
  texture: THREE.Texture,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  facing: Facing,
  transparent: boolean,
): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent,
    toneMapped: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.FrontSide,
  });
  material.name = transparent ? 'vs-decal-brand' : 'vs-decal-plate';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.name = 'vs-decal';
  mesh.position.set(x, y, z);
  if (facing === '+x') mesh.rotation.y = Math.PI / 2;
  else if (facing === '-x') mesh.rotation.y = -Math.PI / 2;
  else if (facing === '-z') mesh.rotation.y = Math.PI;
  mesh.renderOrder = 3;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

const MARKER_CYAN = '#5fe3ff';

/** Add an attachment-point marker. Returns its group (visibility handled by the rig). */
export function addMarker(parent: THREE.Object3D, position: [number, number, number], label: string): THREE.Group {
  const group = new THREE.Group();
  group.name = `vs-marker-${label.toLowerCase().replace(/\s+/g, '-')}`;
  group.position.set(position[0], position[1], position[2]);
  group.userData.vsOverlay = true;

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: MARKER_CYAN,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  ringMaterial.name = 'vs-marker';
  const flatRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 26), ringMaterial);
  flatRing.rotation.x = Math.PI / 2;
  flatRing.renderOrder = 80;
  flatRing.userData.vsOverlay = true;
  group.add(flatRing);
  const uprightRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 26), ringMaterial);
  uprightRing.renderOrder = 80;
  uprightRing.userData.vsOverlay = true;
  group.add(uprightRing);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), ringMaterial);
  dot.renderOrder = 81;
  dot.userData.vsOverlay = true;
  group.add(dot);

  const texture = makeMarkerTexture(label, MARKER_CYAN);
  if (texture) {
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    spriteMaterial.name = 'vs-marker-sprite';
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.set(0, 0.34, 0);
    sprite.scale.set(1.12, 0.27, 1);
    sprite.renderOrder = 82;
    sprite.userData.vsOverlay = true;
    group.add(sprite);
  }
  parent.add(group);
  return group;
}

export function makeProxyMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color: '#ff5d6c',
    wireframe: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  material.name = 'vs-collision-proxy';
  return material;
}

export function addProxyBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  rotation?: [number, number, number],
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.userData.vsOverlay = true;
  mesh.userData.vsProxy = true;
  mesh.visible = false;
  mesh.renderOrder = 40;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

/** Dispose every geometry / material / texture owned by a rig tree. */
function disposeRigTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) geometries.add(mesh.geometry);
    const source = (object as THREE.Mesh).material ?? (object as THREE.Sprite).material;
    if (!source) return;
    const list = Array.isArray(source) ? source : [source];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      for (const key of Object.keys(material)) {
        const value = (material as unknown as Record<string, unknown>)[key];
        if (value instanceof THREE.Texture) textures.add(value);
      }
      const map = (material as THREE.SpriteMaterial).map;
      if (map instanceof THREE.Texture) textures.add(map);
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

/* -------------------------------------------------------------------------- */
/* Lights: beacon pulse + work-light toggle                                    */
/* -------------------------------------------------------------------------- */

interface RigLighting {
  beaconMats: THREE.MeshStandardMaterial[];
  beaconLights: THREE.PointLight[];
  headlightMats: THREE.MeshStandardMaterial[];
  headlightLights: THREE.PointLight[];
  update(beacon: boolean, lights: boolean, time: number, reducedMotion: boolean): void;
  reset(): void;
}

/**
 * Resolve the cloned beacon material(s) and `#fff5bc` lamp materials, add point
 * lights at the beacon / headlight mesh positions, and return the on/off updater.
 * `existingLights` are point lights already present in the raw rig (the counterbalance
 * builder adds one for its beacon); those become the beacon lights instead of doubling.
 */
function setupRigLighting(root: THREE.Group, set: MaterialSet, beaconOriginals: THREE.MeshStandardMaterial[]): RigLighting {
  root.updateWorldMatrix(true, true);
  const beaconMats: THREE.MeshStandardMaterial[] = [];
  for (const original of beaconOriginals) {
    const clone = set.cloneOf(original) as THREE.MeshStandardMaterial;
    if (!beaconMats.includes(clone)) beaconMats.push(clone);
  }
  const beaconMatSet = new Set<THREE.Material>(beaconMats);
  const headlightMats = set.lightMats;

  const existingLights: THREE.PointLight[] = [];
  const beaconWorldPositions: THREE.Vector3[] = [];
  const headlightWorldPositions: THREE.Vector3[] = [];
  const temp = new THREE.Vector3();

  root.traverse((object) => {
    if ((object as THREE.PointLight).isPointLight === true) {
      existingLights.push(object as THREE.PointLight);
      return;
    }
    if ((object as THREE.Mesh).isMesh !== true) return;
    const mesh = object as THREE.Mesh;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (materials.some((m) => beaconMatSet.has(m))) {
      mesh.getWorldPosition(temp);
      beaconWorldPositions.push(temp.clone());
    }
    if (materials.some((m) => headlightMats.includes(m as THREE.MeshStandardMaterial))) {
      mesh.getWorldPosition(temp);
      headlightWorldPositions.push(temp.clone());
    }
  });

  const beaconLights: THREE.PointLight[] = existingLights.slice();
  if (beaconLights.length === 0) {
    for (const position of beaconWorldPositions.slice(0, 2)) {
      const light = new THREE.PointLight('#ffb020', 0, 6.5, 2);
      light.position.copy(position);
      root.add(light);
      beaconLights.push(light);
    }
  }
  // Gather lamp meshes first, then add their point lights (so they are not counted as
  // pre-existing beacon lights).
  const headlightLights: THREE.PointLight[] = [];
  for (const position of headlightWorldPositions.slice(0, 3)) {
    const light = new THREE.PointLight('#fff1c9', 0, 11, 2);
    light.position.copy(position);
    light.position.z += 0.22;
    root.add(light);
    headlightLights.push(light);
  }

  const reset = (): void => {
    for (const material of beaconMats) material.emissiveIntensity = 0.06;
    for (const light of beaconLights) light.intensity = 0;
    for (const material of headlightMats) {
      if (material.emissive) material.emissive.set('#ffe3a6');
      material.emissiveIntensity = 0.12;
    }
    for (const light of headlightLights) light.intensity = 0;
  };
  reset();

  return {
    reset,
    beaconMats,
    beaconLights,
    headlightMats,
    headlightLights,
    update(beacon, lights, time, reducedMotion) {
      if (beacon) {
        const pulse = reducedMotion ? 1 : 0.62 + Math.abs(Math.sin(time * 6.2)) * 1.05;
        for (const material of beaconMats) material.emissiveIntensity = pulse;
        for (const light of beaconLights) light.intensity = reducedMotion ? 5 : 1.8 + pulse * 4.4;
      } else {
        for (const material of beaconMats) material.emissiveIntensity = 0.06;
        for (const light of beaconLights) light.intensity = 0;
      }
      if (lights) {
        for (const material of headlightMats) material.emissiveIntensity = 2.4;
        for (const light of headlightLights) light.intensity = 9.5;
      } else {
        for (const material of headlightMats) material.emissiveIntensity = 0.12;
        for (const light of headlightLights) light.intensity = 0;
      }
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Forklift adapter                                                            */
/* -------------------------------------------------------------------------- */

function buildForkliftHandle(vehicle: ShowroomVehicle): ShowroomRigHandle {
  const build = vehicle.build;
  if (build.family !== 'forklift') throw new Error('buildForkliftHandle: wrong build family');
  const forkliftId = build.forkliftId;
  const trim = build.trim;
  const baseSpec = FORKLIFTS.find((item) => item.id === forkliftId) ?? FORKLIFTS[0];
  const spec: ForkliftSpec = {
    ...baseSpec,
    id: vehicle.id,
    name: vehicle.name,
    short: vehicle.short,
    color: vehicle.factoryColour,
    accent: vehicle.factoryAccent,
  };
  if (trim === 'diesel') {
    spec.kind = 'counterbalance';
    spec.mastHeight = 4.0;
    spec.forkLength = 1.5;
    spec.wheelbase = 2.05;
    spec.liftSpeed = 0.64;
    spec.maxSpeed = 4.5;
    spec.reverseSpeed = 2.7;
    spec.acceleration = 3.9;
    spec.brake = 6.2;
    spec.steerRate = 1.7;
  } else if (trim === 'five-tonne') {
    spec.kind = 'heavy';
    spec.mastHeight = 4.6;
    spec.forkLength = 1.8;
    spec.wheelbase = 2.55;
    spec.liftSpeed = 0.5;
    spec.maxSpeed = 3.8;
    spec.reverseSpeed = 2.2;
    spec.acceleration = 3.0;
    spec.brake = 5.4;
    spec.steerRate = 1.35;
  }

  const rig: ForkliftRig = buildForklift(spec);
  const root = rig.root;
  rig.wheels.forEach((wheel, index) => {
    wheel.pivot.name = wheel.rear ? `vs-wheel-pivot-rear-${index}` : `vs-wheel-pivot-front-${index}`;
    wheel.spin.name = `vs-wheel-spin-${index}`;
  });
  const heavy = spec.kind === 'heavy';
  const rough = spec.kind === 'rough';
  const electric = spec.kind === 'electric';
  const width = heavy ? 1.46 : electric ? 1.04 : 1.2;
  const wheelRadius = rough ? 0.4 : heavy ? 0.33 : 0.28;
  const bodyY = wheelRadius + (rough ? 0.28 : 0.2);
  const frontZ = spec.wheelbase / 2;
  const rearZ = -spec.wheelbase / 2;
  const roofY = bodyY + 1.95 * 0.72;

  /* ------------------------ Shared showroom work lights ------------------ */
  addBox(root, [Math.min(0.92, width * 0.74), 0.055, 0.12], [0, roofY + 0.04, 0.58], '#27324a', { metal: 0.25 });
  for (const sx of [-1, 1]) {
    addBox(root, [0.17, 0.105, 0.075], [sx * width * 0.235, roofY + 0.07, 0.66], '#fff5bc', { rough: 0.25 });
    addBox(root, [0.2, 0.028, 0.13], [sx * width * 0.235, roofY + 0.125, 0.605], '#27324a', { metal: 0.25, rot: [0.25, 0, 0] });
  }

  /* ------------------------------- Diesel trim --------------------------- */
  if (trim === 'diesel') {
    const ex = width / 2 - 0.18;
    const ez = rearZ - 0.26;
    addCylinder(root, 0.055, 0.94, [ex, bodyY + 1.02, ez], '#3a4358', { metal: 0.55, rough: 0.4, seg: 12 });
    addCylinder(root, 0.08, 0.3, [ex, bodyY + 0.82, ez], '#4a5878', { metal: 0.45, rough: 0.45, seg: 12 });
    addCylinder(root, 0.085, 0.055, [ex, bodyY + 1.52, ez], '#cdd9e5', { metal: 0.7, rough: 0.3, seg: 12 });
    addCylinder(root, 0.085, 0.36, [-width * 0.3, bodyY + 1.0, ez], '#27314a', { metal: 0.3, seg: 12 });
    addCylinder(root, 0.11, 0.06, [-width * 0.3, bodyY + 1.2, ez], '#ffd43b', { metal: 0.2, seg: 12 });
    for (const sx of [-1, 1]) {
      addBox(root, [0.24, 0.06, 0.66], [sx * (width / 2 + 0.09), 0.46, -spec.wheelbase * 0.12], '#27314a', { metal: 0.3 });
      addBox(root, [0.25, 0.028, 0.17], [sx * (width / 2 + 0.09), 0.5, -spec.wheelbase * 0.12 - 0.22], '#ffd43b', { metal: 0.2 });
      addBox(root, [0.06, 0.26, 0.06], [sx * (width / 2 + 0.04), 0.35, -spec.wheelbase * 0.12 + 0.24], '#27314a', { metal: 0.3 });
      // Mirrors.
      addBox(root, [0.24, 0.035, 0.035], [sx * (width / 2 + 0.12), bodyY + 1.34, 0.5], '#27314a', { metal: 0.3 });
      addBox(root, [0.07, 0.24, 0.15], [sx * (width / 2 + 0.235), bodyY + 1.36, 0.5], '#27314a', { metal: 0.3 });
      addBox(root, [0.075, 0.19, 0.12], [sx * (width / 2 + 0.24), bodyY + 1.36, 0.505], '#9fd0ff', { rough: 0.14, metal: 0.5 });
    }
    addBox(root, [width * 0.96, 0.24, 0.18], [0, bodyY - 0.14, frontZ + 0.36], '#3b4760', { metal: 0.35 });
    addBox(root, [width * 0.4, 0.1, 0.06], [0, bodyY - 0.12, frontZ + 0.46], '#ffd43b', { metal: 0.2 });
    addBox(root, [width * 0.94, 0.32, 0.32], [0, bodyY + 0.18, rearZ - 0.34], '#3b4760', { metal: 0.35 });
  }

  /* ----------------------------- Five-tonne trim ------------------------- */
  if (trim === 'five-tonne') {
    addBox(root, [width * 1.06, 0.52, 0.36], [0, bodyY + 0.2, rearZ - 0.36], '#3b4760', { metal: 0.35 });
    for (let i = -1; i <= 1; i += 1) {
      addBox(root, [width * 0.9, 0.2, 0.15], [0, bodyY + 0.16 + i * 0.23, rearZ - 0.58 - (i === 1 ? 0.03 : 0)], '#4a5878', { metal: 0.3 });
    }
    for (const sx of [-1, 1]) {
      addBox(root, [0.12, 0.52, 0.52], [sx * (width / 2 + 0.05), bodyY + 0.14, rearZ + 0.16], '#3b4760', { metal: 0.35 });
      addBox(root, [0.28, 0.07, 0.84], [sx * (width / 2 + 0.1), 0.42, -spec.wheelbase * 0.1], '#27314a', { metal: 0.3 });
      addBox(root, [0.3, 0.03, 0.22], [sx * (width / 2 + 0.1), 0.47, -spec.wheelbase * 0.1 - 0.26], '#f4f7ff', { metal: 0.2 });
      addBox(root, [0.07, 0.3, 0.07], [sx * (width / 2 + 0.05), 0.3, -spec.wheelbase * 0.1 + 0.34], '#27314a', { metal: 0.3 });
      addBox(root, [0.24, 0.035, 0.035], [sx * (width / 2 + 0.12), bodyY + 1.36, 0.52], '#27314a', { metal: 0.3 });
      addBox(root, [0.07, 0.26, 0.16], [sx * (width / 2 + 0.24), bodyY + 1.38, 0.52], '#27314a', { metal: 0.3 });
      addBox(root, [0.075, 0.2, 0.13], [sx * (width / 2 + 0.245), bodyY + 1.38, 0.525], '#9fd0ff', { rough: 0.14, metal: 0.5 });
    }
    addBox(root, [width * 1.04, 0.3, 0.22], [0, bodyY - 0.13, frontZ + 0.34], '#3b4760', { metal: 0.35 });
    for (const sx of [-1, 1]) addBox(root, [0.16, 0.18, 0.16], [sx * width * 0.3, bodyY - 0.14, frontZ + 0.48], '#ffd43b', { metal: 0.3 });
    // Second roof beacon (shares the cloned beacon material so it pulses together).
    const extraBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.105, 0.15, 12), rig.beaconMaterial);
    extraBeacon.position.set(width * 0.27, roofY + 0.11, -0.44);
    extraBeacon.castShadow = true;
    root.add(extraBeacon);
    addCylinder(root, 0.13, 0.035, [width * 0.27, roofY + 0.03, -0.44], '#2e3751', { seg: 14 });
    // Extra headlight pair low on the guard posts (lamp role via '#fff5bc').
    for (const sx of [-1, 1]) addBox(root, [0.15, 0.1, 0.07], [sx * width * 0.34, bodyY + 1.0, 0.6], '#fff5bc', { rough: 0.25 });
  }

  /* -------------------------- Interchangeable attachments ---------------- */
  // buildForklift appends the six fork meshes after the backrest and five carriage
  // bars. Pull them out and reuse them as the "pallet forks" attachment so the studio
  // keeps the exact gameplay tines and adds extendable / bucket / jib / clamp options.
  const carriageChildren = rig.carriage.children;
  const builtInForks = carriageChildren
    .slice(6)
    .filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh === true);
  const reuse = builtInForks.length >= 4 ? builtInForks : [];
  const attachmentGroups = new Map<AttachmentId, THREE.Group>();
  for (const id of vehicle.attachments) {
    const group = buildAttachmentGroup(id, {
      forkLength: spec.forkLength,
      spacing: 0.3,
      bucketWidth: 1.9,
      reuseForkMeshes: id === 'pallet-forks' && reuse.length ? reuse : undefined,
    });
    group.visible = id === vehicle.defaultAttachment;
    rig.carriage.add(group);
    attachmentGroups.set(id, group);
  }
  // If for some reason there were no built-in forks to reuse, build fresh pallet forks.
  if (reuse.length === 0 && !attachmentGroups.has('pallet-forks')) {
    const group = buildAttachmentGroup('pallet-forks', { forkLength: spec.forkLength, spacing: 0.3 });
    group.visible = vehicle.defaultAttachment === 'pallet-forks';
    rig.carriage.add(group);
    attachmentGroups.set('pallet-forks', group);
  }

  /* ----------------------- Clone materials + roles ----------------------- */
  const set = cloneForShowroom(root, { body: vehicle.factoryColour, accent: vehicle.factoryAccent });

  const initialLivery = resolveLivery(vehicle, vehicle.defaultLivery);
  applyRoleColours(set, { body: resolveColorHex(vehicle, 'factory'), accent: initialLivery.accent });

  /* ------------------------------ Decals --------------------------------- */
  const brandTexture = makeBrandTexture(vehicle);
  if (brandTexture) {
    const decalW = Math.min(0.86, Math.max(0.58, spec.wheelbase * 0.36));
    const decalH = decalW * 0.27;
    const xOut = width / 2 + 0.043;
    const y = bodyY + 0.19;
    addDecalPlane(root, brandTexture, decalW, decalH, xOut, y, 0, '+x', true);
    addDecalPlane(root, brandTexture, decalW, decalH, -xOut, y, 0, '-x', true);
  }

  /* ------------------------------ Lights --------------------------------- */
  const lighting = setupRigLighting(root, set, [rig.beaconMaterial]);

  /* ------------------------- Overlays: proxy + markers ------------------- */
  const markerGroups: THREE.Group[] = [];
  markerGroups.push(addMarker(rig.carriage, [0, -0.09, spec.forkLength * 0.98 + 0.02], 'Tine tip'));
  markerGroups.push(addMarker(rig.mastPivot, [0, spec.mastHeight + 0.07, 0], 'Mast top'));
  markerGroups.push(addMarker(root, [0, 0.55, -spec.wheelbase / 2 - 0.65], 'Hitch'));
  markerGroups.push(addMarker(root, [0, bodyY + 0.28, -spec.wheelbase * 0.2], 'CG'));
  for (const marker of markerGroups) marker.visible = false;

  const proxyMaterial = makeProxyMaterial();
  const proxyRoot = new THREE.Group();
  proxyRoot.name = 'vs-collision-proxy';
  proxyRoot.userData.vsOverlay = true;
  proxyRoot.visible = false;
  root.add(proxyRoot);
  const bodyTop = rig.bodyTop;
  addProxyBox(proxyRoot, [width + 0.18, bodyTop + 0.42, spec.wheelbase + 1.15], [0, (bodyTop + 0.42) / 2, 0.12], proxyMaterial);
  addProxyBox(rig.mastPivot, [width * 0.64 + 0.34, spec.mastHeight, 0.36], [0, spec.mastHeight / 2, 0.06], proxyMaterial);
  addProxyBox(rig.carriage, [Math.min(width, 1.66) * 0.9 + 0.2, 0.92, 0.38], [0, 0.06, 0.2], proxyMaterial);
  addProxyBox(rig.carriage, [Math.min(1.95, width + 0.6), 0.82, spec.forkLength + 0.2], [0, -0.12, spec.forkLength * 0.52], proxyMaterial);
  proxyRoot.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.renderOrder = 40;
      child.userData.vsOverlay = true;
    }
  });

  /* ------------------------------ Stats ---------------------------------- */
  const stats = computeModelStats(root);

  /* ------------------------------ State ---------------------------------- */
  let roll = 0;
  let wireframe = false;
  let proxyOn = false;
  let markersOn = false;
  const metrics: LiveMetrics = { ...ZERO_METRICS };
  const tempVec = new THREE.Vector3();
  const topChain = spec.mastHeight - 0.1;

  const handle: ShowroomRigHandle = {
    vehicle,
    root,
    stats,
    update(frame) {
      const { controls, dt, time, reducedMotion } = frame;
      const step = Math.max(0, Math.min(0.1, dt));
      const steerInput = controls.spinTest ? Math.sin(time * 1.55) * 0.85 : clamp(controls.steer, -1, 1);
      const steerAngle = steerInput * maxSteerRadians(vehicle);
      if (controls.spinTest) roll += step * 4.8;
      for (const wheel of rig.wheels) {
        wheel.pivot.rotation.y = wheel.rear ? steerAngle : 0;
        wheel.spin.rotation.x = roll;
      }

      const tiltRad = degToRad(clamp(controls.mastTiltDeg, -8, 14));
      const lift = clamp(controls.lift, 0, 1);
      const shift = clamp(controls.sideShift, -1, 1);
      rig.mastPivot.rotation.x = -tiltRad;
      rig.carriage.position.y = 0.34 + lift * rig.liftTravel;
      rig.carriage.position.x = shift * 0.3;
      rig.carriage.rotation.x = -tiltRad * 0.35;
      for (const chain of rig.chains) {
        const length = Math.max(0.1, topChain - rig.carriage.position.y);
        chain.scale.y = length;
        chain.position.y = rig.carriage.position.y + length / 2;
      }

      const wantAttachment = effectiveAttachment(vehicle, controls.attachmentId);
      for (const [id, group] of attachmentGroups) group.visible = id === wantAttachment;

      lighting.update(controls.beacon, controls.lights, time, reducedMotion);

      root.updateMatrixWorld(true);
      tempVec.setFromMatrixPosition(rig.carriage.matrixWorld);
      metrics.carriageHeightM = round3(tempVec.y);
      metrics.tipHeightM = null;
      metrics.tipReachM = null;
      metrics.boomElevationDeg = 0;
      metrics.boomExtend = 0;
      metrics.attachmentTiltDeg = radToDeg(tiltRad) + radToDeg(tiltRad) * 0.35;
      metrics.stabiliserAmount = 0;
      metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
      metrics.rollRad = round3(roll);
    },
    setColors(bodyHex, livery) {
      applyRoleColours(set, { body: bodyHex, accent: livery.accent });
    },
    setWireframe(on) {
      wireframe = on;
      setMaterialWireframe(set, on);
    },
    setCollisionProxy(on) {
      proxyOn = on;
      proxyRoot.visible = on;
      // Some proxy boxes hang off the boom / carriage / stabiliser pivots so they follow
      // the animation; toggle every tagged proxy mesh, not just the root group.
      root.traverse((object) => {
        if (object.userData && object.userData.vsProxy === true) object.visible = on;
      });
    },
    setMarkers(on) {
      markersOn = on;
      for (const marker of markerGroups) marker.visible = on;
    },
    getMetrics() {
      return { ...metrics };
    },
    dispose() {
      void wireframe;
      void proxyOn;
      void markersOn;
      disposeRigTree(root);
    },
  };
  return handle;
}

/* -------------------------------------------------------------------------- */
/* Telehandler adapter                                                         */
/* -------------------------------------------------------------------------- */

function buildTelehandlerHandle(vehicle: ShowroomVehicle): ShowroomRigHandle {
  if (vehicle.build.family !== 'telehandler') throw new Error('buildTelehandlerHandle: wrong build family');
  const parts: TelehandlerParts = buildTelehandlerParts(vehicle.build.teleId);
  const spec = parts.spec;
  const root = parts.root;
  parts.wheels.forEach((wheel, index) => {
    wheel.pivot.name = wheel.front ? `vs-wheel-pivot-front-${index}` : `vs-wheel-pivot-rear-${index}`;
    wheel.spin.name = `vs-wheel-spin-${index}`;
  });
  parts.stabilisers.forEach((stab, index) => {
    stab.pivot.name = `vs-stabiliser-${index}`;
    stab.leg.name = `vs-stabiliser-leg-${index}`;
  });
  const { wheelbase, track, wheelWidth, chassisW } = spec;

  /* -------------------------- Interchangeable attachments ---------------- */
  const attachmentGroups = new Map<AttachmentId, THREE.Group>();
  for (const id of vehicle.attachments) {
    const group = buildAttachmentGroup(id, {
      forkLength: spec.forkLength,
      spacing: spec.forkSpacing,
      bucketWidth: spec.bucketWidth,
    });
    group.visible = id === vehicle.defaultAttachment;
    parts.attachmentMount.add(group);
    attachmentGroups.set(id, group);
  }

  /* ----------------------- Clone materials + roles ----------------------- */
  const set = cloneForShowroom(root, { body: vehicle.factoryColour, accent: vehicle.factoryAccent });
  const initialLivery = resolveLivery(vehicle, vehicle.defaultLivery);
  applyRoleColours(set, { body: resolveColorHex(vehicle, 'factory'), accent: initialLivery.accent });

  /* ------------------------------ Decals --------------------------------- */
  const brandTexture = makeBrandTexture(vehicle);
  if (brandTexture) {
    // Left cab door.
    const doorW = Math.min(0.78, spec.cabL * 0.62);
    addDecalPlane(
      root,
      brandTexture,
      doorW,
      doorW * 0.27,
      spec.cabX - spec.cabW / 2 - 0.02,
      spec.cabBaseY + 0.225,
      spec.cabZ + 0.06,
      '-x',
      true,
    );
    // Right engine hood flank.
    const hoodW = Math.min(0.72, spec.hoodLen * 0.56);
    addDecalPlane(
      root,
      brandTexture,
      hoodW,
      hoodW * 0.27,
      chassisW / 2 + 0.045,
      spec.hoodY + 0.22,
      spec.hoodZ + 0.05,
      '+x',
      true,
    );
  }

  /* ------------------------------ Lights --------------------------------- */
  const lighting = setupRigLighting(root, set, [parts.beaconMaterial]);

  /* ------------------------- Overlays: proxy + markers ------------------- */
  const markerGroups: THREE.Group[] = [];
  markerGroups.push(addMarker(parts.head, [0, -0.18, 0.075 + spec.forkLength * 0.9], 'Fork tip'));
  markerGroups.push(addMarker(parts.boomPivot, [0, 0, 0.05], 'Boom pivot'));
  markerGroups.push(addMarker(parts.attachmentMount, [0, 0.05, 0.05], 'Mount'));
  markerGroups.push(addMarker(root, [0, spec.chassisY + 0.06, -wheelbase / 2 - 0.74], 'Hitch'));
  markerGroups.push(addMarker(root, [0, spec.chassisY + 0.45, spec.hoodZ - 0.2], 'CG'));
  const rightFrontStab = parts.stabilisers.find((item) => item.dir === 1 && item.pivot.position.z > 0);
  if (rightFrontStab) {
    markerGroups.push(addMarker(rightFrontStab.pivot, [spec.stabiliserLen - 0.06, 0.03, 0], 'Stab pad'));
  }
  for (const marker of markerGroups) marker.visible = false;

  const proxyMaterial = makeProxyMaterial();
  const proxyRoot = new THREE.Group();
  proxyRoot.name = 'vs-collision-proxy';
  proxyRoot.userData.vsOverlay = true;
  proxyRoot.visible = false;
  root.add(proxyRoot);
  const outerW = track + wheelWidth;
  addProxyBox(
    proxyRoot,
    [outerW + 0.08, spec.pivotY + 0.2, spec.chassisLen + 0.35],
    [0, (spec.pivotY + 0.2) / 2, 0.06],
    proxyMaterial,
  );
  addProxyBox(
    proxyRoot,
    [spec.cabW + 0.14, spec.cabH + 0.3, spec.cabL + 0.14],
    [spec.cabX, spec.cabBaseY + spec.cabH / 2 + 0.1, spec.cabZ],
    proxyMaterial,
  );
  // Boom proxy: a single box child of the boom pivot; its length is updated per frame.
  const boomProxy = addProxyBox(parts.boomPivot, [spec.sectionW + 0.12, spec.sectionH + 0.14, 1], [0, 0, 0.5], proxyMaterial);
  // Attachment proxy on the tilting head.
  const attachProxy = addProxyBox(
    parts.attachmentMount,
    [Math.min(2.3, spec.bucketWidth + 0.16), 0.95, spec.forkLength + 0.35],
    [0, -0.18, spec.forkLength * 0.56],
    proxyMaterial,
  );
  for (const stab of parts.stabilisers) {
    addProxyBox(stab.pivot, [spec.stabiliserLen, 0.2, 0.26], [stab.dir * (spec.stabiliserLen / 2), 0.02, 0], proxyMaterial);
  }
  proxyRoot.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.renderOrder = 40;
      child.userData.vsOverlay = true;
    }
  });

  /* ------------------------------ Stats ---------------------------------- */
  // Measure at rest with the default pallet forks.
  const stats = computeModelStats(root);

  /* ------------------------------ State ---------------------------------- */
  let roll = 0;
  let stabiliserAmount = 0;
  let wireframe = false;
  let proxyOn = false;
  let markersOn = false;
  const metrics: LiveMetrics = { ...ZERO_METRICS };
  const tipWorld = new THREE.Vector3();
  let lastElevationRad = 0;
  let lastExtension = 0;
  let lastTiltRad = 0;

  const applyProxyBoom = (): void => {
    const reach = teleTipDistance(spec, lastExtension) + 0.25;
    boomProxy.scale.z = reach;
    boomProxy.position.z = reach / 2;
    attachProxy.scale.set(1, 1, 1);
  };

  const handle: ShowroomRigHandle = {
    vehicle,
    root,
    stats,
    update(frame) {
      const { controls, dt, time, reducedMotion } = frame;
      const step = Math.max(0, Math.min(0.1, dt));
      const steerInput = controls.spinTest ? Math.sin(time * 1.55) * 0.85 : clamp(controls.steer, -1, 1);
      const steerAngle = steerInput * maxSteerRadians(vehicle);
      const mode = vehicle.features.steerModes.includes(controls.steerMode) ? controls.steerMode : 'front';
      const [frontFactor, rearFactor] = steerFactors(mode);
      if (controls.spinTest) roll += step * 4.4;
      for (const wheel of parts.wheels) {
        wheel.pivot.rotation.y = wheel.front ? steerAngle * frontFactor : steerAngle * rearFactor;
        wheel.spin.rotation.x = roll;
      }

      const targetStab = controls.stabiliser ? 1 : 0;
      if (reducedMotion) stabiliserAmount = targetStab;
      else {
        stabiliserAmount += (targetStab - stabiliserAmount) * (1 - Math.exp(-7.5 * step));
        if (Math.abs(targetStab - stabiliserAmount) < 0.002) stabiliserAmount = targetStab;
      }

      lastElevationRad = degToRad(clamp(controls.boomElevationDeg, 0, spec.maxElevationDeg));
      lastExtension = clamp(controls.boomExtend, 0, 1);
      lastTiltRad = degToRad(clamp(controls.attachmentTiltDeg, -22, 26));
      parts.applyBoom(lastElevationRad, lastExtension, lastTiltRad, stabiliserAmount);

      const wantAttachment = effectiveAttachment(vehicle, controls.attachmentId);
      for (const [id, group] of attachmentGroups) group.visible = id === wantAttachment;

      lighting.update(controls.beacon, controls.lights, time, reducedMotion);
      applyProxyBoom();

      root.updateMatrixWorld(true);
      parts.tipAnchor.getWorldPosition(tipWorld);
      metrics.tipHeightM = round3(tipWorld.y);
      metrics.tipReachM = round3(tipWorld.z - root.position.z);
      metrics.carriageHeightM = null;
      metrics.boomElevationDeg = round3(radToDeg(lastElevationRad));
      metrics.boomExtend = round3(lastExtension);
      metrics.attachmentTiltDeg = round3(radToDeg(lastTiltRad));
      metrics.stabiliserAmount = round3(stabiliserAmount);
      metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
      metrics.rollRad = round3(roll);
    },
    setColors(bodyHex, livery) {
      applyRoleColours(set, { body: bodyHex, accent: livery.accent });
    },
    setWireframe(on) {
      wireframe = on;
      setMaterialWireframe(set, on);
    },
    setCollisionProxy(on) {
      proxyOn = on;
      proxyRoot.visible = on;
      // Some proxy boxes hang off the boom / carriage / stabiliser pivots so they follow
      // the animation; toggle every tagged proxy mesh, not just the root group.
      root.traverse((object) => {
        if (object.userData && object.userData.vsProxy === true) object.visible = on;
      });
    },
    setMarkers(on) {
      markersOn = on;
      for (const marker of markerGroups) marker.visible = on;
    },
    getMetrics() {
      return { ...metrics };
    },
    dispose() {
      void wireframe;
      void proxyOn;
      void markersOn;
      disposeRigTree(root);
    },
  };
  return handle;
}

/* -------------------------------------------------------------------------- */
/* Commercial (flatbed + showroom variants)                                    */
/* -------------------------------------------------------------------------- */

interface CraneRig {
  root: THREE.Group;
  lower: THREE.Group;
  upper: THREE.Group;
  ext: THREE.Group;
  hook: THREE.Group;
  apply(amount: number): void;
}

function addLoaderCrane(root: THREE.Group, width: number, length: number): CraneRig {
  const accent = '#ffd43b';
  const dark = '#33415e';
  const steel = '#cdd9e5';
  const baseX = 0.26;
  const baseZ = -length / 2 + 0.95;
  const baseY = BED_TOP + 1.06;
  // Pedestal on the deck.
  addBox(root, [0.68, 0.1, 0.7], [baseX, BED_TOP + 0.055, baseZ], dark, { metal: 0.35 });
  addCylinder(root, 0.2, 0.86, [baseX, BED_TOP + 0.48, baseZ], '#3b4760', { metal: 0.35, seg: 16 });
  addCylinder(root, 0.27, 0.18, [baseX, BED_TOP + 0.94, baseZ], '#2b3448', { metal: 0.4, seg: 18 });
  addCylinder(root, 0.29, 0.055, [baseX, BED_TOP + 1.045, baseZ], accent, { metal: 0.2, seg: 18 });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addCylinder(root, 0.03, 0.05, [baseX + Math.cos(a) * 0.24, BED_TOP + 0.22, baseZ + Math.sin(a) * 0.24], steel, { metal: 0.6, seg: 8 });
  }

  const craneRoot = new THREE.Group();
  craneRoot.name = 'vs-crane';
  craneRoot.position.set(baseX, baseY, baseZ);
  root.add(craneRoot);
  // Slew housing.
  addBox(craneRoot, [0.5, 0.46, 0.54], [0, 0.16, 0], accent, { metal: 0.25, rough: 0.45 });
  addBox(craneRoot, [0.56, 0.09, 0.42], [0, 0.38, 0], dark, { metal: 0.35 });
  addBox(craneRoot, [0.36, 0.2, 0.16], [0, 0.22, -0.3], dark, { metal: 0.35 });

  const lower = new THREE.Group();
  lower.name = 'vs-crane-lower';
  lower.position.set(0, 0.36, 0.06);
  craneRoot.add(lower);
  addCylinder(lower, 0.115, 0.38, [0, 0, 0], dark, { rot: [0, 0, Math.PI / 2], metal: 0.4, seg: 14 });
  addBox(lower, [0.27, 0.27, 2.15], [0, 0, 1.075], accent, { metal: 0.25, rough: 0.45 });
  addBox(lower, [0.29, 0.07, 2.0], [0, 0.15, 1.05], dark, { metal: 0.25 });
  for (const sx of [-1, 1]) {
    addBox(lower, [0.03, 0.16, 1.6], [sx * 0.145, -0.03, 1.1], '#e8a51b', { metal: 0.2 });
    // Lift cylinder between crane base and lower boom.
    addCylinder(lower, 0.045, 0.9, [sx * 0.2, -0.32, 0.62], '#3b4760', { rot: [0.62, 0, 0], metal: 0.4, seg: 10 });
    addCylinder(lower, 0.028, 0.62, [sx * 0.2, -0.5, 0.92], steel, { rot: [0.62, 0, 0], metal: 0.7, seg: 8 });
  }
  addCylinder(lower, 0.06, 0.56, [0, 0.16, 0.2], steel, { rot: [0.5, 0, 0], metal: 0.65, seg: 10 });

  const upper = new THREE.Group();
  upper.name = 'vs-crane-upper';
  upper.position.set(0, 0, 2.15);
  lower.add(upper);
  addCylinder(upper, 0.1, 0.34, [0, 0, 0], dark, { rot: [0, 0, Math.PI / 2], metal: 0.4, seg: 14 });
  addBox(upper, [0.23, 0.23, 1.78], [0, 0, 0.89], accent, { metal: 0.25, rough: 0.45 });
  addBox(upper, [0.25, 0.06, 1.6], [0, 0.13, 0.86], dark, { metal: 0.25 });
  addBox(upper, [0.16, 0.14, 1.9], [0, -0.02, 0.95], '#e8a51b', { metal: 0.25 });

  const ext = new THREE.Group();
  ext.name = 'vs-crane-ext';
  ext.position.set(0, 0, 1.75);
  upper.add(ext);
  addBox(ext, [0.17, 0.17, 1.16], [0, 0, 0.58], accent, { metal: 0.25, rough: 0.45 });
  addBox(ext, [0.19, 0.05, 1.06], [0, 0.1, 0.58], dark, { metal: 0.25 });
  addBox(ext, [0.22, 0.22, 0.16], [0, 0, 1.12], dark, { metal: 0.4 });
  addCylinder(ext, 0.12, 0.14, [0, 0, 1.2], steel, { rot: [0, 0, Math.PI / 2], metal: 0.6, seg: 14 });
  addBox(ext, [0.16, 0.11, 0.17], [0, -0.16, 1.19], dark, { metal: 0.35 });

  // Hanging hook assembly, counter-rotated so it always hangs vertically.
  const hook = new THREE.Group();
  hook.name = 'vs-crane-hook';
  hook.position.set(0, -0.1, 1.22);
  ext.add(hook);
  addCylinder(hook, 0.015, 0.42, [0, -0.21, 0], '#242c3d', { metal: 0.4, seg: 8 });
  addBox(hook, [0.14, 0.15, 0.12], [0, -0.46, 0], dark, { metal: 0.4 });
  const hookTorus = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.03, 8, 18, Math.PI * 1.55), mat(dark, 0.42, 0.5));
  hookTorus.rotation.set(0, Math.PI / 2, Math.PI * 0.82);
  hookTorus.position.set(0, -0.62, 0);
  hookTorus.castShadow = true;
  hook.add(hookTorus);
  addBox(hook, [0.045, 0.03, 0.09], [0, -0.55, 0.08], '#e3405a', { metal: 0.2 });
  // Safety stripes on the hook block.
  addBox(hook, [0.15, 0.035, 0.13], [0, -0.41, 0], accent, { metal: 0.2 });

  const apply = (amount: number): void => {
    const c = clamp(amount, 0, 1);
    const lowerAngle = 1.62 + (0.95 - 1.62) * c;
    const upperRelative = 2.97 + (0.8 - 2.97) * c;
    lower.rotation.x = -lowerAngle;
    upper.rotation.x = upperRelative;
    ext.position.z = 1.75 + c * 0.72;
    hook.rotation.x = -(lower.rotation.x + upper.rotation.x);
    craneRoot.rotation.y = 0.12 + (-0.5 - 0.12) * c;
  };
  apply(0);

  // A compact proxy for the crane pedestal + folded envelope.
  return { root: craneRoot, lower, upper, ext, hook, apply };
}

function buildFlatbedHandle(vehicle: ShowroomVehicle): ShowroomRigHandle {
  if (vehicle.build.family !== 'flatbed') throw new Error('buildFlatbedHandle: wrong build family');
  const trim = vehicle.build.trim;
  const baseSpec = FLATBEDS[vehicle.build.flatbedKey] ?? FLATBEDS.dropside35;
  const spec: FlatbedSpec = {
    ...baseSpec,
    cabColor: vehicle.factoryCab,
    stripeColor: vehicle.factoryStripe,
    bodyColor: vehicle.factoryColour,
    plate: vehicle.plate,
  };
  const base: FlatbedRig = buildFlatbed(spec);
  const root = base.root;
  const { width, length } = base;
  const cabW = width * 0.92;
  const cabZ = length / 2 + 1.3;
  const cabFloor = 0.72;
  const bodyColour = vehicle.factoryColour;
  const stripeColour = vehicle.factoryStripe;
  const white = '#e9eef6';
  const dark = '#27314a';
  const steel = '#cdd9e5';

  /* ---------------------- Wheel pivots + spin spokes --------------------- */
  // buildFlatbed adds the front axle wheels first; wrap them so they can steer.
  const frontPivots: THREE.Group[] = [];
  for (let index = 0; index < base.wheels.length; index += 1) {
    const wheel = base.wheels[index];
    wheel.name = `vs-wheel-spin-${index}`;
    if (index < 2) {
      const pivot = new THREE.Group();
      pivot.name = `vs-wheel-pivot-front-${index}`;
      pivot.position.copy(wheel.position);
      wheel.position.set(0, 0, 0);
      root.add(pivot);
      pivot.add(wheel);
      frontPivots.push(pivot);
    }
    // A livery-coloured spoke bar makes the spin test legible on the otherwise round rims.
    addBox(wheel, [0.345, 0.07, 0.44], [0, 0, 0], stripeColour, { metal: 0.3, rough: 0.45 });
  }

  /* -------------------------- Body / crane variants ---------------------- */
  let crane: CraneRig | null = null;
  let markerY = BED_TOP + 0.16;
  let rearPlateY = 0.74;
  let rearPlateZ = -length / 2 - 0.11;
  let trimProxy: { size: [number, number, number]; pos: [number, number, number] } | null = null;
  void trimProxy;

  if (trim === 'box' || trim === 'luton') {
    const bodyW = width + 0.06;
    const bodyL = length + 0.04;
    const bodyH = 2.38;
    const bottom = BED_TOP + 0.05;
    const centreY = bottom + bodyH / 2;
    // Main box shell.
    addBox(root, [bodyW, bodyH, bodyL], [0, centreY, 0], bodyColour, { metal: 0.1, rough: 0.55 });
    addBox(root, [bodyW + 0.05, 0.1, bodyL + 0.05], [0, bottom + bodyH + 0.03, 0], white, { metal: 0.15 });
    addBox(root, [bodyW + 0.1, 0.06, 1.0], [0, bottom + bodyH + 0.1, length / 2 - 0.6], white, { metal: 0.15 });
    // Front bulkhead lip above the cab roofline for a classic box-van silhouette.
    addBox(root, [bodyW, 0.22, 0.12], [0, bottom + bodyH - 0.12, bodyL / 2 + 0.02], '#dbe4ee', { metal: 0.2 });
    // Side posts and rails.
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i += 1) {
        addBox(root, [0.045, bodyH * 0.94, 0.085], [sx * (bodyW / 2 + 0.02), centreY, -bodyL / 2 + 0.32 + (i * (bodyL - 0.64)) / 4], white, { metal: 0.2 });
      }
      addBox(root, [0.06, 0.11, bodyL], [sx * (bodyW / 2 + 0.03), bottom + 0.12, 0], '#dbe4ee', { metal: 0.25 });
      addBox(root, [0.06, 0.1, bodyL], [sx * (bodyW / 2 + 0.03), bottom + bodyH - 0.1, 0], '#dbe4ee', { metal: 0.25 });
      addBox(root, [0.03, 0.22, bodyL * 0.94], [sx * (bodyW / 2 + 0.045), bottom + bodyH * 0.3, 0], stripeColour, { metal: 0.12 });
      // Underrun side guard.
      addBox(root, [0.06, 0.24, bodyL * 0.58], [sx * (bodyW / 2 - 0.02), 0.62, -bodyL * 0.1], dark, { metal: 0.3 });
      addBox(root, [0.065, 0.07, bodyL * 0.58], [sx * (bodyW / 2 - 0.015), 0.65, -bodyL * 0.1], stripeColour, { metal: 0.15 });
      // Corner posts.
      for (const sz of [-1, 1]) addBox(root, [0.12, bodyH + 0.08, 0.12], [sx * (bodyW / 2 - 0.015), centreY, sz * (bodyL / 2 - 0.005)], dark, { metal: 0.3 });
    }
    // Rear roller shutter door.
    addBox(root, [bodyW * 0.86, bodyH * 0.88, 0.05], [0, bottom + bodyH * 0.46, -bodyL / 2 - 0.035], '#dbe4ee', { metal: 0.25 });
    for (let i = 0; i < 8; i += 1) {
      addBox(root, [bodyW * 0.86, 0.035, 0.035], [0, bottom + 0.2 + i * ((bodyH * 0.84) / 7), -bodyL / 2 - 0.065], '#aab8ca', { metal: 0.3 });
    }
    addBox(root, [bodyW * 0.9, 0.14, 0.13], [0, bottom + 0.03, -bodyL / 2 - 0.04], '#c9d4e1', { metal: 0.45 });
    addBox(root, [bodyW * 0.9, 0.14, 0.11], [0, bottom + bodyH * 0.95, -bodyL / 2 - 0.04], '#c9d4e1', { metal: 0.45 });
    // Handle bar, lights and protective rear bumper.
    addBox(root, [0.24, 0.07, 0.07], [0, bottom + 0.32, -bodyL / 2 - 0.1], dark, { metal: 0.35 });
    for (const sx of [-1, 1]) {
      addBox(root, [0.18, 0.12, 0.05], [sx * bodyW * 0.38, bottom + 0.18, -bodyL / 2 - 0.075], '#ff563f', { rough: 0.3 });
      addBox(root, [0.1, 0.08, 0.05], [sx * bodyW * 0.47, bottom + 0.18, -bodyL / 2 - 0.075], '#fff5c2', { rough: 0.3 });
      // Rear mud flaps.
      addBox(root, [0.46, 0.42, 0.035], [sx * (width / 2 - 0.3), 0.52, -length / 2 + 0.06], '#1d263b', { rough: 0.9 });
    }
    if (trim === 'luton') {
      // Over-cab Luton pod and a simple tail-lift platform: an honest procedural stand-in
      // for the supplied LU35 GLB (the box body alone would not read as a Luton).
      const cabRoof = cabFloor + 2.1;
      const podW = bodyW * 0.98;
      const podH = 0.86;
      const podY = bottom + bodyH + 0.02;
      addBox(root, [podW, podH, 2.15], [0, podY, cabZ - 0.2], bodyColour, { metal: 0.1, rough: 0.55 });
      addBox(root, [podW + 0.04, 0.09, 2.2], [0, podY + podH / 2 + 0.03, cabZ - 0.2], white, { metal: 0.15 });
      addBox(root, [podW * 0.96, 0.5, 0.3], [0, podY - 0.28, cabZ + 0.82], bodyColour, { metal: 0.1, rough: 0.55, rot: [0.32, 0, 0] });
      addBox(root, [podW * 0.9, 0.06, 0.11], [0, podY + 0.06, cabZ + 0.86], stripeColour, { metal: 0.15 });
      for (const sx of [-1, 1]) {
        addBox(root, [0.06, 0.44, 0.3], [sx * (podW / 2 + 0.02), podY - 0.24, cabZ + 0.82], bodyColour, { metal: 0.1, rough: 0.55, rot: [0.32, 0, 0] });
        addBox(root, [0.06, podH * 0.9, 0.08], [sx * (podW / 2 + 0.02), podY, cabZ + 0.88], white, { metal: 0.2 });
        // Tail-lift side arms and the platform (stowed/low position behind the box).
        addBox(root, [0.07, 0.9, 0.1], [sx * (bodyW / 2 - 0.08), 0.68, -bodyL / 2 - 0.07], '#27314a', { metal: 0.35 });
        addBox(root, [0.2, 0.06, 0.9], [sx * (bodyW / 2 - 0.28), 0.3, -bodyL / 2 - 0.5], '#c9d4e1', { metal: 0.5 });
      }
      addBox(root, [bodyW * 0.82, 0.075, 0.95], [0, 0.28, -bodyL / 2 - 0.55], '#cdd9e5', { metal: 0.65, rough: 0.3 });
      addBox(root, [bodyW * 0.82, 0.035, 0.12], [0, 0.28, -bodyL / 2 - 1.0], stripeColour, { metal: 0.2 });
      addBox(root, [bodyW * 0.86, 0.1, 0.12], [0, 0.62, -bodyL / 2 - 0.06], '#27314a', { metal: 0.35 });
      // Keep the roof at the pod height for clean references.
      addBox(root, [podW, 0.05, 0.12], [0, Math.max(podY + podH / 2, cabRoof - 0.2) + 0.02, cabZ + 0.84], stripeColour, { metal: 0.15 });
      trimProxy = { size: [bodyW + 0.08, podY + podH / 2 + 0.2, 3.0], pos: [0, (podY + podH / 2) / 2, cabZ - 0.2] };
    }
    markerY = bottom + bodyH + 0.1;
    rearPlateY = bottom + 0.44;
    rearPlateZ = -bodyL / 2 - 0.085;
    if (trim !== 'luton') trimProxy = { size: [bodyW + 0.08, bodyH + 0.2, bodyL + 0.06], pos: [0, centreY, 0] };
  } else if (trim === 'curtain') {
    const bodyL = length;
    const postH = 2.36;
    const frameTop = BED_TOP + postH;
    // Corner posts + roof bows + roof sheet.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(root, [0.1, postH, 0.1], [sx * (width / 2 - 0.04), BED_TOP + postH / 2, sz * (bodyL / 2 - 0.05)], dark, { metal: 0.3 });
      }
    }
    addBox(root, [width - 0.02, 0.09, bodyL - 0.04], [0, frameTop + 0.03, 0], white, { metal: 0.15 });
    addBox(root, [width * 0.72, 0.07, bodyL - 0.2], [0, frameTop + 0.1, 0], '#dbe4ee', { metal: 0.15 });
    for (let i = 0; i < 7; i += 1) {
      addBox(root, [width - 0.12, 0.055, 0.075], [0, frameTop - 0.03, -bodyL / 2 + 0.42 + (i * (bodyL - 0.84)) / 6], dark, { metal: 0.3 });
    }
    // Front bulkhead.
    addBox(root, [width - 0.06, postH - 0.08, 0.09], [0, BED_TOP + postH / 2, bodyL / 2 - 0.03], bodyColour, { metal: 0.12 });
    addBox(root, [width - 0.02, 0.1, 0.14], [0, frameTop - 0.02, bodyL / 2 - 0.02], stripeColour, { metal: 0.15 });
    // Curtains: three tensioned panels per side plus straps and buckles.
    const panelLen = (bodyL - 0.28) / 3;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const z = -bodyL / 2 + 0.16 + panelLen / 2 + i * panelLen;
        addBox(root, [0.045, postH - 0.18, panelLen - 0.02], [sx * (width / 2 + 0.006 + (i % 2) * 0.008), BED_TOP + postH / 2 - 0.02, z], bodyColour, { rough: 0.88, metal: 0.02 });
      }
      for (let i = 0; i < 6; i += 1) {
        const z = -bodyL / 2 + 0.2 + (i * (bodyL - 0.4)) / 5;
        addBox(root, [0.035, postH - 0.24, 0.075], [sx * (width / 2 + 0.04), BED_TOP + postH / 2 - 0.02, z], '#1c2740', { metal: 0.15, rough: 0.8 });
        addBox(root, [0.045, 0.1, 0.12], [sx * (width / 2 + 0.056), BED_TOP + 0.42, z], stripeColour, { metal: 0.3 });
      }
      addBox(root, [0.065, 0.12, bodyL], [sx * (width / 2 + 0.025), BED_TOP + 0.12, 0], stripeColour, { metal: 0.2 });
      addBox(root, [0.065, 0.1, bodyL], [sx * (width / 2 + 0.025), frameTop - 0.1, 0], stripeColour, { metal: 0.2 });
      // Side underrun guard.
      addBox(root, [0.06, 0.24, bodyL * 0.58], [sx * (width / 2 - 0.03), 0.62, -bodyL * 0.1], dark, { metal: 0.3 });
      addBox(root, [0.065, 0.07, bodyL * 0.58], [sx * (width / 2 - 0.025), 0.65, -bodyL * 0.1], stripeColour, { metal: 0.15 });
    }
    // Rear doors with lock rods.
    for (const sx of [-1, 1]) {
      addBox(root, [width / 2 - 0.08, postH - 0.12, 0.06], [sx * (width / 4 - 0.015), BED_TOP + postH / 2, -bodyL / 2 - 0.055], bodyColour, { metal: 0.12, rough: 0.6 });
      addBox(root, [0.035, postH - 0.3, 0.035], [sx * 0.13, BED_TOP + postH / 2, -bodyL / 2 - 0.1], steel, { metal: 0.65, rough: 0.3 });
      for (const sy of [-1, 1]) addBox(root, [0.14, 0.09, 0.06], [sx * 0.13, BED_TOP + postH / 2 + sy * 0.78, -bodyL / 2 - 0.1], dark, { metal: 0.35 });
      addBox(root, [0.05, 0.75, 0.05], [sx * (width / 2 - 0.05), BED_TOP + postH / 2, -bodyL / 2 - 0.085], dark, { metal: 0.35 });
      addBox(root, [0.18, 0.12, 0.05], [sx * width * 0.4, BED_TOP + 0.14, -bodyL / 2 - 0.09], '#ff563f', { rough: 0.3 });
    }
    addBox(root, [width * 0.9, 0.11, 0.1], [0, BED_TOP + 0.03, -bodyL / 2 - 0.07], stripeColour, { metal: 0.2 });
    // Rear roof overhang and a couple of side marker lamps.
    addBox(root, [width - 0.04, 0.08, 0.34], [0, frameTop + 0.02, -bodyL / 2 - 0.2], white, { metal: 0.15, rot: [0.12, 0, 0] });
    for (const sx of [-1, 1]) {
      addBox(root, [0.05, 0.06, 0.14], [sx * (width / 2 + 0.055), BED_TOP + 0.26, bodyL / 2 - 0.3], '#ffb81c', { metal: 0.2, rough: 0.3 });
      addBox(root, [0.46, 0.42, 0.035], [sx * (width / 2 - 0.3), 0.52, -length / 2 + 0.06], '#1d263b', { rough: 0.9 });
    }
    markerY = frameTop + 0.08;
    rearPlateY = BED_TOP + 0.42;
    rearPlateZ = -length / 2 - 0.14;
    trimProxy = { size: [width + 0.1, postH + 0.2, length + 0.1], pos: [0, BED_TOP + postH / 2 + 0.08, 0] };
  } else if (trim === 'crane') {
    crane = addLoaderCrane(root, width, length);
    // Rear plate stays at the flatbed position; add rear mud flaps + crane decal band.
    for (const sx of [-1, 1]) {
      addBox(root, [0.46, 0.42, 0.035], [sx * (width / 2 - 0.3), 0.52, -length / 2 + 0.06], '#1d263b', { rough: 0.9 });
    }
    // Stabiliser-style outrigger pads at the rear corners for the crane look (static).
    for (const sx of [-1, 1]) {
      addBox(root, [0.34, 0.08, 0.34], [sx * (width / 2 - 0.18), 0.09, -length / 2 + 0.62], '#3b4760', { metal: 0.35 });
      addCylinder(root, 0.055, 0.34, [sx * (width / 2 - 0.18), 0.3, -length / 2 + 0.62], steel, { metal: 0.6, seg: 10 });
    }
    trimProxy = { size: [0.8, 3.2, 1.8], pos: [0.26, BED_TOP + 1.65, -length / 2 + 1.05] };
  }

  /* ----------------------- Clone materials + roles ----------------------- */
  const roleHexes: Record<string, string> = {
    body: vehicle.factoryColour,
    cab: vehicle.factoryCab,
    stripe: vehicle.factoryStripe,
  };
  if (trim === 'crane') roleHexes.accent = '#ffd43b';
  const set = cloneForShowroom(root, roleHexes);
  const initialLivery = resolveLivery(vehicle, vehicle.defaultLivery);
  applyRoleColours(set, {
    body: resolveColorHex(vehicle, 'factory'),
    cab: initialLivery.cab,
    stripe: initialLivery.stripe,
  });

  /* ------------------------------ Decals --------------------------------- */
  const brandTexture = makeBrandTexture(vehicle);
  let plateTexture: THREE.CanvasTexture | null = null;
  if (brandTexture) {
    const decalW = 0.92;
    const decalH = 0.25;
    const xOut = cabW / 2 + 0.012;
    addDecalPlane(root, brandTexture, decalW, decalH, xOut, cabFloor + 0.37, cabZ + 0.1, '+x', true);
    addDecalPlane(root, brandTexture, decalW, decalH, -xOut, cabFloor + 0.37, cabZ + 0.1, '-x', true);
  }
  plateTexture = makePlateTexture(vehicle.plate);
  if (plateTexture) {
    // Front plate on the bumper, rear plate on the underrun / rear door.
    addDecalPlane(root, plateTexture, 0.5, 0.125, 0, cabFloor + 0.19, cabZ + 1.085, '+z', false);
    addDecalPlane(root, plateTexture, 0.5, 0.125, 0, rearPlateY, rearPlateZ, '-z', false);
  }

  /* ------------------------------ Lights --------------------------------- */
  const lighting = setupRigLighting(root, set, [base.beaconMaterial]);

  /* ------------------------- Overlays: proxy + markers ------------------- */
  const markerGroups: THREE.Group[] = [];
  markerGroups.push(addMarker(root, [0, markerY, length / 2], 'Bed front'));
  markerGroups.push(addMarker(root, [0, markerY, -length / 2], 'Bed rear'));
  markerGroups.push(addMarker(root, [0, 0.55, -length / 2 - 0.16], 'Hitch'));
  markerGroups.push(addMarker(root, [0, 1.0, -0.12 * length], 'CG'));
  if (crane) markerGroups.push(addMarker(root, [0.26, BED_TOP + 1.5, -length / 2 + 0.95], 'Crane base'));
  for (const marker of markerGroups) marker.visible = false;

  const proxyMaterial = makeProxyMaterial();
  const proxyRoot = new THREE.Group();
  proxyRoot.name = 'vs-collision-proxy';
  proxyRoot.userData.vsOverlay = true;
  proxyRoot.visible = false;
  root.add(proxyRoot);
  addProxyBox(proxyRoot, [width + 0.18, 1.05, length + 0.6], [0, 0.62, 0.05], proxyMaterial);
  addProxyBox(proxyRoot, [width + 0.14, 0.58, length + 0.05], [0, BED_TOP + 0.22, 0], proxyMaterial);
  addProxyBox(proxyRoot, [cabW + 0.14, 2.3, 2.18], [0, cabFloor + 1.14, cabZ + 0.04], proxyMaterial);
  if (trimProxy) addProxyBox(proxyRoot, trimProxy.size, trimProxy.pos, proxyMaterial);
  proxyRoot.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.renderOrder = 40;
      child.userData.vsOverlay = true;
    }
  });

  /* ------------------------------ Stats ---------------------------------- */
  const stats = computeModelStats(root);

  /* ------------------------------ State ---------------------------------- */
  let roll = 0;
  let wireframe = false;
  let proxyOn = false;
  let markersOn = false;
  const metrics: LiveMetrics = { ...ZERO_METRICS };

  const handle: ShowroomRigHandle = {
    vehicle,
    root,
    stats,
    update(frame) {
      const { controls, dt, time, reducedMotion } = frame;
      const step = Math.max(0, Math.min(0.1, dt));
      const steerInput = controls.spinTest ? Math.sin(time * 1.55) * 0.85 : clamp(controls.steer, -1, 1);
      const steerAngle = steerInput * maxSteerRadians(vehicle);
      if (controls.spinTest) roll += step * 4.2;
      for (const pivot of frontPivots) pivot.rotation.y = steerAngle;
      for (const wheel of base.wheels) wheel.rotation.x = roll;

      if (crane) crane.apply(clamp(controls.crane, 0, 1));

      lighting.update(controls.beacon, controls.lights, time, reducedMotion);

      metrics.carriageHeightM = null;
      metrics.tipHeightM = null;
      metrics.tipReachM = null;
      metrics.boomElevationDeg = 0;
      metrics.boomExtend = 0;
      metrics.attachmentTiltDeg = 0;
      metrics.stabiliserAmount = 0;
      metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
      metrics.rollRad = round3(roll);
    },
    setColors(bodyHex, livery) {
      applyRoleColours(set, { body: bodyHex, cab: livery.cab, stripe: livery.stripe });
    },
    setWireframe(on) {
      wireframe = on;
      setMaterialWireframe(set, on);
    },
    setCollisionProxy(on) {
      proxyOn = on;
      proxyRoot.visible = on;
      // Some proxy boxes hang off the boom / carriage / stabiliser pivots so they follow
      // the animation; toggle every tagged proxy mesh, not just the root group.
      root.traverse((object) => {
        if (object.userData && object.userData.vsProxy === true) object.visible = on;
      });
    },
    setMarkers(on) {
      markersOn = on;
      for (const marker of markerGroups) marker.visible = on;
    },
    getMetrics() {
      return { ...metrics };
    },
    dispose() {
      void wireframe;
      void proxyOn;
      void markersOn;
      disposeRigTree(root);
    },
  };
  return handle;
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                     */
/* -------------------------------------------------------------------------- */

/** Build a showroom rig for one catalog entry. */
export function buildShowroomRig(vehicle: ShowroomVehicle): ShowroomRigHandle {
  switch (vehicle.build.family) {
    case 'forklift':
      return buildForkliftHandle(vehicle);
    case 'telehandler':
      return buildTelehandlerHandle(vehicle);
    case 'flatbed':
    default:
      return buildFlatbedHandle(vehicle);
  }
}

/** Attachments mounted on a vehicle, for the UI (kept here so the UI does not import the builders). */
export function attachmentDefsFor(vehicle: ShowroomVehicle) {
  return attachmentsFor(vehicle).map((def) => ({ ...def, name: attachmentById(def.id).name }));
}

// Re-export a couple of pure helpers used by the overlay for readouts.
export { teleTipDistance, telehandlerSpec };
export { applyRoleColours as _applyRoleColoursForTests };
export type { MaterialSet as _MaterialSetForTests };
