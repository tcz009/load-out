/**
 * Bakes src/render/jim-gait-data.ts from a real recorded walk. Offline only: the game never loads the recording.
 *   npx tsx scripts/bake-jim-gait.ts <Neutral_FW_skeleton.glb>
 * Source: "The 100STYLE Dataset - Ian Mason" (CC BY 4.0), Neutral forward walk, GLB packaging by CodePawl.
 * Changes made: four straight strides and one stop cut out, time-normalised, reduced to how far each part of the
 * body moves away from its own average, measured in leg lengths and turns. No skeleton or pose is copied.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

Object.assign(globalThis, { self: globalThis });
const source = process.argv[2];
if (!source) throw new Error('Give the path of Neutral_FW_skeleton.glb');
const file = readFileSync(source);
const gltf = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer as ArrayBuffer, '');
const root = gltf.scene, mixer = new THREE.AnimationMixer(root);
mixer.clipAction(gltf.animations[0]).play();

const FPS = 60;
/** Left heel landing to the next one, in recorded frames: the straightest, steadiest strides in the take. */
const STRIDES = [[253, 329], [495, 572], [663, 743], [840, 921]] as const;
/** A real stop: right boot lands, left closes beside it, and the weight settles until he is still. */
const STOP = { lands: 5539, closes: 5567, still: 5594 };
const BODY = ['Hips', 'Chest', 'Chest4', 'Neck', 'Head', 'LeftCollar', 'RightCollar', 'LeftShoulder', 'RightShoulder', 'LeftElbow', 'RightElbow', 'LeftWrist', 'RightWrist'];
const PER_STRIDE = 32, FOOT = 64, STOP_SAMPLES = 40;
const UP = new THREE.Vector3(0, 1, 0);

const node = (name: string) => root.getObjectByName(name)!;
const at = (frame: number) => { mixer.setTime(frame / FPS); root.updateMatrixWorld(true); };
const place = (name: string) => node(name).getWorldPosition(new THREE.Vector3());
const facing = (name: string, heading: number) => node(name).getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -heading));
const LEG = node('LeftKnee').position.length() + node('LeftAnkle').position.length();

function heading(frame: number): number {
  at(frame - 40); const a = place('Hips'); at(frame + 40); const b = place('Hips');
  return Math.atan2(b.x - a.x, b.z - a.z);
}
function mean(list: THREE.Quaternion[]): THREE.Quaternion {
  const sum = new THREE.Vector4(0, 0, 0, 0);
  for (const q of list) { const s = q.dot(list[0]) < 0 ? -1 : 1; sum.x += q.x * s; sum.y += q.y * s; sum.z += q.z * s; sum.w += q.w * s; }
  return new THREE.Quaternion(sum.x, sum.y, sum.z, sum.w).normalize();
}
function turnVector(q: THREE.Quaternion): [number, number, number] {
  const s = q.w < 0 ? -1 : 1, w = Math.min(1, q.w * s), angle = 2 * Math.acos(w), k = angle < 1e-6 ? 2 : angle / Math.sin(angle / 2);
  return [q.x * s * k, q.y * s * k, q.z * s * k];
}
/** Take out drift so that a stride begins and ends in the same place. */
function level(v: number[]): number[] { const n = v.length - 1; return v.map((x, i) => x - (v[n] - v[0]) * (i / n)); }

