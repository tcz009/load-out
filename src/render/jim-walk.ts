import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * Jim's walk. The rig's Walk clip is one steady cycle on the spot, so on its own it can neither start,
 * stop nor turn without his boots skating. Here every footfall is planned first: a boot stays exactly
 * where it lands, the body travels over it, and the clip supplies the hips, arms, heel and toe.
 */
export type Side = 'L' | 'R';
const SIDES: readonly Side[] = ['L', 'R'];
const SAMPLES = 64;
/** One step each way: the authored cadence, with a longer step than the clip's 0.35 m shuffle. */
export const STEP_SECONDS = 1.0667 / 2;
const STEP_METRES = 0.41;
/** Share of a foot's cycle on the ground, from landing to toe-off. */
const TOE_OFF = 0.64;
const FLAT = 0.2;
const TURN_STEPS = 2.6;
const EXTRA_LIFT = 0.03;
/** Steps after the last landing for the weight to settle. */
const SETTLE = 0.45;

interface FootSample { at: THREE.Vector3; turn: THREE.Quaternion; toe: THREE.Quaternion }
interface FootGait {
  /** Offsets from the planted, flat boot over one cycle that begins as the heel lands. */
  cycle: FootSample[];
  /** Forward progress of the swing, 0 to 1, over the same samples. */
  swing: number[];
  stand: FootSample; flat: FootSample;
}
export interface JimGait { L: FootGait; R: FootGait; stride: number; lean: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

/** Read the boots' authored motion once from the approved clips. No key is changed. */
export function readJimGait(scene: THREE.Object3D, idle: THREE.AnimationClip, walk: THREE.AnimationClip): JimGait {
  const model = cloneSkinned(scene);
  const mixer = new THREE.AnimationMixer(model);
  const pose = (side: Side): FootSample => {
    const foot = model.getObjectByName(`foot${side}`)!;
    return { at: foot.getWorldPosition(new THREE.Vector3()), turn: foot.getWorldQuaternion(new THREE.Quaternion()), toe: model.getObjectByName(`toe${side}`)!.quaternion.clone() };
  };
  const still = mixer.clipAction(idle).play();
  mixer.update(0); model.updateMatrixWorld(true);
  const stand = { L: pose('L'), R: pose('R') };
  still.stop();
  const action = mixer.clipAction(walk).play();
  const raw = Array.from({ length: SAMPLES }, (_, i) => {
    action.time = (walk.duration * i) / SAMPLES;
    mixer.update(0); model.updateMatrixWorld(true);
    return { L: pose('L'), R: pose('R') };
  });
  mixer.stopAllAction();
  // While a boot is flat on the ground, the clip carries it straight back at walking speed.
  const a = raw[Math.round(SAMPLES * 0.15)].L.at.z, b = raw[Math.round(SAMPLES * 0.3)].L.at.z;
  const stride = (a - b) / ((Math.round(SAMPLES * 0.3) - Math.round(SAMPLES * 0.15)) / SAMPLES);
  const read = (side: Side): FootGait => {
    const shift = side === 'L' ? 0 : SAMPLES / 2; // the left heel lands as the clip begins
    const at = (i: number) => raw[(i + shift) % SAMPLES][side];
    const flat = at(Math.round(SAMPLES * FLAT));
    const home = flat.at.z + stride * (Math.round(SAMPLES * FLAT) / SAMPLES);
    const inverse = flat.turn.clone().invert();
    const cycle = Array.from({ length: SAMPLES + 1 }, (_, i): FootSample => {
      const s = at(i);
      return {
        at: new THREE.Vector3(s.at.x - flat.at.x, s.at.y - flat.at.y, s.at.z + stride * (i / SAMPLES) - home),
        turn: s.turn.clone().multiply(inverse), toe: s.toe,
      };
    });
    const from = cycle[Math.round(SAMPLES * TOE_OFF)].at.z, to = cycle[SAMPLES].at.z;
    return { cycle, swing: cycle.map((s, i) => (i <= SAMPLES * TOE_OFF ? 0 : clamp01((s.at.z - from) / (to - from)))), stand: stand[side], flat };
  };
  const L = read('L'), R = read('R');
  // How far the walking body trails the middle of his two boots, against how he stands.
  const lean = L.flat.at.z + stride * FLAT - stride / 4 - L.stand.at.z;
  return { L, R, stride, lean };
}

interface Plant { u: number; x: number; z: number; yaw: number }
export interface FootTarget { at: THREE.Vector3; turn: THREE.Quaternion; toe: THREE.Quaternion; planted: boolean }
export interface WalkEnd { x: number; z: number; yaw: number }

/** The ground he covers: a curve that leaves and arrives in the directions he faces, with distance along it. */
export function walkPath(from: WalkEnd, to: WalkEnd): { x: number; z: number; s: number }[] {
  const handle = Math.hypot(to.x - from.x, to.z - from.z) * 0.28;
  const p = [from.x, from.x + Math.sin(from.yaw) * handle, to.x - Math.sin(to.yaw) * handle, to.x];
  const r = [from.z, from.z + Math.cos(from.yaw) * handle, to.z - Math.cos(to.yaw) * handle, to.z];
  const bezier = (c: number[], t: number) => { const k = 1 - t; return k * k * k * c[0] + 3 * k * k * t * c[1] + 3 * k * t * t * c[2] + t * t * t * c[3]; };
  const curve: { x: number; z: number; s: number }[] = [];
  for (let i = 0, s = 0; i <= 96; i += 1) {
    const x = bezier(p, i / 96), z = bezier(r, i / 96), last = curve[i - 1];
    if (last) s += Math.hypot(x - last.x, z - last.z);
    curve.push({ x, z, s });
  }
  return curve;
}

/** Steps from one standing pose to another, on a curve that leaves and arrives in his facing direction. */
export class JimWalk {
  readonly seconds: number;
  readonly steps: number;
  readonly body = { x: 0, z: 0, yaw: 0 };
  /** Blend from standing into the clip's own hips, chest and arms. */
  weight = 0;
  /** Position in the Walk clip, 0 to 1. */
  phase = 0;
  /** Head turn from the body: to where he is heading, then early to the player as he arrives. */
  look = 0;
  readonly feet: Record<Side, FootTarget>;
  private readonly plants: Record<Side, Plant[]>;
  private readonly curve: { x: number; z: number; s: number }[];
  private readonly length: number;
  private readonly pace: number;
  private readonly first: Side;
  private time = 0;
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly q = new THREE.Quaternion();

