import * as THREE from 'three';
import { walkPhase } from '../../barrier/mojo-motion';
import type { CrewActor, CrewSkin } from '../crew-skin';
import { planWalk, type StepPoint, type WalkPlan } from '../crew-steps';
import type { Way } from './crew-turns-up';

/**
 * Down a rope from a beam, hung from the chest ring of their own harness: one fist on the rope above, the other holding
 * it back at the hip. They land, take the rope out of the descender, and walk clear of it. For anybody whose 3D body
 * wears a harness (scripts/crew-3d), wherever there is a beam to come down from.
 */
export interface RopeSpot { x: number; z: number; /** Underside of the beam. */ beam: number; /** Which way they face on the way down. */ yaw: number; /** Where they walk to once they are off it, and which way they face there. */ to: StepPoint; facing: number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
/** Metres a second down, seconds to get going and to slow, metres from their boots to the beam when they start. */
const DOWN = { pace: 1.9, start: 0.5, stop: 0.9, reach: 2.45 } as const, LAND = 0.55, OFF = 1.15, LINKS = 44, THICK = 0.0085;
/** How far they sit back in the harness, how low on the way down, and how far the rope is ahead of the chest ring. */
const BACK = 0.34, LOW = 0.42, AHEAD = 0.11;
/** Let go, the rope is put aside at this height, this far: straight from the beam to there, slack below, so arms and hips go past it. */
const ASIDE = 1.2, PUSH = 0.46, COIL = 0.42;
/** Middle of the descender above the ring. */
const HANGS = 0.075;

export class DownARope implements Way {
  readonly seconds: number;
  /** The rope, what hangs from the beam and the descender. Out of sight until they set off. */
  readonly root = new THREE.Group();
  readonly down: number;
  private readonly rope: THREE.InstancedMesh;
  private readonly device = new THREE.Group();
  private readonly top: number;
  private readonly walk: WalkPlan;
  /** The chest ring in their own space, hung with the back upright. */
  private readonly ring: THREE.Vector3;
  private readonly land: StepPoint;
  /** Where the coil lies: on the side they do not walk off to, so no boot comes down on it. */
  private readonly tail: THREE.Vector3;
  private time = 0;

