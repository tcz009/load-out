import { readdirSync, readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CrewWalk, FLOOR_ROUND, FLOOR_ROUND_BRISK, floorRound, handsRound, holdCrouch, inTurn, leafHold, lowCrouch, sectionEdge, sectionFaces, floorStance, sectionPlaces, sectionRail, wrists, type Grip } from '../src/barrier/section-carry';
import { smooth } from '../src/barrier/mojo-motion';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewTemplate } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

/** Terry and Jake with a pit barrier, sixty times a second at the speed of the job: once a fist is shut it stays where it is on the bar. */
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), WHO = ['terry', 'jake'] as const, models: CrewTemplate[] = [];
beforeAll(async () => { for (const who of [...WHO, 'rosa'] as const) models.push(readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/' + CREW_SKINS[who], import.meta.url))), ''))); });

interface Step { at: T.Vector3; end: Grip; hands: Grip; /** how far open they have the hinged leaf, by its top rail */ leaf?: number }
const lerp = T.MathUtils.lerp, UP = 0.72, of = (g: Grip, i: number) => (typeof g === 'number' ? g : g[i]);
/** The same moves, times and heights as The Pit Team, one straight after another. */
const job = (round: number): [string, number, (u: number) => Step][] => [
  ['take hold', 0.45, (u) => ({ at: V(0, 0.6, 0), end: -1, hands: smooth(u) })],
  ['draw it out', 1.2, (u) => ({ at: V(0, 0.6, -0.96 * smooth(u)), end: -1, hands: 1 })],
  ['change ends', 2.6, (u) => ({ at: V(0, 0.61, -0.96), end: inTurn(-1, 0, u), hands: handsRound(u) })],
  ['pick up', 0.9, (u) => ({ at: V(0, lerp(0.61, UP, smooth(u)), -0.96), end: 0, hands: 1 })],
  ['carry', 2.2, (u) => ({ at: V(0, UP, -0.96 - 2.4 * smooth(u)), end: 0, hands: 1 })],
  ['put down', 1.3, (u) => ({ at: V(0, UP * (1 - smooth(u)), -3.36), end: 0, hands: 1 })],
  ['round it on the floor', round, (u) => { const { way, hands } = floorRound(u * round, round); return { at: V(0, 0, -3.36), end: way, hands }; }],
  ['raise the leaf', 2.6, (u) => ({ at: V(0, 0, -3.36), end: 1, hands: 1, leaf: smooth(u) })],
  ['let go', 0.35, (u) => ({ at: V(0, 0, -3.36), end: 1, hands: 1 - smooth(u), leaf: 1 })],
];
/** A fist has shut this long after the job says so, in frames. */
const SHUT = 12;
/** The fastest a back may turn, in degrees a second: 4 in one of our 60 frames. Nobody springs up from a full squat either, or drops into one: with a fixed 1.9 s to go round, a head did 2.8 m/s up and 3.4 down; setting the section down is 1.4. */
const FPS = 60, BACK = 4 * FPS, HEAD = 1.8;
/** `speed`: the crew speed button. `body`: how much time the bodies are given each frame; the job's own is right. */
function play(round: number, speed = 1, body = speed) {
  const crew = makeMojoCrew('crew', 2), skins = crew.actors.map((a, i) => new CrewSkin(a, models[i])), gait = new CrewWalk(), seen = new Map<string, { shut: number; on: T.Vector3; hand: T.Vector3 }>(), out: Record<string, { off: number; slip: number; jump: number; when: string; turn: number; rise: number }> = {}, backs: (T.Quaternion | undefined)[] = [], heads: number[] = []; gait.dt = speed / 60;
  for (const [name, time, step] of job(round)) {
    const w = (out[name] = { off: 0, slip: 0, jump: 0, when: '', turn: 0, rise: 0 }), frames = Math.round((time * 60) / speed);
    for (let n = name === 'take hold' ? -40 : 1; n <= frames; n++) {
      const u = Math.max(0, n / frames), { at, end, hands, leaf } = step(u), back = /change ends|pick up/.test(name) ? 0 : name === 'carry' ? smooth(u) : 1, slot = { x: at.x, z: at.z, yaw: 0 }, up = leaf === undefined ? null : leafHold(slot, leaf), p = up?.people.map((q) => q.at) ?? sectionPlaces(at, 0, end, back), f = up?.people.map((q) => q.yaw) ?? sectionFaces(0, end, floorStance(at.y, back));
      crew.actors.forEach((a, i) => {
        const reach = of(hands, i); a.root.position.copy(p[i]); a.root.rotation.y = f[i];
        const rail = up ? up.rail(a, i) : sectionRail(a, i, end, at, 0, back), low = up ? lowCrouch(up.y) : holdCrouch(at.y, end, i) * reach;
        gait.pose(a, low, reach, 0.8, wrists(a, up?.people[i].hands ?? [sectionEdge(i, end, -1, at, 0, back), sectionEdge(i, end, 1, at, 0, back)]), undefined, rail); skins[i].update(body / 60); a.root.updateWorldMatrix(true, true);
        const spine = a.root.getWorldQuaternion(new T.Quaternion()).invert().multiply(skins[i].root.getObjectByName('chest')!.getWorldQuaternion(new T.Quaternion())), last = backs[i]; if (n > 0 && last) w.turn = Math.max(w.turn, T.MathUtils.radToDeg(last.angleTo(spine)) * FPS); backs[i] = spine;
        const head = skins[i].root.getObjectByName('head')!.getWorldPosition(V()).y; if (n > 0 && i in heads) w.rise = Math.max(w.rise, Math.abs(head - heads[i]) * FPS); heads[i] = head;
        for (const [k, s] of (['R', 'L'] as const).entries()) {
          const hand = skins[i].fist(s, V()), held = a.root.localToWorld(rail.at[k].clone()), on = hand.clone().sub(up ? held : at), was = seen.get(i + s), shut = reach > 0.999 ? (was?.shut ?? 0) + 1 : 0, off = hand.distanceTo(held);
          if (n > 0 && was) { const jump = hand.distanceTo(was.hand); if (jump > w.jump) { w.jump = jump; w.when = `${WHO[i]} ${s} at ${(u * 100).toFixed(0)}%`; } }
          if (n > 0 && was && shut > SHUT / speed) { w.off = Math.max(w.off, off); w.slip = Math.max(w.slip, on.distanceTo(was.on)); }
          seen.set(i + s, { shut, on, hand });
        }
      });
    }
  }
  skins.forEach((s) => s.dispose()); crew.dispose(); return out;
}
describe('two people and a barrier, from the stack to the floor', () => {
  it.each([['The Pit Team', FLOOR_ROUND], ['the quicker walk round of Stage Barriers', FLOOR_ROUND_BRISK]])('%s: a shut fist stays where it is on the bar, no hand jumps, and nobody springs up or drops', (_, round) => {
    const moves = play(round), told = Object.entries(moves).map(([n, w]) => `${n}: off ${(w.off * 1000).toFixed(1)}, slid ${(w.slip * 1000).toFixed(1)}, fastest ${(w.jump * 1000).toFixed(0)} mm a frame (${w.when}), back turned ${w.turn.toFixed(0)} degrees a second, ${(w.turn / FPS).toFixed(1)} in one, head up or down ${w.rise.toFixed(1)} m a second`).join('\n'); if (process.env.SLIDE) console.log(told);
    for (const w of Object.values(moves)) { expect(w.off, 'off the bar\n' + told).toBeLessThan(0.01); expect(w.slip, 'slid in one frame\n' + told).toBeLessThan(0.004); expect(w.jump, 'moved in one frame\n' + told).toBeLessThan(0.1); expect(w.turn, 'the back jerked\n' + told).toBeLessThan(BACK); expect(w.rise, 'sprang up or dropped\n' + told).toBeLessThan(HEAD); }
  }, 60000);
});
describe('the crew speed buttons', () => {
  const worst = (moves: ReturnType<typeof play>) => Math.max(...Object.values(moves).map((w) => w.off));
  it('at 2 and 4 times, hands stay on the section while bodies keep the job\'s time', () => { for (const speed of [2, 4]) expect(worst(play(FLOOR_ROUND, speed)), speed + ' times').toBeLessThan(0.01); }, 60000);
  it('and are left behind when bodies keep the clock\'s time instead', () => expect(worst(play(FLOOR_ROUND, 4, 1))).toBeGreaterThan(0.05), 60000);
});
describe('one hand round a cup', () => {
  it.each([['terry', 0], ['rosa', 2]] as const)('%s: held, not run through', (_, model) => {
    const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, models[model]), at = V(-0.2, 1.12, 0.34);
    for (let n = 0; n < 60; n++) { a.pose(0, false, 0, 1, at.y, { hands: [at, V(0.26, 0.8, 0.05)], one: true }); skin.update(1 / 60); }
    a.root.updateMatrixWorld(true); const cup = a.root.localToWorld(at.clone()), p = V(); let deep = 0, touching = 0;
    skin.root.traverse((o) => { if (!(o instanceof T.SkinnedMesh) || /_Far|_Kit/.test(o.name)) return; const count = o.geometry.getAttribute('position').count;
      for (let i = 0; i < count; i++) { o.localToWorld(o.getVertexPosition(i, p)).sub(cup); if (Math.abs(p.y) > 0.055) continue; const off = Math.hypot(p.x, p.z) - (0.0375 + p.y * 0.096); deep = Math.min(deep, off); if (off < 0.006) touching++; } });
    // The cup narrows and the hold is shaped on a straight mug, so a little finger may dent the paper.
    expect(deep, 'deepest in the cup').toBeGreaterThan(-0.01); expect(touching, 'points of skin on it').toBeGreaterThan(20); skin.dispose(); crew.dispose();
  });
  it('every job with real people gives their bodies the job\'s time', () => {
    // Still on the clock's time. Cable Crew and the mats get it with the mending of their own hands.
    const later = ['cable/cable-shift.ts', 'flooring/mat-shift.ts'], src = new URL('../src/', import.meta.url), jobs = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !later.includes(f)), seen: string[] = [], clock: string[] = [];
    for (const f of jobs) {
      const text = readFileSync(new URL(f, src), 'utf8'); if (!/this\.turn\.run\(/.test(text) || !/\b(cast|people|crew|faces)\.(update|step)\(/.test(text)) continue;
      seen.push(f); if (!/(job|gone|bodies)=this\.turn\.run\(|gone\+=d/.test(text) || !/\.(update|step|draw)\([^;]*\b(job|gone|bodies)\b/.test(text)) clock.push(f);
    }
    expect(clock).toEqual([]); expect(seen).toContain('barrier/pit-team-shift.ts'); expect(seen).toContain('site-service/car-park-shift.ts');
  });
});
