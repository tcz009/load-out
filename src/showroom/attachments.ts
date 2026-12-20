/**
 * Interchangeable carriage attachments for the Vehicle Asset Studio.
 *
 * Every attachment is modelled in the CARRIAGE FRAME of the existing forklift rig:
 * origin at the carriage centre, +Z pointing out along the tines, +Y up. That is the
 * same frame the telehandler's tilting head mount receives, so one attachment can be
 * mounted on any counterbalance forklift or telehandler.
 *
 * All geometry is original procedural Three.js. Materials come from the shared
 * `mat()` cache used by the existing rigs; `showroom-models.ts` clones every material
 * on the finished rig before recolouring or wireframe toggling, so nothing here leaks
 * into gameplay rigs or saves.
 */
import * as THREE from 'three';
import { addBox, addCylinder, mat } from '../forklift/forklift-rigs';
import type { AttachmentId } from './vehicle-catalog';

export const ATTACHMENT_DARK = '#33415e';
export const ATTACHMENT_STEEL = '#cdd9e5';
export const ATTACHMENT_RUBBER = '#1e2431';
export const ATTACHMENT_ACCENT = '#f0b429';

export interface AttachmentBuildOptions {
  /** Length of the machine's standard pallet forks (metres). */
  forkLength: number;
  /** Horizontal spacing between the two tines (metres). */
  spacing?: number;
  /** Width of the bucket (metres). */
  bucketWidth?: number;
  /**
   * When a counterbalance rig has already built its own tines, those meshes can be
   * handed back as the pallet forks attachment instead of modelling a duplicate set.
   */
  reuseForkMeshes?: THREE.Mesh[];
}

