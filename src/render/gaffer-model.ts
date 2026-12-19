import * as THREE from 'three';
import type { CrewKitDef } from '../game/progression';
import { ModelBuilder } from './model-builder';

type GafferReaction = 'idle' | 'wave' | 'cheer' | 'point' | 'nod' | 'shrug';

const SKIN = '#f0ac7f';
const SKIN_DARK = '#d98c61';
const HAIR = '#4b3024';
const NAVY = '#1e2949';
const BOOT = '#5d3c2c';
const MOUTH = '#4c1820';
const EYE_WHITE = '#fffdf5';
const PUPIL = '#1e2030';
const CHEEK = '#ff857d';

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

export class GafferRig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  private readonly armLeft = new THREE.Group();
  private readonly armRight = new THREE.Group();
  private readonly mouth: THREE.Mesh;
  private readonly teeth: THREE.Mesh;
  private readonly eyeLeft = new THREE.Group();
  private readonly eyeRight = new THREE.Group();
  private readonly browLeft: THREE.Mesh;
  private readonly browRight: THREE.Mesh;

  private reaction: GafferReaction = 'idle';
  private reactionTime = 0;
  private reactionDuration = 0;
  private talkTime = 0;
  private baseY = 0;
  private time = 0;

  constructor(kit: CrewKitDef) {
    this.root.name = 'gaffer';
    const b = new ModelBuilder();

    // Boots and trousers.
    for (const sx of [-1, 1]) {
      b.box([0.43, 0.25, 0.84], [sx * 0.3, 0.145, 0.11], BOOT, 0.14);
      b.box([0.39, 0.16, 0.35], [sx * 0.3, 0.3, 0.25], '#6f482f', 0.07);
      b.box([0.34, 0.88, 0.37], [sx * 0.29, 0.79, 0], NAVY, 0.09);
    }
    // Torso: hi-vis jacket with chunky reflective bands.
    b.box([1.23, 1.17, 0.72], [0, 1.73, 0], kit.hiVis, 0.24, [0, 0, 0], 3);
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
    b.badge('GAFFER', '#f6f0df', '#1b2a4d', 0.54, 0.23, [0.3, 1.94, 0.385]);
    // Neck.
    b.cylinder(0.28, 0.22, [0, 2.36, 0], SKIN_DARK, [0, 0, 0], 16);
    // Shoulder caps sit outside the torso.
    for (const sx of [-1, 1]) b.box([0.4, 0.4, 0.55], [sx * 0.67, 2.1, 0], kit.hiVis, 0.19);
    this.body.add(b.build('gaffer-body'));

    this.buildArm(this.armLeft, -1, kit);
    this.buildArm(this.armRight, 1, kit);
    this.root.add(this.body, this.armLeft, this.armRight);

    // Head: big, friendly and wearing an appropriately oversized hard hat.
    const hb = new ModelBuilder();
    const headGeo = new THREE.SphereGeometry(0.58, 26, 18);
    headGeo.scale(1.08, 1.0, 0.96);
    hb.addGeometry(headGeo, SKIN, [0, 0, 0]);
    for (const sx of [-1, 1]) {
      hb.box([0.17, 0.28, 0.16], [sx * 0.65, 0, 0], SKIN_DARK, 0.075);
      // Cheeky rosy cheeks.
      const cheek = new THREE.SphereGeometry(0.13, 12, 10);
      cheek.scale(1.15, 0.75, 0.35);
      hb.addGeometry(cheek, CHEEK, [sx * 0.37, -0.15, 0.51]);
    }
    hb.addGeometry(new THREE.SphereGeometry(0.17, 16, 12), SKIN_DARK, [0, -0.02, 0.61]);
    // Moustache.
    for (const sx of [-1, 1]) hb.box([0.28, 0.11, 0.12], [sx * 0.17, -0.21, 0.6], HAIR, 0.054, [0, 0, sx * 0.12]);
    for (const sx of [-1, 1]) hb.box([0.18, 0.085, 0.1], [sx * 0.41, -0.27, 0.56], HAIR, 0.04, [0, 0, sx * 0.25]);
    // Hard hat dome and brim.
    hb.addGeometry(new THREE.SphereGeometry(0.67, 24, 15, 0, Math.PI * 2, 0, Math.PI / 2), kit.hat, [0, 0.28, 0]);
    hb.box([1.45, 0.11, 1.0], [0, 0.48, 0.12], kit.hat, 0.2);
    hb.box([0.42, 0.17, 0.56], [0, 0.93, 0], kit.hat, 0.12);
    hb.box([0.2, 0.045, 0.58], [0, 0.995, 0], '#f3f1e5', 0.035);
    hb.badge('CE', '#fff8e7', '#0f2454', 0.38, 0.19, [0, 0.75, 0.56]);
    // Ear defenders or just helmet side clips.
    for (const sx of [-1, 1]) hb.box([0.16, 0.3, 0.3], [sx * 0.67, 0.16, 0], kit.hat, 0.09);
    hb.box([0.62, 0.17, 0.4], [0, 0.33, -0.42], HAIR, 0.08);
    const headMesh = hb.build('gaffer-head');
    this.head.add(headMesh);
    this.head.position.set(0, 2.97, 0);
    this.root.add(this.head);

    // Eyes are separate so they can blink. Eyebrows are separate so they can raise.
    for (const sx of [-1, 1]) {
      const eye = sx === -1 ? this.eyeLeft : this.eyeRight;
      eye.position.set(sx * 0.23, 0.02, 0.54);
      eye.add(sphere(0.145, EYE_WHITE, [0, 0, 0], [0.9, 1.08, 0.55]));
      const pupil = sphere(0.072, PUPIL, [sx * 0.02, 0, 0.125], [1, 1.08, 0.5]);
      eye.add(pupil);
      eye.add(sphere(0.025, EYE_WHITE, [sx * 0.02 + 0.025, 0.035, 0.15]));
      this.head.add(eye);
    }
    this.browLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.07), mat(HAIR));
    this.browLeft.position.set(-0.23, 0.26, 0.53);
    this.browLeft.rotation.z = -0.14;
    this.browRight = this.browLeft.clone();
    this.browRight.position.x = 0.23;
    this.browRight.rotation.z = 0.14;
    this.head.add(this.browLeft, this.browRight);

    this.mouth = sphere(0.18, MOUTH, [0, -0.2, 0.555], [1.12, 0.52, 0.5]);
    this.teeth = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.03), mat('#fff8ee'));
    this.teeth.position.set(0, -0.15, 0.62);
    this.head.add(this.mouth, this.teeth);

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }

  private buildArm(arm: THREE.Group, side: -1 | 1, kit: CrewKitDef): void {
    const b = new ModelBuilder();
    b.box([0.34, 0.82, 0.4], [0, -0.38, 0], kit.hiVis, 0.15);
    b.box([0.36, 0.17, 0.42], [0, -0.62, 0], kit.trim, 0.065);
    b.box([0.27, 0.27, 0.31], [0, -0.92, 0], SKIN_DARK, 0.12);
    b.box([0.21, 0.13, 0.27], [side * 0.12, -0.91, 0.06], SKIN_DARK, 0.06);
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
    this.mouth.scale.set(1.12, talkOpen, 0.5);
    this.teeth.visible = this.talkTime > 0 ? Math.sin(time * 16) > 0.1 : false;
    this.teeth.scale.y = this.talkTime > 0 ? 1 : 0.001;

    // A quick blink every four seconds.
    const blink = time % 4.2 > 4.06 ? 0.14 : 1;
    this.eyeLeft.scale.y = blink;
    this.eyeRight.scale.y = blink;
    const surprise = this.reaction === 'shrug' ? 0.55 : 0;
    this.browLeft.position.y = 0.26 + 0.035 * Math.sin(time * 1.6) + surprise;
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
