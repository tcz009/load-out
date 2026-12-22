import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';
test.use({ serviceWorkers: 'block' });
test('Field to Festival: 45 build tasks, front-of-stage pit, night show, reload resume, restart and Home', async ({ page }) => {
  test.setTimeout(600_000);
  // Full state progression uses the supported reduced-motion path; normal
  // animation and camera behavior are covered in the dedicated polish specs.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await boot(page); await openWorkshopJob(page,'open-field-to-festival');
  const job = page.locator('[data-testid="field-to-festival"]'); await expect(job).toBeVisible();
  await expect(job).toHaveAttribute('data-step', '0');
  const place = async () => {
    await page.waitForFunction(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]'); return !!b && !b.disabled; }, undefined, { timeout: 120_000 });
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]')!.click());
    if (await job.getAttribute('data-holding') === 'unload') {
      await expect(page.locator('[data-testid="f2f-drive"]')).toBeVisible();
      for (const dir of ['up', 'up', 'right']) await page.evaluate((d) => document.querySelector<HTMLButtonElement>(`[data-dir="${d}"]`)!.click(), dir);
    }
    await page.waitForFunction(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="f2f-target"]'); return !!b && !b.hidden; }, undefined, { timeout: 10_000 });
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-testid="f2f-target"]')!.click());
  };
  for (let i = 0; i < 12; i++) await place();
  await expect(job).toHaveAttribute('data-step', '12');
  expect(await page.evaluate(() => localStorage.getItem('loadout.field-to-festival.v1'))).toContain('"step":12');
  await page.reload(); await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await openWorkshopJob(page,'open-field-to-festival');
  await expect(page.locator('[data-testid="field-to-festival"]')).toHaveAttribute('data-step', '12', { timeout: 60_000 });
  for (let i = 12; i < 40; i++) await place();
  await expect(page.locator('[data-testid="field-to-festival"]')).toHaveAttribute('data-stage', 'mojo');
  await expect(page.locator('[data-testid="f2f-count"]')).toHaveText(/40 \/ 45 build tasks/);
  for (let i = 40; i < 45; i++) await place();
  const root = page.locator('[data-testid="field-to-festival"]');
  await expect(root).toHaveAttribute('data-finished', 'true'); await expect(root).toHaveAttribute('data-stage', 'show');
  await expect(page.locator('[data-testid="f2f-count"]')).toContainText('SHIFT COMPLETE');
  await page.screenshot({ path: test.info().outputPath('festival-field-night-show.png') });
  await page.locator('[data-f2f="restart"]').click(); await expect(root).toHaveAttribute('data-step', '0');
  await page.locator('.f2f-head [data-f2f="exit"]').click(); await expect(job).toHaveCount(0);
  await expect(page.locator('[data-action="open-field-to-festival"]')).toBeVisible(); expect(errors).toEqual([]);
});