function finishGroup(group: THREE.Group, id: AttachmentId): THREE.Group {
  group.name = `vs-attachment-${id}`;
  group.userData.vsAttachment = id;
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

function buildPalletForks(options: AttachmentBuildOptions): THREE.Group {
  const group = new THREE.Group();
  if (options.reuseForkMeshes && options.reuseForkMeshes.length > 0) {
    for (const mesh of options.reuseForkMeshes) {
      mesh.removeFromParent();
      group.add(mesh);
    }
    return finishGroup(group, 'pallet-forks');
  }
  const length = options.forkLength;
  const spacing = options.spacing ?? 0.3;
  for (const sx of [-1, 1]) {
    const x = sx * spacing;
    addBox(group, [0.105, 0.2, 0.13], [x, -0.06, 0.02], ATTACHMENT_STEEL, { metal: 0.6, rough: 0.35 });
    addBox(group, [0.105, 0.075, length], [x, -0.18, length / 2 + 0.02], ATTACHMENT_STEEL, { metal: 0.65, rough: 0.3 });
    addBox(group, [0.05, 0.075, length * 0.8], [x, -0.13, length / 2 + 0.02], '#9bafc5', { metal: 0.5 });
    addBox(group, [0.112, 0.02, length * 0.9], [x, -0.135, length / 2 + 0.04], ATTACHMENT_ACCENT, { metal: 0.2 });
  }
  return finishGroup(group, 'pallet-forks');
}

function buildExtendedForks(options: AttachmentBuildOptions): THREE.Group {
  const group = new THREE.Group();
  const baseLength = options.forkLength;
  const length = Math.round((baseLength + 1.15) * 100) / 100;
  const spacing = options.spacing ?? 0.3;
  for (const sx of [-1, 1]) {
    const x = sx * spacing;
    // Heel and the original-length sleeve, then the long extension tine.
    addBox(group, [0.11, 0.24, 0.14], [x, -0.06, 0.02], ATTACHMENT_STEEL, { metal: 0.6, rough: 0.35 });
    addBox(group, [0.125, 0.1, baseLength + 0.12], [x, -0.18, (baseLength + 0.12) / 2 + 0.04], ATTACHMENT_STEEL, { metal: 0.65, rough: 0.3 });
    addBox(group, [0.1, 0.085, length - baseLength + 0.3], [x, -0.19, baseLength - 0.1 + (length - baseLength + 0.3) / 2], '#b8c7d9', { metal: 0.7, rough: 0.28 });
    addBox(group, [0.06, 0.08, length * 0.72], [x, -0.133, 0.04 + length * 0.36], '#9bafc5', { metal: 0.5 });
    // Sliding lock collar where the extension enters the sleeve.
    addBox(group, [0.15, 0.13, 0.16], [x, -0.17, baseLength + 0.06], ATTACHMENT_DARK, { metal: 0.35 });
    addBox(group, [0.08, 0.035, 0.1], [x, -0.095, baseLength + 0.06], ATTACHMENT_ACCENT, { metal: 0.3 });
    // Hazard tip band so the long tines read clearly.
    addBox(group, [0.106, 0.03, 0.16], [x, -0.19, length - 0.06], ATTACHMENT_ACCENT, { metal: 0.2 });
  }
  addBox(group, [spacing * 2 + 0.12, 0.05, 0.07], [0, 0.06, 0.0], ATTACHMENT_DARK, { metal: 0.3 });
  return finishGroup(group, 'extended-forks');
}

function buildBucket(options: AttachmentBuildOptions): THREE.Group {
  const group = new THREE.Group();
  const width = options.bucketWidth ?? 1.9;
  const steel = '#3b4760';
  // Mounting hooks that drop over the carriage bars.
  for (const sx of [-1, 1]) {
    addBox(group, [0.13, 0.34, 0.14], [sx * 0.28, 0.02, 0.02], ATTACHMENT_DARK, { metal: 0.35 });
    addBox(group, [0.2, 0.07, 0.2], [sx * 0.28, 0.15, 0.0], ATTACHMENT_DARK, { metal: 0.35 });
  }
  // Back plate, curved-ish floor, side cheeks, cutting edge and teeth.
  addBox(group, [width, 0.66, 0.075], [0, -0.16, 0.095], steel, { metal: 0.4, rough: 0.5 });
  addBox(group, [width, 0.075, 0.74], [0, -0.47, 0.4], steel, { metal: 0.4, rough: 0.5 });
  addBox(group, [width, 0.075, 0.42], [0, -0.275, 0.06], steel, { metal: 0.4, rough: 0.5 });
  for (const sx of [-1, 1]) {
    addBox(group, [0.08, 0.64, 0.72], [sx * (width / 2 - 0.04), -0.19, 0.4], steel, { metal: 0.35, rough: 0.55 });
    // Side wear / hazard plates.
    addBox(group, [0.028, 0.18, 0.52], [sx * (width / 2 + 0.014), -0.19, 0.4], ATTACHMENT_ACCENT, { metal: 0.15 });
    addBox(group, [0.03, 0.14, 0.22], [sx * (width / 2 + 0.014), -0.19, 0.84], ATTACHMENT_DARK, { metal: 0.1 });
  }
  addBox(group, [width + 0.05, 0.095, 0.085], [0, -0.49, 0.775], ATTACHMENT_STEEL, { metal: 0.75, rough: 0.25 });
  addBox(group, [width * 0.98, 0.06, 0.12], [0, -0.49, 0.84], ATTACHMENT_ACCENT, { metal: 0.4 });
  // Five digging teeth.
  for (let i = -2; i <= 2; i += 1) {
    addBox(group, [0.12, 0.075, 0.2], [i * (width * 0.19), -0.5, 0.93], ATTACHMENT_STEEL, { metal: 0.75, rough: 0.25 });
  }
  // Top lip and a brace across the back.
  addBox(group, [width, 0.07, 0.1], [0, 0.16, 0.1], ATTACHMENT_ACCENT, { metal: 0.2 });
  addBox(group, [width * 0.8, 0.07, 0.09], [0, 0.32, 0.13], ATTACHMENT_DARK, { metal: 0.3 });
  for (const sx of [-1, 1]) addBox(group, [0.08, 0.2, 0.08], [sx * width * 0.3, 0.24, 0.12], ATTACHMENT_DARK, { metal: 0.3 });
  return finishGroup(group, 'bucket');
}

function buildLiftingJib(options: AttachmentBuildOptions): THREE.Group {
  const group = new THREE.Group();
  // Mounting frame that bolts to the carriage.
  addBox(group, [0.88, 0.44, 0.085], [0, 0.05, 0.035], ATTACHMENT_DARK, { metal: 0.35 });
  for (const sx of [-1, 1]) addBox(group, [0.16, 0.52, 0.12], [sx * 0.3, 0.08, 0.06], ATTACHMENT_DARK, { metal: 0.3 });
  // Main jib arm, slightly raised toward the tip.
  const arm = addBox(group, [0.16, 0.18, 1.58], [0, 0.42, 0.86], ATTACHMENT_ACCENT, { metal: 0.25, rough: 0.5, rot: [-0.07, 0, 0] });
  arm.name = 'jib-arm';
  addBox(group, [0.09, 0.09, 1.05], [0, 0.22, 0.58], ATTACHMENT_DARK, { metal: 0.35, rot: [-0.42, 0, 0] });
  addBox(group, [0.09, 0.09, 0.6], [0, 0.2, 0.2], ATTACHMENT_DARK, { metal: 0.35, rot: [0.48, 0, 0] });
  // Hazard chevrons along both flanks of the arm.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      addBox(group, [0.012, 0.11, 0.16], [sx * 0.086, 0.41, 0.42 + i * 0.3], ATTACHMENT_DARK, { metal: 0.1 });
    }
  }
  // Tip block, pulley and hook.
  addBox(group, [0.34, 0.3, 0.26], [0, 0.38, 1.66], ATTACHMENT_DARK, { metal: 0.35 });
  const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 18), mat(ATTACHMENT_STEEL, 0.3, 0.7));
  pulley.rotation.z = Math.PI / 2;
  pulley.position.set(0, 0.38, 1.73);
  pulley.castShadow = true;
  group.add(pulley);
  addBox(group, [0.36, 0.045, 0.3], [0, 0.53, 1.72], ATTACHMENT_ACCENT, { metal: 0.2 });
  // Chain drop and hook.
  addCylinder(group, 0.016, 0.44, [0, 0.06, 1.74], '#242c3d', { metal: 0.4, seg: 8 });
  for (let i = 0; i < 4; i += 1) addBox(group, [0.05, 0.035, 0.05], [0, 0.22 - i * 0.09, 1.74], '#242c3d', { metal: 0.4 });
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.032, 8, 18, Math.PI * 1.55), mat(ATTACHMENT_DARK, 0.42, 0.5));
  hook.rotation.set(0, Math.PI / 2, Math.PI * 0.85);
  hook.position.set(0, -0.24, 1.74);
  hook.castShadow = true;
  group.add(hook);
  addBox(group, [0.06, 0.03, 0.1], [0.0, -0.17, 1.83], '#e3405a', { metal: 0.2 });
  addBox(group, [0.4, 0.07, 0.34], [0, 0.0, 1.72], ATTACHMENT_DARK, { metal: 0.3 });
  return finishGroup(group, 'lifting-jib');
}

