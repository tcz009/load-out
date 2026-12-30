/** Developer page, never shipped: the driver's hands on the wheel and every lever. cab-view.mjs works it.
 * `show` is what is seen: seat (the player's own view on a phone), close (the hands from above), front, right or left (from outside), truck (the lorry's own forklift: cab on top, outside below; straight and both locks), move (the right hand going from one lever to another), back (looking over the shoulder to reverse, from outside). `night` puts the sun out, `noshadow` tells a shadow on the skin from a fault in it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { articulateF25Controls } from '../../src/plant/f25-cab-controls';
import { TruckForklift } from '../../src/barrier/truck-forklift';
import { loadCrewSkin, type CrewSkinId } from '../../src/render/crew-skin';
import { F25SeatedOperator } from '../../src/plant/f25-seated-operator';
const ask = new URLSearchParams(location.search), night = ask.has('night'), W = +(ask.get('w') ?? 520), H = +(ask.get('h') ?? 480);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1.25); r.setSize(W * 3, H * 2); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; document.body.append(r.domElement); r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(night ? 0x141c28 : 0x9fb4c0); scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = night ? 0.12 : 0.45;
const sun = new T.DirectionalLight(night ? 0x9db8ff : 0xffeed1, night ? 0.7 : 2.4); sun.position.set(2.5, 5, 3); sun.castShadow = !ask.has('noshadow'); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.004; Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2 }); scene.add(sun, new T.HemisphereLight(0xe1f0ff, 0x89896c, night ? 0.25 : 1.2));
const body = (await new GLTFLoader().loadAsync('/public/assets/models/forklifts/counterbalance.glb')).scene.getObjectByName('F25')!; scene.add(body); body.traverse((o) => { o.castShadow = o.receiveShadow = true; });
const controls = articulateF25Controls(body)!, driver = new F25SeatedOperator(controls); body.add(driver.root);
const who = ask.get('who') as CrewSkinId | null; if (who) driver.wear(who, (await loadCrewSkin(who))!);
const none = { throttle: 0, steer: 0, lift: 0 }, sets: [string, number, object][] = [['straight', 0, {}], ['full left', -1, {}], ['full right', 1, {}], ['lift', 0, { lift: 1 }], ['tilt', 0, { tilt: 1 }], ['shift', 0, { shift: 1 }]], info: string[] = [];
const views: Record<string, [number[], number[], number]> = { seat: [[-0.045, 1.86, -0.24], [0, 0.7, 3], 90], close: [[0, 1.9, 0.02], [0, 1.45, 0.33], 48], front: [[0.25, 1.85, 1.35], [-0.03, 1.42, 0.25], 32], right: [[-1.5, 1.8, 1.0], [-0.1, 1.38, 0.2], 30], left: [[1.5, 1.8, 0.5], [0.05, 1.42, 0.2], 28], lever: [[-0.95, 1.5, 0.75], [-0.27, 1.22, 0.24], 24], knob: [[0.75, 1.75, 0.75], [0.12, 1.5, 0.3], 24], wide: [[-2.6, 1.75, 1.7], [0, 1.4, 0], 36], other: [[2.9, 1.5, 0.35], [0, 1.4, 0.05], 36] };
const cell = (i: number, c: T.PerspectiveCamera) => { const x = (i % 3) * W, y = (1 - Math.floor(i / 3)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(scene, c); };
const eye = (from: number[], to: number[], fov: number) => { const c = new T.PerspectiveCamera(fov, W / H, 0.05, 50); c.position.fromArray(from); c.lookAt(to[0], to[1], to[2]); return c; };
/** The lorry's own forklift: from the seat, lifting from the seat, from both sides, looking back, and down at the legs. */
async function truck() {
  body.visible = false; const t = await TruckForklift.create(who ? 'colin' : undefined); scene.add(t.root); t.driver.root.visible = true; let rolled = 0;
  const run = (steer: number, input: object, speed = 0) => { for (let k = 0; k < 200; k++) { rolled += speed / 60; t.pose({ x: 0, y: 0, z: 0, heading: 0, fork: 0.2, reach: 0, steer, rolled } as never, 1 / 60, 0, undefined, { ...none, ...input }); } };
  const shot = (i: number, inside: boolean, from: number[], to: number[], fov: number) => { t.driver.setFirstPerson(inside); run(...([[0, {}], [0, { lift: 1 }], [0, {}], [-0.8, { tilt: 1 }], [0, { throttle: -1 }, -1], [0, {}]] as [number, object, number?][])[i]); cell(i, eye(from, to, fov)); info.push(`truck ${i}: wrists bend ${t.driver.snapshot().wristBends.map((b) => T.MathUtils.radToDeg(b).toFixed(0)).join(' ')}`); };
  shot(0, true, [0.42, 1.86, -1.58], [0.3, 0.75, 1.2], 70); shot(1, true, [0.42, 1.86, -1.58], [0.3, 0.75, 1.2], 70); shot(2, false, [2.6, 1.9, 0], [0.4, 1.3, -1.4], 34); shot(3, false, [-1.5, 2, 0.5], [0.4, 1.35, -1.4], 34); shot(4, false, [2.7, 1.9, -1.9], [0.4, 1.35, -1.5], 34); shot(5, false, [1.5, 1.5, -1], [0.38, 1.0, -1.25], 40);
  t.dispose(); body.visible = true;
}
function move() {
  driver.setFirstPerson(true); const run = (n: number, lift: number) => { for (let k = 0; k < n; k++) { controls.sync({ steer: 0 }, { ...none, shift: lift }, 1 / 60); driver.sync({ steer: 0, speed: 0 }, 1 / 60); } }; run(200, 0);
  for (let i = 0; i < 6; i++) { info.push(`move ${i}: right hand off its lever by ${(driver.snapshot().rightGripError * 1000).toFixed(0)} mm`); cell(i, eye([-0.18, 1.95, -0.1], [-0.2, 1.3, 0.3], 60)); run(5, 1); }
}
/** Reversing seen from outside: facing front, turning, looking back (both sides, behind) and coming round again. */
function back() {
  driver.setFirstPerson(false); const run = (n: number, throttle: number, speed: number, steer = 0) => { for (let k = 0; k < n; k++) { controls.sync({ steer }, { ...none, throttle }, 1 / 60); driver.sync({ steer, speed }, 1 / 60); } };
  const left = eye([2.1, 2.1, 1.5], [0, 1.45, 0], 34), right = eye([-2.1, 2.1, 1.5], [0, 1.45, 0], 34), rear = eye([-1.2, 2.2, -2.3], [0, 1.5, 0], 34), side = eye([-2.6, 1.8, 0.1], [0, 1.45, 0], 34);
  run(200, 0, 0); cell(0, right); run(18, -1, 0); cell(1, right); run(120, -1, -1); cell(2, right); cell(3, left); cell(4, rear); cell(5, side); info.push(JSON.stringify(driver.snapshot()));
}
async function draw(show: string) {
  info.length = 0; if (show === 'truck' || show === 'move' || show === 'back') { await (show === 'truck' ? truck() : show === 'back' ? back() : move()); return info.join('\n'); }
  const [eye, at, fov] = views[show], seat = show === 'seat' || show === 'close';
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
