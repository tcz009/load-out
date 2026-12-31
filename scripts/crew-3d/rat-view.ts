/** Developer page, never shipped: the site rat in the light the jobs use. rat-view.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RatFigure } from '../../src/render/rat-figure';
const glb = await (await fetch(new URLSearchParams(location.search).get('glb')!)).arrayBuffer(), make = async () => (await new GLTFLoader().parseAsync(glb.slice(0), '')).scene;
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; document.body.append(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 0.02, 60), sun = new T.DirectionalLight(0xfff1dc, 2.5), sky = new T.HemisphereLight(0xe6f0ff, 0x8d8a80, 2.1); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.1, far: 6 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.009; sun.shadow.bias = -0.002; scene.add(sun, sun.target, sky);
const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ color: 0xa9a9b2, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const lines = new T.GridHelper(20, 100, 0x8c8c96, 0x97979f); lines.position.y = 0.0004; lines.visible = false; scene.add(lines);
const rat = new RatFigure(await make()); scene.add(rat.root);
interface View { yaw?: number; pitch?: number; tall?: number; y?: number; z?: number; x?: number; fov?: number }
const api = {
  T, scene, camera, renderer, rat, sun, lines, floor, make, RatFigure,
  /** yaw 0 looks at its nose, 90 at its left side; tall is how many metres the picture is high. */
  look(v: View) { camera.fov = v.fov ?? 20; camera.updateProjectionMatrix(); const p = rat.root.position, a = ((v.yaw ?? 0) * Math.PI) / 180, b = ((v.pitch ?? 4) * Math.PI) / 180, d = (v.tall ?? 0.3) / 2 / Math.tan((camera.fov * Math.PI) / 360), at = new T.Vector3(p.x + (v.x ?? 0), v.y ?? 0.08, p.z + (v.z ?? 0)); camera.position.set(at.x + Math.sin(a) * Math.cos(b) * d, at.y + Math.sin(b) * d, at.z + Math.cos(a) * Math.cos(b) * d); if (b > 1.5) camera.up.set(1, 0, 0); else camera.up.set(0, 1, 0); camera.lookAt(at); sun.target.position.set(p.x, 0, p.z); const s = a + 0.7; sun.position.set(p.x + Math.sin(s) * 1.6, 2.4, p.z + Math.cos(s) * 1.6); },
  run(seconds: number, speed = 0, turn = 0) { for (let t = seconds; t > 1e-6; t -= 1 / 60) { const dt = Math.min(t, 1 / 60); rat.root.rotation.y += turn * dt; rat.root.position.x += Math.sin(rat.root.rotation.y) * speed * dt; rat.root.position.z += Math.cos(rat.root.rotation.y) * speed * dt; rat.update(dt); } },
  size(w: number, h: number) { renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
  draw() { renderer.info.reset(); renderer.render(scene, camera); },
};
scene.background = new T.Color(0xc4c4cc); (window as unknown as { V: typeof api }).V = api;
