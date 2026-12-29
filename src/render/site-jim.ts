import * as THREE from 'three';
import type { CrewKitDef } from '../game/progression';
import { reactionForCue } from '../ui/audio-mapping';
import { rememberBorrowedResources, type Owned } from './dispose-scene';
import type { GafferReactionName } from './gaffer-animation';
import { GafferRig } from './gaffer-model';
import { speechClockFromVoicePlayback, type GafferVoicePlaybackLike } from './gaffer-speech';
import { MUG_ON_CASE, CASE_CENTRE, buildJimCase, buildJimMug } from './jim-mug';
import { JIM_V3_SCALE } from './jim-v3';

/** The 1.79 m rig, a touch larger than life so he reads beside a lorry built in metres. */
const SITE_SIZE = 1.15;

export type SiteVoice = GafferVoicePlaybackLike & { caption: string };
export interface SiteJimOptions {
  kit: CrewKitDef;
  x: number; y: number; z: number;
  reducedMotion: boolean;
  /** What the game is playing right now; the sound itself moves his mouth. */
  voice: () => SiteVoice;
  /** His mug of tea is on his kit case beside him today. */
  tea?: boolean;
  /** Drawn to the size of the people round him: 1.15 beside a lorry, 1 on a job drawn in true metres. */
  size?: number;
}
/** With his case in front of him he only steps round this far, so he never turns through it. */
const BESIDE_CASE = { least: -0.55, most: 1.55 };

/** The same one Jim for modes with their own scene: one spot, stepping round to face the player's view. */
export class SiteJim {
  private readonly rig: GafferRig;
  private readonly size: number;
  private speaking: string | null = null;
  private faced = false;
  private home = 0;
  private kitCase: THREE.Group | null = null;
  /** A job that takes him off his mark. Returns true while it has him. */
  errand: ((rig: GafferRig, dt: number, talking: boolean) => boolean) | null = null;
  private readonly frustum = new THREE.Frustum();
  private readonly view = new THREE.Matrix4();
  private readonly bounds = new THREE.Sphere();

  constructor(parent: THREE.Object3D, private readonly options: SiteJimOptions) {
    this.rig = new GafferRig(options.kit);
    this.size = options.size ?? SITE_SIZE;
    this.rig.root.scale.setScalar(this.size / JIM_V3_SCALE);
    this.rig.standAt(options.x, options.y, options.z);
    this.bounds.set(new THREE.Vector3(options.x, options.y + 1.1, options.z), 1.6);
    parent.add(this.rig.root);
  }

  /** Middle of his kit case on the ground, when he has it out. */
  get caseSpot(): { x: number; z: number } | null {
    if (!this.kitCase) return null;
    const { x, z } = this.kitCase.localToWorld(new THREE.Vector3(CASE_CENTRE.x, 0, CASE_CENTRE.z));
    return { x, z };
  }

  /** Where he is standing or walking now. */
  get at(): { x: number; z: number } { return this.rig.root.position; }

  react(reaction: GafferReactionName, seconds = 2): void {
    if (!this.options.reducedMotion) this.rig.react(reaction, seconds);
  }

  /** Returns true when he is in shot, so a scene that draws on demand knows to draw. */
  update(dt: number, time: number, camera: THREE.Camera): boolean {
    if (!this.faced || this.options.reducedMotion || !this.errand?.(this.rig, dt, this.speaking !== null)) this.face(camera);
    if (this.options.reducedMotion) this.rig.stopSpeech('reduced-motion');
    else {
      this.listen();
      this.rig.update(dt, time);
    }
    camera.updateMatrixWorld();
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return this.frustum.setFromProjectionMatrix(this.view).intersectsSphere(this.bounds);
  }

  /** The loaded model is shared: hand its GPU copies to the scene's owner, and free only what is his. */
  dispose(borrowed: Set<Owned>): void {
    this.rig.stopSpeech();
    rememberBorrowedResources(this.rig.root, borrowed);
    this.rig.root.removeFromParent();
    this.rig.dispose();
    if (this.kitCase) { rememberBorrowedResources(this.kitCase, borrowed); this.kitCase.removeFromParent(); }
  }

  private listen(): void {
    const voice = this.options.voice();
    const line = voice.playing && voice.event ? `${voice.token ?? 0}:${voice.event}` : null;
    if (line === this.speaking) return;
    this.speaking = line;
    if (!line || !voice.event) { this.rig.stopSpeech('ended'); return; }
    this.rig.startSpeech(voice.caption, voice.duration, speechClockFromVoicePlayback(this.options.voice, { event: voice.event }));
    this.rig.react(reactionForCue(voice.event), Math.max(1.2, Math.min(2.4, voice.duration * 0.65)));
  }

  private face(camera: THREE.Camera): void {
    const wanted = Math.atan2(camera.position.x - this.options.x, camera.position.z - this.options.z);
    if (!this.faced) {
      this.faced = true;
      this.home = wanted;
      this.rig.setFacing(wanted);
      if (this.options.tea) this.setOutCase();
    } else if (this.options.reducedMotion) this.rig.setFacing(this.kitCase ? this.home : wanted);
    else if (!this.kitCase) this.rig.faceTo(wanted);
    else {
      const off = Math.atan2(Math.sin(wanted - this.home), Math.cos(wanted - this.home));
      this.rig.faceTo(this.rig.wantsCase ? this.home : this.home + Math.max(BESIDE_CASE.least, Math.min(BESIDE_CASE.most, off)));
    }
  }

  private setOutCase(): void {
    const mug = buildJimMug();
    mug.position.copy(MUG_ON_CASE.position);
    mug.rotation.y = MUG_ON_CASE.yaw;
    this.kitCase = buildJimCase().add(mug);
    this.kitCase.position.set(this.options.x, this.options.y, this.options.z);
    this.kitCase.rotation.y = this.home;
    this.kitCase.scale.setScalar(this.size);
    this.rig.root.parent!.add(this.kitCase);
    this.kitCase.updateMatrixWorld(true);
    if (!this.options.reducedMotion) this.rig.setTea(mug);
  }
}
