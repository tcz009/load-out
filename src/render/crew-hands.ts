import * as THREE from 'three';

/**
 * Hands put right as a crew model is loaded. The files stay as they were approved: only the bones inside a hand, and which
 * finger each bit of skin on it goes with, are corrected here. Nothing on a head is ever touched.
 */
type Row = readonly [across: number, along: number, out: number];
/** `long` and `full`: how much of its length and how much more of its width a finger that came out too long and thin keeps. Thumb side, along the fingers and out of the palm, in metres from the wrist: three joints and the tip. Measured down the middle of each finger of a right hand. */
interface Finger { readonly name: string; readonly joints: readonly [Row, Row, Row]; readonly tip: Row; readonly long: number; readonly full: number }
/** Maya and the medic share a hand whose last three fingers were given bones that lay beside them, so they folded flat instead of closing. */
const LONG_HAND: readonly Finger[] = [
  { name: 'index', joints: [[0.036, 0.075, 0.006], [0.037, 0.12, 0.031], [0.038, 0.145, 0.053]], tip: [0.038, 0.174, 0.07], long: 0.84, full: 1.3 },
  { name: 'middle', joints: [[0.012, 0.088, 0.006], [0.017, 0.147, 0.035], [0.02, 0.184, 0.061]], tip: [0.022, 0.217, 0.079], long: 0.72, full: 1.3 },
  { name: 'ring', joints: [[-0.006, 0.085, 0.006], [-0.001, 0.147, 0.034], [0.002, 0.185, 0.06]], tip: [0.003, 0.217, 0.08], long: 0.68, full: 1.3 },
  { name: 'pinky', joints: [[-0.021, 0.078, 0.008], [-0.017, 0.129, 0.024], [-0.017, 0.16, 0.044]], tip: [-0.015, 0.192, 0.066], long: 0.68, full: 1.3 },
];
const HANDS: Readonly<Record<string, readonly Finger[]>> = { Maya: LONG_HAND, Medic: LONG_HAND };
/** Bands round a wrist with a few points thrown out to the clothes beside it, and each bit going with a different bone: back round the wrist, and with the end of the forearm, whole. */
const BANDS = ['DJ_Kit'];

/** A little more round the middle joint, or a thin finger pinches flat there when it is shut. */
const KNUCKLE = 0.28;
const clamp01 = (t: number) => THREE.MathUtils.clamp(t, 0, 1), step = (a: number, b: number, t: number) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const UP = new THREE.Vector3(0, 1, 0);

export function mendHands(scene: THREE.Object3D): void {
  const skins: THREE.SkinnedMesh[] = []; scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skins.push(o); });
  for (const skin of skins) if (BANDS.includes(skin.name)) wristbands(skin);
  const who = skins.map((s) => s.name.split('_')[0]).find((n) => n in HANDS); if (!who) return;
  for (const side of ['L', 'R'] as const) reseat(skins, side, HANDS[who]);
}

