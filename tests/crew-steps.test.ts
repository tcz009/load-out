import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewTemplate } from '../src/render/crew-skin';
import { CARRY as HOW, CrewPose, PUT, STEPS, carryOf, handsOff, pickUp, planWalk, putDown, putSeconds, takeSeconds, wristsOn, type StepPoint } from '../src/render/crew-steps';
import { pedestrianClear } from '../src/render/pedestrian-nav';
import { ITEMS } from '../src/site-service/car-park-data';
import { HANDS, stepOnFoot, type OnFoot } from '../src/site-service/car-park-hands';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const DT = 1 / 60, CARRY = carryOf(.73), AHEAD = .55, V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), near = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
let model: CrewTemplate;
/** How far out the real cone and bollard go at every centimetre up, from the models in the game. */
const shape: Record<string, number[]> = {};
async function shapeOf(file: string): Promise<number[]> {
  const g = await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/assets/site-service-kit/${file}.glb`, import.meta.url))), ''), a = V(0, 0, 0), b = V(0, 0, 0), out: number[] = Array(120).fill(0); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position, i = m.geometry.index, n = i ? i.count : p.count; for (let k = 0; k < n; k++) { const e = k % 3 === 2 ? k - 2 : k + 1; a.fromBufferAttribute(p, i ? i.getX(k) : k).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, i ? i.getX(e) : e).applyMatrix4(m.matrixWorld); const steps = Math.max(1, Math.ceil(Math.abs(b.y - a.y) / .005)); for (let q = 0; q <= steps; q++) { const x = a.x + (b.x - a.x) * q / steps, y = a.y + (b.y - a.y) * q / steps, z = a.z + (b.z - a.z) * q / steps, at = Math.round(y * 100); if (at >= 0 && at < 120) out[at] = Math.max(out[at], Math.hypot(x, z)); } } });
  return out;
}
beforeAll(async () => { shape.cone = await shapeOf('traffic-cone-750'); shape.bollard = await shapeOf('site-bollard-portable'); model = readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS.terry}`, import.meta.url))), '')); });

