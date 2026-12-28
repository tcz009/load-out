import * as THREE from 'three';
import { CREW_KITS, type CrewKitDef } from '../game/progression';
import { JIM_V3_SCALE, JimV3, loadJimV3, readyJimV3 } from './jim-v3';
import type { JimRide } from './jim-ride';
import { JimWalk, type WalkEnd } from './jim-walk';
import { ModelBuilder } from './model-builder';
import {
  LEGACY_TALK_CAPTION,
  REST_MOUTH_TARGET,
  modulateTargetByAmplitude,
  normaliseAmplitudeSource,
  planSpeech,
  sampleSpeech,
  VoiceFollower,
  speechClockFromVoicePlayback,
  type GafferMouthTarget,
  type GafferSpeechClock,
  type GafferSpeechClockSample,
  type GafferViseme,
  type GafferVoicePlaybackLike,
  type SpeechSample,
  type VisemePlan,
} from './gaffer-speech';
import {
  BLINK_CLOSED_SCALE,
  BlinkScheduler,
  DEFAULT_GAFFER_SEED,
  ReactionController,
  type BlinkEvent,
  type GafferReactionName,
  type ReactionQueueItem,
} from './gaffer-animation';

export type GafferReaction = GafferReactionName;
export type {
  GafferMouthTarget,
  GafferSpeechClock,
  GafferSpeechClockSample,
  GafferViseme,
  GafferVoicePlaybackLike,
};
export { speechClockFromVoicePlayback };

/** Kept for compatibility with existing imports: `'idle' | 'wave' | 'cheer' | 'point' | 'nod' | 'shrug'`. */
export type GafferSpeechStopReason = 'ended' | 'error' | 'interrupted' | 'hidden' | 'manual' | 'reduced-motion';

export interface GafferRigOptions {
  /** Seed for the deterministic blink/gaze schedule. Defaults to DEFAULT_GAFFER_SEED. */
  seed?: number;
  /**
   * Advance caption-less legacy talk by wall-clock gaps after a paused rAF
   * (hidden tab / throttled background), so stale talk closes on return.
   * Tests that simulate time with `dt` can switch this off for exact control.
   */
  wallClock?: boolean;
  /** The Home preview hides this rig: defer V3's network/parse work until first visible use. */
  deferDetailedTemplate?: boolean;
}

export interface GafferSpeechState {
  active: boolean;
  caption: string;
  source: 'caption' | 'legacy' | 'none';
  /** Seconds since the cue started, from the playback clock (or the internal fallback). */
  elapsed: number;
  duration: number;
  remaining: number;
  viseme: GafferViseme;
  /** Scheduler target after amplitude modulation: what the mouth is easing toward. */
  target: GafferMouthTarget;
  /** Raw scheduler target before amplitude modulation. */
  plannedTarget: GafferMouthTarget;
  /** Current smoothed articulation plus the real mouth mesh height (scale.y). */
  mouth: GafferMouthTarget & { height: number };
  closure: boolean;
  /** Measured/normalised envelope from the clock, or null when none was supplied. */
  amplitude: number | null;
  amplitudeSource: 'analyser' | 'timed' | 'external' | 'none';
  /** Amplitude factor applied to mouth opening (1 = none). */
  drive: number;
  clock: 'external' | 'internal' | 'none';
  segments: number;
  lastStop: GafferSpeechStopReason | null;
}

export interface GafferAnimationState {
  time: number;
  reaction: GafferReaction;
  reactionRemaining: number;
  reactionQueue: readonly ReactionQueueItem[];
  reactionGeneration: number;
  /** 0..1 eyelid closure from the irregular blink schedule. */
  blink: number;
  nextBlinks: readonly BlinkEvent[];
  browRaise: number;
  browTilt: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  eyeSquint: number;
  gazeYaw: number;
  gazePitch: number;
  breathing: number;
  seed: number;
}

export interface GafferDebugState {
  speech: GafferSpeechState;
  animation: GafferAnimationState;
}

const SKIN = '#f0ac7f';
const SKIN_DARK = '#d98c61';
const SKIN_NOSE = '#e7a176';
const HAIR = '#4b3024';
const NAVY = '#1e2949';
const BOOT = '#5d3c2c';
const MOUTH = '#4c1820';
const EYE_WHITE = '#fffdf5';
const PUPIL = '#1e2030';
const CHEEK = '#f29b90';

const materials = new Map<string, THREE.MeshStandardMaterial>();

function mat(color: string, roughness = 0.72): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness}`;
  const existing = materials.get(key);
  if (existing) return existing;
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  materials.set(key, m);
  return m;
}

function sphere(radius: number, color: string, position: [number, number, number], scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat(color));
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A ready-scaled smooth ellipsoid, used for the softer Gaffer shapes. */
function ellipsoidGeometry(radius: number, scale: [number, number, number], widthSegments = 20, heightSegments = 14): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  geometry.scale(scale[0], scale[1], scale[2]);
  return geometry;
}

/** Darken or lighten a crew-kit colour while keeping its hue. */
function shade(color: string, delta: number): string {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0.05, Math.min(0.95, hsl.l + delta)));
  return `#${c.getHexString()}`;
}

/** Smooth exponential follow used for expression offsets (no sudden snaps). */
function damp(current: number, target: number, step: number, rate: number): number {
  if (step <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-rate * step));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface GafferBases {
  headY: number;
  browLeftY: number;
  browRightY: number;
  browLeftZ: number;
  browRightZ: number;
  mouthY: number;
  armLeftY: number;
  armRightY: number;
  bodyY: number;
}

interface ExpressionState {
  armLeft: number;
  armRight: number;
  armLift: number;
  browRaise: number;
  browTilt: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  eyeSquint: number;
  gazeYaw: number;
  gazePitch: number;
  bodyLean: number;
  nod: number;
  cheer: number;
}

export class GafferRig {
  readonly root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  private armLeft = new THREE.Group();
  private armRight = new THREE.Group();
  private mouth!: THREE.Mesh;
  private teeth!: THREE.Mesh;
  private eyeLeft = new THREE.Group();
  private eyeRight = new THREE.Group();
  private browLeft!: THREE.Mesh;
  private browRight!: THREE.Mesh;

