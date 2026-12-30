import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';
import { disposeSceneResources } from './dispose-scene';
import { pedestrianClear, type PedestrianSolid } from './pedestrian-nav';

/** Made by scripts/crew-3d/pigeon.py, beak along +Z. */
export const PIGEON = 'assets/models/crew/pigeon-ea2d3e41.glb';
export async function loadPigeon(): Promise<T.Object3D | null> {
  try { return (await new GLTFLoader().loadAsync(PUBLIC_BASE_URL + PIGEON)).scene; }
  catch (error) { console.warn('The pigeons are unavailable', error); return null; }
}

export interface Spot { x: number; z: number }
/** Something that puts a pigeon up: `r` is how close it can come, in metres. */
export interface Scare extends Spot { r: number }
/** The patch of ground they feed on. */
export interface Patch extends Spot { hx: number; hz: number }
const PARTS = ['Body', 'Head', 'Tail', 'Leg_L', 'Leg_R', 'WingFold_L', 'WingFold_R', 'WingArm_L', 'WingArm_R', 'WingHand_L', 'WingHand_R'] as const;
type Part = (typeof PARTS)[number];
/** The hips, which the body tips about, and one step in metres: the feet and the nodding head both keep time with it. */
const HIP = new T.Vector3(0, 0.066, -0.006), STEP = 0.062, WALK = 0.26, REACH = 0.066, HOLD = 0.7;
/** How far body and neck go over for the beak to touch the ground. */
export const PECK = { body: 0.6, neck: 1.02 } as const;
const CRUISE = 7.5, SIDES = 8, clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, TWO = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Pigeon {
  readonly at = new T.Vector3(); readonly speed = new T.Vector3();
  state: 'ground' | 'up' | 'round' | 'down' = 'ground';
  heading = 0; pitch = 0; bank = 0; neck = 0; turn = 0; gone = 0; flap = 0; beat = 0; open = 0;
  /** Seconds until it goes, once something has scared it: a flock goes up in a ripple, not as one. */
  start = -1;
  private wait = 0; private pecks = 0; private peck = 0; private goal: Spot | null = null; private look = 0; private time = 0; private side = 1; private land: Spot = { x: 0, z: 0 }; private away: Spot = { x: 0, z: 1 };
  constructor(readonly size: number, readonly shade: number) {}
  get nod(): number { return this.peck > 0 ? Math.sin(Math.PI * clamp(this.peck, 0, 1)) ** 0.6 : 0; }

  step(dt: number, random: () => number, patch: Patch, scares: readonly Scare[], solids: readonly PedestrianSolid[], others: readonly Pigeon[]): void {
    if (this.state === 'ground') this.onGround(dt, random, patch, scares, solids, others); else this.inAir(dt, random, patch, scares, solids, others);
  }
  private clear(p: Spot, solids: readonly PedestrianSolid[], room = 0.16): boolean { return pedestrianClear(p, solids, room); }
  spot(random: () => number, patch: Patch, solids: readonly PedestrianSolid[], others: readonly Pigeon[], near?: Spot): Spot | null {
    for (let i = 0; i < 12; i++) {
      const p = near ? { x: near.x + (random() - 0.5) * 2.4, z: near.z + (random() - 0.5) * 2.4 } : { x: patch.x + (random() * 2 - 1) * patch.hx, z: patch.z + (random() * 2 - 1) * patch.hz };
      if (Math.abs(p.x - patch.x) <= patch.hx && Math.abs(p.z - patch.z) <= patch.hz && this.clear(p, solids) && others.every((o) => o === this || (far(o.state === 'down' ? o.land : o.at, p) > 0.34 && (!o.goal || far(o.goal, p) > 0.34)))) return p;
    }
    return null;
  }
  /** A way out or in with nothing solid close to the ground along it, as near as can be to the one wanted. */
  private lane(from: Spot, want: number, solids: readonly PedestrianSolid[]): Spot {
    for (let i = 0; i < SIDES; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TWO / SIDES), d = { x: Math.sin(a), z: Math.cos(a) };
      if ([0.6, 1.4, 2.4, 3.6, 5].every((m) => this.clear({ x: from.x + d.x * m, z: from.z + d.z * m }, solids, 0.4))) return d;
    }
    return { x: Math.sin(want), z: Math.cos(want) };
  }
  private onGround(dt: number, random: () => number, patch: Patch, scares: readonly Scare[], solids: readonly PedestrianSolid[], others: readonly Pigeon[]): void {
    this.open = Math.max(0, this.open - dt * 5); this.pitch = damp(this.pitch, 0, 9, dt); this.bank = damp(this.bank, 0, 9, dt); this.at.y = 0;
    const near = scares.filter((s) => far(s, this.at) < s.r).sort((a, b) => far(a, this.at) - far(b, this.at))[0];
    if (near && this.start < 0) this.start = random() * 0.28;
    if (this.start >= 0 && (this.start -= dt) < 0) {
      // Up and away from whatever it is, taking the friends beside it along.
      this.away = this.lane(this.at, near ? Math.atan2(this.at.x - near.x, this.at.z - near.z) : this.heading, solids); this.state = 'up'; this.time = 0; this.start = -1; this.goal = null; this.peck = 0; this.side = random() < 0.5 ? -1 : 1;
      this.speed.set(this.away.x * 1.2, 2.6, this.away.z * 1.2);
      for (const o of others) if (o.state === 'ground' && o.start < 0 && far(o.at, this.at) < 2.6) o.start = 0.08 + random() * 0.4;
      return;
    }
    if (this.goal) {
      const dx = this.goal.x - this.at.x, dz = this.goal.z - this.at.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - this.heading);
      this.heading += clamp(off, -dt * 4.5, dt * 4.5); const v = Math.abs(off) > 0.7 ? 0 : Math.min(WALK, d * 4), n = { x: this.at.x + Math.sin(this.heading) * v * dt, z: this.at.z + Math.cos(this.heading) * v * dt };
      if (d < 0.02 || !this.clear(n, solids, 0.1) || others.some((o) => o !== this && o.state === 'ground' && far(o.at, n) < 0.2 && far(o.at, n) < far(o.at, this.at))) { this.goal = null; this.wait = 0.2 + random() * 0.6; this.pecks = random() < 0.75 ? 1 + Math.floor(random() * 4) : 0; }
      else { this.at.x = n.x; this.at.z = n.z; this.gone += v * dt / this.size; }
      this.look = damp(this.look, 0, 8, dt);
    } else if (this.pecks > 0 || this.peck > 0) {
      if (this.peck <= 0) { this.peck = 1.0001; this.pecks--; }
      this.peck -= dt / 0.34; this.look = damp(this.look, 0, 12, dt);
    } else if ((this.wait -= dt) <= 0) {
      if (random() < 0.55) this.goal = this.spot(random, patch, solids, others, this.at); else if (random() < 0.5) this.pecks = 1 + Math.floor(random() * 3);
      this.turn = (random() - 0.5) * 1.5; this.wait = 0.5 + random() * 1.7;
    } else this.look = damp(this.look, this.turn, 14, dt);
    this.neck = this.look;
  }
  private inAir(dt: number, random: () => number, patch: Patch, scares: readonly Scare[], solids: readonly PedestrianSolid[], others: readonly Pigeon[]): void {
    this.time += dt; this.open = Math.min(1, this.open + dt * 9); this.neck = damp(this.neck, 0, 8, dt);
    const want = new T.Vector3(), p = this.at, v = this.speed; let pull = 9;
    if (this.state === 'up') {
      want.set(this.away.x * (2.4 + this.time * 3.2), 4.2, this.away.z * (2.4 + this.time * 3.2)); if (p.y > 6.5 || this.time > 2.6) { this.state = 'round'; this.time = 0; }
    } else if (this.state === 'round') {
      const a = Math.atan2(p.x - patch.x, p.z - patch.z), r = Math.hypot(p.x - patch.x, p.z - patch.z), out = clamp((13 - r) * 0.35, -3, 3), t = a + this.side * Math.PI / 2;
      want.set(Math.sin(t) * CRUISE + Math.sin(a) * out, clamp((8 + this.size - p.y) * 0.8, -1.5, 2), Math.cos(t) * CRUISE + Math.cos(a) * out); pull = 5;
      if (this.time > 6) {
        const s = this.spot(random, patch, solids, others);
        if (s && !scares.some((q) => far(q, s) < q.r + 2)) { this.land = s; this.away = this.lane(s, Math.atan2(p.x - s.x, p.z - s.z), solids); this.state = 'down'; this.time = 0; } else this.time = 4;
      }
    } else {
      if (scares.some((q) => far(q, this.land) < q.r)) { this.state = p.y < 3 ? 'up' : 'round'; this.away = this.lane(p, Math.atan2(v.x, v.z), solids); this.time = 0; return; }
      // In along the clear lane, down a slope that flattens out, braking all the way.
      const d = Math.hypot(this.land.x - p.x, this.land.z - p.z), aim = d > 5 ? { x: this.land.x + this.away.x * 4, z: this.land.z + this.away.z * 4 } : this.land, dx = aim.x - p.x, dz = aim.z - p.z, l = Math.hypot(dx, dz) || 1, s = d > 5 ? Math.min(CRUISE, 2.5 + l) : clamp(d * 1.5, 0.35, 3.4);
      want.set(dx / l * s, clamp(((d > 5 ? 3.2 : d * 0.62) - p.y) * 2.6, -3.2, 2), dz / l * s); pull = 12;
      if (d < 0.05 && p.y < 0.05) { this.state = 'ground'; p.y = 0; v.set(0, 0, 0); this.wait = 0.5 + random(); this.pecks = 0; this.goal = null; return; }
    }
    const change = want.sub(v); if (change.length() > pull * dt) change.setLength(pull * dt); v.add(change); p.addScaledVector(v, dt); if (p.y < 0) { p.y = 0; v.y = Math.max(0, v.y); }
    const flat = Math.hypot(v.x, v.z), was = this.heading; if (flat > 0.15) this.heading += clamp(wrap(Math.atan2(v.x, v.z) - this.heading), -dt * 6, dt * 6);
    const spin = wrap(this.heading - was) / Math.max(dt, 1e-4), braking = this.state === 'down' ? clamp(1 - Math.hypot(this.land.x - p.x, this.land.z - p.z) / 2.5, 0, 1) : 0;
    this.pitch = damp(this.pitch, this.state === 'up' ? 0.75 : braking * 0.95 + clamp(v.y * 0.05, -0.2, 0.3), 7, dt); this.bank = damp(this.bank, clamp(-spin * 0.35, -0.7, 0.7), 5, dt);
    // Hard beats going up and braking; easy ones and a glide going round and coming down.
    const work = this.state === 'up' || braking > 0.15 ? 1 : this.state === 'round' ? 0.62 + 0.38 * Math.sin(this.time * 1.3 + this.size * 9) : 0.12;
    this.flap = damp(this.flap, clamp(work, 0, 1), 6, dt); this.beat = (this.beat + dt * (5 + 2.4 * this.flap)) % 1;
  }
}

