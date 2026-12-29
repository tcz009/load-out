import * as THREE from 'three';
import { JimArm, handFrame } from './jim-arm';
import { SIDES, type JimGait, type Side } from './jim-gait';
import type { FootTarget, JimLegs } from './jim-walk';

/**
 * Jim getting up into his forklift, sitting, driving and getting down again. Everything is placed in the truck's own
 * space, in metres on a 1.79 m man: x to his left as he drives, z forward, the ground at zero. He climbs up facing the
 * truck with both hands on the posts, and comes down the same way backwards, as you should.
 */
export const CAB = {
  /** Where he stands before he climbs up, facing the truck. */
  mark: { x: 1.1, z: 0.15, yaw: -Math.PI / 2 },
  step: { x: 0.72, y: 0.28, z: 0.24, width: 0.24, length: 0.34 },
  floor: 0.56,
  seat: { top: 0.82, z: -0.1 },
  wheel: { x: 0, y: 1.27, z: 0.32, radius: 0.19, tilt: 0.65 },
  post: { x: 0.485, front: 0.6, rear: -0.52 },
} as const;
/** Height of the hip joints above the ground when he stands, and above a seat when he sits. */
const HIP = 0.649, SIT = CAB.seat.top + 0.125;
const TURNED = CAB.mark.yaw;

interface Body { t: number; x: number; y: number; z: number; yaw: number; bow: number }
const BODY: Body[] = [
  { t: 0, x: 1.1, y: HIP, z: 0.15, yaw: TURNED, bow: 0 },
  { t: 0.45, x: 1.09, y: HIP - 0.01, z: 0.12, yaw: TURNED, bow: 0.03 },
  { t: 1.05, x: 1.0, y: HIP - 0.015, z: 0.13, yaw: TURNED, bow: 0.12 },
  { t: 1.75, x: 0.83, y: 0.84, z: 0.22, yaw: TURNED, bow: 0.2 },
  { t: 2.35, x: 0.52, y: 0.95, z: 0.17, yaw: TURNED * 0.93, bow: 0.3 },
  { t: 3.0, x: 0.26, y: 0.99, z: 0.08, yaw: TURNED * 0.5, bow: 0.3 },
  { t: 3.6, x: 0.04, y: 0.985, z: -0.04, yaw: TURNED * 0.08, bow: 0.18 },
  { t: 4.1, x: 0, y: SIT, z: -0.09, yaw: 0, bow: -0.02 },
  { t: 4.7, x: 0, y: SIT, z: -0.11, yaw: 0, bow: -0.05 },
];
export const CLIMB_SECONDS = BODY[BODY.length - 1].t;

interface Tread { from: number; to: number; x: number; y: number; z: number; yaw: number; lift: number }
const side = 0.17;
/** Where each boot goes: it leaves at `from` and is down at `to`. */
const TREADS: Record<Side, Tread[]> = {
  L: [
    { from: 0, to: 0, x: 1.1, y: 0, z: CAB.mark.z + side, yaw: TURNED, lift: 0 },
    { from: 0.45, to: 1.05, x: 0.8, y: CAB.step.y, z: 0.25, yaw: TURNED, lift: 0.1 },
    { from: 2.3, to: 3.0, x: 0.19, y: CAB.floor, z: 0.31, yaw: TURNED * 0.35, lift: 0.17 },
    { from: 3.75, to: 4.15, x: 0.15, y: CAB.floor, z: 0.27, yaw: 0.1, lift: 0.04 },
  ],
  R: [
    { from: 0, to: 0, x: 1.1, y: 0, z: CAB.mark.z - side, yaw: TURNED, lift: 0 },
    { from: 1.2, to: 2.05, x: 0.42, y: CAB.floor, z: 0.17, yaw: TURNED, lift: 0.14 },
    { from: 3.0, to: 3.7, x: -0.15, y: CAB.floor, z: 0.29, yaw: -0.1, lift: 0.05 },
  ],
};

