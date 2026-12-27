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
      await page.keyboard.down('ArrowUp');try{await expect(page.getByTestId('f2f-place-control')).toBeEnabled({timeout:120000});}finally{await page.keyboard.up('ArrowUp');}
    }
    await page.waitForFunction(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="f2f-target"]'); return !!b && !b.hidden; }, undefined, { timeout: 10_000 });
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-testid="f2f-target"]')!.click());
  };
  for (let i = 0; i < 7; i++) await place();
  await expect(job).toHaveAttribute('data-step','7');
  await page.waitForTimeout(300);
  await page.screenshot({path:test.info().outputPath('festival-steelshield-gates.png')});
  await place();
  await expect(job).toHaveAttribute('data-step','8');
  await expect(job).toHaveAttribute('data-hardware-checked','false');
  await expect(page.getByTestId('f2f-hardware-target')).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:test.info().outputPath('festival-hardware-tin.png')});
  await page.getByTestId('f2f-hardware-target').click();
  await expect(job).toHaveAttribute('data-hardware-checked','true');
  await expect(job).toHaveAttribute('data-step','8');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.field-to-festival.v1')!).hardwareChecked)).toBe(true);
  for(let i=8;i<12;i++)await place();
  await expect(job).toHaveAttribute('data-step', '12');
  expect(await page.evaluate(() => localStorage.getItem('loadout.field-to-festival.v1'))).toContain('"step":12');
  await page.reload(); await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await openWorkshopJob(page,'open-field-to-festival');
  await expect(page.locator('[data-testid="field-to-festival"]')).toHaveAttribute('data-step', '12', { timeout: 60_000 });
  await expect(job).toHaveAttribute('data-hardware-checked','true');
  for (let i = 12; i < 40; i++) await place();
  await expect(page.locator('[data-testid="field-to-festival"]')).toHaveAttribute('data-stage', 'mojo');
  await expect(page.locator('[data-testid="f2f-count"]')).toHaveText(/40 \/ 45 build tasks/);
  for (let i = 40; i < 44; i++) await place();
  await expect(job).toHaveAttribute('data-step','44');
  await page.waitForTimeout(250);
  await page.locator('[data-f2f="stage"]').click();
  await page.waitForTimeout(250);
  await page.screenshot({path:test.info().outputPath('festival-modular-pit.png')});
  await place();
  const root = page.locator('[data-testid="field-to-festival"]');
  await expect(root).toHaveAttribute('data-finished', 'true'); await expect(root).toHaveAttribute('data-stage', 'show');
  await expect(page.locator('[data-testid="f2f-count"]')).toContainText('SHIFT COMPLETE');
  await page.screenshot({ path: test.info().outputPath('festival-field-night-show.png') });
  page.once('dialog',d=>d.accept());await page.locator('[data-f2f="restart"]').click(); await expect(root).toHaveAttribute('data-step', '0');await expect(root).toHaveAttribute('data-hardware-checked','false');
  await page.locator('.f2f-head [data-f2f="exit"]').click(); await expect(job).toHaveCount(0);
  await expect(page.locator('[data-action="open-field-to-festival"]')).toBeVisible(); expect(errors).toEqual([]);
});
