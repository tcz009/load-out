/** Developer page, never shipped: one crew person on a plain floor, driven by the same poses the jobs use. shoot.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeMojoCrew } from '../../src/barrier/mojo-crew-actor';
import { STRIDE, walkPhase } from '../../src/barrier/mojo-motion';
import { CrewSkin, readCrewTemplate } from '../../src/render/crew-skin';
import { SiteJim } from '../../src/render/site-jim';

const query = new URLSearchParams(location.search), V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(devicePixelRatio);
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; document.body.append(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 60);
const sun = new T.DirectionalLight(0xffeed1, 2.6), sky = new T.HemisphereLight(0xe1f0ff, 0x89896c, 2); sun.position.set(3, 6, 5); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02; scene.add(sun, sky);
const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ color: 0x9aa39f, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor, new T.GridHelper(40, 40, 0x7c8580, 0x8a938e));
const cone = new T.Group(), cm = new T.MeshStandardMaterial({ color: 0xe8541d, roughness: 0.6 }); cone.add(new T.Mesh(new T.CylinderGeometry(0.03, 0.14, 0.7, 24).translate(0, 0.38, 0), cm), new T.Mesh(new T.BoxGeometry(0.41, 0.04, 0.41).translate(0, 0.02, 0), cm)); cone.traverse((o) => { o.castShadow = true; }); cone.visible = false; scene.add(cone);
const crate = new T.Mesh(new T.BoxGeometry(0.5, 0.3, 0.36), new T.MeshStandardMaterial({ color: 0x40576b, roughness: 0.7 })); crate.castShadow = true; crate.visible = false; scene.add(crate);

let jim: SiteJim | null = null;
const crew = makeMojoCrew('crew', 1), a = crew.actors[0]; scene.add(a.root); a.pose(0, false, 0, 0);
const plain = makeMojoCrew('crew', 1).actors[0]; plain.root.visible = false; scene.add(plain.root); plain.pose(0, false, 0, 0);
const skin = new CrewSkin(a, readCrewTemplate(await new GLTFLoader().loadAsync(query.get('glb')!)));
if (query.has('knees')) skin.kneesOut = Number(query.get('knees'));
let time = 0, phase = 0, doing: (dt: number) => void = () => a.pose(0, false, 0, 0);
const smooth = (t: number) => { const k = T.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const go = (dt: number, speed: number, dir: T.Vector3, reach = 0, hands?: T.Vector3[]) => { const d = speed * dt; a.root.position.addScaledVector(dir, d); phase += walkPhase(d); const y = a.root.rotation.y, c = Math.cos(y), n = Math.sin(y); a.pose(phase, speed > 0, 0, reach, 1.2, { gait: { x: (dir.x * c - dir.z * n) * STRIDE, z: (dir.x * n + dir.z * c) * STRIDE }, ...(hands ? { hands } : {}) }); };
const boxHands = (y: number, z: number) => [V(-0.25, y, z), V(0.25, y, z)];
const acts: Record<string, (dt: number) => void> = {
  stand: () => a.pose(0, false, 0, 0),
  walk: (dt) => go(dt, 1.55, V(0, 0, 1)),
  start: (dt) => { if (time < 1.6) go(dt, 1.55, V(0, 0, 1)); else a.pose(0, false, 0, 0); },
  turn: (dt) => { a.root.rotation.y += dt * 1.6; a.pose(0, false, 0, 0); },
  sideways: (dt) => go(dt, 0.9, V(1, 0, 0), 1, boxHands(0.8, 0.42)),
  hold: () => { a.pose(0, false, 0.05, 1, 1.2, { hands: [V(-0.12, 1.2, 0.42), V(0.12, 1.2, 0.42)] }); },
  carry: (dt) => { go(dt, 1.55, V(0, 0, 1), 1, boxHands(0.95, 0.4)); crate.visible = true; crate.position.set(a.root.position.x, 0.95, a.root.position.z + 0.4); },
  lift: () => { const u = (time % 4) / 4, down = u < 0.45 ? smooth(u / 0.4) : 1 - smooth((u - 0.5) / 0.35), y = T.MathUtils.lerp(0.95, 0.15, down), held = u > 0.45, z = T.MathUtils.lerp(0.4, 0.48, down); a.pose(0, false, down, held ? 1 : smooth(u / 0.25), y, { hands: boxHands(y, z) }); crate.visible = true; crate.position.set(a.root.position.x, held ? y : 0.15, a.root.position.z + (held ? z : 0.48)); },
  floor: () => a.pose(0, false, 1, 1, 0.12, { hands: boxHands(0.12, 0.5) }),
  overhead: () => a.pose(0, false, 0, 1, 1.75, { hands: [V(-0.15, 1.8, 0.35), V(0.15, 1.8, 0.35)] }),
  stoop: () => a.pose(0, false, 0.6, 1, 0.75, { hands: [V(0.12, 0.735, 0.55), V(0.2, 0.735, 0.55)] }),
};
const api = {
  scene, camera, renderer, skin, actor: a, plain, T, loader: new GLTFLoader(),
  act(name: string, seconds = 0) { time = 0; phase = 0; cone.visible = crate.visible = false; a.root.position.set(0, 0, 0); a.root.rotation.y = 0; doing = acts[name]; api.run(seconds || 0.01); },
  run(seconds: number) { for (let left = seconds; left > 1e-6; left -= 1 / 30) { const dt = Math.min(left, 1 / 30); time += dt; doing(dt); skin.update(dt); jim?.update(dt, time, camera); } },
  day(on: boolean) { sky.intensity = on ? 2 : 0.25; sky.color.set(on ? 0xe1f0ff : 0x34466a); sun.intensity = on ? 2.6 : 0.5; sun.color.set(on ? 0xffeed1 : 0xffc890); scene.background = new T.Color(on ? 0xb3ccdc : 0x0c1422); },
  /** yaw 0 looks at his face; from his left as it grows. */
  look(yaw: number, tall: number, y: number, pitch = 0, follow = true) { const p = follow ? a.root.position : V(0, 0, 0), d = tall / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, 1), r = (yaw * Math.PI) / 180, q = (pitch * Math.PI) / 180; camera.position.set(p.x + Math.sin(r) * Math.cos(q) * d, y + Math.sin(q) * d, p.z + Math.cos(r) * Math.cos(q) * d); camera.lookAt(p.x, y, p.z); },
  /** Straight on to the face, whichever way the head is glancing. */
  lookHead(tall: number, y: number) { a.root.updateWorldMatrix(true, true); const h = a.root.getObjectByName('head')!, x = V(1, 0, 0).transformDirection(h.matrixWorld), m = Math.sign(x.x) || 1, p = h.getWorldPosition(V(0, 0, 0)), d = tall / 2 / Math.tan((camera.fov * Math.PI) / 360), fx = -x.z * m * -1, fz = x.x * m, n = Math.hypot(fx, fz); camera.position.set(p.x - (fx / n) * d, y, p.z + (fz / n) * d); camera.lookAt(p.x, y, p.z); },
  face(shapes: Record<string, number>) { for (const [k, v] of Object.entries(shapes)) skin.morph(k, v); },
  draw() { renderer.render(scene, camera); },
  async jim(x: number, scale = 1) { jim = new SiteJim(scene, { kit: { id: 'x', hiVis: '#ef7d1a', hat: '#ffffff' } as never, x, y: 0, z: 0, reducedMotion: false, voice: () => ({ event: null, currentTime: 0, duration: 0, playing: false, amplitude: 0, caption: '' }) }); if (scale !== 1) scene.children.at(-1)!.scale.multiplyScalar(scale); await new Promise((r) => setTimeout(r, 4000)); },
  /** How far each planted boot slides, and how far each hand is from what it holds, over a stretch of time. */
  measure(seconds: number) { const last: Record<string, T.Vector3> = {}, out = { slide: 0, under: 0, hand: 0 }, w = V(0, 0, 0); for (let t = 0; t < seconds; t += 1 / 60) { time += 1 / 60; doing(1 / 60); skin.update(1 / 60); a.root.updateWorldMatrix(true, true); const s = skin as unknown as { feet: Record<string, { down: boolean }>; phase: number; going: number; targets: Record<string, { at: T.Vector3 }>; arms: Record<string, { bones: T.Object3D[]; fist: T.Vector3 }> }; for (const k of ['L', 'R']) { const b = a.root.getObjectByName(`foot${k}`)!.getWorldPosition(w.clone()); out.under = Math.max(out.under, b.distanceTo(s.targets[k].at)); const toe = a.root.getObjectByName(`toe${k}`)!.getWorldPosition(w.clone()); const c = (((s.phase + (k === 'L' ? 0 : 0.5)) % 1) + 1) % 1, flat = s.feet[k].down && (s.going < 0.02 || (c > 0.12 && c < 0.4)); if (flat && last[k]) out.slide = Math.max(out.slide, Math.hypot(toe.x - last[k].x, toe.z - last[k].z) * 60); if (flat) last[k] = toe; else delete last[k]; if (a.posture.reach > 0.99) { const h = s.arms[k].bones[3], f = h.localToWorld(s.arms[k].fist.clone()), g = a.hands[k === 'L' ? 1 : 0].getWorldPosition(w.clone()); out.hand = Math.max(out.hand, f.distanceTo(g)); } } } return out; },
  info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
};
api.day(true); (window as unknown as { V: typeof api }).V = api;
