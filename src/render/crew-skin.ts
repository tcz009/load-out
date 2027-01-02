import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';
import { releaseBorrowedResources, rememberBorrowedResources, type Owned } from './dispose-scene';
import type { makeMojoCrew, Rail } from '../barrier/mojo-crew-actor';
import { mendHands } from './crew-hands';
import { blinkAmountAt, mulberry32 } from './gaffer-animation';
import { JimArm, handFrame } from './jim-arm';
import type { HoldName } from './hand-holds';
import { SAMPLES, SIDES, STRIDES, TOE_OFF, clearance, readJimGait, soleBottom, type BootSole, type JimGait, type Side } from './jim-gait';
import { EASED, NEW_EYES, aimEyes, lookAt, type EyeBuild } from './eye-aim';
import { dressJim, jimStudio, liveEyes, type LiveFace } from './jim-skin';
import { paintedEyes, type PaintedFace } from './painted-eyes';
import { jimSkyTexture } from './jim-sky';
import { JimLegs, type FootTarget } from './jim-walk';

/**
 * A finished 3D person laid over a working crew figure. The job still moves and poses the plain figure; this reads where
 * its hands, back and boots are meant to be and puts a real body there, with Jim's walk, arms and legs. Nothing in a job
 * changes, and if the model cannot be loaded the plain figure simply stays. How the models are made: scripts/crew-3d.
 */
export const CREW_SKINS = { sound: 'assets/models/crew/sound-adae4c92.glb', medic: 'assets/models/crew/medic-a4786704.glb', jake: 'assets/models/crew/jake-6c1949ac.glb', rigger: 'assets/models/crew/rigger-f3a4c8f9.glb', colin: 'assets/models/crew/colin-87b1de39.glb', terry: 'assets/models/crew/terry-3a644291.glb', lee: 'assets/models/crew/lee-42a4fe49.glb', sam: 'assets/models/crew/sam-e1cefd16.glb', dj: 'assets/models/crew/dj-c2571238.glb', maya: 'assets/models/crew/maya-8fdac99c.glb', rosa: 'assets/models/crew/rosa-7100549f.glb' } as const;
export type CrewSkinId = keyof typeof CREW_SKINS;
export type CrewActor = ReturnType<typeof makeMojoCrew>['actors'][number];

export interface CrewTemplate { scene: THREE.Object3D; idle: THREE.AnimationClip; gait: JimGait; /** The walk as it was before every boot rolled on its toe cap, for the jobs passed with it. */ passed(): JimGait }
const ready = new Map<CrewSkinId, Promise<CrewTemplate | null>>();

export function readCrewTemplate(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): CrewTemplate {
  const clip = (name: string) => { const c = gltf.animations.find((a) => a.name === name); if (!c) throw new Error(`Crew model has no ${name}`); return c; };
  mendHands(gltf.scene);
  let old: JimGait | null = null;
  return { scene: gltf.scene, idle: clip('Idle'), gait: readJimGait(gltf.scene, clip('Idle'), clip('Walk'), true), passed: () => (old ??= readJimGait(gltf.scene, clip('Idle'), clip('Walk'))) };
}

/** Null when it cannot be had; the next job asks again. */
export function loadCrewSkin(id: CrewSkinId): Promise<CrewTemplate | null> {
  let wait = ready.get(id);
  if (!wait) {
    wait = new GLTFLoader().loadAsync(PUBLIC_BASE_URL + CREW_SKINS[id]).then(readCrewTemplate).catch((error) => {
      console.warn(`Crew model ${id} is unavailable`, error);
      ready.delete(id);
      return null;
    });
    ready.set(id, wait);
  }
  return wait;
}

/** Longest and shortest step, in metres, and how a step grows with speed. */
const STEP = { most: 0.62, least: 0.26, base: 0.27, perSpeed: 0.23, aside: 0.3, back: 0.44 };
/** Colin's legs are short for the step everybody takes: in a corner the hips sank to 71% of their height. This step is made to the legs, and a boot left too far
 * off does not wait its turn. Colin alone: on Lee and Rosa the same drops an ordinary corner faster than today. Tested in walk-of-colin.test.ts. */
export const SHORT_LEGS: Record<string, { step: number; far: number; hurry: number }> = { Colin: { step: 0.6, far: 0.45, hurry: 1.2 } };
/** How far behind its place a boot is when it leaves the ground, in steps, with a little to spare; and the most a step is hurried for one that would be further. */
const BEHIND = 0.88, HURRY = 2.6;
/** How much shorter a step is on the turn, and the turning, in radians a second, at which it is: the boot on the outside has further to go, and pulled the hips down by as much as 18 cm. */
const ROUND_STEP = { less: 0.2, at: 2.4 };
const SETTLE_SECONDS = 0.3;
/** A boot this far off its place, or turned this far, is picked up and put right. */
const OFF = 0.07, TWISTED = 0.5;
/** How far he can sink and fold to reach the floor. */
const SINK = 0.46, FOLD = 1.4;
/** Hips that can go no lower leave the rest to the back: this much further over. */
const DEEP = 1.25;
/** Share of a bow taken by the hips, the small of the back and the chest. */
const ALONG = new THREE.Vector3();
/** How far over: at least what the job asks. Leaning back against a load holds until the hands need more. */
/** Read between the moments the walk was measured at: at the nearest one alone a boot in the air goes 9 cm in one picture and 1 in the next, and the hips jump after it. */
const between = (list: readonly number[], at: number): number => { const i = Math.max(0, Math.min(list.length - 1, Math.floor(at))), j = Math.min(list.length - 1, i + 1); return lerp(list[i], list[j], clamp(at - i, 0, 1)); };
/** The fastest the hips come down to a boot, metres a second, the highest a heel goes up and how fast, radians. */
/** How fast the hips come down to a boot, metres a second: a heel lifts a little sooner instead. At the first figure, still used where the walk was passed, the head went down with them at over a metre a second. */
const DOWN = { passed: 0.9, now: 0.7 }, HEEL_MOST = 0.9, HEEL_UP = 7, BALL = new THREE.Vector3(), SIDE = new THREE.Vector3(), HEEL = new THREE.Quaternion();
const bow = (need: number, bend: number): number => (need > 0 ? Math.max(bend, need * FOLD) : bend);
const BOW = [0.42, 0.26, 0.32] as const; const PLUMB = BOW[0] + BOW[1] + BOW[2];
/** Jim's arms go round Jim. On anybody slimmer they hang closer, with the palms to the legs. */
const PALM_ROLL = 0.45;
const HANG = 0.17 /* or person.json armsIn */, TURN_IN = 0.8;
const LOST = 0.4, SNAP = 0.6;
/** A boot with less than this much of it over an edge is put down short of it, and this far off: its tip goes 3 cm further as the heel comes up. */
const EDGE = { over: 0.16, spare: 0.05 };
/** Most ground walked in one go. A long frame is walked in several, or a boot misses its turn and is left behind. */
const PACE_BIT = 0.08;
/** Seconds of turning a boot is put down ahead of the body, and the most of it in radians. */
/** Going the opposite way, within 8 degrees. */
const ABOUT = -0.99;
const LEAD = 0.28, MOST_LEAD = 0.6;
/** Fewer dots than this from boots to hat and the lighter figure takes over; it goes back a little later, so nobody flickers. */
export const FAR_DOTS = 150; const BACK_DOTS = 1.12;

/** Bent down, a soft sole may show this much under the floor, metres. */
const GIVE = 0.003;
/** Upright and on the move, a toe cap may press this far in as the heel comes up, and no further. */
const TRODDEN = 0.01;
/** How high up a boot its underside is measured: a toe cap turns up a good way, and comes down first when the heel lifts. And the longest sole that rolls as Jim's does. */
const TOE_CAP = 0.06, LONG_SOLE = 0.23;
interface WholeBoot { sole: Record<Side, BootSole>; /** How much less a long boot rolls over its toes. */ roll: number; /** In an ordinary step the whole boot goes into the floor as its heel comes up: the walk never knew how long it is. */ digs: boolean; /** All round and under each boot, across and ahead of its ankle, every few centimetres. */ outline: Record<Side, readonly (readonly [number, number])[]> }
const wholeBoots = new WeakMap<JimGait, WholeBoot>();
/** The whole underside of both boots, toe cap and all, once for each person: the walk's own sole is only what touches the ground standing. */
function readBoots(model: THREE.Object3D, gait: JimGait): WholeBoot {
  const known = wholeBoots.get(gait); if (known) return known;
  model.updateWorldMatrix(true, true);
  const p = new THREE.Vector3(), q = new THREE.Vector3(); let tip = 0.01, flat = 0.01; const cells = { L: new Map<string, [number, number]>(), R: new Map<string, [number, number]>() };
  const read = (s: Side): BootSole => {
    const foot = model.getObjectByName('foot' + s)!, toe = model.getObjectByName('toe' + s)!, toFoot = foot.matrixWorld.clone().invert(), toToe = toe.matrixWorld.clone().invert(), ankle = foot.getWorldPosition(new THREE.Vector3()), heel = ankle.z, f: number[] = [], t: number[] = [], share: number[] = [];
    model.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh) || /_Far/.test(o.name) || /_Far/.test(o.parent?.name ?? '')) return;
      const { skinIndex, skinWeight } = o.geometry.attributes, bones = o.skeleton.bones;
      for (let i = 0; i < skinIndex.count; i++) {
        let onToe = 0, onFoot = 0; for (let k = 0; k < 4; k++) { const b = bones[skinIndex.getComponent(i, k)].name, w = skinWeight.getComponent(i, k); if (b === toe.name) onToe += w; else if (b === foot.name) onFoot += w; }
        if (onToe + onFoot < 0.5) continue; o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); if (p.y > TOE_CAP) continue;
        { const x = p.x - ankle.x, z = p.z - ankle.z; cells[s].set(`${Math.round(x / 0.02)} ${Math.round(z / 0.02)}`, [x, z]); } share.push(onToe / (onToe + onFoot)); f.push(...q.copy(p).applyMatrix4(toFoot).toArray()); t.push(...q.copy(p).applyMatrix4(toToe).toArray()); tip = Math.max(tip, p.z - heel); if (p.y <= 0.006) flat = Math.max(flat, p.z - heel);
      }
    });
    return { foot: new Float32Array(f), toe: new Float32Array(t), toeShare: new Float32Array(share), hinge: toe.position.clone() };
  };
  const made: WholeBoot = { sole: { L: read('L'), R: read('R') }, roll: 1, digs: false, outline: { L: [...cells.L.values()], R: [...cells.R.values()] } }; if (gait.long) { wholeBoots.set(gait, made); return made; } const all = Math.min(1, LONG_SOLE / tip) ** 2; if (all < 0.9 * Math.min(1, LONG_SOLE / flat) ** 2) made.roll = all; // else the walk knew this boot's length already
  if (made.roll < 1) {
    const turn = new THREE.Quaternion(), toe = new THREE.Quaternion();
    made.digs = SIDES.some((s) => gait[s].cycle.some((c, i) => { if (i > TOE_OFF * SAMPLES) return false; turn.copy(c.turn).multiply(gait[s].stand.turn); toe.copy(turn).multiply(c.toe); return soleBottom(gait[s].sole, turn, toe) - soleBottom(made.sole[s], turn, toe) > 0.03; }));
  }
  wholeBoots.set(gait, made); return made;
}

