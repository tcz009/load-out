import { expect, test } from '@playwright/test';
import { applyPlacementHint, boot, debugState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Career marks the ten chapter bosses and a tight-balance boss asks for 70+ in its brief', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(29, 3));
  await page.locator('[data-nav="career"]').click();
  await expect(page.locator('.level-row.is-boss')).toHaveCount(10);
  const boss = page.locator('[data-action="open-level"][data-level="L030"]');
  await expect(boss).toContainText('BOSS');
  await expect(boss).toContainText('Tight balance');
  await boss.click();
  const modal = page.locator('#modal-root');
  await expect(modal).toContainText('Chapter boss.');
  await expect(modal).toContainText('Tight balance');
  await expect(modal).toContainText('The second star needs a balance of 70 or more. The truck can leave either way.');
});

test('the first chapter boss hides one subwoofer and reveals it halfway through the load', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as any).__loadout.debugStartCareer(10));
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(600);
  let state = await debugState(page);
  expect(state.playLevelId).toBe('L010');
  expect(state.play.rows.reduce((sum: number, row: any) => sum + (row.hidden ?? 0), 0)).toBe(1);
  for (let step = 0; step < 20; step += 1) {
    state = await debugState(page);
    if (state.play.surpriseRevealed) break;
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  state = await debugState(page);
  expect(state.play.surpriseRevealed).toBe(true);
  expect(state.play.rows.reduce((sum: number, row: any) => sum + (row.hidden ?? 0), 0)).toBe(0);
});
