/**
 * Showroom-only telehandler geometry for the LOAD OUT Vehicle Asset Studio.
 *
 * Three classes are modelled from scratch in original procedural Three.js:
 *   tele-compact  — 6 m class, three-section boom, two front stabilisers
 *   tele-9m       — 9 m class, longer three-section boom, four stabilisers
 *   tele-14m      — 14 m class, long three-section boom, four stabilisers
 *
 * Each machine has: four chunky wheels on steer pivots, an offset glazed cab, a
 * three-stage telescopic boom pivoting over the rear engine hood, visible hydraulic
 * lift rams (oriented every frame between chassis and boom), an extension ram, a
 * tilting attachment head with tilt rams, stabiliser legs and work lights.
 *
 * The geometry is raw and uses the shared `mat()` material cache, exactly like the
 * existing forklift rigs. `showroom-models.ts` clones every material on the finished
 * rig before any recolouring, wireframe or livery change, then adds decals, overlays
 * and the animation contract.
 *
 * Lift / reach numbers are cosmetic class envelopes for showroom display, not load
 * charts. No gameplay physics, collision or saves reference these machines.
 */
import * as THREE from 'three';
import { addBox, addCylinder, mat } from '../forklift/forklift-rigs';
import type { TelehandlerId } from './showroom-types';

export interface TelehandlerSpec {
  id: TelehandlerId;
  wheelRadius: number;
  wheelWidth: number;
  wheelbase: number;
  track: number;
  chassisW: number;
  chassisY: number;
  chassisLen: number;
  cabW: number;
  cabH: number;
  cabL: number;
  cabX: number;
  cabBaseY: number;
  cabZ: number;
  hoodLen: number;
  hoodZ: number;
  hoodY: number;
  hoodH: number;
  boomX: number;
  pivotY: number;
  pivotZ: number;
  sectionW: number;
  sectionH: number;
  sections: [number, number, number];
  overlaps: [number, number];
  slides: [number, number];
  maxElevationDeg: number;
  forkLength: number;
  bucketWidth: number;
  /** Stabiliser leg count: 2 = front pair, 4 = front and rear pairs. */
  stabiliserLegs: 2 | 4;
  stabiliserLen: number;
  forkSpacing: number;
  decal: { x: number; y: number; z: number; w: number; h: number };
}

const BASE: Record<
  TelehandlerId,
  Omit<
    TelehandlerSpec,
    | 'chassisY'
    | 'chassisLen'
    | 'hoodLen'
    | 'hoodZ'
    | 'hoodY'
    | 'hoodH'
    | 'cabBaseY'
    | 'stabiliserLen'
    | 'forkSpacing'
    | 'decal'
    | 'bucketWidth'
    | 'stabiliserLegs'
  >
> = {
  'tele-compact': {
    id: 'tele-compact',
    wheelRadius: 0.42,
    wheelWidth: 0.34,
    wheelbase: 2.35,
    track: 1.46,
    chassisW: 1.0,
    cabW: 0.8,
    cabH: 1.22,
    cabL: 1.05,
    cabX: -0.32,
    cabZ: 0.42,
    boomX: 0.28,
    pivotY: 1.68,
    pivotZ: -0.82,
    sectionW: 0.38,
    sectionH: 0.46,
    sections: [1.55, 1.2, 1.1],
    overlaps: [0.4, 0.4],
    slides: [0.35, 0.3],
    maxElevationDeg: 64,
    forkLength: 1.2,
  },
  'tele-9m': {
    id: 'tele-9m',
    wheelRadius: 0.48,
    wheelWidth: 0.4,
    wheelbase: 2.85,
    track: 1.66,
    chassisW: 1.12,
    cabW: 0.9,
    cabH: 1.34,
    cabL: 1.15,
    cabX: -0.38,
    cabZ: 0.52,
    boomX: 0.32,
    pivotY: 2.0,
    pivotZ: -0.98,
    sectionW: 0.44,
    sectionH: 0.56,
    sections: [2.5, 2.05, 1.85],
    overlaps: [0.55, 0.55],
    slides: [0.6, 0.55],
    maxElevationDeg: 66,
    forkLength: 1.35,
  },
  'tele-14m': {
    id: 'tele-14m',
    wheelRadius: 0.52,
    wheelWidth: 0.44,
    wheelbase: 3.25,
    track: 1.86,
    chassisW: 1.22,
    cabW: 0.96,
    cabH: 1.42,
    cabL: 1.22,
    cabX: -0.42,
    cabZ: 0.62,
    boomX: 0.34,
    pivotY: 2.45,
    pivotZ: -1.18,
    sectionW: 0.48,
    sectionH: 0.62,
    sections: [3.1, 2.55, 2.3],
    overlaps: [0.65, 0.65],
    slides: [2.2, 2.0],
    maxElevationDeg: 70,
    forkLength: 1.5,
  },
};

