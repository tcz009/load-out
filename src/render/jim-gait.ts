import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { GAIT, GAIT_PARTS } from './jim-gait-data';

/**
 * Real recorded walking, on Jim's own skeleton. The recording only says how far each part of the body moves away
 * from its own average (jim-gait-data.ts), so his build, his stance and how he carries his arms stay his.
 * Motion adapted from "The 100STYLE Dataset - Ian Mason", CC BY 4.0.
 */
export type Side = 'L' | 'R';
export const SIDES: readonly Side[] = ['L', 'R'];
export const SAMPLES = GAIT.footSamples;
/** Two-step strides in the walking clip before it repeats, so no two in a row are the same. */
export const STRIDES = GAIT.strides;
/** Share of a foot's cycle on the ground, from landing to toe-off. */
export const TOE_OFF = 0.6;
export const STOP_FROM = GAIT.stopFrom, STOP_TO = GAIT.stopTo;

/** The recording is of an amble; Jim takes longer steps for his legs, and swings to match. */
const SWING: Record<(typeof GAIT_PARTS)[number], number> = {
  hips: 1.35, spine: 1.35, chest: 1.5, neck: 1.1, head: 0.8, clavicleL: 1.2, clavicleR: 1.2,
  upper_armL: 1.9, upper_armR: 1.9, forearmL: 1.9, forearmR: 1.9, handL: 1.7, handR: 1.7,
};
const TRAVEL = [1.1, 1.4, 1.1] as const;
/** How straight the longest leg gets, as a share of its full length. */
const LONGEST = 0.996;
const CLEARANCE = 0.01;
/** A longer step for his legs lifts the heel a touch sooner, and keeps his weight a touch further back. */
const EARLY_HEEL = 0.05, BACK = 0.022;
const ROW = 3 + GAIT_PARTS.length * 3;

export interface FootSample { at: THREE.Vector3; turn: THREE.Quaternion; toe: THREE.Quaternion }
/** The underside of a boot, held by its foot and toe joints. */
export interface BootSole { foot: Float32Array; toe: Float32Array; toeShare: Float32Array; hinge: THREE.Vector3 }
export interface FootGait {
  /** Offsets from the planted, flat boot over one cycle that begins as the heel lands. */
  cycle: FootSample[];
  /** Forward progress of the swing, 0 to 1, over the same samples. */
  swing: number[];
  stand: FootSample; flat: FootSample;
  sole: BootSole;
}
export interface JimGait {
  L: FootGait; R: FootGait; stride: number; lean: number;
  /** This boot is longer than its flat part says, and is rolled for it. */ long?: boolean;
  /** Ground still to cover, in steps, from STOP_FROM to STOP_TO around the last full step. */
  arrive: number[];
  /** Walking, and coming to a stop on either boot. */
  clips: { walk: THREE.AnimationClip; stopL: THREE.AnimationClip; stopR: THREE.AnimationClip };
}

/** Room under a boot in the air, by share of the swing: it leaves and meets the ground briskly, never along it. */
export const clearance = (t: number) => CLEARANCE * smooth(t / 0.12) * smooth((1 - t) / 0.16);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

function unpack(text: string, scale: (i: number) => number): Float32Array {
  const bytes = atob(text), out = new Float32Array(bytes.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = (((bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8)) << 16) >> 16) / scale(i);
  return out;
}
const bodyScale = (i: number) => (i % ROW < 3 ? GAIT.placeScale : GAIT.turnScale);

/** So high up a boot is its sole, standing; and so high up a toe cap turns, which comes down first when the heel lifts. */
const FLAT = 0.006, TOE_CAP = 0.06;
const a = new THREE.Vector3(), b = new THREE.Vector3();
/** Height of the lowest point of a sole above its ankle (negative), and how far forward it is, for a posed boot. */
export function soleBottom(sole: BootSole, foot: THREE.Quaternion, toe: THREE.Quaternion, scale = 1): number {
  const hinge = b.copy(sole.hinge).applyQuaternion(foot).y;
  let low = Infinity;
  for (let i = 0; i < sole.toeShare.length; i += 1) {
    const t = sole.toeShare[i];
    let y = 0;
    if (t < 1) y += a.fromArray(sole.foot, i * 3).applyQuaternion(foot).y * (1 - t);
    if (t > 0) y += (a.fromArray(sole.toe, i * 3).applyQuaternion(toe).y + hinge) * t;
    if (y < low) low = y;
  }
  return low * scale;
}
function solePoints(sole: BootSole, foot: THREE.Quaternion, toe: THREE.Quaternion): THREE.Vector3[] {
  const hinge = sole.hinge.clone().applyQuaternion(foot);
  return Array.from(sole.toeShare, (t, i) => new THREE.Vector3().fromArray(sole.foot, i * 3).applyQuaternion(foot).multiplyScalar(1 - t)
    .addScaledVector(new THREE.Vector3().fromArray(sole.toe, i * 3).applyQuaternion(toe).add(hinge), t));
}