/** How thick the back of the thigh and the front of the shin are, clothes and all, from hip to knee and knee to ankle; how far the seat is below the hips; and how far the hips can come down with the boots under them. */
interface Legs { ham: readonly number[]; shin: readonly number[]; seat: number; sink: number }
const thick = new WeakMap<THREE.Object3D, Legs>();
/** The lowest a bent leg gets, from the heights of its joints. */
function lowest(hip: number, knee: number, ankle: number, upper: number, lower: number, u: Omit<Legs, 'sink'>): number {
  const level = (rise: number, len: number) => Math.sqrt(Math.max(0, 1 - (rise / len) ** 2)), a = level(knee - hip, upper), b = level(knee - ankle, lower), n = u.ham.length; let low = hip - u.seat;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; low = Math.min(low, lerp(hip, knee, t) - u.ham[i] * a, lerp(knee, ankle, t) - u.shin[i] * b); }
  return low;
}
function readLegs(model: THREE.Object3D, back: (sink: number, fold: number) => number): Legs {
  const known = thick.get(model); if (known) return known;
  model.updateWorldMatrix(true, true);
  const place = (n: string) => model.getObjectByName(n)!.getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3(), hip = place('thighL'), knee = place('shinL'), ankle = place('footL'), BINS = 8, ham = new Array<number>(BINS).fill(0), shin = new Array<number>(BINS).fill(0); let seat = 0;
  model.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh) || /_Far/.test(o.name) || /_Far/.test(o.parent?.name ?? '')) return;
    const { skinIndex, skinWeight } = o.geometry.attributes, bones = o.skeleton.bones;
    for (let i = 0; i < skinIndex.count; i++) {
      let most = 0, main = ''; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); if (w > most) { most = w; main = bones[skinIndex.getComponent(i, k)].name; } }
      if (main !== 'hips' && main !== 'thighL' && main !== 'shinL') continue; o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
      if (main === 'hips') { seat = Math.max(seat, hip.y - p.y); continue; }
      const [a, b, list, way] = main === 'thighL' ? [hip, knee, ham, -1] as const : [knee, ankle, shin, 1] as const, t = clamp((a.y - p.y) / (a.y - b.y), 0, 0.999), n = Math.floor(t * BINS);
      list[n] = Math.max(list[n], (p.z - lerp(a.z, b.z, t)) * way);
    }
  });
  const upper = hip.distanceTo(knee), lower = knee.distanceTo(ankle); let sink = 0;
  for (; sink < hip.y - ankle.y; sink += 0.005) {
    const y = hip.y - sink, dz = ankle.z - (hip.z - back(sink, 1)), dy = ankle.y - y, way = Math.hypot(dz, dy), d = Math.min(way, (upper + lower) * 0.999), a = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - a * a));
    if (lowest(y, y + (dy / way) * a + (dz / way) * h, ankle.y, upper, lower, { ham, shin, seat }) < -GIVE) break;
  }
  const made = { ham, shin, seat, sink }; thick.set(model, made); return made;
}

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const near = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Something round, like a rope, closed in a fist: where the middle of it is and which way it runs, towards the thumb. Both in the figure's own space. */
export interface Grip {
  readonly at: THREE.Vector3; readonly along: THREE.Vector3; weight: number;
  /** Which way the knuckles lie from the wrist, when a job knows better than the arm's own line. No wrist is ever bent past WRIST for it. */ fingers: THREE.Vector3 | null;
  /** 0 a flat hand, 1 a closed fist. */ curl: number;
  /** One of the shared holds (hand-holds.ts) in place of a plain fist: the fingers shut on the thing itself, and `at` is the middle of it. Goes with `fingers`. */ hold?: HoldName | null;
  /** Which way the elbow goes, when straight down would put it through something. */ elbow: THREE.Vector3 | null;
}
export const newGrip = (): Grip => ({ at: new THREE.Vector3(), along: new THREE.Vector3(0, 1, 0), weight: 0, fingers: null, curl: 1, elbow: null });
/** The most a wrist bends to hold something, in radians. */
export const WRIST = 0.7;
/** Legs hung in a harness: one knee a little higher, boots ahead of them, toes dropped. Metres above and ahead of standing, and radians. */
const HUNG: Record<Side, { up: number; ahead: number; toes: number }> = { L: { up: 0.19, ahead: 0.27, toes: 0.3 }, R: { up: 0.09, ahead: 0.17, toes: 0.45 } };

/** Sat at the controls of a machine. Everything is in the figure's own space, in metres and radians. */
export interface Sat {
  /** Middle between the two hip joints. */ hips: THREE.Vector3;
  /** The back: forward, round to their left, and over to their right shoulder's side. */ on: number; round: number; over: number;
  /** The face against the chest: round to their left, down, and over. */ neck: number; nod: number; tilt: number;
  /** Eyes only, round to their left, when they look somewhere the head does not. */ eyes?: number;
  /** How far the small of the back sinks into the seat and the chest comes over it. */ slouch: number;
  /** Where each sole is, middle under the ankle, how far its toes are up and how far they point out. */ feet: Record<Side, { at: THREE.Vector3; up: number; out: number }>;
}
/** Sat down: how straight an arm may get, where the wrist is from the middle of its fist, how far a shoulder comes forward (radians), and how gently that starts. */
const REACH = 0.978, FIST = { along: 0.088, up: 0.034 }, SHRUG = 0.42, SOFT = 0.012;
/** What both hands are on: a bar, or two places, or with one hand only. */
interface Held { readonly hands: readonly THREE.Vector3[]; readonly rail?: Rail | null; readonly one?: boolean }
/** How fast the back goes after a hand, in radians a second, and the most each part gives: spine, chest, right and left shoulder. */
const FOLLOW = 0.7, MOST = [0.35, 0.35, 0.42, 0.42] as const;
/** How fast anybody bends down or stands up, in radians a second: letting go does not throw them upright. Only for hands that hold something or have just let go: other moves have their own timing. */
const UPRIGHT = 3.5;
/** Shares of a turn taken by the hips, the small of the back and the chest, and by the neck and the head. */
const ROUND = [0.12, 0.42, 0.46] as const, FACE = [0.45, 0.55] as const;

interface Foot { x: number; z: number; yaw: number; down: boolean; fromX: number; fromZ: number; fromYaw: number; t: number }

const EULER = new THREE.Euler();

/** A thumbs up: where the fist is from the right shoulder, as parts of an arm's length, which way the thumb goes and which way the knuckles face. */
const THUMB_AT = new THREE.Vector3(-0.2, -0.08, 0.56), THUMB_WAY = new THREE.Vector3(0.13, 0.92, -0.36), THUMB_FIST = new THREE.Vector3(-0.04, 0.37, 0.93);

