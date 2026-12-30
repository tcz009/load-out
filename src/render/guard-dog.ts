import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';

/** Made by scripts/crew-3d/dog.py. Every bone rests with no turn on it, nose along +Z, so a pose is plain angles. */
export const GUARD_DOG = 'assets/models/crew/dog-868cea30.glb';
export async function loadGuardDog(): Promise<T.Object3D | null> {
  try { return (await new GLTFLoader().loadAsync(PUBLIC_BASE_URL + GUARD_DOG)).scene; }
  catch (error) { console.warn('The guard dog is unavailable', error); return null; }
}

const LEGS = [['L', 1, true], ['R', -1, true], ['L', 1, false], ['R', -1, false]] as const;
/** When each leg goes, in the order of LEGS: back left, front left, back right, front right, how a dog walks. At a trot the corners go in pairs. */
const WALK = [0.25, 0.75, 0, 0.5], TROT = [0, 0.5, 0.5, 0];
const TWO = Math.PI * 2, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const clamp = T.MathUtils.clamp, ease = (u: number) => u * u * (3 - 2 * u), angle = (z: number, y: number) => Math.atan2(z, y);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How far the back tips up in a sit, and where the back paws tuck in to, in metres forward of where they stand. */
const SIT = { tip: 0.66, tuck: 0.2, seconds: 0.85 };

/** The last piece of the tail, and how high the middle of each piece must stay for its fur to clear the ground. */
const TIP = { z: -0.16, y: 0.015 }, TAIL_FLOOR = [0.115, 0.112, 0.09, 0.07];

/** From a paw's joint to the ball of it, which is what stays down when the heel comes up. */
export const BALL = { front: new T.Vector3(0, -0.084, 0.095), back: new T.Vector3(0, -0.0525, 0.076) } as const;
/** How far a shoulder blade slides on the ribs. */
const BLADE = 0.07;

interface Leg {
  bones: T.Bone[]; rest: T.Vector3[]; side: number; front: boolean;
  /** Where the paw is on the ground, in the world, and which way it points. */
  at: T.Vector3; from: T.Vector3; to: T.Vector3; yaw: number; yawFrom: number; yawTo: number; u: number; lift: number; seconds: number;
}

/**
 * The guard dog. Whoever owns it moves root about; the dog works out its own steps from that, and a paw that is down stays
 * exactly where it is. Set sit, watch and glad and it does the rest.
 */
export class GuardDog {
  readonly root = new T.Group();
  sit = false;
  /** A place in the world to look at. */
  watch: T.Vector3 | null = null;
  /** 0 to 1: how pleased it is, in the tail. */
  glad = 0;
  /** 0 to 1: out of breath. */
  pant = 0;
  private readonly bone = new Map<string, T.Bone>();
  private readonly rest = new Map<string, T.Vector3>();
  private readonly turn = new Map<string, T.Quaternion>();
  private readonly legs: Leg[];
  private readonly mesh: T.SkinnedMesh;
  private readonly last = new T.Vector3(); private lastYaw = 0;
  private seat = 0; private phase = 0; private speed = 0; private spin = 0; private time: number;
  private yaw = 0; private nod = 0; private tilt = 0; private wag = 0; private wagAt = 0; private blinkIn: number; private flickIn = 2.4; private flick = 0; private flickSide = 1; private cock = 0; private woof = 0; private puff = 0; private breath = 0;

