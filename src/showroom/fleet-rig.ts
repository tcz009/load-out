/**
 * Vehicle Asset Studio — supplied DeepSeek Fleet v1.1 GLB layer.
 *
 * `FleetVehicleRig` wraps the original procedural `ShowroomRigHandle` (kept as the
 * fallback and as the source of procedural-only slots) and lazily attaches a supplied
 * `FleetGlb` when one is mapped for the slot:
 *
 *   loading  → no rig is shown while the GLB is fetched/parsed
 *   glb      → GLB attached, procedural root hidden exactly once (zero draw calls)
 *   fallback → missing/corrupt GLB: procedural rig stays visible, reason recorded
 *   procedural → no supplied GLB for this slot (curtain18, crane18)
 *
 * Async safety: every request takes a token. A resolved GLB whose token is stale (the
 * vehicle changed, the rig was disposed, or a newer request superseded it) is disposed
 * immediately and never attached. Failures are caught and recorded, never thrown.
 *
 * Calibration (from the supplied clips in the GLBs; 0..1 control → supplied demo pose):
 *   forklifts : SlideRails.y + Carriage.y += 1.18 × lift, SideShift.x += 0.14 × shift,
 *               MastTilt.x = −tilt, Steer_Back* steer, Wheel_* spin around local X.
 *   tele      : BoomElevation.x = −elevation; Extension_k.z += slide × extend
 *               (TC 1.951, T9 2.326, T14 2.686); AttachmentTilt.x = elevation − tilt
 *               (keeps the forks level, tilt adds); T14 Leg/Pad outriggers; steering
 *               modes front / four-wheel / crab.
 *   trucks    : Steer_Front* yaw, Wheel_* local-X spin; LC26 crane Slew / InnerBoom /
 *               Knuckle / Extension and outriggers from the crane + stabiliser controls.
 *
 * The supplied GLB uses its own forks (`Tines` on forklifts, `ForkFrame` on telehandlers)
 * for `pallet-forks`. For the other four attachments our original procedural carriage
 * attachments are mounted on the supplied fork heel (under `SideShift` for forklifts,
 * under `AttachmentTilt` for telehandlers) and the supplied fork mesh is hidden.
 * Colours use `FleetGlb.setPaint` (paint material only; vertex-coloured trim/rubber/
 * glass/lights are untouched). Liveries apply to the procedural fallback only.
 */
import * as THREE from 'three';
import {
  FLEET_MODELS,
  SHOWROOM_FLEET_MODEL,
  loadFleetGlb,
  type FleetCode,
  type FleetFamily,
  type FleetGlb,
} from '../render/fleet-glb';
import {
  effectiveAttachment,
  maxSteerRadians,
  steerFactors,
  type AttachmentId,
  type ResolvedLivery,
  type ShowroomVehicle,
} from './vehicle-catalog';
import { buildAttachmentGroup } from './attachments';
import { telehandlerSpec } from './telehandler-rig';
import {
  addMarker,
  addProxyBox,
  makeProxyMaterial,
  type RigFrame,
  type ShowroomRigHandle,
} from './showroom-models';
import { computeModelStats, type ModelStats } from './vehicle-stats';
import {
  DEFAULT_CONTROLS,
  type ControlState,
  type FleetDebugState,
  type LiveMetrics,
} from './showroom-types';

/* -------------------------------------------------------------------------- */
/* Calibration — values taken from the supplied GLB clips                     */
/* -------------------------------------------------------------------------- */

/** Forklift `Operate` / `Shift` / `Tilt` clip amounts at the demo pose (0..1 control). */
export const FORKLIFT_CALIBRATION = {
  liftRail: 1.18,
  liftCarriage: 1.18,
  sideShift: 0.14,
} as const;

/** Telehandler `Operate` clip: how many Extension_k nodes move and by how much (metres). */
export const TELE_EXTENSION_CALIBRATION: Partial<Record<FleetCode, { nodes: number; slide: number }>> = {
  TC: { nodes: 1, slide: 1.951 },
  T9: { nodes: 2, slide: 2.326 },
  T14: { nodes: 3, slide: 2.686 },
};

/** Telehandler T14 `Stabilise` clip: leg rotation, pad counter-rotation and pad drop. */
export const T14_STABILISER_CALIBRATION = {
  legAngle: 0.83,
  padDrop: 0.279,
} as const;

/** LC26 `Operate` / `Stabilise` clip amounts at the demo pose. */
export const CRANE_CALIBRATION = {
  slew: 0.83,
  innerBoom: -0.19,
  knuckle: 1.89,
  extensionX: -0.41,
  extensionY: -0.584,
  outriggerX: 0.71,
  footDrop: -0.59,
} as const;

/** Forklift attachment anchors: local Y under `SideShift` (its origin is y=0.45 at rest). */
const FORK_ATTACH_Y: Record<AttachmentId, number> = {
  'pallet-forks': 0,
  'extended-forks': -0.11,
  bucket: 0.13,
  'lifting-jib': -0.03,
  'material-handling': 0.27,
};

