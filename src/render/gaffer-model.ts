import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREW_KITS, type CrewKitDef } from '../game/progression';
import { assetUrl } from '../assets';
import { ModelBuilder } from './model-builder';

export type GafferReaction = 'idle' | 'wave' | 'cheer' | 'point' | 'nod' | 'shrug';

const SKIN = '#f0ac7f';
const SKIN_DARK = '#d98c61';
const SKIN_NOSE = '#e7a176';
const HAIR = '#4b3024';
const NAVY = '#1e2949';
const BOOT = '#5d3c2c';
const MOUTH = '#4c1820';
const EYE_WHITE = '#fffdf5';
const PUPIL = '#1e2030';
const CHEEK = '#f29b90';

const materials = new Map<string, THREE.MeshStandardMaterial>();

function mat(color: string, roughness = 0.72): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness}`;
  const existing = materials.get(key);
  if (existing) return existing;
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  materials.set(key, m);
  return m;
}

function sphere(radius: number, color: string, position: [number, number, number], scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat(color));
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A ready-scaled smooth ellipsoid, used for the softer Gaffer shapes. */
function ellipsoidGeometry(radius: number, scale: [number, number, number], widthSegments = 20, heightSegments = 14): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  geometry.scale(scale[0], scale[1], scale[2]);
  return geometry;
}

/** Darken or lighten a crew-kit colour while keeping its hue. */
function shade(color: string, delta: number): string {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0.05, Math.min(0.95, hsl.l + delta)));
  return `#${c.getHexString()}`;
}

/**
 * The Gaffer GLB is registered as `model.gaffer` so replacement artwork can be
 * pointed at a new file through the manifest without editing this module. The
 * original URL stays as a fail-safe if the registry is unavailable.
 */
function gafferTemplateUrl(): string {
  try {
    return assetUrl('model.gaffer');
  } catch {
    return new URL('./gaffer-rig.glb', import.meta.url).href;
  }
}

const GAFFER_TEMPLATE_URL = gafferTemplateUrl();
const GAFFER_TEMPLATE_PARTS = [
  'gaffer_body', 'gaffer_head', 'gaffer_arm_left', 'gaffer_arm_right',
  'gaffer_eye_left', 'gaffer_eye_right', 'mouth', 'teeth', 'brow_left', 'brow_right',
];
let gafferTemplate: THREE.Group | null = null;
let gafferTemplateRequest: Promise<void> | null = null;

/** Load the detailed Gaffer once, after first paint. Fail open to the procedural rig. */
function preloadGafferTemplate(): Promise<void> {
  if (gafferTemplateRequest) return gafferTemplateRequest;
  gafferTemplateRequest = (async () => {
    try {
      const response = await fetch(GAFFER_TEMPLATE_URL);
      if (!response.ok) throw new Error(`Gaffer template fetch failed: ${response.status}`);
      const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
      const root = gltf.scene.getObjectByName('gaffer');
      if (!root || GAFFER_TEMPLATE_PARTS.some((name) => !root.getObjectByName(name))) {
        throw new Error('Gaffer template is missing an animation part');
      }
      gafferTemplate = root as THREE.Group;
    } catch {
      gafferTemplate = null;
    }
  })();
  return gafferTemplateRequest;
}

/** Recolour the five kit-driven vertex colours in the Blender template for the active crew kit. */
function recolourGafferTemplate(root: THREE.Object3D, kit: CrewKitDef): void {
  const templateKit = CREW_KITS[0];
  const fromHex = [templateKit.hiVis, templateKit.trim, templateKit.hat,
    shade(templateKit.hiVis, -0.14), shade(templateKit.hat, -0.1)];
  const toHex = [kit.hiVis, kit.trim, kit.hat, shade(kit.hiVis, -0.14), shade(kit.hat, -0.1)];
  const from = fromHex.map((hex) => new THREE.Color(hex).toArray());
  const to = toHex.map((hex) => new THREE.Color(hex).toArray());
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const attr = object.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!attr) return;
    const source = attr.array as ArrayLike<number>;
    const denominator = attr.normalized
      ? (source instanceof Uint16Array ? 65535 : source instanceof Uint8Array ? 255 : 1)
      : 1;
    const colours = new Float32Array(attr.count * 3);
    let changed = false;
    for (let i = 0; i < attr.count; i += 1) {
      const offset = i * attr.itemSize;
      const r = source[offset] / denominator;
      const g = source[offset + 1] / denominator;
      const b = source[offset + 2] / denominator;
      const match = from.findIndex((c) => Math.abs(c[0] - r) < 1e-4 && Math.abs(c[1] - g) < 1e-4 && Math.abs(c[2] - b) < 1e-4);
      if (match >= 0) {
        colours[i * 3] = to[match][0];
        colours[i * 3 + 1] = to[match][1];
        colours[i * 3 + 2] = to[match][2];
        changed = true;
      } else {
        colours[i * 3] = r;
        colours[i * 3 + 1] = g;
        colours[i * 3 + 2] = b;
      }
    }
    if (changed) object.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  });
}

