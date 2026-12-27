import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { PUBLIC_BASE_URL } from '../assets/public-base';
import type { CrewKitDef } from '../game/progression';
import type { GafferReactionName } from './gaffer-animation';
import { readJimGait, type JimGait } from './jim-gait';
import { JimTea } from './jim-mug';
import { JimRide } from './jim-ride';
import { jimSkyTexture } from './jim-sky';
import { JimLegs, type JimWalk } from './jim-walk';

/** The one approved 3D Jim. Nothing else may draw a second one. */
export const JIM_V3_FILENAME = 'jim-v3-mobile-e0eb7304.glb';
export const JIM_V3_SHA256 = 'e0eb7304075135d7244e8ae8d32f07c7ef494664d508a27dac6ab2eed328348a';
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
        // Body only: the live voice owns the face, so the authored face tracks must not compete with it.
        const clips = new Map(gltf.animations.map((clip) => [clip.name,
          new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter((track) => !track.name.endsWith('morphTargetInfluences')))]));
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

/** Crew kits recolour only the orange vest cloth and the pale hard hat (rest height above the brows). */
function kitMaterial(source: THREE.MeshStandardMaterial, part: 'vest' | 'hat', colour: string): THREE.MeshStandardMaterial {
  const material = source.clone();
  const kit = new THREE.Color(colour);
  material.userData.crewKit = `${part}:${colour}`;
  material.customProgramCacheKey = () => `jim-v3-${part}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.jimKit = { value: kit };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vJimRestY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvJimRestY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 jimKit;\nvarying float vJimRestY;')
      .replace('#include <map_fragment>', part === 'vest'
        ? `#include <map_fragment>
{ vec3 c = diffuseColor.rgb; float r = max(c.r, 0.0001);
  float cloth = (1.0 - smoothstep(0.04, 0.07, c.b / r)) * (1.0 - smoothstep(0.19, 0.27, c.g / r)) * smoothstep(0.08, 0.2, c.r);
  diffuseColor.rgb = mix(c, jimKit * c.r, cloth); }`
        : `#include <map_fragment>
{ vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float shell = step(1.575, vJimRestY) * (1.0 - smoothstep(0.2, 0.35, (top - low) / max(top, 0.0001))) * smoothstep(0.12, 0.22, top);
  diffuseColor.rgb = mix(c, jimKit * min(1.0, c.g / 0.64), shell); }`);
  };
  return material;
}

export interface JimPerformance {
  /** A real recording is being heard now. */
  talking: boolean;
  reaction: GafferReactionName;
  reactionGeneration: number;
  jaw: number; narrow: number; wide: number;
  blink: number; browRaise: number;
  headPitch: number; headYaw: number; headRoll: number;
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
  private readonly weights: Record<JimClip, number> = { idle: 1, talk: 0, wave: 0, cheer: 0, point: 0, walk: 0 };
  private readonly stops = {} as Record<JimMove, THREE.AnimationAction>;
  private readonly faces: THREE.Mesh[] = [];
  private readonly ownMaterials: THREE.Material[] = [];
  private readonly surfaces = new Set<THREE.MeshStandardMaterial>();
  private skylight: THREE.HemisphereLight | null = null;
  private readonly headPose = new THREE.Quaternion();
  private readonly beat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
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
      if (recolour && part) {
        object.material = kitMaterial(object.material, part, part === 'vest' ? kit.hiVis : kit.hat);
        this.ownMaterials.push(object.material);
      }
      object.material.envMap = jimSkyTexture();
      object.material.envMapIntensity = 0.25;
      this.surfaces.add(object.material);
    });
    this.head = model.getObjectByName('head') ?? model;
    this.model = model;
    this.legs = new JimLegs(model);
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
    this.legs.release();
    this.tea?.release();
    this.ride?.release();
    this.mixer.update(step);
    this.headPose.copy(this.head.quaternion);
    this.head.quaternion.multiply(this.beat.setFromEuler(this.euler.set(now.headPitch, now.headYaw, now.headRoll)));
    if (now.riding) this.mount().pose(step, this.gesture !== null);
    else if (now.walk) this.legs.place(now.walk.feet, step);
    this.tea?.update(step, { talking: now.talking, busy: !!now.walk || this.gesture !== null });
    const sip = this.tea?.drinking ?? 0;

    // The look off the front of the app: one brow up and one eye narrowed, with the full grin saved for a thumbs up.
    const grin = this.weights.cheer * (now.talking ? 0.35 : 1);
    this.morph('grin', grin);
    this.morph('cock', (now.talking ? 0.3 : 0.5 + this.weights.cheer * 0.5) * (1 - now.blink) * (1 - sip));
    this.morph('jawOpen', now.jaw);
    this.morph('mouthNarrow', Math.max(now.narrow, sip * 0.45));
    this.morph('smile', (0.3 + now.wide * 0.25 + this.weights.wave * 0.3) * (1 - grin));
    this.morph('blink', Math.max(now.blink, sip > 0.4 ? (sip - 0.4) * 1.3 : 0));
    this.morph('browUp', now.browRaise * 5);
    this.matchLight();
  }

  /** His reflections follow the job's own sky, so he shines in the day yard and does not glow on a night site. */
  private matchLight(): void {
    if (!this.skylight?.parent) {
      let top: THREE.Object3D = this.root;
      while (top.parent) top = top.parent;
      this.skylight = (top.getObjectByProperty('isHemisphereLight', true) as THREE.HemisphereLight | undefined) ?? null;
    }
    if (!this.skylight) return;
    const { r, g, b } = this.skylight.color;
    const day = THREE.MathUtils.smoothstep((0.2126 * r + 0.7152 * g + 0.0722 * b) * this.skylight.intensity, 0, 0.5);
    for (const surface of this.surfaces) surface.envMapIntensity = 0.14 + 0.16 * day;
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

  private morph(name: string, value: number): void {
    for (const face of this.faces) {
      const index = face.morphTargetDictionary![name];
      if (index !== undefined) face.morphTargetInfluences![index] = Math.min(1, Math.max(0, value));
    }
  }
}