/** Telehandler attachment anchors: local Y under `AttachmentTilt` (origin y=1.74 at rest). */
const TELE_ATTACH_Y: Record<AttachmentId, number> = {
  'pallet-forks': 0,
  'extended-forks': -1.27,
  bucket: -1.25,
  'lifting-jib': -1.3,
  'material-handling': -1.0,
};

const FORK_ANCHOR_Z = 0.129; // == Tines mesh offset under SideShift
const TELE_ANCHOR_Z = 0.22; // == fork heel under AttachmentTilt
/** GLB fork-tip anchor (ForkFrame tine tip) in AttachmentTilt space. */
const TELE_DEFAULT_TIP: [number, number, number] = [0, -1.5, 1.44];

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function teleTipForAttachment(id: AttachmentId, forkLength: number): [number, number, number] {
  switch (id) {
    case 'extended-forks':
      return [0, -0.19, forkLength + 1.15 + 0.1];
    case 'bucket':
      return [0, -0.48, 0.9];
    case 'lifting-jib':
      return [0, -0.24, 1.74];
    case 'material-handling':
      return [0, -0.35, 1.05];
    default:
      return TELE_DEFAULT_TIP;
  }
}

/* -------------------------------------------------------------------------- */
/* FleetLayer — the attached GLB + its showroom overlays, attachments, lights */
/* -------------------------------------------------------------------------- */

class FleetLayer {
  readonly glb: FleetGlb;
  readonly code: FleetCode;
  readonly root: THREE.Group;
  readonly stats: ModelStats;
  readonly hasStabilisers: boolean;
  private readonly family: FleetFamily;
  private readonly vehicle: ShowroomVehicle;
  private readonly forkNode: string | null;
  private readonly teleSlide: { nodes: number; slide: number } | null;
  private readonly isCrane: boolean;

  private readonly attachmentGroups = new Map<AttachmentId, THREE.Group>();
  private readonly attachmentTips = new Map<AttachmentId, THREE.Object3D>();
  private defaultTip: THREE.Object3D | null = null;
  private currentTip: THREE.Object3D | null = null;
  private currentAttachment: AttachmentId | null = null;

  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly beaconMats: THREE.MeshStandardMaterial[] = [];
  private readonly lightMats: THREE.MeshStandardMaterial[] = [];
  private readonly beaconLights: THREE.PointLight[] = [];
  private readonly headLights: THREE.PointLight[] = [];
  private readonly proxyRoot: THREE.Group;
  private readonly proxyMeshes: THREE.Mesh[] = [];
  private readonly markerGroups: THREE.Group[] = [];
  private boomProxy: THREE.Mesh | null = null;
  private boomProxyRestReach = 1;
  private readonly roll: { value: number } = { value: 0 };
  private stabiliserAmount = 0;
  private readonly metrics: LiveMetrics = { ...ZERO_METRICS };
  private readonly tmpVec = new THREE.Vector3();

  constructor(vehicle: ShowroomVehicle, glb: FleetGlb) {
    this.vehicle = vehicle;
    this.glb = glb;
    this.code = glb.code;
    this.family = FLEET_MODELS[glb.code].family;
    this.teleSlide = TELE_EXTENSION_CALIBRATION[glb.code] ?? null;
    this.isCrane = glb.code === 'LC26';
    this.hasStabilisers = glb.code === 'T14' || this.isCrane;
    this.forkNode = this.family === 'forklift' ? 'Tines' : this.family === 'telehandler' ? 'ForkFrame' : null;

    this.root = new THREE.Group();
    this.root.name = `vs-fleet-layer-${glb.code}`;
    this.root.add(glb.root);
    glb.setShadows(true, true);
    glb.root.updateMatrixWorld(true);

    this.collectLighting();
    this.buildAttachments();
    this.proxyRoot = new THREE.Group();
    this.proxyRoot.name = 'vs-fleet-collision-proxy';
    this.proxyRoot.userData.vsOverlay = true;
    this.root.add(this.proxyRoot);
    this.buildOverlays();

    // Measured with the default pallet forks, overlays excluded (they are tagged overlay).
    this.stats = computeModelStats(this.root);

    // Establish the rest pose (default attachment, zero controls).
    this.update({ controls: { ...DEFAULT_CONTROLS, attachmentId: vehicle.defaultAttachment }, dt: 0, time: 0, reducedMotion: true });
  }

  /* ------------------------------ setup ------------------------------ */