  constructor(private readonly gait: JimGait, private readonly from: WalkEnd, private readonly to: WalkEnd, private readonly groundY: number, private readonly scale: number, path = walkPath(from, to)) {
    this.curve = path;
    const s = this.curve[this.curve.length - 1].s;
    this.length = s;
    this.steps = Math.max(3, Math.round(s / (STEP_METRES * scale)) + 1);
    this.pace = s / (this.steps - 1);
    this.seconds = (this.steps + SETTLE) * STEP_SECONDS;
    // Lead with the boot on the side he turns to, so his legs never cross.
    const bearing = Math.atan2(to.x - from.x, to.z - from.z) - from.yaw;
    this.first = Math.sin(bearing) >= 0 ? 'L' : 'R';
    this.plants = { L: [this.plant('L', 0, true)], R: [this.plant('R', 0, true)] };
    for (let i = 1; i <= this.steps; i += 1) {
      const side = i % 2 === 1 ? this.first : this.other(this.first);
      this.plants[side].push({ ...this.plant(side, Math.min(this.length, i * this.pace), i >= this.steps - 1), u: i });
    }
    const target = (): FootTarget => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), toe: new THREE.Quaternion(), planted: true });
    this.feet = { L: target(), R: target() };
    this.sample();
  }

  /** The last steps, when his eyes are already on the player. */
  get arriving(): boolean { return this.time > (this.steps - 2) * STEP_SECONDS; }

  get done(): boolean { return this.time >= this.seconds; }

  advance(dt: number): void {
    this.time = Math.min(this.seconds, this.time + Math.max(0, dt));
    this.sample(Math.max(0, dt));
  }

  private other(side: Side): Side { return side === 'L' ? 'R' : 'L'; }

  private along(s: number): WalkEnd {
    const d = Math.min(this.length, Math.max(0, s));
    let i = 1;
    while (i < this.curve.length - 1 && this.curve[i].s < d) i += 1;
    const a = this.curve[i - 1], b = this.curve[i], t = (d - a.s) / Math.max(1e-9, b.s - a.s);
    // The turn leads the step: most of it early in his first steps and late in his last, so he never lunges sideways.
    const before = this.curve[Math.max(0, i - 7)], after = this.curve[Math.min(this.curve.length - 1, i + 6)];
    let yaw = Math.atan2(after.x - before.x, after.z - before.z);
    const ends = Math.min(0.5 * this.length, TURN_STEPS * this.pace), near = (goal: number, w: number) => { yaw += Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)) * w * w; };
    if (d < ends) near(this.from.yaw, 1 - d / ends);
    if (d > this.length - ends) near(this.to.yaw, 1 - (this.length - d) / ends);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw };
  }

  /** Where a flat boot belongs under a body standing at distance s. */
  private plant(side: Side, s: number, standing: boolean): Plant {
    const c = this.along(s), g = this.gait[side], x = (standing ? g.stand : g.flat).at.x * this.scale, z = g.stand.at.z * this.scale;
    const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
    return { u: 0, x: c.x + x * cos + z * sin, z: c.z - x * sin + z * cos, yaw: c.yaw };
  }

  /** Distance covered: gathers over the first step, holds one speed, and lets go over the last. */
  private distance(u: number): number {
    const n = this.steps, ease = (t: number) => { const k = clamp01(t); return k * k * k - (k * k * k * k) / 2; };
    if (u <= 1) return this.pace * ease(u);
    if (u >= n - 1) return this.length - this.pace * ease(n - u);
    return this.pace * (u - 0.5);
  }

  private sample(dt = 0): void {
    const u = this.time / STEP_SECONDS, n = this.steps;
    this.weight = smooth(u / 0.9) * (1 - smooth((u - (n - 0.8)) / (0.8 + SETTLE)));
    this.phase = THREE.MathUtils.euclideanModulo((u - 1) / 2 + (this.first === 'L' ? 0 : 0.5), 1);
    const c = this.along(this.distance(u)), back = this.gait.lean * this.scale * this.weight;
    this.body.x = c.x - Math.sin(c.yaw) * back;
    this.body.z = c.z - Math.cos(c.yaw) * back;
    this.body.yaw = c.yaw;
    const goal = u < n - 2.2 ? this.along(this.distance(u + 1.4)).yaw : this.to.yaw;
    const glance = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(goal - c.yaw), Math.cos(goal - c.yaw))));
    this.look += (glance - this.look) * (1 - Math.exp(-7 * dt));
    for (const side of SIDES) this.foot(side, u);
  }

  private foot(side: Side, u: number): void {
    const plants = this.plants[side], g = this.gait[side], n = this.steps, out = this.feet[side];
    let i = 0;
    while (i < plants.length - 1 && plants[i + 1].u <= u) i += 1;
    const here = plants[i], next = plants[i + 1];
    const leads = side === this.first;
    // Cycle position since this boot landed. Before his first step a boot has been standing flat.
    const landed = i === 0 ? (leads ? -1 : 0) : here.u;
    const c = Math.min(1, (u - landed) / 2);
    const k = c * SAMPLES, lo = Math.min(SAMPLES - 1, Math.floor(k)), f = k - lo, a = g.cycle[lo], b = g.cycle[lo + 1];
    const swing = next ? g.swing[lo] + (g.swing[lo + 1] - g.swing[lo]) * f : 0;
    // How much heel-and-toe roll: none while standing, all of it in stride.
    let roll = 1;
    if (i === 0) roll = leads ? smooth(u / 0.4) : smooth((u - 0.35) / 0.35);
    if (next && next.u === n) roll *= 1 - 0.75 * smooth((u - (n - 0.6)) / 0.6);
    if (!next) roll = here.u === n ? 0.25 * (1 - smooth((u - n) / 0.3)) : 1 - smooth((u - (n - 0.72)) / 0.25);
    const turn = smooth(swing), stand = (p: Plant, index: number) => (index === 0 || p.u >= n - 1 ? 1 : 0);
    const standing = stand(here, i) + ((next ? stand(next, i + 1) : 0) - stand(here, i)) * (next ? turn : 0);
    const yaw = next ? here.yaw + Math.atan2(Math.sin(next.yaw - here.yaw), Math.cos(next.yaw - here.yaw)) * turn : here.yaw;
    const x = next ? here.x + (next.x - here.x) * swing : here.x, z = next ? here.z + (next.z - here.z) * swing : here.z;
    const dz = (a.at.z + (b.at.z - a.at.z) * f - swing * this.gait.stride) * roll, dy = (a.at.y + (b.at.y - a.at.y) * f) * roll;
    const lift = next && c > TOE_OFF ? EXTRA_LIFT * Math.sin(Math.PI * clamp01((c - TOE_OFF) / (1 - TOE_OFF))) ** 2 : 0;
    const ankle = g.flat.at.y + (g.stand.at.y - g.flat.at.y) * standing;
    out.planted = swing === 0;
    out.at.set(x + Math.sin(yaw) * dz * this.scale, this.groundY + (ankle + dy + lift) * this.scale, z + Math.cos(yaw) * dz * this.scale);
    this.q.copy(a.turn).slerp(b.turn, f);
    out.turn.identity().slerp(this.q, roll);
    this.q.copy(g.flat.turn).slerp(g.stand.turn, standing);
    out.turn.multiply(this.q).premultiply(this.q.setFromAxisAngle(this.up, yaw));
    this.q.copy(a.toe).slerp(b.toe, f);
    out.toe.copy(g.stand.toe).slerp(this.q, roll);
  }
}

