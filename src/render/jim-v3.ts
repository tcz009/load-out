import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';
import type { CrewKitDef } from '../game/progression';
import { JIM_EYES, PER_RADIAN, NEW_EYES, aimEyes } from './eye-aim';
import { blinkCurve, mulberry32, type GafferReactionName } from './gaffer-animation';
import { readJimGait, type JimGait } from './jim-gait';
import { JimTea } from './jim-mug';
import { JimRide } from './jim-ride';
import { dressJim, jimStudio } from './jim-skin';
import { jimSkyTexture } from './jim-sky';
import { JimLegs, type JimWalk } from './jim-walk';

/** The one approved 3D Jim. Nothing else may draw a second one. */
export const JIM_V3_FILENAME = 'jim-v3-mobile-e4844bec.glb';
export const JIM_V3_SHA256 = 'e4844bece39b4c30c25290d8011e89da418f6bbb51e2535fec90807cf4c88dea';
/** Authored at 1.79 m; the bay is drawn larger than life, so match the height the camera already frames. */
export const JIM_V3_SCALE = 2.156;
/** Authored body clips in use. Walk gives his own carriage; the recorded gait (jim-gait.ts) moves it, only ever under planned footsteps. */
export const JIM_V3_CLIPS = { idle: 'Idle', talk: 'Talk', wave: 'Wave', cheer: 'ThumbsUp', point: 'Point', walk: 'Walk' } as const;
type JimClip = keyof typeof JIM_V3_CLIPS;
type JimMove = 'stopL' | 'stopR';

const URL_V3 = `${PUBLIC_BASE_URL}assets/models/gaffer/${JIM_V3_FILENAME}`;
const RETRY_MS = [800, 4000];
const FADE_SECONDS = 0.35;

interface JimTemplate { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; gait: JimGait }
let template: JimTemplate | null = null;
let request: Promise<JimTemplate | null> | null = null;

export function resetJimV3ForTests(): void { template = null; request = null; }
export function readyJimV3(): JimTemplate | null { return template; }

/** Load once. A failed download is retried, then left for the next job: never swapped for a different Jim. */
export function loadJimV3(): Promise<JimTemplate | null> {
  request ??= (async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await fetch(URL_V3);
        if (!response.ok) throw new Error(`Jim V3 fetch failed: ${response.status}`);
        const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
        // Body only: the live voice owns the face and his gaze owns the eyes, so the authored tracks must not compete with them.
        const clips = new Map(gltf.animations.map((clip) => [clip.name,
          new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter((track) => !track.name.endsWith('morphTargetInfluences') && !/^eye[LR]\./.test(track.name)))]));
        if (Object.values(JIM_V3_CLIPS).some((name) => !clips.has(name))) throw new Error('Jim V3 is missing a clip');
        template = { scene: gltf.scene, clips, gait: readJimGait(gltf.scene, clips.get(JIM_V3_CLIPS.idle)!, clips.get(JIM_V3_CLIPS.walk)!) };
        return template;
      } catch (error) {
        if (attempt >= RETRY_MS.length) {
          console.warn('Jim V3 is unavailable', error);
          request = null;
          return null;
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS[attempt]));
      }
    }
  })();
  return request;
}

export interface JimPerformance {
  /** A real recording is being heard now. */
  talking: boolean;
  reaction: GafferReactionName;
  reactionGeneration: number;
  jaw: number; narrow: number; wide: number;
  blink: number; browRaise: number;
  headPitch: number; headYaw: number; headRoll: number;
  /** Where his mind is, in radians off straight ahead; his eyes go there in quick glances. */
  gazeYaw: number; gazePitch: number;
  /** Set while he is walking somewhere; its feet are in world space. */
  walk?: JimWalk | null;
  /** He is getting into, driving or getting out of his forklift. */
  riding?: boolean;
}

