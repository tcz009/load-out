/** Developer page, never shipped: the driver's hands on the wheel and every lever. cab-view.mjs works it.
 * `show` is what is seen: seat (the player's own view on a phone), close (the hands from above), front, right or left (from outside). `night` puts the sun out. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { articulateF25Controls } from '../../src/plant/f25-cab-controls';
import { F25SeatedOperator } from '../../src/plant/f25-seated-operator';
const ask = new URLSearchParams(location.search), night = ask.has('night'), W = +(ask.get('w') ?? 520), H = +(ask.get('h') ?? 480);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1.25); r.setSize(W * 3, H * 2); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; document.body.append(r.domElement); r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(night ? 0x141c28 : 0x9fb4c0); scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = night ? 0.12 : 0.45;
const sun = new T.DirectionalLight(night ? 0x9db8ff : 0xffeed1, night ? 0.7 : 2.4); sun.position.set(2.5, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.004; Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2 }); scene.add(sun, new T.HemisphereLight(0xe1f0ff, 0x89896c, night ? 0.25 : 1.2));
const body = (await new GLTFLoader().loadAsync('/public/assets/models/forklifts/counterbalance.glb')).scene.getObjectByName('F25')!; scene.add(body); body.traverse((o) => { o.castShadow = o.receiveShadow = true; });
const controls = articulateF25Controls(body)!, driver = new F25SeatedOperator(controls); body.add(driver.root);
const none = { throttle: 0, steer: 0, lift: 0 }, sets: [string, number, object][] = [['straight', 0, {}], ['full left', -1, {}], ['full right', 1, {}], ['lift', 0, { lift: 1 }], ['tilt', 0, { tilt: 1 }], ['shift', 0, { shift: 1 }]], info: string[] = [];
const views: Record<string, [number[], number[], number]> = { seat: [[-0.045, 1.86, -0.24], [0, 0.7, 3], 90], close: [[0, 1.9, 0.02], [0, 1.45, 0.33], 48], front: [[0.25, 1.85, 1.35], [-0.03, 1.42, 0.25], 32], right: [[-1.5, 1.8, 1.0], [-0.1, 1.38, 0.2], 30], left: [[1.5, 1.8, 0.5], [0.05, 1.42, 0.2], 28] };
function draw(show: string) {
  info.length = 0; const [eye, at, fov] = views[show], seat = show === 'seat' || show === 'close';
  sets.forEach(([name, steer, input], i) => {
    driver.setFirstPerson(seat); for (let k = 0; k < 200; k++) { controls.sync({ steer }, { ...none, ...input }, 1 / 60); driver.sync({ steer, speed: 0 }, 1 / 60); }
    const s = driver.snapshot(); info.push(`${name}: wrists bend left ${T.MathUtils.radToDeg(s.wristBends[1]).toFixed(0)} right ${T.MathUtils.radToDeg(s.wristBends[0]).toFixed(0)} arms ${s.armLengths.flat().map((x) => x.toFixed(3)).join(' ')}`);
    const c = new T.PerspectiveCamera(fov, W / H, 0.05, 50), x = (i % 3) * W, y = (1 - Math.floor(i / 3)) * H; c.position.fromArray(eye); c.lookAt(at[0], at[1], at[2]); if (show === 'close' && i > 2) { c.position.x = -0.22; c.lookAt(-0.24, 1.25, 0.25); }
    if (show === 'seat') c.setViewOffset(W * 1.15, W * 1.15 * 844 / 390, W * 0.075, W * 1.15 * 844 / 390 * 0.46, W, H), c.aspect = 390 / 844, c.updateProjectionMatrix();
    r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(scene, c);
  });
  return info.join('\n');
}
(window as unknown as { H: unknown }).H = { draw, tris: driver.root.children.length };
