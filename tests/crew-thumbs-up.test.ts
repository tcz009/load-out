import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewSkinId } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const IDS = Object.keys(CREW_SKINS) as CrewSkinId[], FINGERS = ['index', 'middle', 'ring', 'pinky'];
const raw = (id: CrewSkinId) => new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS[id]}`, import.meta.url))), '');
const skins = (o: T.Object3D) => { const out: T.SkinnedMesh[] = []; o.traverse((m) => { if (m instanceof T.SkinnedMesh) out.push(m); }); return out; };
const at = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
/** How far each finger's skin changes bone from the joint it should change at, at rest. The worst of them, in metres. */
function offJoint(scene: T.Object3D): number {
  let worst = 0; const p = new T.Vector3();
  for (const skin of skins(scene).filter((s) => s.name.includes('_Body'))) for (const side of ['L', 'R']) for (const f of FINGERS) for (const n of [1, 2]) {
    const { position, skinIndex, skinWeight } = skin.geometry.attributes, k = (i: number) => skin.skeleton.bones.findIndex((b) => b.name === `${f}${i}${side}`), a = k(n), b = k(n + 1), sum = new T.Vector3(); let all = 0;
    for (let i = 0; i < position.count; i++) { let wa = 0, wb = 0; for (let c = 0; c < 4; c++) { const j = skinIndex.getComponent(i, c), w = skinWeight.getComponent(i, c); if (j === a) wa += w; if (j === b) wb += w; } const w = Math.min(wa, wb); if (w > 0.2) { sum.addScaledVector(p.fromBufferAttribute(position, i), w); all += w; } }
    if (all) worst = Math.max(worst, sum.divideScalar(all).applyMatrix4(skin.skeleton.boneInverses[k(n + 1)]).length());
  }
  return worst;
}

describe('a thumbs up', () => {
  it.each(IDS)('%s: a shut fist with the thumb up, clear of the body', async (id) => {
    const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, readCrewTemplate(await raw(id))), bone = (n: string) => skin.root.getObjectByName(n)!;
    a.pose(0, false, 0, 0); skin.thumbsUp = 1; for (let i = 0; i < 30; i++) { a.pose(0, false, 0, 0); skin.update(1 / 30); } a.root.updateWorldMatrix(true, true);
    const hand = bone('handR'), inHand = (o: T.Object3D) => hand.worldToLocal(at(o)), out = new T.Vector3(0.762, 0, -0.648);
    for (const f of FINGERS) {
      const [one, two, three] = [1, 2, 3].map((n) => inHand(bone(`${f}${n}R`)));
      expect(two.clone().sub(one).normalize().dot(out), `${f} goes out of the palm`).toBeGreaterThan(0.9);
      expect(three.y, `${f} folds back over it`).toBeLessThan(two.y + 0.012);
      const way = new T.Vector3(0, 1, 0).applyQuaternion(bone(`${f}3R`).getWorldQuaternion(new T.Quaternion())).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()).invert());
      expect(way.dot(out), `${f} ends on the palm`).toBeLessThan(-0.3);
    }
    const thumb = new T.Vector3(0, 1, 0).applyQuaternion(bone('thumb3R').getWorldQuaternion(new T.Quaternion())); expect(thumb.y, 'thumb up').toBeGreaterThan(0.8);
    expect(skin.wrist('R')).toBeLessThan(0.7);
    // Their fist is where their own shoulder says, not at one height for everybody.
    const fist = skin.fist('R', new T.Vector3()), shoulder = at(bone('upper_armR')); expect(shoulder.y - fist.y).toBeGreaterThan(-0.05); expect(shoulder.y - fist.y).toBeLessThan(0.2); expect(fist.z - shoulder.z).toBeGreaterThan(0.15);
    skin.dispose(); crew.dispose();
  }, 60000);
  it.each(['maya', 'medic'] as const)('%s: every finger bends at its joints', async (id) => {
    const was = await raw(id); expect(offJoint(was.scene), 'as the file is').toBeGreaterThan(0.03);
    expect(offJoint(readCrewTemplate(was).scene), 'as it is worn').toBeLessThan(0.009);
  }, 60000);
  // Maya's file keeps 121 points of finger skin along with the head. Those go with the hand; every other point stays exactly as it was.
  it.each(IDS)('%s: nothing on the head changes', async (id) => {
    const heads = (o: T.Object3D) => skins(o).filter((m) => /_Head/.test(m.name) || /_Head/.test(m.parent?.name ?? '')), was = heads((await raw(id)).scene), now = heads(readCrewTemplate(await raw(id)).scene);
    expect(was.length).toBeGreaterThan(0); expect(now).toHaveLength(was.length); let fingers = 0;
    was.forEach((m, i) => {
      const [g, h] = [m.geometry, now[i].geometry], { skinIndex, skinWeight, position } = g.attributes, finger = m.skeleton.bones.map((b) => /^(index|middle|ring|pinky)\d/.test(b.name)), hand = m.skeleton.bones.map((b) => /^hand/.test(b.name)), p = new T.Vector3(); expect(Object.keys(h.attributes)).toEqual(Object.keys(g.attributes));
      const onFinger = Array.from({ length: position.count }, (_, n) => { let w = 0; for (let c = 0; c < 4; c++) if (finger[skinIndex.getComponent(n, c)]) w += skinWeight.getComponent(n, c); return w > 0; });
      onFinger.forEach((yes, n) => { if (!yes) return; fingers++; p.fromBufferAttribute(position, n); const reach = Math.min(...m.skeleton.boneInverses.filter((_, k) => hand[k]).map((k) => p.clone().applyMatrix4(k).length())); expect(reach, 'a finger point is at a hand').toBeLessThan(0.25); });
      for (const k of Object.keys(g.attributes)) { const [x, y] = [g.attributes[k], h.attributes[k]]; let off = 0; for (let n = 0; n < x.count; n++) if (!onFinger[n]) for (let c = 0; c < x.itemSize; c++) if (x.getComponent(n, c) !== y.getComponent(n, c)) off++; expect(off, k).toBe(0); }
    });
    expect(fingers).toBe(id === 'maya' ? 121 : 0);
  }, 60000);
});
describe('hands with nothing in them',()=>{
  // The walk clip on its own rolls the palm up to the sky at the front of every swing.
  it.each(IDS)('%s: never walks with a palm turned up', async (id) => {
    const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, readCrewTemplate(await raw(id))), q = new T.Quaternion(); let up = -1;
    for (let n = 0; n < 180; n++) { a.root.position.z += 1.4 / 60; a.pose((n / 60) * 8, true, 0, 0); skin.update(1 / 60); if (n < 60) continue; a.root.updateWorldMatrix(true, true);
      for (const [side, m] of [['L', 1], ['R', -1]] as const) up = Math.max(up, new T.Vector3(-0.762 * m, 0, -0.648).applyQuaternion(skin.root.getObjectByName(`hand${side}`)!.getWorldQuaternion(q)).y); }
    expect(up).toBeLessThan(0.45); skin.dispose(); crew.dispose();
  }, 60000);
});