/** The worst of every limb over a walk to a mark and a cone set down there, on the finished 3D person. */
function putOut(way: 'now' | 'old', from: StepPoint, startYaw: number, facing: number) {
  const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model), hands = new CrewPose(a), mark = { x: 0, z: 0 }, stand = { x: -Math.sin(facing) * AHEAD, z: -Math.cos(facing) * AHEAD };
  const worst = { turn: 0, workTurn: 0, side: 0, high: 0, twist: 0, hand: 0, slide: 0, ahead: 9, aside: 0 }, bone = (n: string) => skin.root.getObjectByName(n)!.getWorldPosition(V(0, 0, 0)); let last: { yaw: number; at: T.Vector3; feet: T.Vector3[]; hands: T.Vector3[]; down: boolean[] } | null = null;
  const frame = (work: boolean) => {
    hands.update(DT); if (way === 'old') a.pose(0, false, .6, 1, .8, { hands: [V(-.1, .8, .5), V(.1, .8, .5)] }); skin.update(DT); a.root.updateWorldMatrix(true, true);
    const yaw = a.root.rotation.y, feet = ['toeL', 'toeR'].map(bone), fists = ['handL', 'handR'].map(bone), down = (['L', 'R'] as const).map((s) => (skin as unknown as { feet: Record<string, { down: boolean }> }).feet[s].down);
    if (last) {
      const turn = Math.abs(near(last.yaw, yaw)) / DT; worst.turn = Math.max(worst.turn, turn); if (work) worst.workTurn = Math.max(worst.workTurn, turn);
      feet.forEach((f, i) => { const o = a.root.worldToLocal(f.clone()); worst.side = Math.max(worst.side, Math.abs(o.x)); if (work) worst.high = Math.max(worst.high, f.y); if (work && down[i] && last!.down[i]) worst.slide = Math.max(worst.slide, Math.hypot(f.x - last!.feet[i].x, f.z - last!.feet[i].z) / DT); });
      fists.forEach((f, i) => { if (work) worst.hand = Math.max(worst.hand, f.distanceTo(last!.hands[i]) / DT); });
      for (const s of ['L', 'R']) worst.twist = Math.max(worst.twist, Math.abs(near((skin as unknown as { feet: Record<string, { yaw: number }> }).feet[s].yaw, yaw)));
    }
    last = { yaw, at: a.root.position.clone(), feet, hands: fists, down };
  };
  a.root.position.set(from.x, 0, from.z); a.root.rotation.y = startYaw; hands.ask('carry', .05, wristsOn(0, CARRY.y, CARRY.z), 0, false, HOW.back); for (let i = 0; i < 30; i++) frame(false); last = null;
  if (way === 'old') { // what the job used to do: straight there, then the whole turn in one frame
    const long = Math.hypot(stand.x - from.x, stand.z - from.z), n = Math.round(long / 1.55 / DT); for (let i = 0; i <= n; i++) { a.root.position.set(from.x + (stand.x - from.x) * i / n, 0, from.z + (stand.z - from.z) * i / n); a.root.rotation.y = Math.atan2(stand.x - from.x, stand.z - from.z); frame(false); }
    a.root.rotation.y = facing; for (let i = 0; i < 72; i++) frame(true);
  } else {
    const plan = planWalk([from, stand], startYaw, facing, STEPS.laden), grip = (y: number, z: number, crouch: number, name: string) => hands.ask(name, crouch, wristsOn(0, y, z));
    for (let t = 0; t <= plan.seconds + DT; t += DT) { const p = plan.at(t); a.root.position.set(p.x, 0, p.z); a.root.rotation.y = p.yaw; hands.ask('carry', .05, wristsOn(0, CARRY.y, CARRY.z), p.gone * 9, p.moving, HOW.back); frame(false); }
    const down = .73, clear = .66 + .72; let let_ = false;
    for (let t = 0; t <= putSeconds(true); t += DT) { const p = putDown(t, CARRY, AHEAD, down, clear); grip(p.y, p.z, p.crouch, 'put'); a.root.position.set(stand.x - Math.sin(facing) * p.back, 0, stand.z - Math.cos(facing) * p.back); frame(true);
      if (p.released && !let_) { let_ = true; const kit = a.root.localToWorld(hands.between(V(0, 0, 0))); expect(kit.y - down).toBeCloseTo(0, 2); expect(Math.hypot(kit.x - mark.x, kit.z - mark.z)).toBeLessThan(.01); const own = a.root.worldToLocal(kit.clone()); worst.ahead = own.z; worst.aside = Math.abs(own.x); } }
  }
  skin.dispose(); crew.dispose(); return worst;
}
/** No kung fu. */
const LIMITS = { turn: STEPS.turn + .1, workTurn: .01, side: .36, high: .16, twist: 1, hand: 2.4, slide: .12 };

describe('putting kit down like a person', () => {
  for (const [name, from, yaw, facing] of [['straight up to it', { x: 0, z: -4 }, 0, 0], ['from the side', { x: -4, z: -1 }, 1.2, .5], ['starting with their back to it', { x: 1, z: -3 }, Math.PI, 0], ['facing back the way they came', { x: 0, z: 3.5 }, Math.PI, 0]] as const) it(`${name}: turns gently, stands still to do it, keeps both feet low and lets go in front`, () => {
    const w = putOut('now', from, yaw, facing); for (const [k, most] of Object.entries(LIMITS)) expect(w[k as keyof typeof LIMITS], k).toBeLessThan(most); expect(w.ahead).toBeGreaterThan(.4); expect(w.ahead).toBeLessThan(.7); expect(w.aside).toBeLessThan(.02);
  });
  it('never leaves a boot behind as they turn away from what they put down', () => { for (const yaw of [-2.8, -1.8, -1, 1, 1.8, 2.8]) expect(putOut('now', { x: 0, z: -4 }, yaw, 0).twist, String(yaw)).toBeLessThan(LIMITS.twist); });
  it('would have caught the old way: the whole turn in one frame', () => { const w = putOut('old', { x: 0, z: 3.5 }, Math.PI, 0); expect(w.turn).toBeGreaterThan(100); expect(w.workTurn).toBeGreaterThan(LIMITS.workTurn); expect(w.hand).toBeGreaterThan(LIMITS.hand); });
});

