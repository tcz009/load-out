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
  // Every picture he is drawn in is written down; he is held still for a photograph.
  await page.evaluate(() => {
    const v = (window as any).__loadout.tourDayJob.jim.rig.v3, seen: any = ((window as any).__jimEyes = { v, all: [], want: null, held: null }), step = v.update.bind(v), face = v.faces.find((f: any) => f.morphTargetDictionary.blink !== undefined), shape = (k: string) => face.morphTargetInfluences[face.morphTargetDictionary[k]];
    v.update = (dt: number, now: any) => { if (seen.held) return; step(dt, now); const [l, r] = v.turned, o = { talking: now.talking, keen: v.gaze.keen, jaw: shape('jawOpen'), blink: shape('blink'), left: 0.28 - l.x * 1.05, right: 0.28 + r.x * 1.05, level: Math.abs(l.y - r.y) }; seen.all.push(o); if (seen.want && ((seen.want === 'talking' && seen.all.filter((p: any) => p.talking && p.keen > 0.97).length > 6 && o.talking && o.keen > 0.97 && o.jaw > 0.15 && o.blink < 0.05) || (seen.want === 'blinking' && o.blink > 0.9))) seen.held = o; };
  });
  for (const want of ['talking', 'blinking']) {
    await page.evaluate((w) => { const s = (window as any).__jimEyes; s.held = null; s.want = w; }, want);
    await page.waitForFunction(() => (window as any).__jimEyes.held, undefined, { timeout: 60000 });
    // As close as a player can pinch in, from where they are looking.
    await page.evaluate(() => { const j = (window as any).__loadout.tourDayJob, p = (window as any).__jimEyes.v.head.getWorldPosition(j.camera.position.clone()); p.y += 0.12; const from = j.camera.position.clone().sub(p); from.y = 0.2; from.setLength(j.control.minDistance); j.control.target.copy(p); j.camera.position.copy(p).add(from); j.control.update(); j.dirty = true; });
    await page.waitForTimeout(700);
    const at = await page.evaluate(() => { const j = (window as any).__loadout.tourDayJob, h = (window as any).__jimEyes.v.head, on = (up: number) => { const p = h.getWorldPosition(j.camera.position.clone()); p.y += up; p.project(j.camera); const b = j.view.getBoundingClientRect(); return { x: b.left + ((p.x + 1) / 2) * b.width, y: b.top + ((1 - p.y) / 2) * b.height }; }, a = on(0.12), b = on(0.62); return { ...a, size: a.y - b.y }; });
    await info.attach(`Jim ${want}, phone`, { body: await page.screenshot(), contentType: 'image/png' });
    await info.attach(`Jim ${want}, close`, { body: await page.screenshot({ clip: { x: Math.max(0, at.x - at.size / 2), y: Math.max(0, at.y - at.size / 2), width: at.size, height: at.size } }), contentType: 'image/png' });
  }
  const all: any[] = await page.evaluate(() => { const s = (window as any).__jimEyes; s.want = s.held = null; return s.all; }), talk = all.filter((o) => o.talking && o.keen > 0.97), mean = (k: string) => talk.reduce((n, o) => n + o[k], 0) / talk.length;
  await info.attach('numbers', { body: JSON.stringify({ pictures: all.length, talking: talk.length, left: mean('left'), right: mean('right') }), contentType: 'application/json' });
  expect(talk.length).toBeGreaterThan(5);
  // The small darts move both eyes the same way, so the two together say how far in they sit.
  for (const o of talk) { expect((o.left + o.right) / 2).toBeCloseTo(0.2, 1); expect(o.level).toBeLessThan(1e-9); }
  expect((mean('left') + mean('right')) / 2).toBeCloseTo(0.2, 2);
});