  // --- expression / idle ----------------------------------------------------
  private readonly reactions = new ReactionController();
  private readonly blink: BlinkScheduler;
  private readonly seed: number;
  private readonly useWallClock: boolean;
  private readonly expr: ExpressionState = {
    armLeft: -0.16,
    armRight: 0.16,
    armLift: 0,
    browRaise: 0,
    browTilt: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    eyeSquint: 0,
    gazeYaw: 0,
    gazePitch: 0,
    bodyLean: 0,
    nod: 0,
    cheer: 0,
  };
  private bases: GafferBases = {
    headY: 2.97,
    browLeftY: 0.235,
    browRightY: 0.235,
    browLeftZ: 0.06,
    browRightZ: -0.06,
    mouthY: -0.3,
    armLeftY: 2.13,
    armRightY: 2.13,
    bodyY: 0,
  };
  private lastBlink = 0;
  private baseY = 0;
  private time = 0;

  // --- speech ---------------------------------------------------------------
  private plan: VisemePlan | null = null;
  private speechClock: GafferSpeechClock | null = null;
  private speechClockKind: 'external' | 'internal' | 'none' = 'none';
  private speechActive = false;
  private speechCaption = '';
  private speechSource: 'caption' | 'legacy' | 'none' = 'none';
  private speechDuration = 0;
  private speechElapsed = 0;
  /** Holds the mouth to the pauses in the recording while its loudness is measured. */
  private voiceFollower: VoiceFollower | null = null;
  private speechViseme: GafferViseme = 'rest';
  private speechTarget: GafferMouthTarget = { ...REST_MOUTH_TARGET };
  private speechRawTarget: GafferMouthTarget = { ...REST_MOUTH_TARGET };
  private speechClosure = true;
  private speechAmplitude: number | null = null;
  private speechAmplitudeSource: 'analyser' | 'timed' | 'external' | 'none' = 'none';
  private speechDrive = 1;
  private speechSegments = 0;
  private lastStopReason: GafferSpeechStopReason | null = null;
  private lastUpdateWall = -1;
  private mouthOpen = 0;
  private mouthWide = 0;
  private mouthRound = 0;
  private mouthTeeth = 0;
  private detailedTemplateRequested = false;
  private v3: JimV3 | null = null;
  private walk: JimWalk | null = null;
  /** Which way he would like to face, how long he has not, and how far his head makes up for it. */
  private facing: number | null = null;
  private tea: 'in hand' | THREE.Object3D | null = null;
  private truck: { x: number; y: number; z: number; yaw: number } | null = null;
  private askew = 0;
  private glance = 0;
  /** Head lifted to a player whose view is above him, from the end of a walk until he is next placed. */
  private lift = 0;
  private liftGoal = 0;
  private speechAudible = true;
  private jaw = 0;

