import * as THREE from 'three';
import { buildJimTruck } from '../../forklift/jim-truck';
import type { CrewKitDef } from '../../game/progression';
import type { Owned } from '../dispose-scene';
import type { GafferRig } from '../gaffer-model';
import { CLIMB_SECONDS } from '../jim-ride';
import { readyJimV3 } from '../jim-v3';
import { SiteJim, type SiteVoice } from '../site-jim';
import { nextBeat, type EndBeat } from './beats';

/**
 * The end of a job: Jim rolls up on his forklift with his tea, says his piece, gives a thumbs up and has a sip. Any job
 * can use it: it needs the way in, where he stops, and somebody to play the line when he asks for it.
 */
export type Pt = readonly [number, number];
export interface Route { from: Pt; bend: readonly [Pt, Pt]; to: Pt }
const TOP = 3.4, PULL = 1.4, BRAKE = 1.5, STEP = 0.05;
interface Mark { x: number; z: number; yaw: number; bend: number; speed: number }

/** Every few centimetres of the way in: where, which way and how fast. He is already rolling when he comes into view. */
export function rollIn({ from, bend, to }: Route): Mark[] {
  const at = (t: number): Pt => { const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], p = [from, ...bend, to]; return [0, 1].map((k) => p.reduce((sum, q, i) => sum + q[k] * w[i], 0)) as unknown as Pt; };
  const fine: Pt[] = Array.from({ length: 801 }, (_, i) => at(i / 800)), out: Mark[] = [];
  let walked = 0, next = 0;
  for (let i = 1; i < fine.length; i += 1) {
    const [ax, az] = fine[i - 1], [bx, bz] = fine[i], d = Math.hypot(bx - ax, bz - az);
    for (; next <= walked + d; next += STEP) { const k = (next - walked) / d; out.push({ x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az), bend: 0, speed: TOP }); }
    walked += d;
  }
  for (let i = 1; i < out.length; i += 1) out[i].bend = Math.atan2(Math.sin(out[i].yaw - out[i - 1].yaw), Math.cos(out[i].yaw - out[i - 1].yaw)) / STEP;
  // Smoothed, so his wheels never jump from one lock to another.
  const raw = out.map((m) => m.bend);
  out.forEach((m, i) => { let sum = 0, n = 0; for (let k = Math.max(0, i - 12); k <= Math.min(raw.length - 1, i + 12); k += 1) { sum += raw[k]; n += 1; } m.bend = sum / n; });
  out[out.length - 1].speed = 0;
  for (let i = out.length - 2; i >= 0; i -= 1) out[i].speed = Math.min(TOP, Math.sqrt(out[i + 1].speed ** 2 + 2 * BRAKE * STEP));
  for (let i = 1; i < out.length; i += 1) out[i].speed = Math.min(out[i].speed, Math.sqrt(out[i - 1].speed ** 2 + 2 * PULL * STEP));
  return out;
}

export type JimRollStage = 'waiting' | 'driving' | EndBeat;
export class JimRollsUp {
  stage: JimRollStage = 'waiting';
  readonly root = new THREE.Group();
  /** He has stopped: play his line now. */
  onStopped?: () => void;
  speed = 0;
  private readonly built: ReturnType<typeof buildJimTruck>;
  private readonly jim: SiteJim;
  private readonly route: Mark[];
  private loaded = false;
  private wanted = false;
  private along = 0;
  private roll = 0;
  private clock = 0;
  private wait = 0;
  private mug = false;

  constructor(parent: THREE.Object3D, options: { kit: CrewKitDef; route: Route; reducedMotion: boolean; voice: () => SiteVoice; size?: number }) {
    const size = options.size ?? 1;
    this.route = rollIn(options.route);
    this.built = buildJimTruck(size, () => { this.loaded = true; });
    this.root.add(this.built.root);
    const end = this.route[this.route.length - 1];
    this.jim = new SiteJim(this.root, { kit: options.kit, x: end.x, y: 0, z: end.z, size, reducedMotion: false, voice: options.voice });
    this.jim.errand = (rig, dt, talking) => { this.act(rig, dt, talking); return true; };
    if (options.reducedMotion) this.along = this.route.length - 1;
    this.root.visible = false;
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
    parent.add(this.root);
  }

