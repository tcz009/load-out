import * as THREE from 'three';

/**
 * One set of holds for every hand in the game. Nobody has a pose of their own: each hand is measured once from its own skin,
 * and its fingers shut on the thing, joint by joint, until the skin touches it. So a big hand and a small one both fit the same bar.
 *
 * Everything here is worked out on the hand itself: `side` towards the thumb, `along` the fingers, `out` of the palm.
 */
export type Side = 'L' | 'R';
export type HoldName = 'relaxed' | 'flat' | 'bar' | 'edge' | 'panel' | 'board' | 'tray' | 'tool' | 'lever' | 'knob' | 'radio' | 'mug' | 'rail' | 'point' | 'thumb' | 'fist' | 'wave' | 'pinch';
/** Kept out of the game: the skin tears beside the first finger, close up. Whoever asks for one keeps the hand they had. */
export const NOT_YET: readonly HoldName[] = ['point', 'knob'];
const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
type V = THREE.Vector3;
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;

/** The three ways of a hand, in its wrist bone. */
export const handAxes = (side: Side) => { const m = side === 'L' ? 1 : -1; return { side: vec(0.648 * m, 0, -0.762), along: vec(0, 1, 0), out: vec(-0.762 * m, 0, -0.648) }; };

/** One point of skin at rest, in the hand, and how much of it goes with each of the finger's three bones. */
interface Skin { readonly p: V; readonly w: readonly [number, number, number] }
/** Joints and tip at rest, in the hand, half the finger's thickness at each bone, and its skin. */
interface Digit { readonly at: readonly V[]; readonly thick: readonly number[]; readonly rest: readonly THREE.Quaternion[]; readonly skin: readonly Skin[] }
/** `knuckle` is from the wrist to the knuckles, `palm` from the wrist bone out to the skin of the palm. */
export interface HandSize { /** Whose hand, as the model's own parts are named. */ readonly who: string; readonly side: Side; readonly fingers: readonly Digit[]; readonly thumb: Digit; readonly knuckle: number; readonly palm: number; /** Skin of the palm itself, as (side, along, out). */ readonly pad: readonly V[]; /** Skin between the thumb and the fingers, which goes with both: how much with each of the fifteen bones. */ readonly web: readonly { p: V; w: readonly number[] }[] }

