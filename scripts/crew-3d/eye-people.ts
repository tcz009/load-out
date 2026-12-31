/** Everybody's finished model, opened without its pictures, and where their eyes are. Used by the eye test and by eyes.ts. */
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREW_SKINS, readCrewTemplate, type CrewSkinId, type CrewTemplate } from '../../src/render/crew-skin';
import { JIM_V3_FILENAME } from '../../src/render/jim-v3';
import { drawEye, readEye, type EyeAt, type EyePose, type EyeSeen } from './eye-measure';

export type Person = CrewSkinId | 'jim';
export const PEOPLE: readonly Person[] = ['jim', 'terry', 'maya', 'lee', 'sam', 'dj', 'rosa', 'rigger', 'colin', 'jake', 'medic', 'sound'];
const root = new URL('../../', import.meta.url), read = (path: string) => readFileSync(new URL(path, root));

/** Node cannot decode the pictures, and nothing here needs them. */
export function withoutPictures(b: Buffer): ArrayBuffer {
  const n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n).toString()); delete g.images; delete g.textures; delete g.samplers;
  for (const m of g.materials) { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; delete m.pbrMetallicRoughness?.baseColorTexture; delete m.pbrMetallicRoughness?.metallicRoughnessTexture; }
  let json = Buffer.from(JSON.stringify(g)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]); const rest = b.subarray(20 + n), head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + json.length + rest.length, 8); head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return new Uint8Array(Buffer.concat([head, json, rest])).buffer as ArrayBuffer;
}

export interface Eyes { name: Person; model: T.Object3D; face: T.SkinnedMesh; eyes: [EyeAt, EyeAt]; kind: 'ball' | 'drawn' | 'painted'; /** For dressing somebody in the game's own code. Not Jim. */ template?: CrewTemplate; balls?: [T.Object3D, T.Object3D]; turned?: [T.Quaternion, T.Quaternion] }
/** Jim's own eye: middle and size of the ball (sculpt.py), and the size of his opening. */
export const JIM_BALL = { x: 0.0505, y: 1.5264, z: 0.1175, radius: 0.0365, half: [0.0275, 0.0215] as [number, number] };

export async function openEyes(name: Person): Promise<Eyes> {
  (globalThis as { self?: unknown }).self ??= globalThis;
  const file = read(name === 'jim' ? `public/assets/models/gaffer/${JIM_V3_FILENAME}` : `public/${CREW_SKINS[name]}`), gltf = await new GLTFLoader().parseAsync(withoutPictures(file), ''), model = gltf.scene, template = name === 'jim' ? undefined : readCrewTemplate(gltf);
  let face!: T.SkinnedMesh; model.traverse((o) => { if (o instanceof T.SkinnedMesh && o.morphTargetDictionary?.blink !== undefined && (name === 'jim' ? o.material.name === 'Jim_Face' : /_Head$/.test(o.material.name) && !/_Far/.test(o.name + o.parent?.name))) face ??= o; });
  if (name === 'jim') {
    const e = (s: number): EyeAt => ({ iris: [s * JIM_BALL.x, JIM_BALL.y], at: [s * JIM_BALL.x, JIM_BALL.y], half: JIM_BALL.half, radius: 0.0187 }), balls = ['eyeL', 'eyeR'].map((n) => model.getObjectByName(n)!) as [T.Object3D, T.Object3D];
    return { name, model, face, eyes: [e(1), e(-1)], kind: 'ball', balls, turned: balls.map((b) => b.quaternion.clone()) as [T.Quaternion, T.Quaternion] };
  }
  const live = (face.material as T.Material).userData.live as { eyes?: number[][]; iris?: number[] } | undefined;
  if (live?.eyes) return { name, model, face, template, kind: 'drawn', eyes: live.eyes.map((e) => ({ iris: [e[0], e[1]], at: [e[2], e[3]], half: [e[4], e[5]], radius: live.iris![0] })) as [EyeAt, EyeAt] };
  // Painted eyes are not written in the model. Their lids are, folded over each eye, so they give the size and place of the settings file's own numbers.
  const c = JSON.parse(read(`scripts/crew-3d/${name}.json`).toString()) as { eyes: { at: number[]; half: number[]; iris: number[] }[]; iris: { radius: number }; lid?: { wide?: number } }, at = face.geometry.getAttribute('position'), move = face.geometry.morphAttributes.position![face.morphTargetDictionary!.blink];
  const inner = [Infinity, -Infinity], low = [Infinity, Infinity]; for (let i = 0; i < at.count; i++) if (Math.hypot(move.getX(i), move.getY(i), move.getZ(i)) > 0.0015) { const x = at.getX(i), k = x > 0 ? 0 : 1; inner[k] = k ? Math.max(inner[1], x) : Math.min(inner[0], x); low[k] = Math.min(low[k], at.getY(i)); }
  const wide = c.lid?.wide ?? 1.04, edge = c.eyes.map((e) => Math.abs(e.at[0]) - e.half[0] * wide), scale = (inner[0] - inner[1]) / (edge[0] + edge[1]);
  return { name, model, face, template, kind: 'painted', eyes: c.eyes.map((e, i) => { const y = low[i] - 0.0015 * scale; return { iris: [e.iris[0] * scale, y + (e.iris[1] - e.at[1]) * scale], at: [e.at[0] * scale, y], half: [e.half[0] * scale, e.half[1] * scale], radius: c.iris.radius * scale }; }) as [EyeAt, EyeAt] };
}

