import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { CrewWalk, sectionEdge, sectionFaces, sectionPlaces, sectionRail, wrists } from '../src/barrier/section-carry';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewTemplate } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

/** Straight there and straight back the same way, never stopping in between: the boots have to notice. They did not, trailed 0.7 m behind and dragged the body down with them. */
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), models: CrewTemplate[] = [];
beforeAll(async () => { for (const who of ['terry', 'jake'] as const) models.push(readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/' + CREW_SKINS[who], import.meta.url))), ''))); });
const FAR = 1.4, LEG = 2.8;
/** `speed`: the crew speed button. `pair`: two people with a barrier between them. `only`: just the way there, or just the way back, for comparison. */
function walk(speed: number, pair: boolean, only?: 'there' | 'back') {
  const crew = makeMojoCrew('crew', pair ? 2 : 1), skins = crew.actors.map((a, i) => new CrewSkin(a, models[i])), gait = new CrewWalk(), dt = speed / 60, out = { behind: 0, drop: 0, rise: 0, slide: 0 }, was: { head: number; feet: T.Vector3[]; down: boolean[] }[] = [], tall: number[] = []; gait.dt = dt;
  for (let t = -1; t < LEG * (only ? 1 : 2) + 1; t += dt) {
    const at = V(0, 0.72, (FAR * (1 - Math.cos(Math.PI * ((only === 'back' ? 1 : 0) + Math.min(Math.max(t, 0) / LEG, only ? 1 : 2))))) / 2), p = pair ? sectionPlaces(at, 0, 0) : [at.clone().setY(0)], f = pair ? sectionFaces(0, 0) : [0];
    crew.actors.forEach((a, i) => {
      a.root.position.copy(p[i]); a.root.rotation.y = f[i];
      if (pair) gait.pose(a, 0, 1, 0.8, wrists(a, [sectionEdge(i, 0, -1, at, 0), sectionEdge(i, 0, 1, at, 0)]), undefined, sectionRail(a, i, 0, at, 0)); else gait.pose(a);
      skins[i].update(dt); a.root.updateWorldMatrix(true, true);
      const bone = (n: string) => skins[i].root.getObjectByName(n)!.getWorldPosition(V()), head = bone('head').y, feet = ['footL', 'footR'].map(bone), legs = (skins[i] as unknown as { feet: Record<'L' | 'R', { down: boolean }> }).feet, down = [legs.L.down, legs.R.down], last = was[i];
      if (t < -0.1) tall[i] = head; else if (last) {
        out.drop = Math.max(out.drop, tall[i] - head); out.rise = Math.max(out.rise, Math.abs(head - last.head) / dt);
        for (const q of feet) out.behind = Math.max(out.behind, Math.hypot(q.x - a.root.position.x, q.z - a.root.position.z));
        feet.forEach((q, k) => { if (down[k] && last.down[k]) out.slide = Math.max(out.slide, Math.hypot(q.x - last.feet[k].x, q.z - last.feet[k].z) / dt); });
      }
      was[i] = { head, feet, down };
    });
  }
  skins.forEach((s) => s.dispose()); crew.dispose(); return out;
}
const told = (w: ReturnType<typeof walk>) => `boot ${(w.behind * 100).toFixed(0)} cm from the body, head down ${(w.drop * 100).toFixed(0)} cm at ${w.rise.toFixed(2)} m/s, planted boot slid ${w.slide.toFixed(2)} m/s`;
describe('straight there and straight back', () => {
  for (const pair of [false, true]) for (const speed of [1, 2, 4]) it(`${pair ? 'a pair with a barrier' : 'one person'}, at ${speed} times`, () => {
    const ways = [walk(speed, pair, 'there'), walk(speed, pair, 'back')], both = walk(speed, pair), most = (k: keyof typeof both) => Math.max(...ways.map((w) => w[k])), say = `there: ${told(ways[0])}\nback on its own: ${told(ways[1])}\nthere and back: ${told(both)}`; if (process.env.SLIDE) console.log((pair ? 'PAIR ' : 'ONE ') + speed + '\n' + say);
    expect(both.behind, say).toBeLessThan(0.45); expect(both.drop, say).toBeLessThan(most('drop') + 0.05); expect(both.rise, say).toBeLessThan(0.6); expect(both.slide, 'no more than walking one way\n' + say).toBeLessThan(most('slide') * 1.05 + 0.02);
  }, 60000);
});