/** Measured on the skin, not the bones: how long, how thick and how deep this hand is. */
export function measureHand(model: THREE.Object3D, side: Side): HandSize {
  const skins: THREE.SkinnedMesh[] = []; model.traverse((o) => { if (o instanceof THREE.SkinnedMesh && !/_Far|_Kit/.test(o.name)) skins.push(o); });
  const axes = handAxes(side), first = skins.find((s) => s.skeleton.bones.some((b) => b.name === `hand${side}`))!.skeleton, bone = (n: string) => first.bones.findIndex((b) => b.name === n + side), toHand = first.boneInverses[bone('hand')];
  const which = new Map<string, number>(); [...FINGERS, 'thumb'].forEach((n, f) => [1, 2, 3].forEach((j) => which.set(`${n}${j}${side}`, f * 3 + j - 1)));
  const seen = new Set<string>(), skin: V[][] = Array.from({ length: 15 }, () => []), all: Skin[][] = Array.from({ length: 5 }, () => []), palm: V[] = [], flesh: V[] = [], web: { p: V; w: number[] }[] = [], p = vec();
  for (const s of skins) {
    const { position, skinIndex, skinWeight } = s.geometry.attributes, mine = s.skeleton.bones.map((b) => (b.name === `hand${side}` ? 15 : which.get(b.name) ?? -1)); if (!mine.includes(15)) continue;
    const inverse = s.skeleton.boneInverses[mine.indexOf(15)];
    for (let i = 0; i < position.count; i++) {
      const w = new Array<number>(16).fill(0); let ours = 0; for (let c = 0; c < 4; c++) { const k = mine[skinIndex.getComponent(i, c)] ?? -1, v = skinWeight.getComponent(i, c); if (k >= 0) { w[k] += v; ours += v; } } if (ours < 0.5) continue;
      const q = p.fromBufferAttribute(position, i).applyMatrix4(inverse).clone(); palm.push(q); if (w[15] > 0.6) flesh.push(vec(q.dot(axes.side), q.y, q.dot(axes.out)));
      if (w[12] + w[13] + w[14] > 0.05 && w.slice(0, 12).some((v) => v > 0.05)) web.push({ p: q, w: w.slice(0, 15) });
      for (let f = 0; f < 5; f++) { const three = [w[f * 3], w[f * 3 + 1], w[f * 3 + 2]] as [number, number, number], mine = three[0] + three[1] + three[2]; if (mine > 0.3) { // Skin shared with the finger beside it goes along with that one, which bends much as this one does.
        if (f < 4) for (let o = 0; o < 4; o++) if (o !== f) for (let n = 0; n < 3; n++) three[n] += w[o * 3 + n]; const cell = `${f} ${[q.x, q.y, q.z].map((v) => Math.round(v / 0.003)).join(' ')}`; if (!seen.has(cell)) { seen.add(cell); all[f].push({ p: q, w: three }); } } [0, 1, 2].forEach((n) => { if (w[f * 3 + n] > 0.5) skin[f * 3 + n].push(q); }); }
    }
  }
  const digit = (name: string, f: number): Digit => {
    const frames = [1, 2, 3].map((j) => toHand.clone().multiply(first.boneInverses[bone(name + j)].clone().invert())), at = frames.map((m) => vec().setFromMatrixPosition(m)), rest = frames.map((m) => { const q = new THREE.Quaternion(); m.decompose(vec(), q, vec()); return q; });
    // The tip is where the skin ends, not where the last bone happens to point.
    const on = at[2].clone().sub(at[1]).normalize(), ends = skin[f * 3 + 2].map((q) => ({ q, d: q.clone().sub(at[2]).dot(on) })).sort((a, b) => b.d - a.d).slice(0, 6), way = ends.reduce((t, e) => t.add(e.q), vec()).divideScalar(Math.max(1, ends.length)).sub(at[2]); if (way.length() < 0.012) way.copy(on).multiplyScalar(0.012); at.push(at[2].clone().add(way));
    const thick = [0, 1, 2].map((n) => {
      const a = at[n], d = at[n + 1].clone().sub(a), long = d.length(); d.divideScalar(long);
      const r = skin[f * 3 + n].map((q) => { const v = q.clone().sub(a), t = v.dot(d); return t > long * 0.15 && t < long * (n === 2 ? 0.75 : 0.9) ? v.addScaledVector(d, -t).length() : -1; }).filter((x) => x >= 0).sort((x, y) => x - y);
      return r.length ? r[Math.floor(r.length * 0.5)] : 0.012;
    });
    return { at, thick, rest, skin: all[f] };
  };
  const fingers = FINGERS.map(digit), thumb = digit('thumb', 4), knuckle = fingers.reduce((t, f) => t + f.at[0].y, 0) / 4, near = fingers[3].at[0].dot(axes.side), far = fingers[0].at[0].dot(axes.side);
  const depth = palm.filter((q) => { const s = q.dot(axes.side); return s > near && s < far && q.y > knuckle * 0.55 && q.y < knuckle * 0.95; }).map((q) => q.dot(axes.out)).sort((a, b) => a - b);
  const pad = flesh.filter((q) => q.x > near - 0.005 && q.x < far && q.y > knuckle * 0.35 && q.z > 0);
  return { who: skins[0].name.split('_')[0], side, fingers, thumb, knuckle, web, pad, palm: depth.length ? depth[Math.floor(depth.length * 0.9)] : 0.016 };
}