/** Bends both legs so each boot meets its planned place. Works on the pose the clips have just made. */
export class JimLegs {
  private readonly hips: THREE.Object3D;
  private readonly bones: Record<Side, [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D]>;
  private readonly rest: { bone: THREE.Object3D; q: THREE.Quaternion }[];
  private readonly hipRest = new THREE.Vector3();
  private held = false;
  private sunk = 0;

  constructor(private readonly model: THREE.Object3D) {
    const bone = (name: string) => model.getObjectByName(name)!;
    this.hips = bone('hips');
    this.bones = { L: [bone('thighL'), bone('shinL'), bone('footL'), bone('toeL')], R: [bone('thighR'), bone('shinR'), bone('footR'), bone('toeR')] };
    this.rest = [...this.bones.L, ...this.bones.R].map((b) => ({ bone: b, q: new THREE.Quaternion() }));
  }

  /** The mixer only writes what changed, so give it back its own pose before it runs again. */
  release(): void {
    if (!this.held) return;
    for (const r of this.rest) r.bone.quaternion.copy(r.q);
    this.hips.position.copy(this.hipRest);
    this.held = false;
  }

  place(feet: Record<Side, FootTarget>, dt: number): void {
    for (const r of this.rest) r.q.copy(r.bone.quaternion);
    this.hipRest.copy(this.hips.position);
    this.held = true;
    this.model.updateWorldMatrix(true, true);
    // Sink the hips a touch when a long step would otherwise pull a leg dead straight.
    let drop = 0;
    for (const side of SIDES) {
      const [thigh, shin, foot] = this.bones[side];
      const hip = thigh.getWorldPosition(new THREE.Vector3()), knee = shin.getWorldPosition(new THREE.Vector3()), ankle = foot.getWorldPosition(new THREE.Vector3());
      const reach = (hip.distanceTo(knee) + knee.distanceTo(ankle)) * 0.997, t = feet[side].at, flat = Math.hypot(t.x - hip.x, t.z - hip.z);
      drop = Math.max(drop, hip.y - t.y - Math.sqrt(Math.max(0, reach * reach - flat * flat)));
    }
    // They come back up smoothly after the trailing boot leaves the ground.
    this.sunk = drop = Math.max(drop, this.sunk * Math.exp(-4.5 * dt));
    if (drop > 1e-5) {
      const p = this.hips.getWorldPosition(new THREE.Vector3());
      p.y -= drop;
      this.hips.position.copy(this.hips.parent!.worldToLocal(p));
      this.hips.updateWorldMatrix(false, true);
    }
    for (const side of SIDES) this.leg(side, feet[side]);
  }