export class GafferRig {
  readonly root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  private armLeft = new THREE.Group();
  private armRight = new THREE.Group();
  private mouth!: THREE.Mesh;
  private teeth!: THREE.Mesh;
  private eyeLeft = new THREE.Group();
  private eyeRight = new THREE.Group();
  private browLeft!: THREE.Mesh;
  private browRight!: THREE.Mesh;

  private reaction: GafferReaction = 'idle';
  private reactionTime = 0;
  private reactionDuration = 0;
  private talkTime = 0;
  private baseY = 0;
  private time = 0;

  constructor(kit: CrewKitDef) {
    this.root.name = 'gaffer';
    if (gafferTemplate) {
      this.installTemplate(gafferTemplate, kit);
      return;
    }
    const b = new ModelBuilder();

    // Boots and trousers — rounded toes and capsule legs instead of squared-off blocks.
    for (const sx of [-1, 1]) {
      b.box([0.43, 0.25, 0.84], [sx * 0.3, 0.145, 0.11], BOOT, 0.145);
      b.box([0.39, 0.16, 0.35], [sx * 0.3, 0.3, 0.25], '#6f482f', 0.08);
      b.addGeometry(ellipsoidGeometry(0.215, [0.91, 0.58, 1.0], 18, 12), BOOT, [sx * 0.3, 0.14, 0.36]);
      b.addGeometry(new THREE.CapsuleGeometry(0.165, 0.52, 5, 14), NAVY, [sx * 0.29, 0.79, 0]);
    }
    // Torso: hi-vis jacket with chunky reflective bands.
    b.box([1.23, 1.17, 0.72], [0, 1.73, 0], kit.hiVis, 0.27, [0, 0, 0], 3);
    for (const y of [1.44, 1.84]) {
      b.box([1.25, 0.125, 0.75], [0, y, 0.01], kit.trim, 0.085);
    }
    for (const x of [-0.37, 0.37]) {
      b.box([0.12, 1.01, 0.74], [x, 1.73, 0.02], kit.trim, 0.07);
    }
    b.box([0.06, 0.92, 0.03], [0, 1.71, 0.376], '#38415b', 0.02);
    b.box([1.12, 0.15, 0.5], [0, 1.26, 0.035], '#2b3047', 0.075);
    b.box([0.25, 0.18, 0.08], [0, 1.27, 0.34], '#f3c031', 0.035);
    // A little name patch on the chest.
    b.badge('GAFFER', '#f6f0df', '#1b2a4d', 0.54, 0.23, [0.3, 1.94, 0.423]);
    // Neck with a soft collar ring and rounded sleeve caps.
    b.cylinder(0.27, 0.22, [0, 2.36, 0], SKIN_DARK, [0, 0, 0], 24);
    b.addGeometry(new THREE.TorusGeometry(0.295, 0.035, 10, 26), shade(kit.hiVis, -0.14), [0, 2.35, 0], [Math.PI / 2, 0, 0]);
    for (const sx of [-1, 1]) b.addGeometry(ellipsoidGeometry(0.25, [0.88, 0.98, 0.92], 20, 14), kit.hiVis, [sx * 0.64, 2.1, 0]);
    this.body.add(b.build('gaffer-body'));

    this.buildArm(this.armLeft, -1, kit);
    this.buildArm(this.armRight, 1, kit);
    this.root.add(this.body, this.armLeft, this.armRight);

    // Head: big, friendly and wearing an appropriately oversized hard hat.
    const hb = new ModelBuilder();
    const headGeo = new THREE.SphereGeometry(0.58, 32, 22);
    headGeo.scale(1.06, 1.0, 0.95);
    hb.addGeometry(headGeo, SKIN, [0, 0, 0]);

    for (const sx of [-1, 1]) {
      // Soft ears and rosy cheeks.
      hb.addGeometry(ellipsoidGeometry(0.16, [0.68, 1.0, 0.7], 16, 12), SKIN, [sx * 0.64, -0.03, 0]);
      hb.addGeometry(ellipsoidGeometry(0.085, [0.42, 0.88, 0.35], 14, 10), SKIN_DARK, [sx * 0.695, -0.03, 0.015]);
      hb.addGeometry(ellipsoidGeometry(0.12, [1.18, 0.78, 0.35], 16, 12), CHEEK, [sx * 0.365, -0.15, 0.525]);
      // Sideburns peeking out from under the brim.
      hb.addGeometry(ellipsoidGeometry(0.13, [0.55, 1.0, 0.55], 16, 10), HAIR, [sx * 0.555, 0.1, 0.16]);
    }

    // A rounder nose with a gentle highlight.
    hb.addGeometry(ellipsoidGeometry(0.17, [1.0, 0.95, 0.92], 24, 18), SKIN_NOSE, [0, -0.03, 0.6]);
    hb.addGeometry(ellipsoidGeometry(0.032, [1.0, 1.0, 0.6], 12, 8), '#ffd3b5', [-0.045, 0.04, 0.748]);

    // A softer, single-piece moustache with gently upturned tips.
    for (const sx of [-1, 1]) {
      hb.addGeometry(ellipsoidGeometry(0.225, [1.0, 0.47, 0.38], 18, 12), HAIR, [sx * 0.185, -0.19, 0.6], [0, 0, sx * 0.15]);
      hb.addGeometry(ellipsoidGeometry(0.11, [1.0, 0.52, 0.72], 16, 10), HAIR, [sx * 0.405, -0.21, 0.56], [0, 0, sx * 0.32]);
    }

    // Hard hat: a smooth oval brim replaces the old rectangular slab, and the
    // dome gets a rounded ridge in place of the blocky top box.
    hb.addGeometry(new THREE.SphereGeometry(0.67, 30, 18, 0, Math.PI * 2, 0, Math.PI / 2), kit.hat, [0, 0.25, 0]);
    hb.addGeometry(ellipsoidGeometry(0.77, [1.0, 0.14, 0.95], 32, 16), kit.hat, [0, 0.385, 0.07]);
    hb.addGeometry(new THREE.TorusGeometry(0.675, 0.028, 10, 30), shade(kit.hat, -0.1), [0, 0.385, 0], [Math.PI / 2, 0, 0]);
    hb.addGeometry(new THREE.CapsuleGeometry(0.075, 0.32, 4, 10), kit.hat, [0, 0.885, 0], [Math.PI / 2, 0, 0]);
    hb.addGeometry(new THREE.CapsuleGeometry(0.02, 0.22, 3, 8), '#f3f1e5', [0, 0.976, 0], [Math.PI / 2, 0, 0]);
    hb.badge('CE', '#fff8e7', '#0f2454', 0.34, 0.17, [0, 0.7, 0.5], [-0.69, 0, 0]);

    // Round ear defenders, in a neutral navy so every crew-kit colour works.
    for (const sx of [-1, 1]) {
      hb.addGeometry(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 20), '#2b3d5a', [sx * 0.695, 0.06, -0.005], [0, 0, Math.PI / 2]);
      hb.addGeometry(new THREE.SphereGeometry(0.032, 12, 8), '#e3b83c', [sx * 0.77, 0.06, -0.005]);
    }
    hb.addGeometry(ellipsoidGeometry(0.29, [1.0, 0.38, 0.62], 18, 12), HAIR, [0, 0.25, -0.4]);
    const headMesh = hb.build('gaffer-head');
    this.head.add(headMesh);
    this.head.position.set(0, 2.97, 0);
    this.root.add(this.head);

