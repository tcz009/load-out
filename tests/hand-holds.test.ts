import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { mendHands } from '../src/render/crew-hands';
import { CREW_SKINS, type CrewSkinId } from '../src/render/crew-skin';
import { handAxes, handBones, handOf, handPose, keepsOld, MOST, NOT_YET, type HandPose, type HoldName, type Side } from '../src/render/hand-holds';
import { JimArm, handFrame } from '../src/render/jim-arm';
import { jimV3WithoutPictures } from './jim-v3-fixture';

/** Who carries gates so far. Measure whoever comes next before they take one: on three others the first or little finger still goes 4 to 7 mm into the rail. */
const GATES: string[] = ['jake', 'colin'];
const PEOPLE = ['jim', ...Object.keys(CREW_SKINS)] as ('jim' | CrewSkinId)[], FINGERS = ['index', 'middle', 'ring', 'pinky'], DIGITS = [...FINGERS, 'thumb'], HELD: HoldName[] = ['flat', 'pinch', 'bar', 'edge', 'panel', 'board', 'tray', 'tool', 'lever', 'knob', 'radio', 'mug', 'rail'], EMPTY: HoldName[] = ['relaxed', 'wave', 'point', 'thumb', 'fist'];
async function person(id: (typeof PEOPLE)[number]): Promise<T.Object3D> {
  const file = id === 'jim' ? jimV3WithoutPictures() : jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS[id]}`, import.meta.url)));
  const { scene } = await new GLTFLoader().parseAsync(file, ''); mendHands(scene, id === 'dj'); scene.updateMatrixWorld(true); return scene;
}
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), mm = (n: number) => `${Math.round(n * 1000)} mm`;
/** Skin that may be pressed in, and a gap that may be left, before anybody would notice. */
const DEEP = 0.004, GAP = 0.004;
/** Gripped, not pinched: how far round from the palm the fingertips go, in degrees, first three fingers taken together. Jim's floor is above the pinch that was refused on 30 December (138, 153, 162). Shorter or fatter fingers cannot go as far round the same bar. */
const ROUND: Partial<Record<HoldName, { jim: number; all: number }>> = { bar: { jim: 160, all: 110 }, tool: { jim: 180, all: 130 }, lever: { jim: 195, all: 150 } }, GRIPPED: HoldName[] = ['bar', 'tool', 'lever', 'radio', 'mug', 'rail'];

/** Everything wrong with a hand as it is now, in plain words. `thing` is what is in it. */
function faults(model: T.Object3D, side: Side, name: HoldName, pose: HandPose, who = ''): string[] {
  const out: string[] = [], hand = model.getObjectByName(`hand${side}`)!, axes = handAxes(side), size = handOf(model, side), p = V(); model.updateMatrixWorld(true);
  const own = (world: T.Vector3) => { const q = hand.worldToLocal(world); return V(q.dot(axes.side), q.y, q.dot(axes.out)); }, at = (n: string) => own(model.getObjectByName(n + side)!.getWorldPosition(V()));
  const skin = new Map(DIGITS.map((f) => [f, [] as { q: T.Vector3; root: boolean; outer: boolean }[]]));
  const palm: T.Vector3[] = [];
  model.traverse((s) => {
    if (!(s instanceof T.SkinnedMesh) || /_Far|_Kit/.test(s.name)) return; const { skinIndex, skinWeight } = s.geometry.attributes, bone = s.skeleton.bones.map((b) => { const f = DIGITS.find((d) => new RegExp(`^${d}[123]${side}$`).test(b.name)); return f ? { f, n: Number(b.name.at(-2)) } : null; });
    // The bed of the hand: the palm itself, the roots of the fingers and the ball of the thumb.
    const bed = s.skeleton.bones.map((b) => b.name === `hand${side}` || [...DIGITS].some((d) => b.name === `${d}1${side}`));
    for (let i = 0; i < skinIndex.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (bed[skinIndex.getComponent(i, c)]) w += skinWeight.getComponent(i, c); if (w > 0.9) { const q = own(s.localToWorld(s.getVertexPosition(i, p))); if (q.z > 0 && q.y > size.knuckle * 0.3 && q.y < size.knuckle) palm.push(q); } }
    for (let i = 0; i < skinIndex.count; i++) for (let c = 0; c < 4; c++) { const b = bone[skinIndex.getComponent(i, c)]; if (b && skinWeight.getComponent(i, c) > 0.5) skin.get(b.f)!.push({ q: own(s.localToWorld(s.getVertexPosition(i, p))), root: b.n === 1, outer: b.n > 1 }); }
  });
  // The fold at the root of a finger squashes against what it holds; only the skin beyond it counts.
  for (const f of DIGITS) { const [a, b] = [at(`${f}1`), at(`${f}2`)]; for (const s of skin.get(f)!) s.root &&= s.q.distanceTo(a) < a.distanceTo(b) * 0.5; }
  const tips = new Map<string, T.Vector3>();
  // Joints: only ever inwards, and no further than a finger goes.
  const ways: T.Vector3[] = [];
  for (const [i, f] of FINGERS.entries()) {
    const j = [1, 2, 3].map((n) => at(f + n)), rest = size.fingers[i], tip = own(model.getObjectByName(`${f}3${side}`)!.localToWorld(rest.at[3].clone().sub(rest.at[2]).applyQuaternion(rest.rest[2].clone().invert()))); tips.set(f, tip.clone()); const line = [V(0, 1, 0), j[1].clone().sub(j[0]), j[2].clone().sub(j[1]), tip.sub(j[2])].map((v) => v.normalize());
    for (let n = 0; n < 3; n++) { const [a, b] = [line[n], line[n + 1]], bend = Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z); if (bend < (n ? -0.2 : -0.4)) out.push(`${f} joint ${n + 1} bent backwards ${bend.toFixed(2)}`); if (bend > MOST[n] + (n ? 0.35 : 0.2)) out.push(`${f} joint ${n + 1} bent too far ${bend.toFixed(2)}`); }
    ways.push(line[1]); if (i && Math.abs(Math.atan2(line[1].x, Math.hypot(line[1].y, line[1].z)) - Math.atan2(ways[i - 1].x, Math.hypot(ways[i - 1].y, ways[i - 1].z))) > 0.5) out.push(`${f} spread away from the finger beside it`);
  }
  if (pose.thing) {
    const near = DIGITS.map((f) => { const d = skin.get(f)!.map(({ q, root, outer }) => ({ far: pose.thing!.far(q), root, outer })); return { f, deep: Math.min(...d.filter((s) => !s.root).map((s) => s.far)), on: Math.min(...d.filter((s) => name === 'flat' || s.outer).map((s) => s.far)) }; });
    for (const n of near) if (n.deep < -DEEP) out.push(`${n.f} ${mm(-n.deep)} inside it`);
    // A small ball is held by two fingers and the thumb. On everything else at least three are on it, and the last, often a short little finger, is all but.
    const on = near.slice(0, 4).filter((n) => n.on <= GAP).length; if (name === 'pinch' ? near.slice(0, 2).some((n) => n.on > GAP) : on < (name === 'knob' ? 2 : 3) || (name !== 'knob' && near.slice(0, 4).some((n) => n.on > 0.01))) out.push(`only ${on} fingers touch: ${near.map((n) => `${n.f} ${mm(n.on)}`).join(', ')}`);
    if (!['flat', 'edge'].includes(name) && near[4].on > 0.008 && !(name === 'knob' && FINGERS.some((f) => skin.get(f)!.some((a) => a.outer && skin.get('thumb')!.some((b) => b.outer && a.q.distanceTo(b.q) < 0.008))))) out.push(`thumb ${mm(near[4].on)} off it`);
    // Thumb on one face, fingers on the other, and the two that have nothing to hold bent out of the way.
    if (name === 'pinch') { const c = pose.thing.middle, face = (f: (typeof DIGITS)[number]) => { const s = skin.get(f)!.filter((k) => k.outer).reduce((a, b) => (pose.thing!.far(a.q) < pose.thing!.far(b.q) ? a : b)); return Math.sign(s.q.y - c.y); }; if (face('index') !== 1 || face('middle') !== 1 || face('thumb') !== -1) out.push('thumb and fingers on the same face'); for (const f of ['ring', 'pinky']) if (at(`${f}3`).z - at(`${f}1`).z < 0.012) out.push(`${f} stiff and straight`); }
    if (GRIPPED.includes(name)) {
      let bed = Infinity; for (const q of palm) bed = Math.min(bed, pose.thing.far(q)); if (bed > GAP) out.push(`${mm(bed)} off the palm`);
      const round = ROUND[name]; if (round) { const c = pose.thing.middle, far = FINGERS.slice(0, 3).map((f) => { const t = tips.get(f)!, a = Math.atan2(t.y - c.y, c.z - t.z) * (180 / Math.PI); return a < 0 ? a + 360 : a; }).reduce((a, b) => a + b, 0) / 3; if (far < (who === 'jim' ? round.jim : round.all)) out.push(`fingers only ${Math.round(far)} degrees round it`); }
    }
  }
  if (name === 'relaxed' || name === 'wave') for (const f of FINGERS) { const s = at(`${f}3`).z - at(`${f}1`).z; if (name === 'relaxed' && s < 0.012) out.push(`${f} stiff and straight`); if (name === 'wave' && s > 0.05) out.push(`${f} shut`); }
  if (name === 'thumb' || name === 'point' || name === 'fist') {
    for (const f of name === 'point' ? FINGERS.slice(1) : FINGERS) { const y = at(`${f}3`).y; if (y > size.knuckle + 0.03) out.push(`${f} not shut`); const least = Math.min(...skin.get(f)!.filter((s) => !s.root && s.q.y < size.knuckle * 0.95).map((s) => Math.abs(s.q.z - size.palm))); if (least > 0.02) out.push(`${f} hangs ${mm(least)} off the palm`); }
    const way = at('thumb3').sub(at('thumb1')).normalize(); if (name === 'thumb' && way.x < 0.7) out.push('thumb not up'); 
    if (name === 'fist') {
      // The end of the thumb lies against the middle of the first or second finger, neither off it nor in it.
      const d = size.thumb, end = own(model.getObjectByName(`thumb3${side}`)!.localToWorld(d.at[3].clone().sub(d.at[2]).multiplyScalar(0.6).applyQuaternion(d.rest[2].clone().invert()))), gap = Math.min(...[0, 1].map((i) => { const [a, b] = [at(`${FINGERS[i]}2`), at(`${FINGERS[i]}3`)]; return new T.Line3(a, b).closestPointToPoint(end, true, V()).distanceTo(end) - size.fingers[i].thick[1] - d.thick[2]; }));
      if (Math.abs(gap) > 0.01) out.push(`thumb ${mm(gap)} from lying across the fingers`);
    }
  }
  return out;
}
const wear = (model: T.Object3D, side: Side, pose: HandPose, turn: (q: T.Quaternion, i: number) => T.Quaternion = (q) => q) => handBones(side).forEach((n, i) => model.getObjectByName(n)!.quaternion.copy(turn(pose.turns[i].clone(), i)));

describe('every hold in every hand', () => {
  it.each(PEOPLE)('%s: fingers shut on the thing and nothing goes through it', async (id) => {
    const model = await person(id), wrong: string[] = [];
    for (const side of ['L', 'R'] as const) for (const name of [...HELD.filter((n) => n !== 'rail' || GATES.includes(id)), ...EMPTY]) { const pose = handPose(handOf(model, side), name); wear(model, side, pose); wrong.push(...faults(model, side, name, pose, id).map((f) => `${side} ${name}: ${f}`)); }
    expect(wrong).toEqual([]);
  }, 60000);
});

describe('what the judge refuses', () => {
  it('fingers left straight, shut too far, bent back or spread', async () => {
    const model = await person('jim'), size = handOf(model, 'R'), bar = handPose(size, 'bar'), none = new T.Quaternion(), judge = () => faults(model, 'R', 'bar', bar).join('; ');
    wear(model, 'R', bar); expect(judge()).toBe('');
    wear(model, 'R', bar, (q, i) => (i < 12 ? none.clone().slerp(q, 0.15) : q)); expect(judge()).toMatch(/touch/);
    wear(model, 'R', bar, (q, i) => (i < 12 && i % 3 ? q.multiply(q.clone().slerp(none, 0.5)) : q)); expect(judge()).toMatch(/inside/);
    wear(model, 'R', bar, (q, i) => (i < 12 && i % 3 === 1 ? q.invert() : q)); expect(judge()).toMatch(/backwards/);
    const axes = handAxes('R'); wear(model, 'R', bar, (q, i) => (i === 0 ? new T.Quaternion().setFromAxisAngle(axes.out, 1).multiply(q) : q)); expect(judge()).toMatch(/spread/);
  }, 60000);
  it('a bar pinched in the fingertips, or held off the palm', async () => {
    const model = await person('jim'), size = handOf(model, 'R'), bar = handPose(size, 'bar'), up = (y: number, z: number): HandPose => ({ ...bar, thing: { middle: bar.thing!.middle.clone().add(V(0, y, z)), far: (p) => bar.thing!.far(p.clone().sub(V(0, y, z))) } }), judge = (pose: HandPose) => faults(model, 'R', 'bar', pose, 'jim').join('; ');
    // The hold on the sheet that was refused: the bar at the knuckles, the fingers hooked over it.
    const hook = [[0.21, 1.29, 0.77], [0.24, 1.31, 0.8], [0.37, 1.2, 0.72], [0.58, 0.86, 0.52]], pivot = V().crossVectors(handAxes('R').along, handAxes('R').out).normalize();
    wear(model, 'R', bar); FINGERS.forEach((f, i) => { let before = new T.Quaternion(), sum = 0; hook[i].forEach((a, n) => { sum += a; const now = new T.Quaternion().setFromAxisAngle(pivot, sum).multiply(size.fingers[i].rest[n]); model.getObjectByName(`${f}${n + 1}R`)!.quaternion.copy(before.clone().invert().multiply(now)); before = now; }); });
    const c = bar.thing!.middle; expect(judge(up(0.091 - c.y, 0.046 - c.z))).toMatch(/degrees round it/);
    wear(model, 'R', bar); expect(judge(up(0, 0.02))).toMatch(/off the palm/);
  }, 60000);
  // One set of angles for everybody, and everything put at Jim's own fist: how it was.
  it.each(['terry', 'maya', 'colin', 'lee', 'rosa', 'medic'] as const)('%s: the old way of holding a bar', async (id) => {
    const model = await person(id), arm = new JimArm(model, 'R'), now = handPose(handOf(model, 'R'), 'bar'); arm.curl(0.8);
    const shift = now.thing!.middle.clone().sub(V(0, 0.088, 0.034)); expect(faults(model, 'R', 'bar', { ...now, thing: { middle: V(0, 0.088, 0.034), far: (p) => now.thing!.far(p.clone().add(shift)) } }).join('; ')).toMatch(/inside|touch/);
  }, 60000);
  it.each(['maya', 'terry'] as const)('%s: the old thumbs up', async (id) => {
    const model = await person(id); new JimArm(model, 'R').curl(1); expect(faults(model, 'R', 'thumb', handPose(handOf(model, 'R'), 'thumb'))).not.toEqual([]);
  }, 60000);
});

it.each(['jim', 'colin'] as const)('%s: goes from one hold to the next without a jump, and the wrist stays whole', async (id) => {
  const model = await person(id), arm = new JimArm(model, 'R'), bones = handBones('R').map((n) => model.getObjectByName(n)!), hand = model.getObjectByName('handR')!, still = [...arm.moves].map((b) => b.quaternion.clone()); let last: T.Quaternion[] | null = null, was: T.Vector3 | null = null, now = 0;
  for (const name of ['bar', 'tool', 'flat', 'mug', 'rail', 'lever'] as const) for (let n = 0; n < 40; n++) {
    arm.moves.forEach((b, i) => b.quaternion.copy(still[i])); now += 1 / 60; arm.grip(name, 1, now); arm.hold(V(-0.22, 1.15, 0.42), handFrame(V(0, 1, 0.1), V(0.25, 0, 1))); model.updateMatrixWorld(true);
    const at = hand.getWorldPosition(V()); if (last) { bones.forEach((b, i) => expect(b.quaternion.angleTo(last![i]), `${name} ${b.name}`).toBeLessThan(0.45)); expect(at.distanceTo(was!)).toBeLessThan(0.02); } last = bones.map((b) => b.quaternion.clone()); was = at;
    const fore = model.getObjectByName('forearmR')!.getWorldPosition(V()); expect(at.clone().sub(fore).angleTo(V(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()))), `${name} wrist`).toBeLessThan(0.9);
  }
}, 60000);

it('pointing and the wheel knob stay out of the game until the skin beside the first finger is mended', async () => {
  expect([...NOT_YET].sort()).toEqual(['knob', 'point']);
  const model = await person('jim'), arm = new JimArm(model, 'R'), bones = handBones('R').map((n) => model.getObjectByName(n)!), open = bones.map((b) => b.quaternion.clone()), moved = () => Math.max(...bones.map((b, i) => b.quaternion.angleTo(open[i])));
  for (const name of NOT_YET) { arm.grip(name, 1, 1); bones.forEach((b, i) => expect(b.quaternion.equals(open[i]), name + ' ' + b.name).toBe(true)); }
  arm.grip('bar', 1, 2); expect(moved()).toBeGreaterThan(0.3);
}, 60000);

describe('people whose own hand does not suit a hold, by name', () => {
  it('the medic keeps the old fist on a tool and a lever, exactly, and nobody else does', async () => {
    for (const id of PEOPLE) { const model = await person(id); for (const name of [...HELD, ...EMPTY]) expect(keepsOld(handOf(model, 'R'), name), `${id} ${name}`).toBe(id === 'medic' && (name === 'tool' || name === 'lever')); }
    for (const side of ['L', 'R'] as const) for (const name of ['tool', 'lever'] as const) {
      const [now, before] = [await person('medic'), await person('medic')], arm = new JimArm(now, side), old = new JimArm(before, side); arm.grip('bar', 1, 0.9); wear(now, side, { ...handPose(handOf(now, side), 'bar'), turns: handBones(side).map((n) => before.getObjectByName(n)!.quaternion.clone()) });
      arm.grip(name, 0.7, 1); old.curl(0.7); for (const n of handBones(side)) expect(now.getObjectByName(n)!.quaternion.equals(before.getObjectByName(n)!.quaternion), `${name} ${n}`).toBe(true);
      expect(arm.middle(V()).distanceTo(old.middle(V())), 'middle of the fist').toBeLessThan(1e-9);
    }
  }, 120000);
  it('a thumb lies round a mug, it does not stand up beside it', async () => {
    const up = (model: T.Object3D, side: Side) => { model.updateMatrixWorld(true); const hand = model.getObjectByName(`hand${side}`)!, at = [1, 2, 3].map((n) => hand.worldToLocal(model.getObjectByName(`thumb${n}${side}`)!.getWorldPosition(V()))); return Math.min(...[1, 2].map((n) => at[n].clone().sub(at[n - 1]).angleTo(handAxes(side).side) * (180 / Math.PI))); };
    for (const id of PEOPLE) for (const side of ['L', 'R'] as const) { const model = await person(id); wear(model, side, handPose(handOf(model, side), 'mug')); expect(up(model, side), `${id} ${side}`).toBeGreaterThan(50); }
    // The rigger's as it was refused on 30 December, shaped like everybody else's.
    const model = await person('rigger'), size = { ...handOf(model, 'R'), who: 'Anybody' }; wear(model, 'R', handPose(size, 'mug')); expect(up(model, 'R')).toBeLessThan(25);
  }, 120000);
});
