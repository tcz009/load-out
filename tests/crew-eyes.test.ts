import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { faults, stareFaults, type EyePose, type EyeSeen } from '../scripts/crew-3d/eye-measure';
import { PEOPLE, cameraAt, openEyes, see, type Eyes, type Person } from '../scripts/crew-3d/eye-people';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CrewSkin } from '../src/render/crew-skin';
import { EASED, FURTHEST, JIM_EYES, NEW_EYES, aimEyes, softLimit, type EyeBuild, type Look } from '../src/render/eye-aim';
import { PAINTED } from '../src/render/painted-eyes';

vi.setConfig({ testTimeout: 90000 });
type Pair = [EyeSeen, EyeSeen];
const DEG = Math.PI / 180, V = (x = 0, y = 0) => new T.Vector2(x, y), all = new Map<Person, Eyes>(), rest = new Map<Person, Pair>();
/** Jim at rest keeps a touch of his wink and his small smile (jim-v3.ts). */
const manner = (n: Person): Record<string, number> => (n === 'jim' ? { wink: 0.1, smile: 0.32 } : {});
const build = (e: Eyes): EyeBuild => (e.kind === 'ball' ? JIM_EYES : { inward: e.eyes.map((k) => (Math.abs(k.at[0]) - Math.abs(k.iris[0])) / k.half[0]) as [number, number], half: (e.eyes[0].half[0] + e.eyes[1].half[0]) / 2 });
const pose = (e: Eyes, look: Look, eased: boolean, shapes: Record<string, number> = {}): EyePose => { const l = V(), r = V(); aimEyes(build(e), look, l, r, eased); return { [e.kind === 'ball' ? 'turn' : 'slide']: e.kind === 'ball' ? [V(l.x, -l.y), V(r.x, -r.y)] : [l, r], shapes: { ...manner(e.name), ...(e.kind === 'ball' ? { lookDown: -l.y / 0.35 } : {}), ...shapes } }; };
const inward = (s: Pair) => (s[0].inward + s[1].inward) / 2;
/** How far in each iris sits on the faces Tommy approved, straight ahead at 2.5 m: their left, their right. Locked. */
const APPROVED: Record<Person, [number, number]> = { jim: [0.28, 0.28], terry: [0.44, 0.17], maya: [0.21, 0.21], lee: [0.23, 0.17], sam: [0.13, 0.13], dj: [0.24, 0.3], rosa: [0.2, 0.31], rigger: [0.25, 0.16], colin: [0.26, 0.31], jake: [0.22, 0.22], medic: [0.11, 0.11], sound: [0.24, 0.24] };

beforeAll(async () => { for (const n of PEOPLE) { const e = await openEyes(n); all.set(n, e); rest.set(n, see(e, cameraAt(e, 2.5), { shapes: manner(n) })); } }, 60000);
afterAll(() => { NEW_EYES.on = true; vi.unstubAllGlobals(); });

