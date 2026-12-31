import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, readCrewTemplate } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

/** Turning, and off again while one boot is still being put down. That boot was left behind: the body came down after it by up to 60 cm in a few pictures, then sprang back up. */
const V = () => new T.Vector3(), WHO = ['terry', 'lee', 'rosa', 'colin'] as const, template = async (who: (typeof WHO)[number] | 'jake') => readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/' + CREW_SKINS[who], import.meta.url))), ''));
const DT = 1 / 60, PACE = 1.45, /** Of their height standing still. Colin's half turns are the lowest: his steps are long for his legs. */ LOW = 0.8;
type Walker = { root: T.Object3D; skin: CrewSkin; height: (bone: string) => number; step: (x: number, z: number, yaw: number) => void; dispose: () => void };
function walker(model: Awaited<ReturnType<typeof template>>): Walker {
  const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model);
  return { root: a.root, skin, height: (n) => skin.root.getObjectByName(n)!.getWorldPosition(V()).y, step: (x, z, yaw) => { a.root.position.set(x, 0, z); a.root.rotation.y = yaw; skin.update(DT); skin.root.updateWorldMatrix(true, true); }, dispose: () => { skin.dispose(); crew.dispose(); } };
}
describe('setting off', () => {
  for (const who of WHO) it(`${who}: the head stays up and calm, whenever they go`, async () => {
    const model = await template(who), said: string[] = [];
    for (const turn of [-1.6, 0.8, 1.6, 3]) for (const wait of [2, 5, 8, 11, 14, 24]) for (const walked of [0, 0.7, 1.1]) {
      const w = walker(model); let x = 0, z = 0, yaw = 0; for (let i = 0; i < 40; i++) w.step(x, z, yaw); const tall = w.height('head');
      for (let d = 0; d < walked; d += PACE * DT) { z += PACE * DT; w.step(x, z, yaw); }
      let was = w.height('head'), fast = 0, low = 9;
      for (let i = -wait; i < 70; i++) {
        yaw += Math.sign(turn) * Math.min(Math.abs(turn - yaw), 4 * DT); const v = i < 0 ? 0 : Math.min(PACE, (i + 1) * 0.08); x += Math.sin(yaw) * v * DT; z += Math.cos(yaw) * v * DT; w.step(x, z, yaw);
        const h = w.height('head'); fast = Math.max(fast, Math.abs(h - was) / DT); low = Math.min(low, h); was = h;
      }
      w.dispose(); if (fast > 1.8 || low < tall * LOW) said.push(`turn ${turn}, off after ${wait} pictures, ${walked} m before: head ${fast.toFixed(1)} m/s, down to ${((100 * low) / tall).toFixed(0)}%`);
    }
    expect(said).toEqual([]);
  }, 120000);
  it('nudged to and fro by a hair is not turning round', async () => {
    const model = await template('jake'); let most = 0;
    for (let n = 40; n < 130; n += 6) { // wherever in a step it catches them
      const w = walker(model); let z = 0; for (let i = 0; i < n; i++) w.step(0, (z += 0.4 * DT), 0);
      const seen: number[] = []; for (let i = 0; i < 40; i++) { w.step(0, z + (i % 2 ? 0.0026 : 0), 0); seen.push(w.height('head')); }
      for (let i = 22; i < 40; i++) most = Math.max(most, Math.abs(seen[i] - 2 * seen[i - 1] + seen[i - 2]) / 2); w.dispose();
    }
    if (process.env.SLIDE) console.log('trembles', (most * 1000).toFixed(1), 'mm'); expect(most * 1000, 'the head trembles, mm').toBeLessThan(2);
  });
  it('a step cut short for a moment does not throw the back round', async () => {
    const model = await template('jake'); let most = 0;
    const back = (w: Walker) => w.root.getWorldQuaternion(new T.Quaternion()).invert().multiply(w.skin.root.getObjectByName('chest')!.getWorldQuaternion(new T.Quaternion()));
    for (let n = 40; n < 130; n += 5) for (const rest of [1, 2, 4]) { // wherever in a step it catches them
      const w = walker(model); let z = 0; for (let i = 0; i < n; i++) w.step(0, (z += 0.7 * DT), 0); for (let i = 0; i < rest; i++) w.step(0, z, 0);
      let was = back(w); for (let i = 0; i < 6; i++) { w.step(0, (z += 0.7 * DT), 0); const now = back(w); most = Math.max(most, (was.angleTo(now) * 180) / Math.PI / DT); was = now; } w.dispose();
    }
    if (process.env.SLIDE) console.log('the back', most.toFixed(0), 'degrees a second'); expect(most, 'the back, degrees a second').toBeLessThan(190);
  });
});
