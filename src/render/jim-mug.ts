import * as THREE from 'three';
import { aimBone, turnBone } from './jim-walk';
import { ModelBuilder } from './model-builder';

/**
 * Jim's own mug of tea: white enamel, navy rim, the crew's double chevron. He keeps it in his left hand, so his right
 * is still free to wave and point. The mug is moved and the arm follows it, so the hand never leaves the handle.
 */
const RADIUS = 0.058, HEIGHT = 0.108, HANDLE = RADIUS + 0.034;
const NAVY = '#1c2c63', ENAMEL = '#f4f2ea', TEA = '#8a4a22';
/** Top of his kit case, and where the mug sits on it, from the ground between his boots, in metres on a 1.79 m man. */
const CASE = { x: 0.46, z: 0.47, width: 0.52, depth: 0.42, height: 0.8 };
const REST = new THREE.Vector3(0.36, CASE.height, 0.32);

export function buildJimMug(): THREE.Group {
  const b = new ModelBuilder();
  const wall = new THREE.LatheGeometry([[0, 0], [RADIUS * 0.94, 0], [RADIUS, 0.008], [RADIUS, HEIGHT], [RADIUS - 0.006, HEIGHT], [RADIUS - 0.006, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  b.addGeometry(wall, ENAMEL);
  b.addGeometry(new THREE.TorusGeometry(RADIUS - 0.002, 0.0045, 8, 28), NAVY, [0, HEIGHT, 0], [Math.PI / 2, 0, 0]);
  b.addGeometry(new THREE.CircleGeometry(RADIUS - 0.007, 24), TEA, [0, HEIGHT - 0.016, 0], [-Math.PI / 2, 0, 0]);
  b.addGeometry(new THREE.TorusGeometry(0.034, 0.0075, 8, 18, Math.PI), ENAMEL, [RADIUS - 0.003, HEIGHT * 0.5, 0], [0, 0, -Math.PI / 2]);
  // The double chevron of his helmet, front and back.
  for (const back of [0, Math.PI]) for (const at of [-0.22, 0.12]) for (const half of [1, -1]) {
    const turn = back + at, r = RADIUS + 0.0008;
    b.addGeometry(new THREE.BoxGeometry(0.02, 0.0095, 0.002), NAVY, [Math.sin(turn) * r, HEIGHT * 0.5 + half * 0.0065, Math.cos(turn) * r], [0, turn, -half * 0.8]);
  }
  const mug = b.build();
  mug.name = 'jim-mug';
  return mug;
}

/** The kit case he stands his mug on. Built round Jim's own origin, so place it exactly where he stands. */
export function buildJimCase(): THREE.Group {
  const b = new ModelBuilder(), { x, z, width, depth, height } = CASE;
  b.box([width, height - 0.03, depth], [x, height / 2 + 0.005, z], '#20262e', 0.012);
  for (const y of [0.03, 0.52, 0.55, height - 0.012]) b.box([width + 0.014, 0.022, depth + 0.014], [x, y, z], '#aeb6bd', 0.006);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) b.box([0.03, height - 0.02, 0.03], [x + dx * (width / 2 - 0.008), height / 2, z + dz * (depth / 2 - 0.008)], '#c3cad0', 0.006);
  for (const dx of [-0.13, 0.13]) for (const dz of [-1, 1]) b.box([0.06, 0.075, 0.012], [x + dx, 0.535, z + dz * (depth / 2 + 0.006)], '#d9dee2', 0.006);
  const box = b.build();
  box.name = 'jim-case';
  return box;
}

interface Pose { p: THREE.Vector3; yaw: number; tilt: number }
type Move = 'free' | 'reach' | 'lift' | 'hold' | 'raise' | 'drink' | 'lower' | 'place' | 'withdraw';
const SECONDS: Record<Move, number> = { free: 0, reach: 1.25, lift: 0.95, hold: 0, raise: 0.95, drink: 1.5, lower: 0.95, place: 1, withdraw: 1.1 };
const HOLD: Pose = { p: new THREE.Vector3(0.235, 0.985, 0.34), yaw: -0.3, tilt: 0 };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Starts and stops with no jolt, as a hand with a full mug does. */
const gently = (v: number) => { const t = clamp01(v); return t * t * t * (t * (6 * t - 15) + 10); };

/** Which way his left hand faces, in its own joint: along the fingers, up to the thumb, and out of the palm. */
const THUMB = new THREE.Vector3(0.648, 0, -0.762), PALM = new THREE.Vector3(-0.762, 0, -0.648), FINGERS = new THREE.Vector3(0, 1, 0);
const HAND_BACK = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(PALM.clone().negate(), THUMB, FINGERS)).invert();
const GRIP = FINGERS.clone().multiplyScalar(0.088).addScaledVector(PALM, 0.034);
const CURL = [1.2, 1.5, 0.85];

export interface TeaMoment { talking: boolean; busy: boolean }

export class JimTea {
  readonly mug = buildJimMug();
  /** How far into a sip he is, for his eyes and mouth. */
  drinking = 0;
  private move: Move = 'free';
  private time = 0;
  private from: Pose = { p: new THREE.Vector3(), yaw: 0, tilt: 0 };
  private readonly now: Pose = { p: new THREE.Vector3(), yaw: 0, tilt: 0 };
  private wait = 4;
  private sips = 0;
  private table: THREE.Object3D | null = null;
  private readonly bones: Record<'spine' | 'chest' | 'head' | 'upper' | 'fore' | 'twist' | 'hand' | 'hips', THREE.Object3D>;
  private readonly fingers: { bone: THREE.Object3D; grip: THREE.Quaternion; joint: number }[] = [];
  private readonly kept: { bone: THREE.Object3D; q: THREE.Quaternion }[];
  private held = false;
  private hipHeight = 0;

  constructor(private readonly model: THREE.Object3D) {
    const bone = (name: string) => model.getObjectByName(name)!;
    this.bones = { spine: bone('spine'), chest: bone('chest'), head: bone('head'), upper: bone('upper_armL'), fore: bone('forearmL'), twist: bone('forearm_twistL'), hand: bone('handL'), hips: bone('hips') };
    for (const [n, name] of ['index', 'middle', 'ring', 'pinky'].entries()) for (const joint of [1, 2, 3]) {
      const b = bone(`${name}${joint}L`);
      this.fingers.push({ bone: b, joint, grip: new THREE.Quaternion().setFromAxisAngle(THUMB.clone().negate(), CURL[joint - 1] + n * 0.03) });
    }
    for (const joint of [1, 2, 3]) this.fingers.push({ bone: bone(`thumb${joint}L`), joint: 0, grip: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.35, 0.2, 0.9).normalize(), joint === 1 ? 0.1 : -0.3) });
    const { spine, chest, upper, fore, twist, hand } = this.bones;
    this.kept = [spine, chest, upper, fore, twist, hand, ...this.fingers.map((f) => f.bone)].map((b) => ({ bone: b, q: new THREE.Quaternion() }));
    this.hipHeight = this.bones.hips.position.y;
    this.mug.visible = false;
    model.add(this.mug);
  }

  get inHand(): boolean { return this.mug.visible; }
  /** He is reaching for his case, or away from it: he should not turn just now. */
  get reaching(): boolean { return this.move === 'reach' || this.move === 'lift' || this.move === 'place' || this.move === 'withdraw'; }
  /** He would like to pick it up or put it down, but has turned away from his case. */
  wantsCase = false;

  /** He turns up with it. */
  carry(): void { this.table = null; this.mug.visible = true; this.move = 'hold'; this.copy(this.now, HOLD); this.wait = 5; }

  /** It stands on his case until he fancies some. `mug` is the one on the case, in the scene. */
  standOn(mug: THREE.Object3D): void { this.table = mug; mug.visible = true; this.mug.visible = false; this.move = 'free'; this.wait = 3; }

  leave(): void { this.table = null; this.mug.visible = false; this.move = 'free'; }

  dispose(): void { this.mug.removeFromParent(); this.mug.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }

  /** The mixer only writes what changed, so give it back its own pose before it runs again. */
  release(): void {
    if (!this.held) return;
    for (const k of this.kept) k.bone.quaternion.copy(k.q);
    this.held = false;
  }

  update(dt: number, moment: TeaMoment): void {
    this.decide(dt, moment);
    this.drinking = 0;
    if (this.move === 'free') return;
    for (const k of this.kept) k.q.copy(k.bone.quaternion);
    this.held = true;
    const length = SECONDS[this.move], t = length ? clamp01(this.time / length) : 1, s = gently(t);
    // He leans and looks to the case while he reaches, and tips his head back to drink.
    const lean = this.move === 'reach' ? s : this.move === 'lift' ? 1 - s : this.move === 'place' ? s : this.move === 'withdraw' ? 1 - s : 0;
    const drink = this.move === 'raise' ? gently((t - 0.5) / 0.5) * 0.4 : this.move === 'drink' ? 0.4 + 0.6 * gently(t / 0.35) * (1 - gently((t - 0.6) / 0.4)) : this.move === 'lower' ? 0.4 * (1 - gently(t / 0.4)) : 0;
    this.drinking = drink;
    this.turn(this.bones.spine, 0.1 * lean, 0.08 * lean, -0.04 * lean);
    this.turn(this.bones.chest, 0.12 * lean - 0.03 * drink, 0.12 * lean, -0.05 * lean);
    this.turn(this.bones.head, 0.22 * lean - 0.17 * drink, 0.26 * lean, 0);
    this.bones.spine.updateWorldMatrix(true, true);

    let weight = 1, curl = 1, above = 0, back = 0;
    if (this.move === 'reach' || this.move === 'withdraw') {
      // Up beside him first, then over the edge of the case and down to the handle. Coming away is the same in reverse.
      const u = this.move === 'reach' ? t : 1 - t;
      weight = gently(u / 0.55);
      above = 0.2 * (1 - gently((u - 0.5) / 0.4));
      back = 0.26 * (1 - gently((u - 0.3) / 0.45));
      curl = this.move === 'reach' ? 0.25 + 0.75 * gently((t - 0.82) / 0.18) : 1 - gently(t / 0.18) * 0.75 - 0.25 * gently((t - 0.4) / 0.6);
    }
    const to = this.goal(drink);
    if (this.move === 'reach' || this.move === 'withdraw') this.copy(this.now, to);
    else {
      this.now.p.lerpVectors(this.from.p, to.p, this.move === 'drink' ? 1 : s);
      this.now.yaw = this.from.yaw + (to.yaw - this.from.yaw) * s;
      this.now.tilt = this.move === 'drink' ? to.tilt : this.from.tilt + (to.tilt - this.from.tilt) * s;
      // Up off the case before across it, and down on to it from above.
      if (this.move === 'lift') this.now.p.y += 0.07 * Math.sin(Math.PI * s);
      if (this.move === 'place') this.now.p.y += 0.07 * Math.sin(Math.PI * s);
      if (this.move === 'raise' || this.move === 'lower') this.now.p.z += 0.05 * Math.sin(Math.PI * s);
    }
    const mug = this.mugTurn(this.now);
    this.mug.position.copy(this.now.p);
    this.mug.quaternion.copy(mug);
    this.arm(this.now.p.clone().add(new THREE.Vector3(0, above, -back)), mug, weight);
    for (const f of this.fingers) f.bone.quaternion.slerp(f.grip, (f.joint ? curl : curl * 0.8));
    if (length && t >= 1) this.arrive();
  }

  private decide(dt: number, { talking, busy }: TeaMoment): void {
    this.time += dt;
    this.wantsCase = false;
    if (talking && (this.move === 'raise' || (this.move === 'drink' && this.time < SECONDS.drink * 0.6))) return this.start('lower');
    if (this.move !== 'free' && this.move !== 'hold') return;
    if (talking || busy) { this.wait = Math.max(this.wait, 1.2); return; }
    this.wait -= dt;
    if (this.wait > 0) return;
    if (this.move === 'free') {
      if (!this.table) return;
      if (this.caseInReach()) this.start('reach'); else this.wantsCase = true;
    } else if (this.table && this.sips >= 3) {
      if (this.caseInReach()) this.start('place'); else this.wantsCase = true;
    } else this.start('raise');
  }

  private start(move: Move): void { this.copy(this.from, this.now); this.move = move; this.time = 0; }

  private arrive(): void {
    const done = this.move;
    if (done === 'reach') { this.table!.visible = false; this.mug.visible = true; this.sips = 0; this.start('lift'); }
    else if (done === 'raise') this.start('drink');
    else if (done === 'drink') this.start('lower');
    else if (done === 'place') { this.settleOnCase(); this.start('withdraw'); }
    else if (done === 'withdraw') { this.move = 'free'; this.wait = 24; }
    else { if (done === 'lower') this.sips += 1; this.start('hold'); this.wait = done === 'lift' ? 1.4 : 6 + (this.sips * 2.7) % 5; }
  }

  /** Where the mug should be, in the space between his boots. */
  private goal(drink: number): Pose {
    if (this.move === 'reach' || this.move === 'place' || this.move === 'withdraw') return this.onCase();
    if (this.move === 'raise' || this.move === 'drink') {
      const tilt = 0.12 + 0.62 * clamp01((drink - 0.4) / 0.6), pose: Pose = { p: new THREE.Vector3(), yaw: -0.75, tilt };
      // The near side of the rim meets his lower lip, wherever his head has gone.
      const lip = this.model.worldToLocal(this.bones.head.localToWorld(LIP.clone()));
      return { ...pose, p: lip.sub(new THREE.Vector3(0, HEIGHT, -RADIUS).applyAxisAngle(X, -tilt)) };
    }
    const bob = (this.bones.hips.position.y - this.hipHeight) * 0.5;
    return { p: HOLD.p.clone().setY(HOLD.p.y + bob).setX(HOLD.p.x + this.bones.hips.position.x * 0.5), yaw: HOLD.yaw, tilt: 0 };
  }

  private onCase(): Pose {
    const at = this.table!, q = at.getWorldQuaternion(new THREE.Quaternion()).premultiply(this.model.getWorldQuaternion(new THREE.Quaternion()).invert());
    return { p: this.model.worldToLocal(at.getWorldPosition(new THREE.Vector3())), yaw: 2 * Math.atan2(q.y, q.w), tilt: 0 };
  }

  private caseInReach(): boolean { return this.onCase().p.distanceTo(REST) < 0.09; }

  private settleOnCase(): void { this.table!.visible = true; this.mug.visible = false; }

  private mugTurn(pose: Pose): THREE.Quaternion {
    return new THREE.Quaternion().setFromAxisAngle(X, -pose.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(FINGERS, pose.yaw));
  }

  private turn(bone: THREE.Object3D, pitch: number, yaw: number, roll: number): void {
    bone.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll)));
  }

  /** Bend the arm so that his hand is round the handle of a mug standing like this. */
  private arm(at: THREE.Vector3, mug: THREE.Quaternion, weight: number): void {
    const { upper, fore, twist, hand } = this.bones, whole = this.model.getWorldQuaternion(new THREE.Quaternion());
    const clip = [upper, fore, twist, hand].map((b) => b.quaternion.clone());
    const handTurn = whole.clone().multiply(mug).multiply(HAND_BACK);
    const size = this.model.getWorldScale(new THREE.Vector3()).x;
    const wrist = this.model.localToWorld(new THREE.Vector3(HANDLE, HEIGHT * 0.5, 0).applyQuaternion(mug).add(at)).sub(GRIP.clone().applyQuaternion(handTurn).multiplyScalar(size));
    const place = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3()), turn = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion());
    const shoulder = place(upper), elbow = place(fore), end = place(hand), foreBefore = turn(fore);
    const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(end), line = wrist.clone().sub(shoulder), d = Math.min(line.length(), (a + b) * 0.998);
    line.normalize();
    const pole = ELBOW.clone().applyQuaternion(whole); pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
    const newElbow = shoulder.clone().addScaledVector(line, along).addScaledVector(pole, out), newEnd = shoulder.clone().addScaledVector(line, d);
    const axis = end.clone().sub(shoulder).normalize(), was = elbow.clone().sub(shoulder); was.addScaledVector(axis, -was.dot(axis)).normalize();
    const wasSide = new THREE.Vector3().crossVectors(axis, was), nowSide = new THREE.Vector3().crossVectors(line, pole);
    aimBone(upper, elbow.clone().sub(shoulder), wasSide, newElbow.clone().sub(shoulder), nowSide, turn(upper));
    aimBone(fore, end.clone().sub(elbow), wasSide, newEnd.clone().sub(newElbow), nowSide, foreBefore);
    // Half of any turn of the wrist happens along the forearm, as it does in a real arm.
    const local = turn(twist).invert().multiply(handTurn), share = 2 * Math.atan2(local.y, local.w);
    twist.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(FINGERS, Math.atan2(Math.sin(share), Math.cos(share)) * 0.5));
    twist.updateMatrixWorld(true);
    turnBone(hand, handTurn);
    if (weight < 1) { [upper, fore, twist, hand].forEach((bone, i) => bone.quaternion.slerpQuaternions(clip[i], bone.quaternion.clone(), weight)); upper.updateMatrixWorld(true); }
  }

  private copy(to: Pose, from: Pose): void { to.p.copy(from.p); to.yaw = from.yaw; to.tilt = from.tilt; }
}
const X = new THREE.Vector3(1, 0, 0);
/** His lower lip, from his head joint, and which way his elbow hangs. */
const LIP = new THREE.Vector3(0, 0.062, 0.19), ELBOW = new THREE.Vector3(0.55, -1, -0.35);
/** Where the mug stands on the case built by buildJimCase, handle towards him. */
export const MUG_ON_CASE = { position: REST, yaw: -0.15 };
export const CASE_CENTRE = { x: CASE.x, z: CASE.z };
/** Now and then, not every shift. */
export const teaShift = (shift: number) => shift % 3 === 2;
