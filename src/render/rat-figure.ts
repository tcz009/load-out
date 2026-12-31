import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';

/** Made by scripts/crew-3d/rat.py. Every bone rests with no turn on it, nose along +Z, so a pose is plain angles. */
export const SITE_RAT = 'assets/models/crew/rat-cb442309.glb';
export async function loadSiteRat(): Promise<T.Object3D | null> {
  try { return (await new GLTFLoader().loadAsync(PUBLIC_BASE_URL + SITE_RAT)).scene; }
  catch (error) { console.warn('The site rat is unavailable', error); return null; }
}

const TWO = Math.PI * 2, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, lerp = T.MathUtils.lerp;
const ease = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); }, V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const SPINE = ['hips', 'spine', 'chest', 'neck', 'head'] as const;
/** How far each part of the back is tipped, nose down being more: sitting up, and nose to the ground. */
const SIT = [-1.0, -1.1, -1.02, -0.5, 0.08], SNIFF = [-0.10, 0.26, 0.66, 0.74, 0.70];
/** Where the front teeth meet, the end of the nose, and the axis the eyelids turn on. */
const onHead = (y: number, z: number) => V(0, 0.112 + 1.17 * (y - 0.112), 0.056 + 1.17 * (z - 0.056)); // the head is 1.17 times its drawn size, as in rat.py
export const MOUTH = onHead(0.1062, 0.1045), NOSE = onHead(0.1245, 0.126);
const LOOK = V(0.52, 0.10, 0.85).normalize(), ACROSS = V(0, 1, 0).cross(LOOK).normalize(), LID = ACROSS.clone().multiplyScalar(Math.cos(0.2618)).addScaledVector(LOOK.clone().cross(ACROSS), -Math.sin(0.2618)), TAILS = 7;
/** One whole round of the feet, in metres: creeping, and bounding flat out. */
const CREEP = 0.1, BOUND = 0.34;
/** How far the shoulder blade slides on the ribs, and the hip in its fur, to let a foot reach. */
const BLADE = 0.036, HIP = 0.012;
/** The full size of a chip, end to end. */
const CHIP = 0.04;

interface Leg {
  names: [string, string, string, string]; side: number; front: boolean; a: number; b: number; bend: T.Vector3; line: T.Vector3;
  /** On the ground under the root of the toes, in the world, and which way the foot points. */
  at: T.Vector3; from: T.Vector3; yaw: number; yawFrom: number; lift: number; down: boolean; u: number; hop: number;
}
const basis = (along: T.Vector3, bend: T.Vector3) => { const x = along.clone().normalize(), z = x.clone().cross(bend).normalize(), y = z.clone().cross(x); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };

/**
 * The site rat. Whoever owns it moves root about; it works out its own feet from that, and a foot that is down stays exactly where it is.
 * Set sit, sniff, food and watch and it does the rest.
 */
export class RatFigure {
  readonly root = new T.Group();
  sit = false;
  sniff = false;
  /** 0 to 1: how much of a chip is left, held in both hands when sitting and across the mouth on all fours. */
  food = 0;
  /** A place in the world to look at. */
  watch: T.Vector3 | null = null;
  /** 0 to 1: ears back, tail out. */
  fright = 0;
  readonly feet: Leg[];
  private readonly bone = new Map<string, T.Object3D>(); private readonly rest = new Map<string, T.Vector3>(); private readonly up = new Map<string, string>();
  private readonly q = new Map<string, T.Quaternion>(); private readonly p = new Map<string, T.Vector3>();
  private readonly near: T.Object3D; private readonly far: T.Object3D; private readonly chip: T.Object3D; private readonly chipScale: T.Vector3;
  private readonly last = V(0, 0, 0); private lastYaw = 0; private readonly go = V(0, 0, 0); private spin = 0; private phase = 0; private time: number;
  private seat = 0; private nose = 0; private yaw = 0; private nod = 0; private run = 0; private bite = 0; private back = 0; private carry = 0; private look = 0; private full = 9; private rub = 0; private fly = 0;
  private blinkIn = 1; private blink = 0; private flickIn = 1.5; private flick = 0; private flickSide = 0; private seed: number; private readonly swish: number[] = Array(TAILS).fill(0);