  private collectLighting(): void {
    const seen = new Set<THREE.Material>();
    this.glb.root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
        if (!material || seen.has(material)) continue;
        seen.add(material);
        const std = material as THREE.MeshStandardMaterial;
        const name = std.name ?? '';
        if (name.startsWith('Beacon')) {
          if (!this.beaconMats.includes(std)) {
            this.beaconMats.push(std);
            if (std.emissive) std.emissive.set('#ffb020');
          }
        } else if (name === 'lights') {
          if (!this.lightMats.includes(std)) {
            this.lightMats.push(std);
            if (std.emissive) std.emissive.set('#ffe3a6');
          }
        }
      }
    });

    // Beacon point lights at the supplied beacon nodes (one per unique position).
    const seenPositions = new Set<string>();
    for (const name of ['Beacon9', 'Beacon1', 'Beacon2']) {
      const node = this.glb.node(name);
      if (!node) continue;
      node.getWorldPosition(this.tmpVec);
      const key = `${this.tmpVec.x.toFixed(2)}:${this.tmpVec.y.toFixed(2)}:${this.tmpVec.z.toFixed(2)}`;
      if (seenPositions.has(key)) continue;
      seenPositions.add(key);
      const light = new THREE.PointLight('#ffb020', 0, 6.5, 2);
      light.name = 'vs-fleet-beacon-light';
      light.position.copy(this.tmpVec);
      this.root.add(light);
      this.beaconLights.push(light);
    }
    // Two front work-light point lights derived from the rest envelope.
    const b = this.glb.stats.bounds;
    const cx = (b.min[0] + b.max[0]) / 2;
    const width = b.max[0] - b.min[0];
    const depth = b.max[2] - b.min[2];
    const height = b.max[1] - b.min[1];
    const z = b.max[2] - Math.min(0.55, depth * 0.12);
    const y = clamp(height * 0.3, 0.55, 1.6);
    for (const sx of [-1, 1]) {
      const light = new THREE.PointLight('#fff1c9', 0, 10, 2);
      light.name = 'vs-fleet-work-light';
      light.position.set(cx + sx * width * 0.25, y, z);
      this.root.add(light);
      this.headLights.push(light);
    }
  }

  private cloneGroupMaterials(group: THREE.Group): void {
    const clones = new Map<THREE.Material, THREE.Material>();
    const cloneOne = (source: THREE.Material): THREE.Material => {
      const existing = clones.get(source);
      if (existing) return existing;
      const copy = source.clone();
      clones.set(source, copy);
      this.ownedMaterials.push(copy);
      return copy;
    };
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOne) : cloneOne(mesh.material);
    });
  }

  private buildAttachments(): void {
    if (!this.vehicle.features.attachments) return;
    const isTele = this.family === 'telehandler';
    const parent = this.glb.node(isTele ? 'AttachmentTilt' : 'SideShift');
    if (!parent) return;
    const spec = isTele && this.vehicle.build.family === 'telehandler' ? telehandlerSpec(this.vehicle.build.teleId) : null;
    const forkLength = spec ? spec.forkLength : 1.35;
    const spacing = spec ? spec.forkSpacing : 0.3;
    const bucketWidth = spec ? spec.bucketWidth : 1.9;

    for (const id of this.vehicle.attachments) {
      if (id === 'pallet-forks') continue; // supplied GLB forks are the pallet forks
      const group = buildAttachmentGroup(id, { forkLength, spacing, bucketWidth });
      const yOffset = isTele ? (TELE_ATTACH_Y[id] ?? 0) : (FORK_ATTACH_Y[id] ?? 0);
      group.position.set(0, yOffset, isTele ? TELE_ANCHOR_Z : FORK_ANCHOR_Z);
      group.visible = false;
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      this.cloneGroupMaterials(group);
      parent.add(group);
      this.attachmentGroups.set(id, group);
      if (isTele) {
        const tip = new THREE.Object3D();
        tip.name = `vs-fleet-tip-${id}`;
        const [tx, ty, tz] = teleTipForAttachment(id, forkLength);
        tip.position.set(tx, ty, tz);
        group.add(tip);
        this.attachmentTips.set(id, tip);
      }
    }
    if (isTele) {
      this.defaultTip = new THREE.Object3D();
      this.defaultTip.name = 'vs-fleet-tip-default';
      this.defaultTip.position.set(...TELE_DEFAULT_TIP);
      parent.add(this.defaultTip);
    }
  }

  private buildOverlays(): void {
    const b = this.glb.stats.bounds;
    const w = b.max[0] - b.min[0];
    const h = b.max[1] - b.min[1];
    const l = b.max[2] - b.min[2];
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const material = makeProxyMaterial();
    const box = (parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number]): THREE.Mesh =>
      addProxyBox(parent, size, pos, material);

    if (this.family === 'forklift') {
      box(this.proxyRoot, [w, h * 0.55, l * 0.72], [cx, b.min[1] + h * 0.275, b.min[2] + l * 0.36]);
      const mast = this.glb.node('MastTilt');
      if (mast) box(mast, [w * 0.74, h * 0.82, l * 0.26], [0, h * 0.4, l * 0.16]);
      const shift = this.glb.node('SideShift');
      if (shift) box(shift, [w * 0.5, h * 0.2, l * 0.34], [0, -h * 0.08, l * 0.17]);
    } else if (this.family === 'telehandler') {
      box(this.proxyRoot, [w * 0.95, h * 0.62, l * 0.42], [cx, h * 0.31, b.min[2] + l * 0.21]);
      const boom = this.glb.node('BoomElevation');
      if (boom) {
        const restReach = Math.max(1.2, b.max[2] - boom.position.z + 0.15);
        this.boomProxyRestReach = restReach;
        this.boomProxy = box(boom, [w * 0.26, h * 0.2, 1], [0, 0, restReach / 2]);
        this.boomProxy.scale.z = restReach;
      }
      const head = this.glb.node('AttachmentTilt');
      if (head) box(head, [w * 0.42, h * 0.42, l * 0.32], [0, -h * 0.38, l * 0.28]);
    } else {
      box(this.proxyRoot, [w, h * 0.9, l * 0.98], [cx, b.min[1] + h * 0.45, cz]);
      const entry = FLEET_MODELS[this.code];
      if (entry.deck && entry.deckSize) {
        box(this.proxyRoot, [entry.deckSize[0], 0.28, entry.deckSize[1]], [entry.deck[0], entry.deck[1] - 0.12, entry.deck[2]]);
      }
    }

    this.root.traverse((object) => {
      if (object.userData && object.userData.vsProxy === true && (object as THREE.Mesh).isMesh) {
        this.proxyMeshes.push(object as THREE.Mesh);
        object.visible = false;
      }
    });

    const marker = (parent: THREE.Object3D, pos: [number, number, number], label: string): void => {
      const group = addMarker(parent, pos, label);
      group.visible = false;
      this.markerGroups.push(group);
    };

    if (this.family === 'forklift') {
      const shift = this.glb.node('SideShift');
      const mast = this.glb.node('MastTilt');
      if (shift) marker(shift, [0, -0.24, 1.28], 'Fork tip');
      if (mast) marker(mast, [0, 2.0, 0.2], 'Mast top');
      marker(this.root, [cx, clamp(h * 0.14, 0.3, 0.6), b.min[2] + 0.06], 'Hitch');
      marker(this.root, [cx, clamp(h * 0.32, 0.6, 1.0), cz - l * 0.1], 'CG');
    } else if (this.family === 'telehandler') {
      const head = this.glb.node('AttachmentTilt');
      const boom = this.glb.node('BoomElevation');
      if (head) {
        marker(head, [0, -1.46, 1.44], 'Fork tip');
        marker(head, [0, 0.05, 0.28], 'Mount');
      }
      if (boom) marker(boom, [0, 0, 0.06], 'Boom pivot');
      marker(this.root, [cx, 0.45, b.min[2] + 0.06], 'Hitch');
      marker(this.root, [cx, clamp(h * 0.38, 0.7, 1.2), b.min[2] + l * 0.3], 'CG');
      const pad = this.glb.node('Pad-1');
      if (pad) marker(pad, [0, 0.05, 0], 'Stab pad');
    } else {
      const entry = FLEET_MODELS[this.code];
      if (entry.deck && entry.deckSize) {
        const [dx, dy, dz] = entry.deck;
        marker(this.root, [dx, dy + 0.14, dz + entry.deckSize[1] * 0.32], 'Deck front');
        marker(this.root, [dx, dy + 0.14, dz - entry.deckSize[1] * 0.32], 'Deck rear');
      }
      marker(this.root, [cx, 0.55, b.min[2] + 0.06], 'Hitch');
      marker(this.root, [cx, clamp(h * 0.32, 0.7, 1.2), cz], 'CG');
      if (this.isCrane) {
        const slew = this.glb.node('Slew');
        if (slew) {
          slew.getWorldPosition(this.tmpVec);
          marker(this.root, [this.tmpVec.x, this.tmpVec.y + 0.4, this.tmpVec.z], 'Crane base');
        }
      }
    }
  }

  /* ------------------------------ state ------------------------------ */

  private setAttachment(id: AttachmentId): void {
    if (this.currentAttachment === id) return;
    this.currentAttachment = id;
    const suppliedForks = id === 'pallet-forks';
    if (this.forkNode) this.glb.setVisible(this.forkNode, suppliedForks);
    let activeTip: THREE.Object3D | null = this.defaultTip;
    for (const [attachmentId, group] of this.attachmentGroups) {
      const on = attachmentId === id;
      group.visible = on;
      if (on) activeTip = this.attachmentTips.get(attachmentId) ?? null;
    }
    if (suppliedForks) activeTip = this.defaultTip;
    this.currentTip = activeTip;
  }

  setPaint(hex: string): void {
    this.glb.setPaint(hex);
  }

  setWireframe(on: boolean): void {
    this.glb.setWireframe(on);
    for (const material of this.ownedMaterials) {
      const std = material as THREE.MeshStandardMaterial;
      if ('wireframe' in std) std.wireframe = on;
    }
  }

  setCollisionProxy(on: boolean): void {
    for (const mesh of this.proxyMeshes) mesh.visible = on;
    this.proxyRoot.visible = on;
  }

  setMarkers(on: boolean): void {
    for (const group of this.markerGroups) group.visible = on;
  }

  getMetrics(): LiveMetrics {
    return { ...this.metrics };
  }

  /* ------------------------------ animation ------------------------------ */

  update(frame: RigFrame): void {
    const controls = frame.controls;
    const dt = clamp(frame.dt, 0, 0.1);
    const time = frame.time;
    const steerInput = controls.spinTest ? Math.sin(time * 1.55) * 0.85 : clamp(controls.steer, -1, 1);
    const steerAngle = steerInput * maxSteerRadians(this.vehicle);

    this.setAttachment(effectiveAttachment(this.vehicle, controls.attachmentId));

    if (this.family === 'forklift') this.poseForklift(controls, steerAngle, dt);
    else if (this.family === 'telehandler') this.poseTelehandler(controls, steerAngle, dt, frame.reducedMotion);
    else this.poseTruck(controls, steerAngle, dt, frame.reducedMotion);

    this.applyLighting(controls.beacon, controls.lights, time, frame.reducedMotion);

    this.root.updateWorldMatrix(true, true);
    this.measure();
  }

  private spinWheels(): void {
    for (const wheel of this.glb.wheels) this.glb.rotate(wheel.wheel.name, 'x', this.roll.value);
  }

  private poseForklift(controls: ControlState, steerAngle: number, dt: number): void {
    if (controls.spinTest) this.roll.value += dt * 4.8;
    // Rear-wheel steering, as in gameplay and the supplied Steer clip.
    for (const wheel of this.glb.wheels) {
      if (!wheel.steer) continue;
      this.glb.rotate(wheel.steer.name, 'y', wheel.rear ? steerAngle : 0);
    }
    this.spinWheels();

    const lift = clamp(controls.lift, 0, 1);
    this.glb.translate('SlideRails', 'y', lift * FORKLIFT_CALIBRATION.liftRail);
    this.glb.translate('Carriage', 'y', lift * FORKLIFT_CALIBRATION.liftCarriage);
    this.glb.translate('SideShift', 'x', clamp(controls.sideShift, -1, 1) * FORKLIFT_CALIBRATION.sideShift);
    this.glb.rotate('MastTilt', 'x', -degToRad(clamp(controls.mastTiltDeg, -8, 14)));

    this.metrics.boomElevationDeg = 0;
    this.metrics.boomExtend = 0;
    this.metrics.attachmentTiltDeg = round3(clamp(controls.mastTiltDeg, -8, 14));
    this.metrics.stabiliserAmount = 0;
    this.metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
    this.metrics.rollRad = round3(this.roll.value);
    this.metrics.tipHeightM = null;
    this.metrics.tipReachM = null;
  }

  private poseTelehandler(controls: ControlState, steerAngle: number, dt: number, reducedMotion: boolean): void {
    if (controls.spinTest) this.roll.value += dt * 4.4;
    const mode = this.vehicle.features.steerModes.includes(controls.steerMode) ? controls.steerMode : 'front';
    const [frontFactor, rearFactor] = steerFactors(mode);
    for (const wheel of this.glb.wheels) {
      if (!wheel.steer) continue;
      const isFront = wheel.tag.startsWith('F');
      this.glb.rotate(wheel.steer.name, 'y', steerAngle * (isFront ? frontFactor : rearFactor));
    }
    this.spinWheels();

    const elevationDeg = clamp(controls.boomElevationDeg, 0, 90);
    const elevationRad = degToRad(elevationDeg);
    const extend = clamp(controls.boomExtend, 0, 1);
    const tiltRad = degToRad(clamp(controls.attachmentTiltDeg, -22, 26));
    this.glb.rotate('BoomElevation', 'x', -elevationRad);
    if (this.teleSlide) {
      for (let index = 0; index < this.teleSlide.nodes; index += 1) {
        this.glb.translate(`Extension_${index}`, 'z', this.teleSlide.slide * extend);
      }
    }
    // +elevation keeps the forks level; the user tilt is applied on top (positive = tips up).
    this.glb.rotate('AttachmentTilt', 'x', elevationRad - tiltRad);

    // Stabilisers: supplied T14 has Leg-1/Pad-1 + Leg1/Pad1; T9 and TC have no leg nodes.
    const target = controls.stabiliser && this.hasStabilisers ? 1 : 0;
    if (!this.hasStabilisers) this.stabiliserAmount = 0;
    else if (reducedMotion) this.stabiliserAmount = target;
    else {
      this.stabiliserAmount += (target - this.stabiliserAmount) * (1 - Math.exp(-7.5 * dt));
      if (Math.abs(target - this.stabiliserAmount) < 0.002) this.stabiliserAmount = target;
    }
    if (this.hasStabilisers) {
      const amount = this.stabiliserAmount;
      const legs: [string, string, number][] = [
        ['Leg-1', 'Pad-1', 1],
        ['Leg1', 'Pad1', -1],
      ];
      for (const [leg, pad, sign] of legs) {
        this.glb.rotate(leg, 'z', sign * T14_STABILISER_CALIBRATION.legAngle * amount);
        this.glb.rotate(pad, 'z', -sign * T14_STABILISER_CALIBRATION.legAngle * amount);
        this.glb.translate(pad, 'y', -T14_STABILISER_CALIBRATION.padDrop * amount);
      }
    }

    if (this.boomProxy) {
      const reach = this.boomProxyRestReach + (this.teleSlide ? this.teleSlide.slide * this.teleSlide.nodes * extend : 0);
      this.boomProxy.scale.z = Math.max(1, reach);
      this.boomProxy.position.z = Math.max(1, reach) / 2;
    }

    this.metrics.boomElevationDeg = round3(elevationDeg);
    this.metrics.boomExtend = round3(extend);
    this.metrics.attachmentTiltDeg = round3(radToDeg(tiltRad));
    this.metrics.stabiliserAmount = round3(this.stabiliserAmount);
    this.metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
    this.metrics.rollRad = round3(this.roll.value);
    this.metrics.carriageHeightM = null;
  }

  private poseTruck(controls: ControlState, steerAngle: number, dt: number, reducedMotion: boolean): void {
    if (controls.spinTest) this.roll.value += dt * 4.2;
    for (const wheel of this.glb.wheels) {
      if (!wheel.steer) continue;
      this.glb.rotate(wheel.steer.name, 'y', wheel.tag.startsWith('Front') ? steerAngle : 0);
    }
    this.spinWheels();

    if (this.isCrane) {
      const amount = clamp(controls.crane, 0, 1);
      this.glb.rotate('Slew', 'y', CRANE_CALIBRATION.slew * amount);
      this.glb.rotate('InnerBoom', 'z', CRANE_CALIBRATION.innerBoom * amount);
      this.glb.rotate('Knuckle', 'z', CRANE_CALIBRATION.knuckle * amount);
      // `translate()` offsets one local axis from rest, so set both axes in one write
      // (two translate calls on the same node would reset the first axis).
      const extension = this.glb.node('Extension');
      if (extension) {
        const rest = this.glb.restPositions.get('Extension');
        extension.position.set(
          (rest?.x ?? extension.position.x) + CRANE_CALIBRATION.extensionX * amount,
          (rest?.y ?? extension.position.y) + CRANE_CALIBRATION.extensionY * amount,
          rest?.z ?? extension.position.z,
        );
      }
    }
    const target = controls.stabiliser && this.hasStabilisers ? 1 : 0;
    if (!this.hasStabilisers) this.stabiliserAmount = 0;
    else if (reducedMotion) this.stabiliserAmount = target;
    else {
      this.stabiliserAmount += (target - this.stabiliserAmount) * (1 - Math.exp(-7.5 * dt));
      if (Math.abs(target - this.stabiliserAmount) < 0.002) this.stabiliserAmount = target;
    }
    if (this.isCrane) {
      const amount = this.stabiliserAmount;
      this.glb.translate('Outrigger-1', 'x', -CRANE_CALIBRATION.outriggerX * amount);
      this.glb.translate('Foot-1', 'y', CRANE_CALIBRATION.footDrop * amount);
      this.glb.translate('Outrigger1', 'x', CRANE_CALIBRATION.outriggerX * amount);
      this.glb.translate('Foot1', 'y', CRANE_CALIBRATION.footDrop * amount);
    }

    this.metrics.tipHeightM = null;
    this.metrics.tipReachM = null;
    this.metrics.carriageHeightM = null;
    this.metrics.boomElevationDeg = 0;
    this.metrics.boomExtend = 0;
    this.metrics.attachmentTiltDeg = 0;
    this.metrics.stabiliserAmount = round3(this.stabiliserAmount);
    this.metrics.effectiveSteerDeg = round3(radToDeg(steerAngle));
    this.metrics.rollRad = round3(this.roll.value);
  }

  private applyLighting(beacon: boolean, lights: boolean, time: number, reducedMotion: boolean): void {
    if (beacon) {
      const pulse = reducedMotion ? 1 : 0.62 + Math.abs(Math.sin(time * 6.2)) * 1.05;
      for (const material of this.beaconMats) material.emissiveIntensity = pulse;
      for (const light of this.beaconLights) light.intensity = reducedMotion ? 5 : 1.8 + pulse * 4.4;
    } else {
      for (const material of this.beaconMats) material.emissiveIntensity = 0.06;
      for (const light of this.beaconLights) light.intensity = 0;
    }
    if (lights) {
      for (const material of this.lightMats) material.emissiveIntensity = 2.2;
      for (const light of this.headLights) light.intensity = 9.5;
    } else {
      for (const material of this.lightMats) material.emissiveIntensity = 0.12;
      for (const light of this.headLights) light.intensity = 0;
    }
  }

  /** Convert a node's world position into layer-local (== rig-wrapper local) coordinates. */
  private localPoint(node: THREE.Object3D): THREE.Vector3 {
    node.getWorldPosition(this.tmpVec);
    return this.root.worldToLocal(this.tmpVec.clone());
  }

  private measure(): void {
    if (this.family === 'forklift') {
      const socket = this.glb.node('ForkSocket');
      this.metrics.carriageHeightM = socket ? round3(this.localPoint(socket).y) : null;
      this.metrics.tipHeightM = null;
      this.metrics.tipReachM = null;
    } else if (this.family === 'telehandler') {
      const tip = this.currentTip;
      if (tip) {
        const local = this.localPoint(tip);
        this.metrics.tipHeightM = round3(local.y);
        this.metrics.tipReachM = round3(local.z);
      }
      this.metrics.carriageHeightM = null;
    }
  }

  dispose(): void {
    // Dispose every geometry/material/texture under the layer (GLB, attachment clones,
    // markers, collision boxes), then let FleetGlb drop its own named-node references.
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) geometries.add(mesh.geometry);
      const source = (object as THREE.Mesh).material ?? (object as THREE.Sprite).material;
      if (!source) return;
      for (const material of Array.isArray(source) ? source : [source]) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
          else if (value && typeof value === 'object' && (value as THREE.Texture).isTexture === true) textures.add(value as THREE.Texture);
        }
      }
    });
    try {
      this.glb.dispose();
    } catch {
      /* dispose must never throw during teardown */
    }
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
    this.attachmentGroups.clear();
    this.attachmentTips.clear();
    this.markerGroups.length = 0;
    this.proxyMeshes.length = 0;
    this.ownedMaterials.length = 0;
    this.root.removeFromParent();
  }
}