/** The part that touches the ground standing; or the whole underside up to `high`, toe cap and all. */
function readSole(model: THREE.Object3D, side: Side, high = FLAT): BootSole {
  const foot = model.getObjectByName(`foot${side}`)!, toe = model.getObjectByName(`toe${side}`)!;
  const footInverse = foot.matrixWorld.clone().invert(), toeInverse = toe.matrixWorld.clone().invert();
  const f: number[] = [], t: number[] = [], share: number[] = [], p = new THREE.Vector3();
  model.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh) || (high > FLAT && /_Far/.test(object.name + (object.parent?.name ?? '')))) return;
    const { position, skinIndex, skinWeight } = object.geometry.attributes, bones = object.skeleton.bones;
    for (let i = 0; i < position.count; i += 1) {
      if (position.getY(i) > high) continue;
      let onToe = 0, onFoot = 0;
      for (let k = 0; k < 4; k += 1) {
        const bone = bones[skinIndex.getComponent(i, k)], w = skinWeight.getComponent(i, k);
        if (bone === toe) onToe += w; else if (bone === foot) onFoot += w;
      }
      if (onToe + onFoot < (high > FLAT ? 0.5 : 0.9)) continue;
      object.getVertexPosition(i, p).applyMatrix4(object.matrixWorld);
      share.push(onToe / (onToe + onFoot));
      f.push(...a.copy(p).applyMatrix4(footInverse).toArray());
      t.push(...a.copy(p).applyMatrix4(toeInverse).toArray());
    }
  });
  return { foot: new Float32Array(f), toe: new Float32Array(t), toeShare: new Float32Array(share), hinge: toe.position.clone() };
}

