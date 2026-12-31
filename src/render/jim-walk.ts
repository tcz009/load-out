import * as THREE from 'three';
import { SAMPLES, SIDES, STOP_FROM, STOP_TO, STRIDES, TOE_OFF, WALK_STEP, clearance, soleBottom, type FootGait, type JimGait, type Side } from './jim-gait';

/**
 * Jim's walk. A clip of walking on the spot can neither start, stop nor turn without his boots skating. Here every
 * footfall is planned first: a boot stays exactly where it lands and rolls over its own sole, the body travels over
 * it, and the recorded walk (jim-gait.ts) moves the hips, back, arms and head.
 */
export type { Side, JimGait } from './jim-gait';
/** One step each way. */
export const STEP_SECONDS = 1.0667 / 2;
const TURN_STEPS = 2.6;
/** Middle of a boot's time on the ground, when it is flat. */
const FLAT = 0.27;
/** His first boot leaves this far into the first step, once his weight is on the other. */
const FIRST_LIFT = 0.3;
/** How much heel and toe: a gentler push into the first step, nearly flat as he closes his boots. */
const FIRST_PUSH = 0.55, LAST_PUSH = 0.85, LAST_HEEL = 0.35;
const WEIGHT_SHIFT = 0.028;
/** Turning where he stands: how far round each step takes him, and how little of a stride's swing that needs. */
const TURN_PER_STEP = 0.75, TURN_SWING = 0.3, TURN_ROLL = 0.3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Plant { u: number; x: number; z: number; yaw: number; heel: number; push: number }
export interface FootTarget { at: THREE.Vector3; turn: THREE.Quaternion; toe: THREE.Quaternion; planted: boolean }
const blank = (): FootTarget => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), toe: new THREE.Quaternion(), planted: true });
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
  /** Blend from standing into the walk's own hips, chest and arms. */
  weight = 0;
  /** Position in the walking clip, 0 to 1. */
  phase = 0;
  /** Blend into the recorded stop, his place in it, and the boot that closes. */
  stopping = 0;
  stopPhase = 0;
  readonly last: Side;
  /** Head turn from the body: to where he is heading, then early to the player as he arrives. */
  look = 0;
  readonly feet: Record<Side, FootTarget>;
  private readonly plants: Record<Side, Plant[]>;
  private readonly curve: { x: number; z: number; s: number }[];
  /** Set when he only turns round on his spot. */
  private readonly turning: number | null;
  private readonly length: number;
  private readonly pace: number;
  private readonly first: Side;
  private time = 0;
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly q = new THREE.Quaternion();
  private readonly r = new THREE.Quaternion();
  private readonly p = new THREE.Quaternion();
  private readonly a = blank(); private readonly b = blank(); private readonly c = blank(); private readonly d = blank();

  constructor(private readonly gait: JimGait, private readonly from: WalkEnd, private readonly to: WalkEnd, private readonly groundY: number, private readonly scale: number, path = walkPath(from, to)) {
    this.curve = path;
    const s = this.curve[this.curve.length - 1].s, round = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    this.turning = Math.hypot(to.x - from.x, to.z - from.z) < 0.02 * scale ? round : null;
    this.steps = this.turning === null ? Math.max(3, Math.round(s / (WALK_STEP * scale)) + 1) : Math.max(2, Math.ceil(Math.abs(round) / TURN_PER_STEP) + 1);
    this.length = this.turning === null ? s : WALK_STEP * scale * (this.steps - 1);
    this.pace = this.length / (this.steps - 1);
    this.seconds = (this.steps - 1 + STOP_TO) * STEP_SECONDS;
    // Lead with the boot on the side he turns to, so his legs never cross.
    const bearing = this.turning ?? Math.atan2(to.x - from.x, to.z - from.z) - from.yaw;
    this.first = Math.sin(bearing) >= 0 ? 'L' : 'R';
    this.last = this.steps % 2 === 1 ? this.first : this.other(this.first);
    this.plants = { L: [this.plant('L', 0, true)], R: [this.plant('R', 0, true)] };
    this.plants[this.first][0].push = FIRST_PUSH;
    for (let i = 1; i <= this.steps; i += 1) {
      const side = i % 2 === 1 ? this.first : this.other(this.first);
      const plant = this.plant(side, Math.min(this.length, i * this.pace), i >= this.steps - 1);
      this.plants[side].push({ ...plant, u: i, heel: i === this.steps ? LAST_HEEL : 1, push: i === this.steps - 2 ? LAST_PUSH : 1 });
    }
    this.feet = { L: blank(), R: blank() };
    if (this.turning !== null) for (const side of SIDES) for (const p of this.plants[side]) { p.heel *= TURN_ROLL; p.push *= TURN_ROLL; }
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
    if (this.turning !== null) return { x: this.from.x, z: this.from.z, yaw: this.from.yaw + this.turning * (d / this.length) };
    let i = 1;
    while (i < this.curve.length - 1 && this.curve[i].s < d) i += 1;
    const a = this.curve[i - 1], b = this.curve[i], t = (d - a.s) / Math.max(1e-9, b.s - a.s);
    // The turn leads the step: most of it early in his first steps and late in his last, so he never lunges sideways.
    const point = (k: number) => { const j = Math.min(this.curve.length - 1, Math.max(0, i + k)), p = this.curve[Math.max(0, j - 1)], q = this.curve[j]; return { x: mix(p.x, q.x, t), z: mix(p.z, q.z, t) }; };
    const before = point(-6), after = point(6);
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
    return { u: 0, heel: 0, push: 1, x: c.x + x * cos + z * sin, z: c.z - x * sin + z * cos, yaw: c.yaw };
  }

  /** Distance covered: gathers over the first step, holds one speed, and gives it up as the recorded man did. */
  private distance(u: number): number {
    const k = u - (this.steps - 1), even = this.pace * (u - 0.5);
    if (u <= 1) { const t = clamp01(u); return this.pace * (t * t * t - (t * t * t * t) / 2); }
    if (k <= STOP_FROM) return even;
    const left = this.gait.arrive, at = clamp01((k - STOP_FROM) / (STOP_TO - STOP_FROM)) * (left.length - 1), i = Math.min(left.length - 2, Math.floor(at));
    return mix(even, this.length - this.pace * mix(left[i], left[i + 1], at - i), smooth((k - STOP_FROM) / 0.5));
  }

  private sample(dt = 0): void {
    const u = this.time / STEP_SECONDS, n = this.steps, k = u - (n - 1);
    const stop = smooth((k - STOP_FROM) / 0.5), swing = this.turning === null ? 1 : TURN_SWING;
    this.weight = smooth(u / 0.9) * (1 - stop) * swing;
    this.stopping = stop * swing * (1 - smooth((k - 1.3) / (STOP_TO - 1.3)));
    this.stopPhase = clamp01((k - STOP_FROM) / (STOP_TO - STOP_FROM));
    this.phase = THREE.MathUtils.euclideanModulo((u - 1) / 2 + (this.first === 'L' ? 0 : 0.5), STRIDES) / STRIDES;
    const c = this.along(this.distance(u)), back = this.gait.lean * this.scale * this.weight;
    // Before a boot can leave the ground his weight goes over the other one.
    const over = WEIGHT_SHIFT * this.scale * smooth(u / 0.4) * (1 - smooth((u - 0.45) / 0.6)) * (this.first === 'L' ? -1 : 1);
    this.body.x = c.x - Math.sin(c.yaw) * back + Math.cos(c.yaw) * over;
    this.body.z = c.z - Math.cos(c.yaw) * back - Math.sin(c.yaw) * over;
    this.body.yaw = c.yaw;
    const goal = u < n - 2.2 ? this.along(this.distance(u + 1.4)).yaw : this.to.yaw;
    const glance = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(goal - c.yaw), Math.cos(goal - c.yaw))));
    this.look += (glance - this.look) * (1 - Math.exp(-7 * dt));
    for (const side of SIDES) this.foot(side, u);
  }

  private foot(side: Side, u: number): void {
    const plants = this.plants[side], g = this.gait[side], out = this.feet[side];
    let i = 0;
    while (i < plants.length - 1 && plants[i + 1].u <= u) i += 1;
    const here = plants[i], next = plants[i + 1] as Plant | undefined;
    const leads = i === 0 && side === this.first;
    // On the ground he rolls along the recorded sole; a gentler step only goes part of the way along it.
    const leaves = leads ? FIRST_LIFT : here.u + 2 * TOE_OFF;
    const c = leads ? FLAT + (TOE_OFF - FLAT) * smooth(u / FIRST_LIFT) : (u - here.u) / 2;
    const rolled = c < FLAT ? FLAT + (c - FLAT) * here.heel : next ? FLAT + (Math.min(c, TOE_OFF) - FLAT) * here.push : FLAT;
    out.planted = !next || u <= leaves;
    if (out.planted) {
      const z = this.pose(g, rolled, out);
      this.stand(out, here.x, here.z, here.yaw, z, g);
      return;
    }
    // In the air he follows the recorded swing, joined to however he left the ground and will meet it again.
    // The first one waits for a body that is still gathering speed.
    const t = clamp01((u - leaves) / (next!.u - leaves)) ** (leads ? 1.2 : 1);
    const from = this.pose(g, rolled, this.a), to = this.pose(g, FLAT - FLAT * next!.heel, this.b);
    this.pose(g, TOE_OFF, this.c); this.pose(g, 1, this.d);
    this.pose(g, TOE_OFF + (1 - TOE_OFF) * t, out);
    out.at.y += (this.a.at.y - this.c.at.y) * (1 - smooth(t)) + (this.b.at.y - this.d.at.y) * smooth(t);
    for (const key of ['turn', 'toe'] as const) {
      this.q.copy(this.a[key]).multiply(this.r.copy(this.c[key]).invert()).slerp(this.r.identity(), smooth(t));
      out[key].premultiply(this.q);
      this.q.identity().slerp(this.r.copy(this.b[key]).multiply(this.p.copy(this.d[key]).invert()), smooth(t));
      out[key].premultiply(this.q);
    }
    const swing = this.swing(g, TOE_OFF + (1 - TOE_OFF) * t), turn = smooth(swing);
    const yaw = here.yaw + Math.atan2(Math.sin(next!.yaw - here.yaw), Math.cos(next!.yaw - here.yaw)) * turn;
    const x0 = here.x + Math.sin(here.yaw) * from * this.scale, z0 = here.z + Math.cos(here.yaw) * from * this.scale;
    const x1 = next!.x + Math.sin(next!.yaw) * to * this.scale, z1 = next!.z + Math.cos(next!.yaw) * to * this.scale;
    this.stand(out, mix(x0, x1, swing), mix(z0, z1, swing), yaw, 0, g, clearance(t) * 0.5);
  }

  private swing(g: FootGait, c: number): number {
    const k = clamp01(c) * SAMPLES, lo = Math.min(SAMPLES - 1, Math.floor(k));
    return mix(g.swing[lo], g.swing[lo + 1], k - lo);
  }

  /** The recorded boot at one point of its cycle, over a flat boot at the origin. Returns how far along the ankle is. */
  private pose(g: FootGait, c: number, out: FootTarget): number {
    const k = clamp01(c) * SAMPLES, lo = Math.min(SAMPLES - 1, Math.floor(k)), f = k - lo, a = g.cycle[lo], b = g.cycle[lo + 1];
    out.at.set(0, mix(a.at.y, b.at.y, f), 0);
    out.turn.copy(a.turn).slerp(b.turn, f);
    out.toe.copy(a.toe).slerp(b.toe, f);
    return mix(a.at.z, b.at.z, f);
  }

  /** Put a posed boot down at a place, facing a way, with its sole on the ground or above it, never through it. */
  private stand(out: FootTarget, x: number, z: number, yaw: number, along: number, g: FootGait, room = 0): void {
    out.turn.multiply(g.stand.turn);
    const low = -soleBottom(g.sole, out.turn, this.r.copy(out.turn).multiply(out.toe));
    const free = g.flat.at.y + out.at.y, under = low + room;
    const y = out.planted ? low : (free + under + Math.sqrt((free - under) ** 2 + room * room)) / 2;
    out.at.set(x + Math.sin(yaw) * along * this.scale, this.groundY + y * this.scale, z + Math.cos(yaw) * along * this.scale);
    out.turn.premultiply(this.q.setFromAxisAngle(this.up, yaw));
  }
}