/** Skinned Jim V3: authored body clips, with the face and small head beats driven live. */
export class JimV3 {
  readonly root = new THREE.Group();
  readonly head: THREE.Object3D;
  readonly gait: JimGait;
  /** Made the first time he has a brew. */
  tea: JimTea | null = null;
  /** Made the first time he gets into a forklift. */
  ride: JimRide | null = null;
  private readonly legs: JimLegs;
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = {} as Record<JimClip, THREE.AnimationAction>;
  /** His thumb leans back when he sticks it up; the clip only straightens it. */
  private readonly thumb: { bone: THREE.Object3D; clip: THREE.Quaternion; back: THREE.Quaternion }[];
  private readonly weights: Record<JimClip, number> = { idle: 1, talk: 0, wave: 0, cheer: 0, point: 0, walk: 0 };
  private readonly stops = {} as Record<JimMove, THREE.AnimationAction>;
  private readonly faces: THREE.Mesh[] = [];
  private readonly ownMaterials: THREE.Material[] = [];
  private readonly surfaces = new Set<THREE.MeshStandardMaterial>();
  private readonly studio = jimStudio();
  private skylight: THREE.HemisphereLight | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private readonly eyes: { bone: THREE.Object3D; rest: THREE.Quaternion }[];
  private readonly gaze = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, wait: 0, headYaw: 0, headPitch: 0, keen: 0 };
  private readonly turned: [THREE.Vector2, THREE.Vector2] = [new THREE.Vector2(), new THREE.Vector2()];
  private readonly chance = mulberry32(0x9a22e);
  /** Where he was last seen from; until he has been drawn, nobody is looking at him. */
  private readonly seenFrom = new THREE.Vector3(); private seen = false;
  private readonly beatOf = { loud: 0, wait: 0, brow: 0, blink: 0, count: 0 };
  private readonly headPose = new THREE.Quaternion();
  private readonly beat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly toYou = new THREE.Vector3(); private readonly ahead = new THREE.Vector3();
  private gesture: JimClip | null = null;
  private seenGeneration: number;

  constructor(source: JimTemplate, kit: CrewKitDef, recolour: boolean, reactionGeneration: number) {
    this.seenGeneration = reactionGeneration;
    this.gait = source.gait;
    const model = cloneSkinned(source.scene);
    model.name = 'jim_v3';
    this.root.name = 'jim-v3-rig';
    this.root.add(model);
    this.root.scale.setScalar(JIM_V3_SCALE);
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false; // bones move him outside the resting bounds
      if (object.morphTargetDictionary && object.morphTargetInfluences) this.faces.push(object);
      const part = object.material.name === 'Jim_Body' ? 'vest' : object.material.name === 'Jim_Head' ? 'hat' : null;
      object.material = dressJim(object.material, this.studio, recolour && part ? { part, colour: part === 'vest' ? kit.hiVis : kit.hat } : undefined);
      this.ownMaterials.push(object.material);
      object.material.envMap = jimSkyTexture();
      object.material.envMapIntensity = 0.25;
      this.surfaces.add(object.material);
    });
    if (this.faces[0]) this.faces[0].onBeforeRender = (_renderer, _scene, camera) => { this.seenFrom.setFromMatrixPosition(camera.matrixWorld); this.seen = true; };
    this.head = model.getObjectByName('head') ?? model;
    this.model = model;
    this.legs = new JimLegs(model);
    this.eyes = ['eyeL', 'eyeR'].map((name) => {
      const bone = model.getObjectByName(name) ?? new THREE.Object3D();
      return { bone, rest: bone.quaternion.clone() };
    });
    const across = new THREE.Vector3(1, 0, 0);
    this.thumb = ([['thumb2R', 0.28], ['thumb3R', 0.5]] as const).map(([name, angle]) => {
      const bone = model.getObjectByName(name) ?? new THREE.Object3D();
      return { bone, clip: bone.quaternion.clone(), back: new THREE.Quaternion().setFromAxisAngle(across, angle) };
    });
    this.mixer = new THREE.AnimationMixer(model);
    for (const key of Object.keys(JIM_V3_CLIPS) as JimClip[]) {
      const action = this.mixer.clipAction(key === 'walk' ? source.gait.clips.walk : source.clips.get(JIM_V3_CLIPS[key])!);
      if (key === 'walk') action.timeScale = 0; // his steps set its time
      else if (key !== 'idle' && key !== 'talk') { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
      action.play().setEffectiveWeight(this.weights[key]);
      this.actions[key] = action;
    }
    for (const key of ['stopL', 'stopR'] as const) {
      this.stops[key] = this.mixer.clipAction(source.gait.clips[key]).play().setEffectiveWeight(0);
      this.stops[key].timeScale = 0;
    }
    this.mixer.update(0); // a natural stance from the very first frame, even when motion is frozen
    this.headPose.copy(this.head.quaternion);
  }

  mount(): JimRide { return (this.ride ??= new JimRide(this.model, this.legs, this.gait)); }
  brew(): JimTea { return (this.tea ??= new JimTea(this.model)); }

  update(step: number, now: JimPerformance): void {
    if (now.reactionGeneration !== this.seenGeneration) {
      this.seenGeneration = now.reactionGeneration;
      const next = now.reaction === 'wave' || now.reaction === 'cheer' || now.reaction === 'point' ? now.reaction : null;
      // A gesture always plays through once; the same one is never restarted halfway.
      if (next && next !== this.gesture) { this.gesture = next; this.restart(next); }
    }
    if (this.gesture) {
      const action = this.actions[this.gesture];
      if (action.time >= action.getClip().duration - FADE_SECONDS) this.gesture = null;
    }
    const lead: JimClip = this.gesture ?? (now.talking ? 'talk' : 'idle');
    if (lead === 'talk' && this.weights.talk === 0) this.restart('talk');
    let total = 0;
    for (const key of Object.keys(this.weights) as JimClip[]) {
      const change = step / FADE_SECONDS;
      this.weights[key] = key === lead ? Math.min(1, this.weights[key] + change) : Math.max(0, this.weights[key] - change);
      total += this.weights[key];
    }
    // Walking takes over from whatever he was doing, and hands back, at the pace of his first and last steps.
    const stride = now.walk?.weight ?? 0, stop = now.walk?.stopping ?? 0;
    for (const key of Object.keys(this.weights) as JimClip[]) this.actions[key].setEffectiveWeight((this.weights[key] / (total || 1)) * (1 - stride - stop));
    this.actions.walk.setEffectiveWeight(stride);
    for (const key of ['stopL', 'stopR'] as const) {
      this.stops[key].setEffectiveWeight(now.walk && key === `stop${now.walk.last}` ? stop : 0);
      if (now.walk) this.stops[key].time = now.walk.stopPhase;
    }
    if (now.walk) this.actions.walk.time = now.walk.phase * this.actions.walk.getClip().duration;

    // Head beats sit on top of the clip, so take the last one off before the mixer blends the next frame.
    this.head.quaternion.copy(this.headPose);
    for (const t of this.thumb) t.bone.quaternion.copy(t.clip);
    this.legs.release();
    this.tea?.release();
    this.ride?.release();
    this.mixer.update(step);
    for (const t of this.thumb) { t.clip.copy(t.bone.quaternion); t.bone.quaternion.multiply(this.beat.identity().slerp(t.back, this.weights.cheer)); }
    this.headPose.copy(this.head.quaternion);
    this.head.quaternion.multiply(this.beat.setFromEuler(this.euler.set(now.headPitch, now.headYaw, now.headRoll)));
    if (now.riding) this.mount().pose(step, this.gesture !== null);
    else if (now.walk) this.legs.place(now.walk.feet, step);
    if (this.tea) this.tea.seated = !!now.riding;
    this.tea?.update(step, { talking: now.talking, busy: !!now.walk || this.gesture !== null || (!!now.riding && !!this.ride?.moving) });
    const sip = this.tea?.drinking ?? 0;

    // The look off the front of the app. At rest both eyes are bright, with one brow a touch up and a warm closed smile;
    // the wink and the full grin are kept for a greeting, a thumbs up and praise.
    this.glance(step, now);
    const stress = this.stress(step, now), { cheer, wave } = this.weights;
    const speech = now.talking ? 1 - 0.65 * cheer : 1;
    const grin = Math.max(cheer * speech, wave * 0.55 * speech, now.talking ? 0.14 + now.wide * 0.22 : 0);
    const wink = Math.max(cheer, wave * this.winkOf(this.actions.wave)) * (1 - sip);
    this.morph('grin', grin);
    this.morph('wink', Math.max(0.1, wink));
    this.morph('jawOpen', now.jaw);
    this.morph('mouthNarrow', Math.max(now.narrow, sip * 0.45));
    this.morph('smile', (0.32 + now.wide * 0.3 + now.jaw * 0.2) * (1 - grin));
    const blink = Math.min(1, Math.max(now.blink, stress.blink, sip > 0.4 ? (sip - 0.4) * 1.3 : 0) * (1 - wink));
    this.morph('blink', blink);
    this.morph('blinkArc', 4 * blink * (1 - blink)); // half way down, his lids ride over the ball rather than cutting through it
    this.morph('browUp', now.browRaise * 3 + stress.brow);
    this.studio.crease.value.set(Math.max(0, wink - 0.1) / 0.9, grin, Math.min(1, now.browRaise * 3 + stress.brow));
    this.matchLight();
  }

  /** One quick wink inside a longer gesture. */
  private winkOf(action: THREE.AnimationAction): number {
    return THREE.MathUtils.smoothstep(action.time, 0.55, 0.7) * (1 - THREE.MathUtils.smoothstep(action.time, 1.05, 1.3));
  }

  /** A word he leans on lifts his brows, and every other one gets a blink, the way people punctuate their own talk. */
  private stress(step: number, now: JimPerformance): { brow: number; blink: number } {
    const b = this.beatOf;
    const jump = now.talking ? now.jaw - b.loud : 0;
    b.loud += (now.jaw - b.loud) * (1 - Math.exp(-3 * step));
    b.wait -= step; b.blink = Math.max(0, b.blink - step);
    if (jump > 0.2 && b.wait <= 0) { b.wait = 0.85; b.count += 1; b.brow = 1; if (b.count % 2 === 0) b.blink = 0.17; }
    b.brow *= Math.exp(-3.2 * step);
    return { brow: b.brow * 0.22, blink: blinkCurve(1 - b.blink / 0.17) };
  }

  /** Eyes jump and then rest; they do not drift. While his head bobs they stay on what he is looking at. */
  private glance(step: number, now: JimPerformance): void {
    const g = this.gaze;
    g.wait -= step;
    if (g.wait <= 0) {
      const keen = now.talking || this.gesture ? 0.55 : 1; // his eyes stay on you while he has something to say
      const yaw = (now.gazeYaw * 1.2 + (this.chance() - 0.5) * 0.12) * keen, pitch = (now.gazePitch * 1.2 + (this.chance() - 0.5) * 0.08) * keen;
      if (Math.hypot(yaw - g.toYaw, pitch - g.toPitch) > 0.16 && this.beatOf.blink === 0) this.beatOf.blink = 0.17;
      g.toYaw = yaw; g.toPitch = pitch; g.wait = 0.5 + this.chance() * 1.7;
    }
    const jump = 1 - Math.exp(-32 * step), settle = 1 - Math.exp(-1.6 * step);
    g.yaw += (g.toYaw - g.yaw) * jump; g.pitch += (g.toPitch - g.pitch) * jump;
    g.headYaw += (now.headYaw - g.headYaw) * settle; g.headPitch += (now.headPitch - g.headPitch) * settle;
    g.keen += ((now.talking || this.gesture ? 1 : this.facingYou()) - g.keen) * (1 - Math.exp(-7 * step));
    this.aimEyes(g.yaw - 0.7 * (now.headYaw - g.headYaw), g.pitch - 0.7 * (now.headPitch - g.headPitch));
  }

  /** 1 with his face to whoever is watching, easing to 0 as he turns past about 35 degrees. */
  private facingYou(): number {
    if (!this.seen) return 0;
    this.toYou.copy(this.seenFrom).sub(this.head.getWorldPosition(this.ahead)).normalize(); this.ahead.set(0, 0, 1).applyQuaternion(this.head.getWorldQuaternion(this.beat));
    return THREE.MathUtils.smoothstep(this.toYou.dot(this.ahead), 0.82, 0.94);
  }

  /** Both eyes on one thing, with the lids going up and down with them. */
  private aimEyes(yaw: number, pitch: number): void {
    const [left, right] = this.turned; aimEyes(JIM_EYES, { side: yaw * PER_RADIAN, up: -pitch * PER_RADIAN, keen: this.gaze.keen }, left, right, NEW_EYES.jim);
    const x = -left.y, y = (left.x + right.x) / 2;
    this.eyes.forEach((eye, i) => eye.bone.quaternion.setFromEuler(this.euler.set(x, this.turned[i].x, 0, 'YXZ')).multiply(eye.rest));
    this.euler.order = 'XYZ';
    this.morph('lookDown', x / 0.35, -1);
    // The highlight follows the look part of the way, so it stays on the iris without sticking to it.
    this.studio.ahead.value.set(0, 0, 1).applyEuler(this.euler.set(x * 0.6, y * 0.6, 0)).applyQuaternion(this.head.getWorldQuaternion(this.beat));
  }

  /** His key light, edge light and shine follow the job's own lamps, so he is as clear at night as by day and still belongs there. */
  private matchLight(): void {
    if (!this.skylight?.parent) {
      let top: THREE.Object3D = this.root;
      while (top.parent) top = top.parent;
      this.skylight = (top.getObjectByProperty('isHemisphereLight', true) as THREE.HemisphereLight | undefined) ?? null;
      this.sun = (top.getObjectByProperty('isDirectionalLight', true) as THREE.DirectionalLight | undefined) ?? null;
    }
    if (!this.skylight) return;
    const { r, g, b } = this.skylight.color;
    const day = THREE.MathUtils.smoothstep((0.2126 * r + 0.7152 * g + 0.0722 * b) * this.skylight.intensity, 0, 0.5);
    for (const surface of this.surfaces) surface.envMapIntensity = 0.15 + 0.06 * day;
    this.studio.key.value.setRGB(1, 0.9, 0.76);
    if (this.sun) this.studio.key.value.lerp(this.sun.color, 0.3);
    this.studio.key.value.multiplyScalar(1.4 - 0.65 * day);
    this.studio.rim.value.setRGB(0.95 - 0.35 * day, 1.15 - 0.45 * day, 1.6 - 0.7 * day);
  }

  closeMouth(): void {
    this.morph('jawOpen', 0);
    this.morph('mouthNarrow', 0);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.tea?.dispose();
    this.root.traverse((object) => { if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose(); });
    for (const material of this.ownMaterials) material.dispose();
  }

  private restart(clip: JimClip): void {
    this.actions[clip].reset().play();
  }

  private morph(name: string, value: number, least = 0): void {
    for (const face of this.faces) {
      const index = face.morphTargetDictionary![name];
      if (index !== undefined) face.morphTargetInfluences![index] = Math.min(1, Math.max(least, value));
    }
  }
}