    // Eyes are separate so they can blink. Eyebrows are separate so they can raise.
    for (const sx of [-1, 1]) {
      const eye = sx === -1 ? this.eyeLeft : this.eyeRight;
      eye.position.set(sx * 0.225, 0.04, 0.515);
      eye.add(sphere(0.135, EYE_WHITE, [0, 0, 0], [0.9, 1.02, 0.5]));
      eye.add(sphere(0.078, '#5b392b', [sx * 0.018, 0, 0.06], [1, 1.04, 0.36]));
      eye.add(sphere(0.05, PUPIL, [sx * 0.018, 0, 0.081], [1, 1.05, 0.3]));
      eye.add(sphere(0.017, EYE_WHITE, [sx * 0.018 + 0.017, 0.027, 0.093]));
      this.head.add(eye);
    }
    this.browLeft = new THREE.Mesh(ellipsoidGeometry(0.15, [1.0, 0.31, 0.36], 16, 10), mat(HAIR));
    this.browLeft.position.set(-0.23, 0.235, 0.535);
    this.browLeft.rotation.z = 0.06;
    this.browRight = this.browLeft.clone();
    this.browRight.position.x = 0.23;
    this.browRight.rotation.z = -0.06;
    this.head.add(this.browLeft, this.browRight);

    this.mouth = sphere(0.18, MOUTH, [0, -0.3, 0.555], [1.12, 0.46, 0.46]);
    this.teeth = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.03), mat('#fff8ee'));
    this.teeth.position.set(0, -0.26, 0.62);
    this.head.add(this.mouth, this.teeth);

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });

    // Leave first paint to the procedural rig. If this rig was replaced before
    // download completes (for example, switching crew kit), only upgrade the
    // attached rig. The visible root and animation clock stay the same.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!this.root.parent) return;
      void preloadGafferTemplate().then(() => {
        if (!gafferTemplate || !this.root.parent) return;
        const armLeft = this.armLeft.rotation.z;
        const armRight = this.armRight.rotation.z;
        this.installTemplate(gafferTemplate, kit);
        this.armLeft.rotation.z = armLeft;
        this.armRight.rotation.z = armRight;
      });
    }));
  }

  private installTemplate(source: THREE.Group, kit: CrewKitDef): void {
    const template = source.clone(true);
    template.name = 'gaffer_blender';
    template.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      // Each Gaffer needs its own geometry because crew-kit changes dispose the outgoing rig.
      object.geometry = object.geometry.clone();
      object.castShadow = true;
      object.receiveShadow = true;
    });
    recolourGafferTemplate(template, kit);

    const oldGeometries = new Set<THREE.BufferGeometry>();
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) oldGeometries.add(object.geometry);
    });
    this.root.clear();
    for (const geometry of oldGeometries) geometry.dispose();
    this.root.add(template);
    this.body = template.getObjectByName('gaffer_body') as THREE.Group;
    this.head = template.getObjectByName('gaffer_head') as THREE.Group;
    this.armLeft = template.getObjectByName('gaffer_arm_left') as THREE.Group;
    this.armRight = template.getObjectByName('gaffer_arm_right') as THREE.Group;
    this.eyeLeft = template.getObjectByName('gaffer_eye_left') as THREE.Group;
    this.eyeRight = template.getObjectByName('gaffer_eye_right') as THREE.Group;
    this.mouth = template.getObjectByName('mouth') as THREE.Mesh;
    this.teeth = template.getObjectByName('teeth') as THREE.Mesh;
    this.browLeft = template.getObjectByName('brow_left') as THREE.Mesh;
    this.browRight = template.getObjectByName('brow_right') as THREE.Mesh;
  }

  private buildArm(arm: THREE.Group, side: -1 | 1, kit: CrewKitDef): void {
    const b = new ModelBuilder();
    b.addGeometry(new THREE.CapsuleGeometry(0.185, 0.48, 6, 16), kit.hiVis, [0, -0.32, 0]);
    b.addGeometry(new THREE.CylinderGeometry(0.205, 0.205, 0.15, 20), kit.trim, [0, -0.59, 0]);
    b.addGeometry(ellipsoidGeometry(0.18, [0.95, 1.05, 0.86], 20, 16), SKIN, [0, -0.87, 0]);
    b.addGeometry(new THREE.CapsuleGeometry(0.055, 0.13, 4, 10), SKIN, [side * 0.14, -0.85, 0.06], [0, 0, side * 0.45]);
    arm.add(b.build('gaffer-arm'));
    arm.position.set(side * 0.79, 2.13, 0);
    arm.rotation.z = side * 0.16;
    arm.userData.side = side;
    if (side === -1) {
      // A battered clipboard for the Gaffer's important-looking notes.
      const cb = new ModelBuilder();
      cb.box([0.48, 0.66, 0.07], [0, -1.22, 0.13], '#725137', 0.035, [-0.26, 0, 0.06]);
      cb.box([0.36, 0.46, 0.03], [0, -1.2, 0.18], '#fff9e9', 0.02, [-0.26, 0, 0.06]);
      cb.box([0.28, 0.09, 0.09], [0, -0.95, 0.17], '#b9c0ca', 0.035, [-0.26, 0, 0.06]);
      for (let i = 0; i < 4; i += 1) cb.box([0.25, 0.026, 0.01], [0, -1.08 - i * 0.075, 0.207], '#5b718e', 0.008, [-0.26, 0, 0.06]);
      arm.add(cb.build('gaffer-clipboard'));
    }
  }

  say(duration = 1.2): void {
    this.talkTime = Math.max(this.talkTime, duration);
  }

  /** Stop mouth movement immediately (speech ended, failed or was interrupted). */
  stopSay(): void {
    this.talkTime = 0;
    this.teeth.visible = false;
    this.mouth.scale.set(1.12, 0.24, 0.46);
  }

  react(reaction: GafferReaction, duration = 1.4): void {
    this.reaction = reaction;
    this.reactionDuration = duration;
    this.reactionTime = duration;
  }

  setFacing(yaw: number): void {
    this.root.rotation.y = yaw;
  }

  update(dt: number, time: number): void {
    this.time = time;
    this.talkTime = Math.max(0, this.talkTime - dt);
    if (this.reactionTime > 0) {
      this.reactionTime = Math.max(0, this.reactionTime - dt);
      if (this.reactionTime === 0) this.reaction = 'idle';
    }

    const bob = Math.sin(time * 2.25) * 0.018;
    this.root.position.y = this.baseY + bob;
    this.body.rotation.z = Math.sin(time * 1.15) * 0.012;

    const happy = this.reaction === 'cheer' || this.reaction === 'wave' || this.reaction === 'nod';
    this.head.rotation.z = Math.sin(time * 0.8) * 0.018 + (happy ? 0.02 : 0);
    this.head.rotation.y = Math.sin(time * 0.52) * 0.06;
    this.head.rotation.x = this.talkTime > 0 ? Math.sin(time * 9) * 0.018 : Math.sin(time * 1.6) * 0.012;
    this.head.position.y = 2.97 + Math.sin(time * 2.25) * 0.006;

    const talkOpen = this.talkTime > 0 ? 0.36 + Math.abs(Math.sin(time * 16)) * 0.65 : 0.24;
    this.mouth.scale.set(1.12, talkOpen, 0.46);
    this.teeth.visible = this.talkTime > 0 ? Math.sin(time * 16) > 0.1 : false;
    this.teeth.scale.y = this.talkTime > 0 ? 1 : 0.001;

    // A quick blink every four seconds.
    const blink = time % 4.2 > 4.06 ? 0.14 : 1;
    this.eyeLeft.scale.y = blink;
    this.eyeRight.scale.y = blink;
    const surprise = this.reaction === 'shrug' ? 0.55 : 0;
    this.browLeft.position.y = 0.235 + 0.03 * Math.sin(time * 1.6) + surprise;
    this.browRight.position.y = this.browLeft.position.y;

    let targetLeft = -0.16;
    let targetRight = 0.16;
    let swingLeft = 0;
    let swingRight = 0;
    if (this.reaction === 'wave') {
      targetRight = 2.44;
      swingRight = Math.sin(time * 12) * 0.24;
    } else if (this.reaction === 'cheer') {
      targetLeft = -2.5;
      targetRight = 2.5;
      swingLeft = Math.sin(time * 10) * 0.13;
      swingRight = -swingLeft;
    } else if (this.reaction === 'point') {
      targetRight = 1.45;
    } else if (this.reaction === 'nod') {
      this.head.rotation.x += Math.sin(time * 11) * 0.06;
    } else if (this.reaction === 'shrug') {
      targetLeft = -0.72;
      targetRight = 0.72;
    }
    const lerp = 1 - Math.exp(-dt * 13);
    this.armLeft.rotation.z += (targetLeft + swingLeft - this.armLeft.rotation.z) * lerp;
    this.armRight.rotation.z += (targetRight + swingRight - this.armRight.rotation.z) * lerp;
    this.armLeft.rotation.x = Math.sin(time * 1.3) * 0.03;
    this.armRight.rotation.x = this.armLeft.rotation.x;
  }

  getHeadWorld(target = new THREE.Vector3()): THREE.Vector3 {
    return this.head.getWorldPosition(target);
  }
}
