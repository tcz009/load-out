import { expect, test } from '@playwright/test';
import { boot, debugState, solveByHints, openWorkshopJob } from './helpers';

test('opens Scenic Shift and sends the complete load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  await openWorkshopJob(page,'open-scenic-shift');
  const modal = page.locator('#modal-root');
  await expect(modal.getByRole('heading', { name: 'Scenic Shift: The Get-In' })).toBeVisible();
  for (const kit of ['8×4 Flat', '4×4 Flat', '20-Weight Skate', 'TV Case']) {
    await expect(modal.locator('.brief-new').getByText(kit, { exact: true })).toBeVisible();
  }
  await page.locator('[data-action="confirm-start"]').click();
  await expect(page.locator('#send-label')).toHaveText('Strap & Send');
  await expect(page.locator('.manifest-chip')).toHaveCount(6);
  const thumbs = page.locator('.manifest-chip img');
  await expect(thumbs).toHaveCount(6);
  await expect.poll(() => thumbs.evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const tv = page.locator('.manifest-chip[data-type-id="tv_case"]');
  await tv.tap();
  await expect(page.locator('#tip-btn')).toBeDisabled();
  await expect(page.locator('#rotate-btn')).toBeEnabled();
  await page.locator('#rotate-btn').tap();
  expect((await debugState(page)).play.ghost.up).toBe(1);
  await tv.tap();
  await solveByHints(page);
  const loaded = await debugState(page);
  expect(loaded.play.placed).toHaveLength(9);
  expect(loaded.play.send.ok).toBe(true);
  await page.locator('#send-btn').click();
  await expect.poll(async () => (await debugState(page)).play.status).toBe('complete');
  await expect(modal).toBeVisible({ timeout: 45_000 });
  expect(errors).toEqual([]);
});