  constructor(model: T.Object3D, seed = 1) {
    this.seed = seed * 7919 + 13; this.time = seed * 3.7; /* Two rats that turn up together must not blink together. */ this.blinkIn = 1.2 + 3 * this.random(); this.root.name = 'site-rat'; this.root.add(model);
    const need = (n: string) => { const o = model.getObjectByName(n); if (!o) throw new Error('The rat has no ' + n); return o; };
    this.near = need('Rat'); this.far = need('RatFar'); this.chip = need('Chip'); this.chipScale = this.chip.scale.clone(); this.far.visible = false;
    model.traverse((o) => { if (o instanceof T.Mesh) { o.receiveShadow = true; /* A thin ear lets the light through: its shadow would only make a black patch on the neck. */ o.castShadow = (o.material as T.Material).name === 'Coat'; o.frustumCulled = false; /* Cut-out hair with soft edges. */ const m = o.material as T.Material; if (m.name === 'Fluff') Object.assign(m, { alphaToCoverage: true, /* The picture itself stays solid behind a soft edge, or the page would shine through it. */ blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor }); } });
    model.updateWorldMatrix(true, true); const inv = model.matrixWorld.clone().invert();
    need('hips').traverse((o) => { this.bone.set(o.name, o); this.rest.set(o.name, o.getWorldPosition(V(0, 0, 0)).applyMatrix4(inv)); this.q.set(o.name, new T.Quaternion()); this.p.set(o.name, V(0, 0, 0)); if (o.name !== 'hips') this.up.set(o.name, o.parent!.name); });
    // The bones are worked out here in full, so each stands by itself and one can be made fatter without the next.
    const all = new T.Group(); /* Nothing to draw in here: the renderer need not look through 37 bones, twice a picture. */ all.visible = false; need('hips').parent!.add(all); for (const b of this.bone.values()) all.add(b);
    // Hair is lit the same from behind, or the tufts would go black.
    model.traverse((o) => { if (o instanceof T.Mesh && ['Coat', 'Fluff'].includes((o.material as T.Material).name)) (o.material as T.Material).onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); }; });
    const leg = (s: 'L' | 'R', front: boolean): Leg => { const names = (front ? ['arm', 'fore', 'hand', 'fingers'] : ['thigh', 'shin', 'foot', 'toes']).map((n) => n + s) as Leg['names'], [h, k, a] = names.map((n) => this.rest.get(n)!), line = a.clone().sub(h), bend = k.clone().sub(h); bend.addScaledVector(line, -bend.dot(line) / line.lengthSq()).normalize();
      return { names, side: s === 'L' ? 1 : -1, front, a: k.distanceTo(h), b: a.distanceTo(k), bend, line, at: V(0, 0, 0), from: V(0, 0, 0), yaw: 0, yawFrom: 0, lift: 0, down: true, u: 1, hop: -1 }; };
    this.feet = [leg('L', false), leg('R', false), leg('L', true), leg('R', true)]; this.place(0, 0, 0);
  }
  private random(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  get sitting(): number { return this.seat; }
  /** The lighter figure, for when it is small in the picture. */
  light(on: boolean): void { this.near.visible = !on; this.far.visible = on; }
  /** Where a bone is, in the world. */
  where(name: string, from = V(0, 0, 0), out = V(0, 0, 0)): T.Vector3 { return this.root.localToWorld(out.copy(from).sub(this.rest.get(name)!).applyQuaternion(this.q.get(name)!).add(this.p.get(name)!)); }
  /** Put down somewhere new, all four feet under it. */
  place(x: number, z: number, heading: number): void { this.root.position.set(x, 0, z); this.root.rotation.set(0, heading, 0); this.last.set(x, 0, z); this.lastYaw = heading; this.go.set(0, 0, 0); this.spin = this.run = this.bite = 0; this.stand(); }
  /** Straight into the pose it has been told to take. */
  settle(): void { this.seat = this.sit ? 1 : 0; this.nose = this.sniff ? 1 : 0; this.stand(); }
  private stand(): void { for (const f of this.feet) { this.home(f, f.at); f.yaw = this.root.rotation.y + this.toeOut(f); f.lift = 0; f.down = true; f.hop = -1; } this.pose(0); }
  private toeOut(f: Leg): number { return f.front ? 0.05 * f.side : f.side * lerp(0.08, 0.42, ease(this.seat)); }
  /** Under the shoulder or the hip; further out in front when it is sitting up. */
  private home(f: Leg, out: T.Vector3, ahead = 0): T.Vector3 {
    const p = this.rest.get(f.names[3])!, s = f.front ? 0 : ease(this.seat), x = p.x + f.side * 0.022 * s, z = p.z + 0.046 * s - (f.front ? 0.004 : 0) + ahead, h = this.root.rotation.y, k = this.root.scale.x;
    return out.set(this.root.position.x + (x * Math.cos(h) + z * Math.sin(h)) * k, 0, this.root.position.z + (z * Math.cos(h) - x * Math.sin(h)) * k);
  }

  update(dt: number): void {
    if (dt <= 0) return; this.time += dt; const at = this.root.position, h = this.root.rotation.y, k = this.root.scale.x, step = V(at.x - this.last.x, 0, at.z - this.last.z), dist = step.length() / k;
    const speed = dist / dt; this.spin = damp(this.spin, wrap(h - this.lastYaw) / dt, 10, dt); this.last.copy(at); this.lastYaw = h; if (dist > 1e-6) this.go.lerp(step.normalize(), 1 - Math.exp(-dt * 14));
    this.run = damp(this.run, ease((speed - 0.3) / 0.45), 12, dt); this.seat = clamp(this.seat + (this.sit && speed < 0.02 ? dt : -dt) / 0.38, 0, 1); this.nose = damp(this.nose, this.sniff && !this.sit ? 1 : 0, 9, dt);
    this.back = damp(this.back, Math.max(this.fright, this.run * 0.75), 9, dt); this.carry = damp(this.carry, this.food > 0 && this.seat < 0.3 ? 1 : 0, 12, dt); this.full = this.food > 0 || this.seat < 0.9 ? (this.food > 0 ? 0 : this.full) : this.full + dt; this.look = damp(this.look, Math.sin(this.time * 1.9) > 0 ? 1 : -1, 7, dt);
    this.bite = damp(this.bite, this.food > 0 && this.seat > 0.9 && this.time % 3.4 < 2.5 ? 1 : 0, 9, dt);
    const stride = lerp(CREEP, BOUND, ease((speed - 0.25) / 0.6)); this.phase += dist / stride; this.walk(dt, speed, stride); this.pose(dt);
  }

  private walk(dt: number, speed: number, stride: number): void {
    const fast = speed > 0.45, k = this.root.scale.x, moving = speed > 0.015, dir = this.go;
    this.feet.forEach((f, i) => {
      // Bounding, the back feet land together and then the front; creeping, one foot goes at a time.
      const off = fast ? [0, 0.05, 0.56, 0.61][i] : [0, 0.5, 0.25, 0.75][i], duty = fast ? 0.24 : 0.68, c = (((this.phase - off) % 1) + 1) % 1, home = this.home(f, V(0, 0, 0)), yaw = this.root.rotation.y + this.toeOut(f);
      // Sitting, the hands are off the ground and have work to do.
      if (f.front && this.seat > 0.02) { f.at.lerp(home, 1 - Math.exp(-dt * 12)); f.yaw = yaw; f.down = false; f.lift = 0; f.hop = -1; return; }
      if (moving) {
        f.hop = -1; const down = c < duty;
        if (down) { f.down = true; f.lift = 0; f.u = c / duty; return; }
        if (f.down) { f.down = false; f.from.copy(f.at); f.yawFrom = f.yaw; f.hop = -1; }
        const u = (c - duty) / (1 - duty); f.u = u; home.addScaledVector(dir, stride * k * (1 - c + duty / 2)); f.at.lerpVectors(f.from, home, ease(u)); f.yaw = f.yawFrom + wrap(yaw - f.yawFrom) * ease(u); f.lift = Math.sin(Math.PI * u) * (fast ? (f.front ? 0.028 : 0.022) : 0.009);
        return;
      }
      if (!f.down && f.hop < 0) { f.from.copy(f.at); f.yawFrom = f.yaw; f.hop = 0; f.u = 0; f.from.y = f.lift; }
      // Standing: a foot that is out of its place is picked up and put back, one at a time.
      const lead = clamp(this.spin * 0.05, -0.15, 0.15); if (lead) { const h = this.root.rotation.y; this.root.rotation.y += lead; this.home(f, home); this.root.rotation.y = h; }
      if (f.hop < 0 && (Math.hypot(f.at.x - home.x, f.at.z - home.z) > 0.011 * k || Math.abs(wrap(yaw - f.yaw)) > 0.4) && this.feet.filter((o) => o.hop >= 0).length < 2) { f.hop = 0; f.down = false; f.from.copy(f.at); f.from.y = 0; f.yawFrom = f.yaw; }
      if (f.hop >= 0) { f.hop = Math.min(1, f.hop + dt / 0.08); const u = ease(f.hop); f.at.set(lerp(f.from.x, home.x, u), 0, lerp(f.from.z, home.z, u)); f.yaw = f.yawFrom + wrap(yaw - f.yawFrom) * u; f.lift = f.from.y * (1 - u) + Math.sin(Math.PI * f.hop) * 0.008; f.u = f.hop; if (f.hop >= 1) { f.hop = -1; f.down = true; f.lift = 0; } }
    });
  }

  private put(n: string, q: T.Quaternion): void { const u = this.up.get(n); if (u) this.p.get(n)!.copy(this.rest.get(n)!).sub(this.rest.get(u)!).applyQuaternion(this.q.get(u)!).add(this.p.get(u)!); this.q.get(n)!.copy(q); }
  /** Turned so much more than the bone it hangs on. */
  private hang(n: string, x: number, y = 0, z = 0): void { this.put(n, this.q.get(this.up.get(n)!)!.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')))); }
  /** Two joints that reach a place, the middle one bending the way it is told. Gives back where the end really is. */
  private limb(f: Leg, end: T.Vector3, bend: T.Vector3): void {
    const [n0, n1, n2] = f.names, u = this.up.get(n0)!; this.put(n0, this.q.get(u)!); const h = this.p.get(n0)!, short = end.distanceTo(h) - (f.a + f.b) * 0.985; if (short > 0) h.lerp(end, Math.min(short, f.front ? BLADE : HIP) / end.distanceTo(h)); const line = end.clone().sub(h), d = clamp(line.length(), Math.abs(f.a - f.b) + 0.003, (f.a + f.b) * 0.997); line.normalize();
    const side = bend.clone().addScaledVector(line, -bend.dot(line)).normalize(), along = (f.a * f.a - f.b * f.b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, f.a * f.a - along * along)), knee = h.clone().addScaledVector(line, along).addScaledVector(side, out), tip = h.clone().addScaledVector(line, d);
    const r = (n: string) => this.rest.get(n)!, solve = (from: T.Vector3, to: T.Vector3, a: string, b: string) => basis(to.clone().sub(from), side).multiply(basis(r(b).clone().sub(r(a)), f.bend).invert());
    this.q.get(n0)!.copy(solve(h, knee, n0, n1)); this.put(n1, solve(knee, tip, n1, n2));
  }
  /** Standing on a foot: the heel comes up by itself when the leg would not reach, and the toes stay flat. */
  private foot(f: Leg, inv: T.Matrix4): void {
    const [n0, , n2, n3] = f.names, ball = f.at.clone().setY(0).applyMatrix4(inv), toe = this.rest.get(n3)!, ankle = this.rest.get(n2)!, turn = new T.Quaternion().setFromAxisAngle(Y, f.yaw - this.root.rotation.y); ball.y = toe.y + f.lift * (1 + 1.3 * this.fly) + (f.front ? -0.0012 : 0.0011); if (!f.down && !f.front) ball.addScaledVector(V(1, 0, 0), f.side * 0.018 * this.run * Math.sin(Math.PI * clamp(f.u, 0, 1)));
    this.put(n0, this.q.get(this.up.get(n0)!)!); const h = this.p.get(n0)!, reach = (f.a + f.b) * 0.985 + (f.front ? BLADE : HIP), swing = f.down ? 0 : Math.sin(Math.PI * clamp(f.u, 0, 1)), tip = new T.Quaternion(), arm = V(0, 0, 0), first = swing * (f.front ? 0.9 : 0.7) * Math.max(this.run, 0.35);
    const heel = (p: number) => arm.copy(ankle).sub(toe).applyQuaternion(tip.setFromAxisAngle(X, p)).applyQuaternion(turn).add(ball);
    let p = first; while (p < 1.35 && heel(p).distanceTo(h) > reach) p += 0.05; heel(p);
    this.limb(f, arm.clone(), f.front ? V(f.side * 0.35, 0, -1) : V(f.side * -1.1, 0.25, 1)); this.put(n2, turn.clone().multiply(tip)); this.put(n3, turn.clone().multiply(new T.Quaternion().setFromAxisAngle(X, swing * p * 0.8)));
  }
  private back5(pitch: number[], yaw: number[], roll: number, x: number, y: number, z: number): void { this.p.get('hips')!.copy(this.rest.get('hips')!).add(V(x, y, z)); SPINE.forEach((n, i) => { const q = new T.Quaternion().setFromEuler(new T.Euler(pitch[i], yaw[i], i === 4 ? roll : 0, 'YXZ')); if (i) this.put(n, q); else this.q.get(n)!.copy(q); }); }

  private pose(dt: number): void {
    const t = this.time, seat = ease(this.seat), run = this.run * (1 - seat), c = this.phase, nose = this.nose * (1 - seat) * (1 - run), bite = this.bite; this.root.updateWorldMatrix(true, false);
    // ---- looking about
    let wantYaw = 0, wantNod = 0; if (this.watch) { const p = this.root.worldToLocal(this.watch.clone()); wantYaw = clamp(Math.atan2(p.x, p.z - 0.05), -1.15, 1.15); wantNod = clamp(-Math.atan2(p.y - lerp(0.13, 0.17, seat), Math.max(0.05, Math.hypot(p.x, p.z - 0.05))), -0.6, 0.4); }
    else if (run < 0.2 && nose < 0.4 && bite < 0.3) { wantYaw = 0.55 * Math.sin(t * 0.9) * (Math.sin(t * 0.37) > 0 ? 1 : 0.2); wantNod = 0.08 * Math.sin(t * 1.3); }
    this.yaw = damp(this.yaw, wantYaw * (1 - nose * 0.6), 9, dt); this.nod = damp(this.nod, wantNod * (1 - nose), 9, dt);
    // ---- the back: long in the air, round when the feet come together
    const curl = Math.cos(TWO * (c - 0.95)) * run, rock = Math.sin(TWO * (c - 0.44)) * run, hop = (0.5 + 0.5 * Math.cos(2 * TWO * (c - 0.44))) * run, bend = clamp(this.spin * 0.05, -0.35, 0.35);
    const quick = Math.sin(t * 34) * nose * (Math.sin(t * 2.1) > -0.5 ? 1 : 0), breath = Math.sin(t * 3.1) * 0.012 * (1 - run);
    const own = [-0.24 * curl + 0.12 * rock, 0.1 * rock, 0.26 * curl + 0.12 * rock, 0.06 * curl + 0.24 * run, 0.02 * run], pitch = (nk: number) => SPINE.map((_, i) => lerp(own[i] + (i === 2 ? breath : 0), SNIFF[i] * (i > 2 ? nk : 1), nose) * (1 - seat) + (SIT[i] + (i === 2 ? breath * 2 : 0) + (i > 2 ? bite * 0.10 : 0)) * seat + (i === 4 ? this.nod + bite * 0.02 * Math.sin(t * 44) + quick * 0.03 : i === 3 ? this.nod * 0.4 : 0));
    const yaw = [0, bend * 0.4, bend, bend + this.yaw * 0.35, bend + this.yaw], roll = Math.sin(t * 0.8) * 0.06 + seat * 0.17 - nose * this.yaw * 0.2, fly = this.fly = Math.max(0, Math.cos(TWO * (c - 0.43))) ** 2 * run, up = 0.010 * hop + 0.026 * fly + 0.012 * run + 0.006 * nose - 0.0070 * seat + 0.022 * seat * (1 - seat), forward = -0.008 * seat;
    let nk = 1; this.back5(pitch(nk), yaw, roll, 0, up, forward);
    if (nose > 0.02) { let lo = 0.4, hi = 1.5; for (let i = 0; i < 9; i++) { nk = (lo + hi) / 2; this.back5(pitch(nk), yaw, roll, 0, up, forward); if (this.at('head', NOSE).y > 0.0105 + 0.0025 * quick + (1 - nose) * 0.12) lo = nk; else hi = nk; } }
    // ---- mouth, eyes, ears
    this.blinkIn -= dt; if (this.blinkIn < 0) { this.blinkIn = 1.6 + this.random() * 3.4; this.blink = 1; } this.blink = Math.max(0, this.blink - dt / 0.17);
    const shut = Math.sin(Math.PI * this.blink), eyeYaw = clamp(wantYaw - this.yaw, -0.22, 0.22), chew = bite * (0.38 + 0.12 * Math.sin(t * 44)), gape = 0.50 * run * (1 - this.carry) + chew + this.carry * 0.17; this.hang('jaw', gape);
    // The two front teeth wait inside the lip and come down as the mouth opens.
    this.hang('teeth', 0); this.p.get('teeth')!.add(V(0, 0.0100 * (1 - ease(gape / 0.14)), 0).applyQuaternion(this.q.get('head')!));
    this.flickIn -= dt; if (this.flickIn < 0) { this.flickIn = 0.7 + this.random() * 2.6; this.flick = 1; this.flickSide = this.random() < 0.3 ? 0 : this.random() < 0.5 ? 1 : -1; } this.flick = Math.max(0, this.flick - dt / 0.26);
    for (const [s, side] of [['L', 1], ['R', -1]] as const) {
      const lid = new T.Quaternion().setFromAxisAngle(V(LID.x, LID.y * side, LID.z * side), shut * 1.55 - 0.30 * nose - 0.16 * this.fright - 0.10 * seat); this.put('lid' + s, this.q.get('head')!.clone().multiply(lid)); this.hang('eye' + s, -0.28 * nose + 0.10 * bite, clamp(eyeYaw + 0.34 * nose * this.look, -0.36, 0.36));
      const tw = this.flickSide === 0 || this.flickSide === side ? Math.sin(this.flick * Math.PI * 2) * this.flick : 0; this.hang('ear' + s, -0.55 * this.back + 0.10 * nose + tw * 0.16, side * (0.35 * this.back - tw * 0.22 + 0.05 * Math.sin(t * 1.7 + side)), -side * (0.28 * this.back + 0.04 * Math.sin(t * 1.1)));
    }
    // ---- feet, then the hands when they are free
    const inv = this.root.matrixWorld.clone().invert(); for (const f of this.feet) if (!f.front || seat < 0.02) this.foot(f, inv);
    this.rub = this.food > 0 ? 1 : damp(this.rub, this.full < 1.2 ? 1 : 0, 10, dt); /* straight from the last bite into one wash, then down */ const head = this.q.get('head')!, mouth = this.at('head', MOUTH), long = CHIP * Math.max(0.3, this.food), axis = V(0, 0.80, -0.52).normalize().applyQuaternion(head), middle = mouth.clone().addScaledVector(axis, -long * 0.42).add(V(0, 0.0012 * bite * Math.sin(t * 44), 0));
    if (seat >= 0.02) for (const f of this.feet) if (f.front) {
      const s = f.side, held = this.food > 0 ? 1 : 0, rub = held ? 0 : this.rub, stroke = Math.sin(t * 15 + (s > 0 ? 0 : 1.2)) * rub;
      // Empty: one quick wash in front of the mouth, then down to rest on the belly.
      const rest = this.at('chest', V(s * 0.0185, 0.0125, 0.0310)), wash = mouth.clone().add(V(s * 0.0085, -0.0100 + 0.0050 * stroke, 0.0060)), chest = rest.lerp(wash, rub);
      const palm = held ? V(-s, 0.05, -0.12).normalize() : V(-s * lerp(0.35, 1, rub), lerp(-0.1, 0.05, rub), lerp(-1, -0.25, rub)).normalize(), point = (held ? V(-s * 0.10, 0.62, 0.55) : V(-s * lerp(0.75, 0.15, rub), lerp(-0.55, 0.8, rub), lerp(0.1, 0.35, rub))).normalize(); if (held) { palm.applyQuaternion(head); point.applyQuaternion(head); }
      const hold = held ? middle.clone().addScaledVector(axis, -long * (0.12 + 0.13 * s)).addScaledVector(palm, -0.0098) : chest, q = basis(point, palm.negate()).multiply(basis(V(0, 0, 1), V(0, 1, 0)).invert()); palm.negate();
      const ground = f.at.clone().applyMatrix4(inv).add(this.rest.get(f.names[2])!).sub(this.rest.get(f.names[3])!).setY(this.rest.get(f.names[2])!.y), wrist = V(0, 0, 0).copy(this.rest.get(f.names[2])!).sub(this.rest.get(f.names[3])!).applyQuaternion(q).add(hold), free = ease((seat - 0.02) / 0.75);
      this.limb(f, ground.lerp(wrist, free), V(s * lerp(0.35, 0.5, free), -0.9 * free, lerp(-1, -0.3, free))); const real = new T.Quaternion().slerp(q, free); this.put(f.names[2], real); this.put(f.names[3], real.clone().multiply(new T.Quaternion().setFromAxisAngle(X, free * (held ? 0.42 : 0.30))));
    }
    if (this.food > 0) { this.chip.visible = true; const cross = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), axis), across = head.clone().multiply(new T.Quaternion().setFromAxisAngle(Y, Math.PI / 2)), low = this.at('head', MOUTH.clone().add(V(0, -0.0035, -0.001))); this.chip.position.copy(middle).lerp(low, this.carry); this.chip.quaternion.copy(cross).slerp(across, this.carry); this.chip.scale.copy(this.chipScale); this.chip.scale.z *= Math.max(0.3, this.food); } else this.chip.visible = false;
    // ---- tail: every piece keeps off the ground by its own thickness
    const from = this.at('hips', this.rest.get('tail1')!).add(V(0, 0.004 * seat, -0.022 * seat)), was = V(0, 0, 0), dir = V(0, 0, 0); let heading = -bend * 0.6, y = Math.max(from.y, 0.0098);
    for (let i = 0; i < TAILS; i++) {
      const n = 'tail' + (i + 1), a = this.rest.get(n)!, b = i < TAILS - 1 ? this.rest.get('tail' + (i + 2))! : a.clone().add(V(0, -0.0022, -0.0265)), len = b.distanceTo(a), r = 0.0070 * (1 - (i + 1) / TAILS) ** 0.85 + 0.0026;
      const wave = Math.sin(t * 1.5 - i * 0.75) * 0.13 * (1 - run) + Math.sin(TWO * c - i * 0.6) * 0.05 * run; this.swish[i] = damp(this.swish[i], -this.spin * 0.05, 7 - i * 0.6, dt); heading += wave * (0.35 + i * 0.16) + this.swish[i] + seat * 0.34;
      const rise = lerp(lerp(-0.26 + i * 0.055, 0.20 - i * 0.05 + 0.16 * Math.sin(TWO * c - i * 0.7), run), i > 4 ? 0.12 : -0.4, seat) - nose * 0.12 * (i < 4 ? 1 : -1.5); let dy = Math.sin(rise) * len; if (y + dy < r) dy = Math.min(len * 0.9, r - y); y += dy;
      const flat = Math.sqrt(len * len - dy * dy); dir.set(-Math.sin(heading) * flat, dy, -Math.cos(heading) * flat); was.copy(b).sub(a); const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().negate().normalize()).multiply(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), was.negate().normalize()).invert());
      if (i) this.put(n, q); else { this.put(n, q); this.p.get(n)!.copy(from).setY(Math.max(from.y, 0.0098)); }
    }
    // The pot belly drops forward and hangs when it sits.
    this.hang('belly', 0); this.p.get('belly')!.add(V(0, -0.022 * seat, -0.002 * seat).applyQuaternion(this.q.get('belly')!));
    // ---- to the real bones
    for (const [n, b] of this.bone) { b.position.copy(this.p.get(n)!); b.quaternion.copy(this.q.get(n)!); }
    // Sat down it settles into a pear: wide in the seat, belly out in front.
    const fat = (n: string, x: number, y: number, z: number, hump: number) => this.bone.get(n)!.scale.set(1 + x * seat + 0.06 * nose, 1 + y * seat + hump * nose, 1 + z * seat + 0.07 * fly); fat('hips', 0.52, 0.26, -0.24, 0.16); fat('spine', 0.56, 0.36, -0.02, 0.20); fat('chest', 0.24, 0.12, 0, 0.06); fat('belly', 0.55, 0.50, 0.05, 0.10);
  }
  /** A place on a bone, given where it is at rest, in the rat's own space. */
  private at(name: string, rest: T.Vector3): T.Vector3 { return rest.clone().sub(this.rest.get(name)!).applyQuaternion(this.q.get(name)!).add(this.p.get(name)!); }
}
