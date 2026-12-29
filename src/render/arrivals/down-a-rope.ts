import * as THREE from 'three';
import { walkPhase } from '../../barrier/mojo-motion';
import type { CrewActor } from '../crew-skin';
import { planWalk, type StepPoint, type WalkPlan } from '../crew-steps';
import type { Way } from './crew-turns-up';
import { PALM, type Portrait } from './portrait';

/**
 * Down a rope from a beam, on their own harness: one hand on the rope above, the other holding it back at the hip. They
 * land, take the rope out of the descender, and walk clear of it. Reusable wherever there is a beam to come down from.
 */
export interface RopeSpot { x: number; z: number; /** Underside of the beam. */ beam: number; /** Which way they face on the way down. */ yaw: number; /** Where they walk to once they are off it, and which way they face there. */ to: StepPoint; facing: number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
/** Metres a second down, seconds to get going and to slow, metres from their boots to the beam when they start. */
const DOWN = { pace: 1.9, start: 0.5, stop: 0.9, reach: 2.45 } as const, LAND = 0.55, OFF = 0.95, LINKS = 44, THICK = 0.0105;
/** The descender on the front of the harness, in the trunk's space. */
const DEVICE = V(0, 1.1, 0.275);

export class DownARope implements Way {
  readonly seconds: number;
  /** The rope and what hangs from the beam. Out of sight until they set off. */
  readonly root = new THREE.Group();
  readonly down: number;
  private readonly rope: THREE.InstancedMesh;
  private readonly device = new THREE.Group();
  private readonly top: number;
  private walk: WalkPlan | null = null;
  private readonly foot: THREE.Vector3;