export class CrewSkin {
  readonly root: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly stride: THREE.AnimationAction;
  private readonly legs: JimLegs;
  private readonly arms: Record<Side, JimArm>;
  private readonly bones: THREE.Object3D[] = [];
  private readonly clip: THREE.Quaternion[] = [];
  private readonly hipClip = new THREE.Vector3();
  private readonly hips: THREE.Object3D; private readonly spine: THREE.Object3D; private readonly chest: THREE.Object3D; private readonly head: THREE.Object3D;
  private readonly faces: THREE.Mesh[] = [];
  private readonly near: THREE.Mesh[] = []; private readonly far: THREE.Mesh[] = []; private height = 1.8;
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly studio = jimStudio();
  /** Eyes that move, for a model made with them (person.json live). */
  private readonly eyes = liveEyes(); private seeing: THREE.Skeleton | null = null; private dart = 0; private readonly aim = new THREE.Vector2();
  private made: (EyeBuild & { tall: number; skeleton: THREE.Skeleton; middle: THREE.Vector3; ahead: THREE.Quaternion }) | null = null; private readonly sight = new THREE.Vector2(); private keen = 0; private droop = 0;
  /** This person has the new eyes (eye-aim.ts), settled when they are made. */
  private fresh = false;
  /** Somebody or something in the world to look at: the head turns to it. With the new eyes (eye-aim.ts) the eyes go to it first; anybody else's stay as they were approved. */
  watch: THREE.Vector3 | null = null;
  /** They have hold of something on wheels. Pulled backwards, they look over their shoulder at where they are going (rule 75). Jobs set it while the hands are on it. */
  wheels = false;
  /** Seconds they have been going backwards with it, and seconds left of looking once they stop. */
  private backing = 0; private lookOn = 0;
  private lamps: { sky: THREE.HemisphereLight | null; sun: THREE.DirectionalLight | null } | null = null;
  private readonly feet: Record<Side, Foot>;
  /** How high what they stand on is at a place, for a job where they step up on to something: each boot then has its own, and not the height of the body. */
  floor: ((x: number, z: number) => number) | null = null; private readonly under: Record<Side, number> = { L: 0, R: 0 }; private readonly held: Record<Side, number> = { L: 0, R: 0 };
  private readonly targets: Record<Side, FootTarget>;
  private readonly home: Record<Side, THREE.Vector3>;
  private readonly chance: () => number; private readonly gait: JimGait;
  private readonly last = new THREE.Vector3(NaN, 0, 0);
  private readonly heading = new THREE.Vector3(0, 0, 1);
  private readonly boot: WholeBoot; private readonly thick: Legs;
  /** This is the frame they turned back in. */
  private about = false;
  /** Not on the move in the last frame: the boots were being put down where they belong. */
  private stood = true;
  /** A step started afresh is the same one of the film, not the one after it: no two are quite alike, and the body would jump from one to the other. */
  private restart(phase: number): void { this.phase = phase + Math.round(this.phase - phase); }
  /** Metres gone against the way they were going, without a break. */
  private against = 0;
  private leg!: Record<Side, THREE.Object3D[]>;
  /** How far each heel is up, over its own toes. */
  private heel: Record<Side, number> = { L: 0, R: 0 };
  private lastYaw = NaN; /** How fast the body is turning, smoothed. */ private turning = 0; private speed = 0; private going = 0; private phase = 0; private started = 0;
  /** How much of that the legs could not fold into: the hips stay up by it. */ private raised = 0; private sink = 0; private fold = 0; private grip = 0;
  private time = 0; private nextBlink = 1.2; private blinkAt = -1;
  private lookYaw = 0; private lookGoal = 0; private lookWait = 1;
  private readonly ownWalk: (typeof SHORT_LEGS)[string] | undefined; private readonly armLength: number; private readonly hipHeight: number; private readonly wide: number; private readonly trunk: readonly number[];
  /** Mouth, 0 to 1 each. Whoever plays a voice sets these. */
  readonly mouth = { open: 0, narrow: 0, smile: 0 };
  /** What talking adds to the face and head (crew-talk.ts): brows up, eyes wide, a blink of its own, and the head's nod, turn and tilt. */
  /** How far the knees open in the deepest squat, for a person whose thighs would come through the clothes (person.json kneesOut, radians). */
  kneesOut = 0;
  private armsIn = HANG;
  /** 0 to 1: right fist up in front of them with the thumb up. The other arm goes on as it was. */
  thumbsUp = 0;
  /** A fist closed round something. Nothing here moves until a job gives it a weight, 0 to 1. */
  readonly grips: Record<Side, Grip> = { L: newGrip(), R: newGrip() };
  /** 0 to 1: how far their weight hangs from a harness, so the legs go with the body and no boot looks for the ground. */
  aloft = 0;
  /** Over a barrier: where each sole is in the world, how far the body rolls on to the arm that holds, and how much of each hand is on the rail. */
  over: { L: THREE.Vector3; R: THREE.Vector3; roll: number; freeL: number; freeR: number; /** radians each boot is turned from the way they face */ twist?: { L: number; R: number } } | null = null;
  /** Carried along by a machine they stand on: their boots go with it instead of walking. */
  riding = false;
  /** Sat in a cab with nothing below the window on show: the legs are folded away, or stout ones would come out through the door. */
  seated = false;
  /** Sat at the controls: the job says where the hips, back, face and boots are, and `grips` where the hands are. */
  sat: Sat | null = null;
  /** Where the raised thumb goes, in the figure's own space, for a place where the usual one is behind something. */
  readonly thumbAt = new THREE.Vector3();
  /** The harness's own chest ring: a point of the kit, so it goes where the webbing goes. */
  private ring: { mesh: THREE.SkinnedMesh; point: number } | null = null;
  brow = 0; stare = 0; wink = 0; talking = false; readonly nod = new THREE.Vector3();

