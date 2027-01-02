import * as T from 'three';

/**
 * How anybody on the crew gets about and handles kit, for jobs that move a working figure by hand. A body never turns or
 * jumps in a single frame: people curve in, slow down, stop facing their work, and their hands travel to what they hold.
 * Every job that puts a 3D person on a figure (crew-cast.ts) should walk and pose it with these two.
 */
export interface StepPoint { x: number; z: number }
export interface StepFrame { x: number; z: number; yaw: number; /** Metres covered. */ gone: number; moving: boolean }
export interface WalkPlan { seconds: number; length: number; at(time: number): StepFrame }

/** Metres, seconds and radians. `spin` is turning on the spot, `turn` turning while on the move. */
export const STEPS = { pace: 1.55, laden: 1.35, start: 3.2, stop: 2.1, turn: 2.4, spin: 2.2, swing: 16, ahead: 0.35, curve: 1.1, askew: 1.05, setOff: 0.5 } as const;
const near = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from)), clamp = T.MathUtils.clamp;
const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** The whole walk worked out first: it stays on the route, and ends at rest, facing `endYaw` if there is work to face. */
export function planWalk(route: readonly StepPoint[], startYaw: number, endYaw: number | null = null, top: number = STEPS.pace): WalkPlan {
  const DT = 1 / 60, legs = route.slice(1).map((p, i) => ({ from: route[i], to: p, long: Math.hypot(p.x - route[i].x, p.z - route[i].z) })).filter((l) => l.long > 1e-6), length = legs.reduce((n, l) => n + l.long, 0);
  const point = (s: number): StepPoint => { let left = clamp(s, 0, length); for (const l of legs) { if (left <= l.long) return { x: l.from.x + ((l.to.x - l.from.x) * left) / l.long, z: l.from.z + ((l.to.z - l.from.z) * left) / l.long }; left -= l.long; } return route[route.length - 1]; };
  const last = legs.at(-1), arrive = last ? Math.atan2(last.to.x - last.from.x, last.to.z - last.from.z) : startYaw, end = endYaw ?? (last ? arrive : startYaw), frames: StepFrame[] = [];
  let s = 0, v = 0, yaw = startYaw, w = 0; frames.push({ ...point(0), yaw, gone: 0, moving: false });
  while (frames.length < 60 * 240 && (length - s > 1e-4 || Math.abs(near(yaw, end)) > 1e-3 || Math.abs(w) > 0.01)) {
    const left = length - s; let want = end;
    if (left > 1e-4) {
      const here = point(s), there = point(s + STEPS.ahead); want = left > 0.02 && Math.hypot(there.x - here.x, there.z - here.z) > 1e-4 ? Math.atan2(there.x - here.x, there.z - here.z) : arrive;
      // Coming up to the work they turn to face it, as far as a walk allows; anything more waits until they have stopped.
      want += clamp(near(want, end), -0.7, 0.7) * ease(1 - left / STEPS.curve);
    }
    const off = near(yaw, want), most = v > 0.3 ? STEPS.turn : STEPS.spin, aim = clamp(Math.sign(off) * Math.min(Math.abs(off) * 7, Math.sqrt(2 * STEPS.swing * 0.55 * Math.abs(off))), -most, most);
    w += clamp(aim - w, -STEPS.swing * DT, STEPS.swing * DT); const step = Math.abs(off) < 2e-3 && Math.abs(w) < 0.12 ? off : w * DT; if (step === off) w = 0; yaw += step;
    // They turn most of the way before setting off; once going, only a sharp corner stops them.
    const pace = Math.abs(off) > (v < 0.05 ? STEPS.setOff : STEPS.askew) ? 0 : top * (1 - 0.55 * (Math.abs(off) / STEPS.askew)), brake = Math.max(0.1, Math.sqrt(2 * STEPS.stop * Math.max(0, left)));
    v = left > 1e-4 ? Math.min(v + clamp(pace - v, -STEPS.stop * 2 * DT, STEPS.start * DT), brake) : 0; s = Math.min(length, s + v * DT); if (length - s < 1e-4) s = length;
    frames.push({ ...point(s), yaw, gone: s, moving: v > 0.12 && s < length });
  }
  const finish = frames[frames.length - 1]; finish.yaw = yaw + near(yaw, end); finish.moving = false; if (route.length) Object.assign(finish, point(length));
  return { length, seconds: (frames.length - 1) * DT, at(time) {
    const f = clamp(time / DT, 0, frames.length - 1), a = frames[Math.floor(f)], b = frames[Math.min(frames.length - 1, Math.floor(f) + 1)], k = f - Math.floor(f);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + (b.yaw - a.yaw) * k, gone: a.gone + (b.gone - a.gone) * k, moving: b.moving };
  } };
}