  /** Off he goes, as soon as he and his truck are loaded. */
  start(): void { this.wanted = true; }
  /** He and his truck are both in, so they can be drawn once before anybody needs them. */
  get ready(): boolean { return this.loaded && !!readyJimV3(); }
  get here(): boolean { return this.stage !== 'waiting' && this.stage !== 'driving'; }
  /** Where he is, and where he stops. */
  get at(): THREE.Vector3 { return this.built.root.position; }
  get mark(): Readonly<Mark> { return this.route[this.route.length - 1]; }
  /** How much of the way in is left, in metres. */
  get left(): number { return (this.route.length - 1 - this.along) * STEP; }

  update(dt: number, camera: THREE.Camera): void { this.clock += dt; this.jim.update(dt, this.clock, camera); }

  dispose(borrowed: Set<Owned>): void { this.jim.dispose(borrowed); this.built.dispose(); this.root.removeFromParent(); }

  private act(rig: GafferRig, dt: number, talking: boolean): void {
    if (!this.mug) { this.mug = true; rig.setTea('in hand'); }
    const now = this.point(), root = this.built.root;
    root.position.set(now.x, 0, now.z);
    root.rotation.y = now.yaw;
    const ride = rig.rideIn({ x: now.x, y: 0, z: now.z, yaw: now.yaw });
    if (!ride) return;
    ride.time = CLIMB_SECONDS;
    if (this.stage === 'waiting' && this.wanted && this.loaded) { this.stage = 'driving'; this.root.visible = true; this.speed = now.speed; }
    const before = this.speed;
    if (this.stage === 'driving') {
      this.speed = Math.max(0.05, now.speed);
      this.along = Math.min(this.route.length - 1, this.along + (this.speed * dt) / STEP);
      if (this.along >= this.route.length - 1) { this.speed = 0; this.stage = 'stopped'; this.wait = 0; }
    } else if (this.stage !== 'waiting') this.wait += dt;
    this.roll += (this.speed / this.built.truck.wheelRadius) * dt;
    ride.moving = this.stage === 'driving';
    const feel = ride.feel, ease = 1 - Math.exp(-4 * dt);
    feel.turn = now.bend * this.speed * this.speed;
    feel.push += (-(this.speed - before) / Math.max(dt, 1e-3) - feel.push) * ease;
    feel.bump = Math.sin(this.along * 0.31) * Math.sin(this.along * 0.083) * 0.012 * (this.speed / TOP);
    this.built.truck.syncFleet({ steer: THREE.MathUtils.clamp(Math.atan(now.bend * 1.9) / 0.58, -1, 1), roll: this.roll, lift: 0.05, tilt: 0.25, shift: 0 });
    // Parked, he sits round to whoever built it: his left side is the open one.
    feel.round += ((this.here ? 0.85 : 0) - feel.round) * (1 - Math.exp(-3.2 * dt));
    feel.look += ((this.here ? 0.45 : THREE.MathUtils.clamp(now.bend * 1.9, -0.6, 0.6)) - feel.look) * ease;
    if (this.stage === 'waiting' || this.stage === 'driving') return;
    const next = nextBeat(this.stage, this.wait, talking);
    if (!next) return;
    this.stage = next; this.wait = 0;
    if (next === 'talking') this.onStopped?.(); else if (next === 'thumbs up') rig.react('cheer', 2.4);
  }

  private point(): Mark {
    const i = Math.min(this.route.length - 2, Math.floor(this.along)), a = this.route[i], b = this.route[i + 1], t = this.along - i;
    const mix = (key: keyof Mark) => a[key] + (b[key] - a[key]) * t;
    return { x: mix('x'), z: mix('z'), yaw: mix('yaw'), bend: mix('bend'), speed: mix('speed') };
  }
}