/** Further than this from the middle of the arm, a point of a band is not on it. Metres. */
const OFF_WRIST = 0.062;
function wristbands(skin: THREE.SkinnedMesh): void {
  const { position, skinIndex, skinWeight } = skin.geometry.attributes, names = skin.skeleton.bones.map((b) => b.name), p = new THREE.Vector3();
  for (const side of ['L', 'R']) {
    const arm = names.indexOf(`forearm_twist${side}`), to = skin.skeleton.boneInverses[arm], back = to.clone().invert(), ours = new RegExp(`^(hand|forearm_twist|forearm|thumb\\d)${side}$`), on: { i: number; r: number; way: number; y: number }[] = [];
    for (let i = 0; i < skinIndex.count; i++) {
      let share = 0; for (let k = 0; k < 4; k++) if (ours.test(names[skinIndex.getComponent(i, k)])) share += skinWeight.getComponent(i, k); if (share <= 0.5) continue;
      skinIndex.setXYZW(i, arm, 0, 0, 0); skinWeight.setXYZW(i, 1, 0, 0, 0); p.fromBufferAttribute(position, i).applyMatrix4(to); on.push({ i, r: Math.hypot(p.x, p.z), way: Math.atan2(p.x, p.z), y: p.y });
    }
    const good = on.filter((q) => q.r < OFF_WRIST);
    for (const q of on) if (q.r >= OFF_WRIST) {
      let r = 0, sum = 0; for (const g of good) { const w = Math.exp(-(((Math.atan2(Math.sin(g.way - q.way), Math.cos(g.way - q.way)) / 0.35) ** 2) + ((g.y - q.y) / 0.008) ** 2)); r += g.r * w; sum += w; }
      if (sum < 1e-6) continue; r /= sum; p.set(Math.sin(q.way) * r, q.y, Math.cos(q.way) * r).applyMatrix4(back); position.setXYZ(q.i, p.x, p.y, p.z);
    }
  }
  position.needsUpdate = skinIndex.needsUpdate = skinWeight.needsUpdate = true; skin.geometry.computeVertexNormals();
}