/** The same person walked about by a thumb that changes its mind every second and a bit, empty-handed or with kit; or picking kit up again. */
function underThumb(laden: boolean, spin = 1) {
  const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model), hands = new CrewPose(a), bone = (n: string) => skin.root.getObjectByName(n)!.getWorldPosition(V(0, 0, 0)), worst = { turn: 0, side: 0, twist: 0, slide: 0, start: 0 };
  let speed = 0, turning = 0, stride = 0, way = 0, push = 0, last: { yaw: number; speed: number; feet: T.Vector3[]; down: boolean[] } | null = null;
  for (let i = 0; i < 1500; i++) {
    if (i % 75 === 0) { way += [2.6, -1.2, .5, 3.1, -2.2][(i / 75) % 5]; push = [1, .6, 1, 0, .8, 1][(i / 75) % 6]; }
    const p: OnFoot & { gone: number; moving: boolean } = stepOnFoot({ x: a.root.position.x, z: a.root.position.z, heading: a.root.rotation.y, speed, spin: turning }, { x: Math.sin(way), z: Math.cos(way) }, push, laden ? HANDS.laden : HANDS.walk, DT, () => true); a.root.position.set(p.x, 0, p.z); a.root.rotation.y += near(a.root.rotation.y, p.heading) * spin; speed = p.speed; turning = p.spin; stride += p.gone;
    if (laden) hands.ask('carry', .05, wristsOn(0, CARRY.y, CARRY.z), stride * 9, p.moving, HOW.back); else hands.ask('free', 0, null, stride * 9, p.moving);
    hands.update(DT); skin.update(DT); a.root.updateWorldMatrix(true, true); const yaw = a.root.rotation.y, feet = ['toeL', 'toeR'].map(bone), legs = (skin as unknown as { feet: Record<string, { down: boolean; yaw: number }> }).feet, down = [legs.L.down, legs.R.down];
    if (last && i > 30) { worst.turn = Math.max(worst.turn, Math.abs(near(last.yaw, yaw)) / DT); worst.start = Math.max(worst.start, (speed - last.speed) / DT); feet.forEach((f, n) => { worst.side = Math.max(worst.side, Math.abs(a.root.worldToLocal(f.clone()).x)); if (down[n] && last!.down[n]) worst.slide = Math.max(worst.slide, Math.hypot(f.x - last!.feet[n].x, f.z - last!.feet[n].z) / DT); }); for (const s of ['L', 'R']) worst.twist = Math.max(worst.twist, Math.abs(near(legs[s].yaw, yaw))); }
    last = { yaw, speed, feet, down };
  }
  skin.dispose(); crew.dispose(); if (process.env.SHOW) console.log(laden, spin, JSON.stringify(worst)); return worst;
}
// About-turns in full stride: the planned walk made to do the same ones leaves a boot up to 1.6 rad behind for a moment.
describe('walked about by hand', () => {
  for (const laden of [false, true]) it(`${laden ? 'with cones' : 'empty-handed'}: turns and sets off like a person, feet under them`, () => { const w = underThumb(laden); expect(w.turn).toBeLessThan(LIMITS.turn); expect(w.start).toBeLessThan(STEPS.start + .1); expect(w.side).toBeLessThan(LIMITS.side); expect(w.twist).toBeLessThan(1.4); expect(w.slide).toBeLessThan(.8); });
  it('would catch somebody spinning on the spot', () => { const w = underThumb(false, 2); expect(w.turn).toBeGreaterThan(LIMITS.turn); expect(w.twist).toBeGreaterThan(1.4); });
});

