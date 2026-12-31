import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CREW_SKINS, CrewSkin, SHORT_LEGS, readCrewTemplate, type CrewSkinId } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

/** Colin's legs are short for the step everybody takes: round a corner the hips sank to 71% of their height standing. Colin alone has a step made to the legs. */
const V = () => new T.Vector3(), PACE = 1.55, DT = 1 / 60;
const template = async (who: CrewSkinId) => readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/' + CREW_SKINS[who], import.meta.url))), ''));
/** Straight on, then a quarter turn starting at picture `at`: hips, boots and hands in every picture. */
function round(model: Awaited<ReturnType<typeof template>>, at: number, corner = true) {
  const crew = makeMojoCrew('crew', 1), a = crew.actors[0], skin = new CrewSkin(a, model), bone = (n: string) => skin.root.getObjectByName(n)!.getWorldPosition(V());
  const hips = () => { skin.root.updateWorldMatrix(true, true); return (bone('thighL').y + bone('thighR').y) / 2; };
  let x = 0, z = 0, yaw = 0; for (let i = 0; i < 60; i++) skin.update(DT); const tall = hips(), high: number[] = [], all: number[] = [];
  for (let i = 0; i < at + 72; i++) {
    if (corner && i > at) yaw = Math.min(Math.PI / 2, yaw + 3.2 * DT); x += Math.sin(yaw) * PACE * DT; z += Math.cos(yaw) * PACE * DT;
    a.root.position.set(x, 0, z); a.root.rotation.y = yaw; skin.update(DT); high.push(hips()); if (i % 3 === 0) for (const n of ['footL', 'footR', 'handL', 'handR', 'head']) all.push(...bone(n).toArray());
  }
  skin.dispose(); crew.dispose(); let low = 9, fall = 0; for (let i = at - 4; i < high.length; i++) { low = Math.min(low, high[i] / tall); fall = Math.max(fall, high[i - 5] - high[i]); }
  return { low, fall, all };
}
describe('a step made to short legs', () => {
  it('Colin stays up in every corner, wherever in a step it comes', async () => {
    const model = await template('colin'); let low = 9, fall = 0; for (let at = 106; at <= 138; at += 2) { const r = round(model, at); low = Math.min(low, r.low); fall = Math.max(fall, r.fall); }
    if (process.env.SLIDE) console.log('Colin, lowest', (100 * low).toFixed(1), '%, fastest fall', (100 * fall).toFixed(1), 'cm in 0.08 s');
    // As measured on 31 December 2026: 86.7% and 7.5 cm. With everybody's step it was 71.2% and 9.4 cm. Neither may get worse.
    expect(low).toBeGreaterThan(0.866); expect(fall).toBeLessThan(0.0755);
  }, 60000);
  it('nobody else has it: they walk the same with it and without it, to the last figure', async () => {
    expect(Object.keys(SHORT_LEGS)).toEqual(['Colin']); const own = SHORT_LEGS.Colin;
    for (const who of Object.keys(CREW_SKINS) as CrewSkinId[]) {
      const model = await template(who), ways = () => [round(model, 122).all, round(model, 110, false).all]; let without: number[][]; const now = ways();
      try { delete SHORT_LEGS.Colin; without = ways(); } finally { SHORT_LEGS.Colin = own; }
      if (who === 'colin') expect(now, who).not.toEqual(without); else expect(now, who).toEqual(without);
    }
  }, 120000);
});