/* -------------------------------------------------------------------------- */
/* FleetVehicleRig — procedural fallback + lazy supplied GLB                  */
/* -------------------------------------------------------------------------- */

export interface FleetRigOptions {
  /** Defaults to the shared `loadFleetGlb`. Tests inject a mock or a local parser. */
  load?: (code: FleetCode) => Promise<FleetGlb>;
  /** Called whenever the active source state changes (loading / glb / fallback / procedural). */
  onChange?: (state: FleetDebugState) => void;
}

function proceduralFleetState(vehicle: ShowroomVehicle): FleetDebugState {
  return {
    model: null,
    status: 'procedural',
    assetId: null,
    source: 'procedural',
    reason: `No supplied DeepSeek Fleet v1.1 GLB is mapped to ${vehicle.id}.`,
  };
}

/**
 * One showroom slot. Implements the same handle contract the studio used for the
 * procedural-only rigs, so orbit/framing/compare/clean/screenshots keep working
 * regardless of which layer is active.
 */
export class FleetVehicleRig implements ShowroomRigHandle {
  readonly vehicle: ShowroomVehicle;
  /** Wrapper root positioned by the showroom's framing; contains base.root or the fleet layer. */
  readonly root: THREE.Group;
  readonly base: ShowroomRigHandle;
  stats: ModelStats;