function reseat(skins: readonly THREE.SkinnedMesh[], side: 'L' | 'R', hand: readonly Finger[]): void {
  const m = side === 'L' ? 1 : -1, first = skins[0].skeleton, index = (s: THREE.Skeleton, n: string) => s.bones.findIndex((b) => b.name === n + side);
  const toHand = first.boneInverses[index(first, 'hand')].clone(), across = new THREE.Vector3(0.648 * m, 0, -0.762), out = new THREE.Vector3(-0.762 * m, 0, -0.648);
  // Their two hands are not quite one size: the first finger, which was always right, says how big this one is.
  const size = new THREE.Vector3().setFromMatrixPosition(toHand.clone().multiply(first.boneInverses[index(first, 'index1')].clone().invert())).length() / 0.0833;
  const own = ([a, y, p]: Row) => new THREE.Vector3().addScaledVector(across, a * size).addScaledVector(UP, y * size).addScaledVector(out, p * size);
  const lines = hand.map((f) => { const at = [...f.joints, f.tip].map(own), short = [at[0]]; for (let n = 1; n < 4; n++) short.push(at[n].clone().sub(at[n - 1]).multiplyScalar(f.long).add(short[n - 1])); return { name: f.name, at, short, long: f.long, full: f.full }; });

  // The skin goes with the finger it is part of, changing from bone to bone at the joints.
  const p = new THREE.Vector3(), spare = new THREE.Vector3(), seen = new Set<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();
  for (const skin of skins) {
    const { position, skinIndex, skinWeight } = skin.geometry.attributes; if (seen.has(skinWeight)) continue; seen.add(skinWeight);
    const wrist = index(skin.skeleton, 'hand'), mine = new Set(lines.flatMap((l) => [1, 2, 3].map((n) => index(skin.skeleton, l.name + n)))), inverse = skin.skeleton.boneInverses[wrist], outward = inverse.clone().invert();
    for (let i = 0; i < position.count; i++) {
      let share = 0, rest = 0; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k), b = skinIndex.getComponent(i, k); if (mine.has(b)) share += w; else if (b !== wrist) rest += w; }
      if (share < 0.05 || rest > 0.5) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(inverse);
      const near = lines.map((l) => along(l.at, p, spare)).map((q, n) => ({ ...q, line: lines[n] })).sort((a, b) => a.off - b.off)[0], [a, b, c] = near.ends, k = 0.009 * size;
      const w1 = step(a - k * 1.5, a + k, near.s), w2 = step(b - k, b + k, near.s), w3 = step(c - k, c + k, near.s);
      const parts: [number, number][] = [[wrist, 1 - w1], [index(skin.skeleton, near.line.name + 1), w1 * (1 - w2)], [index(skin.skeleton, near.line.name + 2), w1 * w2 * (1 - w3)], [index(skin.skeleton, near.line.name + 3), w1 * w2 * w3]];
      // Shorter along its own middle, and rounder: nothing before the knuckle moves.
      if (near.s > 0) { const { line } = near, n = near.n, on = line.at[n].clone().addScaledVector(line.at[n + 1].clone().sub(line.at[n]).normalize(), near.on), wide = 1 + (line.full - 1) * step(0, 0.02, near.s) + KNUCKLE * Math.exp(-(((near.s - b) / 0.011) ** 2)), at = line.short[n].clone().add(on.clone().sub(line.at[n]).multiplyScalar(line.long)).add(p.clone().sub(on).multiplyScalar(wide)).applyMatrix4(outward); position.setXYZ(i, at.x, at.y, at.z); }
      // What it shares with the first finger or the thumb, in the web between them, it keeps.
      if (rest > 0.02) { let most = 0, bone = wrist; for (let n = 0; n < 4; n++) { const w = skinWeight.getComponent(i, n), at = skinIndex.getComponent(i, n); if (!mine.has(at) && at !== wrist && w > most) { most = w; bone = at; } } parts.forEach((q) => { q[1] *= 1 - rest; }); const least = parts.reduce((x, y) => (y[1] < x[1] ? y : x)); least[0] = bone; least[1] += rest; }
      const sum = parts.reduce((t, q) => t + q[1], 0); skinIndex.setXYZW(i, parts[0][0], parts[1][0], parts[2][0], parts[3][0]); skinWeight.setXYZW(i, parts[0][1] / sum, parts[1][1] / sum, parts[2][1] / sum, parts[3][1] / sum);
    }
    position.needsUpdate = skinIndex.needsUpdate = skinWeight.needsUpdate = true;
  }

  // The bones themselves: each one at its joint, pointing at the next.
  const done = new Set<THREE.Skeleton>(), moved = new Set<THREE.Object3D>();
  for (const { skeleton } of skins) {
    if (done.has(skeleton)) continue; done.add(skeleton); const wrist = skeleton.boneInverses[index(skeleton, 'hand')];
    for (const line of lines) {
      let parent = new THREE.Matrix4(), facing = new THREE.Quaternion();
      for (let n = 0; n < 3; n++) {
        const to = line.short[n + 1].clone().sub(line.short[n]).normalize(); facing = new THREE.Quaternion().setFromUnitVectors(UP.clone().applyQuaternion(facing), to).multiply(facing);
        const here = new THREE.Matrix4().compose(line.short[n], facing, new THREE.Vector3(1, 1, 1)), k = index(skeleton, line.name + (n + 1)), bone = skeleton.bones[k];
        if (!moved.has(bone)) { moved.add(bone); parent.clone().invert().multiply(here).decompose(bone.position, bone.quaternion, new THREE.Vector3()); }
        skeleton.boneInverses[k] = here.clone().invert().multiply(wrist); parent = here;
      }
    }
  }
}

/** How far along a finger a point is, how far off its middle, and where along it the joints are. */
function along(line: readonly THREE.Vector3[], p: THREE.Vector3, spare: THREE.Vector3): { s: number; off: number; ends: number[]; n: number; on: number } {
  let best = Infinity, s = 0, run = 0, seg = 0, upTo = 0; const ends: number[] = [];
  for (let n = 0; n < line.length - 1; n++) {
    const a = line[n], way = spare.copy(line[n + 1]).sub(a), long = way.length(); way.divideScalar(long); ends.push(run);
    const t = p.clone().sub(a).dot(way), on = THREE.MathUtils.clamp(t, n ? 0 : -Infinity, n < line.length - 2 ? long : Infinity), off = p.distanceTo(a.clone().addScaledVector(way, Math.max(on, n ? 0 : -0.02)));
    if (off < best) { best = off; s = run + on; seg = n; upTo = on; } run += long;
  }
  return { s, off: best, ends, n: seg, on: upTo };
}