/**
 * A load in both hands, the way people really walk with one: elbows bent and tucked in, palms round it, and the load tipped
 * back against the chest so its foot swings clear of the knees. `below` is how much of it hangs under the hands.
 */
export const CARRY = { /** Wrists either side of the middle of the load. */ wide: 0.12, /** From the wrists to the middle of the load. */ palm: 0.1, z: 0.35, least: 1.02, foot: 0.42, /** How far its foot is pushed out past the hands, and the most it leans for that. */ out: 0.2, tilt: 0.4, back: 0.09 } as const;
export interface Hold { y: number; z: number; tilt: number }
export const carryOf = (below: number): Hold => { const tilt = Math.min(CARRY.tilt, Math.asin(Math.min(1, CARRY.out / Math.max(0.01, below)))); return { y: Math.max(CARRY.least, CARRY.foot + Math.cos(tilt) * below), z: CARRY.z, tilt }; };
/** Where the wrists go for a load whose middle is at x, y, z. */
export const wristsOn = (x: number, y: number, z: number): [right: T.Vector3, left: T.Vector3] => [new T.Vector3(x - CARRY.wide, y, z - CARRY.palm), new T.Vector3(x + CARRY.wide, y, z - CARRY.palm)];

type Posed = { pose(phase: number, walking: boolean, crouch: number, reach: number, grip?: number, extra?: { hands?: readonly T.Vector3[]; back?: number }): void };
/** Seconds hands and knees take from one kind of work to the next. */
export const REACH_SECONDS = 0.45;

/** What a figure's hands and knees are doing. Ask for a pose as often as you like; it is reached smoothly, never jumped to. */
export class CrewPose {
  private readonly now = { crouch: 0, reach: 0, back: 0, right: new T.Vector3(-0.12, 1.1, 0.25), left: new T.Vector3(0.12, 1.1, 0.25) };
  private readonly from = { crouch: 0, reach: 0, back: 0, right: new T.Vector3(), left: new T.Vector3() };
  private readonly to = { crouch: 0, reach: 0, back: 0, right: new T.Vector3(-0.12, 1.1, 0.25), left: new T.Vector3(0.12, 1.1, 0.25) };
  private name = 'free'; private part = 1; private phase = 0; private walking = false;
  constructor(private readonly actor: Posed) {}

  /** `name` says when the work changes; the same name with moving hands is followed exactly once they are there. */
  ask(name: string, crouch: number, hands: readonly [right: T.Vector3, left: T.Vector3] | null, phase = 0, walking = false, back = 0): void {
    if (name !== this.name) { const f = this.from, n = this.now; f.crouch = n.crouch; f.reach = n.reach; f.back = n.back; f.right.copy(n.right); f.left.copy(n.left); this.name = name; this.part = 0; }
    this.to.crouch = crouch; this.to.back = back; this.to.reach = hands ? 1 : 0; this.phase = phase; this.walking = walking;
    if (hands) { this.to.right.copy(hands[0]); this.to.left.copy(hands[1]); } else { this.to.right.copy(this.from.right); this.to.left.copy(this.from.left); }
    // Empty hands start from wherever they hang, so only the reach grows.
    if (hands && this.from.reach < 0.02) { this.from.right.copy(hands[0]); this.from.left.copy(hands[1]); }
  }
  /** Once a frame, before anything reads the figure. */
  update(dt: number): void {
    this.part = Math.min(1, this.part + dt / REACH_SECONDS); const k = ease(this.part), n = this.now, f = this.from, t = this.to;
    n.crouch = f.crouch + (t.crouch - f.crouch) * k; n.reach = f.reach + (t.reach - f.reach) * k; n.back = f.back + (t.back - f.back) * k; n.right.lerpVectors(f.right, t.right, k); n.left.lerpVectors(f.left, t.left, k);
    this.actor.pose(this.phase, this.walking, n.crouch, n.reach, (n.right.y + n.left.y) / 2, { hands: [n.right, n.left], back: n.back });
  }
  /** Middle of what both hands are round, in the figure's own space. */
  between(out: T.Vector3): T.Vector3 { out.addVectors(this.now.right, this.now.left).multiplyScalar(0.5); out.z += CARRY.palm; return out; }
  /** The same, where the hands of the finished person have really got to: bending down takes a back longer than the hands are given, and for a moment they are up to 5 cm short. Ask once the person has been posed for this picture. */
  inHands(root: T.Object3D, skin: { fist(side: 'L' | 'R', out: T.Vector3): T.Vector3 } | null | undefined, out: T.Vector3): T.Vector3 {
    this.between(out); if (!skin) return out; root.updateWorldMatrix(true, false);
    const late = root.worldToLocal(skin.fist('R', new T.Vector3()).add(skin.fist('L', new T.Vector3())).multiplyScalar(0.5)).sub(this.now.right.clone().add(this.now.left).multiplyScalar(0.5)); return out.add(late.clampLength(0, 0.08));
  }
}