  constructor(kit: CrewKitDef, options: GafferRigOptions = {}) {
    this.seed = Number.isFinite(options.seed) ? Number(options.seed) : DEFAULT_GAFFER_SEED;
    this.useWallClock = options.wallClock !== false;
    this.blink = new BlinkScheduler(this.seed);
    this.root.name = 'gaffer';
    const b = new ModelBuilder();

    // Boots and trousers — rounded toes and capsule legs instead of squared-off blocks.
    for (const sx of [-1, 1]) {
      b.box([0.43, 0.25, 0.84], [sx * 0.3, 0.145, 0.11], BOOT, 0.145);
      b.box([0.39, 0.16, 0.35], [sx * 0.3, 0.3, 0.25], '#6f482f', 0.08);
      b.addGeometry(ellipsoidGeometry(0.215, [0.91, 0.58, 1.0], 18, 12), BOOT, [sx * 0.3, 0.14, 0.36]);
      b.addGeometry(new THREE.CapsuleGeometry(0.165, 0.52, 5, 14), NAVY, [sx * 0.29, 0.79, 0]);
    }
    // Torso: hi-vis jacket with chunky reflective bands.
    b.box([1.23, 1.17, 0.72], [0, 1.73, 0], kit.hiVis, 0.27, [0, 0, 0], 3);
    for (const y of [1.44, 1.84]) {
      b.box([1.25, 0.125, 0.75], [0, y, 0.01], kit.trim, 0.085);
    }
    for (const x of [-0.37, 0.37]) {
      b.box([0.12, 1.01, 0.74], [x, 1.73, 0.02], kit.trim, 0.07);
    }
    b.box([0.06, 0.92, 0.03], [0, 1.71, 0.376], '#38415b', 0.02);
    b.box([1.12, 0.15, 0.5], [0, 1.26, 0.035], '#2b3047', 0.075);
    b.box([0.25, 0.18, 0.08], [0, 1.27, 0.34], '#f3c031', 0.035);
    // A little name patch on the chest.
    b.badge('GAFFER', '#f6f0df', '#1b2a4d', 0.54, 0.23, [0.3, 1.94, 0.423]);
    // Neck with a soft collar ring and rounded sleeve caps.
    b.cylinder(0.27, 0.22, [0, 2.36, 0], SKIN_DARK, [0, 0, 0], 24);
    b.addGeometry(new THREE.TorusGeometry(0.295, 0.035, 10, 26), shade(kit.hiVis, -0.14), [0, 2.35, 0], [Math.PI / 2, 0, 0]);
    for (const sx of [-1, 1]) b.addGeometry(ellipsoidGeometry(0.25, [0.88, 0.98, 0.92], 20, 14), kit.hiVis, [sx * 0.64, 2.1, 0]);
    this.body.add(b.build('gaffer-body'));

    this.buildArm(this.armLeft, -1, kit);
    this.buildArm(this.armRight, 1, kit);
    this.root.add(this.body, this.armLeft, this.armRight);

    // Head: big, friendly and wearing an appropriately oversized hard hat.
    const hb = new ModelBuilder();
    const headGeo = new THREE.SphereGeometry(0.58, 32, 22);
    headGeo.scale(1.06, 1.0, 0.95);
    hb.addGeometry(headGeo, SKIN, [0, 0, 0]);

    for (const sx of [-1, 1]) {
      // Soft ears and rosy cheeks.
      hb.addGeometry(ellipsoidGeometry(0.16, [0.68, 1.0, 0.7], 16, 12), SKIN, [sx * 0.64, -0.03, 0]);
      hb.addGeometry(ellipsoidGeometry(0.085, [0.42, 0.88, 0.35], 14, 10), SKIN_DARK, [sx * 0.695, -0.03, 0.015]);
      hb.addGeometry(ellipsoidGeometry(0.12, [1.18, 0.78, 0.35], 16, 12), CHEEK, [sx * 0.365, -0.15, 0.525]);
      // Sideburns peeking out from under the brim.
      hb.addGeometry(ellipsoidGeometry(0.13, [0.55, 1.0, 0.55], 16, 10), HAIR, [sx * 0.555, 0.1, 0.16]);
    }

    // A rounder nose with a gentle highlight.
    hb.addGeometry(ellipsoidGeometry(0.17, [1.0, 0.95, 0.92], 24, 18), SKIN_NOSE, [0, -0.03, 0.6]);
    hb.addGeometry(ellipsoidGeometry(0.032, [1.0, 1.0, 0.6], 12, 8), '#ffd3b5', [-0.045, 0.04, 0.748]);

    // A softer, single-piece moustache with gently upturned tips.
    for (const sx of [-1, 1]) {
      hb.addGeometry(ellipsoidGeometry(0.225, [1.0, 0.47, 0.38], 18, 12), HAIR, [sx * 0.185, -0.19, 0.6], [0, 0, sx * 0.15]);
      hb.addGeometry(ellipsoidGeometry(0.11, [1.0, 0.52, 0.72], 16, 10), HAIR, [sx * 0.405, -0.21, 0.56], [0, 0, sx * 0.32]);
    }

    // Hard hat: a smooth oval brim replaces the old rectangular slab, and the
    // dome gets a rounded ridge in place of the blocky top box.
    hb.addGeometry(new THREE.SphereGeometry(0.67, 30, 18, 0, Math.PI * 2, 0, Math.PI / 2), kit.hat, [0, 0.25, 0]);
    hb.addGeometry(ellipsoidGeometry(0.77, [1.0, 0.14, 0.95], 32, 16), kit.hat, [0, 0.385, 0.07]);
    hb.addGeometry(new THREE.TorusGeometry(0.675, 0.028, 10, 30), shade(kit.hat, -0.1), [0, 0.385, 0], [Math.PI / 2, 0, 0]);
    hb.addGeometry(new THREE.CapsuleGeometry(0.075, 0.32, 4, 10), kit.hat, [0, 0.885, 0], [Math.PI / 2, 0, 0]);
    hb.addGeometry(new THREE.CapsuleGeometry(0.02, 0.22, 3, 8), '#f3f1e5', [0, 0.976, 0], [Math.PI / 2, 0, 0]);
    hb.badge('CE', '#fff8e7', '#0f2454', 0.34, 0.17, [0, 0.7, 0.5], [-0.69, 0, 0]);

    // Round ear defenders, in a neutral navy so every crew-kit colour works.
    for (const sx of [-1, 1]) {
      hb.addGeometry(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 20), '#2b3d5a', [sx * 0.695, 0.06, -0.005], [0, 0, Math.PI / 2]);
      hb.addGeometry(new THREE.SphereGeometry(0.032, 12, 8), '#e3b83c', [sx * 0.77, 0.06, -0.005]);
    }
    hb.addGeometry(ellipsoidGeometry(0.29, [1.0, 0.38, 0.62], 18, 12), HAIR, [0, 0.25, -0.4]);
    const headMesh = hb.build('gaffer-head');
    this.head.add(headMesh);
    this.head.position.set(0, 2.97, 0);
    this.root.add(this.head);

    // Eyes are separate so they can blink. Eyebrows are separate so they can raise.
    for (const sx of [-1, 1]) {
      const eye = sx === -1 ? this.eyeLeft : this.eyeRight;
      eye.position.set(sx * 0.225, 0.04, 0.515);
      eye.add(sphere(0.135, EYE_WHITE, [0, 0, 0], [0.9, 1.02, 0.5]));
      eye.add(sphere(0.078, '#5b392b', [sx * 0.018, 0, 0.06], [1, 1.04, 0.36]));
      eye.add(sphere(0.05, PUPIL, [sx * 0.018, 0, 0.081], [1, 1.05, 0.3]));
      eye.add(sphere(0.017, EYE_WHITE, [sx * 0.018 + 0.017, 0.027, 0.093]));
      this.head.add(eye);
    }
    this.browLeft = new THREE.Mesh(ellipsoidGeometry(0.15, [1.0, 0.31, 0.36], 16, 10), mat(HAIR));
    this.browLeft.position.set(-0.23, 0.235, 0.535);
    this.browLeft.rotation.z = 0.06;
    this.browRight = this.browLeft.clone();
    this.browRight.position.x = 0.23;
    this.browRight.rotation.z = -0.06;
    this.head.add(this.browLeft, this.browRight);

