import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import './gaffer-cinematic.css';

export type GafferCinematicKind = 'intro' | 'dispatch';
export const GAFFER_CINEMATIC_CAPTIONS: Record<GafferCinematicKind, string> = {
  intro: "Right, you're on the forks. Nice and easy, yeah?",
  dispatch: 'Straps on. Lovely. Send it.',
};
const CLIPS: Record<GafferCinematicKind, string> = { intro: 'gaffer_forklift_intro', dispatch: 'gaffer_dispatch_signal' };

// One shared, lazily loaded source. Warm it only when entering an active shift;
// the animation mixer and pose are always private to each cinematic.
let source: ReturnType<GLTFLoader['loadAsync']> | undefined;
export function prepareGafferCinematic() {
  return source ??= new GLTFLoader().loadAsync(`${PUBLIC_BASE_URL}assets/models/gaffer/gaffer-cinematics.glb`).catch(error => {
    source = undefined;
    throw error;
  });
}

/**
 * Non-blocking wide-shot Gaffer cine. The supplied GLB is lazy-loaded from the
 * runtime cache and never added to the Forklift collision / camera scene.
 */
export class GafferCinematic {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = { last: performance.now(), elapsed: 0 };
  private mixer: THREE.AnimationMixer | null = null;
  private raf = 0;
  private finished = false;
  private readonly resize = (): void => { this.renderer.setSize(640, 400, false); };
  constructor(host: HTMLElement, readonly kind: GafferCinematicKind, private readonly onDone: () => void) {
    this.root = document.createElement('div');
    this.root.className = 'gc-layer';
    this.root.dataset.kind = kind;
    this.root.dataset.testid = 'gaffer-cinematic';
    this.root.dataset.state = 'loading';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', `Gaffer ${kind === 'intro' ? 'walk-in and wave' : 'dispatch wave'}`);
    this.root.innerHTML = `<div class="gc-panel"><span class="gc-eyebrow">GAFFER · WIDE SHOT${kind === 'intro' ? ' · WALK-IN' : ' · DISPATCH'}</span><canvas></canvas><div class="gc-caption"><small>GAFFER · COMMS</small><p data-testid="gaffer-cinematic-caption">${GAFFER_CINEMATIC_CAPTIONS[kind]}</p></div><button type="button" class="gc-skip" data-testid="gaffer-cinematic-skip">Skip ▸</button></div>`;
    this.canvas = this.root.querySelector('canvas')!;
    host.append(this.root);
    document.body.classList.add('has-gaffer-cine');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(kind === 'intro' ? 34 : 30, 640 / 400, .1, 100);
    this.camera.position.set(4.2, 3.0, 8.4); this.camera.lookAt(0, 1.4, 0);
    this.scene.add(new THREE.HemisphereLight(0xd7ebff, 0x25354a, 2.4));
    const sun = new THREE.DirectionalLight(0xfff1d1, 2.3); sun.position.set(5, 9, 7); this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(8, 48), new THREE.MeshStandardMaterial({ color: 0x1b314b, roughness: .9 })); floor.rotation.x = -Math.PI / 2; this.scene.add(floor);
    const grid = new THREE.GridHelper(16, 16, 0x3a6b98, 0x24425e); grid.position.y = .01; this.scene.add(grid);
    this.resize(); window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.root.querySelector('.gc-skip')!.addEventListener('click', () => this.finish());
    void this.load();
    this.renderer.setAnimationLoop(() => this.tick());
  }
  private async load(): Promise<void> {
    try {
      const { scene: template, animations } = await prepareGafferCinematic();
      if (this.finished) return;
      const clip = animations.find((animation) => animation.name === CLIPS[this.kind]);
      if (!clip) throw new Error('Gaffer cinematic clip missing');
      const scene = clone(template);
      this.scene.add(scene);
      this.mixer = new THREE.AnimationMixer(scene);
      const action = this.mixer.clipAction(clip); action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
      // Loading time is not animation time. Slow devices must see the clip.
      this.clock.last = performance.now(); this.clock.elapsed = 0;
      this.root.dataset.state = 'playing';
      this.root.dataset.clip = clip.name;
      this.root.dataset.duration = clip.duration.toFixed(3);
    } catch (error) {
      console.warn('Gaffer cinematic unavailable', error);
      this.finish();
    }
  }
  private tick(): void {
    if (this.finished) return;
    const now = performance.now(); const dt = Math.min(.05, Math.max(0, (now - this.clock.last) / 1000)); this.clock.last = now;
    if (this.mixer) { this.clock.elapsed += dt; this.mixer.update(dt); }
    this.root.dataset.elapsed = this.clock.elapsed.toFixed(2);
    this.renderer.render(this.scene, this.camera);
    if (this.root.dataset.state === 'playing' && this.mixer && this.clock.elapsed >= Number(this.root.dataset.duration || 0)) this.finish();
  }
  /** End now, release renderer and notify exactly once. */
  finish(): void { if (this.finished) return; this.finished = true; this.renderer.setAnimationLoop(null); window.removeEventListener('resize', this.resize); this.renderer.dispose(); this.root.remove(); document.body.classList.remove('has-gaffer-cine'); this.onDone(); }
}
