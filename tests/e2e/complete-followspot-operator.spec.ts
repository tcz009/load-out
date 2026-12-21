import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Followspot Operator: crew-menu entry, monitor aim, fader + blackout, non-overlapping Jim cues and debrief', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  const entry = page.locator('[data-action="open-followspot"]');
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(page.locator('.fs-job')).toBeVisible({ timeout: 30_000 });
  const dbg = () => page.evaluate(() => (window as any).__loadout.followspot.debugState());
  let s = await dbg();
  expect(s.phase).toBe('standby');
  expect(s.level).toBe(0);
  await page.keyboard.press('ArrowLeft');
  expect((await dbg()).aimX).toBeLessThan(0);
  await page.locator('[data-testid="followspot-fader"]').evaluate((el) => { (el as HTMLInputElement).value = '50'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  // Spot is shuttered until GO: the fader changes but the stage stays dark.
  expect((await dbg()).fader).toBe(50);
  expect((await dbg()).level).toBe(0);
  await page.locator('[data-testid="followspot-blackout"]').click();
  expect((await dbg()).blacked).toBe(true);
  await page.locator('[data-testid="followspot-restore"]').click();
  expect((await dbg()).blacked).toBe(false);
  expect((await dbg()).fader).toBe(50);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('complete-followspot-operator.png') });

  // Drive the deterministic 38 s route with the reticle kept on the singer and a usable fader.
  await page.evaluate(() => {
    const f = (window as any).__loadout.followspot;
    for (let i = 0; i < 900 && !f.debugState().done; i += 1) {
      const t = f.target(f.t + 0.05); f.aimX = t.x; f.aimY = t.y; f.faderValue = 85;
      f.update(0.05);
    }
  });
  s = await dbg();
  expect(s.done).toBe(true);
  expect(s.phase).toBe('done');
  expect(s.score).toBeGreaterThan(80);
  expect(s.cueRuns.map((r: any) => r.id)).toEqual(['briefing', 'standby', 'go', 'half_up', 'chorus_up', 'fade_out', 'out']);
  for (let i = 1; i < s.cueRuns.length; i += 1) expect(s.cueRuns[i - 1].end).toBeLessThanOrEqual(s.cueRuns[i].start);
  await expect(page.locator('[data-testid="followspot-caption"]')).toHaveText('');
  await expect(page.locator('[data-testid="followspot-score"]')).toContainText('Debrief');
  await page.locator('[data-testid="followspot-retry"]').click();
  s = await dbg();
  expect(s.done).toBe(false);
  expect(s.t).toBe(0);
  expect(s.cueRuns).toEqual([]);
  await page.locator('.fs-head [data-fs-action="exit"]').click();
  await expect(page.locator('.fs-job')).toHaveCount(0);
  expect(errors).toEqual([]);
});
