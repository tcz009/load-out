import * as THREE from 'three';
import type { GafferRig } from '../render/gaffer-model';
import { CAB, CLIMB_SECONDS, type JimRide } from '../render/jim-ride';
import { LIFE } from '../render/person-size';
import { forkliftSpec } from './forklift-data';
import { addBox, buildForklift, type ForkliftRig } from './forklift-rigs';
import type { Spot } from './jim-spot';

/** The same number as SiteJim uses, or he would not fit his seat. */
const SIZE = LIFE;
const GROUND = 0.045;
/** The road behind the yard: how far his truck stands past the kerb, and the lap he drives. */
const BAY_OUT = 3, FIRST = 1.6, RUN = 22, RADIUS = 3.2, EASE = 1.6;
const TOP_SPEED = 3.5, CORNER_SPEED = 2.1, PULL = 1.1, BRAKE = 1.2;
const HEADING = -Math.PI / 2;
export const YARD_KERB = -9.3;
/** Now and then he has a job of his own to do; never on a shift when he has his tea out. */
export const driveShift = (shift: number) => shift % 3 === 0;

/**
 * The cab of the fleet truck is too tall in the seat for a man of Jim's build: his boots would hang and his hat would
 * be through the roof. On this truck alone the seat, wheel and right-hand levers come down, the engine cover goes
 * back, and the sill and left-hand levers get out of the way of somebody climbing in. No file is changed.
 */
function fitCab(body: THREE.Object3D): void {
  body.updateWorldMatrix(true, true);
  const toBody = body.matrixWorld.clone().invert(), p = new THREE.Vector3(), drop = CAB.seat.top - 1.1;
  body.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (let up: THREE.Object3D | null = object; up && up !== body; up = up.parent) if (/^(Steer_|Wheel_|MastTilt|Beacon)/.test(up.name)) return;
    const kind = (object.material as THREE.Material).name, there = toBody.clone().multiply(object.matrixWorld), back = there.clone().invert();
    const from = object.geometry.getAttribute('position') as THREE.BufferAttribute, to = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i += 1) {
      p.fromBufferAttribute(from, i).applyMatrix4(there);
      const x = Math.abs(p.x), { y, z } = p, w = CAB.wheel;
      const seat = x < 0.27 && ((kind === 'trim' && y > 0.93 && y < 1.105 && z > -0.38 && z < 0.14) || (kind === 'rubber' && y > 0.98 && y < 1.58 && z > -0.44 && z < -0.23) || (kind === 'trim' && y > 1.5 && y < 1.7 && z < -0.3 && z > -0.45));
      if (seat) p.y += drop;
      else if (kind === 'trim' && x < 0.05 && y > 0.94 && y < 1.46 && z > 0.22 && z < 0.32) {
        // The column leans back from the floor to the wheel.
        const up = (y - 0.95) / 0.5;
        p.set(p.x, CAB.floor + up * (w.y - 0.02 - CAB.floor), z - 0.27 + w.z + 0.16 * (1 - up));
      } else if (kind === 'rubber' && x < 0.2 && y > 1.42 && y < 1.48 && z > 0.07 && z < 0.47) {
        const far = z - 0.27, high = y - 1.45;
        p.set(p.x, w.y + far * Math.sin(w.tilt) + high * Math.cos(w.tilt), w.z + far * Math.cos(w.tilt) - high * Math.sin(w.tilt));
      } else if ((kind === 'trim' && y > 1.105 && y < 1.24 && z > -0.6 && z < -0.13) || (kind === 'paint' && y > 0.5 && y < 1.17 && z > -0.3 && z < -0.1)) p.z -= 0.3;
      else if (kind === 'paint' && x > 0.49 && y > 0.59 && y < 1.03 && z > -0.48 && z < 0.32) p.y = 0.54 + (y - 0.6) * 0.12;
      else if (kind === 'trim' && x > 0.31 && y > 0.67 && y < 0.79 && z > 0.4 && z < 0.6) p.z += 0.08; // room for his knee past the mudguard
      else if (kind === 'trim' && x > 0.595 && y > 0.66 && y < 0.98 && z > -0.3 && z < 0.05) p.set(p.x * 0.8, 0.5, z);
      else if ((kind === 'metallic' || kind === 'rubber') && x > 0.27 && x < 0.36 && y > 0.8 && y < 1.26 && z > 0.13 && z < 0.37) {
        if (p.x > 0) p.y = 0.46;
        else p.y -= y > 1 ? 0.2 : 0.26;
      }
      p.applyMatrix4(back).toArray(to, i * 3);
    }
    object.geometry.setAttribute('position', new THREE.BufferAttribute(to, 3));
    object.geometry.computeBoundingSphere();
    object.geometry.computeBoundingBox();
  });
}

