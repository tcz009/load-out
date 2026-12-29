import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { crowdFigure } from '../src/barrier/pit-audience';
import { CROWD_CYCLE, CrowdPeople, PeopleParts, TALL, makeTemplate, paintSheets, personGeometry, recordMoves } from '../src/render/crowd-people';
import { CHOICES, FACES, PARTS, plainRecipe, readRecipe, surprise, type Recipe } from '../src/render/people-recipe';
// @ts-expect-error a plain script for the builder page
import { clean, fileName } from '../scripts/crew-builder/saver.mjs';

const file = readFileSync(fileURLToPath(new URL('../scripts/crew-builder/people.bin', import.meta.url))), parts = new PeopleParts(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const ids = (p: (typeof PARTS)[number]) => CHOICES[p].map((c) => c.id), mulberry = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BUDGET = 2500;
/** A body is sound: real numbers only, every corner on a real point, weights that add up, and on the floor. */
function sound(g: THREE.BufferGeometry): { tris: number; low: number; high: number } {
  const p = g.getAttribute('position'), w = g.getAttribute('skinWeight'), j = g.getAttribute('skinIndex'), index = g.index!; let bad = 0, low = Infinity, high = -Infinity, top = 0;
  for (let i = 0; i < p.count; i += 1) { const y = p.getY(i); if (!Number.isFinite(p.getX(i) + y + p.getZ(i))) bad += 1; low = Math.min(low, y); high = Math.max(high, y); if (Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) > 0.02) bad += 1; if (j.getX(i) >= parts.head.bones.length) bad += 1; }
  for (let i = 0; i < index.count; i += 1) top = Math.max(top, index.getX(i)); if (top >= p.count) bad += 1;
  expect(bad).toBe(0); return { tris: index.count / 3, low, high };
}

describe('recipes', () => {
  it('opens what it saved, and fills in anything missing or no longer on offer', () => {
    for (let s = 1; s < 60; s += 1) { const r = surprise(mulberry(s)); expect(readRecipe(JSON.stringify(r))).toEqual(r); expect(readRecipe(clean(JSON.parse(JSON.stringify(r))))).toEqual(r); }
    const old = readRecipe({ name: 'Old', top: 'polo', hat: 'crown', extra: 5 }); expect(old).toEqual({ ...plainRecipe(), name: 'Old', top: 'polo' });
    for (const no of ['[]', '{}', 'null', '{"name":"x"}']) expect(() => readRecipe(no)).toThrow();
  });
  it('surprises with somebody different, always from the choices', () => {
    const seen = new Set<string>(); for (let s = 0; s < 200; s += 1) { const r = surprise(mulberry(s * 31 + 5)); for (const p of PARTS) expect(ids(p)).toContain(r[p]); seen.add(PARTS.map((p) => r[p]).join()); } expect(seen.size).toBeGreaterThan(195);
  });
  it('keeps a saved file inside its own folder', () => { expect(fileName('../../etc/passwd')).toBe('etc-passwd.json'); expect(fileName('../')).toBe('person.json'); expect(clean({ name: 'A', top: 'tee', nested: { a: 1 }, 'bad key!': 'x' })).toEqual({ name: 'A', top: 'tee' }); });
});

describe('bodies', () => {
  it('builds every top with all trousers, boots and builds, within the budget, on the floor', () => {
    let most = 0;
    for (const top of ids('top')) for (const trousers of ids('trousers')) for (const boots of ids('boots')) for (const build of ids('build')) {
      const g = personGeometry(parts, { ...plainRecipe(), top, trousers, boots, build, hair: 'bob', hat: 'hardhat', headset: 'yes', radio: 'yes' }, 'far'), s = sound(g); most = Math.max(most, s.tris); expect(Math.abs(s.low)).toBeLessThan(0.012); g.dispose();
    }
    expect(most).toBeLessThanOrEqual(BUDGET);
  }, 120000);
  it('builds every face with all hair, hats, headsets and beards, within the budget', () => {
    let most = 0;
    for (const face of FACES) for (const hair of ids('hair')) for (const hat of ids('hat')) for (const headset of ids('headset')) { const g = personGeometry(parts, { ...plainRecipe(), face, hair, hat, headset, radio: 'yes' }, 'far'), s = sound(g); most = Math.max(most, s.tris); expect(s.high).toBeGreaterThan(1.6); expect(s.high).toBeLessThan(2.05); g.dispose(); }
    expect(most).toBeLessThanOrEqual(BUDGET);
  }, 120000);
  it('has a full body for close up, with eyes that shut', () => { const s = personGeometry(parts, { ...plainRecipe(), hat: 'hardhat', headset: 'yes' }, 'near'), n = sound(s).tris; expect(n).toBeGreaterThan(8000); expect(n).toBeLessThan(18000); const m = s.morphAttributes.position![0]; let moved = 0; for (let i = 0; i < m.count; i += 1) moved = Math.max(moved, Math.abs(m.getY(i))); expect(moved).toBeGreaterThan(0.005); expect(moved).toBeLessThan(0.04); });
  it('gives no two faces the same shape', () => { const all = FACES.map((f) => parts.metres(`head_near_P_${f}`)); for (let a = 0; a < all.length; a += 1) for (let b = a + 1; b < all.length; b += 1) { let far = 0; for (let i = 0; i < all[a].length; i += 3) far = Math.max(far, Math.hypot(all[a][i] - all[b][i], all[a][i + 1] - all[b][i + 1], all[a][i + 2] - all[b][i + 2])); expect(far).toBeGreaterThan(0.006); } });
});