// --- Body: four strides, each closed onto the average landing pose, so they can follow one another in any order.
interface Sample { hips: number[]; turns: THREE.Quaternion[] }
const strides = STRIDES.map(([a, b]): Sample[] => {
  const h0 = heading(a), dh = Math.atan2(Math.sin(heading(b) - h0), Math.cos(heading(b) - h0));
  at(a); const from = place('Hips'); at(b); const to = place('Hips');
  const line = Math.atan2(to.x - from.x, to.z - from.z), length = Math.hypot(to.x - from.x, to.z - from.z);
  const out = Array.from({ length: PER_STRIDE + 1 }, (_, i): Sample => {
    const t = i / PER_STRIDE; at(a + (b - a) * t);
    const p = place('Hips').sub(from), h = h0 + dh * t;
    return { hips: [p.x * Math.cos(line) - p.z * Math.sin(line), p.y + from.y, p.x * Math.sin(line) + p.z * Math.cos(line) - length * t], turns: BODY.map((name) => facing(name, h)) };
  });
  for (const k of [0, 1, 2]) level(out.map((s) => s.hips[k])).forEach((v, i) => { out[i].hips[k] = v; });
  const middle = out.reduce((s, x) => s + x.hips[0], 0) / out.length;
  for (const s of out) s.hips[0] -= middle;
  return out;
});
const average = Array.from({ length: PER_STRIDE + 1 }, (_, i): Sample => ({
  hips: [0, 1, 2].map((k) => strides.reduce((s, x) => s + x[i].hips[k], 0) / strides.length),
  turns: BODY.map((_, b) => mean(strides.map((x) => x[i].turns[b]))),
}));
BODY.forEach((_, b) => { // the average itself must loop: share out what is left over
  const over = average[0].turns[b].clone().multiply(average[PER_STRIDE].turns[b].clone().invert());
  average.forEach((s, i) => s.turns[b].premultiply(new THREE.Quaternion().slerp(over, i / PER_STRIDE)));
});
const centre = BODY.map((_, b) => mean(average.slice(0, PER_STRIDE).map((s) => s.turns[b])));
const hipCentre = [0, 1, 2].map((k) => average.slice(0, PER_STRIDE).reduce((s, x) => s + x.hips[k], 0) / PER_STRIDE);
const rough: number[] = [];
strides.forEach((stride) => {
  for (let i = 0; i < PER_STRIDE; i += 1) {
    const own = Math.sin(Math.PI * i / PER_STRIDE) ** 2; // his own quirks of this stride, none at the join
    const s = stride[i], m = average[i];
    for (const k of [0, 1, 2]) rough.push((m.hips[k] + (s.hips[k] - m.hips[k]) * own - hipCentre[k]) / LEG);
    BODY.forEach((_, b) => rough.push(...turnVector(m.turns[b].clone().slerp(s.turns[b], own).multiply(centre[b].clone().invert()))));
  }
});

// A light smoothing over the whole loop takes the capture's own shake out.
const ROW = 3 + BODY.length * 3, near = (i: number) => rough[(i + rough.length) % rough.length];
const body = rough.map((v, i) => (near(i - ROW) + 2 * v + near(i + ROW)) / 4);

// --- Boots: one cycle from landing to landing, both boots and all strides averaged.
const cycles: number[][][] = [];
let reach = 0, ahead = 0, count = 0;
for (const [a, b] of STRIDES) for (const side of ['Left', 'Right'] as const) {
  const shift = side === 'Left' ? 0 : 0.5, n = b - a, h = heading(a + n * (0.5 + shift)), mirror = side === 'Left' ? 1 : -1;
  const frame = (t: number) => a + n * (t + shift);
  const read = (t: number) => {
    at(frame(t));
    const angles = (name: string) => new THREE.Euler().setFromQuaternion(facing(name, h), 'YXZ');
    const p = place(`${side}Ankle`), foot = angles(`${side}Ankle`), toe = angles(`${side}Toe`), hips = place('Hips');
    const along = (v: THREE.Vector3) => v.x * Math.sin(h) + v.z * Math.cos(h);
    return { v: [foot.x, foot.y * mirror, foot.z * mirror, toe.x, along(p), p.y], hips: along(hips) };
  };
  const flat = read(0.27), start = read(0), end = read(1), length = end.v[4] - start.v[4];
  reach += length; count += 1;
  cycles.push(Array.from({ length: FOOT + 1 }, (_, i) => {
    const t = i / FOOT, s = read(t);
    ahead += (s.hips - flat.v[4] - (t - 0.25) * length) / (FOOT + 1);
    return s.v.map((x, k) => { const own = k === 4 || k === 5 ? (x - flat.v[k]) / LEG : x - flat.v[k]; return own - (k === 4 ? 0 : (end.v[k] - start.v[k]) * (t - 0.27)); });
  }));
}
const foot: number[] = [];
for (let i = 0; i <= FOOT; i += 1) for (let k = 0; k < 6; k += 1) foot.push(cycles.reduce((s, c) => s + c[i][k], 0) / cycles.length);

