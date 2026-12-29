import * as THREE from 'three';
import type { CrewActor, CrewSkin } from '../crew-skin';
import type { FleetGlb } from '../fleet-glb';
import type { Way } from './crew-turns-up';
import { PALM, type Portrait } from './portrait';

/**
 * Turning up at the wheel of one of the game's own trucks. The supplied cabs are solid with dark glass, so the driver's
 * window is wound down here: the pane is cut out of this one truck's copy of the shape and there is a cab behind it.
 * They drive in, stop, turn to the window and say their piece from there. Trucks face +z and drive on the right-hand seat.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), ease = (t: number) => { const u = THREE.MathUtils.clamp(t, 0, 1); return u * u * (3 - 2 * u); };
/** The open window and the inside of the 7.5 tonne cab, and where the driver sits in it. */
export const CAB = {
  hole: new THREE.Box3(V(-1.4, 1.83, 0.47), V(-0.9, 2.6, 1.4)), inside: new THREE.Box3(V(-1.12, 1.81, 0.12), V(1.1, 2.7, 1.98)),
  seat: V(-0.8, 0.76, 0.96), wheel: V(-0.68, 2, 1.48), turn: -1.3,
} as const;
/** Metres a second squared, on the brakes. */
const BRAKE = 1.7;
/** Which way a hand points when it is round the rim. */
const ALONG = V(0, 1, 0.3);
/** Top of the door, where a 3D driver's right hand takes hold of it, and where their fist goes out with the thumb up. */
const LEDGE = V(-1.12, 1.88, 0.72), OUT = V(-1.38, 2.04, 0.72);

type Corner = number[];
/** What is left of a triangle outside the box: each side of the box in turn keeps what is beyond it and passes on the rest. */
function outside(tri: Corner[], box: THREE.Box3): Corner[][] {
  const out: Corner[][] = []; let rest = tri;
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    const edge = sign < 0 ? box.min.getComponent(axis) : box.max.getComponent(axis), far = (c: Corner) => (c[axis] - edge) * sign, beyond: Corner[] = [], within: Corner[] = [];
    rest.forEach((a, i) => { const b = rest[(i + 1) % rest.length], da = far(a), db = far(b); (da > 0 ? beyond : within).push(a); if (da > 0 !== db > 0) { const k = da / (da - db), c = a.map((v, n) => v + (b[n] - v) * k); beyond.push(c); within.push(c); } });
    if (beyond.length > 2) out.push(beyond);
    if (within.length < 3) return out;
    rest = within;
  }
  return out;
}
/** A copy of the shape with everything inside the box taken away. The original if nothing is. */
export function cutOut(shape: THREE.BufferGeometry, box: THREE.Box3): THREE.BufferGeometry {
  const names = Object.keys(shape.attributes), sizes = names.map((n) => shape.attributes[n].itemSize), first = names.indexOf('position'), order = [first, ...names.keys()].filter((v, i, all) => all.indexOf(v) === i);
  const count = shape.index?.count ?? shape.attributes.position.count, flat: number[][] = names.map(() => []); let cut = false;
  const corner = (i: number): Corner => { const v = shape.index ? shape.index.getX(i) : i; return order.flatMap((n) => Array.from({ length: sizes[n] }, (_, k) => shape.attributes[names[n]].getComponent(v, k))); };
  const push = (c: Corner) => { let at = 0; for (const n of order) for (let k = 0; k < sizes[n]; k++) flat[n].push(c[at++]); };
  for (let i = 0; i < count; i += 3) {
    const tri = [corner(i), corner(i + 1), corner(i + 2)], clear = [0, 1, 2].some((a) => tri.every((c) => c[a] <= box.min.getComponent(a)) || tri.every((c) => c[a] >= box.max.getComponent(a)));
    if (clear) { tri.forEach(push); continue; }
    cut = true; for (const p of outside(tri, box)) for (let k = 1; k < p.length - 1; k++) { push(p[0]); push(p[k]); push(p[k + 1]); }
  }
  if (!cut) return shape;
  const g = new THREE.BufferGeometry(); names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(flat[i], sizes[i]))); g.computeBoundingSphere(); return g;
}

/** How high their lap is in the cab, just under the hem of the vest. */
const LAP = 1.777;

