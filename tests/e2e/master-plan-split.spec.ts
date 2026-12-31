import { expect, test } from '@playwright/test';
import { applyPlacementHint, boot, debugState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Split Load stays locked until Job 060, then opens its brief and two vehicle tabs', async ({ page }) => {
  await boot(page);
  await page.locator('[data-nav="career"]').click();
  await expect(page.locator('.split-load-row')).toHaveCount(6);
  await expect(page.locator('.split-load-row.is-locked')).toHaveCount(6);
  await page.locator('[data-action="open-level"][data-level="S001"]').click();
  await expect(page.locator('#modal-root')).toBeHidden();
  await expect(page.locator('#toast-root')).toContainText('Clear Job 060');

  await page.evaluate(() => (window as any).__loadout.debugSetProgress(60, 3));
  await page.locator('[data-nav="career"]').click();
  await expect(page.locator('.split-load-row.is-locked')).toHaveCount(5);
  await page.locator('[data-action="open-level"][data-level="S001"]').click();
  const modal = page.locator('#modal-root');
  await expect(modal).toContainText('split load 001');
  await expect(modal).toContainText('Two vehicles, one load list');
  await modal.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(700);

  await expect(page.locator('#fleet-tabs')).toBeVisible();
  await expect(page.locator('.fleet-tab')).toHaveCount(2);
  expect((await debugState(page)).play.activeVehicle).toBe(0);
  await page.locator('.fleet-tab[data-vehicle-index="1"]').click();
  await page.waitForTimeout(250);
  let state = await debugState(page);
  expect(state.play.activeVehicle).toBe(1);
  await expect(page.locator('.fleet-tab[data-vehicle-index="1"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).__loadout.scene.activeVehicle?.vehicle.id))
    .toBe(state.play.vehicleIds[1]);
  await page.locator('.fleet-tab[data-vehicle-index="0"]').click();
  await page.waitForTimeout(250);
  expect((await debugState(page)).play.activeVehicle).toBe(0);
});

test('a hint-led Split Load clear switches vehicles, fills both boards and ends Assisted', async ({ page }) => {
  test.setTimeout(300_000); // Full two-vehicle run on CI software renderer.
  await boot(page);
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(60, 3));
  await page.locator('[data-nav="career"]').click();
  await page.locator('[data-action="open-level"][data-level="S001"]').click();
  await page.locator('#modal-root [data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(700);
  let state = await debugState(page);
  expect(state.play.vehicleIds).toHaveLength(2);

  for (let step = 0; step < 80 && !state.play.send.ok; step += 1) {
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(70);
    state = await debugState(page);
  }
  expect(state.play.send.ok).toBe(true);
  expect(state.play.vehicles[0].pieces).toBeGreaterThan(0);
  expect(state.play.vehicles[1].pieces).toBeGreaterThan(0);
  expect(state.play.hints).toBeGreaterThan(0);

  await page.evaluate(() => (window as any).__loadout.play.debugSetElapsed(1));
  await page.locator('#send-btn').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 20_000 });
  await expect(page.locator('.result-modal')).toContainText('Assisted run');
  await expect(page.locator('.result-stars .star-on')).toHaveCount(2);
  await page.locator('[data-action="result-next"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().playLevelId === 'S002', undefined, { timeout: 60_000 });
  await expect(page.locator('#game-canvas')).toBeVisible();
});

test('Split Load parks and resumes on the same active vehicle tab', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(60, 3));
  await page.locator('[data-nav="career"]').click();
  await page.locator('[data-action="open-level"][data-level="S001"]').click();
  await page.locator('#modal-root [data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(600);
  await page.locator('.fleet-tab[data-vehicle-index="1"]').click();
  await page.waitForTimeout(250);
  expect((await debugState(page)).play.activeVehicle).toBe(1);
  await page.locator('[data-action="pause"]').click();
  await page.locator('[data-action="pause-home"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'home', undefined, { timeout: 30_000 });
  await expect(page.locator('[data-action="resume-shift"]')).toBeVisible();
  await page.locator('[data-action="resume-shift"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(500);
  const state = await debugState(page);
  expect(state.play.activeVehicle).toBe(1);
  expect(await page.evaluate(() => (window as any).__loadout.scene.activeVehicle?.vehicle.id))
    .toBe(state.play.vehicleIds[1]);
});
