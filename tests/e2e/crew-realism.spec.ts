import { expect, test } from '@playwright/test';
import { debugState, startFirstLevel } from './helpers';

test.describe('crew realism', () => {
  test('a small floor case starts on its side and Flip cycles wheels-down then wheels-up', async ({ page }) => {
    await startFirstLevel(page);
    await page.locator('.manifest-chip[data-type-id="flight_small"]').click();
    await expect(page.locator('#tip-label')).toHaveText('Flip');
    await expect(page.locator('#tip-btn')).toBeEnabled();
    let state = await debugState(page);
    expect(state.play.selected.up).toBe(0);
    expect(state.play.selected.yaw).toBe(3);
    expect(state.play.ghost.ok).toBe(true);
    await expect(page.locator('#send-label')).toHaveText('DROP HERE');

    await page.locator('#tip-btn').click();
    await expect.poll(async () => (await debugState(page)).play.selected.up).toBe(1);
    await page.locator('#tip-btn').click();
    await expect.poll(async () => (await debugState(page)).play.selected.up).toBe(3);
  });

  test('a heavy wheeled case gets Flip instead of Tip on Job 043', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__loadoutReady === true);
    await page.evaluate(() => (window as any).__loadout.debugStartCareer(43));
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(800);
    await page.locator('.manifest-chip[data-type-id="flight_wheeled"]').click();
    await expect(page.locator('#tip-label')).toHaveText('Flip');
    await expect(page.locator('#tip-btn')).toHaveAttribute('aria-label', /Flip selected case/);
    let state = await debugState(page);
    expect(state.play.selected.typeId).toBe('flight_wheeled');
    expect(state.play.selected.up).toBe(0);
    expect(state.play.selected.yaw).toBe(3);

    await page.locator('#tip-btn').click();
    await expect.poll(async () => (await debugState(page)).play.selected.up).toBe(1);
    await page.locator('#tip-btn').click();
    await expect.poll(async () => (await debugState(page)).play.selected.up).toBe(3);
  });

  test('help explains wheeled cases, heavy-low stacking, bare decks and truss lengths', async ({ page }) => {
    await startFirstLevel(page);
    await page.locator('[data-action="open-help"]').click();
    const notes = page.locator('.crew-notes');
    await expect(notes).toBeVisible();
    await expect(notes).toContainText('Heavy low, light high');
    await expect(notes).toContainText('Pose wheeled cases');
    await expect(notes).toContainText('On top: wheels up');
    await expect(notes).toContainText('flat, wheels down and locked');
    await expect(notes).toContainText('Decks travel bare');
    await expect(notes).toContainText('Truss goes by length');
  });
});