function buildMaterialHandlingClamp(): THREE.Group {
  const group = new THREE.Group();
  addBox(group, [1.02, 0.5, 0.1], [0, 0.04, 0.04], ATTACHMENT_DARK, { metal: 0.35 });
  // Cross beam carrying the two hydraulic clamp arms.
  addBox(group, [1.64, 0.17, 0.2], [0, 0.2, 0.16], ATTACHMENT_ACCENT, { metal: 0.25, rough: 0.5 });
  addBox(group, [1.5, 0.05, 0.06], [0, 0.3, 0.22], ATTACHMENT_DARK, { metal: 0.3 });
  // Closing cylinder across the beam.
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.56, 14), mat(ATTACHMENT_STEEL, 0.28, 0.7));
  cyl.rotation.z = Math.PI / 2;
  cyl.position.set(-0.32, 0.2, 0.29);
  cyl.castShadow = true;
  group.add(cyl);
  addCylinder(group, 0.04, 0.62, [0.22, 0.2, 0.29], '#dbe6f2', { rot: [0, 0, Math.PI / 2], metal: 0.75, seg: 10 });
  for (const sx of [-1, 1]) {
    const x = sx * 0.64;
    addBox(group, [0.3, 0.24, 0.28], [x, 0.21, 0.18], ATTACHMENT_DARK, { metal: 0.35 });
    // Vertical arm and inward-facing rubber pad.
    addBox(group, [0.17, 0.98, 0.3], [x, -0.27, 0.34], '#3b4760', { metal: 0.35, rough: 0.5 });
    addBox(group, [0.22, 0.13, 0.84], [x, -0.72, 0.68], '#3b4760', { metal: 0.35, rough: 0.5 });
    addBox(group, [0.055, 0.66, 0.5], [x - sx * 0.115, -0.3, 0.5], ATTACHMENT_RUBBER, { rough: 0.9, metal: 0.02 });
    addBox(group, [0.03, 0.14, 0.28], [x + sx * 0.09, 0.03, 0.36], ATTACHMENT_ACCENT, { metal: 0.2 });
    addBox(group, [0.04, 0.1, 0.22], [x + sx * 0.09, -0.71, 0.82], ATTACHMENT_ACCENT, { metal: 0.2 });
    addBox(group, [0.07, 0.3, 0.07], [x, 0.44, 0.2], ATTACHMENT_STEEL, { metal: 0.6 });
  }
  addBox(group, [0.3, 0.09, 0.2], [0, -0.03, 0.08], ATTACHMENT_DARK, { metal: 0.3 });
  return finishGroup(group, 'material-handling');
}

/** Build one attachment in the carriage frame. */
export function buildAttachmentGroup(id: AttachmentId, options: AttachmentBuildOptions): THREE.Group {
  switch (id) {
    case 'extended-forks':
      return buildExtendedForks(options);
    case 'bucket':
      return buildBucket(options);
    case 'lifting-jib':
      return buildLiftingJib(options);
    case 'material-handling':
      return buildMaterialHandlingClamp();
    case 'pallet-forks':
    default:
      return buildPalletForks(options);
  }
}
