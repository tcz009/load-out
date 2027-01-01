/** Developer page, never shipped: one person's right hand in every hold, the old way and the new. hands.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mendHands } from '../../src/render/crew-hands';
import { handAxes, handBones, handOf, keepsOld, handPose, type HoldName } from '../../src/render/hand-holds';
import { JimArm, handFrame } from '../../src/render/jim-arm';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), HOLDS = 'relaxed thumb fist wave point flat bar tool lever knob radio mug rail edge panel board tray pinch'.split(' ') as HoldName[];
/** How far the game shut every hand on such a thing before, whoever it was. */
const OLD: Record<HoldName, number> = { relaxed: 0.22, wave: 0, thumb: 1, fist: 1, point: 0, flat: 0.1, bar: 0.8, tool: 1, lever: 1, knob: 1, radio: 0.75, mug: 1, edge: 0.42, panel: 0.75, rail: 1, board: 0.75, tray: 0.75, pinch: 0.95 };
const gltf = await new GLTFLoader().loadAsync(new URLSearchParams(location.search).get('glb')!), model = gltf.scene; mendHands(model, new URLSearchParams(location.search).has('four'));
const scene = new T.Scene(); scene.background = new T.Color(0xb9c6cd); scene.add(model, new T.HemisphereLight(0xe8f2ff, 0x8d8a78, 2)); const sun = new T.DirectionalLight(0xffeed8, 2.8); sun.position.set(2, 4, 3); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.003; scene.add(sun, sun.target);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const skins: T.SkinnedMesh[] = []; model.traverse((o) => { if (o instanceof T.SkinnedMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; if (/_Far/.test(o.name)) o.visible = false; else skins.push(o); } });
const mixer = new T.AnimationMixer(model); mixer.clipAction(gltf.animations.find((a) => a.name === 'Idle')!).play(); mixer.update(0.01);
const every: T.Object3D[] = []; model.traverse((o) => { if (o instanceof T.Bone) every.push(o); }); const still = every.map((b) => b.quaternion.clone());
const arm = new JimArm(model, 'R'), hand = model.getObjectByName('handR')!, size = handOf(model, 'R'), axes = handAxes('R'), bones = handBones('R').map((n) => model.getObjectByName(n)!);
const steel = new T.MeshStandardMaterial({ color: 0x8fa3b0, metalness: 0.5, roughness: 0.4 }), blue = new T.MeshStandardMaterial({ color: 0x2f5f8a, roughness: 0.6 }), black = new T.MeshStandardMaterial({ color: 0x24282b, roughness: 0.5 });
const rod = (r: number, long: number) => new T.Mesh(new T.CylinderGeometry(r, r, long, 40).rotateZ(Math.PI / 2), steel), slab = (x: number, y: number, z: number, m = blue) => new T.Mesh(new T.BoxGeometry(x, y, z), m);
/** Drawn about its own `middle`, in the hand's three ways. */
const SEEN: Partial<Record<HoldName, () => T.Object3D>> = {
  bar: () => rod(0.022, 0.5), tool: () => rod(0.016, 0.26), lever: () => rod(0.013, 0.2), mug: () => rod(0.038, 0.1), knob: () => new T.Mesh(new T.SphereGeometry(0.026, 32, 20), black),
  flat: () => { const m = slab(0.5, 0.5, 0.02); m.position.z = 0.01; return m; }, radio: () => { const m = slab(0.15, 0.058, 0.034, black); m.position.x = 0.015; return m; },
  edge: () => { const m = slab(0.4, 0.3, 0.3); m.position.set(0, -0.15, 0.15); return m; }, panel: () => { const m = slab(0.5, 0.04, 0.3); m.position.z = 0.15; return m; }, pinch: () => slab(0.058, 0.008, 0.058),
};
const own = (p: T.Vector3) => V(p.dot(axes.side), p.y, p.dot(axes.out)), FINGERS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
let held: T.Object3D | null = null;
function pose(name: HoldName, now: boolean): Record<string, number[]> {
  if (keepsOld(size, name)) now = false;
  every.forEach((b, i) => b.quaternion.copy(still[i])); held?.removeFromParent(); held = null; mixer.update(0);
  arm.hold(V(-0.24, 1.25, 0.44), name === 'relaxed' ? handFrame(V(0, 0.2, 1), V(0, -1, 0.2)) : handFrame(V(0, 1, 0.1), V(0.25, 0.1, 1)));
  const got = handPose(size, name); if (now) bones.forEach((b, i) => b.quaternion.copy(got.turns[i])); else if (name === 'thumb') arm.thumbOut(1); else arm.curl(OLD[name]);
  model.updateMatrixWorld(true); const thing = got.thing, out: Record<string, number[]> = {}; if (!thing) return out;
  // Before, everything was put at Jim's own fist, whoever's hand it was in.
  const at = now ? thing.middle : V(thing.middle.x, 0.088, 0.034), move = thing.middle.clone().sub(at), seen = SEEN[name]!(); held = new T.Group(); held.add(seen); held.matrixAutoUpdate = false; held.matrix.makeBasis(axes.side, axes.along, axes.out).setPosition(V().addScaledVector(axes.side, at.x).addScaledVector(axes.along, at.y).addScaledVector(axes.out, at.z)); held.traverse((o) => { o.castShadow = o.receiveShadow = true; }); hand.add(held); hand.updateMatrixWorld(true);
  const p = V(), far = new Map(FINGERS.map((f) => [f, [] as number[]]));
  for (const s of skins) { if (/_Kit/.test(s.name)) continue; const { skinIndex, skinWeight } = s.geometry.attributes, which = s.skeleton.bones.map((b) => FINGERS.find((f) => new RegExp(`^${f}[123]R$`).test(b.name)));
    for (let i = 0; i < skinIndex.count; i++) for (let c = 0; c < 4; c++) { const f = which[skinIndex.getComponent(i, c)]; if (f && skinWeight.getComponent(i, c) > 0.5) far.get(f)!.push(thing.far(own(hand.worldToLocal(s.localToWorld(s.getVertexPosition(i, p)))).add(move)) * 1000); } }
  for (const [f, d] of far) { d.sort((a, b) => a - b); out[f] = [Math.round(d[0] * 10) / 10, Math.round(d[Math.floor(d.length * 0.06)] * 10) / 10]; } return out;
}
const VIEWS = [V(1, 0.15, 0.25), V(0.35, 0.45, 1), V(0.3, 0.35, -1)], camera = new T.PerspectiveCamera(20, 1, 0.02, 20);
const api = {
  size: { knuckle: size.knuckle, palm: size.palm, thick: size.fingers.map((f) => f.thick), thumb: size.thumb.thick },
  sheet(px: number, holds: HoldName[] = HOLDS) {
    const c = document.createElement('canvas'), gap = 4, rows = VIEWS.length * 2; c.width = holds.length * (px + gap); c.height = 24 + rows * (px + gap); const g = c.getContext('2d')!, facts: Record<string, unknown> = {}; g.fillStyle = '#20262a'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '15px sans-serif'; renderer.setPixelRatio(1); renderer.setSize(px, px);
    holds.forEach((name, x) => { g.fillText(name, x * (px + gap) + 6, 17); for (const now of [false, true]) { facts[`${name} ${now ? 'new' : 'old'}`] = pose(name, now); const middle = hand.localToWorld(V().addScaledVector(axes.along, size.knuckle * 1.05).addScaledVector(axes.out, size.palm + 0.012).addScaledVector(axes.side, 0.01)); sun.target.position.copy(middle); sun.position.copy(middle).add(V(0.9, 2, 1.2));
      VIEWS.forEach((w, v) => { const way = V().addScaledVector(axes.side, w.x).addScaledVector(axes.along, w.y).addScaledVector(axes.out, w.z).normalize().applyQuaternion(hand.getWorldQuaternion(new T.Quaternion())); camera.up.copy(V(0, 1, 0)); if (Math.abs(way.y) > 0.9) camera.up.copy(axes.along).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion())); camera.position.copy(middle).addScaledVector(way, 0.82 * (size.knuckle / 0.092) ** 0.8); camera.lookAt(middle); renderer.render(scene, camera); g.drawImage(renderer.domElement, x * (px + gap), 24 + (v * 2 + (now ? 1 : 0)) * (px + gap)); }); } });
    return { url: c.toDataURL('image/jpeg', 0.9), facts };
  },
};
(window as unknown as { H: typeof api }).H = api;