describe('a planned walk', () => {
  it('stays on the route, never jumps, and ends at rest where and how it was asked to', () => {
    const route = [{ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 2.5, z: 3 }, { x: 2.5, z: 6 }], plan = planWalk(route, 2, -1.4); let last = plan.at(0);
    for (let t = DT; t <= plan.seconds; t += DT) { const p = plan.at(t); expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(STEPS.pace * DT * 1.05); expect(Math.abs(p.yaw - last.yaw)).toBeLessThan((STEPS.turn + .1) * DT); expect(Math.min(...route.slice(1).map((b, i) => { const a = route[i], l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l / l)); return Math.hypot(p.x - a.x - (b.x - a.x) * k, p.z - a.z - (b.z - a.z) * k); }))).toBeLessThan(.03); last = p; }
    const end = plan.at(plan.seconds); expect(end.x).toBeCloseTo(2.5, 4); expect(end.z).toBeCloseTo(6, 4); expect(Math.abs(near(end.yaw, -1.4))).toBeLessThan(1e-3); expect(end.moving).toBe(false); expect(plan.seconds).toBeLessThan(9);
  });
  it('takes no time when they are already there', () => { expect(planWalk([{ x: 1, z: 1 }, { x: 1, z: 1 }], .5, .5).seconds).toBeLessThan(.02); expect(planWalk([{ x: 1, z: 1 }], .5).seconds).toBeLessThan(.02); });
});