/** A flock, drawn in one go however many there are. They feed, walk about, look round, go up when something comes at them and come back when it has gone. */
export class Pigeons {
  readonly root = new T.Group(); readonly birds: Pigeon[] = [];
  /** Where birds have gone up from since this was last emptied, for whoever makes the sound. */
  readonly flown: T.Vector3[] = [];
  private readonly pivot = new Map<Part, T.Vector3>(); private readonly drawn: { part: Part; mesh: T.InstancedMesh }[] = [];
  private seed: number; private readonly source: T.Object3D; private solids: readonly PedestrianSolid[] = [];
  constructor(model: T.Object3D, readonly patch: Patch, count: number, solids: readonly PedestrianSolid[] = [], seed = 5) {
    const swap = new Map<T.Material, T.Material>();
    // The neck: green one way, purple the other, as the light comes round. Light enough for the painted feathers to stay.
    model.traverse((o) => { if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial) || !o.material.name.startsWith('Sheen')) return; const was = o.material; let now = swap.get(was);
      if (!now) { now = new T.MeshPhysicalMaterial({ name: was.name, map: was.map, side: was.side, roughness: 0.42, metalness: 0, iridescence: 0.7, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 240 }); swap.set(was, now); was.dispose(); } o.material = now; });
    this.seed = seed; this.source = model; this.root.name = 'pigeons'; this.solids = solids; model.updateMatrixWorld(true);
    for (const part of PARTS) {
      const node = model.getObjectByName(part); if (!node) throw new Error('The pigeon has no ' + part); this.pivot.set(part, node.getWorldPosition(new T.Vector3()));
      node.traverse((o) => { if (!(o instanceof T.Mesh)) return; const mesh = new T.InstancedMesh(o.geometry as T.BufferGeometry, o.material as T.Material, count); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = part !== 'Head' && !part.startsWith('Leg'); mesh.receiveShadow = true; this.drawn.push({ part, mesh }); this.root.add(mesh); });
    }
    const tint = new T.Color();
    for (let i = 0; i < count; i++) {
      const b = new Pigeon(1.1 + this.random() * 0.14, 0.72 + this.random() * 0.36), s = b.spot(this.random, patch, solids, this.birds); if (!s) continue;
      b.at.set(s.x, 0, s.z); b.heading = this.random() * TWO; this.birds.push(b); for (const d of this.drawn) if (d.part !== 'Head') d.mesh.setColorAt(this.birds.length - 1, tint.setScalar(b.shade));
    }
    for (const d of this.drawn) d.mesh.count = this.birds.length; this.pose();
  }
  readonly random = (): number => { this.seed = (this.seed * 16807 + 11) % 2147483647; return this.seed / 2147483647; };
  update(dt: number, scares: readonly Scare[], solids: readonly PedestrianSolid[] = this.solids): void {
    const step = Math.min(dt, 0.1); for (const b of this.birds) { const was = b.state; b.step(step, this.random, this.patch, scares, solids, this.birds); if (was === 'ground' && b.state === 'up') this.flown.push(b.at.clone()); } this.pose();
  }
  private pose(): void {
    const root = new T.Matrix4(), body = new T.Matrix4(), m = new T.Matrix4(), arm = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1), none = new T.Matrix4().makeScale(0, 0, 0), t = new T.Vector3();
    const about = (base: T.Matrix4, pivot: T.Vector3, x: number, y: number, z: number, out: T.Matrix4, shift?: T.Vector3, scale = one) => { t.copy(pivot); if (shift) t.add(shift); out.compose(t, q.setFromEuler(e.set(x, y, z, 'YXZ')), scale).premultiply(base); return out; };
    this.birds.forEach((b, i) => {
      const air = b.open, nod = b.nod, place = new Map<Part, T.Matrix4>(), turn = b.gone / STEP, u = turn % 1;
      // The head stays where it is in the world while the body walks under it, then darts forward.
      const bob = b.gone > 0 ? (u < HOLD ? 0.5 - u / HOLD : (u - HOLD) / (1 - HOLD) - 0.5) * STEP * HOLD : 0;
      root.compose(b.at, q.setFromEuler(e.set(0, b.heading, 0)), one.setScalar(b.size)); one.setScalar(1);
      about(root, HIP, nod * PECK.body - b.pitch * air, 0, b.bank * air, body); body.multiply(m.makeTranslation(-HIP.x, -HIP.y, -HIP.z));
      const p = (n: Part) => this.pivot.get(n)!, put = (n: Part, base: T.Matrix4, x: number, y: number, z: number, shift?: T.Vector3) => place.set(n, about(base, p(n), x, y, z, new T.Matrix4(), shift).clone());
      put('Body', body, 0, 0, 0); put('Tail', body, -nod * 0.25 + (b.state === 'down' ? 0.45 : 0.05) * air, 0, 0);
      put('Head', body, nod * PECK.neck + bob * 5 + (0.28 + b.pitch * 0.7) * air, b.neck, 0, new T.Vector3(0, 0, bob * 0.45));
      for (const [s, side, k] of [['L', 1, 0], ['R', -1, 0.5]] as const) {
        // A foot that is down goes back exactly as fast as the bird goes on.
        const c = (turn / 2 + k) % 1, down = c < 0.5, w = down ? c * 2 : (c - 0.5) * 2, reach = b.gone > 0 ? (down ? 0.5 - w : w - 0.5) * STEP : 0;
        put(`Leg_${s}`, root, -Math.asin(clamp(reach / REACH, -0.9, 0.9)) + 1.35 * air, 0, 0, new T.Vector3(0, down ? 0 : Math.sin(w * Math.PI) * 0.014, 0));
        const beat = Math.sin(b.beat * TWO), late = Math.sin(b.beat * TWO - 0.9), up = (0.1 + beat * 0.95 * b.flap + (1 - b.flap) * 0.12) * side;
        if (air > 0.35) { place.set(`WingFold_${s}`, none); about(body, p(`WingArm_${s}`), -0.12 * Math.cos(b.beat * TWO) * b.flap, (1 - air) * -0.9 * side, up, arm); place.set(`WingArm_${s}`, arm.clone()); t.copy(p(`WingHand_${s}`)).sub(p(`WingArm_${s}`)); const wrist = t.clone(); place.set(`WingHand_${s}`, about(arm, wrist, 0, (Math.max(0, -Math.cos(b.beat * TWO)) * -0.55 * b.flap - (1 - b.flap) * 0.12) * side, late * 0.5 * b.flap * side, new T.Matrix4()).clone()); }
        else { put(`WingFold_${s}`, body, 0, 0, 0); place.set(`WingArm_${s}`, none); place.set(`WingHand_${s}`, none); }
      }
      for (const d of this.drawn) d.mesh.setMatrixAt(i, place.get(d.part)!);
    });
    for (const d of this.drawn) d.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.root.removeFromParent(); for (const d of this.drawn) d.mesh.dispose(); disposeSceneResources(this.source); }
}