/** Ankle to the tip of the sole (metres), up to which a boot rolls just as Jim's does. His own is 0.228. */
const LONG_BOOT = 0.23;
/** Roll a boot through one recorded cycle on its real sole: whatever touches the ground stays where it touched. */
function rollBoot(side: Side, stand: FootSample, toeWorld: THREE.Quaternion, sole: BootSole, x: number, legs: number, tip: number, /** Where in the cycle the toes begin to bend: sooner on a cap that turns up, or the boot is thrown over it. */ bends = 0.52): Omit<FootGait, 'stand' | 'sole'> {
  const raw = unpack(GAIT.foot, (i) => (i % 6 < 4 ? GAIT.turnScale : GAIT.placeScale / 2)), mirror = side === 'L' ? 1 : -1;
  const row = (i: number) => {
    const c = i / SAMPLES, k = (c + EARLY_HEEL * smooth((c - 0.3) / 0.15) * (1 - smooth((c - 0.55) / 0.12))) * SAMPLES, lo = Math.min(SAMPLES - 1, Math.floor(k));
    return Array.from({ length: 6 }, (_, j) => raw[lo * 6 + j] + (raw[lo * 6 + 6 + j] - raw[lo * 6 + j]) * (k - lo));
  };
  const settle = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.04 * (1 - smooth((Math.abs(v) - 0.04) / 0.12))); // a planted boot is flat, not nearly flat
  // Tipped as steeply as his, a boot much longer than Jim's throws the heel and the knee right up, so it is tipped less.
  const tilt = Math.min(1, LONG_BOOT / tip) ** 2;
  const euler = new THREE.Euler(), offT = Math.round(SAMPLES * TOE_OFF);
  const poses = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const r = row(i), c = i / SAMPLES, air = smooth((c - TOE_OFF) / 0.12);
    const pitch = settle(r[0]) * tilt, bent = settle(r[3]) * tilt, toe = c < 0.3 || c > TOE_OFF ? bent : bent * smooth((c - bends) / (TOE_OFF - bends));
    const turn = new THREE.Quaternion().setFromEuler(euler.set(pitch, r[1] * mirror * air * (1 - smooth((c - 0.88) / 0.12)), 0, 'YXZ'));
    const bend = new THREE.Quaternion().setFromEuler(euler.set(c < 0.3 ? pitch : Math.max(toe, pitch - 0.75), 0, 0, 'YXZ'));
    if (c > TOE_OFF) bend.premultiply(new THREE.Quaternion().setFromEuler(euler.set(0, r[1] * mirror * air * (1 - smooth((c - 0.88) / 0.12)), 0)));
    const foot = turn.clone().multiply(stand.turn), toeTurn = bend.multiply(toeWorld);
    return { turn, foot, toeTurn, points: solePoints(sole, foot, toeTurn), at: new THREE.Vector3() };
  });
  const level = (i: number) => { poses[i].at.y = -Math.min(...poses[i].points.map((p) => p.y)); };
  const follow = (from: number, to: number) => {
    level(to);
    // The point under most weight: whatever is lowest in both poses holds its place.
    let sum = 0, z = 0;
    for (let k = 0; k < poses[from].points.length; k += 1) {
      const p = poses[from].points[k], q = poses[to].points[k], up = Math.max(p.y + poses[from].at.y, q.y + poses[to].at.y), w = Math.exp(-up / 0.0012);
      sum += w; z += (q.z - p.z) * w;
    }
    poses[to].at.z = poses[from].at.z - z / sum;
  };
  const middle = Math.round(SAMPLES * 0.27);
  level(middle);
  for (let i = middle; i < offT; i += 1) follow(i, i + 1);
  for (let i = middle; i > 0; i -= 1) follow(i, i - 1);
  const ground = poses[middle].at.y, off = poses[offT].at.clone(), land = poses[0].at.clone();
  const start = row(offT)[4], span = row(SAMPLES)[4] - start, upOff = row(offT)[5], upEnd = row(SAMPLES)[5];
  const swing = poses.map((_, i) => (i <= offT ? 0 : i === SAMPLES ? 1 : (row(i)[4] - start) / span));
  for (let i = offT + 1; i <= SAMPLES; i += 1) {
    const t = (i - offT) / (SAMPLES - offT), pose = poses[i];
    const lowest = -Math.min(...pose.points.map((p) => p.y));
    const lift = (row(i)[5] - upOff + (upOff - upEnd) * t) * legs;
    const wanted = off.y + (land.y - off.y) * t + lift;
    pose.at.y = i === SAMPLES ? land.y : Math.max(wanted, lowest + clearance(t));
    pose.at.z = off.z + (land.z - off.z) * swing[i];
  }
  // One smooth arc over all of that, as heel and toe take turns to be the lowest part of him.
  const need = poses.map((p) => p.at.y), room = (i: number) => Math.min(4, i - offT, SAMPLES - i);
  const over = need.map((_, i) => (i <= offT ? need[i] : Math.max(...need.slice(i - (room(i) >> 1), i + (room(i) >> 1) + 1))));
  for (let i = offT + 1; i < SAMPLES; i += 1) {
    const r = room(i); let sum = 0, all = 0;
    for (let k = -r; k <= r; k += 1) { const w = 1 + Math.cos(Math.PI * k / (r + 1)); sum += over[i + k] * w; all += w; }
    poses[i].at.y = Math.max(sum / all, need[i] - clearance((i - offT) / (SAMPLES - offT)) * 0.5);
  }
  const cycle = poses.map((p): FootSample => ({ at: p.at.setY(p.at.y - ground), turn: p.turn, toe: p.foot.clone().invert().multiply(p.toeTurn) }));
  return { cycle, swing, flat: { at: new THREE.Vector3(x, ground, stand.at.z), turn: stand.turn, toe: cycle[middle].toe } };
}