  private readonly loader: (code: FleetCode) => Promise<FleetGlb>;
  private readonly onChange?: (state: FleetDebugState) => void;
  private layer: FleetLayer | null = null;
  private state: FleetDebugState;
  private token = 0;
  private disposed = false;

  private bodyHex: string;
  private livery: ResolvedLivery;
  private wireframe = false;
  private proxyOn = false;
  private markersOn = false;

  constructor(vehicle: ShowroomVehicle, base: ShowroomRigHandle, options: FleetRigOptions = {}) {
    this.vehicle = vehicle;
    this.base = base;
    this.loader = options.load ?? loadFleetGlb;
    this.onChange = options.onChange;
    this.root = new THREE.Group();
    this.root.name = `vs-fleet-rig-${vehicle.id}`;
    this.root.add(base.root);
    this.stats = base.stats;
    this.bodyHex = vehicle.factoryColour;
    this.livery = {
      accent: vehicle.factoryAccent,
      cab: vehicle.factoryCab,
      stripe: vehicle.factoryStripe,
    };
    this.state = proceduralFleetState(vehicle);
    if (this.mappedCode()) this.state = this.pendingState(this.mappedCode() as FleetCode, 'loading');
  }

  /** Supplied fleet code mapped to this slot (shared SHOWROOM_FLEET_MODEL), or null. */
  mappedCode(): FleetCode | null {
    return (SHOWROOM_FLEET_MODEL as Record<string, FleetCode | undefined>)[this.vehicle.id] ?? null;
  }