interface Grip { from: number; to: number; at: THREE.Vector3; turn: THREE.Quaternion; held: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function rim(s: Side): { at: THREE.Vector3; turn: THREE.Quaternion } {
  const w = CAB.wheel, m = s === 'L' ? 1 : -1, round = 1.05;
  const far = v(0, Math.sin(w.tilt), Math.cos(w.tilt)), across = v(m, 0, 0);
  const at = v(w.x, w.y, w.z).addScaledVector(across, Math.sin(round) * w.radius).addScaledVector(far, Math.cos(round) * w.radius);
  const thumb = across.clone().multiplyScalar(-Math.cos(round)).addScaledVector(far, Math.sin(round));
  return { at, turn: handFrame(thumb, v(-0.75 * m, -0.5, 0.3)) };
}
const upright = v(0, 1, 0), inward = v(-1, 0, 0);
const GRIPS: Record<Side, Grip[]> = {
  L: [
    { from: 0.3, to: 1.0, at: v(CAB.post.x, 1.27, CAB.post.front), turn: handFrame(upright, inward), held: true },
    { from: 3.0, to: 3.9, ...rim('L'), held: true },
  ],
  R: [
    { from: 0.45, to: 1.2, at: v(CAB.post.x, 1.31, CAB.post.rear), turn: handFrame(upright, inward), held: true },
    { from: 2.35, to: 3.6, ...rim('R'), held: true },
  ],
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
const X = v(1, 0, 0), Y = v(0, 1, 0);

/** How the truck is moving, so that he moves with it. */
export interface RideFeel { turn: number; push: number; bump: number; look: number; /** Sat round in the seat to talk to somebody beside him, towards his left. */ round: number }

export class JimRide {
  /** Seconds into the climb: 0 with both boots on the ground, CLIMB_SECONDS in the seat. */
  time = 0;
  readonly feel: RideFeel = { turn: 0, push: 0, bump: 0, look: 0, round: 0 };
  /** Under way: his tea stays where it is until he has stopped. */
  moving = false;
  /** He may take his right hand off the wheel to wave or point. */
  private free = 0;
  private lean = 0;
  private readonly arms: Record<Side, JimArm>;
  private readonly bones: Record<'hips' | 'spine' | 'chest', THREE.Object3D>;
  private readonly kept: { bone: THREE.Object3D; q: THREE.Quaternion }[];
  private readonly offset: THREE.Vector3;
  private readonly rest: number;
  private held = false;
  private readonly feet: Record<Side, FootTarget>;

  constructor(private readonly model: THREE.Object3D, private readonly legs: JimLegs, private readonly gait: JimGait) {
    const bone = (name: string) => model.getObjectByName(name)!;
    this.bones = { hips: bone('hips'), spine: bone('spine'), chest: bone('chest') };
    this.arms = { L: new JimArm(model, 'L'), R: new JimArm(model, 'R') };
    this.kept = [this.bones.hips, this.bones.spine, this.bones.chest, ...this.arms.L.moves, ...this.arms.R.moves].map((b) => ({ bone: b, q: new THREE.Quaternion() }));
    this.offset = this.bones.hips.position.clone();
    this.rest = this.offset.y - HIP;
    const foot = (): FootTarget => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), toe: new THREE.Quaternion(), planted: true });
    this.feet = { L: foot(), R: foot() };
  }

  get seated(): boolean { return this.time >= CLIMB_SECONDS; }

  release(): void {
    if (!this.held) return;
    for (const k of this.kept) k.bone.quaternion.copy(k.q);
    this.held = false;
  }

  /** Poses him on top of the clips. His model must already stand in the truck's own space. */
  pose(dt: number, gesturing: boolean): void {
    for (const k of this.kept) k.q.copy(k.bone.quaternion);
    this.held = true;
    const t = this.time, on = smooth(t / 0.45), sat = smooth((t - 3.6) / 0.7);
    this.free += ((gesturing && this.seated ? 1 : 0) - this.free) * (1 - Math.exp(-7 * dt));
    this.lean += (this.feel.turn - this.lean) * (1 - Math.exp(-5 * dt));
    const b = this.body(t);
    this.legs.under(() => {
      const { hips, spine, chest } = this.bones;
      const turn = new THREE.Quaternion().setFromAxisAngle(Y, b.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, b.bow * 0.55));
      // The clips breathe and shift his weight; that fades to a little once he is sitting.
      const sway = hips.position.clone().sub(this.offset).multiplyScalar(1 - 0.8 * on);
      hips.quaternion.premultiply(turn);
      hips.position.copy(new THREE.Vector3(0, this.rest, 0).applyQuaternion(turn)).add(sway.applyQuaternion(turn)).add(v(b.x + this.offset.x * (1 - sat), b.y + this.feel.bump * 0.4 * sat, b.z));
      const roll = this.lean * 0.09 * sat, brace = this.feel.push * 0.05 * sat;
      spine.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(b.bow * 0.3 + brace, this.feel.round * 0.5 * sat, roll)));
      chest.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(b.bow * 0.25 + brace, this.feel.round * 0.5 * sat, roll * 0.6)));
    }, () => this.boots(t));
    for (const s of SIDES) this.hand(s, t);
  }

  private body(t: number): Body {
    let i = 0;
    while (i < BODY.length - 2 && BODY[i + 1].t <= t) i += 1;
    const a = BODY[i], b = BODY[i + 1], k = clamp01((t - a.t) / (b.t - a.t)), before = BODY[Math.max(0, i - 1)], after = BODY[Math.min(BODY.length - 1, i + 2)];
    const at = (key: Exclude<keyof Body, 't'>) => {
      const flow = (p: Body, q: Body) => (q.t === p.t ? 0 : (q[key] - p[key]) / (q.t - p.t));
      // A flowing curve through every key that starts and ends at rest.
      const m0 = i === 0 ? 0 : flow(before, b), m1 = i + 2 >= BODY.length ? 0 : flow(a, after), h = b.t - a.t, k2 = k * k, k3 = k2 * k;
      return (2 * k3 - 3 * k2 + 1) * a[key] + (k3 - 2 * k2 + k) * h * m0 + (3 * k2 - 2 * k3) * b[key] + (k3 - k2) * h * m1;
    };
    return { t, x: at('x'), y: at('y'), z: at('z'), yaw: at('yaw'), bow: at('bow') };
  }

  private boots(t: number): Record<Side, FootTarget> {
    const whole = this.model.getWorldQuaternion(new THREE.Quaternion());
    for (const s of SIDES) {
      const list = TREADS[s], stand = this.gait[s].stand, out = this.feet[s];
      let i = 0;
      while (i < list.length - 1 && list[i + 1].from <= t) i += 1;
      const here = list[i], last = list[Math.max(0, i - 1)], k = i ? clamp01((t - here.from) / (here.to - here.from)) : 1, m = smooth(k);
      const rise = here.y - last.y;
      // Up before across when he climbs, so his toe clears the edge.
      const up = rise > 0.05 ? smooth(k / 0.55) : m, over = rise > 0.05 ? smooth((k - 0.24) / 0.76) : m;
      const yaw = last.yaw + (here.yaw - last.yaw) * m, air = Math.sin(Math.PI * k);
      const y = last.y + rise * up + here.lift * air;
      out.planted = k >= 1;
      out.at.set(last.x + (here.x - last.x) * over, y + stand.at.y, last.z + (here.z - last.z) * over);
      // His heel comes up first as a boot leaves.
      const tip = 0.45 * Math.sin(Math.PI * clamp01(k / 0.75)) * (here.lift > 0.045 ? 1 : 0.4);
      out.at.y += tip * 0.05;
      this.model.localToWorld(out.at);
      out.turn.copy(whole).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(X, tip)).multiply(stand.turn);
      out.toe.copy(stand.toe);
    }
    return this.feet;
  }

  private hand(s: Side, t: number): void {
    const list = GRIPS[s];
    if (t <= list[0].from) return;
    let i = 0;
    while (i < list.length - 1 && list[i + 1].from <= t) i += 1;
    const here = list[i], k = clamp01((t - here.from) / (here.to - here.from)), m = smooth(k), arm = this.arms[s];
    const last = i ? list[i - 1] : here;
    const at = last.at.clone().lerp(here.at, m), turn = last.turn.clone().slerp(here.turn, m);
    // Off one hold, back towards him, and on to the next.
    if (i) at.add(v(0.05, 0.04, 0).multiplyScalar(Math.sin(Math.PI * k)));
    else at.add((s === 'L' ? v(0.3, 0.12, -0.12) : v(0.36, 0.32, 0.1)).multiplyScalar(1 - smooth(k / 0.95))); // his right hand comes over the hood, not through its edge
    let weight = i ? 1 : smooth(k / 0.8), curl = i ? Math.max(1 - k * 4, (k - 0.75) * 4, 0.35) : 0.2 + 0.8 * smooth((k - 0.8) / 0.2);
    if (s === 'R') { weight *= 1 - this.free; curl *= 1 - this.free; }
    arm.hold(at, turn, weight);
    arm.curl(clamp01(curl));
  }
}