    this.mouth = sphere(0.18, MOUTH, [0, -0.3, 0.555], [1.12, 0.46, 0.46]);
    this.teeth = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.03), mat('#fff8ee'));
    this.teeth.position.set(0, -0.26, 0.62);
    this.head.add(this.mouth, this.teeth);

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    // These parts only carry the speech, blink and reaction timing that V3 performs.
    // They are never drawn, so a different-looking Jim cannot flash up while V3 loads.
    for (const part of this.root.children) part.visible = false;
    this.captureBases();
    this.snapMouthShut();

    const ready = readyJimV3();
    if (ready) this.installV3(ready, kit);
    else if (!options.deferDetailedTemplate) this.requestDetailedTemplate(kit);
  }

  /** Bring in the approved V3 Jim after his first visible use. */
  requestDetailedTemplate(kit: CrewKitDef): void {
    if (this.detailedTemplateRequested || this.v3) return;
    this.detailedTemplateRequested = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      // If the rig was replaced before its first paint, do not start work.
      if (!this.root.parent) {
        this.detailedTemplateRequested = false;
        return;
      }
      void loadJimV3().then((template) => {
        if (template && this.root.parent) this.installV3(template, kit);
        else this.detailedTemplateRequested = false; // the next job asks again
      });
    }));
  }

  private installV3(template: NonNullable<ReturnType<typeof readyJimV3>>, kit: CrewKitDef): void {
    // A greeting that began while he was loading still gets its wave.
    const { current, generation } = this.reactions.snapshot();
    this.v3 = new JimV3(template, kit, kit.id !== CREW_KITS[0].id, current === 'idle' ? generation : -1);
    this.root.add(this.v3.root);
    if (this.tea) this.setTea(this.tea);
  }

  /** Release what belongs to this Jim alone; the loaded model itself is shared. */
  dispose(): void {
    this.v3?.dispose();
  }

  private captureBases(): void {
    this.bases = {
      headY: this.head.position.y,
      browLeftY: this.browLeft.position.y,
      browRightY: this.browRight.position.y,
      browLeftZ: this.browLeft.rotation.z,
      browRightZ: this.browRight.rotation.z,
      mouthY: this.mouth.position.y,
      armLeftY: this.armLeft.position.y,
      armRightY: this.armRight.position.y,
      bodyY: this.body.position.y,
    };
  }

  private buildArm(arm: THREE.Group, side: -1 | 1, kit: CrewKitDef): void {
    const b = new ModelBuilder();
    b.addGeometry(new THREE.CapsuleGeometry(0.185, 0.48, 6, 16), kit.hiVis, [0, -0.32, 0]);
    b.addGeometry(new THREE.CylinderGeometry(0.205, 0.205, 0.15, 20), kit.trim, [0, -0.59, 0]);
    b.addGeometry(ellipsoidGeometry(0.18, [0.95, 1.05, 0.86], 20, 16), SKIN, [0, -0.87, 0]);
    b.addGeometry(new THREE.CapsuleGeometry(0.055, 0.13, 4, 10), SKIN, [side * 0.14, -0.85, 0.06], [0, 0, side * 0.45]);
    arm.add(b.build('gaffer-arm'));
    arm.position.set(side * 0.79, 2.13, 0);
    arm.rotation.z = side * 0.16;
    arm.userData.side = side;
    if (side === -1) {
      // A battered clipboard for the Gaffer's important-looking notes.
      const cb = new ModelBuilder();
      cb.box([0.48, 0.66, 0.07], [0, -1.22, 0.13], '#725137', 0.035, [-0.26, 0, 0.06]);
      cb.box([0.36, 0.46, 0.03], [0, -1.2, 0.18], '#fff9e9', 0.02, [-0.26, 0, 0.06]);
      cb.box([0.28, 0.09, 0.09], [0, -0.95, 0.17], '#b9c0ca', 0.035, [-0.26, 0, 0.06]);
      for (let i = 0; i < 4; i += 1) cb.box([0.25, 0.026, 0.01], [0, -1.08 - i * 0.075, 0.207], '#5b718e', 0.008, [-0.26, 0, 0.06]);
      arm.add(cb.build('gaffer-clipboard'));
    }
  }

  // -------------------------------------------------------------------------
  // Speech API
  // -------------------------------------------------------------------------

  /**
   * Start audio-driven lip sync for a caption.
   * @param caption  Spoken caption (the delivered Gaffer line).
   * @param duration Cue length in seconds (the manifest take length).
   * @param clock    Optional playback clock, e.g.
   *                 `() => audio.getVoicePlaybackState()` (or mapped through
   *                 `speechClockFromVoicePlayback` to reject stale tokens).
   *                 Without a clock the rig advances its own elapsed time from
   *                 `update(dt, time)`.
   */
  startSpeech(caption: string, duration: number, clock: GafferSpeechClock | null = null): void {
    const safeDuration = Number.isFinite(duration) ? clamp(duration, 0.15, 30) : 1.2;
    const text = typeof caption === 'string' ? caption.replace(/\s+/g, ' ').trim() : '';
    const source: 'caption' | 'legacy' = text.length > 0 ? 'caption' : 'legacy';
    const plan = planSpeech(source === 'caption' ? text : LEGACY_TALK_CAPTION, safeDuration);
    this.plan = plan;
    this.voiceFollower = null;
    this.speechActive = true;
    this.speechAudible = true;
    this.speechCaption = source === 'caption' ? text : '';
    this.speechSource = source;
    this.speechDuration = safeDuration;
    this.speechElapsed = 0;
    this.speechClock = typeof clock === 'function' ? clock : null;
    this.speechClockKind = this.speechClock ? 'external' : 'internal';
    this.speechViseme = 'rest';
    this.speechTarget = { ...REST_MOUTH_TARGET };
    this.speechRawTarget = { ...REST_MOUTH_TARGET };
    this.speechClosure = false;
    this.speechAmplitude = null;
    this.speechAmplitudeSource = 'none';
    this.speechDrive = 1;
    this.speechSegments = plan.segments.length;
    this.lastStopReason = null;
    this.lastUpdateWall = -1;
  }

  /**
   * Legacy entry point: talk for `duration` seconds without a caption.
   * A caption-driven cue owns the mouth while it is active, so legacy calls
   * never overwrite real word timing; they only extend caption-less talk.
   */
  say(duration = 1.2): void {
    const safe = Number.isFinite(duration) ? clamp(duration, 0.15, 30) : 1.2;
    if (this.speechActive) {
      if (this.speechSource === 'caption') return;
      if (safe > this.talkTime) this.startSpeech('', safe, null);
      return;
    }
    this.startSpeech('', safe, null);
  }

  /** Stop mouth movement immediately (speech ended, failed, interrupted or hidden). */
  stopSay(): void {
    this.stopSpeech('ended');
  }

  /** Hard stop: closes the mouth synchronously and clears the plan/clock. Safe to call repeatedly. */
  stopSpeech(reason: GafferSpeechStopReason = 'manual'): void {
    this.speechActive = false;
    this.plan = null;
    this.speechClock = null;
    this.speechClockKind = 'none';
    this.speechCaption = '';
    this.speechSource = 'none';
    this.speechDuration = 0;
    this.speechElapsed = 0;
    this.speechViseme = 'rest';
    this.speechTarget = { ...REST_MOUTH_TARGET };
    this.speechRawTarget = { ...REST_MOUTH_TARGET };
    this.speechClosure = true;
    this.speechAmplitude = null;
    this.speechAmplitudeSource = 'none';
    this.speechDrive = 1;
    this.speechSegments = 0;
    this.lastStopReason = reason;
    this.lastUpdateWall = -1;
    this.snapMouthShut();
  }

  /** Seconds of speech left on the current cue (0 when silent). Preserved for QA hooks. */
  get talkTime(): number {
    if (!this.speechActive) return 0;
    return Math.max(0, this.speechDuration - this.speechElapsed);
  }

  /** Current reaction name (kept readable for existing QA hooks). */
  get reaction(): GafferReaction {
    return this.reactions.currentReaction;
  }

  /** Queue a performance gesture. Higher-priority gestures preempt; small ones wait their turn. */
  react(reaction: GafferReaction, duration = 1.4): void {
    this.reactions.react(reaction, duration);
  }

  /** Debug: current viseme, amplitude, mouth target/smoothing and clock source. */
  getSpeechState(): GafferSpeechState {
    return {
      active: this.speechActive,
      caption: this.speechCaption,
      source: this.speechSource,
      elapsed: this.speechElapsed,
      duration: this.speechDuration,
      remaining: this.talkTime,
      viseme: this.speechViseme,
      target: { ...this.speechTarget },
      plannedTarget: { ...this.speechRawTarget },
      mouth: {
        open: this.mouthOpen,
        wide: this.mouthWide,
        round: this.mouthRound,
        teeth: this.mouthTeeth,
        height: this.mouth ? this.mouth.scale.y : 0,
      },
      closure: this.speechClosure,
      amplitude: this.speechAmplitude,
      amplitudeSource: this.speechAmplitudeSource,
      drive: this.speechDrive,
      clock: this.speechClockKind,
      segments: this.speechSegments,
      lastStop: this.lastStopReason,
    };
  }

  /** Debug: current reaction, queue, blink and smoothed expression offsets. */
  getAnimationState(): GafferAnimationState {
    const snap = this.reactions.snapshot();
    const now = this.time;
    const nextBlinks = this.blink
      .getEvents()
      .filter((event) => event.at + event.duration >= now)
      .slice(0, 4)
      .map((event) => ({ ...event }));
    return {
      time: now,
      reaction: snap.current,
      reactionRemaining: snap.remaining,
      reactionQueue: snap.queued,
      reactionGeneration: snap.generation,
      blink: this.lastBlink,
      nextBlinks,
      browRaise: this.expr.browRaise,
      browTilt: this.expr.browTilt,
      headPitch: this.expr.headPitch,
      headYaw: this.expr.headYaw,
      headRoll: this.expr.headRoll,
      eyeSquint: this.expr.eyeSquint,
      gazeYaw: this.expr.gazeYaw,
      gazePitch: this.expr.gazePitch,
      breathing: 0.5 + 0.5 * Math.sin(now * 1.55),
      seed: this.seed,
    };
  }

  /** Combined debug state for diagnostics panels and tests. */
  getDebugState(): GafferDebugState {
    return { speech: this.getSpeechState(), animation: this.getAnimationState() };
  }

  /** Boots on this exact spot. Only walkTo takes him off it. */
  standAt(x: number, groundY: number, z: number): void {
    this.walk = null;
    this.facing = null;
    this.lift = this.liftGoal = 0;
    this.baseY = groundY;
    this.root.position.set(x, groundY, z);
  }

  /** Turns him on his spot. While he walks, his path decides which way he faces. */
  setFacing(yaw: number): void {
    this.facing = null;
    if (!this.walk) this.root.rotation.y = yaw;
  }

  /** Keeps him turned to somebody who moves: eyes and head first, then he steps round. His boots never swivel. */
  faceTo(yaw: number): void {
    if (!this.v3) this.setFacing(yaw);
    else this.facing = yaw;
  }

  /** His mug: in his hand as he turns up, or standing on his case for him to pick up. Null and he goes without. */
  setTea(tea: 'in hand' | THREE.Object3D | null): void {
    this.tea = tea;
    if (!this.v3) return;
    if (tea === 'in hand') this.v3.brew().carry();
    else if (tea) this.v3.brew().standOn(tea);
    else this.v3.tea?.leave();
  }
  /** He has turned away from the case he wants his mug from, or wants to put it back on. */
  get wantsCase(): boolean { return this.v3?.tea?.wantsCase ?? false; }
  get reaching(): boolean { return this.v3?.tea?.reaching ?? false; }

  /** Puts him in the space of the truck he is getting into; null once both boots are back on the ground. */
  rideIn(truck: { x: number; y: number; z: number; yaw: number } | null): JimRide | null {
    if (!this.v3) return null;
    this.truck = truck;
    if (truck) { this.facing = null; this.baseY = truck.y; this.root.position.set(truck.x, truck.y, truck.z); this.root.rotation.y = truck.yaw; }
    return this.v3.mount();
  }

  private stepRound(step: number): void {
    const wanted = this.facing;
    const off = wanted === null ? 0 : Math.atan2(Math.sin(wanted - this.root.rotation.y), Math.cos(wanted - this.root.rotation.y));
    const glance = this.walk ? 0 : clamp(off, -0.6, 0.6);
    this.glance += (glance - this.glance) * (1 - Math.exp(-6 * step));
    if (wanted === null || this.walk || this.reaching) return;
    this.askew = Math.abs(off) > 0.16 ? this.askew + step : 0;
    if (Math.abs(off) < 0.5 && this.askew < 1.6) return;
    const { x, z } = this.root.position;
    this.askew = 0;
    this.walkTo({ x, z, yaw: wanted });
  }

  get canWalk(): boolean { return !!this.v3 && !this.walk; }
  get walking(): boolean { return this.walk !== null; }

  /** Walk to a place and stop there facing `yaw`. Refused until he is on site. */
  walkTo(end: WalkEnd, lift = 0, path?: ConstructorParameters<typeof JimWalk>[5]): boolean {
    if (!this.v3 || this.walk) return false;
    const { x, z } = this.root.position;
    this.liftGoal = lift;
    this.facing = null;
    this.walk = new JimWalk(this.v3.gait, { x, z, yaw: this.root.rotation.y }, end, this.baseY, this.root.scale.x * JIM_V3_SCALE, path);
    return true;
  }

  // -------------------------------------------------------------------------
  // Per-frame update
  // -------------------------------------------------------------------------

  update(dt: number, time: number, reactionDt: number = dt): void {
    const step = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    this.time = Number.isFinite(time) ? time : this.time;

    if (typeof document !== 'undefined' && document.hidden && this.speechActive) {
      // Defensive: rAF is normally paused while hidden, but if a frame slips
      // through, the mouth must not stay open.
      this.stopSpeech('hidden');
    }

    if (this.speechActive) this.advanceSpeech(step);
    // Reaction lifetime is wall-clock: at very low FPS (software Chromium CI can
    // be ~1-2 fps) the pose-clamped `dt` would make a 2.4 s wave last 48 s and
    // starve later gestures. `reactionDt` is the unclamped frame delta from the
    // app loop; pose easing still uses the clamped `step`.
    const reactionStep = Number.isFinite(reactionDt) ? clamp(reactionDt, 0, 1) : 0;
    const reaction = this.reactions.update(reactionStep);
    this.lastBlink = this.blink.amountAt(this.time);

    this.applyMouth(step);
    this.applyPerformance(step, this.time, reaction, this.lastBlink);
    this.performV3(step, reaction);
  }

  /** V3 performs the same speech, reactions and blinks, from one fixed spot. */
  private performV3(step: number, reaction: GafferReaction): void {
    if (!this.v3) return;
    // Only a recording that can be heard moves his mouth. Its measured loudness
    // opens the jaw, so every real silence shuts it whatever the caption says.
    const talking = this.speechActive && this.speechSource === 'caption' && this.speechAudible;
    const level = this.speechAmplitude ?? 1;
    const drive = talking ? clamp((level - 0.012) * 8, 0, 1) : 0;
    const planned = this.speechViseme === 'rest' ? 0.2 : this.speechRawTarget.open;
    const target = clamp(planned * drive * 0.92, 0, 0.88);
    this.jaw = damp(this.jaw, target, step, target > this.jaw ? 38 : 28);
    const e = this.expr;
    this.root.position.y = this.baseY;
    this.stepRound(step);
    const walk = this.walk;
    if (walk) {
      walk.advance(step);
      this.root.position.set(walk.body.x, this.baseY, walk.body.z);
      this.root.rotation.y = walk.body.yaw;
      if (walk.done) this.walk = null;
    }
    if (!walk || walk.arriving) this.lift += (this.liftGoal - this.lift) * (1 - Math.exp(-4 * step));
    this.v3.update(step, {
      walk,
      riding: this.truck !== null,
      talking,
      reaction,
      reactionGeneration: this.reactions.snapshot().generation,
      jaw: this.jaw < 0.004 ? 0 : this.jaw,
      narrow: this.mouthRound * drive * 0.75,
      wide: this.mouthWide * drive,
      blink: Math.max(this.lastBlink, e.eyeSquint * 0.6),
      browRaise: e.browRaise,
      headPitch: e.headPitch + e.nod * Math.sin(this.time * 7) * 0.07 - this.lift,
      headYaw: e.headYaw + (walk?.look ?? 0) + (this.truck ? this.v3.ride?.feel.look ?? 0 : 0) + this.glance,
      headRoll: e.headRoll,
      gazeYaw: e.gazeYaw,
      gazePitch: e.gazePitch,
    });
  }

  /** Advance the speech clock/plan. Ends the cue (and snaps the mouth shut) when done. */
  private advanceSpeech(step: number): void {
    const plan = this.plan;
    if (!this.speechActive || !plan) return;

    if (this.speechClock) {
      let clockSample: GafferSpeechClockSample | null = null;
      try {
        clockSample = this.speechClock();
      } catch {
        this.stopSpeech('error');
        return;
      }
      if (!clockSample || clockSample.playing === false) {
        this.stopSpeech('ended');
        return;
      }
      const rawTime = clockSample.time ?? clockSample.currentTime;
      if (typeof rawTime !== 'number' || !Number.isFinite(rawTime)) {
        this.stopSpeech('error');
        return;
      }
      // Trust the real media duration when the engine knows it (take can differ slightly).
      if (
        typeof clockSample.duration === 'number' &&
        Number.isFinite(clockSample.duration) &&
        clockSample.duration > 0.05 &&
        Math.abs(clockSample.duration - this.speechDuration) > 0.05
      ) {
        this.rescaleSpeech(clockSample.duration);
      }
      this.speechElapsed = clamp(rawTime, 0, this.speechDuration);
      if (this.speechElapsed >= this.speechDuration - 0.001) {
        this.stopSpeech('ended');
        return;
      }
      this.speechAudible = clockSample.audible !== false;
      const rawAmplitude = clockSample.amplitude;
      if (typeof rawAmplitude === 'number' && Number.isFinite(rawAmplitude)) {
        this.speechAmplitude = clamp(rawAmplitude, 0, 1);
        this.speechAmplitudeSource = normaliseAmplitudeSource(clockSample.amplitudeSource ?? clockSample.source);
      } else {
        this.speechAmplitude = null;
        this.speechAmplitudeSource = 'none';
      }
      this.speechDrive = this.speechAmplitude === null ? 1 : 0.72 + 0.28 * this.speechAmplitude;
      let mouthTime = this.speechElapsed;
      if (this.speechAmplitude !== null && this.speechAmplitudeSource === 'analyser') {
        this.voiceFollower ??= new VoiceFollower(this.plan ?? plan);
        mouthTime = this.voiceFollower.follow(this.speechElapsed, this.speechAmplitude);
      }
      this.applySpeechSample(sampleSpeech(this.plan ?? plan, mouthTime));
      return;
    }

    // Internal fallback clock: advance with dt. After a paused/throttled rAF gap
    // (hidden tab or background throttling) advance by the wall gap instead so
    // stale caption-less talk closes on return rather than resuming.
    let advance = step;
    if (this.useWallClock) {
      const now = this.wallNow();
      if (this.lastUpdateWall > 0) {
        const gap = (now - this.lastUpdateWall) / 1000;
        if (gap > step * 1.5 + 0.02) advance = Math.min(gap, Math.max(step, this.speechDuration));
      }
      this.lastUpdateWall = now;
    }
    this.speechElapsed += advance;
    if (this.speechElapsed >= this.speechDuration - 1e-6) {
      this.stopSpeech('ended');
      return;
    }
    this.speechAmplitude = null;
    this.speechAmplitudeSource = 'none';
    this.speechDrive = 1;
    this.applySpeechSample(sampleSpeech(plan, this.speechElapsed));
  }

  private applySpeechSample(sample: SpeechSample): void {
    this.speechViseme = sample.viseme;
    this.speechClosure = sample.closure;
    this.speechRawTarget = { ...sample.target };
    this.speechTarget = modulateTargetByAmplitude(sample.target, this.speechAmplitude);
  }

  /** Re-time the current plan when the media reports a slightly different duration. */
  private rescaleSpeech(duration: number): void {
    if (!this.plan) return;
    const safe = clamp(duration, 0.1, 60);
    const text = this.speechSource === 'caption' ? this.speechCaption : LEGACY_TALK_CAPTION;
    this.plan = planSpeech(text, safe);
    this.voiceFollower = null;
    this.speechDuration = safe;
    this.speechSegments = this.plan.segments.length;
  }

  private wallNow(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
  }

  /** Ease mouth parameters toward the current articulation target and apply them. */
  private applyMouth(step: number): void {
    const target = this.speechActive ? this.speechTarget : REST_MOUTH_TARGET;
    const openRate = target.open > this.mouthOpen ? 24 : 15;
    this.mouthOpen = damp(this.mouthOpen, target.open, step, openRate);
    this.mouthWide = damp(this.mouthWide, target.wide, step, 18);
    this.mouthRound = damp(this.mouthRound, target.round, step, 18);
    this.mouthTeeth = damp(this.mouthTeeth, target.teeth, step, 18);
    this.applyMouthTransform();
  }

  private applyMouthTransform(): void {
    if (!this.mouth || !this.teeth) return;
    const open = this.mouthOpen;
    const wide = this.mouthWide;
    const round = this.mouthRound;
    // Width/height/depth from the neutral [1.12, 0.24, 0.46] (both rigs share it).
    this.mouth.scale.set(
      1.12 + 0.16 * wide - 0.27 * round,
      0.24 + 0.66 * open,
      0.46 + 0.09 * round - 0.03 * wide,
    );
    this.mouth.position.y = this.bases.mouthY - 0.028 * open;
    const showTeeth = this.mouthTeeth > 0.14 && open > 0.08;
    this.teeth.visible = showTeeth;
    if (showTeeth) {
      this.teeth.scale.set(0.84 + 0.16 * wide, 0.7 + 0.3 * this.mouthTeeth, 1);
    }
  }

  /** Immediately shut the mouth (end / error / interruption / hidden). */
  private snapMouthShut(): void {
    this.mouthOpen = 0;
    this.mouthWide = 0;
    this.mouthRound = 0;
    this.mouthTeeth = 0;
    this.jaw = 0;
    this.v3?.closeMouth();
    if (this.teeth) this.teeth.visible = false;
    if (this.mouth) {
      this.mouth.scale.set(1.12, 0.24, 0.46);
      this.mouth.position.y = this.bases.mouthY;
    }
  }

  /**
   * Idle life, breathing, blinks, saccades, brows and reaction poses.
   * All reaction/brow/head offsets ease toward their targets, so a reaction
   * change (or queue promotion) blends instead of snapping.
   */
  private applyPerformance(step: number, time: number, reaction: GafferReaction, blink: number): void {
    const speaking = this.speechActive;
    const energy = speaking ? this.mouthOpen : 0;
    const breath = 0.5 + 0.5 * Math.sin(time * 1.55);

    // --- arm / reaction targets --------------------------------------------
    let targetArmLeft = -0.16;
    let targetArmRight = 0.16;
    let swingLeft = 0;
    let swingRight = 0;
    let targetArmLift = 0;

    // --- head / face targets (slow idle drift + speech + reaction) ---------
    let targetHeadPitch = 0.012 * Math.sin(time * 1.6 + 0.4) + 0.008 * Math.sin(time * 0.71 + 1.1);
    let targetHeadYaw = 0.06 * Math.sin(time * 0.52) + 0.016 * Math.sin(time * 0.97 + 2.2);
    let targetHeadRoll = 0.018 * Math.sin(time * 0.8) + 0.009 * Math.sin(time * 0.53 + 0.7);
    let targetBrowRaise = 0.012 * Math.sin(time * 1.6 + 0.5);
    let targetBrowTilt = 0;
    let targetSquint = 0;
    let targetGazeYaw = 0.1 * Math.sin(time * 0.37) + 0.045 * Math.sin(time * 0.83 + 1.7);
    let targetGazePitch = 0.035 * Math.sin(time * 0.53 + 2.1);
    let targetLean = 0;
    let targetNod = 0;
    let targetCheer = 0;

    if (speaking) {
      targetHeadPitch += Math.sin(time * 7.3) * 0.016 * energy;
      targetBrowRaise += 0.014 + 0.026 * energy;
      targetBrowTilt += 0.012 * energy;
      targetGazePitch -= 0.01 * energy;
    }

    if (reaction === 'wave') {
      targetArmRight = 2.44;
      swingRight = Math.sin(time * 12) * 0.24;
      targetHeadRoll += 0.03;
      targetHeadPitch -= 0.02;
      targetBrowRaise += 0.045;
      targetBrowTilt += 0.035;
      targetSquint = 0.12;
      targetGazeYaw += 0.05;
      targetArmLift = 0.03;
    } else if (reaction === 'cheer') {
      targetArmLeft = -2.5;
      targetArmRight = 2.5;
      swingLeft = Math.sin(time * 10) * 0.13;
      swingRight = -swingLeft;
      targetHeadPitch -= 0.055;
      targetHeadRoll += 0.015 + Math.sin(time * 5) * 0.02;
      targetBrowRaise += 0.08;
      targetBrowTilt += 0.04;
      targetSquint = 0.2;
      targetGazePitch -= 0.05;
      targetArmLift = 0.035;
      targetCheer = 1;
    } else if (reaction === 'point') {
      targetArmRight = 1.45;
      targetHeadYaw -= 0.05;
      targetHeadPitch -= 0.02;
      targetBrowRaise += 0.035;
      targetBrowTilt += 0.02;
      targetGazeYaw -= 0.07;
      targetGazePitch -= 0.01;
    } else if (reaction === 'nod') {
      targetHeadPitch += 0.015;
      targetBrowRaise += 0.025;
      targetBrowTilt += 0.015;
      targetSquint = 0.05;
      targetGazePitch += 0.01;
      targetNod = 1;
    } else if (reaction === 'shrug') {
      targetArmLeft = -0.72;
      targetArmRight = 0.72;
      targetArmLift = 0.075;
      targetBrowRaise += 0.11;
      targetBrowTilt += 0.07;
      targetHeadRoll += 0.035;
      targetHeadPitch += 0.015;
      targetGazeYaw += 0.02;
      targetGazePitch -= 0.02;
    }

    // --- ease everything toward its target (no abrupt snap) -----------------
    const e = this.expr;
    const kHead = 1 - Math.exp(-step * 10);
    e.headPitch += (targetHeadPitch - e.headPitch) * kHead;
    e.headYaw += (targetHeadYaw - e.headYaw) * kHead;
    e.headRoll += (targetHeadRoll - e.headRoll) * kHead;
    const kBrow = 1 - Math.exp(-step * 9);
    e.browRaise += (targetBrowRaise - e.browRaise) * kBrow;
    e.browTilt += (targetBrowTilt - e.browTilt) * kBrow;
    e.eyeSquint += (targetSquint - e.eyeSquint) * (1 - Math.exp(-step * 9));
    const kGaze = 1 - Math.exp(-step * 6);
    e.gazeYaw += (targetGazeYaw - e.gazeYaw) * kGaze;
    e.gazePitch += (targetGazePitch - e.gazePitch) * kGaze;
    e.bodyLean += (targetLean - e.bodyLean) * (1 - Math.exp(-step * 9));
    e.nod += (targetNod - e.nod) * (1 - Math.exp(-step * 14));
    e.cheer += (targetCheer - e.cheer) * (1 - Math.exp(-step * 12));
    e.armLift += (targetArmLift - e.armLift) * (1 - Math.exp(-step * 11));
    const kArm = 1 - Math.exp(-step * 13);
    e.armLeft += (targetArmLeft + swingLeft - e.armLeft) * kArm;
    e.armRight += (targetArmRight + swingRight - e.armRight) * kArm;

    // --- body / root --------------------------------------------------------
    const idleBob = Math.sin(time * 2.25) * 0.012 + Math.sin(time * 1.55) * 0.007;
    const cheerBounce = e.cheer * Math.abs(Math.sin(time * 8.5)) * 0.05;
    this.root.position.y = this.baseY + idleBob + cheerBounce;
    this.body.rotation.z = Math.sin(time * 1.15) * 0.012 + e.bodyLean;
    this.body.rotation.x = breath * 0.006;
    this.body.position.y = this.bases.bodyY + breath * 0.006;

    // --- head ---------------------------------------------------------------
    const nodOsc = e.nod * Math.sin(time * 11) * 0.06;
    this.head.position.y = this.bases.headY + Math.sin(time * 2.25) * 0.006 + breath * 0.004;
    this.head.rotation.x = e.headPitch + nodOsc;
    this.head.rotation.y = e.headYaw;
    this.head.rotation.z = e.headRoll;

    // --- brows --------------------------------------------------------------
    this.browLeft.position.y = this.bases.browLeftY + e.browRaise;
    this.browRight.position.y = this.bases.browRightY + e.browRaise;
    this.browLeft.rotation.z = this.bases.browLeftZ + e.browTilt;
    this.browRight.rotation.z = this.bases.browRightZ - e.browTilt;

    // --- eyes: irregular blink * expression squint, plus slow saccade drift --
    const eyelid = Math.max(0.06, (1 - (1 - BLINK_CLOSED_SCALE) * blink) * (1 - e.eyeSquint));
    this.eyeLeft.scale.y = eyelid;
    this.eyeRight.scale.y = eyelid;
    this.eyeLeft.rotation.y = e.gazeYaw;
    this.eyeRight.rotation.y = e.gazeYaw;
    this.eyeLeft.rotation.x = e.gazePitch;
    this.eyeRight.rotation.x = e.gazePitch;

    // --- arms ---------------------------------------------------------------
    this.armLeft.rotation.z = e.armLeft;
    this.armRight.rotation.z = e.armRight;
    const armIdleX = Math.sin(time * 1.3) * 0.03 + breath * 0.012;
    this.armLeft.rotation.x = armIdleX;
    this.armRight.rotation.x = armIdleX;
    this.armLeft.position.y = this.bases.armLeftY + e.armLift;
    this.armRight.position.y = this.bases.armRightY + e.armLift;
  }

  getHeadWorld(target = new THREE.Vector3()): THREE.Vector3 {
    return (this.v3?.head ?? this.head).getWorldPosition(target);
  }
}