  get fleetState(): FleetDebugState {
    return { ...this.state };
  }

  /** The attached supplied GLB, or null while procedural/loading/fallback. Exposed for tests. */
  get fleet(): FleetGlb | null {
    return this.layer?.glb ?? null;
  }

  get activeSource(): 'glb' | 'procedural' {
    return this.layer ? 'glb' : 'procedural';
  }

  /** True when the currently visible layer can move stabiliser outriggers. */
  stabilisersAvailable(): boolean {
    if (this.layer) return this.layer.hasStabilisers;
    return this.vehicle.features.stabilisers;
  }

  private pendingState(code: FleetCode, status: 'loading' | 'fallback' | 'procedural'): FleetDebugState {
    return {
      model: code,
      status,
      assetId: FLEET_MODELS[code].assetId,
      source: 'DeepSeek Fleet v1.1',
      reason: null,
    };
  }

  private emit(): void {
    if (this.disposed) return;
    try {
      this.onChange?.(this.fleetState);
    } catch {
      /* a UI callback must never break the loader pipeline */
    }
  }

  /**
   * Start (or retry) the lazy GLB load for this slot. Safe to call repeatedly; an
   * in-flight load for the same slot is superseded by the newer token.
   */
  requestFleet(): void {
    if (this.disposed) return;
    const code = this.mappedCode();
    if (!code) {
      this.state = proceduralFleetState(this.vehicle);
      this.emit();
      return;
    }
    if (this.layer) return; // already showing the supplied GLB
    const token = ++this.token;
    this.state = this.pendingState(code, 'loading');
    // The stand-in has a different silhouette. Only show it on an explicit load failure.
    this.base.root.visible = false;
    this.emit();
    let pending: Promise<FleetGlb>;
    try {
      pending = Promise.resolve(this.loader(code));
    } catch (error) {
      pending = Promise.reject(error);
    }
    pending.then(
      (glb) => {
        if (this.disposed || token !== this.token) {
          try {
            glb.dispose();
          } catch {
            /* stale teardown must never throw */
          }
          return;
        }
        try {
          this.attach(glb, code);
        } catch (error) {
          try {
            glb.dispose();
          } catch {
            /* ignore */
          }
          this.fallback(error);
        }
      },
      (error: unknown) => {
        if (this.disposed || token !== this.token) return;
        this.fallback(error);
      },
    );
  }