/** The forklift Jim fits in, with a step each side to climb up by. `ready` once its real model is in. */
export function buildJimTruck(size = SIZE, onReady?: () => void): { root: THREE.Group; truck: ForkliftRig; dispose: () => void } {
  const truck = buildForklift(forkliftSpec('counterbalance')), root = new THREE.Group();
  let gone = false;
  root.name = 'jim-truck';
  root.add(truck.root);
  for (const side of [-1, 1]) {
    const { x: sx, y, z: sz, width, length } = CAB.step;
    addBox(truck.root, [width, 0.035, length], [side * sx, y - 0.018, sz], '#2b3038', { metal: 0.3 });
    addBox(truck.root, [0.03, 0.2, 0.05], [side * 0.6, y + 0.08, sz], '#2b3038', { metal: 0.3 });
  }
  root.scale.setScalar(size);
  root.visible = false;
  void truck.loadFleetModel().then(() => {
    if (gone || !truck.fleetModel) return;
    fitCab(truck.fleetModel.root);
    root.visible = true;
    onReady?.();
  });
  return { root, truck, dispose: () => { gone = true; truck.dispose(); } };
}

interface Point { x: number; z: number; yaw: number; bend: number; speed: number }
const GAP = 0.05;

/** Out of the bay, round the back road and into the same bay again, facing the same way. */
export function lap(x: number, z: number): Point[] {
  const arc = Math.PI * RADIUS, out: Point[] = [], full = 1 / RADIUS;
  const turnAt = (s: number, start: number) => { const d = s - start; return d <= 0 || d >= arc + EASE ? 0 : full * Math.min(1, d / EASE, (arc + EASE - d) / EASE); };
  const second = FIRST + arc + EASE + RUN, length = 2 * RUN + 2 * (arc + EASE), n = Math.round(length / GAP);
  let yaw = HEADING;
  for (let i = 0; i <= n; i += 1) {
    const s = (i / n) * length, bend = -(turnAt(s, FIRST) + turnAt(s, second));
    out.push({ x, z, yaw, bend, speed: bend ? Math.min(TOP_SPEED, Math.sqrt((CORNER_SPEED * CORNER_SPEED * full) / Math.abs(bend))) : TOP_SPEED });
    const next = yaw + (bend * length) / n / 2;
    x += (Math.sin(next) * length) / n; z += (Math.cos(next) * length) / n; yaw = next + (bend * length) / n / 2;
  }
  // He pulls away and brakes gently, and slows down before a corner.
  out[0].speed = out[n].speed = 0;
  for (let i = 1; i <= n; i += 1) out[i].speed = Math.min(out[i].speed, Math.sqrt(out[i - 1].speed ** 2 + 2 * PULL * (length / n)));
  for (let i = n - 1; i >= 0; i -= 1) out[i].speed = Math.min(out[i].speed, Math.sqrt(out[i + 1].speed ** 2 + 2 * BRAKE * (length / n)));
  return out;
}

type Stage = 'waiting' | 'turning out' | 'walking out' | 'climbing up' | 'driving' | 'climbing down' | 'turning back' | 'walking back' | 'done';

/** One job of Jim's own: he walks to his forklift, climbs in, takes it round the back road, parks and comes back. */
export class JimDrive {
  stage: Stage = 'waiting';
  readonly root: THREE.Group;
  readonly gate: number;
  private readonly truck: ForkliftRig;
  private readonly built: ReturnType<typeof buildJimTruck>;
  private readonly route: Point[];
  private readonly mark: { x: number; z: number; yaw: number };
  private ready = false;
  private wait = 2.5;
  private along = 0;
  private roll = 0;
  private speed = 0;
  private steer = 0;
  private waved = false;
  private home = 0;
  private ride: JimRide | null = null;

  constructor(parent: THREE.Object3D, private readonly spot: Spot) {
    const z = YARD_KERB - BAY_OUT;
    this.gate = spot.x;
    const x = spot.x + CAB.mark.z * SIZE;
    this.route = lap(x, z);
    this.mark = { x: spot.x, z: z + CAB.mark.x * SIZE, yaw: HEADING + CAB.mark.yaw };
    this.built = buildJimTruck(SIZE, () => { this.ready = true; });
    this.root = this.built.root;
    this.truck = this.built.truck;
    parent.add(this.root);
    this.place();
  }

  get away(): boolean { return this.stage !== 'waiting' && this.stage !== 'done'; }