describe('everybody\'s eyes', () => {
  it('are as approved at rest, and nothing asked for moves nothing', () => {
    for (const n of PEOPLE) { const e = all.get(n)!, l = V(9, 9), r = V(9, 9); rest.get(n)!.forEach((s, i) => expect(Math.abs(s.inward - APPROVED[n][i]), `${n} ${i}`).toBeLessThan(0.02));
      for (const eased of [false, true]) { aimEyes(build(e), { side: 0, up: 0, keen: 0 }, l, r, eased); expect([l.x, l.y, r.x, r.y].map(Math.abs), n).toEqual([0, 0, 0, 0]); } }
  });
  it('move together and never further in than the approved face, whatever they are asked', () => {
    expect(NEW_EYES, 'Tommy chose it for Jim, and for the four on the sheet').toEqual({ jim: true, on: true }); expect(EASED).toEqual(['Terry_Head', 'DJ_Head', 'Colin_Head', 'Rosa_Head']); const l = V(), r = V();
    for (const n of PEOPLE) for (const side of [-3, -0.3, 0, 0.1, 0.3, 3]) for (const up of [-3, 0, 3]) for (const keen of [0, 0.5, 1]) for (const away of [0.2, 1, 15]) for (const eased of [false, true]) {
      const b = build(all.get(n)!); aimEyes(b, { side, up, keen, away }, l, r, eased);
      expect(l.y).toBe(r.y); expect(l.x - r.x, 'turned in').toBeGreaterThanOrEqual(-1e-9); if (!eased) expect(l.x).toBe(r.x);
      expect(l.x - r.x, 'turned out').toBeLessThanOrEqual((b.inward[0] + b.inward[1]) * b.half + 1e-9);
      expect(Math.abs(l.x + r.x) / 2 / b.half).toBeLessThan(FURTHEST.side + 0.13); expect(Math.abs(l.y) / b.half).toBeLessThanOrEqual(FURTHEST.up + 1e-9);
    }
  });
  it('ease up to their limit instead of hitting it', () => {
    let last = -Infinity, step = Infinity; for (let v = 0; v < 1; v += 0.01) { const now = softLimit(v, 0.35); expect(now).toBeGreaterThanOrEqual(last); if (v > 0.011) { expect(now - last).toBeLessThanOrEqual(step + 1e-9); step = now - last; } last = now; }
    expect(softLimit(-0.1, 0.35)).toBe(-0.1); expect(last).toBeLessThan(0.3501);
  });
  it('look right straight ahead at 1, 2, 5 and 15 metres, resting and talking, now and new', () => {
    for (const n of PEOPLE) { const e = all.get(n)!; for (const far of [1, 2, 5, 15]) for (const shapes of [{}, { jawOpen: 0.6, smile: 0.4 }] as Record<string, number>[]) { const cam = cameraAt(e, far), approved = see(e, cam, { shapes: { ...manner(n), ...shapes } });
      for (const eased of [false, true]) { const s = see(e, cam, pose(e, { side: 0, up: 0, keen: 1, away: far }, eased, shapes)); expect(faults(s, { approved }), `${n} at ${far} m, new ${eased}`).toEqual([]); if (eased) expect(inward(s), n).toBeLessThan(0.235); } } }
  });
  it('look right to each side, up and down, and with the head turned', () => {
    for (const n of PEOPLE) { const e = all.get(n)!, cam = cameraAt(e, 2.5); for (const eased of [false, true]) {
      for (const look of [{ side: 0.3, up: 0 }, { side: -0.3, up: 0 }, { side: 0, up: 0.15 }, { side: 0, up: -0.15 }]) { const s = see(e, cam, pose(e, { ...look, keen: 1 }, eased)); expect(faults(s, { approved: rest.get(n), atYou: false }).filter((f) => f !== 'too much white'), `${n} ${JSON.stringify(look)} new ${eased}`).toEqual([]); expect(Math.min(s[0].iris, s[1].iris), `${n} iris left in view`).toBeGreaterThan(0.2); }
      for (const round of [30, -30]) { const c = cameraAt(e, 2.5, round), approved = see(e, c, { shapes: manner(n) }), s = see(e, c, pose(e, { side: 0, up: 0, keen: 1 }, eased)); expect(faults(s, { approved, atYou: false }), `${n} from ${round}`).toEqual([]); } } }
  });
  it('shut right over the ball, with nothing coming through', () => {
    for (const n of PEOPLE) { const e = all.get(n)!, cam = cameraAt(e, 2.5); let last = rest.get(n)!.map((s) => s.pixels); for (const b of [0.25, 0.5, 0.75, 1]) { const s = see(e, cam, { shapes: { ...manner(n), blink: b, blinkArc: 4 * b * (1 - b) } }); s.forEach((k, i) => { expect(k.pixels, `${n} at ${b}`).toBeLessThan(last[i]); if (b < 1) expect(k.through, `${n} at ${b}`).toBeLessThan(0.02); else expect(k.pixels / rest.get(n)![i].pixels, `${n} shut`).toBeLessThan(0.015); }); last = s.map((k) => k.pixels); }
      const eased = pose(e, { side: 0, up: 0, keen: 1 }, true), shut = see(e, cam, { ...eased, shapes: { ...eased.shapes, blink: 1 } }); shut.forEach((k, i) => expect(k.pixels / rest.get(n)![i].pixels, `${n} shut, looking at you`).toBeLessThan(0.015)); }
  });
  it('catches eyes that are wrong, and the first Bloodshot still', () => {
    const e = all.get('jim')!, cam = cameraAt(e, 2.5), approved = rest.get('jim')!, turned = (l: number, r: number, c = cam) => see(e, c, { turn: [V(l * DEG), V(r * DEG)], shapes: manner('jim') });
    expect(faults(turned(-3, 3), { approved })).toContain('cross-eyed'); expect(faults(turned(18, -18), { approved })).toContain('wall-eyed'); expect(faults(turned(25, 25), { approved })).toContain('iris in the corner');
    // "Jim first still": the camera five degrees round, each eye aimed at it by itself and a dart of two degrees on top.
    const c = cameraAt(e, 2.5, 5), still = faults(turned(3.85 + 2, 6.15 + 2, c), { approved: see(e, c, { shapes: manner('jim') }) }); expect(still).toContain('iris in the corner'); expect(faults(turned(3.85, 6.15, c), { approved: see(e, c, { shapes: manner('jim') }) })).toEqual(expect.arrayContaining(['cross-eyed', 'iris in the corner']));
    const wide = approved.map((s) => ({ ...s, iris: 0.3, above: 0.3, below: 0.3, through: 0.2 })) as Pair; expect(faults(wide, { approved })).toEqual(expect.arrayContaining(['too much white', 'startled: white all round', 'eye through the lid']));
    expect(stareFaults(new Array(1200).fill(0), 0.03)).toEqual(['dead stare']); expect(stareFaults([...Array(1200)].map((_, i) => 0.006 * Math.sin(i / 20)), 0.03)).toContain('restless eyes');
  });
  it('would pass the medic and Sam as new people, and send back the rest', () => {
    expect(PEOPLE.filter((n) => !faults(rest.get(n)!).some((f) => ['cross-eyed', 'wall-eyed', 'eyes disagree'].includes(f)))).toEqual(['sam', 'medic']);
  });
  it('knows where the painted eyes are', () => {
    for (const n of PEOPLE) { const e = all.get(n)!; if (e.kind !== 'painted') continue; const p = PAINTED[(e.face.material as T.Material).name]; expect(p, n).toBeTruthy(); expect(Math.abs(p.radius - e.eyes[0].radius)).toBeLessThan(2e-5); e.eyes.forEach((k, i) => [...k.iris, ...k.at, ...k.half].forEach((v, j) => expect(Math.abs(v - p.eyes[i][j]), `${n} ${i} ${j}`).toBeLessThan(2e-5))); }
  });
  it('are alive in the game: quick looks with rests between, and nobody but the four on the sheet changes when switched on', () => {
    // A blank sheet stands in for the picture: only the movement is measured here.
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) }) }) });
    const stuck = (on: boolean) => { NEW_EYES.on = on; const out: string[] = []; for (const n of PEOPLE) { if (n === 'jim') continue; const e = all.get(n)!, m = e.face.material as T.MeshStandardMaterial, sheet = new T.Texture({ width: 4, height: 4 } as never); m.map = m.roughnessMap = sheet;
      const crew = makeMojoCrew('crew', 1), actor = crew.actors[0], skin = new CrewSkin(actor, e.template!), slide = (skin as unknown as { eyes: { slide: { value: T.Vector2[] } } }).eyes.slide.value, x: number[] = []; for (let i = 0; i < 1200; i++) { actor.pose(0, false, 0, 0); skin.update(1 / 60); x.push(slide[0].x); if (!on || !EASED.includes(m.name)) expect(slide[0].x, `${n} is as approved`).toBe(slide[1].x); expect(slide[0].x - slide[1].x).toBeGreaterThanOrEqual(-1e-9); }
      const f = stareFaults(x, 0.03); if (f.length) out.push(`${n}: ${f.join()}`); skin.dispose(); crew.dispose(); } NEW_EYES.on = false; return out; };
    expect(stuck(false)).toEqual(['terry', 'maya', 'lee', 'sam', 'dj', 'rigger'].map((n) => `${n}: dead stare`)); // painted eyes, until the new look is switched on
    expect(stuck(true)).toEqual(['maya', 'lee', 'sam', 'rigger'].map((n) => `${n}: dead stare`)); // left as approved: nobody could see a difference on them
  }, 60000);
  it('put both eyes and the head on whoever is being watched', () => {
    NEW_EYES.on = true; const crew = makeMojoCrew('crew', 1), actor = crew.actors[0], skin = new CrewSkin(actor, all.get('colin')!.template!), inner = skin as unknown as { eyes: { slide: { value: T.Vector2[] } }; lookYaw: number };
    for (const side of [1, -1]) { skin.watch = new T.Vector3(side * 1.5, 1.6, 2); for (let i = 0; i < 6; i++) { actor.pose(0, false, 0, 0); skin.update(1 / 60); } const eyes = (inner.eyes.slide.value[0].x + inner.eyes.slide.value[1].x) / 2, head = inner.lookYaw; expect(eyes * side, 'eyes first').toBeGreaterThan(0.005);
      for (let i = 0; i < 180; i++) { actor.pose(0, false, 0, 0); skin.update(1 / 60); } expect(inner.lookYaw * side, 'then the head').toBeGreaterThan(Math.max(0.45, head * side)); expect(Math.abs(inner.eyes.slide.value[0].x + inner.eyes.slide.value[1].x) / 2, 'and the eyes come back to the middle').toBeLessThan(0.005); }
    skin.dispose(); crew.dispose(); NEW_EYES.on = false;
  });
});