  constructor(model: T.Object3D, seed = 1) {
    this.time = seed * 7.3; this.blinkIn = 1 + seed % 3; this.root.add(model); this.root.name = 'guard-dog';
    let mesh: T.SkinnedMesh | null = null;
    model.traverse((o) => { if (o instanceof T.Bone) this.bone.set(o.name.replace('.', ''), o); if (o instanceof T.SkinnedMesh) { mesh = o; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    if (!mesh || this.bone.size !== 25) throw new Error('Not the guard dog');
    this.mesh = mesh; this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert();
    for (const [n, b] of this.bone) this.rest.set(n, b.getWorldPosition(new T.Vector3()).applyMatrix4(inv));
    this.legs = LEGS.map(([s, side, front]) => { const names = (front ? ['fore', 'arm', 'hand'] : ['thigh', 'shin', 'hock', 'foot']).map((n) => n + s);
      return { bones: names.map((n) => this.bone.get(n)!), rest: names.map((n) => this.rest.get(n)!), side, front, at: new T.Vector3(), from: new T.Vector3(), to: new T.Vector3(), yaw: 0, yawFrom: 0, yawTo: 0, u: 1, lift: 0, seconds: 0.3 }; });
    this.place(0, 0, 0);
  }

  /** Put down somewhere new, all four paws under it. */
  place(x: number, z: number, heading: number): void {
    this.root.position.set(x, 0, z); this.root.rotation.set(0, heading, 0); this.last.set(x, 0, z); this.lastYaw = heading; this.speed = this.spin = 0;
    for (const leg of this.legs) { this.home(leg, leg.at); leg.u = 1; leg.lift = 0; leg.yaw = heading; }
    this.pose();
  }
  /** Straight to sitting or standing, for a scene that opens that way. */
  settle(sit = this.sit): void { this.sit = sit; this.seat = sit ? 1 : 0; for (const leg of this.legs) { this.home(leg, leg.at); leg.u = 1; leg.lift = 0; leg.yaw = this.root.rotation.y; } this.pose(); }
  /** One bark. There is no mouth to open in the model, so the head goes up and forward with it and the chest gives a heave. */
  bark(): void { this.woof = 1; }
  get barking(): number { return this.woof; }
  get sitting(): number { return this.seat; }
  get paws(): ReadonlyArray<{ at: T.Vector3; lift: number }> { return this.legs; }

  private paw(leg: Leg): T.Vector3 { return leg.rest[leg.rest.length - 1]; }
  /** Under the shoulder or the hip, or tucked in for a sit. */
  private home(leg: Leg, out: T.Vector3, ahead = 0): T.Vector3 {
    const p = this.paw(leg), h = this.root.rotation.y, x = p.x + (leg.front ? 0 : leg.side * 0.035 * this.seat), z = p.z + (leg.front ? 0 : SIT.tuck * ease(this.seat)) + ahead;
    return out.set(this.root.position.x + x * Math.cos(h) + z * Math.sin(h), 0, this.root.position.z - x * Math.sin(h) + z * Math.cos(h));
  }
  private step(leg: Leg, seconds: number): void { leg.from.copy(leg.at); leg.yawFrom = leg.yaw; leg.u = 0; leg.seconds = seconds; }

  update(dt: number): void {
    dt = Math.min(dt, 0.1); if (dt <= 0) return; this.time += dt;
    const p = this.root.position, h = this.root.rotation.y, dx = p.x - this.last.x, dz = p.z - this.last.z, dh = wrap(h - this.lastYaw);
    if (Math.hypot(dx, dz) > 1.2) { this.place(p.x, p.z, h); return; }
    const k = 1 - Math.exp(-dt * 10); this.speed += ((dx * Math.sin(h) + dz * Math.cos(h)) / dt - this.speed) * k; this.spin += (dh / dt - this.spin) * k; this.last.copy(p); this.lastYaw = h;
    const moving = Math.abs(this.speed) > 0.08 || Math.abs(this.spin) > 0.25;
    this.seat = clamp(this.seat + dt / SIT.seconds * (this.sit && !moving ? 1 : -1.25), 0, 1);
    const going = Math.max(Math.abs(this.speed), Math.abs(this.spin) * 0.45), trot = clamp((going - 1.5) / 0.4, 0, 1), beat = clamp(0.9 + going * 0.95, 1.1, 3.1), down = 0.62 - trot * 0.12, swing = (1 - down) / beat;
    if (moving) {
      const before = this.phase, most = Math.abs(this.speed) * down / beat * 0.62 + 0.035, sign = Math.sign(this.speed); this.phase = (this.phase + dt * beat) % 1;
      this.legs.forEach((leg, i) => {
        if (leg.u < 1) return; const at = WALK[i] + wrap((TROT[i] - WALK[i]) * TWO) / TWO * trot, a = (before - at + 2) % 1, b = (this.phase - at + 2) % 1, off = this.off(leg);
        const ahead = ((leg.at.x - leg.to.x) * Math.sin(h) + (leg.at.z - leg.to.z) * Math.cos(h)) * sign, turn = b < a && !(ahead > most * 0.6);
        // One left behind, setting off or in a tight turn, does not wait its turn, as long as the other one at that end is down.
        if (turn || (off > most && ahead <= 0.03 && (this.legs[i ^ 1].u >= 1 || off > most * 1.3))) this.step(leg, off > most * 1.15 ? swing * 0.8 : swing);
      });
    } else if (!this.legs.some((leg) => leg.u < 1)) {
      let worst: Leg | null = null, most = 0.035; for (const leg of this.legs) { const o = this.off(leg) + Math.abs(wrap(h - leg.yaw)) * 0.08; if (o > most) { most = o; worst = leg; } }
      if (worst) this.step(worst, 0.2);
    }
    const lead = moving ? this.speed * down / beat * 0.5 : 0;
    for (const leg of this.legs) if (leg.u < 1) {
      leg.u = Math.min(1, leg.u + dt / leg.seconds); const left = (1 - leg.u) * leg.seconds, e = ease(leg.u);
      this.home(leg, leg.to, lead); leg.to.x += this.speed * Math.sin(h) * left; leg.to.z += this.speed * Math.cos(h) * left; leg.yawTo = h + this.spin * left;
      leg.at.lerpVectors(leg.from, leg.to, e); leg.yaw = leg.yawFrom + wrap(leg.yawTo - leg.yawFrom) * e; leg.lift = Math.sin(Math.PI * Math.min(1, leg.u * 1.02)) * (0.045 + Math.min(0.05, going * 0.03)); if (leg.u >= 1) leg.lift = 0;
    }
    this.attend(dt); this.pose();
  }
  private off(leg: Leg): number { const q = this.home(leg, leg.to); return Math.hypot(q.x - leg.at.x, q.z - leg.at.z); }

  /** Eyes, ears and tail: the parts that make it look alive. */
  private attend(dt: number): void {
    let yaw = Math.sin(this.time * 0.31) * 0.28 + Math.sin(this.time * 0.13 + 1) * 0.2, nod = Math.sin(this.time * 0.23) * 0.05;
    if (this.watch) { const dx = this.watch.x - this.root.position.x, dz = this.watch.z - this.root.position.z, far = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - this.root.rotation.y); if (Math.abs(a) < 2.3 && far > 0.2) { yaw = clamp(a, -1.25, 1.25); nod = clamp(-Math.atan2(this.watch.y - 0.72, far), -0.5, 0.45); } }
    const k = 1 - Math.exp(-dt * 5); this.yaw += (yaw - this.yaw) * k; this.nod += (nod - this.nod) * k;
    this.cock -= dt; if (this.cock < -9 - 4 * Math.sin(this.time)) this.cock = 1.6; this.tilt += ((this.watch && this.cock > 0 ? 0.26 : 0) - this.tilt) * k;
    this.wag += (this.glad - this.wag) * (1 - Math.exp(-dt * 3)); this.wagAt += dt * (5 + this.wag * 11);
    this.woof = Math.max(0, this.woof - dt / 0.36); this.puff += (this.pant - this.puff) * (1 - Math.exp(-dt * 3)); this.breath += dt * (2.1 + this.puff * 24);
    this.flickIn -= dt; if (this.flickIn < 0) { this.flickIn = 2 + 3.5 * Math.abs(Math.sin(this.time * 3.7)); this.flick = 0.3; this.flickSide = Math.sin(this.time * 9) > 0 ? 1 : -1; } this.flick = Math.max(0, this.flick - dt);
    this.blinkIn -= dt; if (this.blinkIn < -0.17) this.blinkIn = 2.2 + 2.4 * Math.abs(Math.sin(this.time * 2.1));
    const shape = this.mesh.morphTargetDictionary?.blink; if (shape !== undefined && this.mesh.morphTargetInfluences) this.mesh.morphTargetInfluences[shape] = this.blinkIn < 0 ? Math.sin(Math.PI * clamp(-this.blinkIn / 0.17, 0, 1)) ** 0.6 : 0;
  }

  /** The way a bone faces, in the dog's own space. Its parent must have been given first. */
  private give(name: string, world: T.Quaternion): void {
    const b = this.bone.get(name)!, up = b.parent instanceof T.Bone ? this.turn.get(b.parent.name.replace('.', '')) : undefined;
    this.turn.set(name, world); b.quaternion.copy(world); if (up) b.quaternion.premultiply(up.clone().invert());
  }
  private pitch(a: number): T.Quaternion { return new T.Quaternion().setFromAxisAngle(X, a); }

  private pose(): void {
    const s = ease(this.seat), going = Math.min(1, Math.abs(this.speed) / 1.2), bob = Math.sin(this.phase * TWO * 2) * 0.008 * going, breath = Math.sin(this.breath) * (1 + this.puff * 0.8), woof = Math.sin(Math.PI * Math.sqrt(this.woof)), tip = -SIT.tip * s;
    // The shoulders stay over the front paws and the back end goes down behind them.
    const hips = this.bone.get('hips')!, rest = this.rest.get('hips')!, foreRest = this.legs[0].rest[0], rel = new T.Vector3(0, foreRest.y - rest.y, foreRest.z - rest.z), bent = rel.clone().applyAxisAngle(X, tip);
    hips.position.set(Math.sin(this.phase * TWO) * 0.008 * going, foreRest.y - bent.y + bob - 0.026 * going - 0.01 * s, foreRest.z - bent.z - 0.02 * s);
    this.give('hips', new T.Quaternion().setFromAxisAngle(Y, Math.sin(this.phase * TWO) * 0.05 * going - clamp(this.spin, -1.5, 1.5) * 0.09).multiply(this.pitch(tip * 1.08))); this.give('belly', this.pitch(tip)); this.give('chest', this.pitch(tip * 0.96));
    this.bone.get('chest')!.scale.set(1 + breath * 0.006 + woof * 0.02, 1 + breath * 0.004 + woof * 0.015, 1);
    const y = (a: number) => new T.Quaternion().setFromAxisAngle(Y, a), sway = -Math.sin(this.phase * TWO * 2) * 0.03 * going;
    this.give('neck', y(this.yaw * 0.42).multiply(this.pitch(-0.1 * s + this.nod * 0.35 + 0.16 * going + woof * 0.12)));
    this.give('head', y(this.yaw).multiply(this.pitch(this.nod + sway + 0.04 * s - woof * 0.24 + breath * this.puff * 0.012)).multiply(new T.Quaternion().setFromAxisAngle(Z, this.tilt)));
    const head = this.turn.get('head')!, fl = this.flick > 0 ? Math.sin(this.flick / 0.3 * TWO * 1.5) * 0.28 : 0;
    for (const [n, sd] of [['earL', 1], ['earR', -1]] as const) this.give(n, head.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.1 * this.wag * (1 - s * 0.5) + (this.flickSide === sd ? fl : 0), 0, -sd * 0.06 * this.wag))));
    // Sitting, the tail lies out along the ground. Pleased and on its feet, it comes up.
    const rise = this.wag * (1 - s), pitches = [0.3 * s + 0.34 * rise + 0.06 * going, 0.5 * s + 0.5 * rise, 0.4 * s + 0.42 * rise, 0.3 * rise];
    this.root.updateMatrixWorld(true); let high = this.root.worldToLocal(this.bone.get('tail1')!.getWorldPosition(new T.Vector3())).y;
    for (let i = 0; i < 4; i++) {
      const n = `tail${i + 1}`, a = this.rest.get(n)!, b = i < 3 ? this.rest.get(`tail${i + 2}`)! : null, dz = b ? b.z - a.z : TIP.z, dy = b ? b.y - a.y : TIP.y, long = Math.hypot(dz, dy), d = wrap(angle(dz, dy));
      // Never through the ground: a piece that would go under lies along it instead.
      let way = d + pitches[i]; const floor = TAIL_FLOOR[i], least = clamp((floor - high) / long, -1, 1); if (Math.cos(way) < least) way = -Math.acos(least); high += Math.cos(way) * long;
      const axis = new T.Vector3(0, Math.sin(d), -Math.cos(d)).normalize(), swing = Math.sin(this.wagAt - i * 0.7) * (0.05 + this.wag * (0.34 + i * 0.1)) * (1 - s * 0.25) + Math.sin(this.phase * TWO - i * 0.6) * 0.07 * going;
      // Lying down it sweeps the ground; hanging, it swings.
      this.give(n, new T.Quaternion().setFromAxisAngle(Y, swing * s).multiply(this.pitch(way - d)).multiply(new T.Quaternion().setFromAxisAngle(axis, swing * (1 - s))));
    }
    this.root.updateMatrixWorld(true); for (const leg of this.legs) this.reach(leg, s);
  }

  /** Puts the paw where it belongs: two bones reach, and the ones below keep their own angle. */
  private reach(leg: Leg, s: number): void {
    const [a0, b0, c0] = leg.rest, paw0 = this.paw(leg), h = this.root.rotation.y, wx = leg.at.x - this.root.position.x, wz = leg.at.z - this.root.position.z, up = clamp(leg.lift / 0.09, 0, 1);
    const flatPaw = new T.Vector3(wx * Math.cos(h) - wz * Math.sin(h), paw0.y + leg.lift, wx * Math.sin(h) + wz * Math.cos(h)), ball = leg.front ? BALL.front : BALL.back;
    if (leg.front) { // the shoulder blade goes with the leg
      const blade = leg.bones[0], chest = this.rest.get('chest')!; blade.position.set(a0.x - chest.x, a0.y - chest.y, a0.z - chest.z + clamp((flatPaw.z - paw0.z) * 0.42, -BLADE, BLADE)); this.root.updateMatrixWorld(true);
    }
    const top = leg.bones[0].getWorldPosition(new T.Vector3()); this.root.worldToLocal(top);
    const l1 = Math.hypot(b0.z - a0.z, b0.y - a0.y), l2 = Math.hypot(c0.z - b0.z, c0.y - b0.y); let toe = leg.u < 1 ? Math.sin(leg.u * Math.PI) * 0.75 * (1 - leg.u * 0.6) * Math.min(1, up * 2) : 0, hock = 0, roll = 0, dz = 0, y = 0;
    const turnPaw = wrap(leg.yaw - h);
    // Out of reach with the paw flat, the heel comes up and it rolls on to its toes.
    for (let i = 0; i < 24; i++) {
      const paw = flatPaw.clone().add(ball.clone().applyAxisAngle(Y, turnPaw)).sub(ball.clone().applyAxisAngle(X, toe).applyAxisAngle(Y, turnPaw)); let end = paw;
      if (!leg.front) { // the hock leans with the leg, and lies flat on the ground in a sit
        const back = clamp((paw0.z - paw.z) * 1.4, -0.35, 0.5) * (1 - s), rest = angle(c0.z - paw0.z, c0.y - paw0.y), a = T.MathUtils.lerp(rest + back + up * 0.35, -1.42, s), len = Math.hypot(c0.z - paw0.z, c0.y - paw0.y); end = new T.Vector3(paw.x, paw.y + Math.cos(a) * len, paw.z + Math.sin(a) * len); hock = a - rest;
      }
      const dx = end.x - top.x - (c0.x - a0.x), dy = end.y - top.y; dz = end.z - top.z; roll = Math.atan2(dx, -dy); y = -Math.hypot(dx, dy);
      if (Math.hypot(dz, y) < l1 + l2 - 0.002 || toe > 1.1) break; toe += 0.05;
    }
    const d = clamp(Math.hypot(dz, y), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.0015), line = angle(dz, y), open = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    // Elbows bend back, knees bend forward.
    const first = line + (leg.front ? open : -open), kz = Math.sin(first) * l1, ky = Math.cos(first) * l1, second = angle(Math.sin(line) * d - kz, Math.cos(line) * d - ky), r = new T.Quaternion().setFromAxisAngle(Z, roll);
    const names = leg.bones.map((b) => b.name.replace('.', '')), flat = new T.Quaternion().setFromAxisAngle(Y, turnPaw).multiply(this.pitch(toe));
    this.give(names[0], r.clone().multiply(this.pitch(first - angle(b0.z - a0.z, b0.y - a0.y)))); this.give(names[1], r.clone().multiply(this.pitch(second - angle(c0.z - b0.z, c0.y - b0.y))));
    if (!leg.front) this.give(names[2], this.pitch(hock)); this.give(names[names.length - 1], flat);
  }

  dispose(): void { this.root.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); for (const m of [this.mesh.material].flat() as T.MeshStandardMaterial[]) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } }
}