export class AtTheWheel implements Way {
  readonly seconds: number;
  /** In the driver's own space, once turned to the window: right hand on the sill or put out with the thumb up, left still on the wheel. */
  readonly hands: { rest: readonly [THREE.Vector3, THREE.Vector3]; raised: THREE.Vector3; hold: THREE.Vector3 };
  private readonly fitted: THREE.Mesh[] = [];
  private readonly made: { dispose(): void }[] = [];
  private readonly rim: THREE.Mesh;
  /** Their wrists with both hands on the wheel, facing the road, in the driver's own space. */
  private readonly wrists: THREE.Vector3[];
  private skin: CrewSkin | null = null;

  constructor(private readonly who: Portrait, private readonly truck: FleetGlb, private readonly drive: { x: number; from: number; to: number; pace: number }) {
    const { hole, inside, seat, wheel } = CAB, body = truck.node(truck.code); if (!body) throw Error('This truck has no cab to open: ' + truck.code);
    let opened = false;
    body.traverse((o) => { if (!(o instanceof THREE.Mesh) || o.parent !== body && o !== body) return; const g = cutOut(o.geometry, hole); if (g === o.geometry) return; opened = true; o.geometry.dispose(); o.geometry = g; });
    if (!opened) throw Error('The cab has changed: there is nothing where its window was');
    const add = (shape: THREE.BufferGeometry, colour: number, at?: THREE.Vector3, side: THREE.Side = THREE.FrontSide) => { const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9, side })); if (at) m.position.copy(at); m.receiveShadow = true; this.fitted.push(m); this.made.push(shape, m.material); truck.root.add(m); return m; };
    const size = inside.getSize(V(0, 0, 0)), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
    add(box(size.x, size.y, size.z), 0x353b42, inside.getCenter(V(0, 0, 0)), THREE.BackSide);
    add(box(0.5, 0.95, 0.12), 0x2c3138, V(seat.x + 0.08, 1.95, 0.42)); add(box(0.3, 0.2, 0.09), 0x2c3138, V(seat.x + 0.08, 2.5, 0.42));
    add(box(2.1, 0.14, 0.3), 0x23272c, V(0, 1.87, 1.82));
    this.rim = add(new THREE.TorusGeometry(0.2, 0.017, 8, 26), 0x17191c, wheel); this.rim.rotation.x = -0.5; const spoke = add(box(0.38, 0.045, 0.02), 0x17191c); spoke.removeFromParent(); this.rim.add(spoke);
    // The rubber round the opening, as drawn on a real door.
    const { min, max } = hole, x = -1.172; for (const [y0, y1, z0, z1] of [[min.y - 0.025, min.y + 0.012, min.z - 0.02, max.z + 0.02], [max.y - 0.012, max.y + 0.025, min.z - 0.02, max.z + 0.02], [min.y, max.y, min.z - 0.025, min.z + 0.012], [min.y, max.y, max.z - 0.012, max.z + 0.025]]) add(box(0.05, y1 - y0, z1 - z0), 0x15171a, V(x, (y0 + y1) / 2, (z0 + z1) / 2));
    truck.root.add(who.actor.root); for (const o of who.actor.root.children) if (['thigh', 'shin', 'boot'].includes(o.name)) o.visible = false;
    const own = (p: THREE.Vector3) => this.own(p), rim = (a: number) => this.round(a), hold = ALONG.clone().applyAxisAngle(V(0, 1, 0), -CAB.turn), sill = own(V(-1.13, 1.885, 0.66));
    who.hold(0, 'grip'); who.hold(1, 'grip');
    // The palm goes where the hand points, so it takes a few goes to put it on the rim.
    const wrists = (want: readonly [THREE.Vector3, THREE.Vector3], along: readonly [THREE.Vector3 | null, THREE.Vector3]) => {
      const out = want.map((p, i) => (along[i] ? p.clone().add(V(i ? -PALM.side : PALM.side, 0, -PALM.along)) : p.clone())) as [THREE.Vector3, THREE.Vector3];
      for (let n = 0; n < 5; n++) { who.actor.pose(0, false, 0, 1, 0, { hands: out }); who.settle(along); want.forEach((p, i) => { if (along[i]) out[i].add(p.clone().sub(who.palm(i as 0 | 1))); }); }
      return out;
    };
    this.wrists = wrists([rim(Math.PI - 0.25).sub(seat), rim(0.25).sub(seat)], [ALONG, ALONG]);
    this.hands = { rest: wrists([sill, own(rim(0.25))], [null, hold]), raised: own(V(-1.36, 2.02, 0.68)), hold };
    const way = drive.to - drive.from; this.seconds = way / drive.pace + drive.pace / (2 * BRAKE); this.place(who.actor, 0); truck.root.visible = false;
  }

  /** Their finished 3D body, worn by the same figure: it holds the wheel with real fists. */
  wear(skin: CrewSkin): void { this.skin = skin; for (const o of this.who.actor.root.children) if (o !== skin.root) o.visible = false; skin.seated = true; skin.thumbAt.copy(this.own(OUT)); this.lap(); }
  /** Their own legs are folded away in the cab, so jeans go on the seat under the vest, knees to the road. Without them the body stops in mid air above the sill. */
  private lap(): void {
    const { seat } = CAB, cloth = new THREE.MeshStandardMaterial({ color: 0x35475c, roughness: 0.95 }), hips = new THREE.SphereGeometry(1, 20, 12), leg = new THREE.CapsuleGeometry(0.075, 0.36, 6, 14); this.made.push(cloth, hips, leg);
    const put = (g: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = new THREE.Mesh(g, cloth); m.name = 'lap'; m.position.set(x, y, z); m.receiveShadow = true; this.fitted.push(m); this.truck.root.add(m); return m; };
    put(hips, seat.x, LAP, seat.z).scale.set(0.255, 0.085, 0.28); for (const side of [-0.12, 0.12]) put(leg, seat.x + side, LAP, seat.z + 0.24).rotation.x = Math.PI / 2;
  }
  /** A point of the truck in the driver's own space, turned to the window. */
  private own(p: THREE.Vector3): THREE.Vector3 { return p.clone().sub(CAB.seat).applyAxisAngle(V(0, 1, 0), -CAB.turn); }
  /** A point on the rim, by the angle round it. */
  private round(a: number): THREE.Vector3 { return V(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0).applyEuler(this.rim.rotation).add(CAB.wheel); }

  /** Where the truck is, `time` seconds in. */
  at(time: number): number {
    const { from, to, pace } = this.drive, slow = pace / BRAKE, left = this.seconds - Math.min(time, this.seconds);
    return left < slow ? to - (BRAKE * left * left) / 2 : from + pace * time;
  }

  place(actor: CrewActor, time: number): void {
    const { truck, who, drive } = this, z = this.at(time), { seat } = CAB;
    truck.root.visible = true; truck.root.position.set(drive.x, 0, z); truck.rollWheels(z - drive.from);
    // Eyes on the road until they have all but stopped, then round to the window.
    const round = ease((time - this.seconds + 0.75) / 0.75), yaw = CAB.turn * round; actor.root.position.copy(seat); actor.root.rotation.set(0, yaw, 0);
    const turned = (p: THREE.Vector3) => p.clone().applyAxisAngle(V(0, 1, 0), -yaw), over = 0.07 * Math.sin(Math.PI * round), on = round < 0.3;
    if (this.skin) { this.grasp(actor, this.skin, round, turned); return; }
    who.hold(0, on ? 'grip' : 'rest'); who.hold(1, 'grip');
    actor.pose(0, false, 0, 1, 0, { hands: this.wrists.map((p, i) => turned(p).lerp(this.hands.rest[i], round).add(V(0, over, 0))) }); who.settle([on ? ALONG : null, turned(ALONG)]);
  }

  /** Left fist on the rim throughout. The right one leaves it for the top of the door, with a little lift on the way over. */
  private grasp(actor: CrewActor, skin: CrewSkin, round: number, turned: (p: THREE.Vector3) => THREE.Vector3): void {
    const { L, R } = skin.grips, seat = actor.root.position, put = (p: THREE.Vector3) => turned(p.sub(seat));
    // They shift in off the door as they come round, or a stout elbow would go through it.
    seat.x += 0.14 * Math.sin(Math.PI * round);
    actor.pose(0, false, 0, 0); L.at.copy(put(this.round(0.25))); L.along.copy(turned(ALONG)).normalize(); L.weight = R.weight = 1;
    R.at.copy(put(this.round(Math.PI - 0.25).lerp(LEDGE, round).add(V(0.08, 0.1, 0).multiplyScalar(Math.sin(Math.PI * round))))); R.along.copy(turned(ALONG.clone().normalize().lerp(V(0, 0, 1), round))).normalize();
    // On its way to the thumb, or back, the hand comes in and up first: straight out, the elbow would go through the door.
    const way = Math.sin(Math.PI * skin.thumbsUp); if (way > 0) R.at.add(turned(V(0.14, 0.15, 0)).multiplyScalar(way));
  }

  /** The truck itself belongs to whoever loaded it. */
  dispose(): void { for (const m of this.fitted) m.removeFromParent(); for (const d of this.made) d.dispose(); }
}
