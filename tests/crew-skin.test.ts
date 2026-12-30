import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewTemplate } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), file = readFileSync(new URL(`../public/${CREW_SKINS.terry}`, import.meta.url));
let terry: CrewTemplate;
beforeAll(async () => { terry = readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(file), '')); });
const dressed = () => { const crew = makeMojoCrew('crew', 1), actor = crew.actors[0], skin = new CrewSkin(actor, terry); return { crew, actor, skin, bone: (n: string) => { actor.root.updateWorldMatrix(true, true); return skin.root.getObjectByName(n)!.getWorldPosition(V(0, 0, 0)); }, end() { skin.dispose(); crew.dispose(); } }; };

describe('a finished 3D person over a crew figure', () => {
  it('is light enough for a phone and has the face shapes speech and blinking need', () => {
    const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()), count = (far: boolean) => (json.meshes as Array<{ name: string; primitives: Array<{ indices: number }> }>).filter((m) => m.name.endsWith('_Far') === far).flatMap((m) => m.primitives.map((p) => json.accessors[p.indices].count / 3 as number)), near = count(false), far = count(true);
    const triangles = near.reduce((a, b) => a + b, 0), light = far.reduce((a, b) => a + b, 0);
    expect(file.length).toBeLessThan(1_400_000); expect(triangles).toBeGreaterThan(15_000); expect(triangles).toBeLessThan(25_000); expect(near).toHaveLength(2);
    expect(far).toHaveLength(2); expect(light).toBeGreaterThan(3_000); expect(light).toBeLessThan(6_000);
    const names = new Set(json.meshes.flatMap((m: { extras?: { targetNames?: string[] } }) => m.extras?.targetNames ?? []));
    for (const n of ['blink', 'blinkArc', 'jawOpen', 'mouthNarrow', 'smile', 'browUp', 'browDown']) expect(names, n).toContain(n);
  });
  it('hides the plain figure while worn and gives it back', () => {
    const p = dressed(), plain = () => { let n = 0; p.actor.root.traverseVisible((o) => { if (o instanceof T.Mesh && !(o instanceof T.SkinnedMesh)) n++; }); return n; };
    expect(plain()).toBe(0); p.skin.dispose(); expect(plain()).toBeGreaterThan(15); p.crew.dispose();
  });
  it('leaves what a job reads from the figure exactly as it was', () => {
    const p = dressed(), old = makeMojoCrew('crew', 1), a = old.actors[0];
    for (const x of [p.actor, a]) x.pose(1.1, true, .6, 1, .4, { hands: [V(-.1, .4, .5), V(.1, .4, .5)] }); p.skin.update(1 / 30);
    for (const i of [0, 1]) { expect(p.actor.hands[i].position.distanceTo(a.hands[i].position)).toBe(0); expect(p.actor.boots[i].position.distanceTo(a.boots[i].position)).toBe(0); expect(p.actor.shoulders[i].distanceTo(a.shoulders[i])).toBe(0); }
    p.end(); old.dispose();
  });
  it('gets both hands to the kit at chest, waist, knee and floor height', () => {
    for (const y of [1.2, .8, .45, .15]) { const p = dressed(), low = y < .6 ? 1 : .1; for (let i = 0; i < 60; i++) { p.actor.pose(0, false, low, 1, y, { hands: [V(-.14, y, .45), V(.14, y, .45)] }); p.skin.update(1 / 30); }
      for (const [s, x] of [['L', .14], ['R', -.14]] as const) expect(p.bone('hand' + s).distanceTo(V(x, y, .45)), `${s} at ${y}`).toBeLessThan(.16); // wrist joint to the middle of the grip
      expect(p.bone('head').y).toBeGreaterThan(.6); p.end(); }
  });
  it('keeps walking upright on a slow phone, with neither boot left behind', () => {
    // How far a boot gets from the hips, and how low the hips go, at a steady 60 a second and on long or uneven frames.
    const walk = (frames: number[]) => { const p = dressed(); let far = 0, low = 9, wide = 0, t = 0;
      for (let n = 0; t < 14; n++) { const dt = frames[n % frames.length]; t += dt; p.actor.root.position.z += 1.55 * dt; p.actor.pose(t * 6, true, 0, 0); p.skin.update(dt); if (t < 1.5) continue;
        const hip = p.bone('hips'), l = p.bone('footL'), r = p.bone('footR'); low = Math.min(low, hip.y); for (const f of [l, r]) far = Math.max(far, Math.hypot(f.x - hip.x, f.z - hip.z)); wide = Math.max(wide, Math.hypot(l.x - r.x, l.z - r.z)); }
      p.end(); return { far, low, wide }; };
    const good = walk([1 / 60]);
    for (const frames of [[1 / 30], [.1], [.25], [1 / 60, 1 / 60, .25], [.1, .25, 1 / 60], [.05, .2]]) { const w = walk(frames), at = frames.map((f) => Math.round(f * 1000)).join('/') + ' ms'; if (process.env.SHOW) console.error(at, JSON.stringify(w), JSON.stringify(good));
      expect.soft(w.far, at + ': boot from the hips').toBeLessThan(good.far + .1); expect.soft(w.wide, at + ': stride').toBeLessThan(good.wide + .12); expect.soft(w.low, at + ': hips').toBeGreaterThan(good.low - .05); }
  });
  it('keeps a boot where it is planted while the body walks on', () => {
    const p = dressed(), state = p.skin as unknown as { feet: Record<string, { down: boolean }>; phase: number }, last: Record<string, T.Vector3 | null> = { L: null, R: null }; let slid = 0, planted = 0;
    for (let i = 0; i < 120; i++) {
      p.actor.root.position.z += 1.55 / 30; p.actor.pose(i * .2, true, 0, 0); p.skin.update(1 / 30);
      for (const s of ['L', 'R']) { // the middle of its time on the ground, flat between heel down and toe off
        const c = (((state.phase + (s === 'L' ? 0 : .5)) % 1) + 1) % 1, toe = p.bone('toe' + s), flat = state.feet[s].down && c > .16 && c < .56;
        if (flat && last[s] && i > 30) { slid = Math.max(slid, Math.hypot(toe.x - last[s]!.x, toe.z - last[s]!.z)); planted++; } last[s] = flat ? toe : null;
      }
    }
    expect(planted).toBeGreaterThan(20); expect(slid).toBeLessThan(.006); p.end(); // the body moves .052 in the same time
  });
});