describe('hands and kit', () => {
  it('what goes down or comes up is in the hands all the way, not where they were told to be', () => {
    for (const fps of [60, 20]) for (const n of [4, 3, 2, 1]) for (const up of [false, true]) {
      const dt = 1 / fps, below = (k: number) => .52 + .07 * (k - 1), rest = n - 1, carry = carryOf(below(n)), after = rest ? carryOf(below(rest)) : carry, start = up ? after : carry, all = putSeconds(rest > 0);
      const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model), hands = new CrewPose(a), what = `${fps} a second, ${n} ${up ? 'up' : 'down'}`; let off = 0, told = 0, left = 9;
      for (let i = 0; i < fps; i++) { if (up && !rest) hands.ask('free', 0, null); else hands.ask('carry', .05, wristsOn(0, start.y, start.z), 0, false, HOW.back); hands.update(dt); skin.update(dt); }
      for (let q = 0; q <= all; q += dt) { const t = up ? all - q : q, p = putDown(t, carry, AHEAD, below(n), rest ? below(rest) + .72 : 0, .36, after); if (!rest && handsOff(t, up)) hands.ask('free', 0, null); else hands.ask('put', p.crouch, wristsOn(0, p.y, p.z)); a.root.position.z = -p.back; hands.update(dt); skin.update(dt);
        if (p.released && !rest) continue; a.root.updateWorldMatrix(true, true); const real = hands.inHands(a.root, skin, V(0, 0, 0)), asked = hands.between(V(0, 0, 0));
        // A palm is this far from the middle of what it holds, and to its own side.
        for (const [i, s] of (['R', 'L'] as const).entries()) { const fist = a.root.worldToLocal(skin.fist(s, V(0, 0, 0))), from = (at: T.Vector3) => V(i ? HOW.wide : -HOW.wide, 0, -HOW.palm).add(at).distanceTo(fist); off = Math.max(off, from(real)); told = Math.max(told, from(asked)); }
        // Let go on the ground: what is set down is where it belongs.
        if (!up && !p.released && t > PUT.lower) left = Math.min(left, real.distanceTo(asked)); }
      skin.dispose(); crew.dispose(); if (process.env.SHOW) console.log(what, off, told, left); expect(off, what).toBeLessThan(.012); if (!up) { expect(told, 'the old way, ' + what).toBeGreaterThan(.02); expect(left, what).toBeLessThan(.003); }
    }
  }, 60000);
  it('lowers a stack to the ground before letting go, and lifts the rest clear before stepping back', () => {
    const down = .73, clear = 1.38; let let_ = 0; for (let t = 0; t < putSeconds(true); t += DT) { const p = putDown(t, CARRY, AHEAD, down, clear); if (p.released && !let_) { let_ = t; expect(p.y).toBeCloseTo(down, 3); expect(p.back).toBe(0); } if (p.back > 0 && AHEAD + p.back - p.z < .35) expect(p.y).toBeGreaterThan(clear - .03); }
    expect(let_).toBeGreaterThan(PUT.lower); const end = putDown(putSeconds(true), CARRY, AHEAD, down, clear); expect(end.y).toBeCloseTo(CARRY.y, 2); expect(end.z).toBeCloseTo(CARRY.z, 2);
  });
  it('always ends clear of what was put down, whichever side they came from, so they can walk away', () => {
    for (const rest of [true, false]) for (let i = 0; i < 48; i++) { const a = (i * Math.PI) / 24, end = putDown(putSeconds(rest), CARRY, AHEAD, .73, rest ? 1.38 : 0), far = AHEAD + end.back; for (const half of [ITEMS.cone, ITEMS.bollard].map((k) => Math.max(k.hx, k.hz))) expect(pedestrianClear({ x: Math.sin(a) * far, z: Math.cos(a) * far }, [{ id: 'kit', x: 0, z: 0, halfX: half, halfZ: half }]), `${i} ${rest}`).toBe(true); }
  });
  it('takes hold before anything leaves the rack, and brings it to the carry', () => { const from = { x: .05, y: 1.1, z: .62 }; expect(pickUp(0, from, CARRY).held).toBe(false); expect(pickUp(takeSeconds, from, CARRY)).toMatchObject({ x: 0, held: true }); expect(pickUp(takeSeconds, from, CARRY).y).toBeCloseTo(CARRY.y, 5); });
  it('never jumps between two kinds of work', () => {
    const crew = makeMojoCrew('crew', 1), a = crew.actors[0], p = new CrewPose(a); p.ask('free', 0, null); p.update(DT); let last = a.hands.map((h) => h.position.clone()), most = 0;
    for (const [name, y] of [['carry', 1.3], ['work', .5], ['free', 0]] as const) for (let i = 0; i < 40; i++) { p.ask(name, y === .5 ? .6 : 0, y ? [V(-.1, y, .5), V(.1, y, .5)] : null); p.update(DT); a.hands.forEach((h, n) => { most = Math.max(most, h.position.distanceTo(last[n]) / DT); }); last = a.hands.map((h) => h.position.clone()); } expect(most).toBeLessThan(4.5); crew.dispose();
  });
});

