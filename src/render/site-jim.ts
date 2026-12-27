import * as THREE from 'three';
import type { CrewKitDef } from '../game/progression';
import { reactionForCue } from '../ui/audio-mapping';
import { rememberBorrowedResources, type Owned } from './dispose-scene';
import type { GafferReactionName } from './gaffer-animation';
import { GafferRig } from './gaffer-model';
import { speechClockFromVoicePlayback, type GafferVoicePlaybackLike } from './gaffer-speech';
import { JIM_V3_SCALE } from './jim-v3';

/** The 1.79 m rig, a touch larger than life so he reads beside a lorry built in metres. */
const SITE_SCALE = 1.15 / JIM_V3_SCALE;
const TURN_RATE = 3;

export type SiteVoice = GafferVoicePlaybackLike & { caption: string };
export interface SiteJimOptions {
  kit: CrewKitDef;
  x: number; y: number; z: number;
  reducedMotion: boolean;
  /** What the game is playing right now; the sound itself moves his mouth. */
  voice: () => SiteVoice;
}

/** The same one Jim for modes with their own scene: fixed boots, turning only to face the player's view. */
export class SiteJim {
  private readonly rig: GafferRig;
  private speaking: string | null = null;
  private faced = false;
  private readonly frustum = new THREE.Frustum();
  private readonly view = new THREE.Matrix4();
  private readonly bounds = new THREE.Sphere();

  constructor(parent: THREE.Object3D, private readonly options: SiteJimOptions) {
    this.rig = new GafferRig(options.kit);
    this.rig.root.scale.setScalar(SITE_SCALE);
    this.rig.standAt(options.x, options.y, options.z);
    this.bounds.set(new THREE.Vector3(options.x, options.y + 1.1, options.z), 1.6);
    parent.add(this.rig.root);
  }

  react(reaction: GafferReactionName, seconds = 2): void {
    if (!this.options.reducedMotion) this.rig.react(reaction, seconds);
  }

  /** Returns true when he is in shot, so a scene that draws on demand knows to draw. */
  update(dt: number, time: number, camera: THREE.Camera): boolean {
    this.face(dt, camera);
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

  private face(dt: number, camera: THREE.Camera): void {
    const root = this.rig.root;
    const wanted = Math.atan2(camera.position.x - this.options.x, camera.position.z - this.options.z);
    const turn = Math.atan2(Math.sin(wanted - root.rotation.y), Math.cos(wanted - root.rotation.y));
    root.rotation.y += this.faced ? turn * (1 - Math.exp(-dt * TURN_RATE)) : turn;
    this.faced = true;
  }
}
