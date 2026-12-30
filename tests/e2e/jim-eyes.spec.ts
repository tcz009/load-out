import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { boot, openWorkshopJob } from './helpers';

const early = JSON.parse(readFileSync('tests/fixtures/jim-fullframe-states.json', 'utf8')).early;
test.use({ serviceWorkers: 'block', deviceScaleFactor: 3 });

/** Jim's eyes as Tommy chose them (30 December), in a real job at phone size: 20 of 100 in while he talks to you, together, and shut when he blinks. */
test('Jim looks straight at you while he talks beside the loading bay', async ({ page }, info) => {
  test.setTimeout(240000);
  await page.addInitScript((state) => localStorage.setItem('loadout.full-shift.prototype.v1', JSON.stringify(state)), early);
  await boot(page); await openWorkshopJob(page, 'open-tour-day');
  await expect(page.getByTestId('tour-day')).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
  await page.waitForFunction(() => !!(window as any).__loadout.tourDayJob.jim?.rig?.v3, undefined, { timeout: 40000 });
  // Every picture he is drawn in is written down. A slow browser draws only a few while the line lasts, so the first loud word is held until his eyes have settled on you.
  // For the photographs he keeps still, the camera comes to him, and the lids are asked to shut the way the game asks them.
  await page.evaluate(() => {
    const j = (window as any).__loadout.tourDayJob, v = j.jim.rig.v3, seen: any = ((window as any).__jimEyes = { v, all: [], word: null, want: 'talking', held: null, near: 0 }), step = v.update.bind(v), face = v.faces.find((f: any) => f.morphTargetDictionary.blink !== undefined), shape = (k: string) => face.morphTargetInfluences[face.morphTargetDictionary[k]];
    const settled = () => seen.all.filter((p: any) => p.talking && p.keen > 0.97).length > 6;
    v.update = (dt: number, now: any) => {
      if (now.talking && now.jaw > 0.2 && now.blink < 0.05) seen.word ??= { ...now };
      if (!seen.held) {
        const it = !seen.word || !seen.want ? now : { ...seen.word, blink: seen.want === 'blinking' ? 1 : 0 }; step(dt, it);
        const [l, r] = v.turned, o = { talking: it.talking, keen: v.gaze.keen, jaw: shape('jawOpen'), blink: shape('blink'), left: 0.28 - l.x * 1.05, right: 0.28 + r.x * 1.05, level: Math.abs(l.y - r.y) }; seen.all.push(o);
        if (seen.word && settled() && (seen.want === 'talking' ? o.jaw > 0.05 && o.blink < 0.05 : seen.want === 'blinking' && o.blink > 0.99)) seen.held = o;
      }
      if (seen.near) { const p = v.head.getWorldPosition(j.camera.position.clone()); p.y += 0.12; const from = j.jim.rig.v3.head.getWorldDirection(p.clone()); from.y = 0.05; from.setLength(seen.near); j.control.target.copy(p); j.camera.position.copy(p).add(from); j.camera.lookAt(p); j.camera.updateMatrixWorld(); j.dirty = true; }
    };
  });
  for (const want of ['talking', 'blinking']) {
    await page.evaluate((w) => { const s = (window as any).__jimEyes; s.held = null; s.want = w; }, want);
    await page.waitForFunction(() => (window as any).__jimEyes.held, undefined, { timeout: 60000 });
    // As close as a player can pinch in, then closer, to see the eyes themselves.
    for (const [name, near] of [['phone', 4], ['close', 1.1]] as const) {
      await page.evaluate(async (n) => { (window as any).__jimEyes.near = n; for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); }, near);
      await info.attach(`Jim ${want}, ${name}`, { body: await page.screenshot(), contentType: 'image/png' });
    }
    await page.evaluate(() => { (window as any).__jimEyes.near = 0; });
  }
  const all: any[] = await page.evaluate(() => { const s = (window as any).__jimEyes; s.want = s.held = null; return s.all; }), talk = all.filter((o) => o.talking && o.keen > 0.97), mean = (k: string) => talk.reduce((n, o) => n + o[k], 0) / talk.length;
  await info.attach('numbers', { body: JSON.stringify({ pictures: all.length, talking: talk.length, left: mean('left'), right: mean('right') }), contentType: 'application/json' });
  expect(talk.length).toBeGreaterThan(5);
  // The small darts move both eyes the same way, so the two together say how far in they sit.
  for (const o of talk) { expect((o.left + o.right) / 2).toBeCloseTo(0.2, 1); expect(o.level).toBeLessThan(1e-9); }
  expect((mean('left') + mean('right')) / 2).toBeCloseTo(0.2, 2);
});