describe('colours', () => {
  it('colours skin, cloth and hi-vis from the recipe, without a browser', () => {
    for (const n of ['tee', 'jeans', 'trainers']) { const flat = { width: 4, height: 4 }; parts.pictures.set(`${n}_shade`, { ...flat, data: new Uint8Array(64).fill(188) }); parts.pictures.set(`${n}_normal`, { ...flat, data: new Uint8Array(64).fill(128) }); const kind = n === 'tee' ? 1 : n === 'jeans' ? 5 : 7, d = new Uint8Array(64).fill(kind * 16); if (n === 'tee') for (let i = 1; i < 64; i += 4) d[i] = 3 * 16; parts.pictures.set(`${n}_stuff`, { ...flat, data: d }); }
    const r: Recipe = { ...plainRecipe(), top: 'tee', trousers: 'jeans', boots: 'trainers', topColour: 'red' }, plain = paintSheets(parts, r).colour, vest = paintSheets(parts, { ...r, vest: 'yellow' }).colour;
    expect(plain[0]).toBeGreaterThan(plain[1] * 2); expect(vest[1]).toBeGreaterThan(180); expect(vest[2]).toBeLessThan(90); parts.pictures.clear();
  });
});

describe('crowds', () => {
  it('moves like the crew: whole loops, feet on the floor, arms that go up', () => {
    const m = recordMoves(parts), wide = m.texture.image.width, data = m.texture.image.data as Float32Array, at = (row: number, bone: string, p: THREE.Vector3) => { const i = parts.head.bones.findIndex((b) => b.name === bone), o = row * wide * 4 + i * 12, d = (k: number) => data[o + k * 4] * p.x + data[o + k * 4 + 1] * p.y + data[o + k * 4 + 2] * p.z + data[o + k * 4 + 3]; return new THREE.Vector3(d(0), d(1), d(2)); };
    const rest = (bone: string) => { const chain: THREE.Matrix4[] = []; for (let i = parts.head.bones.findIndex((b) => b.name === bone); i >= 0; i = parts.head.bones[i].parent) { const b = parts.head.bones[i]; chain.unshift(new THREE.Matrix4().compose(new THREE.Vector3(...b.at), new THREE.Quaternion(...b.turn), new THREE.Vector3(1, 1, 1))); } return new THREE.Vector3().applyMatrix4(chain.reduce((a, b) => a.multiply(b), new THREE.Matrix4())); };
    const hand = rest('handL'), foot = rest('footL'), [w0, wn] = m.walk, first = at(w0, 'footL', foot), last = at(w0 + wn - 1, 'footL', foot), next = at(w0 + 1, 'footL', foot); expect(last.distanceTo(first)).toBeLessThan(next.distanceTo(first) * 3 + 0.03);
    let ahead = -9, behind = 9; for (let i = 0; i < wn; i += 1) { const z = at(w0 + i, 'footL', foot).z; ahead = Math.max(ahead, z); behind = Math.min(behind, z); } expect(ahead - behind).toBeGreaterThan(CROWD_CYCLE * 0.35); expect(ahead - behind).toBeLessThan(CROWD_CYCLE * 0.75);
    expect(at(m.idle[0], 'handL', hand).y).toBeLessThan(1.05); expect(at(m.clap[0], 'handL', hand).y).toBeGreaterThan(1.5); expect(at(m.both[0], 'handL', hand).y).toBeGreaterThan(1.5);
  });
  it('takes the calls a plain crowd takes: one draw for each recipe, nobody drawn who is not shown', () => {
    const a = surprise(mulberry(3)), b = surprise(mulberry(4)), crowd = new CrowdPeople(6, (i) => (i % 2 ? a : b), parts), scene = new THREE.Scene(); scene.add(crowd.root); expect(crowd.root.children).toHaveLength(2);
    for (let i = 0; i < 6; i += 1) crowd.pose(i, { ...crowdFigure(i), x: i, shown: i !== 5 }, 1); crowd.commit(); const m = new THREE.Matrix4(), mesh = crowd.root.children.find((c) => c.name === `crowd-${a.name}`) as THREE.InstancedMesh; mesh.getMatrixAt(2, m); expect(m.getMaxScaleOnAxis()).toBe(0); mesh.getMatrixAt(1, m); expect(m.elements[12]).toBe(3); expect(m.getMaxScaleOnAxis()).toBeCloseTo(crowdFigure(3).tall * TALL[a.height], 5);
    crowd.dispose(); expect(scene.children).toHaveLength(0);
  });
  it('gives a job a full person on the crew\'s own bones', () => { for (const build of ids('build')) for (const height of ids('height')) { const t = makeTemplate(parts, { ...plainRecipe(), build, height }); expect(t.gait.L.stand.at.y).toBeGreaterThan(0.03); expect(t.gait.L.stand.at.x).toBeGreaterThan(0.04); t.free(); } }, 60000);
});