  private attach(glb: FleetGlb, code: FleetCode): void {
    if (this.layer) {
      // A newer supplied GLB replaces the previous layer cleanly.
      const previous = this.layer;
      this.layer = null;
      this.root.remove(previous.root);
      previous.dispose();
    }
    const layer = new FleetLayer(this.vehicle, glb);
    this.layer = layer;
    this.root.add(layer.root);
    // Hide the procedural root exactly once: invisible roots contribute zero draw calls.
    this.base.root.visible = false;
    this.stats = layer.stats;
    layer.setPaint(this.bodyHex);
    layer.setWireframe(this.wireframe);
    layer.setCollisionProxy(this.proxyOn);
    layer.setMarkers(this.markersOn);
    this.state = {
      model: code,
      status: 'glb',
      assetId: FLEET_MODELS[code].assetId,
      source: 'DeepSeek Fleet v1.1',
      reason: null,
    };
    this.emit();
  }

  private fallback(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    const code = this.mappedCode();
    if (this.layer) {
      this.layer.dispose();
      this.layer = null;
    }
    this.base.root.visible = true;
    this.stats = this.base.stats;
    this.state = {
      model: code,
      status: code ? 'fallback' : 'procedural',
      assetId: code ? FLEET_MODELS[code].assetId : null,
      source: code ? 'DeepSeek Fleet v1.1' : 'procedural',
      reason: `GLB unavailable — showing the procedural fallback: ${message}`,
    };
    this.emit();
  }