/** The thing in the hand: how far a point is outside it, and where its middle is. Points are (side, along, out). */
export interface Thing { readonly far: (p: V) => number; readonly middle: V }
const box = (min: V, max: V) => (p: V) => { const a = Math.max(min.x - p.x, p.x - max.x), b = Math.max(min.y - p.y, p.y - max.y), c = Math.max(min.z - p.z, p.z - max.z); return Math.min(Math.max(a, b, c), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)); };
/** A bar lies across the pad of the palm, below the roots of the fingers: far enough down for the first part of a finger to fold over it by `fold`, less for a fat one. */
const rod = (r: number, fold: number) => (h: HandSize, palm: number): Thing => { const [, a, b] = h.fingers, y = h.knuckle - (r + (a.thick[0] + b.thick[0]) / 2) * Math.tan(fold / 2), z = palm + r; return { middle: vec(0, y, z), far: (p) => Math.hypot(p.y - y, p.z - z) - r }; };
/** A thin tab or a card, 8 mm by 58 by 58, held by its edge clear of the palm: pads of the first two fingers on one face, the thumb on the other. `up`: how far past the knuckles, `clear`: how far off the palm. */
const tab = (up: number, clear: number) => (h: HandSize, palm: number): Thing => { const { side } = handAxes(h.side), y = h.knuckle + up, x = (h.fingers[0].at[0].dot(side) + h.fingers[1].at[0].dot(side)) / 2; return { middle: vec(x, y, palm + clear + 0.029), far: box(vec(x - 0.029, y - 0.004, palm + clear), vec(x + 0.029, y + 0.004, palm + clear + 0.058)) }; };
/** Where along the fingers a tab goes best is different in every hand. */
const TABS = [[0.02, 0.03], [0.03, 0.03], [0.012, 0.03], [0.02, 0.038], [0.02, 0.02], [0.03, 0.02], [0.04, 0.03], [0.03, 0.038]] as const;
/** How steep a hand lies on a gate's top rail, in radians: its fingers point this far up from level. */
export const RAIL_SLOPE = 1;
const SIN = Math.sin(RAIL_SLOPE), COS = Math.cos(RAIL_SLOPE);
/** How far a point is on the thumb's side of the sheet under a rail, and how far down it. */
const beside = (p: V, m: V) => -COS * (p.y - m.y) - SIN * (p.z - m.z), below = (p: V, m: V) => COS * (p.z - m.z) - SIN * (p.y - m.y);
const hang = (p: V, m: V) => { const d = below(p, m), n = Math.abs(beside(p, m)) - 0.001; return d > 0 ? n : Math.hypot(n, d); };
/** Sizes are real ones, in metres. `palm` is where the skin it rests on is. */
export const THINGS: Partial<Record<HoldName, (h: HandSize, palm: number) => Thing>> = {
  bar: rod(0.022, 0.7), tool: rod(0.016, 0.8), lever: rod(0.013, 0.8), mug: rod(0.038, 0.1),
  // The top rail of a gate, chest high, with the sheet of the gate hanging from the middle of it: the arm comes up to it, so the hand slopes, and the fingers go down one side of the sheet and the thumb stays on the other.
  rail: (h, palm) => { const top = rod(0.036, 0.1)(h, palm); return { middle: top.middle, far: (p) => Math.min(top.far(p), hang(p, top.middle)) }; },
  flat: (h, palm) => ({ middle: vec(0, h.knuckle, palm), far: (p) => palm - p.z }),
  knob: (h, palm) => { const r = 0.026, c = vec(0.004, h.knuckle, palm + r); return { middle: c, far: (p) => p.distanceTo(c) - r }; },
  radio: (h, palm) => { const y = h.knuckle - 0.01; return { middle: vec(0, y, palm + 0.017), far: box(vec(-0.06, y - 0.029, palm), vec(0.09, y + 0.029, palm + 0.034)) }; },
  // A crate from underneath: its side against the palm, its weight on the bent fingers.
  edge: (h, palm) => { const y = h.knuckle + h.fingers[1].thick[0] * 0.6; return { middle: vec(0, y, palm), far: box(vec(-0.5, y - 0.6, palm), vec(0.5, y, palm + 0.6)) }; },
  // The edge of a sheet or a frame, between the fingers and the heel of the hand.
  panel: (h, palm) => { const y = h.knuckle; return { middle: vec(0, y, palm), far: box(vec(-0.5, y - 0.02, palm), vec(0.5, y + 0.02, palm + 0.6)) }; },
  // A folded barrier by its rim: the palm on its side, the fingers hooked underneath, the thumb on top. Its rim is 68 mm thick; 23 mm further in the leaf lies on it, 40 mm higher.
  board: (h, palm) => { const y = h.knuckle + h.fingers[1].thick[0] * 0.6, rim = box(vec(-0.5, y - 0.068, palm), vec(0.5, y, palm + 0.6)), leaf = box(vec(-0.5, y - 0.108, palm + 0.023), vec(0.5, y - 0.05, palm + 0.6)); return { middle: vec(0, y, palm), far: (p) => Math.min(rim(p), leaf(p)) }; },
  // The same rim from below: it rests on the palm and the roots of the fingers, and the thumb comes over the top.
  tray: (h, palm) => { const y = h.knuckle - 0.03, rim = box(vec(-0.5, y, palm), vec(0.5, y + 0.6, palm + 0.068)), leaf = box(vec(-0.5, y + 0.023, palm + 0.05), vec(0.5, y + 0.6, palm + 0.108)); return { middle: vec(0, y, palm), far: (p) => Math.min(rim(p), leaf(p)) }; },
  pinch: tab(0.02, 0.03),
};
/** Skin gives a little under a load: this much counts as touching. The pad of the palm gives more. */
export const GIVE = 0.0015, PAD = 0.004;