export function telehandlerSpec(id: TelehandlerId): TelehandlerSpec {
  const base = BASE[id];
  const chassisY = base.wheelRadius + 0.35;
  const hoodLen = 1.4;
  const hoodZ = -base.wheelbase / 2 + 0.32;
  const hoodY = chassisY + 0.36;
  const hoodH = 0.72;
  const cabBaseY = base.wheelRadius + 0.82;
  const stabiliserLen = id === 'tele-compact' ? 0.82 : id === 'tele-9m' ? 0.96 : 1.08;
  const stabiliserLegs: 2 | 4 = id === 'tele-compact' ? 2 : 4;
  const forkSpacing = id === 'tele-14m' ? 0.36 : 0.32;
  const bucketWidth = id === 'tele-compact' ? 1.78 : id === 'tele-9m' ? 2.02 : 2.2;
  return {
    ...base,
    chassisY,
    chassisLen: base.wheelbase + 1.1,
    hoodLen,
    hoodZ,
    hoodY,
    hoodH,
    cabBaseY,
    stabiliserLen,
    stabiliserLegs,
    forkSpacing,
    bucketWidth,
    decal: {
      x: base.chassisW / 2 + 0.012,
      y: hoodY + 0.02,
      z: hoodZ + 0.05,
      w: Math.min(1.12, hoodLen * 0.74),
      h: 0.3,
    },
  };
}

/** Tip travel from the boom pivot pin at a given extension (0..1). */
export function teleTipDistance(spec: TelehandlerSpec, extension: number): number {
  const [l0, l1, l2] = spec.sections;
  const [o1, o2] = spec.overlaps;
  const [s1, s2] = spec.slides;
  return l0 + l1 + l2 - o1 - o2 + Math.max(0, Math.min(1, extension)) * (s1 + s2);
}

/**
 * Analytic fork-tip position (height above the floor, forward Z) for the class
 * envelope: boom pivot + tip distance + the tilting head and pallet-fork tines.
 * Used by tests and docs so the "6 m / 9 m / 14 m" class names can be checked
 * against the geometry instead of being marketing labels.
 */
export function teleForkTip(
  spec: TelehandlerSpec,
  extension: number,
  elevationRad: number,
  tiltRad = 0,
): { height: number; reach: number } {
  // Tip anchor in the tipped head's parent (tipMount) space: head offset 0.1,
  // attachment mount 0.075, tine anchor forkLength * 0.86, tine underside -0.18.
  const zTipHead = 0.175 + spec.forkLength * 0.86;
  const yTipHead = -0.18;
  // Head rotation is -tiltRad about X.
  const ct = Math.cos(tiltRad);
  const st = Math.sin(tiltRad);
  const yTilted = yTipHead * ct + zTipHead * st;
  const zTilted = -yTipHead * st + zTipHead * ct;
  // Boom rotation is -elevationRad about X; boom pivot sits at (pivotY, pivotZ).
  const ce = Math.cos(elevationRad);
  const se = Math.sin(elevationRad);
  const tipDistance = teleTipDistance(spec, extension);
  const yBoom = yTilted * ce + (tipDistance + zTilted) * se;
  const zBoom = -yTilted * se + (tipDistance + zTilted) * ce;
  return { height: spec.pivotY + yBoom, reach: spec.pivotZ + zBoom };
}

/** Boom-tip (not fork tip) height, retained for quick checks. */
export function teleTipHeight(spec: TelehandlerSpec, extension: number, elevationRad: number): number {
  return spec.pivotY + teleTipDistance(spec, extension) * Math.sin(elevationRad);
}

export interface TeleWheel {
  pivot: THREE.Group;
  spin: THREE.Group;
  front: boolean;
}

export interface TeleStabiliser {
  pivot: THREE.Group;
  leg: THREE.Group;
  dir: number;
}

interface RamVisual {
  group: THREE.Group;
  barrel: THREE.Mesh;
  rod: THREE.Mesh;
  /** Static anchor in the parent space the ram lives in. */
  anchor: THREE.Vector3;
  /** Moving tip in the space the parent node moves in (resolved per update). */
  tip: THREE.Vector3;
}

export interface TelehandlerParts {
  spec: TelehandlerSpec;
  root: THREE.Group;
  beaconMaterial: THREE.MeshStandardMaterial;
  wheels: TeleWheel[];
  boomPivot: THREE.Group;
  sections: [THREE.Group, THREE.Group, THREE.Group];
  tipMount: THREE.Group;
  head: THREE.Group;
  attachmentMount: THREE.Group;
  tipAnchor: THREE.Object3D;
  stabilisers: TeleStabiliser[];
  headPos: THREE.Vector3;
  /**
   * Apply boom elevation, extension, attachment tilt and stabiliser amount
   * (0 = raised/stowed, 1 = fully deployed). Also repositions all hydraulic rams.
   */
  applyBoom(elevationRad: number, extension: number, tiltRad: number, stabiliserAmount: number): void;
  /** Restore every pose transform to its default (used before measuring stats). */
  resetPose(): void;
}

const UP = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();