// --- The stop: the same measurements, away from the pose he finally stands in, plus how his weight arrives.
const stop: number[] = [], arrive: number[] = [];
{
  const beat = STOP.closes - STOP.lands, h = heading(STOP.lands - 45), end = STOP.still;
  at(end); const rest = BODY.map((name) => facing(name, h)), restHips = place('Hips');
  const fwd = (v: THREE.Vector3) => v.x * Math.sin(h) + v.z * Math.cos(h), side = (v: THREE.Vector3) => v.x * Math.cos(h) - v.z * Math.sin(h);
  for (let i = 0; i < STOP_SAMPLES; i += 1) {
    const t = i / (STOP_SAMPLES - 1), f = STOP.lands - beat * 0.25 + (end - STOP.lands + beat * 0.25) * t; at(f);
    const p = place('Hips'), fade = 1 - Math.max(0, (t - 0.8) / 0.2) ** 2 * (3 - 2 * Math.max(0, (t - 0.8) / 0.2));
    stop.push((side(p) - side(restHips)) * fade / LEG, (p.y - restHips.y) * fade / LEG, 0);
    BODY.forEach((name, b) => stop.push(...turnVector(facing(name, h).multiply(rest[b].clone().invert())).map((x) => x * fade)));
    arrive.push((fwd(restHips) - fwd(p)) / LEG);
  }
  console.log('stop beat', beat, 'span in steps', ((end - STOP.lands) / beat).toFixed(3), 'arrive', arrive.map((x) => x.toFixed(3)).join(' '));
}

const TURN_SCALE = 8192, PLACE_SCALE = 32768;
const pack = (values: number[], scale: (i: number) => number) => {
  const out = new Int16Array(values.length);
  values.forEach((v, i) => { const x = Math.round(v * scale(i)); if (Math.abs(x) > 32767) throw new Error(`out of range ${v}`); out[i] = x; });
  return Buffer.from(out.buffer).toString('base64');
};
const bodyScale = (i: number) => (i % ROW < 3 ? PLACE_SCALE : TURN_SCALE);
const text = `// Generated by scripts/bake-jim-gait.ts. Do not edit by hand.
// Motion adapted from "The 100STYLE Dataset - Ian Mason" (CC BY 4.0, https://www.ianxmason.com/100style/).
/** Parts of the body in each row, after three numbers for the hips' own travel. */
export const GAIT_PARTS = ${JSON.stringify(['hips', 'spine', 'chest', 'neck', 'head', 'clavicleL', 'clavicleR', 'upper_armL', 'upper_armR', 'forearmL', 'forearmR', 'handL', 'handR']).replace(/"/g, "'").replace(/,/g, ', ')} as const;
export const GAIT = {
  strides: ${STRIDES.length}, perStride: ${PER_STRIDE}, footSamples: ${FOOT}, stopSamples: ${STOP_SAMPLES},
  turnScale: ${TURN_SCALE}, placeScale: ${PLACE_SCALE},
  /** Recorded length of two steps, and how far the hips lead the middle of the boots, in leg lengths. */
  stride: ${(reach / count / LEG).toFixed(4)}, ahead: ${(ahead / cycles.length / LEG).toFixed(4)},
  /** The stop runs from this many steps before the last-but-one landing to this many after it. */
  stopFrom: -0.25, stopTo: ${((STOP.still - STOP.lands) / (STOP.closes - STOP.lands)).toFixed(4)},
  body: '${pack(body, bodyScale)}',
  foot: '${pack(foot, (i) => (i % 6 < 4 ? TURN_SCALE : PLACE_SCALE / 2))}',
  stop: '${pack(stop, bodyScale)}',
  arrive: '${pack(arrive, () => PLACE_SCALE / 2)}',
} as const;
`;
writeFileSync(new URL('../src/render/jim-gait-data.ts', import.meta.url), text);
const show = (k: number, f = 57.3) => Array.from({ length: 17 }, (_, i) => (foot[i * 4 * 6 + k] * f).toFixed(f > 1 && k < 4 ? 0 : 3)).join(' ');
console.log('stride', (reach / count).toFixed(3), 'leg', LEG.toFixed(3), 'ahead', (ahead / cycles.length).toFixed(3), 'bytes', text.length);
console.log('foot pitch', show(0)); console.log('foot yaw  ', show(1)); console.log('foot roll ', show(2)); console.log('toe pitch ', show(3)); console.log('along', show(4, 1)); console.log('up', show(5, 1));
const range = (off: number, k: number) => { const v = Array.from({ length: body.length / ROW }, (_, r) => body[r * ROW + off]); return ((Math.max(...v) - Math.min(...v)) * k).toFixed(3); };
console.log('hips travel (legs) x y z', range(0, 1), range(1, 1), range(2, 1)); BODY.forEach((n, b) => console.log(n.padEnd(14), 'pitch', range(3 + b * 3, 57.3), 'yaw', range(4 + b * 3, 57.3), 'roll', range(5 + b * 3, 57.3)));