/** Joint by joint, how far each finger bends when there is nothing for it to shut on. First finger to little finger. */
const OPEN: Partial<Record<HoldName, readonly (readonly [number, number, number])[]>> = {
  relaxed: [[0.3, 0.42, 0.22], [0.38, 0.5, 0.26], [0.45, 0.56, 0.3], [0.5, 0.58, 0.3]],
  wave: [[0.04, 0.1, 0.06], [0, 0.08, 0.06], [0.03, 0.1, 0.08], [0.06, 0.14, 0.1]],
};
/** How far each joint of a finger can go. */
export const MOST = [1.5, 1.95, 1.25] as const;
/** A shut fist: how far the knuckles bend, the most and least the middle joints do, and the last joint's share of that. */
const FIST = { knuckle: 1.5, least: 1.3, most: 2.05, last: 0.55 } as const;
/** How fast each joint shuts beside the others. */
const PACE = [0.9, 1, 0.6] as const;
/** Over the top of a bar, towards the fingertips coming the other way. */
const ROUND = [-0.55, 0.8, -0.1] as const;
/** Where the thumb likes to be, whether it shuts on the thing too, and which way it bends to do that. */
const THUMB: Record<HoldName, { way: readonly [number, number, number]; touch: boolean; over?: readonly [number, number, number] }> = {
  relaxed: { way: [0.42, 0.86, 0.3], touch: false }, wave: { way: [0.72, 0.68, 0.12], touch: false }, flat: { way: [0.75, 0.6, -0.25], touch: false }, thumb: { way: [0.98, 0.15, 0.05], touch: false },
  bar: { way: [0.25, 0.4, 0.88], touch: true, over: ROUND }, tool: { way: [0.25, 0.45, 0.85], touch: true, over: ROUND }, mug: { way: [0.4, 0.2, 0.9], touch: true, over: ROUND }, rail: { way: [0.8, -0.2, 0.5], touch: true, over: [-0.3, 0.5, 0.8] }, knob: { way: [0.2, 0.55, 0.8], touch: true, over: ROUND }, lever: { way: [0.3, 0.5, 0.8], touch: true, over: ROUND }, radio: { way: [0.45, 0.3, 0.85], touch: true, over: ROUND },
  edge: { way: [0.42, 0.88, -0.2], touch: false }, panel: { way: [0.8, 0.1, 0.6], touch: true }, board: { way: [0.8, 0.1, 0.45], touch: true }, tray: { way: [0.6, 0.15, 0.75], touch: true }, pinch: { way: [0.35, 0.5, 0.79], touch: true, over: [-0.3, 0.9, 0.3] }, point: { way: [0.2, 0.6, 0.78], touch: false }, fist: { way: [0.2, 0.35, 0.9], touch: false, over: [-0.6, 0.8, -0.1] },
};

/** Straight across the thing instead of up beside it. */
const ACROSS: (typeof THUMB)[HoldName] = { way: [0.5, 0, 0.9], touch: true, over: ROUND };
/**
 * People whose own hand does not suit a hold as everybody else has it, by name. `old`: they keep the fist they had before, because
 * the new one opens a tear at the medic's knuckles. The rigger's thumb, and a little of Rosa's, stood up beside a mug.
 */
export const OWN_WAY: Readonly<Record<string, Partial<Record<HoldName, 'old' | typeof ACROSS>>>> = {
  Medic: { tool: 'old', lever: 'old' }, Rigger: { mug: ACROSS }, Rosa: { mug: ACROSS },
};
export const keepsOld = (h: HandSize, name: HoldName) => OWN_WAY[h.who]?.[name] === 'old';

/** A shut hand, ready to use: a turn for each of its fifteen finger bones, and where the middle of the thing is from the wrist. */
export interface HandPose { readonly turns: readonly THREE.Quaternion[]; readonly middle: V; /** The thing as it sits in this hand, if there is one. */ readonly thing: Thing | null }

