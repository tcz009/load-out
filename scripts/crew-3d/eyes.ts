/** Developer page, never shipped: one person's face close up, as the game draws it, with the eyes put where they are asked. eyes.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeMojoCrew } from '../../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewSkinId } from '../../src/render/crew-skin';
import * as aim from '../../src/render/eye-aim';
import { JimV3, loadJimV3, type JimPerformance } from '../../src/render/jim-v3';
import { CREW_KITS } from '../../src/game/progression';

const query = new URLSearchParams(location.search), who = query.get('who') ?? 'jim', V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); aim.NEW_EYES.on = query.has('new');
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; document.body.append(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(16, 1, 0.05, 60), sun = new T.DirectionalLight(0xffeed1, 2.6), sky = new T.HemisphereLight(0xe1f0ff, 0x89896c, 2); scene.background = new T.Color(0xb3ccdc); scene.add(sky, sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.004;
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let root: T.Object3D, head: T.Object3D, build: aim.EyeBuild, step: (dt: number) => void, put: (l: T.Vector2, r: T.Vector2, down: number) => void, face: (k: string, v: number) => void;
const middle = V(), ahead = new T.Quaternion();
if (who === 'jim') {
  const jim = new JimV3((await loadJimV3())!, CREW_KITS[0], false, 0), j = jim as unknown as Any; jim.root.scale.setScalar(1); root = jim.root; build = aim.JIM_EYES; j.gaze.wait = 1e9;
  const still: JimPerformance = { talking: false, reaction: 'idle' as never, reactionGeneration: 0, jaw: 0, narrow: 0, wide: 0, blink: 0, browRaise: 0, headPitch: 0, headYaw: 0, headRoll: 0, gazeYaw: 0, gazePitch: 0 };
  root.updateMatrixWorld(true); head = root.getObjectByName('head')!; ahead.setFromRotationMatrix(head.matrixWorld); middle.set(0, 1.5264, 0.15).applyMatrix4(head.matrixWorld.clone().invert());
  step = (dt) => jim.update(dt, still); face = (k, v) => j.morph(k, v, k === 'lookDown' ? -1 : 0);
  put = (l, r, down) => { const e = new T.Euler(); j.eyes.forEach((eye: Any, i: number) => eye.bone.quaternion.setFromEuler(e.set(-l.y, i ? r.x : l.x, 0, 'YXZ')).multiply(eye.rest)); face('lookDown', down); j.studio.ahead.value.set(0, 0, 1).applyEuler(e.set(-l.y * 0.6, (l.x + r.x) * 0.3, 0, 'XYZ')).applyQuaternion(head.getWorldQuaternion(new T.Quaternion())); };
} else {
  const actor = makeMojoCrew('crew', 1).actors[0]; scene.add(actor.root); actor.pose(0, false, 0, 0); const skin = new CrewSkin(actor, readCrewTemplate(await new GLTFLoader().loadAsync('/' + CREW_SKINS[who as CrewSkinId]))), s = skin as unknown as Any;
  s.lookGoal = s.lookYaw = 0; s.lookWait = s.dart = s.nextBlink = 1e9; s.aim.set(0, 0); s.idle.time = 0; root = actor.root; head = s.head; build = s.made ?? { inward: [0, 0], half: 0.03 }; step = (dt) => { actor.pose(0, false, 0, 0); skin.update(dt); }; face = (k, v) => skin.morph(k, v);
  let mesh: T.SkinnedMesh | undefined; root.traverse((o) => { if (o instanceof T.SkinnedMesh && o.morphTargetDictionary?.blink !== undefined && !/_Far/.test(o.name + o.parent?.name)) mesh ??= o; }); const m = mesh!, inv = m.skeleton.boneInverses[m.skeleton.bones.indexOf(head as T.Bone)]; ahead.setFromRotationMatrix(inv).invert();
  const at = m.geometry.getAttribute('position'), b = m.geometry.morphAttributes.position![m.morphTargetDictionary!.blink]; let y = 0, n = 0; for (let k = 0; k < at.count; k++) if (Math.hypot(b.getX(k), b.getY(k), b.getZ(k)) > 0.004) { y += at.getY(k); n++; } middle.set(0, y / n - 0.012, 0.11).applyMatrix4(inv);
  put = (l, r, down) => { if (s.eyes.slide) { s.eyes.slide.value[0].copy(l); s.eyes.slide.value[1].copy(r); } else s.eyes.gaze.value.copy(l); if (aim.NEW_EYES.on && down) face(down > 0 ? 'blink' : 'eyeWide', Math.abs(down) * 0.3); };
}
if (!root.parent) scene.add(root); step(0); for (let i = 0; i < 30; i++) step(1 / 60);
export interface Shot { side?: number; up?: number; keen?: number; yaw?: number; tall?: number; shapes?: Record<string, number> }
const l = new T.Vector2(), r = new T.Vector2();
/** Draws one face. yaw goes round to their left. The camera is square on to the face, whichever way it points. */
function shot(k: Shot, w: number, h: number): void {
  step(0); root.updateWorldMatrix(true, true); aim.aimEyes(build, { side: k.side ?? 0, up: k.up ?? 0, keen: k.keen ?? 0, away: 2.5 }, l, r);
  for (const [n, v] of Object.entries(k.shapes ?? {})) face(n, v); put(l, r, who === 'jim' ? -l.y / 0.35 : (-l.y / build.half) * 1.3); root.updateWorldMatrix(true, true);
  const at = head.localToWorld(middle.clone()), turn = head.getWorldQuaternion(new T.Quaternion()).multiply(ahead.clone().invert()), d = (k.tall ?? 0.3) / 2 / Math.tan((camera.fov * Math.PI) / 360), a = ((k.yaw ?? 0) * Math.PI) / 180;
  camera.aspect = w / h; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0).applyQuaternion(turn); camera.position.copy(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(d).applyQuaternion(turn).add(at)); camera.lookAt(at);
  sun.position.set(at.x + 3, at.y + 6, at.z + 5); sun.target.position.copy(at); Object.assign(sun.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.setPixelRatio(1); renderer.setSize(w, h); renderer.render(scene, camera);
  for (const n of Object.keys(k.shapes ?? {})) face(n, 0); if (who !== 'jim') { face('blink', 0); face('eyeWide', 0); }
}
Object.assign(window, { EYES: { shot, inward: build.inward, canvas: renderer.domElement } });