/** Everything the walk needs, from the approved model and its own clips. No authored key is changed. */
export function readJimGait(scene: THREE.Object3D, idle: THREE.AnimationClip, walk: THREE.AnimationClip, toeCaps = false): JimGait {
  const model = cloneSkinned(scene), mixer = new THREE.AnimationMixer(model);
  const bone = (name: string) => model.getObjectByName(name)!;
  const world = (name: string) => bone(name).getWorldQuaternion(new THREE.Quaternion()), place = (name: string) => bone(name).getWorldPosition(new THREE.Vector3());
  const holders = GAIT_PARTS.map((name) => bone(name));

  // Where he stands, and how he carries himself, before the recording moves him.
  const still = mixer.clipAction(idle).play();
  mixer.update(0); model.updateMatrixWorld(true);
  const stand = { L: footPose('L'), R: footPose('R') }, soles = { L: readSole(model, 'L'), R: readSole(model, 'R') };
  const toes = { L: world('toeL'), R: world('toeR') };
  const legs = bone('shinL').position.length() + bone('footL').position.length();
  const standing = carriage([0]);
  still.stop();
  const action = mixer.clipAction(walk).play();
  const flatX = { L: 0, R: 0 };
  const striding = carriage(Array.from({ length: 16 }, (_, i) => (walk.duration * i) / 16), () => { for (const side of SIDES) flatX[side] += place(`foot${side}`).x / 16; });
  mixer.stopAllAction();

  function footPose(side: Side): FootSample { return { at: place(`foot${side}`), turn: world(`foot${side}`), toe: bone(`toe${side}`).quaternion.clone() }; }
  function carriage(times: number[], each?: () => void) {
    const sums = holders.map(() => new THREE.Vector4(0, 0, 0, 0)), first = holders.map(() => new THREE.Quaternion()), hips = new THREE.Vector3(), between = new Map<THREE.Object3D, THREE.Quaternion>();
    times.forEach((time, n) => {
      if (n || time) { action.time = time; mixer.update(0); model.updateMatrixWorld(true); }
      hips.addScaledVector(bone('hips').position, 1 / times.length);
      holders.forEach((h, k) => {
        const q = h.getWorldQuaternion(new THREE.Quaternion());
        if (!n) { first[k].copy(q); if (h.parent) between.set(h, h.parent.quaternion.clone()); }
        const s = q.dot(first[k]) < 0 ? -1 : 1; sums[k].add(new THREE.Vector4(q.x * s, q.y * s, q.z * s, q.w * s));
      });
      each?.();
    });
    return { hips, turns: sums.map((v) => new THREE.Quaternion(v.x, v.y, v.z, v.w).normalize()), between };
  }

  const tip = (side: Side, sole: BootSole) => Math.max(...solePoints(sole, stand[side].turn, toes[side]).map((p) => p.z));
  const gait = (side: Side, sole = soles[side], bends?: number): FootGait => ({ ...rollBoot(side, stand[side], toes[side], sole, flatX[side], legs, tip(side, sole), bends), stand: stand[side], sole });
  let L = gait('L'), R = gait('R'), long = false;
  if (toeCaps) {
    // Rolled on the part that touches the ground standing, a boot whose toe cap turns up goes into it as the heel comes up, and slides while it does. Rolled on all of it, it turns on the cap.
    const plain = { L, R }, full = { L: readSole(model, 'L', TOE_CAP), R: readSole(model, 'R', TOE_CAP) }, foot = new THREE.Quaternion(), toe = new THREE.Quaternion();
    const under = Math.max(...SIDES.map((s) => Math.max(...plain[s].cycle.map((c) => { foot.copy(c.turn).multiply(stand[s].turn); toe.copy(foot).multiply(c.toe); return soleBottom(plain[s].sole, foot, toe) - soleBottom(full[s], foot, toe); }))));
    // `long`: a boot so long that the walk never knew (Colin's). Now it does, and nothing later has to hold it back.
    if (under > 0.002) { long = under > 0.03; const whole = (s: Side) => gait(s, full[s], 0.42); L = whole('L'); R = whole('R'); }
  }
  const stride = GAIT.stride * legs;
  const lean = BACK - GAIT.ahead * legs + striding.hips.z - stand.L.at.z;

  // His hips ride as high as his longest leg lets them, as a person's do; the present clip kept both knees bent.
  const body = unpack(GAIT.body, bodyScale), rows = body.length / ROW;
  const strideTravel = (i: number, k: number) => body[(i % rows) * ROW + k] * legs * TRAVEL[k];
  let height = Infinity;
  for (let i = 0; i < GAIT.perStride; i += 1) for (const side of SIDES) {
    const c = (i / GAIT.perStride + (side === 'L' ? 0 : 0.5)) % 1;
    if (c > 0.5) continue;
    const s = L.cycle[Math.round(c * SAMPLES)], hipX = Math.abs(bone('thighL').position.x), ankle = stand.L.at.y + s.at.y;
    // From the middle of his boots at landing the body comes a quarter stride forward over the planted one.
    const along = (c - 0.25) * 2 * WALK_STEP - (lean - striding.hips.z + stand.L.at.z) - s.at.z + strideTravel(i, 2);
    const across = Math.abs(flatX.L) - hipX, reach = (legs * LONGEST) ** 2 - along * along - across * across;
    height = Math.min(height, ankle + Math.sqrt(reach) - bone('thighL').position.y - strideTravel(i, 1));
  }
  striding.hips.y = height;

  const parent = (h: THREE.Object3D) => holders.indexOf(h.parent!);
  const turnOf = (v: THREE.Vector3, amount: number) => { const angle = v.length() * amount; return new THREE.Quaternion().setFromAxisAngle(angle ? v.normalize() : v.set(0, 1, 0), angle); };
  const SWAP = GAIT_PARTS.map((name) => GAIT_PARTS.indexOf((name.endsWith('L') ? `${name.slice(0, -1)}R` : name.endsWith('R') ? `${name.slice(0, -1)}L` : name) as (typeof GAIT_PARTS)[number]));
  const clip = (name: string, count: number, duration: number, base: typeof standing, read: (i: number, k: number) => number, travel: (i: number, k: number) => number, mirror: boolean, swing: number) => {
    const times = new Float32Array(count), hips = new Float32Array(count * 3), turns = holders.map(() => new Float32Array(count * 4)), now = holders.map(() => new THREE.Quaternion());
    for (let i = 0; i < count; i += 1) {
      times[i] = (duration * i) / (count - 1);
      for (const k of [0, 1, 2]) hips[i * 3 + k] = base.hips.getComponent(k) + travel(i, k) * (mirror && k === 0 ? -1 : 1);
      holders.forEach((h, p) => {
        const from = 3 + (mirror ? SWAP[p] : p) * 3, m = mirror ? -1 : 1;
        now[p].copy(turnOf(new THREE.Vector3(read(i, from), read(i, from + 1) * m, read(i, from + 2) * m), 1 + (SWING[GAIT_PARTS[p]] - 1) * swing)).multiply(base.turns[p]);
        let up = parent(h);
        const local = now[p].clone();
        if (p === 0) { /* the root stands square */ }
        else if (up >= 0) local.premultiply(now[up].clone().invert());
        else { up = holders.indexOf(h.parent!.parent!); local.premultiply(now[up].clone().multiply(base.between.get(h)!).invert()); }
        if (i && local.dot(new THREE.Quaternion().fromArray(turns[p], (i - 1) * 4)) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
        local.toArray(turns[p], i * 4);
      });
    }
    const own = new Set(['hips.position', ...holders.map((h) => `${h.name}.quaternion`)]);
    return new THREE.AnimationClip(name, duration, [
      new THREE.VectorKeyframeTrack('hips.position', times as unknown as number[], hips as unknown as number[]),
      ...holders.map((h, p) => new THREE.QuaternionKeyframeTrack(`${h.name}.quaternion`, times as unknown as number[], turns[p] as unknown as number[])),
      // Fingers, knees and everything the recording has nothing to say about keep the pose they already had.
      ...(swing ? walk : idle).tracks.filter((t) => !own.has(t.name)).map((t) => hold(t, swing ? STRIDES : 1, swing ? 1 : 0)),
    ]);
  };
  const hold = (track: THREE.KeyframeTrack, repeats: number, cycleSeconds: number): THREE.KeyframeTrack => {
    const copy = track.clone(), size = track.getValueSize();
    if (!cycleSeconds) { copy.times = new Float32Array([0]); copy.values = track.values.slice(0, size); return copy; }
    const n = track.times.length > 1 ? track.times.length - 1 : 1;
    copy.times = new Float32Array(n * repeats + 1); copy.values = new Float32Array((n * repeats + 1) * size);
    for (let i = 0; i <= n * repeats; i += 1) {
      copy.times[i] = Math.floor(i / n) + (track.times[i % n] - track.times[0]) / walk.duration;
      copy.values.set(track.values.subarray((i % n) * size, (i % n) * size + size), i * size);
    }
    return copy;
  };
  const stops = unpack(GAIT.stop, bodyScale), stopRow = (i: number, k: number) => stops[i * ROW + k];
  const stopClip = (side: Side) => clip(`Stop${side}`, GAIT.stopSamples, 1, standing, stopRow, (i, k) => stopRow(i, k) * legs, side === 'R', 0);
  const left = unpack(GAIT.arrive, () => GAIT.placeScale / 2), land = left[Math.round((-STOP_FROM / (STOP_TO - STOP_FROM)) * (left.length - 1))];
  return {
    L, R, stride, lean, long, arrive: Array.from(left, (v) => (v / land) * 0.5),
    clips: { walk: clip('Stride', rows + 1, STRIDES, striding, (i, k) => body[(i % rows) * ROW + k], strideTravel, false, 1), stopL: stopClip('L'), stopR: stopClip('R') },
  };
}
/** Longer than the clip's old 0.35 m shuffle: his own legs' share of an ordinary walking step. */
export const WALK_STEP = 0.41;