export function shapeHand(h: HandSize, name: HoldName): HandPose {
  if (name !== 'pinch') return shapeOn(h, name, THINGS[name]).pose;
  let best: ReturnType<typeof shapeOn> | null = null; for (const [up, clear] of TABS) { const got = shapeOn(h, name, tab(up, clear)); if (!best || got.off < best.off) best = got; }
  return best!.pose;
}
/** `off`: how badly the thumb and the first two fingers of a pinch miss their own faces of the thing. */
function shapeOn(h: HandSize, name: HoldName, make: (typeof THINGS)[HoldName]): { pose: HandPose; off: number } {
  const axes = handAxes(h.side), bend = vec().crossVectors(axes.along, axes.out).normalize();
  const own = (p: V, to = vec()) => to.set(p.x * axes.side.x + p.z * axes.side.z, p.y, p.x * axes.out.x + p.z * axes.out.z), real = (x: number, y: number, z: number) => vec().addScaledVector(axes.side, x).addScaledVector(axes.along, y).addScaledVector(axes.out, z);
  // Gripped in the whole hand: the pad of the palm and the roots of the fingers press flat against it.
  const round = ['bar', 'tool', 'lever', 'mug', 'rail', 'radio'].includes(name);
  const turns: THREE.Quaternion[] = [], solid: { a: V; b: V; r: number }[] = [], poses: Bent[] = [];
  // Straight out from the knuckle, keeping a little of its own spread.
  const lines = h.fingers.map((f) => { const rest = f.at[1].clone().sub(f.at[0]), spread = clamp(Math.atan2(rest.dot(axes.side), rest.y), -0.2, 0.2) * (name === 'wave' ? 1.3 : name === 'flat' ? 1 : 0.45) + (name === 'knob' ? clamp(-f.at[0].dot(axes.side) / (h.knuckle * 1.3), -0.3, 0.3) : 0), way = real(Math.sin(spread), Math.cos(spread), 0); return { f, way, long: [0, 1, 2].map((n) => f.at[n + 1].distanceTo(f.at[n])), was: [0, 1, 2].map((n) => f.at[n + 1].clone().sub(f.at[n]).normalize()) }; });
  /** A finger bent like this: its joints, and how each bone has turned from where it rests. */
  type Line = (typeof lines)[number]; interface Bent { ends: readonly V[]; turned: readonly THREE.Quaternion[] }
  const bent = (l: Line, a: readonly number[]): Bent => { const ends = [l.f.at[0].clone()], turned: THREE.Quaternion[] = []; let sum = 0; for (let n = 0; n < 3; n++) { sum += a[n]; const q = new THREE.Quaternion().setFromAxisAngle(bend, sum); ends.push(ends[n].clone().addScaledVector(l.way.clone().applyQuaternion(q), l.long[n])); turned.push(q.multiply(new THREE.Quaternion().setFromUnitVectors(l.was[n], l.way))); } return { ends, turned }; };
  const moved = vec(), part = vec();
  const skinAt = (d: Digit, b: Bent, i: number) => { const { p, w } = d.skin[i]; moved.copy(p).multiplyScalar(1 - w[0] - w[1] - w[2]); for (let n = 0; n < 3; n++) if (w[n] > 0) moved.addScaledVector(part.copy(p).sub(d.at[n]).applyQuaternion(b.turned[n]).add(b.ends[n]), w[n]); return own(moved, moved); };
  /** The skin nearest to a thing, or furthest into it, from bone `from` to the tip. */
  const nearest = (d: Digit, b: Bent, from: number, far: (p: V) => number, every = 1) => { let least = Infinity; for (let i = 0; i < d.skin.length; i += every) { const { w } = d.skin[i]; if ((from < 1 ? w[0] : 0) + (from < 2 ? w[1] : 0) + w[2] >= 0.5) least = Math.min(least, far(skinAt(d, b, i))); } return least; };
  /** Which bones of a finger are against it. The fold at the root of a finger squashes, so it does not count. */
  const touching = (l: Line, b: Bent, far: (p: V) => number, root = true) => { let most = -1; l.f.skin.forEach(({ p, w }, i) => { const n = w[2] >= 0.5 ? 2 : w[1] >= 0.5 ? 1 : w[0] >= 0.6 && root && p.distanceTo(l.f.at[0]) > l.long[0] * 0.45 ? 0 : -1; if (n > most && far(skinAt(l.f, b, i)) < (round && !n ? -0.003 : -GIVE)) most = n; }); return most; };
  // Put the thing down on the skin of the open hand, wherever that is on this one.
  let thing = make?.(h, h.palm) ?? null;
  const START = -0.2;
  let raised = 0; const seat = (): void => {
    if (!make) return; const ready = lines.map((l) => bent(l, [START, 0, 0])), flat = lines.map((l) => bent(l, [name === 'flat' ? 0 : 0.1, 0, 0])); let low = h.palm - 0.04, high = h.palm + 0.07;
    const free = (t: Thing) => lines.every((l, i) => touching(l, ready[i], t.far) < 0 && l.f.skin.every(({ w }, k) => w[1] + w[2] > 0.3 || t.far(skinAt(l.f, flat[i], k)) > -(round ? PAD * 1.5 : GIVE))) && (!round || h.pad.every((q) => t.far(q) > -PAD));
    for (let n = 0; n < 9; n++) { const at = (low + high) / 2; if (free(make(h, at))) high = at; else low = at; }
    thing = make(h, high + raised);
  };
  seat();
  const solidAt = (p: V) => thing!.far(p);
  const close = (l: Line, i: number, most: readonly number[] = MOST, root = true): { angles: number[]; met: boolean } => {
    const free = OPEN[name]?.[i] ?? (name === 'point' && i === 0 ? [0.02, 0.05, 0.03] : null); if (free) return { angles: [...free], met: true };
    // All three joints shut together, as a hand does. When a part of the finger meets the thing, the joints behind it stop and the rest carry on round.
    if (!thing) {
      // A fist on nothing: long fingers fold further than short ones before the tips are on the palm.
      const knuckle = FIST.knuckle + i * 0.02, [, a, b] = l.long; let fold = FIST.least; const tip = (t: number) => a * Math.sin(knuckle + t) + b * Math.sin(knuckle + t * (1 + FIST.last)) + l.long[0] * Math.sin(knuckle);
      while (fold < FIST.most && tip(fold) > l.f.thick[2]) fold += 0.02; return { angles: [knuckle, fold, fold * FIST.last], met: true };
    }
    const angles = [START, 0, 0], done = [false, false, false]; let met = false;
    for (let step = 0.1, n = 0; n < 200 && !done[2]; n++) {
      const next = angles.map((a, k) => (done[k] ? a : Math.max(a, Math.min(most[k], a + step * PACE[k])))); const on = touching(l, bent(l, next), solidAt, root);
      if (on >= 0 && step > 0.013) { step /= 2; continue; }
      if (on >= 0) { met = true; for (let k = 0; k <= on; k++) done[k] = true; step = 0.1; continue; }
      if (next.every((a, k) => a === angles[k])) break; next.forEach((a, k) => { angles[k] = a; });
    }
    // Its knuckle nearer the wrist than the thing is, a little finger would stay out straight: it presses its root against it and goes on round.
    if (round && root && i === 3 && angles[0] < 0.2) return close(l, i, most, false);
    return { angles, met };
  };
  const settle = () => {
    turns.length = solid.length = poses.length = 0; const shut = lines.map((l, i) => close(l, i)), beside = (i: number, by: number, more: number) => { shut[i] = close(lines[i], i, shut[by].angles.map((a, n) => Math.min(MOST[n], a + more))); };
    // A finger with nothing to shut on goes along with the one beside it, and a little finger never goes far past the ring finger.
    if (thing) { for (const i of [2, 1, 0]) if (!shut[i].met && shut[i + 1].met) beside(i, i + 1, 0.1); if (!shut[3].met || shut[3].angles.some((a, n) => a > shut[2].angles[n] + 0.6)) beside(3, 2, shut[3].met ? 0.6 : 0.2); }
  lines.forEach((l, i) => {
    const b = bent(l, shut[i].angles); poses.push(b); for (let n = 0; n < 3; n++) solid.push({ a: b.ends[n], b: b.ends[n + 1], r: l.f.thick[n] });
    let parent = new THREE.Quaternion(); for (let n = 0; n < 3; n++) { const now = b.turned[n].clone().multiply(l.f.rest[n]); turns.push(parent.clone().invert().multiply(now)); parent = now; }
  });
  };
  settle();
  // The thumb: tried every way it can go, for the one that lies on the thing, clear of the fingers, nearest to where a thumb likes to be.
  const t = h.thumb, own1 = OWN_WAY[h.who]?.[name], style = own1 && own1 !== 'old' ? own1 : THUMB[name], like = real(...style.way).normalize(), long = [0, 1, 2].map((n) => t.at[n + 1].distanceTo(t.at[n])), was = [0, 1, 2].map((n) => t.at[n + 1].clone().sub(t.at[n]).normalize()), works = style.touch || name === 'point' || name === 'fist', few = Math.max(1, Math.floor(t.skin.length / 130)), root = style.touch ? 1 : 0;
  const slim = ['bar', 'tool', 'lever'].includes(name), tip = vec();
  let chain: THREE.Quaternion[] = was.map(() => new THREE.Quaternion());
  const way = (at: readonly number[], every: number, least: number): { cost: number; turned: THREE.Quaternion[] } | null => {
    const [a, b, b2, b3] = at, base = like.clone().addScaledVector(axes.side, a * 0.16).addScaledVector(axes.out, b * 0.16).normalize(); if (base.angleTo(was[0]) > 1.3 || b2 < 0 || b3 < 0 || b2 > (name === 'fist' ? 1.5 : 1.1) || b3 > (name === 'fist' ? 1.3 : 1)) return null;
    const over = real(...(style.over ?? ([-0.75, 0, works ? 0.25 : 0] as const))); over.addScaledVector(base, -over.dot(base)).normalize(); const pivot = vec().crossVectors(base, over).normalize(), bend2 = works ? b2 : 0.05, bend3 = works ? b3 : name === 'thumb' ? -0.2 : 0.08;
    const ways = [base, base.clone().applyAxisAngle(pivot, bend2), base.clone().applyAxisAngle(pivot, bend2 + bend3)], ends = [t.at[0].clone()]; ways.forEach((w, n) => ends.push(ends[n].clone().addScaledVector(w, long[n])));
    let cost = base.angleTo(like) * 0.012 + (bend2 + bend3) * 0.0015;
    for (let n = 1; n < 3; n++) for (let k = 0; k <= 4; k++) { const q = ends[n].clone().lerp(ends[n + 1], k / 4); for (const s of solid) { const d = s.b.clone().sub(s.a), u = clamp(q.clone().sub(s.a).dot(d) / d.lengthSq(), 0, 1), gap = q.distanceTo(s.a.clone().addScaledVector(d, u)) - s.r - t.thick[n]; if (gap < 0) cost -= gap * 2.5; } }
    // In a fist it lies across the front of the first two fingers; pointing, across the shut middle finger.
    if (name === 'fist') { const [m, o] = [solid[1], solid[4]], on = m.a.clone().lerp(m.b, 0.6).lerp(o.a.clone().lerp(o.b, 0.6), 0.35); cost += ends[3].distanceTo(on.addScaledVector(axes.out, (t.thick[2] + m.r) * 0.8).addScaledVector(axes.along, -(t.thick[2] + m.r) * 0.3)) * 0.5; const end = ends[2].clone().lerp(ends[3], 0.6); cost += Math.abs(Math.min(...[m, o].map((b) => { const d = b.b.clone().sub(b.a); return end.distanceTo(b.a.clone().addScaledVector(d, clamp(end.clone().sub(b.a).dot(d) / d.lengthSq(), 0, 1))) - b.r; })) - t.thick[2]) * 1.2; }
    if (name === 'point') { const m = solid[4]; cost += Math.abs(ends[3].distanceTo(m.a.clone().lerp(m.b, 0.5)) - t.thick[2] - m.r) * 1.2; }
    // Round a bar it goes over the top, to the fingertips coming the other way.
    if (slim) cost += Math.max(0, thing!.middle.y + 0.012 - own(ends[3], tip).y) * 0.3;
    // A tab lies between the two: the end of the thumb stays on its own face of it.
    if (name === 'pinch') { own(ends[3], tip); cost += Math.max(0, tip.y - (thing!.middle.y - 0.004 - t.thick[2] * 0.6)) * 3 + Math.max(0, thing!.middle.z - 0.029 + 0.006 - tip.z) * 2; }
    // The thumb stays on its own side of the sheet under a rail.
    if (name === 'rail') for (const k of [2, 3]) { own(ends[k], tip); if (below(tip, thing!.middle) > -0.005) cost += Math.max(0, t.thick[k - 1] * 0.7 + 0.001 - beside(tip, thing!.middle)) * 15; }
    if (cost >= least) return null; const turned = ways.map((w, n) => new THREE.Quaternion().setFromUnitVectors(was[n], w));
    if (thing) { const pose = { ends, turned }; cost += Math.max(0, -GIVE - nearest(t, pose, root, thing.far, every)) * 12; if (root) cost += Math.max(0, -0.003 - nearest(t, pose, 0, thing.far, every)) * 12; if (cost < least && style.touch) cost += Math.abs(nearest(t, pose, 2, thing.far, every)) * 2; }
    return cost < least ? { cost, turned } : null;
  };
  // Roughly all round first, then closer and closer about the best.
  const rough = Math.max(1, Math.floor(t.skin.length / 45)), bendy = works ? [0, 0.5, 1] : [0], last = works ? [0, 0.45, 0.9] : [0]; 
  const search = () => {
    let best = Infinity, spot = [0, 0, 0, 0];
  for (const a of [-4, -2, 0, 2, 4]) for (const b of [-4, -2, 0, 2, 4]) for (const c of bendy) for (const d of last) { const got = way([a, b, c, d], rough, best); if (got) { best = got.cost; chain = got.turned; spot = [a, b, c, d]; } }
    best = Infinity;
  for (const size of [1, 0.5, 0.25, 0.12]) { const from = spot; if (size < 0.2) best = Infinity; const turns3 = [-1, 0, 1]; for (const a of turns3) for (const b of turns3) for (const c of works ? turns3 : [0]) for (const d of works ? turns3 : [0]) { const at = [from[0] + a * size, from[1] + b * size, from[2] + c * size * 0.25, from[3] + d * size * 0.22], got = way(at, size < 0.2 ? 1 : few, best); if (got) { best = got.cost; chain = got.turned; spot = at; } } }
  };
  search();
  // The web of the thumb goes with thumb and finger both, and laid flat a hand also rests on the ball of its thumb. Where that is too deep the thing sits further out.
  for (let n = 0; thing && n < 5; n++) {
    const ends = [t.at[0].clone()]; chain.forEach((q, k) => ends.push(ends[k].clone().add(t.at[k + 1].clone().sub(t.at[k]).applyQuaternion(q)))); const all = [...poses, { ends, turned: chain }], joints = [...h.fingers, t]; let deep = -nearest(t, all[4], root, thing.far); if (root) t.skin.forEach(({ p, w }, i) => { if (w[0] > 0.5 && p.distanceTo(t.at[0]) > long[0] * 0.5) deep = Math.max(deep, -thing!.far(skinAt(t, all[4], i))); });
    for (const { p, w } of h.web) { moved.copy(p).multiplyScalar(1 - w.reduce((x, y) => x + y, 0)); w.forEach((v, i) => { if (v > 0) { const f = Math.floor(i / 3), k = i % 3; moved.addScaledVector(part.copy(p).sub(joints[f].at[k]).applyQuaternion(all[f].turned[k]).add(all[f].ends[k]), v); } }); deep = Math.max(deep, -thing.far(own(moved, moved))); }
    if (deep < 0.0035) break; raised += deep - (round ? (n ? 0.003 : 0.0026) : 0.0025); seat(); settle(); if (style.touch) search();
  }
  let parent = new THREE.Quaternion(); chain.forEach((q, n) => { const now = q.clone().multiply(t.rest[n]); turns.push(parent.clone().invert().multiply(now)); parent = now; });
  const m = thing?.middle ?? vec(0, h.knuckle * 0.96, h.palm + 0.016);
  let off = 0;
  if (name === 'pinch') {
    const ends = [t.at[0].clone()]; chain.forEach((q, k) => ends.push(ends[k].clone().add(t.at[k + 1].clone().sub(t.at[k]).applyQuaternion(q)))); const thumb = { ends, turned: chain };
    // Skin on the wrong face is as bad as skin that is not there.
    const miss = (d: Digit, b: Bent, face: number) => { let least = Infinity, wrong = false; for (let i = 0; i < d.skin.length; i++) { const { w } = d.skin[i]; if (w[1] + w[2] < 0.5) continue; const q = skinAt(d, b, i), far = thing!.far(q); if (far < least) { least = far; wrong = Math.sign(q.y - thing!.middle.y) !== face; } } return Math.max(0, least) + Math.max(0, -least - 0.003) + (wrong ? 0.05 : 0); };
    off = Math.max(miss(t, thumb, -1), miss(h.fingers[0], poses[0], 1), miss(h.fingers[1], poses[1], 1));
  }
  return { pose: { turns, middle: real(m.x, m.y, m.z), thing }, off };
}

/** Bones moved by a pose, in the order of its turns. */
export const handBones = (side: Side) => [...FINGERS, 'thumb'].flatMap((n) => [1, 2, 3].map((j) => `${n}${j}${side}`));
const sizes = new WeakMap<object, Partial<Record<Side, HandSize>>>(), poses = new WeakMap<HandSize, Partial<Record<HoldName, HandPose>>>();
/** Measured once for each model, however many of them are in the yard. */
export function handOf(model: THREE.Object3D, side: Side): HandSize {
  let key: object = model; model.traverse((o) => { if (key === model && o instanceof THREE.SkinnedMesh) key = o.geometry; });
  const got = sizes.get(key) ?? {}; sizes.set(key, got); return (got[side] ??= measureHand(model, side));
}
export function handPose(h: HandSize, name: HoldName): HandPose { const got = poses.get(h) ?? {}; poses.set(h, got); return (got[name] ??= shapeHand(h, name)); }