  constructor(private readonly who: Portrait, private readonly spot: RopeSpot) {
    this.top = spot.beam - DOWN.reach; this.down = this.top / DOWN.pace + (DOWN.start + DOWN.stop) / 2; this.foot = V(spot.x, 0, spot.z);
    const cord = new THREE.MeshStandardMaterial({ color: 0xf0a23c, roughness: 0.85 }), black = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.85 }), steel = new THREE.MeshStandardMaterial({ color: 0xc4cad2, roughness: 0.35, metalness: 0.5 }), red = new THREE.MeshStandardMaterial({ color: 0xc02a2e, roughness: 0.5 });
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(THICK, THICK, 1, 7), cord, LINKS); this.rope.castShadow = true; this.rope.frustumCulled = false;
    const sling = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 20).scale(1.15, 1, 1), black); sling.position.set(spot.x, spot.beam + 0.02, spot.z);
    // What is left of the rope lies in a coil on the floor.
    const turns: THREE.Vector3[] = []; for (let i = 0; i <= 84; i++) { const a = (i / 84) * Math.PI * 9, r = 0.17 - 0.012 * Math.sin(a * 0.37) - 0.05 * (i / 84); turns.push(V(Math.sin(a) * r + 0.018 * Math.sin(a * 0.21), THICK + (i / 84) * 0.05, Math.cos(a) * r * 0.92)); } turns.push(V(0, 0.07, 0.02));
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(turns), 220, THICK, 6), cord); coil.position.set(spot.x, 0, spot.z); coil.receiveShadow = true;
    this.root.add(this.rope, sling, coil); this.root.visible = false;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.095, 0.03), red), link = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0048, 6, 16).scale(0.8, 3.6, 1).rotateX(1.95), steel); body.position.set(0.026, 0, 0); link.position.set(0.004, 0.006, -0.066);
    this.device.add(body, link); this.device.position.copy(DEVICE); this.device.visible = false; who.actor.root.children[0].add(this.device);
    this.seconds = this.down + LAND + OFF + this.off().seconds;
  }

  /** Boots above the floor, `time` seconds in. */
  height(time: number): number {
    const { pace, start, stop } = DOWN, t = clamp(time, 0, this.down), brake = this.down - stop;
    const gone = t < start ? (pace * t * t) / (2 * start) : t < brake ? pace * (t - start / 2) : pace * (brake - start / 2) + pace * (t - brake) - (pace * (t - brake) ** 2) / (2 * stop);
    return Math.max(0, this.top - gone);
  }

  /** Worked out where they land, which depends on how they hang. */
  private off(): WalkPlan {
    if (!this.walk) { const at = this.hang(this.who.actor, this.down); this.walk = planWalk([at, this.spot.to], this.spot.yaw, this.spot.facing); }
    return this.walk;
  }

  /** Puts them on the rope: it is the descender that hangs under the beam, and the body hangs from that. */
  private hang(actor: CrewActor, time: number): StepPoint {
    const t = Math.min(time, this.down), y = this.height(t), loose = ease((this.down - t) / 0.6), late = clamp((time - this.down) / LAND, 0, 1);
    const crouch = 0.42 * (1 - late) + 0.3 * Math.sin(Math.PI * late) * (1 - late), { root } = actor;
    root.rotation.set(-0.3 * loose, this.spot.yaw + 0.14 * Math.sin(t * 1.5) * loose, 0, 'YXZ'); root.position.set(0, y, 0);
    // Where they stand is settled when they touch down; after that only the knees give.
    actor.pose(0, false, 0.42, 0, 0, { lean: 0 }); root.updateMatrixWorld(true);
    const d = root.children[0].localToWorld(DEVICE.clone()), x = this.spot.x - d.x, z = this.spot.z - d.z; root.position.set(x, y, z);
    this.reach(actor, crouch, 1, time); return { x, z };
  }

  /** Hands on the rope, or on the descender while they undo it. */
  private reach(actor: CrewActor, crouch: number, amount: number, time: number): void {
    const { who } = this, undo = ease((time - this.down - LAND) / 0.3), { root } = actor;
    if (amount <= 0) { actor.pose(0, false, crouch, 0, 0, { lean: 0 }); who.hold(0, 'rest'); who.hold(1, 'rest'); who.settle(); return; }
    actor.pose(0, false, crouch, 0, 0, { lean: 0 }); root.updateMatrixWorld(true);
    const inside = (p: THREE.Vector3) => root.worldToLocal(p), d = root.children[0].localToWorld(DEVICE.clone()), up = V(this.spot.x, this.spot.beam, this.spot.z).sub(d).normalize();
    const above = inside(d.clone().addScaledVector(up, 0.34 - 0.27 * undo)), at = inside(d.clone()), brake = V(-0.23, 0.9 - 0.1 * crouch, 0.13).lerp(at.clone().add(V(-0.012, -0.05, 0)), undo), line = [at.clone().sub(brake).normalize().lerp(V(0, 1, 0), 0.5 + undo / 2).normalize(), above.clone().sub(at).normalize()] as const;
    // The wrist goes wherever puts the middle of the closed hand on the rope.
    const want = [brake, above], wrist = want.map((p, i) => p.clone().add(V(i ? -PALM.side : PALM.side, 0, -PALM.along)));
    who.hold(0, amount > 0.6 ? 'grip' : 'rest'); who.hold(1, amount > 0.6 ? 'grip' : 'rest');
    for (let n = 0; n < 4; n++) { actor.pose(0, false, crouch, amount, 0, { lean: 0, hands: wrist }); who.settle(amount > 0.6 ? line : undefined); if (n < 3) want.forEach((p, i) => wrist[i].add(p.clone().sub(who.palm(i as 0 | 1)))); }
  }

  place(actor: CrewActor, time: number): void {
    this.root.visible = this.device.visible = true;
    const undoing = this.down + LAND, clear = undoing + OFF, walk = this.off(), { root } = actor;
    if (time < clear) {
      const at = this.hang(actor, time);
      if (time > undoing + 0.55) { root.position.set(at.x, 0, at.z); this.reach(actor, 0, 1 - ease((time - undoing - 0.55) / 0.38), time); }
    } else {
      const f = walk.at(time - clear); root.position.set(f.x, 0, f.z); root.rotation.set(0, f.yaw, 0); actor.pose(walkPhase(f.gone), f.moving, 0, 0); this.who.settle();
    }
    root.updateMatrixWorld(true); this.string(root, time - undoing - 0.5);
  }

  /** The rope through the descender and their hand, or, `free` seconds after it is let go, straight down and swinging a little. */
  private string(root: THREE.Object3D, free: number): void {
    const { x, z, beam } = this.spot, let_go = ease(free / 0.3), swing = free > 0 ? 0.17 * ease(free / 0.4) * Math.exp(-Math.max(0, free - 1.1) * 1.3) * Math.cos(Math.max(0, free - 1.1) * 2.1) : 0, away = V(Math.sin(this.spot.yaw), 0, Math.cos(this.spot.yaw));
    const d = root.children[0].localToWorld(DEVICE.clone()), hand = root.localToWorld(this.who.palm(0)), top = V(x, beam - 0.1, z);
    const held = (h: number) => { if (h >= d.y) return top.clone().lerp(d, clamp((top.y - h) / (top.y - d.y), 0, 1)); if (h >= hand.y) return d.clone().lerp(hand, (d.y - h) / Math.max(0.01, d.y - hand.y)); const k = ease((hand.y - h) / Math.max(0.3, hand.y)) * 0.8; return V(hand.x + (this.foot.x - hand.x) * k, h, hand.z + (this.foot.z - hand.z) * k); };
    const loose = (h: number) => V(x, h, z).addScaledVector(away, swing * Math.sin((Math.PI * Math.min(beam, h)) / beam / 1.02) * (h < 2.6 ? 1 : 1 - (h - 2.6) / (beam - 2.6)));
    // A point at every bend, so that it goes through what it goes through.
    const heights = [d.y, hand.y].filter((h) => h > 0.05 && h < top.y), points: THREE.Vector3[] = [], rest = LINKS - heights.length, step = (top.y - 0.02) / rest;
    for (let i = 0; i <= rest; i++) heights.push(top.y - i * step);
    for (const h of heights.sort((a, b) => b - a)) { const p = let_go < 1 ? held(h) : loose(h); if (let_go > 0 && let_go < 1) p.lerp(loose(h), let_go); points.push(p); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < LINKS; i++) { const a = points[i], b = points[i + 1], along = b.clone().sub(a), long = along.length(); m.compose(a.clone().add(b).multiplyScalar(0.5), long > 1e-5 ? q.setFromUnitVectors(up, along.divideScalar(long)) : q, V(1, long + THICK, 1)); this.rope.setMatrixAt(i, m); }
    this.rope.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { for (const g of [this.root, this.device]) { g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } if (o instanceof THREE.InstancedMesh) o.dispose(); }); g.removeFromParent(); } }
}