/** Bends both legs so each boot meets its planned place. Works on the pose the clips have just made. */
export class JimLegs {
  private readonly hips: THREE.Object3D;
  private readonly bones: Record<Side, [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D]>;
  private readonly rest: { bone: THREE.Object3D; q: THREE.Quaternion }[];
  private readonly hipRest = new THREE.Vector3();
  private held = false;
  /** How far the hips are down at the moment. */
  sunk = 0;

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

  /** For when something other than his own two feet decides where his hips are. */
  under(moveHips: () => void, feet: () => Record<Side, FootTarget>): void {
    this.keep();
    moveHips();
    this.model.updateWorldMatrix(true, true);
    const targets = feet();
    for (const side of SIDES) this.leg(side, targets[side]);
  }

  private keep(): void {
    for (const r of this.rest) r.q.copy(r.bone.quaternion);
    this.hipRest.copy(this.hips.position);
    this.held = true;
  }

  place(feet: Record<Side, FootTarget>, dt: number): void {
    this.keep();
    this.model.updateWorldMatrix(true, true);
    // Sink the hips a touch when a long step would otherwise pull a leg dead straight.
    let drop = 0;
    for (const side of SIDES) {
      const [thigh, shin, foot] = this.bones[side];
      const hip = thigh.getWorldPosition(new THREE.Vector3()), knee = shin.getWorldPosition(new THREE.Vector3()), ankle = foot.getWorldPosition(new THREE.Vector3());
      const reach = (hip.distanceTo(knee) + knee.distanceTo(ankle)) * 0.997, t = feet[side].at, flat = Math.hypot(t.x - hip.x, t.z - hip.z);
      // It begins gently as the leg nears its full length, the more so the further he reaches.
      const short = hip.y - t.y - Math.sqrt(Math.max(0, reach * reach - flat * flat)), soft = flat * 0.06;
      drop = Math.max(drop, (short + Math.sqrt(short * short + soft * soft)) / 2);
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
    aimBone(thigh, knee.clone().sub(hip), oldSide, newKnee.clone().sub(hip), newSide, thigh.getWorldQuaternion(new THREE.Quaternion()));
    aimBone(shin, ankle.clone().sub(knee), oldSide, newAnkle.clone().sub(newKnee), newSide, shinBefore);
    turnBone(foot, target.turn);
    toe.quaternion.copy(target.toe);
    toe.updateMatrixWorld(true);
  }
}

/** Turn a bone so that what pointed one way, with its joint facing one side, now points another. */
export function aimBone(bone: THREE.Object3D, was: THREE.Vector3, wasSide: THREE.Vector3, now: THREE.Vector3, nowSide: THREE.Vector3, before: THREE.Quaternion): void {
  const frame = (dir: THREE.Vector3, sideways: THREE.Vector3) => {
    const y = dir.clone().normalize(), x = sideways.clone().addScaledVector(y, -sideways.dot(y)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
  };
  turnBone(bone, frame(now, nowSide).multiply(frame(was, wasSide).invert()).multiply(before));
}

export function turnBone(bone: THREE.Object3D, world: THREE.Quaternion): void {
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