/** Sheet place of the white of Jim's eyes and of his irises (sculpt.py R_LID and R_EYE). */
const JIM_WHITE = [686 / 1024, 796 / 1024];
const UV = new T.Vector2(), LOOK = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion();
/** Both eyes, his or her own left first, seen from `camera`. */
export function see(p: Eyes, camera: T.Vector3, pose: EyePose = {}): [EyeSeen, EyeSeen] {
  const shapes = p.face.morphTargetDictionary!; p.model.traverse((o) => { if (o instanceof T.SkinnedMesh && o.morphTargetInfluences) for (const [k, i] of Object.entries(o.morphTargetDictionary!)) o.morphTargetInfluences[i] = pose.shapes?.[k] ?? 0; });
  p.balls?.forEach((b, i) => { const t = pose.turn?.[i]; b.quaternion.copy(p.turned![i]); if (t) b.quaternion.premultiply(Q.setFromEuler(E.set(t.y, t.x, 0, 'YXZ'))); });
  const at = p.face.geometry.getAttribute('position'), blink = p.face.geometry.morphAttributes.position![shapes.blink], joints = p.face.geometry.getAttribute('skinIndex'), weights = p.face.geometry.getAttribute('skinWeight'), uv = p.face.geometry.getAttribute('uv'), rolls = (i: number) => Math.hypot(blink.getX(i), blink.getY(i), blink.getZ(i)) > 0.0012;
  const ball = p.balls?.map((b) => p.face.skeleton.bones.indexOf(b as T.Bone)) ?? [];
  return p.eyes.map((e, k) => {
    const slide = pose.slide?.[k] ?? new T.Vector2(), s = Math.sign(e.at[0]), middle = new T.Vector3(e.at[0], e.at[1], p.kind === 'ball' ? JIM_BALL.z + JIM_BALL.radius * 0.93 : front(p, e.at));
    const reach = e.half[0] * 1.7, seen = drawEye(p.model, middle, e.half[0], camera, (mesh, a, b, c, rest, look) => {
      if (mesh.material !== p.face.material) return 0;
      if (p.kind === 'ball') { if (ball.includes(joints.getX(a)) && weights.getX(a) > 0.5) return 2; UV.fromBufferAttribute(uv as T.BufferAttribute, a); if (UV.x > JIM_WHITE[0] && UV.x < JIM_WHITE[1] && UV.y > 868 / 1024) return UV.y > (868 + 152 * (100 / 152 + 0.02)) / 1024 ? 1 : 3; return 0; }
      if (rolls(a) || rolls(b) || rolls(c)) return 3;
      const u = (rest.x - e.at[0]) / e.half[0], v = (rest.y - e.at[1]) / e.half[1]; if (Math.hypot(u, v) > 0.93) return 0;
      let x = rest.x - e.iris[0] - slide.x, y = rest.y - e.iris[1] - slide.y; if (p.kind === 'drawn') { LOOK.copy(look); x -= (LOOK.x / Math.max(LOOK.z, 0.4)) * e.radius * 0.2; y -= (LOOK.y / Math.max(LOOK.z, 0.4)) * e.radius * 0.2; }
      return Math.hypot(x, y) < e.radius ? 2 : 1;
    });
    // From in front, his left eye is on the right of the picture and his nose is to its left.
    return readEye(seen, s < 0, e.radius, reach);
  }) as [EyeSeen, EyeSeen];
}
const fronts = new Map<string, number>();
/** How far forward the face is at an eye. */
function front(p: Eyes, at: [number, number]): number {
  const key = `${p.name}${at[0]}`; let z = fronts.get(key); if (z !== undefined) return z; z = 0; const g = p.face.geometry.getAttribute('position');
  for (let i = 0; i < g.count; i++) if (Math.hypot(g.getX(i) - at[0], g.getY(i) - at[1]) < 0.008) z = Math.max(z, g.getZ(i)); fronts.set(key, z); return z;
}
/** Between the eyes: where somebody would look them in the face. */
export const between = (p: Eyes): T.Vector3 => new T.Vector3((p.eyes[0].at[0] + p.eyes[1].at[0]) / 2, (p.eyes[0].at[1] + p.eyes[1].at[1]) / 2, p.kind === 'ball' ? JIM_BALL.z + JIM_BALL.radius : front(p, p.eyes[0].at));
/** A camera so many metres away, so many degrees round to their own left. */
export const cameraAt = (p: Eyes, far: number, round = 0, up = 0): T.Vector3 => { const r = (round * Math.PI) / 180, q = (up * Math.PI) / 180; return between(p).add(new T.Vector3(Math.sin(r) * Math.cos(q), Math.sin(q), Math.cos(r) * Math.cos(q)).multiplyScalar(far)); };