  /** The ground between his mark and the gate, while he is on it or about to be. */
  get path(): Spot[] {
    if (!/turning|walking/.test(this.stage)) return [];
    return [0, 1.2, 2.4, 3.6].map((d) => ({ x: this.spot.x, z: this.spot.z - d })).filter((p) => p.z > YARD_KERB);
  }

  /** True while the job has him, so nobody else turns or moves him. */
  update(rig: GafferRig, dt: number, talking: boolean, clear: boolean): boolean {
    const { x, z } = this.spot;
    switch (this.stage) {
      case 'waiting':
        this.wait = talking || !clear || !this.ready ? Math.max(this.wait, 1) : this.wait - dt;
        if (this.wait > 0 || !rig.canWalk) return false;
        this.home = rig.root.rotation.y;
        rig.walkTo({ x, z, yaw: Math.PI });
        this.stage = 'turning out';
        return true;
      case 'turning out':
        if (!rig.walking && rig.walkTo(this.mark)) this.stage = 'walking out';
        return true;
      case 'walking out':
        if (rig.walking) return true;
        this.stage = 'climbing up';
        this.seat(rig);
        return true;
      case 'climbing up':
        this.ride!.time = Math.min(CLIMB_SECONDS, this.ride!.time + dt);
        this.wait = this.ride!.seated ? this.wait + dt : 0;
        if (this.wait > 0.5) this.stage = 'driving';
        this.seat(rig);
        return true;
      case 'driving': {
        this.drive(dt);
        this.seat(rig);
        const share = this.along / (this.route.length - 1);
        if (!this.waved && share > 0.62 && !talking) { this.waved = true; rig.react('wave', 2.2); }
        if (share >= 1) { this.stage = 'climbing down'; this.wait = 0; }
        return true;
      }
      case 'climbing down':
        this.wait += dt;
        if (this.wait > 0.6) this.ride!.time = Math.max(0, this.ride!.time - dt);
        this.seat(rig);
        if (this.ride!.time > 0) return true;
        rig.rideIn(null);
        rig.standAt(this.mark.x, GROUND, this.mark.z);
        rig.setFacing(this.mark.yaw);
        this.stage = 'turning back';
        rig.walkTo({ x: this.mark.x, z: this.mark.z, yaw: 0 });
        return true;
      case 'turning back':
        if (!rig.walking && rig.walkTo({ x, z, yaw: this.home })) this.stage = 'walking back';
        return true;
      case 'walking back':
        if (!rig.walking) this.stage = 'done';
        return true;
      default:
        return false;
    }
  }

  /** The rest of it is freed with the scene it stands in. */
  dispose(): void {
    this.built.dispose();
  }

  private point(): Point {
    const i = Math.min(this.route.length - 2, Math.floor(this.along)), a = this.route[i], b = this.route[i + 1], t = this.along - i;
    const mix = (key: keyof Point) => a[key] + (b[key] - a[key]) * t;
    return { x: mix('x'), z: mix('z'), yaw: mix('yaw'), bend: mix('bend'), speed: mix('speed') };
  }

  private drive(dt: number): void {
    const before = this.speed, now = this.point();
    this.speed = Math.max(0.05, now.speed);
    this.along = Math.min(this.route.length - 1, this.along + (this.speed * dt) / GAP);
    if (this.along >= this.route.length - 1) this.speed = 0;
    this.roll += (this.speed / (this.truck.wheelRadius * SIZE)) * dt;
    const feel = this.ride!.feel, ease = 1 - Math.exp(-4 * dt);
    feel.turn = now.bend * this.speed * this.speed;
    feel.push += (-(this.speed - before) / Math.max(dt, 1e-3) - feel.push) * ease;
    feel.bump = Math.sin(this.along * 0.31) * Math.sin(this.along * 0.083) * 0.012 * (this.speed / TOP_SPEED);
    // He looks where he is going before the truck gets there.
    const ahead = this.route[Math.min(this.route.length - 1, Math.floor(this.along + 1.4 / GAP))];
    feel.look += (Math.max(-0.6, Math.min(0.6, ahead.bend * 1.9)) - feel.look) * ease;
    this.steer = Math.atan(now.bend * 1.9 * SIZE) / 0.58;
    this.place();
  }

  private place(): void {
    const { x, z, yaw } = this.point();
    this.root.position.set(x, GROUND, z);
    this.root.rotation.y = yaw;
    this.truck.syncFleet({ steer: Math.max(-1, Math.min(1, this.steer)), roll: this.roll, lift: 0.05, tilt: 0.25, shift: 0 });
  }

  private seat(rig: GafferRig): void { this.ride = rig.rideIn({ x: this.root.position.x, y: GROUND, z: this.root.position.z, yaw: this.root.rotation.y }); }
}