  constructor(private readonly skin: CrewSkin, private readonly spot: RopeSpot) {
    this.tail = V(spot.x + Math.sign(spot.x - spot.to.x) * COIL, 0, spot.z + 0.08);
    this.top = spot.beam - DOWN.reach; this.down = this.top / DOWN.pace + (DOWN.start + DOWN.stop) / 2;
    const cord = new THREE.MeshStandardMaterial({ color: 0xf0a23c, roughness: 0.85 }), black = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.7 }), steel = new THREE.MeshStandardMaterial({ color: 0xc4cad2, roughness: 0.35, metalness: 0.5 }), red = new THREE.MeshStandardMaterial({ color: 0xc02a2e, roughness: 0.45 });
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(THICK, THICK, 1, 8), cord, LINKS); this.rope.castShadow = true; this.rope.frustumCulled = false;
    const sling = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 20).scale(1.15, 1, 1), black); sling.position.set(spot.x, spot.beam + 0.02, spot.z);
    // What is left of the rope lies in a coil on the floor.
    const turns: THREE.Vector3[] = []; for (let i = 0; i <= 84; i++) { const a = (i / 84) * Math.PI * 9, r = 0.17 - 0.012 * Math.sin(a * 0.37) - 0.05 * (i / 84); turns.push(V(Math.sin(a) * r + 0.018 * Math.sin(a * 0.21), THICK + (i / 84) * 0.05, Math.cos(a) * r * 0.92)); } turns.push(V(0, 0.07, 0.02));
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(turns), 220, THICK, 6), cord); coil.position.copy(this.tail); coil.receiveShadow = true;
    this.descender(red, steel, black); this.root.add(this.rope, sling, coil, this.device); this.root.visible = false;
    // They are tried on the rope once, to find where the ring hangs; that settles where they land and how far they walk.
    const { actor } = skin, { root } = actor; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0, 'YXZ'); actor.pose(0, false, LOW, 0, 0, { lean: 0 }); skin.update(0); root.updateMatrixWorld(true);
    const ring = skin.chestRing(V(0, 0, 0)); if (!ring) throw new Error('Nobody comes down a rope without a harness'); this.ring = root.worldToLocal(ring);
    this.land = this.under(0, spot.yaw); this.walk = planWalk([this.land, spot.to], spot.yaw, spot.facing); this.seconds = this.down + LAND + OFF + this.walk.seconds;
  }

  /** Two plates with the rope between them, a handle, and the clip it hangs on. Its middle is its origin and the rope runs along y. */
  private descender(red: THREE.Material, steel: THREE.Material, black: THREE.Material): void {
    const plate = new THREE.Shape(); plate.moveTo(-0.017, -0.04); plate.quadraticCurveTo(0, -0.054, 0.017, -0.04); plate.lineTo(0.026, 0.016); plate.quadraticCurveTo(0.024, 0.046, 0, 0.047); plate.quadraticCurveTo(-0.024, 0.046, -0.026, 0.016); plate.closePath();
    const side = new THREE.ExtrudeGeometry(plate, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 6 }), part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; this.device.add(o); return o; };
    part(side, red, 0, 0, 0.0115); part(side.clone(), steel, 0, 0, -0.0155); part(new THREE.CylinderGeometry(0.0135, 0.0135, 0.022, 14).rotateX(Math.PI / 2), black, 0.011, 0.02); part(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 10).rotateX(Math.PI / 2), steel, 0, -0.036);
    part(new THREE.CapsuleGeometry(0.0065, 0.062, 4, 10), black, 0.036, -0.012, 0.012).rotation.z = 0.5; part(new THREE.TorusGeometry(0.0125, 0.0036, 7, 20).scale(1, 1.75, 1), steel, 0, -0.056);
  }

  /** Boots above the floor, `time` seconds in. */
  height(time: number): number {
    const { pace, start, stop } = DOWN, t = clamp(time, 0, this.down), brake = this.down - stop;
    const gone = t < start ? (pace * t * t) / (2 * start) : t < brake ? pace * (t - start / 2) : pace * (brake - start / 2) + pace * (t - brake) - (pace * (t - brake) ** 2) / (2 * stop);
    return Math.max(0, this.top - gone);
  }

  /** Where they are, so that the ring hangs just behind the rope. */
  private under(tilt: number, yaw: number): StepPoint {
    const at = this.ring.clone().add(V(0, 0, AHEAD)).applyEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')); return { x: this.spot.x - at.x, z: this.spot.z - at.z };
  }

  place(actor: CrewActor, time: number): void {
    this.root.visible = true; this.time = time;
    const { skin } = this, undoing = this.down + LAND, clear = undoing + OFF, { root } = actor;
    if (time >= clear) {
      const f = this.walk.at(time - clear); root.position.set(f.x, 0, f.z); root.rotation.set(0, f.yaw, 0, 'YXZ'); actor.pose(walkPhase(f.gone), f.moving, 0, 0);
      skin.aloft = skin.grips.L.weight = skin.grips.R.weight = 0; return;
    }
    // The last half metre brings the legs under them and the back up straight. After that only the knees give.
    const t = Math.min(time, this.down), y = this.height(t), late = clamp((time - this.down) / LAND, 0, 1), loose = ease((this.down - t) / 0.75), yaw = this.spot.yaw + 0.14 * Math.sin(t * 1.5) * loose, at = loose > 0 ? this.under(-BACK * loose, yaw) : this.land;
    skin.aloft = clamp((this.down - t) / 0.75, 0, 1); root.rotation.set(-BACK * loose, yaw, 0, 'YXZ'); root.position.set(at.x, y, at.z);
    actor.pose(0, false, LOW * (1 - late) + 0.3 * Math.sin(Math.PI * late) * (1 - late), 0, 0, { lean: 0 }); root.updateMatrixWorld(true);
    this.reach(root, loose, ease((time - undoing) / 0.3), 1 - clamp((time - undoing - 0.55) / 0.58, 0, 1));
  }

  /** Fists on the rope. The one that held it back comes up to the descender to undo it; the other keeps the rope off their face. */
  private reach(root: THREE.Object3D, loose: number, undo: number, amount: number): void {
    const { L, R } = this.skin.grips, inside = (p: THREE.Vector3) => root.worldToLocal(p);
    const d = this.held(root), up = inside(V(this.spot.x, this.spot.beam, this.spot.z)).sub(d).normalize();
    // Once their weight is off it, the rope is held away from the face.
    L.at.copy(d).addScaledVector(up, 0.31).add(V(0.01, 0, 0.15 * (1 - loose))); L.along.copy(up); L.weight = amount;
    R.at.set(-0.25, d.y - 0.33, 0.1).lerp(d.clone().addScaledVector(up, -0.075), undo); R.along.copy(d).sub(R.at).normalize().lerp(up, undo).normalize(); R.weight = amount;
  }
  /** Middle of the descender in their own space, near enough to reach for. */
  private held(root: THREE.Object3D): THREE.Vector3 { const d = this.ring.clone(); return d.addScaledVector(root.worldToLocal(V(this.spot.x, this.spot.beam, this.spot.z)).sub(d).normalize(), HANGS); }

  /** After their body has been drawn: the descender goes on the ring, and the rope through it and through both fists. */
  draw(): void {
    if (!this.root.visible) return;
    const free = this.time - this.down - LAND - 0.5, let_go = ease(free / 0.3), { x, z, beam } = this.spot, root = this.skin.actor.root;
    const ring = this.skin.chestRing(V(0, 0, 0))!, top = V(x, beam - 0.1, z), along = top.clone().sub(ring).normalize(), front = V(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
    const turn = (y: THREE.Vector3) => { const f = front.clone().addScaledVector(y, -front.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(f), y, f)); };
    // Off the rope it drops forward over the ring and hangs.
    const q = turn(along); if (let_go > 0) { const over = turn(front.clone().addScaledVector(V(0, 1, 0), 0.1).normalize()), hung = turn(V(0, -1, 0).addScaledVector(front, 0.22).normalize()); q.slerp(over, Math.min(1, let_go * 2)).slerp(hung, Math.max(0, let_go * 2 - 1)); }
    this.device.quaternion.copy(q); this.device.position.copy(ring).add(V(0, HANGS, 0).applyQuaternion(q));
    this.string(this.device.position.clone(), free, let_go);
  }

  /** The rope through the descender and both hands, or, `free` seconds after it is let go, straight down and swinging a little. */
  private string(d: THREE.Vector3, free: number, let_go: number): void {
    const { x, z, beam } = this.spot, { tail } = this, swing = free > 0 ? PUSH * ease(free / 0.4) * Math.exp(-Math.max(0, free - 1.1) * 1.3) * Math.cos(Math.max(0, free - 1.1) * 2.1) : 0, away = V(Math.sign(x - this.spot.to.x), 0, 0); // out of their way
    const brake = this.skin.fist('R', V(0, 0, 0)), above = this.skin.fist('L', V(0, 0, 0)), top = V(x, beam - 0.1, z), low = Math.min(brake.y, d.y - 0.01), high = Math.max(above.y, d.y + 0.01);
    const between = (a: THREE.Vector3, b: THREE.Vector3, h: number) => a.clone().lerp(b, clamp((a.y - h) / Math.max(0.01, a.y - b.y), 0, 1));
    const held = (h: number) => { if (h >= high) return between(top, above, h); if (h >= d.y) return between(above, d, h); if (h >= low) return between(d, brake, h); const k = ease((low - h) / Math.max(0.3, low)); return V(brake.x + (tail.x - brake.x) * k, h, brake.z + (tail.z - brake.z) * k); };
    const loose = (h: number) => {
      if (h > ASIDE) return V(x, h, z).addScaledVector(away, swing * clamp((beam - h) / (beam - ASIDE), 0, 1));
      const k = Math.sin((Math.PI / 2) * (h / ASIDE)); return V(tail.x + (x + away.x * swing - tail.x) * k, h, tail.z + (z - tail.z) * k);
    };
    // A point at every bend, so that it goes through what it goes through.
    const heights = [high, d.y, low].filter((h) => h > 0.05 && h < top.y), points: THREE.Vector3[] = [], rest = LINKS - heights.length, step = (top.y - 0.02) / rest;
    for (let i = 0; i <= rest; i++) heights.push(top.y - i * step);
    for (const h of heights.sort((a, b) => b - a)) { const p = let_go < 1 ? held(h) : loose(h); if (let_go > 0 && let_go < 1) p.lerp(loose(h), let_go); points.push(p); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < LINKS; i++) { const a = points[i], b = points[i + 1], line = b.clone().sub(a), long = line.length(); m.compose(a.clone().add(b).multiplyScalar(0.5), long > 1e-5 ? q.setFromUnitVectors(up, line.divideScalar(long)) : q, V(1, long + THICK, 1)); this.rope.setMatrixAt(i, m); }
    this.rope.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } if (o instanceof THREE.InstancedMesh) o.dispose(); }); this.root.removeFromParent(); }
}
