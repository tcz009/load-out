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

/** The DJ's file has five fingers and a thumb on each hand. Off until the hand without the extra one has been seen and agreed. */
const FOUR_FINGERS = false;

export function mendHands(scene: THREE.Object3D, fourFingers = FOUR_FINGERS): void {
  const skins: THREE.SkinnedMesh[] = []; scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skins.push(o); });
  for (const skin of skins) if (BANDS.includes(skin.name)) wristbands(skin);
  const who = skins.map((s) => s.name.split('_')[0]).find((n) => n in HANDS);
  const dj = fourFingers && skins.some((s) => s.name.startsWith('DJ_'));
  for (const side of ['L', 'R'] as const) { if (dj) tuck(skins, side); if (who) reseat(skins, side, HANDS[who]); else centre(skins, side); }
}

/** Further than this from the middle of its finger, a joint is put back there. Metres. */
const OFF_MIDDLE = 0.006;
const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
/**
 * How far the last two joints of a finger are from the middle of it, measured across its whole width, square to the finger.
 * In the space the skin is made in. Null where there is too little skin to say.
 */
export function offMiddle(skins: readonly THREE.SkinnedMesh[], side: 'L' | 'R', name: string, joint: 2 | 3): THREE.Vector3 | null {
  const near = skins.filter((s) => !/_Far|_Kit/.test(s.name)), at = (n: number) => { const s = near[0].skeleton; return new THREE.Vector3().setFromMatrixPosition(s.boneInverses[s.bones.findIndex((b) => b.name === name + n + side)].clone().invert()); };
  const here = at(joint), way = here.clone().sub(at(joint - 1)).normalize(); if (joint === 2) way.add(at(3).sub(here).normalize()).normalize();
  const one = new THREE.Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize(), two = new THREE.Vector3().crossVectors(way, one), low = [Infinity, Infinity], high = [-Infinity, -Infinity], p = new THREE.Vector3(); let n = 0;
  for (const s of near) {
    const { position, skinIndex, skinWeight } = s.geometry.attributes, mine = s.skeleton.bones.map((b) => [1, 2, 3].some((k) => b.name === name + k + side));
    for (let i = 0; i < position.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (mine[skinIndex.getComponent(i, c)]) w += skinWeight.getComponent(i, c); if (w < 0.6) continue; p.fromBufferAttribute(position, i).sub(here); if (Math.abs(p.dot(way)) > 0.01) continue; n++; [p.dot(one), p.dot(two)].forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }); }
  }
  return n < 6 ? null : one.multiplyScalar((low[0] + high[0]) / 2).addScaledVector(two, (low[1] + high[1]) / 2);
}