/** Seconds of putting kit down: lower it, let go, lift the rest of the stack clear, step back. */
export const PUT = { lower: 0.8, let: 0.18, lift: 0.6, back: 0.65 } as const;
export interface PutFrame { /** Height of the hands and how far in front they are. */ y: number; z: number; crouch: number; /** Metres stepped back. */ back: number; released: boolean; /** 0 to 1: the kit turns square to its mark as it goes down. */ square: number; /** How far it leans back towards them. */ tilt: number }
/** One thing, or the bottom one of a stack, set down in front. `down` is the grip with it standing on the ground, `clear` how high the rest must go to come off it (0 when nothing is left), `after` how the rest is carried on. They always step back, or they would be standing against it with no way round. */
export function putDown(time: number, carry: Hold, reach: number, down: number, clear: number, stepBack = 0.36, after: Hold = carry): PutFrame {
  const a = ease(time / PUT.lower), b = PUT.lower + PUT.let, up = ease((time - b) / PUT.lift), back = ease((time - b - PUT.lift) / PUT.back), home = clear ? ease((time - b - PUT.lift - PUT.back * 0.62) / 0.5) : 0, low = clamp(0.08 + (carry.y - down) * 1.05, 0.1, 0.7), mix = (p: number, q: number, k: number) => p + (q - p) * k;
  const top = clear || Math.min(carry.y, down + 0.18);
  return { y: mix(mix(mix(carry.y, down, a), top, up), after.y, home), z: mix(mix(carry.z, reach, ease(time / (PUT.lower * 0.8))), after.z, back), crouch: mix(mix(0.05, low, a), 0.05, up), back: back * stepBack, released: time >= PUT.lower + PUT.let * 0.6, square: mix(a, 0, home), tilt: mix(mix(carry.tilt, 0, a), after.tilt, home) };
}
/** When their hands are off the last thing set down. Packing away is this backwards, and there they need the time to get down to it before it moves. */
export const handsOff = (time: number, up: boolean): boolean => time > PUT.lower + PUT.let + (up ? REACH_SECONDS : 0);
export const putSeconds = (rest: boolean): number => PUT.lower + PUT.let + PUT.lift + PUT.back + (rest ? 0.28 : 0);

/** Picking up from a rack or cage: hands go to it, take hold, and bring it to the carry. */
export const TAKE = { reach: 0.5, hold: 0.12, lift: 0.8 } as const;
export const takeSeconds = TAKE.reach + TAKE.hold + TAKE.lift;
export function pickUp(time: number, from: { x: number; y: number; z: number }, carry: Hold): { x: number; y: number; z: number; tilt: number; held: boolean } {
  const k = ease((time - TAKE.reach - TAKE.hold) / TAKE.lift), z = ease((time - TAKE.reach - TAKE.hold - 0.12) / (TAKE.lift - 0.12));
  return { x: from.x * (1 - z), y: from.y + (carry.y - from.y) * k + 0.07 * Math.sin(Math.PI * k), z: from.z + (carry.z - from.z) * z, tilt: carry.tilt * z, held: time >= TAKE.reach };
}
