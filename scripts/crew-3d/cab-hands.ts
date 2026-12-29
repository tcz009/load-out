/** Developer page, never shipped: closes a crew model's hands round a bar and shows them. cab-hands.mjs works it. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { JimArm, handFrame } from '../../src/render/jim-arm';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(devicePixelRatio); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; document.body.append(renderer.domElement);
const scene = new T.Scene(); scene.background = new T.Color(0xb3ccdc); const sun = new T.DirectionalLight(0xffeed1, 2.6); sun.position.set(3, 6, 5); scene.add(sun, new T.HemisphereLight(0xe1f0ff, 0x89896c, 2));
const gltf = await new GLTFLoader().loadAsync(new URLSearchParams(location.search).get('glb')!), model = gltf.scene; scene.add(model); model.updateMatrixWorld(true);
const box = new T.Box3().setFromObject(model); const found: string[] = []; model.traverse((o) => { if (o instanceof T.Mesh) { found.push(o.name); if (/Far/.test(o.name) || /Far/.test(o.parent?.name ?? '')) o.visible = false; } });
const chest = model.getObjectByName('upper_arm.L') ?? model.getObjectByName('upper_armL'), high = chest!.getWorldPosition(V()).y;
const bar = new T.Mesh(new T.TorusGeometry(0.17, 0.014, 12, 48), new T.MeshStandardMaterial({ color: 0x202326, roughness: 0.8 })); bar.rotation.x = Math.PI / 2; bar.position.set(0, high - 0.33, 0.36); scene.add(bar);
for (const [s, m] of [['L', 1], ['R', -1]] as const) { const arm = new JimArm(model, s); arm.curl(1); model.updateMatrixWorld(true); const at = bar.position.clone().add(V(0.17 * m, 0, 0)); arm.hold(model.worldToLocal(at), handFrame(V(0, 0, 1), V(-0.6 * m, -0.8, 0))); model.updateMatrixWorld(true); }
const w = innerWidth / 3; renderer.setScissorTest(true);
model.traverse((o) => { if (o instanceof T.SkinnedMesh) o.frustumCulled = false; });
for (const [i, eye] of [V(0, high + 0.12, 0.1), V(0.55, high + 0.05, 0.95), V(-0.1, high - 0.8, 0.9)].entries()) { const c = new T.PerspectiveCamera(i ? 26 : 62, w / innerHeight, i ? 0.02 : 0.12, 20); c.position.copy(eye); c.lookAt(bar.position.clone().add(V(i === 1 ? 0.12 : i ? -0.1 : 0, -0.02, 0.02))); renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight); renderer.render(scene, c); }
(window as unknown as { H: unknown }).H = { info: JSON.stringify({ found, tall: box.max.y - box.min.y, high }) };

/* The arm itself, in the pose it is standing in: shoulder to fingertips, in four parts that bend at the elbow, along the forearm and at the wrist. */
const PARTS = ['upper_arm', 'forearm', 'forearm_twist', 'hand'];
function cut(s: 'L' | 'R') {
  const mesh = model.getObjectByName('Jim_Body') as T.SkinnedMesh, bones = mesh.skeleton.bones, g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, N = g.attributes.normal;
  const part = bones.map((b) => { const n = b.name.replace(/\./g, ''); if (!n.endsWith(s)) return -1; const i = PARTS.findIndex((p) => n === p + s); return i >= 0 ? i : /^(index|middle|ring|pinky|thumb)/.test(n) ? 3 : -1; });
  const map = (mesh.material as T.MeshStandardMaterial).map!, img = map.image as ImageBitmap, c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const cx = c.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, c.width, c.height).data;
  const share = (v: number) => { const w = [0, 0, 0, 0]; let rest = 0; for (let k = 0; k < 4; k++) { const q = SW.getComponent(v, k), p = part[SI.getComponent(v, k)]; if (p >= 0) w[p] += q; else rest += q; } return { w, rest }; };
  const idx = g.index!, keep: number[] = []; for (let t = 0; t < idx.count; t += 3) { const tri = [0, 1, 2].map((k) => idx.getX(t + k)); if (tri.every((v) => share(v).rest < 0.5)) keep.push(...tri); }
  // Vertices that differ only in where they sit on the picture become one again.
  const seen = new Map<string, number>(), pos: number[] = [], nor: number[] = [], col: number[] = [], wei: number[] = [], index: number[] = [], p = V(), n = V(), m = new T.Matrix4(), one = new T.Matrix4(), hits: number[] = [];
  for (const v of keep) {
    p.fromBufferAttribute(P, v); mesh.applyBoneTransform(v, p); p.applyMatrix4(mesh.matrixWorld);
    m.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let k = 0; k < 4; k++) { const q = SW.getComponent(v, k); if (!q) continue; const b = SI.getComponent(v, k); one.multiplyMatrices(bones[b].matrixWorld, mesh.skeleton.boneInverses[b]); for (let e = 0; e < 16; e++) m.elements[e] += one.elements[e] * q; }
    n.fromBufferAttribute(N, v).transformDirection(m.multiply(mesh.bindMatrix));
    const u = Math.min(c.width - 1, Math.max(0, Math.floor(U.getX(v) * c.width))), w = Math.min(c.height - 1, Math.max(0, Math.floor(U.getY(v) * c.height))), o = (w * c.width + u) * 4, key = p.toArray().map((x) => x.toFixed(4)).join() + n.toArray().map((x) => x.toFixed(1)).join();
    let i = seen.get(key); if (i === undefined) { i = pos.length / 3; seen.set(key, i); pos.push(...p.toArray()); nor.push(...n.toArray()); col.push(px[o], px[o + 1], px[o + 2]); hits.push(1); const q = share(v).w, sum = q.reduce((a, b) => a + b, 0); wei.push(...q.map((x) => x / sum)); }
    index.push(i);
  }
  const at = (b: string) => model.getObjectByName(b + s)!.getWorldPosition(V()).toArray(), size = model.getWorldScale(V()).x;
  return { pos, nor, col, wei, index, joints: { shoulder: at('upper_arm'), elbow: at('forearm'), twist: at('forearm_twist'), wrist: at('hand') }, grip: bar.position.clone().add(V(0.17 * (s === 'L' ? 1 : -1), 0, 0)).toArray(), size, fist: new JimArm(model, s).middle(V()).toArray() };
}
const H = (window as unknown as { H: Record<string, unknown> }).H; H.cut = cut;
if (/jim/.test(location.search)) for (const s of ['L', 'R'] as const) { const a = cut(s), J = a.joints, d = (x: number[], y: number[]) => V(...x as [number, number, number]).distanceTo(V(...y as [number, number, number])).toFixed(3); H.info += '\n' + s + JSON.stringify({ verts: a.pos.length / 3, tris: a.index.length / 3, upper: d(J.shoulder, J.elbow), fore: d(J.elbow, J.wrist), hand: d(J.wrist, a.fist), miss: d(a.grip, a.fist), J, maps: Object.keys((model.getObjectByName('Jim_Body') as T.Mesh).material).length }); }
/** How much sky each point sees past the fingers and folds round it: 1 all of it, 0 none. */
function creases(pos: number[], nor: number[], index: number[]) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(); ray.far = 0.035;
  const dirs = [...Array(48).keys()].map((i) => { const y = 1 - (2 * i + 1) / 48, r = Math.sqrt(1 - y * y), f = i * 2.39996; return V(Math.cos(f) * r, y, Math.sin(f) * r); });
  return [...Array(pos.length / 3).keys()].map((i) => { const n = V(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]), o = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).addScaledVector(n, 0.0015); let open = 0, all = 0; for (const d of dirs) { const w = d.dot(n); if (w < 0.1) continue; all += w; ray.set(o, d); const hit = ray.intersectObject(mesh)[0]; open += w * (hit ? hit.distance / ray.far : 1); } return all ? open / all : 1; });
}
/** The left arm as a source file: whole numbers packed into one string. The right one is its mirror. */
H.code = () => {
  const a = cut('L'), v = a.pos.length / 3, own = [...Array(v).keys()], top = (i: number): number => own[i] === i ? i : (own[i] = top(own[i])), spot = new Map<string, number>();
  // Skin, sleeve and watch are separate shells; the skin is the biggest, the sleeve hangs from the upper arm.
  for (let i = 0; i < v; i++) { const k = a.pos.slice(i * 3, i * 3 + 3).map((x) => x.toFixed(3)).join(), j = spot.get(k); if (j === undefined) spot.set(k, i); else own[top(i)] = top(j); }
  for (let t = 0; t < a.index.length; t += 3) { own[top(a.index[t])] = top(a.index[t + 1]); own[top(a.index[t + 1])] = top(a.index[t + 2]); }
  const many = new Map<number, number>(); for (let i = 0; i < v; i++) many.set(top(i), (many.get(top(i)) ?? 0) + 1); const skin = [...many].sort((x, y) => y[1] - x[1])[0][0];
  const kind = (i: number) => top(i) === skin ? 0 : a.wei[i * 4] > 0.5 ? 1 : 2, all = [...Array(a.index.length / 3).keys()].map((t) => a.index.slice(t * 3, t * 3 + 3)).sort((x, y) => kind(x[0]) - kind(y[0]));
  const S0 = V(...a.joints.shoulder as [number, number, number]), down = V(...a.joints.elbow as [number, number, number]).sub(S0), long = down.lengthSq(), along = (i: number) => V(a.pos[i * 3], a.pos[i * 3 + 1], a.pos[i * 3 + 2]).sub(S0).dot(down) / long;
  // Arm that is well up inside the sleeve is left out, or it comes through the cloth when he bends.
  let cuff = 0; for (let i = 0; i < v; i++) if (kind(i) === 1) cuff = Math.max(cuff, along(i)); const tris = all.filter((t) => kind(t[0]) || t.some((i) => along(i) > cuff - 0.28)); a.index = tris.flat();
  // Where the arm was cut from his chest the edge is ragged: it is drawn together inside the shoulder, where the body hides it.
  const spots = [...Array(v).keys()].map((i) => spot.get(a.pos.slice(i * 3, i * 3 + 3).map((x) => x.toFixed(3)).join())!), sides = new Map<string, number>(), loose = new Set<number>();
  for (const t of tris) for (let k = 0; k < 3; k++) { const e = [spots[t[k]], spots[t[(k + 1) % 3]]].sort((x, y) => x - y).join(); sides.set(e, (sides.get(e) ?? 0) + 1); }
  for (const [e, n] of sides) if (n === 1) for (const i of e.split(',').map(Number)) if (kind(i) === 1 && along(i) < 0.55) loose.add(i);
  for (let i = 0; i < v; i++) if (loose.has(spots[i])) { a.pos.splice(i * 3, 3, S0.x - 0.07, S0.y + 0.01, S0.z); a.wei.splice(i * 4, 4, 1, 0, 0, 0); }
  const until = (k: number) => tris.filter((t) => kind(t[0]) <= k).length * 3, isCloth = [...Array(v).keys()].map((i) => kind(i) === 1);
  const STEP = 20000, shade = creases(a.pos, a.nor, a.index), bytes = new Uint8Array(v * 16 + a.index.length * 2), d = new DataView(bytes.buffer); let o = 0;
  for (const x of a.pos) { d.setInt16(o, Math.round(x * STEP), true); o += 2; } for (const i of a.index) { d.setUint16(o, i, true); o += 2; }
  for (const x of a.nor) d.setInt8(o++, Math.round(x * 127)); a.col.forEach((x, i) => d.setUint8(o++, isCloth[Math.floor(i / 3)] ? 0 : Math.max(1, x * (1 - (1 - shade[Math.floor(i / 3)]) * a.wei[Math.floor(i / 3) * 4 + 3] * [0.42, 0.62, 0.7][i % 3]))));
  for (let i = 0; i < v; i++) { const w = a.wei.slice(i * 4, i * 4 + 4).map((x) => Math.round(x * 255)), most = w.indexOf(Math.max(...w)); w[most] += 255 - w.reduce((x, y) => x + y, 0); for (const x of w) d.setUint8(o++, x); }
  let s = ''; for (const b of bytes) s += String.fromCharCode(b); const r = (x: number[]) => '[' + x.map((n) => +n.toFixed(4)).join(',') + ']';
  return `/** Jim's own left arm, closed round a wheel rim: made by scripts/crew-3d/cab-hands.mjs, never edited by hand. */\nexport const DRIVER_ARM={vertices:${v},indices:${a.index.length},/** Triangles run skin, sleeve, watch. */skin:${until(0)},sleeve:${until(1)},step:${STEP},shoulder:${r(a.joints.shoulder)},elbow:${r(a.joints.elbow)},twist:${r(a.joints.twist)},wrist:${r(a.joints.wrist)},grip:${r(a.grip)},\n bytes:'${btoa(s)}'} as const;\n`;
};
{ // Close up, for looking at, and where the hands sit on his picture.
  const mesh = model.getObjectByName('Jim_Body') as T.SkinnedMesh | undefined; if (mesh) { const mat = mesh.material as T.MeshStandardMaterial, U = mesh.geometry.attributes.uv, SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight, b = new T.Box2(), cells = new Map<string, number>();
    for (let i = 0; i < U.count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const n = mesh.skeleton.bones[SI.getComponent(i, k)].name; if (/^(hand|index|middle|ring|pinky|thumb|forearm).*L$/.test(n)) w += SW.getComponent(i, k); } if (w > 0.5) { b.expandByPoint(new T.Vector2(U.getX(i), U.getY(i))); const c = `${Math.floor(U.getX(i) * 8)},${Math.floor(U.getY(i) * 8)}`; cells.set(c, (cells.get(c) ?? 0) + 1); } }
    H.info += `\nuv ${JSON.stringify(b)} cells ${JSON.stringify([...cells])} map ${(mat.map!.image as ImageBitmap).width} normal ${(mat.normalMap?.image as ImageBitmap | undefined)?.width}`; }
  H.close = () => { renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); const c = new T.PerspectiveCamera(24, innerWidth / innerHeight, 0.02, 20); c.position.set(0.02, high + 0.1, 0.1); c.lookAt(bar.position.clone().add(V(0.15, 0, 0))); renderer.render(scene, c); };
}