  private leg(side: Side, target: FootTarget): void {
    const [thigh, shin, foot, toe] = this.bones[side];
    const hip = thigh.getWorldPosition(new THREE.Vector3()), knee = shin.getWorldPosition(new THREE.Vector3()), ankle = foot.getWorldPosition(new THREE.Vector3());
    const shinBefore = shin.getWorldQuaternion(new THREE.Quaternion());
    const upper = hip.distanceTo(knee), lower = knee.distanceTo(ankle);
    const line = target.at.clone().sub(hip), d = Math.min(line.length(), (upper + lower) * 0.999), along = line.normalize();
    // The knee keeps pointing where the clip points it, led round by the boot.
    const axis = ankle.clone().sub(hip).normalize();
    const pole = knee.clone().sub(hip); pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const toes = new THREE.Vector3(0, 0, 1).applyQuaternion(target.turn.clone().multiply(foot.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(this.model.getWorldQuaternion(new THREE.Quaternion())));
    const bend = pole.clone().add(toes.setY(0).normalize()); bend.addScaledVector(along, -bend.dot(along)).normalize();
    const a = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - a * a));
    const newKnee = hip.clone().addScaledVector(along, a).addScaledVector(bend, h), newAnkle = hip.clone().addScaledVector(along, d);
    const oldSide = new THREE.Vector3().crossVectors(axis, pole), newSide = new THREE.Vector3().crossVectors(along, bend);
    this.aim(thigh, knee.clone().sub(hip), oldSide, newKnee.clone().sub(hip), newSide, thigh.getWorldQuaternion(new THREE.Quaternion()));
    this.aim(shin, ankle.clone().sub(knee), oldSide, newAnkle.clone().sub(newKnee), newSide, shinBefore);
    this.setWorld(foot, target.turn);
    toe.quaternion.copy(target.toe);
    toe.updateMatrixWorld(true);
  }

  private aim(bone: THREE.Object3D, was: THREE.Vector3, wasSide: THREE.Vector3, now: THREE.Vector3, nowSide: THREE.Vector3, before: THREE.Quaternion): void {
    const frame = (dir: THREE.Vector3, sideways: THREE.Vector3) => {
      const y = dir.clone().normalize(), x = sideways.clone().addScaledVector(y, -sideways.dot(y)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
    };
    this.setWorld(bone, frame(now, nowSide).multiply(frame(was, wasSide).invert()).multiply(before));
  }

  private setWorld(bone: THREE.Object3D, world: THREE.Quaternion): void {
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    bone.updateMatrixWorld(true);
  }
}
