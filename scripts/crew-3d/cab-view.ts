/** Developer page, never shipped: the driver's hands on the wheel and every lever, as seen from the seat and from beside the cab. cab-hands.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { articulateF25Controls } from '../../src/plant/f25-cab-controls';
import { F25SeatedOperator } from '../../src/plant/f25-seated-operator';
const W = 400, H = 420, r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1.5); r.setSize(W * 4, H * 3); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; document.body.append(r.domElement);
const scene = new T.Scene(); scene.background = new T.Color(0x9fb4c0); scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
const sun = new T.DirectionalLight(0xffeed1, 2.4); sun.position.set(2.5, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2 }); scene.add(sun, new T.HemisphereLight(0xe1f0ff, 0x89896c, 1.2));
const body = (await new GLTFLoader().loadAsync('/public/assets/models/forklifts/counterbalance.glb')).scene.getObjectByName('F25')!; scene.add(body); body.traverse((o) => { o.castShadow = o.receiveShadow = true; });
const controls = articulateF25Controls(body)!, driver = new F25SeatedOperator(controls); body.add(driver.root); r.setScissorTest(true);
const none = { throttle: 0, steer: 0, lift: 0 }, sets: [number, object][] = [[0, {}], [-0.9, {}], [0.9, {}], [0, { lift: 1 }], [0, { tilt: 1 }], [0, { shift: 1 }]];
[...sets.map((s) => [...s, true] as const), ...sets.map((s) => [...s, false] as const)].forEach(([steer, input, seat], i) => {
  driver.setFirstPerson(seat); for (let k = 0; k < 150; k++) { controls.sync({ steer }, { ...none, ...input }, 1 / 60); driver.sync({ steer, speed: 0 }, 1 / 60); }
  const c = new T.PerspectiveCamera(seat ? 74 : 22, W / H, 0.05, 50), x = (i % 4) * W, y = (2 - Math.floor(i / 4)) * H; if (seat) { c.position.set(0, 1.86, -0.24); c.lookAt(-0.06, 1.05, 0.55); c.fov = 58; c.updateProjectionMatrix(); } else { c.position.set(-2.6, 2.3, 1.9); c.lookAt(-0.05, 1.45, 0.05); }
  r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(scene, c);
});
(window as unknown as { H: unknown }).H = { info: 'ok', close() {} };