/** Cones and bollards as the job hands them over: how much hangs under the hands, the base, and the body above it. */
const cones = (n: number) => ({ name: `${n} cones`, below: .52 + .07 * (n - 1), base: .205, slab: .06 + .07 * (n - 1), round: (h: number) => Math.max(.03, .14 - .147 * (h - .07 * (n - 1))), tall: .75 + .07 * (n - 1), kit: 'cone', up: .07 * (n - 1) }), bollard = { name: 'a bollard', below: .7, base: .222, slab: .1, round: () => .05, tall: 1.083, kit: 'bollard', up: 0 };
describe('carrying like a person', () => {
  for (const load of [cones(4), cones(3), cones(2), cones(1), bollard]) it(`${load.name}: elbows bent, held close, and nothing touches the legs or body`, () => {
    const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model), hands = new CrewPose(a), h = carryOf(load.below), at = (n: string) => a.root.worldToLocal(skin.root.getObjectByName(n)!.getWorldPosition(V(0, 0, 0)));
    const worst = { elbow: 0, chest: 0, gap: 9, where: '', into: 9, off: -9 }, v = V(0, 0, 0), up = V(0, Math.cos(h.tilt), -Math.sin(h.tilt)), out = V(0, Math.sin(h.tilt), Math.cos(h.tilt)), foot = V(0, h.y, h.z).addScaledVector(up, -load.below);
    const meshes: { m: T.SkinnedMesh; at: number[]; grip: [n: number, side: number][] }[] = []; skin.root.traverse((o) => { const m = o as T.SkinnedMesh; if (!m.isSkinnedMesh || m.name.includes('Far')) return; const w = m.geometry.attributes.skinWeight, b = m.geometry.attributes.skinIndex, own: number[] = [], grip: [number, number][] = []; for (let i = 0; i < w.count; i++) { let best = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, best)) best = k; const name = m.skeleton.bones[b.getComponent(i, best)].name; if (/^(hand|index|middle|ring|pinky|thumb)/.test(name)) grip.push([i, name.endsWith('L') ? 0 : 1]); else if (i % 5 === 0 && !/arm|clavicle/i.test(name)) own.push(i); } meshes.push({ m, at: own, grip }); });
    for (let i = 0; i < 150; i++) {
      a.root.position.z += STEPS.laden * DT; hands.ask('carry', .05, wristsOn(0, h.y, h.z), i * .2, true, HOW.back); hands.update(DT); skin.update(DT); if (i < 60) continue; a.root.updateMatrixWorld(true);
      for (const s of ['L', 'R']) { const e = at('forearm' + s); worst.elbow = Math.max(worst.elbow, T.MathUtils.radToDeg(at('upper_arm' + s).sub(e).angleTo(at('hand' + s).sub(e)))); }
      worst.chest = Math.max(worst.chest, h.z - at('chest').z);
      if (i % 6 === 0) { const near = [9, 9]; for (const { m, grip } of meshes) for (const [n, side] of grip) { m.getVertexPosition(n, v); m.localToWorld(v); a.root.worldToLocal(v); v.sub(foot); const y = v.dot(up) - load.up, k = Math.min(118, Math.max(0, y * 100)), r = shape[load.kit]; if (y * 100 > 118 || y < 0) continue; near[side] = Math.min(near[side], Math.hypot(v.x, v.dot(out)) - (r[Math.floor(k)] + (r[Math.floor(k) + 1] - r[Math.floor(k)]) * (k % 1))); } worst.into = Math.min(worst.into, ...near); worst.off = Math.max(worst.off, ...near); }
      if (i % 6 === 0) for (const { m, at: own } of meshes) for (const n of own) { m.getVertexPosition(n, v); m.localToWorld(v); a.root.worldToLocal(v); v.sub(foot); const x = v.x, y = v.dot(up), z = v.dot(out), slab = Math.hypot(Math.max(0, Math.abs(x) - load.base), Math.max(0, -y, y - load.slab), Math.max(0, Math.abs(z) - load.base)), body = y > load.slab && y < load.tall ? Math.hypot(x, z) - load.round(y) : 9; if (Math.min(slab, body) < worst.gap) { worst.gap = Math.min(slab, body); worst.where = `${(v.y + foot.y).toFixed(2)} up, ${body < slab ? 'body' : 'base'}`; } }
    }
    skin.dispose(); crew.dispose(); if (process.env.SHOW) console.log(load.name, shape[load.kit][Math.round((load.below - load.up) * 100)].toFixed(3), JSON.stringify(worst));
    expect(worst.elbow, 'elbow, degrees').toBeLessThan(115); expect(worst.chest, 'load from the chest').toBeLessThan(.42); expect(worst.gap, worst.where).toBeGreaterThan(.01); expect(worst.into, 'hand into the load').toBeGreaterThan(-.008); expect(worst.off, 'hand off the load').toBeLessThan(.008);
  });
});
