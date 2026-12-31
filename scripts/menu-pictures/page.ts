/** Developer page, never shipped: the people and the lorry on the menus, drawn from the game's own models. shoot.mjs works it. */
import * as T from 'three';
import { makeMojoCrew } from '../../src/barrier/mojo-crew-actor';
import { CAREER_LEVELS } from '../../src/game/levels/career';
import { DISPATCH_JOBS } from '../../src/game/levels/dispatch-jobs';
import { LIGHTING_RIG } from '../../src/game/levels/lighting-rig';
import { SCENIC_SHIFT } from '../../src/game/levels/scenic-shift';
import { CREW_KITS, LIVERIES } from '../../src/game/progression';
import { CrewSkin, loadCrewSkin, type CrewSkinId } from '../../src/render/crew-skin';
import { loadJimV3 } from '../../src/render/jim-v3';
import { SceneController } from '../../src/render/scene-controller';
import { SiteJim } from '../../src/render/site-jim';

const webp = (c: HTMLCanvasElement, quality = 0.88) => c.toDataURL('image/webp', quality);

/** One warm key, a cool sky and a rim, on nothing: the menu shows through behind them. */
function studio(width: number, height: number) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width * 2, height * 2);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, width / height, 0.05, 60);
  const sun = new T.DirectionalLight(0xffeed1, 2.6), sky = new T.HemisphereLight(0xe1f0ff, 0x89896c, 2), rim = new T.DirectionalLight(0xffe2a0, 1.6);
  sun.position.set(3, 6, 5); rim.position.set(-3, 4, -4); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 2.2, bottom: -1 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.01;
  scene.add(sun, sky, rim);
  return { renderer, scene, camera,
    /** Looks at a height, from `yaw` degrees round, showing `tall` metres. */
    look(yaw: number, tall: number, y: number, x = 0) { const d = tall / 2 / Math.tan((camera.fov * Math.PI) / 360), r = (yaw * Math.PI) / 180; camera.position.set(x + Math.sin(r) * d, y, Math.cos(r) * d); camera.lookAt(x, y, 0); },
    /** Drawn at twice the size and halved, so hair and hats have clean edges. */
    take() { renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, width, height); return webp(c); },
    done() { renderer.dispose(); renderer.forceContextLoss(); } };
}
const quiet = () => ({ event: null, currentTime: 0, duration: 0, playing: false, amplitude: 0, caption: '' });
const kit = CREW_KITS[0];

const api = {
  /** Chest up, for the crew wall. The same picture is the big one. */
  async person(id: CrewSkinId, { yaw = 14, tall = 0.86, y = 1.5, smile = 0.45 } = {}) {
    const s = studio(480, 560), actor = makeMojoCrew('crew', 1).actors[0], model = await loadCrewSkin(id); if (!model) throw Error(`No model for ${id}`);
    s.scene.add(actor.root); const skin = new CrewSkin(actor, model);
    for (let t = 0; t < 1.2; t += 1 / 30) { actor.pose(0, false, 0, 0); skin.update(1 / 30); }
    skin.morph('smile', smile); skin.morph('blink', 0); s.look(yaw, tall, y); const url = s.take(); s.done(); return url;
  },
  /** Jim, with his mug of tea in his hand if asked. `at` is how long he has been stood there. */
  async jim({ width = 480, height = 560, yaw = 0, tall = 0.86, y = 1.6, x = 0, at = 1, tea = false } = {}) {
    await loadJimV3(); const s = studio(width, height); s.look(yaw, tall, y, x);
    const eye = s.camera.clone(); eye.position.set(0, 1.6, 5);
    const jim = new SiteJim(s.scene, { kit, x: 0, y: 0, z: 0, reducedMotion: false, voice: quiet, size: 1 });
    if (tea) (jim as unknown as { rig: { setTea(tea: 'in hand'): void } }).rig.setTea('in hand');
    for (let t = 0; t < at; t += 1 / 30) jim.update(1 / 30, t, eye);
    const url = s.take(); s.done(); return url;
  },
  /** The lorry game itself, part loaded: a real job's own answer, stopped after `pieces`. `place` borrows another load's yard. */
  async lorry({ job = '', level = 9, pieces = 8, width = 1200, height = 750, azimuth = NaN, elevation = NaN, zoom = 0.8, livery = 0, place = 0, left = 0, half = false } = {}) {
    const canvas = document.createElement('canvas'); canvas.style.cssText = `width:${width}px;height:${height}px`; document.getElementById('app')!.replaceChildren(canvas);
    const scene = new SceneController(canvas), l = { lighting: LIGHTING_RIG, scenic: SCENIC_SHIFT, touring: DISPATCH_JOBS[0] }[job] ?? CAREER_LEVELS[level - 1]; scene.setQuality('high', 1); scene.resize(width, height, 1);
    scene.showHome({ ...l, ...(place ? { location: CAREER_LEVELS[place - 1].location } : {}), solution: l.solution.slice(0, pieces) }, LIVERIES[livery], kit);
    const view = scene as unknown as { autoOrbit: boolean; azimuth: number; elevation: number; distanceScale: number; updateCamera(): void; camera: T.PerspectiveCamera };
    view.autoOrbit = false; const was = [view.azimuth, view.elevation];
    await new Promise((r) => setTimeout(r, 4000));
    if (!Number.isNaN(azimuth)) view.azimuth = azimuth; if (!Number.isNaN(elevation)) view.elevation = elevation; view.distanceScale = zoom; view.updateCamera();
    for (let i = 0; i < 20; i++) scene.update(1 / 30, i / 30, 1 / 30);
    // `left` slides the lorry over to leave room for Jim.
    if (left) view.camera.setViewOffset(width, height, width * left, 0, width, height);
    scene.render(); console.log('lorry', l.title, l.vehicleId, l.solution.length, was.join(' ')); if (!half) return webp(canvas, 0.86);
    const small = document.createElement('canvas'); small.width = width / 2; small.height = height / 2; const g = small.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, small.width, small.height); return webp(small, 0.86);
  },
};
(window as unknown as { P: typeof api }).P = api;