  constructor(readonly actor: CrewActor, private readonly source: CrewTemplate, seed = 1, /** The walk as Tommy passed it, for a job whose movement is settled: nothing of it may change there. */ private readonly passed = false) {
    this.gait = passed ? source.passed() : source.gait;
    const model = cloneSkinned(source.scene); this.root = model; model.name = 'crew-skin';
    this.ownWalk = model.children.concat(model).map((o) => SHORT_LEGS[o.name.split('_')[0]]).find(Boolean);
    this.chance = mulberry32(seed * 7919); const dressed = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    model.traverse((o) => {
      if (typeof o.userData.kneesOut === 'number') this.kneesOut = o.userData.kneesOut;
      if (typeof o.userData.armsIn === 'number') this.armsIn = o.userData.armsIn;
      if (o instanceof THREE.Bone) { this.bones.push(o); this.clip.push(o.quaternion.clone()); }
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; // his bones carry him outside his resting bounds
      if (o.morphTargetInfluences) this.faces.push(o);
      const light = /_Far/.test(o.name) || /_Far/.test(o.parent?.name ?? ''); if (!/_Kit/.test(o.name)) (light ? this.far : this.near).push(o); o.visible = !light; // hat and headset are worn at any distance
      let m = dressed.get(o.material as THREE.Material);
      if (!m) { dressed.set(o.material as THREE.Material, m = dressJim(o.material as THREE.MeshStandardMaterial, this.studio, undefined, this.eyes, this.lookOver(o))); if (o.material.userData.live?.eyes && o instanceof THREE.SkinnedMesh) this.seeing = o.skeleton; m.envMap = jimSkyTexture(); m.envMapIntensity = 0.2; this.materials.push(m); }
      o.material = m;
    });
    if (this.far.length) this.checkWhenDrawn(model);
    const bone = (n: string) => { const b = model.getObjectByName(n); if (!b) throw new Error(`Crew model has no ${n}`); return b; };
    this.hips = bone('hips'); this.spine = bone('spine'); this.chest = bone('chest'); this.head = bone('head');
    this.boot = readBoots(source.scene, this.gait); this.thick = readLegs(source.scene, (sink, fold) => this.back(sink, fold)); this.legs = new JimLegs(model); this.arms = { L: new JimArm(model, 'L'), R: new JimArm(model, 'R') };
    this.armLength = bone('forearmL').position.length() + bone('forearm_twistL').position.length() * 2;
    model.updateMatrixWorld(true); model.worldToLocal(bone('upper_armR').getWorldPosition(this.thumbAt)); this.thumbAt.addScaledVector(THUMB_AT, this.armLength); const height = (n: string) => bone(n).getWorldPosition(new THREE.Vector3());
    this.height = height('head').y + 0.3; this.hipHeight = height('hips').y; this.wide = height('upper_armL').x; this.trunk = [height('spine').y - this.hipHeight, height('chest').y - height('spine').y, height('upper_armL').y - height('chest').y];
    this.mixer = new THREE.AnimationMixer(model);
    this.idle = this.mixer.clipAction(source.idle).play(); this.idle.time = this.chance() * source.idle.duration;
    this.stride = this.mixer.clipAction(this.gait.clips.walk).play().setEffectiveWeight(0); this.stride.timeScale = 0;
    this.home = { L: this.gait.L.stand.at.clone(), R: this.gait.R.stand.at.clone() };
    const foot = (): Foot => ({ x: 0, z: 0, yaw: 0, down: true, fromX: 0, fromZ: 0, fromYaw: 0, t: 0 }), target = (): FootTarget => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), toe: new THREE.Quaternion(), planted: true });
    this.feet = { L: foot(), R: foot() }; this.targets = { L: target(), R: target() };
    actor.wear(model); const bones = (s: Side) => ['thigh', 'shin', 'foot', 'toe'].map((n) => model.getObjectByName(n + s)!); this.leg = { L: bones('L'), R: bones('R') };
    const made = this.findRing(model); if (made) this.ring = made;
    this.update(0);
  }

  /** Small in the picture: the lighter figure, on the same bones. Near enough to see a face, or talking: the full one. */
  show(camera: THREE.PerspectiveCamera, dots: number): void {
    if (!this.far.length) return;
    this.eye = camera; this.asked = dots; this.choose();
  }
  private eye: THREE.PerspectiveCamera | null = null; private asked = 0; private real = 0; private warmed = false; private readonly away = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** Runs again when the picture is drawn (see watch): a job may ask first and move its camera after. */
  private choose(): void {
    const camera = this.eye; if (!camera) return;
    camera.updateWorldMatrix(true, false); const [a, b] = this.away, away = a.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.actor.root.getWorldPosition(b));
    // Real dots once they are known: some jobs give the height of the page, and a phone has two or three dots to each of those.
    const tall = ((this.real || this.asked) * this.height * camera.zoom) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.max(0.1, away));
    const light = this.small = !this.talking && tall < FAR_DOTS * (this.small ? BACK_DOTS : 1);
    for (const m of light ? this.far : this.near) { m.visible = true; m.geometry.setDrawRange(0, Infinity); }
    // Never both whole figures at once: one shows through the other. The first picture draws a single triangle of the spare one, so a phone has it built before the first swap.
    for (const m of light ? this.near : this.far) { m.visible = !this.warmed; if (!this.warmed) m.geometry.setDrawRange(0, 3); }
  }
  private checkWhenDrawn(model: THREE.Object3D): void {
    const place = model.updateMatrixWorld.bind(model); model.updateMatrixWorld = (force?: boolean) => { this.choose(); place(force); };
    for (const m of [...this.near, ...this.far]) {
      m.onBeforeRender = (r) => { if (!r.getRenderTarget()) this.real = r.domElement.height; };
      m.onAfterRender = () => { this.warmed = true; m.geometry.setDrawRange(0, Infinity); };
    }
  }
  private small = false;
  /** True while the lighter figure is the one on show. */
  get distant(): boolean { return this.small; }

  /** Call once a frame, after the job has moved and posed its figure. */
  update(dt: number): void {
    const root = this.actor.root, p = root.position, yaw = root.rotation.y, pose = this.actor.posture;
    this.time += dt;
    if (this.sat) { this.sit(dt, this.sat); return; }
    let mx = p.x - this.last.x, mz = p.z - this.last.z, moved = Math.hypot(mx, mz);
    // The same moment drawn again, in the middle of a step: nobody has stopped. Taken as a stop, it put the heel down and the hips dropped after it.
    if (!this.passed && dt === 0 && moved === 0 && yaw === this.lastYaw && this.going > 0.05) return;
    // Put somewhere else, or turned round, in a single frame: both boots go straight under them. Legs never swing round to catch up.
    if (this.aloft > 0 || this.over || this.riding || this.seated || !(moved < LOST) || Math.abs(near(this.lastYaw, yaw)) > SNAP) { for (const s of SIDES) this.stand(s, p, yaw); moved = mx = mz = 0; this.speed = this.going = this.turning = 0; this.lastYaw = yaw; }
    if (dt > 0) this.turning = THREE.MathUtils.damp(this.turning, near(Number.isNaN(this.lastYaw) ? yaw : this.lastYaw, yaw) / dt, 18, dt);
    this.last.copy(p); this.lastYaw = yaw;
    // Turning, a boot is put down towards where the body will be facing, not where it faces now.
    const toward = yaw + clamp(this.turning * LEAD, -MOST_LEAD, MOST_LEAD);
    const on = moved > 1e-5 && dt > 0;
    // A climb or a shuffle on the spot is the job's own footwork: follow it.
    const own = !on && pose.walking && this.speed < 0.05 && pose.strides;
    this.speed = dt > 0 ? THREE.MathUtils.damp(this.speed, on ? moved / dt : 0, on ? 10 : 14, dt) : this.speed;
    if (on) {
      // Straight back the way they came: halfway between the two is still the old way, so easing would never turn. It is taken at once, and the step they are in runs backwards from where it is: the boot that was ahead is the one behind.
      const against = (this.heading.x * mx + this.heading.z * mz) / moved < ABOUT; this.against = against ? this.against + moved : 0;
      /* A centimetre of it at least: somebody nudged to and fro by a hair has not turned round. */ this.about = this.going >= 0.05 && this.against > 0.01; if (this.about) this.restart(Math.floor(this.phase) + THREE.MathUtils.euclideanModulo(TOE_OFF - this.phase, 1));
      const w = this.going < 0.05 || this.about ? 1 : against ? 0 : 1 - Math.exp(-12 * dt); if (this.about) this.against = 0; this.heading.set(lerp(this.heading.x, mx / moved, w), 0, lerp(this.heading.z, mz / moved, w)).normalize();
    }
    if (on) { const n = Math.ceil(moved / PACE_BIT); for (let i = 1; i <= n; i++) this.walk(moved / n, { x: p.x - mx * (1 - i / n), z: p.z - mz * (1 - i / n) }, yaw, toward, i === 1); } else if (!own) this.settle(dt, p, toward);
    this.stood = !on;
    const forward = this.heading.x * Math.sin(yaw) + this.heading.z * Math.cos(yaw);
    this.going = dt > 0 ? THREE.MathUtils.damp(this.going, on ? 1 : 0, on ? 9 : 7, dt) : this.going;
    // A nudge to line it up is not reversing: it takes a quarter of a second of it.
    this.backing = this.wheels && on && this.speed > 0.12 && forward < -0.5 ? this.backing + dt : 0;
    this.lookOn = !this.wheels || (on && forward > 0.5 && this.speed > 0.12) ? 0 : this.backing > 0.25 ? 0.6 : Math.max(0, this.lookOn - dt);
    const stride = this.going * clamp(forward, 0, 1) * clamp(this.speed / 1.1, 0.35, 1);

    // Jim's standing and walking carry the body; put back what the last frame laid on top before they run.
    this.bones.forEach((b, i) => b.quaternion.copy(this.clip[i])); if (this.time > dt) this.hips.position.copy(this.hipClip);
    this.idle.setEffectiveWeight(1 - stride); this.stride.setEffectiveWeight(stride);
    this.stride.time = (THREE.MathUtils.euclideanModulo(this.phase, STRIDES) / STRIDES) * this.stride.getClip().duration;
    this.mixer.update(dt);
    this.bones.forEach((b, i) => this.clip[i].copy(b.quaternion)); this.hipClip.copy(this.hips.position);

    // How low and how far over: never less than the job asks, and as much more as real arms need to get there.
    const both = this.actor.hands.map((h) => h.position), hands = pose.rail?.at ?? (pose.one ? [both[0], both[0]] : both), reach = pose.reach;
    this.raised *= dt > 0 ? Math.exp(-5 * dt) : 1; if (this.raised < 1e-4) this.raised = 0;
    let need = 0;
    if (reach > 0.02) for (let best = Infinity, n = 0; n <= (Math.max(pose.low, n * this.dip) > this.deepest ? DEEP : 1.001); n += 0.04) { const left = this.short(hands, n, pose.low, pose.bend); if (left < best - 0.004) { best = left; need = n; } if (left <= 0) break; }
    need *= ease(reach);
    const k = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
    this.sink += (Math.min(this.thick.sink, Math.max(pose.low, need * this.dip)) - this.sink) * k; const most = this.grip > 0.01 || reach > 0 ? UPRIGHT * dt : Infinity; this.fold += clamp((bow(need, pose.bend) - this.fold) * k, -most, most); this.grip += (reach - this.grip) * (dt > 0 ? 1 - Math.exp(-16 * dt) : 1);
    this.hips.position.y -= this.sink - this.raised; this.hips.position.z -= this.back(this.sink, this.fold) + this.gait.lean * stride;
    this.tip(this.hips, this.fold * BOW[0]); this.tip(this.spine, this.fold * BOW[1]); this.tip(this.chest, this.fold * BOW[2]); this.tip(this.head, -this.fold * 0.45);
    if (this.over) this.lean(this.over.roll);
    // Bent over, a loose arm still hangs down: it does not swing out behind with the back.
    for (const k of SIDES) this.tip(this.arms[k].bones[0], -this.fold * PLUMB);
    this.hang(1 - ease(this.grip), pose.one); this.glance(dt, stride);

    this.root.updateWorldMatrix(true, true);
    if (this.seated) for (const s of SIDES) this.root.getObjectByName(`thigh${s}`)!.scale.setScalar(0.001);
    else { for (const s of SIDES) this.step(s, this.floor && !own ? this.ground(s, dt) : (this.under[s] = p.y), yaw, own, forward); this.openKnees(); if (dt > 0 && !own && !this.over && !(this.aloft > 0)) this.hipsDown(dt); else this.heel = { L: 0, R: 0 }; if (this.sink > 0.2 && !this.over && !(this.aloft > 0)) this.clearFloor(p.y); this.legs.place(this.targets, dt); }
    this.follow(this.over || pose.clap ? null : { hands, rail: pose.rail, one: pose.one }, reach, dt);
    if (this.grip > 0.01) SIDES.forEach((s) => { if (this.grips[s].fingers && this.grips[s].weight >= 1) return; if (pose.rail) this.bar(s, pose.rail, ease(this.grip) * (this.over ? (s === 'L' ? this.over.freeL : this.over.freeR) : 1)); else if (s === 'R' || !pose.one) this.hold(s, both[s === 'L' ? 1 : 0], ease(this.grip)); });
    for (const s of SIDES) { const g = this.grips[s]; if (g.weight > 0.01) this.clasp(s, g, ease(g.weight)); }
    if (this.thumbsUp > 0.01) { const w = ease(this.thumbsUp), arm = this.arms.R; arm.thumbOut(w); arm.hold(V1.copy(this.thumbAt), handFrame(THUMB_WAY, THUMB_FIST), w); }
    this.see(dt); this.face(dt); this.light();
  }

  /** The seated body: legs bent to the boots, back and face as asked, a fist on each thing it holds, and only the breath of standing left. */
  private sit(dt: number, s: Sat): void {
    this.lookYaw = 0; this.lookGoal = s.eyes ?? (this.fresh ? clamp(s.neck, -1, 1) * 0.3 : 0); // no old glance left over from walking; looking back, the eyes lead the head
    this.bones.forEach((b, i) => b.quaternion.copy(this.clip[i])); if (this.time > dt) this.hips.position.copy(this.hipClip);
    this.idle.setEffectiveWeight(1); this.stride.setEffectiveWeight(0); this.mixer.update(dt);
    this.bones.forEach((b, i) => this.clip[i].copy(b.quaternion)); this.hipClip.copy(this.hips.position);
    const thighs = SIDES.map((k) => this.root.getObjectByName(`thigh${k}`)!), neck = this.head.parent!, whole = this.root.getWorldQuaternion(new THREE.Quaternion());
    this.legs.under(() => {
      const lean = [s.on * 0.5 - s.slouch, s.on * 0.25 + s.slouch * 0.6, s.on * 0.25 + s.slouch * 0.7];
      [this.hips, this.spine, this.chest].forEach((b, i) => this.bend(b, lean[i], s.round * ROUND[i], s.over * BOW[i]));
      [neck, this.head].forEach((b, i) => this.bend(b, s.nod * FACE[i], s.neck * FACE[i], s.tilt * FACE[i]));
      this.root.updateMatrixWorld(true); const at = thighs[0].getWorldPosition(V1).add(thighs[1].getWorldPosition(V2)).multiplyScalar(0.5);
      this.hips.position.add(V2.copy(s.hips).sub(this.root.worldToLocal(at)));
    }, () => {
      for (const k of SIDES) {
        const f = s.feet[k], g = this.gait[k].stand, out = this.targets[k]; Q.setFromEuler(EULER.set(-f.up, (k === 'L' ? 1 : -1) * f.out, 0, 'YXZ')); EULER.order = 'XYZ';
        out.at.set(0, g.at.y, 0).applyQuaternion(Q).add(f.at); this.root.localToWorld(out.at); out.turn.copy(whole).multiply(Q).multiply(g.turn); out.toe.copy(g.toe); out.planted = true;
      }
      return this.targets;
    });
    this.stretch();
    for (const k of SIDES) { const g = this.grips[k]; if (g.weight > 0.01) this.clasp(k, g, ease(g.weight)); }
    this.see(dt); this.face(dt); this.light();
  }
  /** An arm too short for what it holds brings its shoulder forward first, then the back with it, as anybody's does. */
  private stretch(held: Held | null = null): void {
    const { L, R } = this.grips, reach = this.armLength * REACH, wrist = new THREE.Vector3(), at = new THREE.Vector3(), to = new THREE.Vector3(), pivot = new THREE.Vector3();
    const short = (k: Side): number => {
      const g = k === 'L' ? L : R, arm = this.arms[k];
      if (held) {
        // One hand round a cup, or a hand a tool already has: the other arm does not pull the back about.
        if (held.one && k === 'L' || g.fingers && g.weight >= 1) return 0;
        const hand = held.hands[k === 'L' ? 1 : 0], f = held.rail ? this.railFrame(k, held.rail) : { at: hand, turn: this.facing(k, hand).turn };
        this.root.localToWorld(arm.wristAt(held.rail ? 'bar' : held.one ? 'mug' : null, f.at, f.turn, wrist)); arm.bones[0].getWorldPosition(at); to.copy(wrist).sub(at);
        const d = to.length() - reach; to.normalize(); return d < -SOFT ? 0 : d > SOFT ? d : (d + SOFT) ** 2 / (4 * SOFT);
      }
      if (g.weight < 0.01 || !g.fingers) return 0;
      // The wrist sits behind the fist, along the hand and up off the palm.
      this.root.localToWorld(wrist.copy(g.fingers).normalize().multiplyScalar(-FIST.along).add(to.crossVectors(g.along, g.fingers).multiplyScalar((k === 'L' ? 1 : -1) * FIST.up)).add(g.at));
      arm.bones[0].getWorldPosition(at); to.copy(wrist).sub(at); const d = to.length() - reach; to.normalize(); return (d + Math.sqrt(d * d + SOFT * SOFT)) / 2;
    };
    const swing = (bone: THREE.Object3D, by: number, most: number) => {
      const from = at.clone().sub(bone.getWorldPosition(pivot)), axis = from.clone().cross(to), arm = axis.length(); if (arm < 0.02) return;
      const turn = new THREE.Quaternion().setFromAxisAngle(axis.divideScalar(arm), Math.min(most, by / arm)).multiply(bone.getWorldQuaternion(Q2));
      bone.quaternion.copy(bone.parent!.getWorldQuaternion(Q2).invert().multiply(turn)); bone.updateMatrixWorld(true);
    };
    for (let n = 0; n < 3; n++) {
      if (!n) for (const k of SIDES) { const d = short(k); if (d > 1e-3) swing(this.arms[k].bones[0].parent!, d, SHRUG); }
      const l = short('L'), k: Side = l > short('R') ? 'L' : 'R', d = short(k); if (d < 2e-3) return;
      swing(this.spine, d * 0.5, 0.3); swing(this.chest, (short(k)) * 0.8, 0.3);
    }
  }
  private pull = [0, 1, 2, 3].map(() => new THREE.Quaternion()); private wasReach = 0;
  /** Standing: the back and shoulders go after hands that would not get there. They build that up and ease it off at a person's speed, however fast the hands let go. */
  private follow(to: Held | null, reach: number, dt: number): void {
    const parts = [this.spine, this.chest, this.arms.R.bones[0].parent!, this.arms.L.bones[0].parent!], held = to && this.grip > 0.01 && reach >= this.wasReach - 1e-4; this.wasReach = reach;
    if (!held && this.pull.every((q) => q.w > 0.999999)) return;
    const from = parts.map((b) => b.quaternion.clone()); if (held) this.stretch(to);
    parts.forEach((b, i) => {
      const want = held ? new THREE.Quaternion().slerp(from[i].clone().invert().multiply(b.quaternion), ease(this.grip)) : new THREE.Quaternion(), far = want.angleTo(new THREE.Quaternion());
      if (far > MOST[i]) want.slerp(new THREE.Quaternion(), 1 - MOST[i] / far);
      this.pull[i].rotateTowards(want, FOLLOW * dt); b.quaternion.copy(from[i]).multiply(this.pull[i]);
    }); this.root.updateWorldMatrix(true, true);
  }
  /** Turn a joint about the figure's own upright, across and ahead lines, whatever pose it is in. */
  private bend(bone: THREE.Object3D, on: number, round: number, over: number): void {
    const whole = this.root.getWorldQuaternion(new THREE.Quaternion()), turn = whole.clone().multiply(Q.setFromEuler(EULER.set(on, round, over, 'YXZ'))).multiply(whole.invert()).multiply(bone.getWorldQuaternion(Q2)); EULER.order = 'XYZ';
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(Q2).invert().multiply(turn)); bone.updateMatrixWorld(true);
  }

  /** The floor under them moved this far since the last frame, and took them with it: their boots go too, bar one that is still `off` it, and only what is left is their own walking. */
  carried(x: number, z: number, off?: (x: number, z: number) => boolean): void {
    this.last.x += x; this.last.z += z;
    for (const s of SIDES) { const f = this.feet[s]; if (f.down && off?.(f.x, f.z)) continue; f.x += x; f.fromX += x; f.z += z; f.fromZ += z; }
  }

  /** Boots back under him, for a job that puts him somewhere new. */
  private stand(s: Side, p: THREE.Vector3, yaw: number): void {
    const h = this.spot(s, p, yaw), f = this.feet[s]; f.x = f.fromX = h.x; f.z = f.fromZ = h.z; f.yaw = f.fromYaw = yaw; f.down = true; f.t = 0;
  }
  /** Where a sole is on the ground now, in the world. */
  sole(s: Side): THREE.Vector3 { const f = this.feet[s]; return new THREE.Vector3(f.x, this.actor.root.position.y, f.z); }
  /** And how far it is turned from the way they face now. */
  twist(s: Side): number { return near(this.actor.root.rotation.y, this.feet[s].yaw); }
  /** Where a boot belongs under a body standing at p. */
  private spot(s: Side, p: { x: number; z: number }, yaw: number, narrow = 1): { x: number; z: number } {
    const h = this.home[s], c = Math.cos(yaw), n = Math.sin(yaw); return { x: p.x + h.x * narrow * c + h.z * n, z: p.z - h.x * narrow * n + h.z * c };
  }

  /** Footfalls from the ground he really covers: a boot stays where it lands until it is its turn to leave. */
  private walk(moved: number, p: { x: number; z: number }, yaw: number, toward: number, first: boolean): void {
    const aside = Math.abs(this.heading.x * Math.cos(yaw) - this.heading.z * Math.sin(yaw));
    // Going backwards the boot stays flat, and no heel comes up to make the leg longer: an ordinary step pulled the hips down by 9 to 14 cm, so it is a shorter one.
    const back = !this.passed ? clamp(-(this.heading.x * Math.sin(yaw) + this.heading.z * Math.cos(yaw)), 0, 1) : 0;
    const own = this.ownWalk, shared = Math.min(clamp(STEP.base + STEP.perSpeed * this.speed, STEP.least, STEP.most), lerp(STEP.most, STEP.aside, aside), back ? lerp(STEP.most, STEP.back, back) : STEP.most), length = (own ? shared * (this.hipHeight / 0.95) ** own.step : shared) * (this.passed ? 1 : 1 - ROUND_STEP.less * Math.min(1, Math.abs(this.turning) / ROUND_STEP.at));
    if (first && this.going < 0.05 && this.feet.L.down && this.feet.R.down) {
      // The boot left pointing the wrong way goes first; if neither is, the one further behind.
      const behind = (s: Side) => (this.feet[s].x - p.x) * this.heading.x + (this.feet[s].z - p.z) * this.heading.z;
      const askew = Math.abs(near(this.feet.L.yaw, yaw)) - Math.abs(near(this.feet.R.yaw, yaw));
      this.restart(Math.floor(this.phase) + ((Math.abs(askew) > 0.25 ? askew > 0 : behind('L') <= behind('R')) ? TOE_OFF : TOE_OFF + 0.5)); this.started = 1;
    }
    // Off while one boot is still being put down: that one goes on into its step, and the other leaves half a round later.
    const air = first && this.stood ? SIDES.filter((s) => !this.feet[s].down) : [], caught = air.length === 1 ? air[0] : null;
    if (caught) { this.restart(Math.floor(this.phase) + TOE_OFF + (1 - TOE_OFF) * clamp(this.feet[caught].t, 0, 0.9) + (caught === 'L' ? 0 : 0.5)); this.started = 1; }
    let hurry = 1; if (own) { let off = 0; for (const s of SIDES) if (this.feet[s].down) { const h = this.spot(s, p, yaw); off = Math.max(off, Math.hypot(h.x - this.feet[s].x, h.z - this.feet[s].z) / this.hipHeight); } hurry += own.hurry * clamp((off - own.far) / 0.12, 0, 1); }
    const rate = this.passed ? 1 : Math.min(HURRY, Math.max(hurry * (1 + 0.7 * this.started), this.due(length, p, yaw)));
    this.phase += this.passed ? hurry * (moved / (2 * length)) * (1 + 0.7 * this.started) : (moved / (2 * length)) * rate; this.started = Math.max(0, this.started - moved / length);
    for (const s of SIDES) {
      const f = this.feet[s], c = THREE.MathUtils.euclideanModulo(this.phase + (s === 'L' ? 0 : 0.5), 1);
      if (c < TOE_OFF) { if (!f.down) { f.down = true; } continue; }
      if (f.down) { f.down = false; f.fromX = f.x; f.fromZ = f.z; f.fromYaw = f.yaw; }
      f.t = (c - TOE_OFF) / (1 - TOE_OFF);
      const ahead = (1 - c) * 2 * length + 0.52 * length, goal = this.spot(s, p, toward, lerp(0.7, 1, aside));
      const u = between(this.gait[s].swing, c * SAMPLES);
      // Turned back with this boot in the air: it goes on from where it is.
      if ((this.about && first) || s === caught) { const k = Math.max(0.05, 1 - u); f.fromX = (f.x - (goal.x + this.heading.x * ahead) * (1 - k)) / k; f.fromZ = (f.z - (goal.z + this.heading.z * ahead) * (1 - k)) / k; f.fromYaw = f.yaw; }
      f.x = lerp(f.fromX, goal.x + this.heading.x * ahead, u); f.z = lerp(f.fromZ, goal.z + this.heading.z * ahead, u); f.yaw = f.fromYaw + near(f.fromYaw, toward) * ease(f.t);
    }
  }

  /** How much quicker than an ordinary step this one has to be, so that no boot is still down when it is a whole step behind. Walking straight on it is 1. A step changes length when they turn from
   * sideways to backwards, or round a corner: the boot already down had been put there for the other one, was left up to 63 cm off, and took the hips down with it by as much as 46. */
  private due(length: number, p: { x: number; z: number }, yaw: number): number {
    let most = 1; const far = BEHIND * length;
    for (const s of SIDES) {
      const f = this.feet[s], left = TOE_OFF - THREE.MathUtils.euclideanModulo(this.phase + (s === 'L' ? 0 : 0.5), 1); if (!f.down || left <= 0) continue;
      const h = this.spot(s, p, yaw), x = f.x - h.x, z = f.z - h.z, ahead = x * this.heading.x + z * this.heading.z, aside = Math.abs(x * this.heading.z - z * this.heading.x), room = ahead + Math.sqrt(Math.max(0, far * far - aside * aside));
      most = Math.max(most, (2 * length * left) / Math.max(1e-3, room));
    }
    return most;
  }

  /** Standing still or turning on the spot: one boot at a time is picked up and put down where it belongs. */
  private settle(dt: number, p: THREE.Vector3, yaw: number): void {
    const off = (s: Side) => { const h = this.spot(s, p, yaw), f = this.feet[s]; return Math.hypot(h.x - f.x, h.z - f.z) / OFF + Math.abs(near(f.yaw, yaw)) / TWISTED; };
    if (this.feet.L.down && this.feet.R.down) {
      const s: Side = off('L') >= off('R') ? 'L' : 'R', f = this.feet[s];
      if (off(s) > 1) { f.down = false; f.t = 0; f.fromX = f.x; f.fromZ = f.z; f.fromYaw = f.yaw; }
    }
    for (const s of SIDES) {
      const f = this.feet[s]; if (f.down) continue;
      const left = Math.max(1e-3, 1 - f.t), share = Math.min(1, dt / SETTLE_SECONDS / left), h = this.spot(s, p, yaw);
      f.t = Math.min(1, f.t + dt / SETTLE_SECONDS); f.x += (h.x - f.x) * share; f.z += (h.z - f.z) * share; f.yaw += near(f.yaw, yaw) * share;
      if (f.t >= 1) f.down = true;
    }
  }

  /** Pose one boot on its real sole, heel first and off the toe when he walks forwards, flat for anything else. */
  /** The height under one boot, all of it. On its way through the air it is up before it gets there, and one that would only just reach over an edge is put down short of it. */
  private ground(s: Side, dt: number): number {
    const f = this.feet[s], n = Math.sin(f.yaw), c = Math.cos(f.yaw), line = this.boot.outline[s], held = this.held;
    const under = (x: number, z: number, on = 0) => { let top = 0; for (const [a, b] of line) top = Math.max(top, this.floor!(x + a * c + (b + on) * n, z - a * n + (b + on) * c)); return top; };
    let to = 0;
    if (!f.down) {
      const left = this.going > 0.05 ? 0.3 * (1 - f.t) : 0, x = f.x + this.heading.x * left, z = f.z + this.heading.z * left; let over = 0;
      if (under(x, z, EDGE.spare) > 0) { while (over < EDGE.over && under(x, z, EDGE.spare - over) > 0) over += 0.01; if (over >= EDGE.over) over = 0; }
      held[s] += clamp(over - held[s], -1.5 * dt, 1.5 * dt); to = under(x, z, -over);
    }
    to = Math.max(to, under(f.x, f.z, -held[s]));
    const was = this.under[s]; return this.under[s] = was + clamp(to - was, -2 * dt, 1.5 * dt);
  }
  private step(s: Side, ground: number, yaw: number, own: boolean, forward: number): void {
    const f = this.feet[s], out = this.targets[s], g = this.gait[s], size = 1;
    let along = 0, lift = 0, turn = f.yaw, x = f.x, z = f.z;
    out.planted = f.down; out.turn.identity(); out.toe.copy(g.flat.toe);
    if (own) {
      const boot = this.actor.boots[s === 'L' ? 1 : 0].position, c = Math.cos(yaw), n = Math.sin(yaw), bx = boot.x, bz = boot.z + this.home[s].z;
      x = f.x = this.last.x + bx * c + bz * n; z = f.z = this.last.z - bx * n + bz * c; turn = f.yaw = yaw; lift = boot.y;
    } else {
      const c = THREE.MathUtils.euclideanModulo(this.phase + (s === 'L' ? 0 : 0.5), 1), heel = this.going * clamp(forward, 0, 1) * clamp(this.speed / 1.2, 0, 1) * lerp(1, this.boot.roll, this.whole);
      if (heel > 0.01 && (f.down ? c < TOE_OFF : c >= TOE_OFF)) {
        const k = c * SAMPLES, lo = Math.min(SAMPLES - 1, Math.floor(k)), a = g.cycle[lo], b = g.cycle[lo + 1];
        out.turn.slerp(Q.copy(a.turn).slerp(b.turn, k - lo), heel); out.toe.slerp(Q.copy(a.toe).slerp(b.toe, k - lo), heel);
        along = f.down ? lerp(a.at.z, b.at.z, k - lo) * heel : lerp(g.cycle[Math.round(TOE_OFF * SAMPLES)].at.z, g.cycle[SAMPLES].at.z, f.t) * heel;
        if (!f.down) lift = Math.max(clearance(f.t), lerp(a.at.y, b.at.y, k - lo) * heel * 0.35);
      }
      if (!f.down) lift = Math.max(lift, Math.sin(Math.PI * clamp(f.t, 0, 1)) * (0.05 - 0.03 * heel));
    }
    out.turn.multiply(g.stand.turn);
    const low = -soleBottom(g.sole, out.turn, Q.copy(out.turn).multiply(out.toe));
    const clear = Math.max(0, -soleBottom(this.boot.sole[s], out.turn, Q) - (this.passed ? lerp(TRODDEN, GIVE, this.whole) : GIVE) - low - lift);
    if (this.floor && !own) { x -= Math.sin(turn) * this.held[s]; z -= Math.cos(turn) * this.held[s]; }
    out.at.set(x + Math.sin(turn) * along * size, ground + low + lift + clear, z + Math.cos(turn) * along * size);
    out.turn.premultiply(Q.setFromAxisAngle(UP, turn));
    if (this.over) { const o = this.over[s], t = this.over.twist?.[s]; out.at.set(o.x, o.y + low, o.z); out.planted = false; if (t) out.turn.premultiply(Q.setFromAxisAngle(UP, t)); }
    if (this.aloft > 0) {
      const w = ease(this.aloft), h = HUNG[s], root = this.actor.root; root.updateWorldMatrix(true, false);
      out.at.lerp(root.localToWorld(V1.set(this.home[s].x, low + h.up, this.home[s].z + h.ahead)), w); out.planted = false;
      out.turn.slerp(root.getWorldQuaternion(Q2).multiply(Q.setFromAxisAngle(V2.set(1, 0, 0), h.toes)).multiply(g.stand.turn), w);
    }
  }

  private back(sink: number, fold: number): number { return sink * 0.25 + Math.sin(Math.min(fold, 1.2)) * 0.1; }
  /** 0 upright, 1 bent down: only then are the boots held clear by their whole underside. */
  private get bent(): number { return THREE.MathUtils.smoothstep(this.sink, 0.02, 0.05); }
  /** The same for a boot whose toe cap the walk never knew about, in every step: Colin's went 19 cm into the floor each time the heel came up. Lee's are as long but the walk knows it: held flat, they pulled Lee's hips down at every step. */
  private get whole(): number { return this.boot.digs ? 1 : this.bent; }
  /** Reaching across a counter with one hand is a lean, not a squat. */
  private get dip(): number { return this.actor.posture.one ? SINK * 0.15 : SINK; }
  /** How far short his hands would be if he went this low. */
  private short(hands: readonly THREE.Vector3[], need: number, low: number, bend: number): number {
    const sink = Math.min(this.deepest, Math.max(low, need * this.dip)), fold = bow(need, bend); let y = this.hipHeight - sink, z = -this.back(sink, fold), turn = 0;
    this.trunk.forEach((part, i) => { turn += fold * BOW[i]; y += Math.cos(turn) * part; z += Math.sin(turn) * part; });
    let far = 0; for (const h of hands) far = Math.max(far, Math.hypot(Math.max(0, Math.abs(h.x) - this.wide), h.y - y, h.z - z) - this.armLength - 0.04);
    return far;
  }
  /** Bow a joint forward about the axis across him, whatever pose it is in. */
  private tip(bone: THREE.Object3D, angle: number): void {
    if (Math.abs(angle) < 1e-4) return;
    this.root.updateWorldMatrix(true, false); // the bone brings its own chain up to date below
    const across = V1.set(1, 0, 0).transformDirection(this.root.matrixWorld), turn = Q.setFromAxisAngle(across, angle).multiply(bone.getWorldQuaternion(Q2));
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(Q2).invert().multiply(turn));
  }

  /** The body over to one side from the hips, on to the arm that holds. */
  private lean(angle: number): void {
    if (Math.abs(angle) < 1e-4) return;
    this.root.updateWorldMatrix(true, false); const b = this.hips, ahead = V1.set(0, 0, 1).transformDirection(this.root.matrixWorld), turn = Q.setFromAxisAngle(ahead, angle).multiply(b.getWorldQuaternion(Q2));
    b.quaternion.copy(b.parent!.getWorldQuaternion(Q2).invert().multiply(turn));
  }

  /** Deep down, the knees go out to the sides and the body comes down between them. The legs' own reach then keeps the boots where they are. */
  /** The hips come down to a boot at a person's pace. A boot in the air waits for them and stays up until then; one on the ground behind lifts its heel, over toes that stay where they are. They used to be pulled down after either in a single picture, and the head with them. */
  private hipsDown(dt: number): void {
    const most = this.legs.sunk + (this.passed ? DOWN.passed : DOWN.now) * dt;
    for (const s of SIDES) {
      const out = this.targets[s], [thigh, shin, foot, toe] = this.leg[s], hip = thigh.getWorldPosition(V1), knee = shin.getWorldPosition(V2), reach = (hip.distanceTo(knee) + knee.distanceTo(foot.getWorldPosition(V3))) * 0.997;
      const short = (at: THREE.Vector3) => { const flat = Math.hypot(at.x - hip.x, at.z - hip.z); return hip.y - at.y - Math.sqrt(Math.max(0, reach * reach - flat * flat)); };
      const ball = BALL.copy(toe.position).multiplyScalar(foot.getWorldScale(V3).x), yaw = this.feet[s].yaw, side = SIDE.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const roll = (a: number) => { HEEL.setFromAxisAngle(side, a).multiply(out.turn); return V3.copy(out.at).add(V2.copy(ball).applyQuaternion(out.turn)).sub(V2.copy(ball).applyQuaternion(HEEL)); };
      let up = this.heel[s] * Math.exp(-10 * dt);
      // Only as far as it helps: over a boot that points another way the leg gets no nearer.
      if (out.planted) { let left = short(roll(up)); const from = up, high = Math.min(HEEL_MOST, from + HEEL_UP * dt); for (let n = 1; n <= 8 && left > most; n++) { const a = from + ((high - from) * n) / 8, now = short(roll(a)); if (now >= left) break; left = now; up = a; } }
      this.heel[s] = up < 1e-3 ? 0 : up;
      if (up >= 1e-3) { const at = roll(up); out.toe.premultiply(Q.copy(HEEL).invert().multiply(out.turn)); out.at.copy(at); out.turn.copy(HEEL); }
      if (!out.planted) out.at.y += Math.max(0, short(out.at) - most);
    }
  }

  /** As low as the hips get with the legs as they were a moment ago. */
  private get deepest(): number { return this.raised > 0 ? Math.min(this.thick.sink, this.sink - this.raised) : this.thick.sink; }
  /** Bent down with the boots wherever they are: where a leg cannot fold without going into the floor, the hips stay up. */
  private clearFloor(ground: number): void {
    let up = 0; const turn = this.root.getWorldQuaternion(new THREE.Quaternion());
    for (const s of SIDES) {
      const [thigh, shin, foot] = this.leg[s], out = this.targets[s], hip = thigh.getWorldPosition(new THREE.Vector3()), knee = shin.getWorldPosition(new THREE.Vector3()), ankle = foot.getWorldPosition(new THREE.Vector3()), upper = hip.distanceTo(knee), lower = knee.distanceTo(ankle);
      const axis = ankle.clone().sub(hip).normalize(), pole = knee.sub(hip); pole.addScaledVector(axis, -pole.dot(axis)).normalize();
      pole.add(V1.set(0, 0, 1).applyQuaternion(Q.copy(out.turn).multiply(foot.getWorldQuaternion(Q2).invert()).multiply(turn)).setY(0).normalize());
      const low = (by: number) => {
        const along = V1.copy(out.at).sub(hip); along.y -= by; const d = Math.min(along.length(), (upper + lower) * 0.999); along.normalize(); const bend = V2.copy(pole).addScaledVector(along, -pole.dot(along)).normalize();
        const a = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - a * a)), y = hip.y + by; return lowest(y, y + along.y * a + bend.y * h, y + along.y * d, upper, lower, this.thick) - ground;
      };
      while (low(up) < -GIVE && up < this.sink) up += 0.002;
    }
    if (!up) return;
    this.raised += up; const at = this.hips.getWorldPosition(V1); at.y += up; this.hips.position.copy(this.hips.parent!.worldToLocal(at)); this.hips.updateWorldMatrix(false, true);
  }

  private openKnees(): void {
    const open = this.kneesOut * THREE.MathUtils.smoothstep(this.sink, 0.16, 0.4); if (open < 1e-3) return;
    for (const s of SIDES) {
      const thigh = this.root.getObjectByName(`thigh${s}`)!, line = thigh.getWorldPosition(V1).sub(this.root.getObjectByName(`foot${s}`)!.getWorldPosition(V2)).normalize(), turn = Q.setFromAxisAngle(line, (s === 'L' ? 1 : -1) * open).multiply(thigh.getWorldQuaternion(Q2));
      thigh.quaternion.copy(thigh.parent!.getWorldQuaternion(Q2).invert().multiply(turn)); thigh.updateMatrixWorld(true);
    }
  }

  /** `one`: the left arm is not in use, so it hangs whatever the right is doing. */
  private hang(rest: number, one = false): void {
    if (rest < 0.01 && !one) return;
    this.root.updateWorldMatrix(true, false);
    for (const s of SIDES) {
      const share = one && s === 'L' ? 1 : rest, m = s === 'L' ? 1 : -1, [upper, , twist, hand] = this.arms[s].bones, ahead = V1.set(0, 0, 1).transformDirection(this.root.matrixWorld);
      const turn = Q.setFromAxisAngle(ahead, -m * this.armsIn * share).multiply(upper.getWorldQuaternion(Q2)); upper.quaternion.copy(upper.parent!.getWorldQuaternion(Q2).invert().multiply(turn));
      twist.quaternion.multiply(Q.setFromAxisAngle(UP, -m * TURN_IN * 0.6 * share)); hand.quaternion.multiply(Q.setFromAxisAngle(UP, -m * TURN_IN * 0.4 * share));
      // The walk rolls a palm up to the sky at the front of every swing. It stays turned to the leg, near enough, with the fingers half shut.
      hand.updateWorldMatrix(true, false); const facing = hand.getWorldQuaternion(Q2), down = V2.copy(UP).applyQuaternion(facing), palm = V3.set(-0.762 * m, 0, -0.648).applyQuaternion(facing), leg = V1.set(-m, 0, 0).transformDirection(this.root.matrixWorld); leg.addScaledVector(down, -leg.dot(down)).normalize();
      const off = Math.atan2(down.dot(palm.clone().cross(leg)), palm.dot(leg)), over = Math.sign(off) * Math.max(0, Math.abs(off) - PALM_ROLL) * share;
      twist.quaternion.multiply(Q.setFromAxisAngle(UP, over * 0.6)); hand.quaternion.multiply(Q.setFromAxisAngle(UP, over * 0.4)); this.arms[s].relax(share);
    }
  }

  /** Which way a hand faces on what it holds, and how much it is one narrow load between both. */
  private facing(s: Side, hand: THREE.Vector3): { turn: THREE.Quaternion; apart: number; round: number; clap: number } {
    const m = s === 'L' ? 1 : -1, arm = this.arms[s];
    const shoulder = this.root.worldToLocal(arm.bones[0].getWorldPosition(V2)), way = V1.copy(hand).sub(shoulder).normalize(), down = clamp(-way.y, 0, 1);
    const fingers = way.multiplyScalar(0.75).add(V3.set(-m * 0.35, -0.05, 0.4)), thumb = V3.set(-m * 0.25, 1 - down * 0.85, 0.15 + down * 0.9);
    // Both hands round the sides of one load, or one round a cup: palms in, fingers forward along it, thumbs up. Otherwise the hand follows the arm.
    const apart = Math.abs(this.actor.hands[0].position.x - this.actor.hands[1].position.x), round = this.actor.posture.one ? 1 : THREE.MathUtils.smoothstep(apart, 0.13, 0.19) * (1 - THREE.MathUtils.smoothstep(apart, 0.26, 0.3));
    fingers.normalize().lerp(ALONG.set(-m * 0.3, 0.12, 0.95), round); thumb.normalize().lerp(ALONG.set(-m * 0.1, 1, 0), round);
    // Clapping: flat palms to each other, fingers forward and up.
    const clap = this.actor.posture.clap; if (clap > 0) { fingers.lerp(ALONG.set(-m * 0.1, 0.6, 0.8), clap); thumb.lerp(ALONG.set(-m * 0.05, 0.8, -0.6), clap); }
    return { turn: handFrame(thumb, fingers), apart, round, clap };
  }
  private hold(s: Side, hand: THREE.Vector3, weight: number): void {
    const arm = this.arms[s], { turn, apart, round, clap } = this.facing(s, hand);
    if (this.actor.posture.one) arm.grip('mug', weight, this.time);
    else arm.curl(weight * lerp(lerp(apart > 0.3 ? 0.35 : 0.75, 0.42, round), 0.1, clap)); // round something narrow, flat against something wide
    arm.hold(hand, turn, weight);
  }

  /** A whole fist round something, with the wrist in line with the arm. */
  private clasp(s: Side, g: Grip, weight: number): void {
    const arm = this.arms[s], way = this.root.worldToLocal(arm.bones[0].getWorldPosition(V2)).sub(g.at).negate().normalize();
    if (!g.fingers) { arm.grip('tool', weight, this.time); arm.hold(g.at, handFrame(g.along, way.add(V3.set(s === 'L' ? -0.25 : 0.25, 0, 0.35))), weight); return; }
    // The hand as the job wants it; then, for as long as that breaks the wrist, turned some way back towards the forearm.
    if (g.hold) arm.grip(g.hold, weight * Math.min(1, g.curl), this.time); else arm.curl(weight * g.curl);
    const was = arm.bones.map((b) => b.quaternion.clone()), want = g.fingers.clone().normalize();
    for (let n = 0; ; n++) {
      arm.hold(g.at, handFrame(g.along, want), 1, g.elbow ?? undefined);
      const over = this.wrist(s) - WRIST; if (over < 0.02 || n > 4) break;
      const fore = this.root.worldToLocal(arm.bones[3].getWorldPosition(V2)).sub(this.root.worldToLocal(arm.bones[1].getWorldPosition(V3))).normalize();
      want.lerp(fore, Math.min(1, 0.25 + over)).normalize(); arm.bones.forEach((b, i) => b.quaternion.copy(was[i])); arm.bones[0].updateMatrixWorld(true);
    }
    if (weight < 1) { arm.bones.forEach((b, i) => b.quaternion.slerpQuaternions(was[i], b.quaternion.clone(), weight)); arm.bones[0].updateMatrixWorld(true); }
  }
  /** How far a wrist is bent, in radians, after update. */
  wrist(s: Side): number {
    const [, fore, , hand] = this.arms[s].bones, at = hand.getWorldPosition(new THREE.Vector3());
    return at.clone().sub(fore.getWorldPosition(new THREE.Vector3())).angleTo(UP.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())));
  }
  /** Both fists round one bar: fingers under it to carry, or knuckles up. */
  private bar(s: Side, rail: Rail, weight: number): void { const { at, turn } = this.railFrame(s, rail), arm = this.arms[s]; arm.grip('bar', weight, this.time); arm.reach(at, turn, weight); }
  /** Where on the bar this hand goes, and which way it faces there. */
  private railFrame(s: Side, rail: Rail): { at: THREE.Vector3; turn: THREE.Quaternion } {
    const [r, l] = rail.at, arm = this.arms[s], at = s === 'L' ? l : r, own = rail.thumbs?.[s === 'L' ? 1 : 0], thumb = own ? V3.copy(own) : V3.subVectors(l, r).multiplyScalar((s === 'L' ? 1 : -1) * (rail.over ? -1 : 1));
    const way = V1.copy(at).sub(this.root.worldToLocal(arm.bones[0].getWorldPosition(V2))).normalize(); way.z += 0.45;
    return { at, turn: handFrame(thumb, way) };
  }
  /** Where a closed fist really is, in the world, after update. */
  fist(s: Side, out: THREE.Vector3): THREE.Vector3 { return this.arms[s].middle(out); }

  private findRing(model: THREE.Object3D): { mesh: THREE.SkinnedMesh; point: number } | null {
    let at: number[] | null = null, mesh: THREE.SkinnedMesh | null = null, point = 0, best = Infinity;
    model.traverse((o) => { if (Array.isArray(o.userData.ring)) at = o.userData.ring; if (o instanceof THREE.SkinnedMesh && /_Kit/.test(o.name)) mesh = o; });
    if (!at || !mesh) return null;
    const want = V1.fromArray(at), p = (mesh as THREE.SkinnedMesh).geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const far = V2.fromBufferAttribute(p, i).distanceTo(want); if (far < best) { best = far; point = i; } }
    return { mesh, point };
  }
  /** Where a rope is made fast to their harness, in the world, after update. Null for anybody without one. */
  chestRing(out: THREE.Vector3): THREE.Vector3 | null { return this.ring && this.ring.mesh.localToWorld(this.ring.mesh.getVertexPosition(this.ring.point, out)); }

  private glance(dt: number, stride: number): void {
    this.lookWait -= dt;
    if (this.lookWait <= 0) { this.lookWait = 1.4 + this.chance() * 3; this.lookGoal = (this.chance() - 0.5) * (this.grip > 0.2 ? 0.2 : 0.8); }
    if (this.watch) { const to = this.root.worldToLocal(V1.copy(this.watch)); this.lookGoal = clamp(Math.atan2(to.x, to.z), -1, 1); }
    if (this.lookOn > 0 && !this.watch) { this.lookGoal = -1.25; this.lookWait = 0.2; }
    this.lookYaw = dt > 0 ? THREE.MathUtils.damp(this.lookYaw, (this.talking && !this.watch && !(this.lookOn > 0) ? clamp(this.lookGoal, -0.07, 0.07) : this.lookGoal) * (1 - 0.7 * stride), this.lookOn > 0 ? 3 : 4, dt) : this.lookYaw;
    this.head.quaternion.multiply(Q.setFromAxisAngle(UP, this.lookYaw)).multiply(Q.setFromEuler(EULER.set(this.nod.x, this.nod.y, this.nod.z)));
  }

  /** The shared picture his moving eyes are taken from, when they are painted ones. */
  private eyeCopy: THREE.Texture | null = null;
  /** What this person's eyes are like, read once from their own model. Painted eyes come back as a copy that can move, if the new eyes are switched on. */
  private lookOver(mesh: THREE.Mesh): PaintedFace | null {
    if (!(mesh instanceof THREE.SkinnedMesh)) return null; const source = mesh.material as THREE.MeshStandardMaterial, painted = (this.fresh ||= NEW_EYES.on && EASED.includes(source.name)) ? paintedEyes(mesh, source) : null, eyes = painted?.eyes ?? (source.userData.live as LiveFace | undefined)?.eyes; if (!eyes) return null;
    if (painted) this.eyeCopy = painted.copy;
    const i = mesh.skeleton.bones.findIndex((b) => b.name === 'head'), middle = new THREE.Vector3((eyes[0][2] + eyes[1][2]) / 2, (eyes[0][3] + eyes[1][3]) / 2, 0.11), inward = eyes.map((e) => (Math.abs(e[2]) - Math.abs(e[0])) / e[4]) as [number, number];
    this.made = { inward, half: (eyes[0][4] + eyes[1][4]) / 2, tall: (eyes[0][5] + eyes[1][5]) / 2, skeleton: mesh.skeleton, middle: middle.applyMatrix4(mesh.skeleton.boneInverses[i]), ahead: new THREE.Quaternion().setFromRotationMatrix(mesh.skeleton.boneInverses[i]).invert() };
    return painted;
  }

  /** Eyes go first and the head follows. Between looks they make the small jumps real eyes make, and come back to you when talking. */
  private see(dt: number): void {
    const made = this.made; if (!made) return;
    this.dart -= dt;
    if (this.dart <= 0) { this.dart = 0.5 + this.chance() * 1.5; const wide = this.talking || this.watch ? 0.0012 : 0.0026; this.aim.set((this.chance() - 0.5) * 2 * wide, (this.chance() - 0.6) * wide); }
    const goal = this.talking ? 0 : this.lookGoal, k = dt > 0 ? 1 - Math.exp(-45 * dt) : 1, at = this.watch && this.fresh ? lookAt(this.watch, this.head.matrixWorld, made.ahead, made.middle) : null;
    const side = at ? at.side + this.aim.x / made.half : clamp((goal - this.lookYaw) * 0.022 + this.aim.x, -0.0065, 0.0065) / made.half, up = at ? at.up + this.aim.y / made.half : clamp(this.aim.y - this.fold * 0.002, -0.003, 0.003) / made.half;
    this.sight.x += (side - this.sight.x) * k; this.sight.y += (up - this.sight.y) * k; this.keen += ((this.talking || at ? 1 : 0) - this.keen) * (dt > 0 ? 1 - Math.exp(-7 * dt) : 1);
    const [left, right] = this.eyes.slide.value; aimEyes(made, { side: this.sight.x, up: this.sight.y, keen: this.keen, away: at?.away }, left, right, this.fresh);
    this.droop = this.fresh ? (-left.y / made.tall) * 0.3 : 0; // lids go a little of the way with the eyes
    if (this.seeing) { const i = this.seeing.bones.indexOf(this.head as THREE.Bone); this.eyes.head.value.multiplyMatrices(this.head.matrixWorld, this.seeing.boneInverses[i]); }
  }

  private face(dt: number): void {
    if (this.blinkAt < 0 && this.time > this.nextBlink && this.stare < 0.05) this.blinkAt = this.time;
    const blink = this.blinkAt < 0 ? 0 : blinkAmountAt([{ at: this.blinkAt, duration: 0.19, kind: 'blink' }], this.time + dt * 0.5);
    if (this.blinkAt >= 0 && this.time - this.blinkAt > 0.2) { this.blinkAt = -1; this.nextBlink = this.time + 1.6 + this.chance() * 3.4; }
    const shut = Math.max(blink, this.wink, this.droop); this.morph('blink', shut); this.morph('blinkArc', 4 * shut * (1 - shut)); this.morph('browUp', this.brow); this.morph('eyeWide', Math.max(this.stare, -this.droop) * (1 - shut));
    this.morph('jawOpen', this.mouth.open); this.morph('mouthNarrow', this.mouth.narrow); this.morph('smile', Math.max(this.mouth.smile, 0.6 * this.actor.posture.clap));
  }
  morph(name: string, value: number): void {
    for (const f of this.faces) { const i = f.morphTargetDictionary![name]; if (i !== undefined) f.morphTargetInfluences![i] = clamp(value, 0, 1); }
  }

  /** Jim's own rule: the light on him follows the lamps of the job. */
  private light(): void {
    if (!this.lamps) {
      let top: THREE.Object3D = this.root; while (top.parent) top = top.parent;
      if (!(top instanceof THREE.Scene)) return;
      this.lamps = { sky: (top.getObjectByProperty('isHemisphereLight', true) as THREE.HemisphereLight | undefined) ?? null, sun: (top.getObjectByProperty('isDirectionalLight', true) as THREE.DirectionalLight | undefined) ?? null };
    }
    const { sky, sun } = this.lamps; if (!sky) return;
    const day = THREE.MathUtils.smoothstep((0.2126 * sky.color.r + 0.7152 * sky.color.g + 0.0722 * sky.color.b) * sky.intensity, 0, 0.5);
    for (const m of this.materials) m.envMapIntensity = 0.15 + 0.06 * day;
    this.studio.key.value.setRGB(1, 0.9, 0.76); if (sun) this.studio.key.value.lerp(sun.color, 0.3); this.studio.key.value.multiplyScalar(1.4 - 0.65 * day);
    this.studio.rim.value.setRGB(0.95 - 0.35 * day, 1.15 - 0.45 * day, 1.6 - 0.7 * day);
  }

  /** The model is shared with the next job and stays in memory. The renderer's copies of it go: it has put its name down on every shape
   * and picture it drew, and until those are let go of, a closed job's renderer is kept for as long as the model is. */
  dispose(): void {
    this.mixer.stopAllAction(); this.actor.wear(null); this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    const drawn = new Set<Owned>(this.materials); rememberBorrowedResources(this.root, drawn); if (this.eyeCopy) drawn.add(this.eyeCopy);
    releaseBorrowedResources(drawn);
  }
}
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