describe.each([['Lee on the gate', 'lee'], ['Sam in the long coat', 'sam'], ['the DJ in big boots', 'dj']] as const)('%s', (_, who) => {
  const raw = readFileSync(new URL(`../public/${CREW_SKINS[who]}`, import.meta.url)); let person: CrewTemplate;
  beforeAll(async () => { person = readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(raw), '')); });
  const wear = () => { const crew = makeMojoCrew('steward', 1), actor = crew.actors[0], skin = new CrewSkin(actor, person); return { actor, bone: (n: string) => { actor.root.updateWorldMatrix(true, true); return skin.root.getObjectByName(n)!.getWorldPosition(V(0, 0, 0)); }, skin, end: () => { skin.dispose(); crew.dispose(); } }; };
  it('is light enough, and has a face, five digits a hand, kit and a lighter figure', () => {
    const json = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString()), meshes = json.meshes as Array<{ name: string; primitives: Array<{ indices: number }>; extras?: { targetNames?: string[] } }>, tris = (l: typeof meshes) => l.reduce((n, m) => n + m.primitives.reduce((k, q) => k + json.accessors[q.indices].count / 3, 0), 0);
    const far = meshes.filter((m) => m.name.endsWith('_Far')), near = meshes.filter((m) => !m.name.endsWith('_Far'));
    expect(raw.length).toBeLessThan(1_400_000); expect(near).toHaveLength(3); expect(tris(near)).toBeLessThan(25_000); expect(tris(far)).toBeLessThan(6_000);
    const names = new Set(meshes.flatMap((m) => m.extras?.targetNames ?? [])); for (const n of ['blink', 'jawOpen', 'smile', 'browUp']) expect(names, n).toContain(n);
    for (const s of ['L', 'R']) expect(json.nodes.filter((n: { name?: string }) => new RegExp(`^(index|middle|ring|pinky|thumb)1${s}$`).test((n.name ?? '').replace('.', '')))).toHaveLength(5);
  });
  it('walks upright in big boots instead of crouching', () => {
    for (const speed of [1.1, 1.55, 2.2]) { const p = wear(), state = p.skin as unknown as { feet: Record<string, { down: boolean }> }; let planted = 180, swinging = 180;
      for (let i = 0; i < 240; i++) { p.actor.root.position.z += speed / 60; p.actor.pose(i * .1, true, 0, 0); p.skin.update(1 / 60); if (i < 90) continue;
        const k = p.bone('shinL'), bend = p.bone('thighL').sub(k).angleTo(p.bone('footL').sub(k)) * T.MathUtils.RAD2DEG; if (state.feet.L.down) planted = Math.min(planted, bend); else swinging = Math.min(swinging, bend); }
      expect(planted, `standing knee at ${speed}`).toBeGreaterThan(118); expect(swinging, `swinging knee at ${speed}`).toBeGreaterThan(95); p.end(); }
  });
  it('reaches the pin and the lever, and does not slide', () => {
    for (const y of [1.2, .8, .45]) { const p = wear(), low = y < .6 ? 1 : .1; for (let i = 0; i < 60; i++) { p.actor.pose(0, false, low, 1, y, { hands: [V(-.14, y, .5), V(.14, y, .5)] }); p.skin.update(1 / 30); }
      for (const [s, x] of [['L', .14], ['R', -.14]] as const) expect(p.bone('hand' + s).distanceTo(V(x, y, .5)), `${s} at ${y}`).toBeLessThan(.2); p.end(); }
    const p = wear(), state = p.skin as unknown as { feet: Record<string, { down: boolean }>; phase: number }; let last: T.Vector3 | null = null, slid = 0, seen = 0;
    for (let i = 0; i < 120; i++) { p.actor.root.position.z += 1.55 / 30; p.actor.pose(i * .2, true, 0, 0); p.skin.update(1 / 30); const c = ((state.phase % 1) + 1) % 1, toe = p.bone('toeL'), flat = state.feet.L.down && c > .16 && c < .56; if (flat && last && i > 30) { slid = Math.max(slid, Math.hypot(toe.x - last.x, toe.z - last.z)); seen++; } last = flat ? toe : null; }
    expect(seen).toBeGreaterThan(10); expect(slid).toBeLessThan(.006); p.end();
  });
});