  /* ------------------------------ handle API ------------------------------ */

  update(frame: RigFrame): void {
    if (this.layer) this.layer.update(frame);
    else this.base.update(frame);
  }

  setColors(bodyHex: string, livery: ResolvedLivery): void {
    this.bodyHex = bodyHex;
    this.livery = livery;
    this.base.setColors(bodyHex, livery);
    if (this.layer) this.layer.setPaint(bodyHex);
  }

  setWireframe(on: boolean): void {
    this.wireframe = on;
    this.base.setWireframe(on);
    if (this.layer) this.layer.setWireframe(on);
  }

  setCollisionProxy(on: boolean): void {
    this.proxyOn = on;
    this.base.setCollisionProxy(on);
    if (this.layer) this.layer.setCollisionProxy(on);
  }

  setMarkers(on: boolean): void {
    this.markersOn = on;
    this.base.setMarkers(on);
    if (this.layer) this.layer.setMarkers(on);
  }

  getMetrics(): LiveMetrics {
    return this.layer ? this.layer.getMetrics() : this.base.getMetrics();
  }

  /** Tears down both layers and invalidates any in-flight load (stale GLBs are disposed). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.token += 1;
    this.root.removeFromParent();
    this.base.dispose();
    if (this.layer) {
      this.layer.dispose();
      this.layer = null;
    }
    this.root.removeFromParent();
  }
}

/**
 * Build one slot: the procedural rig wrapped with the lazy Fleet v1.1 layer.
 * The caller must call `requestFleet()` once the wrapper is mounted.
 */
export function createFleetRig(
  vehicle: ShowroomVehicle,
  base: ShowroomRigHandle,
  options: FleetRigOptions = {},
): FleetVehicleRig {
  return new FleetVehicleRig(vehicle, base, options);
}

export type { FleetVehicleRig as FleetRigHandle };