function unitCylinderGeometry(radius: number, taper = 1, seg = 12): THREE.CylinderGeometry {
  const geometry = new THREE.CylinderGeometry(radius * taper, radius, 1, seg);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

function addRam(
  parent: THREE.Object3D,
  anchor: THREE.Vector3,
  tip: THREE.Vector3,
  barrelMaterial: THREE.Material,
  rodMaterial: THREE.Material,
  radius: number,
  barrelGeo: THREE.CylinderGeometry,
  rodGeo: THREE.CylinderGeometry,
): RamVisual {
  const group = new THREE.Group();
  group.position.copy(anchor);
  const barrel = new THREE.Mesh(barrelGeo, barrelMaterial);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  const rod = new THREE.Mesh(rodGeo, rodMaterial);
  rod.castShadow = true;
  group.add(barrel, rod);
  parent.add(group);
  return { group, barrel, rod, anchor, tip };
}

function placeRam(ram: RamVisual, anchorWorld: THREE.Vector3, tipWorld: THREE.Vector3): void {
  TMP_A.subVectors(tipWorld, anchorWorld);
  const length = Math.max(0.05, TMP_A.length());
  ram.group.position.copy(anchorWorld);
  TMP_A.multiplyScalar(1 / length);
  ram.group.quaternion.setFromUnitVectors(UP, TMP_A);
  const barrelLength = length * 0.6;
  ram.barrel.scale.y = barrelLength;
  ram.rod.position.y = barrelLength * 0.82;
  ram.rod.scale.y = Math.max(0.05, length - barrelLength * 0.82);
}

/**
 * Build the raw telehandler geometry. Materials are shared-cache instances; the
 * caller must clone materials before altering colour or wireframe state.
 */
export function buildTelehandlerParts(id: TelehandlerId): TelehandlerParts {
  const spec = telehandlerSpec(id);
  const root = new THREE.Group();
  root.name = `showroom-${id}`;

  const { wheelRadius: R, wheelWidth, wheelbase, track, chassisW, chassisY, chassisLen } = spec;
  const body = '#3a4a6b';
  const dark = '#27314a';
  const steel = '#cdd9e5';
  const accent = '#f0b429';

  /* ------------------------------- Wheels ------------------------------- */
  const wheels: TeleWheel[] = [];
  // X = across the tyre, Y = radial block depth, Z = tangential block length.
  const lugGeometry = new THREE.BoxGeometry(wheelWidth * 0.9, 0.11, 0.15);
  const lugMaterial = mat('#1a1f2c', 0.86, 0.06);
  for (const z of [wheelbase / 2, -wheelbase / 2]) {
    for (const sx of [-1, 1]) {
      const x = sx * (track / 2);
      const pivot = new THREE.Group();
      pivot.position.set(x, R, z);
      const spin = new THREE.Group();
      pivot.add(spin);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, wheelWidth, 22), mat('#1e2431', 0.84, 0.08));
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      tyre.receiveShadow = true;
      spin.add(tyre);
      // Chunky block tread around the carcass.
      const lugs = 14;
      for (let i = 0; i < lugs; i += 1) {
        const angle = (i / lugs) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeometry, lugMaterial);
        lug.position.set(sx * wheelWidth * 0.06, Math.cos(angle) * (R - 0.048), Math.sin(angle) * (R - 0.048));
        lug.rotation.x = angle;
        lug.castShadow = true;
        spin.add(lug);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.52, R * 0.52, wheelWidth + 0.03, 18), mat(steel, 0.38, 0.5));
      hub.rotation.z = Math.PI / 2;
      spin.add(hub);
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.23, R * 0.23, wheelWidth + 0.07, 12), mat(accent, 0.4, 0.35));
      hubCap.rotation.z = Math.PI / 2;
      spin.add(hubCap);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.055), mat('#2b3448', 0.5, 0.4));
        bolt.position.set((wheelWidth + 0.035) * Math.sign(sx), Math.cos(a) * R * 0.35, Math.sin(a) * R * 0.35);
        spin.add(bolt);
      }
      root.add(pivot);
      wheels.push({ pivot, spin, front: z > 0 });

      // Mudguard arch over each wheel.
      addBox(root, [wheelWidth + 0.14, 0.085, R * 2.35], [x, R * 2 + 0.09, z], dark, { metal: 0.2, rot: [0, 0, 0] });
      addBox(root, [0.06, 0.24, R * 2.2], [x + sx * (wheelWidth / 2 + 0.05), R * 2 + 0.02, z], body, { metal: 0.15 }).rotation.z = sx * -0.22;
    }
  }
  // Axles through the chassis.
  for (const z of [wheelbase / 2, -wheelbase / 2]) {
    addCylinder(root, 0.075, track * 0.86, [0, R, z], '#59647e', { rot: [0, 0, Math.PI / 2], metal: 0.45, seg: 12 });
  }

  /* ------------------------------- Chassis ------------------------------ */
  addBox(root, [chassisW, 0.5, chassisLen], [0, chassisY, 0.05], body, { metal: 0.12 });
  addBox(root, [chassisW * 0.92, 0.2, chassisLen * 0.9], [0, chassisY - 0.3, 0.05], dark, { metal: 0.25 });
  // Side accent rails.
  for (const sx of [-1, 1]) {
    addBox(root, [0.035, 0.15, chassisLen * 0.86], [sx * (chassisW / 2 + 0.015), chassisY + 0.02, 0.05], accent, { metal: 0.15 });
    // Front tow eye + rear hitch.
    addBox(root, [0.17, 0.17, 0.16], [sx * chassisW * 0.28, chassisY - 0.12, chassisLen / 2 + 0.12], dark, { metal: 0.4 });
  }
  addBox(root, [0.2, 0.2, 0.22], [0, chassisY - 0.12, chassisLen / 2 + 0.2], dark, { metal: 0.45 });

  // Engine hood / rear body under the boom.
  addBox(root, [chassisW * 0.985, spec.hoodH, spec.hoodLen], [0, spec.hoodY, spec.hoodZ], body, { metal: 0.1 });
  addBox(root, [chassisW * 0.86, 0.07, spec.hoodLen * 0.92], [0, spec.hoodY + spec.hoodH / 2 + 0.03, spec.hoodZ], dark, { metal: 0.18 });
  for (let i = -2; i <= 2; i += 1) {
    addBox(root, [chassisW * 0.56, 0.035, 0.07], [0, spec.hoodY + spec.hoodH / 2 + 0.075, spec.hoodZ + i * 0.22], '#4a5878', { metal: 0.3 });
  }
  for (const sx of [-1, 1]) {
    addBox(root, [0.03, 0.16, spec.hoodLen * 0.96], [sx * (chassisW / 2 + 0.01), spec.hoodY - spec.hoodH * 0.22, spec.hoodZ], accent, { metal: 0.15 });
    // Side louvre vents on the engine hood.
    for (let i = 0; i < 4; i += 1) {
      addBox(root, [0.035, 0.2, 0.075], [sx * (chassisW / 2 + 0.02), spec.hoodY + 0.08, spec.hoodZ - 0.36 + i * 0.13], '#1f2a40', { metal: 0.25, rough: 0.8 });
    }
  }
  // Counterweight slab and rear ballast plates.
  const cwZ = -wheelbase / 2 - 0.46;
  addBox(root, [chassisW * 0.94, 0.74, 0.5], [0, chassisY + 0.28, cwZ], body, { metal: 0.14 });
  for (let i = -1; i <= 1; i += 1) {
    addBox(root, [chassisW * 0.34, 0.16, 0.13], [i * chassisW * 0.3, chassisY + 0.16, cwZ - 0.29], '#3b4760', { metal: 0.35 });
  }
  addBox(root, [0.36, 0.14, 0.05], [0, chassisY + 0.58, cwZ - 0.27], accent, { metal: 0.15 });
  // Rear hitch block and tow pin.
  addBox(root, [0.3, 0.22, 0.2], [0, chassisY - 0.1, cwZ - 0.36], dark, { metal: 0.45 });
  addBox(root, [0.16, 0.16, 0.16], [0, chassisY + 0.02, cwZ - 0.42], '#3b4760', { metal: 0.5 });
  // Rear lights.
  for (const sx of [-1, 1]) {
    addBox(root, [0.15, 0.1, 0.04], [sx * chassisW * 0.36, chassisY + 0.42, cwZ - 0.265], '#ff563f', { metal: 0.15, rough: 0.35 });
    addBox(root, [0.07, 0.06, 0.04], [sx * chassisW * 0.26, chassisY + 0.42, cwZ - 0.27], '#fff5c2', { metal: 0.1, rough: 0.35 });
  }

  // Exhaust stack behind the cab on the right.
  const exhaustX = chassisW / 2 - 0.15;
  const exhaustZ = spec.hoodZ - 0.15;
  addCylinder(root, 0.06, 0.95, [exhaustX, spec.hoodY + 0.5, exhaustZ], '#3a4358', { metal: 0.55, rough: 0.4, seg: 12 });
  addCylinder(root, 0.075, 0.28, [exhaustX, spec.hoodY + 0.64, exhaustZ], '#4a5878', { metal: 0.45, rough: 0.45, seg: 12 });
  addCylinder(root, 0.085, 0.06, [exhaustX, spec.hoodY + 0.99, exhaustZ], steel, { metal: 0.7, rough: 0.3, seg: 12 });
  // Air intake stack on the left of the counterweight.
  addCylinder(root, 0.09, 0.36, [-chassisW * 0.32, chassisY + 0.62, spec.hoodZ - 0.42], dark, { metal: 0.3, seg: 12 });
  addCylinder(root, 0.11, 0.07, [-chassisW * 0.32, chassisY + 0.82, spec.hoodZ - 0.42], accent, { metal: 0.2, seg: 12 });

  // Access steps under the cab door (left side).
  for (let i = 0; i < 2; i += 1) {
    const stepX = -chassisW / 2 - 0.16 - i * 0.04;
    addBox(root, [0.3, 0.06, 0.52], [stepX, 0.62 - i * 0.23, spec.cabZ + 0.12], dark, { metal: 0.3 });
    addBox(root, [0.32, 0.03, 0.1], [stepX, 0.62 - i * 0.23 + 0.04, spec.cabZ + 0.34], accent, { metal: 0.2 });
  }
  addBox(root, [0.06, 0.52, 0.06], [-chassisW / 2 - 0.24, 0.82, spec.cabZ - 0.16], dark, { metal: 0.35 });

  /* --------------------------------- Cab -------------------------------- */
  const cx = spec.cabX;
  const cy = spec.cabBaseY;
  const cz = spec.cabZ;
  const cabTop = cy + spec.cabH;
  // Floor support pan.
  addBox(root, [spec.cabW + 0.16, 0.1, spec.cabL + 0.16], [cx, cy - 0.05, cz], dark, { metal: 0.25 });
  // Lower door panel and body waist.
  addBox(root, [spec.cabW, 0.44, spec.cabL], [cx, cy + 0.24, cz], body, { metal: 0.1 });
  addBox(root, [spec.cabW + 0.02, 0.07, spec.cabL + 0.02], [cx, cy + 0.49, cz], dark, { metal: 0.25 });
  // Corner pillars and roof.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(root, [0.075, spec.cabH - 0.18, 0.075], [cx + sx * (spec.cabW / 2 - 0.035), cy + 0.42 + (spec.cabH - 0.18) / 2, cz + sz * (spec.cabL / 2 - 0.035)], dark, { metal: 0.3 });
    }
  }
  addBox(root, [spec.cabW + 0.08, 0.12, spec.cabL + 0.1], [cx, cabTop + 0.03, cz], body, { metal: 0.12 });
  addBox(root, [spec.cabW * 0.72, 0.035, spec.cabL * 0.82], [cx, cabTop + 0.105, cz], dark, { metal: 0.25 });
  // Glazing: windscreen, rear, left door window and right window.
  const glass = '#1b3557';
  addBox(root, [spec.cabW * 0.82, spec.cabH * 0.52, 0.035], [cx, cy + 0.44 + spec.cabH * 0.42, cz + spec.cabL / 2 + 0.004], glass, { rough: 0.16, metal: 0.2, rot: [-0.09, 0, 0] });
  addBox(root, [spec.cabW * 0.78, spec.cabH * 0.46, 0.035], [cx, cy + 0.44 + spec.cabH * 0.42, cz - spec.cabL / 2 - 0.004], glass, { rough: 0.18, metal: 0.2 });
  addBox(root, [0.035, spec.cabH * 0.46, spec.cabL * 0.58], [cx - spec.cabW / 2 - 0.004, cy + 0.44 + spec.cabH * 0.42, cz + 0.08], glass, { rough: 0.16, metal: 0.2 });
  addBox(root, [0.035, spec.cabH * 0.4, spec.cabL * 0.48], [cx + spec.cabW / 2 + 0.004, cy + 0.44 + spec.cabH * 0.42, cz + 0.06], glass, { rough: 0.18, metal: 0.2 });
  // Door seam, handle and grab rail.
  addBox(root, [0.03, spec.cabH * 0.74, 0.045], [cx - spec.cabW / 2 - 0.012, cy + 0.44 + (spec.cabH - 0.2) / 2, cz - spec.cabL * 0.3], dark, { metal: 0.3 });
  addBox(root, [0.05, 0.055, 0.18], [cx - spec.cabW / 2 - 0.04, cy + 0.62, cz - spec.cabL * 0.1], accent, { metal: 0.25 });
  addBox(root, [0.045, spec.cabH * 0.72, 0.045], [cx - spec.cabW / 2 - 0.08, cy + 0.46 + (spec.cabH - 0.2) / 2, cz + spec.cabL / 2 - 0.05], steel, { metal: 0.55 });
  // Roof drip strip / sun visor.
  addBox(root, [spec.cabW * 0.94, 0.06, 0.2], [cx, cabTop + 0.06, cz + spec.cabL / 2 + 0.12], dark, { metal: 0.25, rot: [0.18, 0, 0] });
  // Seat and steering wheel inside the cab.
  addBox(root, [0.4, 0.13, 0.42], [cx + 0.04, cy + 0.56, cz - 0.12], '#1d263b', { rough: 0.85 });
  addBox(root, [0.4, 0.52, 0.12], [cx + 0.04, cy + 0.86, cz - 0.34], '#1d263b', { rough: 0.85, rot: [-0.08, 0, 0] });
  addBox(root, [0.14, 0.3, 0.14], [cx + 0.04, cy + 0.69, cz - 0.08], accent, { rough: 0.8 });
  addCylinder(root, 0.06, 0.05, [cx + 0.04, cy + 0.98, cz + 0.26], '#151c2c', { rot: [0.98, 0, 0], seg: 12 });
  addCylinder(root, 0.026, 0.34, [cx + 0.04, cy + 0.86, cz + 0.34], '#e9eff8', { rot: [0.55, 0, 0], metal: 0.4, seg: 10 });
  addBox(root, [0.08, 0.06, 0.26], [cx + 0.04, cy + 0.56, cz + 0.28], '#1d263b', { rough: 0.7 });

  // Mirrors on both sides of the cab.
  for (const sx of [-1, 1]) {
    addBox(root, [0.2, 0.035, 0.035], [cx + sx * (spec.cabW / 2 + 0.11), cy + spec.cabH * 0.72, cz + spec.cabL / 2 - 0.06], dark, { metal: 0.3 });
    addBox(root, [0.07, 0.26, 0.16], [cx + sx * (spec.cabW / 2 + 0.21), cy + spec.cabH * 0.7, cz + spec.cabL / 2 - 0.06], dark, { metal: 0.3 });
    addBox(root, [0.075, 0.2, 0.125], [cx + sx * (spec.cabW / 2 + 0.215), cy + spec.cabH * 0.7, cz + spec.cabL / 2 - 0.052], '#9fd0ff', { rough: 0.14, metal: 0.5 });
  }

  // Cab lamps: low headlights and roof work lights (the '#fff5bc' colour becomes the
  // showroom "lights" material role, found again after cloning).
  for (const sx of [-1, 1]) {
    addBox(root, [0.2, 0.12, 0.05], [cx + sx * spec.cabW * 0.3, cy + 0.25, cz + spec.cabL / 2 + 0.03], '#fff5bc', { rough: 0.25 });
    addBox(root, [0.17, 0.11, 0.09], [cx + sx * spec.cabW * 0.28, cabTop + 0.17, cz + spec.cabL / 2 + 0.03], '#fff5bc', { rough: 0.25 });
  }
  addBox(root, [spec.cabW * 0.68, 0.07, 0.12], [cx, cabTop + 0.13, cz + spec.cabL / 2 + 0.02], dark, { metal: 0.3 });

  // Beacon.
  const beaconMaterial = new THREE.MeshStandardMaterial({ color: '#ffbc21', emissive: '#ff9d00', emissiveIntensity: 0.5 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.16, 14), beaconMaterial);
  beacon.position.set(cx + spec.cabW * 0.24, cabTop + 0.28, cz - spec.cabL * 0.24);
  beacon.castShadow = true;
  root.add(beacon);
  addCylinder(root, 0.15, 0.04, [beacon.position.x, beacon.position.y - 0.1, beacon.position.z], '#2e3751', { seg: 16 });

  /* ------------------------------ Boom pivot ---------------------------- */
  const { boomX, pivotY, pivotZ, sectionW, sectionH } = spec;
  const chassisTop = chassisY + 0.25;
  // Pivot towers either side of the boom.
  for (const sx of [-1, 1]) {
    const towerH = pivotY - chassisTop + 0.34;
    addBox(root, [0.14, towerH, 0.56], [boomX + sx * (sectionW / 2 + 0.12), chassisTop + towerH / 2 - 0.08, pivotZ], dark, { metal: 0.3 });
    addBox(root, [0.17, 0.16, 0.68], [boomX + sx * (sectionW / 2 + 0.12), chassisTop + 0.02, pivotZ], '#3b4760', { metal: 0.35 });
    addCylinder(root, 0.07, 0.09, [boomX + sx * (sectionW / 2 + 0.2), pivotY, pivotZ], accent, { rot: [0, 0, Math.PI / 2], metal: 0.45, seg: 12 });
  }
  addBox(root, [sectionW + 0.36, 0.2, 0.42], [boomX, chassisTop + 0.02, pivotZ], '#313c58', { metal: 0.3 });
  addCylinder(root, 0.085, sectionW + 0.34, [boomX, pivotY, pivotZ], steel, { rot: [0, 0, Math.PI / 2], metal: 0.65, rough: 0.3, seg: 14 });

  const boomPivot = new THREE.Group();
  boomPivot.name = 'vs-boom-pivot';
  boomPivot.position.set(boomX, pivotY, pivotZ);
  root.add(boomPivot);

  const [l0, l1, l2] = spec.sections;
  const [o1, o2] = spec.overlaps;
  const [slide1, slide2] = spec.slides;
  const base1 = l0 - o1;
  const base2 = l1 - o2;

  const makeSection = (
    parent: THREE.Object3D,
    length: number,
    width: number,
    height: number,
    tint: string,
    name: string,
    addCap = false,
  ): THREE.Group => {
    const group = new THREE.Group();
    group.name = name;
    parent.add(group);
    addBox(group, [width, height, length], [0, 0, length / 2], tint, { metal: 0.18, rough: 0.5 });
    addBox(group, [width * 0.6, 0.05, length * 0.82], [0, height / 2 + 0.028, length * 0.5], accent, { metal: 0.2, rough: 0.45 });
    for (const sx of [-1, 1]) {
      addBox(group, [0.028, height * 0.24, length * 0.84], [sx * (width / 2 + 0.012), 0.03, length * 0.5], accent, { metal: 0.2 });
      // Wear pads where the next stage slides out.
      addBox(group, [0.035, height * 0.42, 0.1], [sx * (width / 2 + 0.014), 0, length - 0.16], '#1f2a40', { metal: 0.2, rough: 0.8 });
    }
    // Top hose run.
    addBox(group, [0.05, 0.035, length * 0.9], [-width * 0.22, height / 2 + 0.065, length * 0.52], '#1f2a40', { metal: 0.25, rough: 0.75 });
    if (addCap) {
      addBox(group, [width * 1.02, height * 0.82, 0.12], [0, 0, length - 0.04], dark, { metal: 0.35 });
      addBox(group, [width * 0.52, height * 0.2, 0.05], [0, 0, length + 0.025], accent, { metal: 0.25 });
    }
    return group;
  };

  const s0 = makeSection(boomPivot, l0, sectionW, sectionH, body, 'vs-boom-outer', false);
  // Pivot bosses on the outer section.
  for (const sx of [-1, 1]) {
    addCylinder(s0, sectionH * 0.3, 0.06, [sx * (sectionW / 2 + 0.02), 0, 0.06], '#3b4760', { rot: [0, 0, Math.PI / 2], metal: 0.4, seg: 14 });
  }
  const s1 = makeSection(boomPivot, l1, sectionW - 0.055, sectionH - 0.07, '#42537a', 'vs-boom-mid');
  s1.position.z = base1;
  const s2 = makeSection(s1, l2, sectionW - 0.11, sectionH - 0.14, '#4a5c86', 'vs-boom-inner', true);
  s2.position.z = base2;

  // Tie rods / keepers at each section mouth.
  for (const sx of [-1, 1]) {
    addBox(boomPivot, [0.05, 0.1, 0.16], [sx * (sectionW / 2 + 0.03), 0.02, l0 - 0.1], dark, { metal: 0.35 });
  }

  /* ------------------------- Tilt head + carriage ------------------------ */
  const tipMount = new THREE.Group();
  tipMount.name = 'vs-boom-tip';
  tipMount.position.set(0, 0, l2);
  s2.add(tipMount);

  const headPos = new THREE.Vector3(0, 0, 0.1);
  const head = new THREE.Group();
  head.name = 'vs-attachment-head';
  head.position.copy(headPos);
  tipMount.add(head);

  // Quick-hitch face plate and hooks on the tilting head.
  addBox(head, [sectionW + 0.2, 0.52, 0.1], [0, 0.02, 0.03], dark, { metal: 0.3 });
  addBox(head, [sectionW + 0.08, 0.06, 0.13], [0, 0.29, 0.04], accent, { metal: 0.25 });
  for (const sx of [-1, 1]) {
    addBox(head, [0.1, 0.3, 0.12], [sx * (sectionW / 2 - 0.02), 0.12, 0.09], '#3b4760', { metal: 0.4 });
    addBox(head, [0.13, 0.07, 0.16], [sx * (sectionW / 2 - 0.02), 0.27, 0.1], steel, { metal: 0.6 });
  }
  addBox(head, [0.2, 0.2, 0.2], [0, -0.16, 0.0], '#3b4760', { metal: 0.35 });
  const attachmentMount = new THREE.Group();
  attachmentMount.name = 'vs-attachment-mount';
  attachmentMount.position.set(0, 0, 0.075);
  head.add(attachmentMount);
  const tipAnchor = new THREE.Object3D();
  tipAnchor.name = 'vs-fork-tip-anchor';
  tipAnchor.position.set(0, -0.18, spec.forkLength * 0.86);
  attachmentMount.add(tipAnchor);

  // Add the attachments as children of the mount in the carriage frame.
  // (Imported lazily to avoid a cycle between attachments and telehandler-rig.)
  // The caller composes them before material cloning.

  /* ------------------------------ Hydraulics ----------------------------- */
  const barrelMaterial = mat('#2b3448', 0.42, 0.5);
  const rodMaterial = mat('#dbe6f2', 0.22, 0.8);
  const liftBarrelGeo = unitCylinderGeometry(0.062);
  const liftRodGeo = unitCylinderGeometry(0.036);
  const liftRams: { ram: RamVisual; x: number; tipLocal: THREE.Vector3 }[] = [];
  for (const sx of [-1, 1]) {
    const x = boomX + sx * 0.15;
    const anchor = new THREE.Vector3(x, chassisTop + 0.04, pivotZ + 0.86);
    const ram = addRam(root, anchor, new THREE.Vector3(x, -sectionH * 0.36, 1.18), barrelMaterial, rodMaterial, 0.062, liftBarrelGeo, liftRodGeo);
    liftRams.push({ ram, x: sx * 0.15, tipLocal: new THREE.Vector3(sx * 0.15, -sectionH * 0.44, 1.16) });
    // Fixed clevis on the chassis.
    addBox(root, [0.22, 0.16, 0.2], [x, chassisTop + 0.02, pivotZ + 0.86], dark, { metal: 0.35 });
  }

  const tiltBarrelGeo = unitCylinderGeometry(0.038);
  const tiltRodGeo = unitCylinderGeometry(0.024);
  const tiltRams: { ram: RamVisual; anchor: THREE.Vector3; bracket: THREE.Vector3 }[] = [];
  for (const sx of [-1, 1]) {
    const anchor = new THREE.Vector3(sx * (sectionW * 0.28), -sectionH * 0.28, -0.42);
    const ram = addRam(tipMount, anchor, new THREE.Vector3(0, 0, 0), barrelMaterial, rodMaterial, 0.038, tiltBarrelGeo, tiltRodGeo);
    tiltRams.push({ ram, anchor, bracket: new THREE.Vector3(sx * (sectionW * 0.28), 0.24, -0.03) });
  }

  // Extension ram along the right flank of the outer section.
  const extBarrelLen = 1.15;
  const extBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, extBarrelLen, 12), barrelMaterial);
  extBarrel.rotation.x = Math.PI / 2;
  extBarrel.position.set(sectionW / 2 + 0.07, 0.12, 0.5 + extBarrelLen / 2);
  extBarrel.castShadow = true;
  s0.add(extBarrel);
  const extRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1, 10), rodMaterial);
  extRod.rotation.x = Math.PI / 2;
  extRod.castShadow = true;
  s0.add(extRod);
  addBox(s0, [0.1, 0.15, 0.18], [sectionW / 2 + 0.06, 0.12, 0.46], dark, { metal: 0.35 });
  addBox(s0, [0.1, 0.15, 0.14], [sectionW / 2 + 0.06, 0.12, 0.5 + extBarrelLen], dark, { metal: 0.35 });

  /* ----------------------------- Stabilisers ----------------------------- */
  const stabilisers: TeleStabiliser[] = [];
  const stabZPositions: number[] = [wheelbase / 2 + 0.55];
  if (spec.stabiliserLegs === 4) stabZPositions.push(-wheelbase / 2 - 0.55);
  const stabLen = spec.stabiliserLen;
  const stabY = chassisY + 0.28;
  for (const z of stabZPositions) {
    for (const dir of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(dir * (chassisW / 2 - 0.04), stabY, z);
      root.add(pivot);
      // Horizontal beam.
      addBox(pivot, [stabLen, 0.13, 0.2], [dir * (stabLen / 2), 0, 0], dark, { metal: 0.3 });
      addBox(pivot, [stabLen * 0.85, 0.04, 0.06], [dir * (stabLen / 2), 0.085, 0.08], accent, { metal: 0.2 });
      addBox(pivot, [0.22, 0.24, 0.28], [0, 0, 0], '#3b4760', { metal: 0.35 });
      // Hinged leg group: geometry hangs from the local origin so scale.y retracts it.
      const leg = new THREE.Group();
      leg.position.set(dir * (stabLen - 0.04), 0, 0);
      pivot.add(leg);
      const legLen = stabY - 0.07;
      const legCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, legLen, 12), barrelMaterial);
      legCyl.position.y = -legLen / 2;
      legCyl.castShadow = true;
      leg.add(legCyl);
      const chrome = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, legLen * 0.6, 10), rodMaterial);
      chrome.position.y = -legLen * 0.7;
      leg.add(chrome);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.075, 0.4), mat('#3b4760', 0.6, 0.25));
      pad.position.y = -legLen;
      pad.castShadow = true;
      pad.receiveShadow = true;
      leg.add(pad);
      addBox(leg, [0.44, 0.035, 0.1], [0, -legLen + 0.055, 0.18], accent, { metal: 0.2 });
      stabilisers.push({ pivot, leg, dir });
    }
  }

  const tmpTip = new THREE.Vector3();
  const tmpBracket = new THREE.Vector3();

  const applyBoom = (elevationRad: number, extension: number, tiltRad: number, stabiliserAmount: number): void => {
    const ext = Math.max(0, Math.min(1, extension));
    boomPivot.rotation.x = -elevationRad;
    s1.position.z = base1 + ext * slide1;
    s2.position.z = base2 + ext * slide2;
    head.rotation.x = -tiltRad;

    const cosE = Math.cos(elevationRad);
    const sinE = Math.sin(elevationRad);
    for (const item of liftRams) {
      tmpTip.set(
        boomX + item.tipLocal.x,
        pivotY + item.tipLocal.y * cosE + item.tipLocal.z * sinE,
        pivotZ - item.tipLocal.y * sinE + item.tipLocal.z * cosE,
      );
      placeRam(item.ram, item.ram.anchor, tmpTip);
    }

    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);
    for (const item of tiltRams) {
      // Head pivot rotation is -tiltRad about X, then the offset to the head origin.
      const bx = item.bracket.x;
      const by = item.bracket.y * cosT + item.bracket.z * sinT + headPos.y;
      const bz = -item.bracket.y * sinT + item.bracket.z * cosT + headPos.z;
      tmpBracket.set(bx, by, bz);
      placeRam(item.ram, item.anchor, tmpBracket);
    }

    // Extension ram: the rod slides out of the barrel as the mid stage extends.
    const rodExtent = 0.5 + ext * (slide1 * 0.92 + 0.18);
    extRod.scale.y = rodExtent;
    extRod.position.set(sectionW / 2 + 0.07, 0.12, 0.5 + extBarrelLen - 0.12 + rodExtent / 2);

    // Stabilisers: stowed = beam folded up near vertical, leg retracted; deployed =
    // beam level, pad on the floor. The tight 1.44 rad fold keeps the travel envelope
    // close to the wheel track.
    const stow = 1 - Math.max(0, Math.min(1, stabiliserAmount));
    for (const leg of stabilisers) {
      leg.pivot.rotation.z = leg.dir * 1.44 * stow;
      leg.leg.scale.y = 1 - 0.7 * stow;
    }
  };

  const resetPose = (): void => {
    // Travel / rest pose: boom horizontal, attachment level, stabilisers stowed.
    applyBoom(0, 0, 0, 0);
  };
  resetPose();

  return {
    spec,
    root,
    beaconMaterial,
    wheels,
    boomPivot,
    sections: [s0, s1, s2],
    tipMount,
    head,
    attachmentMount,
    tipAnchor,
    stabilisers,
    headPos,
    applyBoom,
    resetPose,
  };
}