/** Joints that lie beside their finger, put in the middle of it. Which bone each bit of skin goes with, and how the hand looks at rest, stay as they are. */
function centre(skins: readonly THREE.SkinnedMesh[], side: 'L' | 'R'): void {
  const moves = new Map<string, THREE.Vector3>();
  for (const name of DIGITS) for (const joint of [2, 3] as const) { const off = offMiddle(skins, side, name, joint); if (off && off.length() > OFF_MIDDLE) moves.set(name + joint + side, off); }
  if (!moves.size) return;
  const done = new Set<THREE.Skeleton>(), moved = new Set<THREE.Object3D>();
  for (const { skeleton } of skins) {
    if (done.has(skeleton)) continue; done.add(skeleton);
    for (const name of DIGITS) {
      const k = [1, 2, 3].map((n) => skeleton.bones.findIndex((b) => b.name === name + n + side)), rest = k.map((i) => skeleton.boneInverses[i].clone().invert()); if (!k.some((i) => moves.has(skeleton.bones[i].name))) continue;
      k.forEach((i, n) => { const off = moves.get(skeleton.bones[i].name); if (off) rest[n].setPosition(new THREE.Vector3().setFromMatrixPosition(rest[n]).add(off)); });
      k.forEach((i, n) => { skeleton.boneInverses[i] = rest[n].clone().invert(); const bone = skeleton.bones[i]; if (!n || moved.has(bone)) return; moved.add(bone); bone.position.setFromMatrixPosition(rest[n - 1].clone().invert().multiply(rest[n])); });
    }
  }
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

/** The DJ's three outer fingers, knuckle to tip: the ring finger, the one that becomes the little finger, and the one too many. */
const OUTER: readonly (readonly [Row, Row, Row, Row])[] = [
  [[-0.017, 0.106, 0.008], [-0.022, 0.144, 0.028], [-0.026, 0.172, 0.048], [-0.026, 0.212, 0.066]],
  [[-0.037, 0.104, 0.01], [-0.046, 0.138, 0.034], [-0.05, 0.163, 0.056], [-0.05, 0.196, 0.076]],
  [[-0.058, 0.11, 0.018], [-0.065, 0.127, 0.036], [-0.069, 0.14, 0.054], [-0.075, 0.152, 0.074]],
];
/** The finger next to the ring finger is a little long for a little finger. */
const LITTLE = 0.88;
/** Draws the outermost finger back into the side of the palm, and gives the little finger's bones to the one beside it. */
function tuck(skins: readonly THREE.SkinnedMesh[], side: 'L' | 'R'): void {
  const m = side === 'L' ? 1 : -1, across = new THREE.Vector3(0.648 * m, 0, -0.762), out = new THREE.Vector3(-0.762 * m, 0, -0.648), own = ([a, y, o]: Row) => new THREE.Vector3().addScaledVector(across, a).addScaledVector(UP, y).addScaledVector(out, o), lines = OUTER.map((l) => l.map(own));
  const short = [lines[1][0]]; for (let n = 1; n < 4; n++) short.push(lines[1][n].clone().sub(lines[1][n - 1]).multiplyScalar(LITTLE).add(short[n - 1]));
  const p = new THREE.Vector3(), spare = new THREE.Vector3(), seen = new Set<unknown>(), moved = new Set<THREE.Object3D>(), done = new Set<THREE.Skeleton>();
  for (const skin of skins) {
    const { position, skinIndex, skinWeight } = skin.geometry.attributes; if (seen.has(skinWeight) || /_Kit/.test(skin.name)) continue; seen.add(skinWeight);
    const index = (n: string) => skin.skeleton.bones.findIndex((b) => b.name === n + side), wrist = index('hand'), outer = new Set(['ring', 'pinky'].flatMap((n) => [1, 2, 3].map((k) => index(n + k)))), toHand = skin.skeleton.boneInverses[wrist], back = toHand.clone().invert();
    for (let i = 0; i < position.count; i++) {
      let mine = 0, other = 0; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k), b = skinIndex.getComponent(i, k); if (outer.has(b)) mine += w; else if (b !== wrist) other += w; } if (mine < 0.05 || other > 0.4) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(toHand); const near = lines.map((l, n) => { const { s, off, ends, n: at, on } = along(l, p, spare); return { s, off, ends, at, on, n }; }).sort((a, b) => a.off - b.off)[0], [a, b, c] = near.ends, k = 0.008, w1 = step(a - k * 1.5, a + k, near.s), w2 = step(b - k, b + k, near.s), w3 = step(c - k, c + k, near.s), finger = near.n === 0 ? 'ring' : 'pinky', line = lines[near.n];
      const on = line[near.at].clone().addScaledVector(line[near.at + 1].clone().sub(line[near.at]).normalize(), near.on);
      if (near.n === 2) {
        // The whole finger goes to one point at its own knuckle, so that the skin round the root closes over it as the side of the palm.
        if (near.s > -0.008) {
          const u = step(-0.008, 0.004, near.s), way = line[1].clone().sub(line[0]).normalize(); p.lerp(line[0].clone().addScaledVector(way, 0.002), u).applyMatrix4(back); position.setXYZ(i, p.x, p.y, p.z);
          const normal = skin.geometry.attributes.normal; if (normal) { spare.fromBufferAttribute(normal, i).lerp(way.transformDirection(back), u).normalize(); normal.setXYZ(i, spare.x, spare.y, spare.z); normal.needsUpdate = true; }
        }
        skinIndex.setXYZW(i, wrist, 0, 0, 0); skinWeight.setXYZW(i, 1, 0, 0, 0); continue;
      }
      if (near.n === 1 && near.s > 0) { p.sub(on).add(short[near.at]).addScaledVector(line[near.at + 1].clone().sub(line[near.at]).normalize(), near.on * LITTLE).applyMatrix4(back); position.setXYZ(i, p.x, p.y, p.z); }
      skinIndex.setXYZW(i, wrist, index(finger + 1), index(finger + 2), index(finger + 3)); skinWeight.setXYZW(i, 1 - w1, w1 * (1 - w2), w1 * w2 * (1 - w3), w1 * w2 * w3);
    }
    position.needsUpdate = skinIndex.needsUpdate = skinWeight.needsUpdate = true;
  }
  for (const { skeleton } of skins) {
    if (done.has(skeleton)) continue; done.add(skeleton); const k = [1, 2, 3].map((n) => skeleton.bones.findIndex((b) => b.name === `pinky${n}${side}`)), hand = skeleton.boneInverses[skeleton.bones.findIndex((b) => b.name === `hand${side}`)], rest = k.map((i) => skeleton.boneInverses[i].clone().invert());
    rest.forEach((r, n) => r.setPosition(short[n].clone().applyMatrix4(hand.clone().invert())));
    k.forEach((i, n) => { skeleton.boneInverses[i] = rest[n].clone().invert(); const bone = skeleton.bones[i]; if (moved.has(bone)) return; moved.add(bone); bone.position.setFromMatrixPosition((n ? rest[n - 1].clone().invert() : hand.clone()).multiply(rest[n])); });
  }
}
