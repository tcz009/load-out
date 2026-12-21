import { expect, test } from '@playwright/test';
import { applyPlacementHint, boot, debugState, startFirstLevel } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Hint nudges first, then reveals a placement and caps the run at two stars', async ({ page }) => {
  await startFirstLevel(page);
  await page.locator('#game-canvas').focus();

  await page.keyboard.press('h');
  let state = await debugState(page);
  expect(state.hintNudgeActive).toBe(true);
  expect(state.play.selected).toBeNull();
  expect(state.play.ghost).toBeNull();
  expect(state.play.hints).toBe(0);
  await expect(page.locator('#dock-coach')).toContainText(/Try the .+ next/);

  await page.keyboard.press('h');
  state = await debugState(page);
  expect(state.hintNudgeActive).toBe(false);
  expect(state.play.selected).not.toBeNull();
  expect(state.play.ghost.ok).toBe(true);
  expect(state.play.hints).toBe(1);
  await expect(page.locator('#dock-coach')).toContainText('Assisted');

  for (let step = 0; step < 20 && !state.play.send.ok; step += 1) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
    state = await debugState(page);
    if (state.play.send.ok) break;
    await applyPlacementHint(page);
    state = await debugState(page);
  }
  expect(state.play.send.ok).toBe(true);
  expect(state.play.hints).toBeGreaterThan(0);

  await page.evaluate(() => (window as any).__loadout.play.debugSetElapsed(1));
  await page.locator('#send-btn').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 15_000 });
  await page.waitForTimeout(400);
  await expect(page.locator('.result-stars .star-on')).toHaveCount(2);
  await expect(page.locator('.result-modal')).toContainText('Assisted run');
  await expect(page.locator('.result-modal')).toContainText('two-star maximum');
  expect((await debugState(page)).result.stars).toBe(2);
});

test('modals suspend the dialogue caption layer instead of covering the modal', async ({ page }) => {
  await startFirstLevel(page);
  await page.evaluate(() => {
    const app = (window as any).__loadout;
    app.tutorial.active = false;
    app.audio.stopVoice();
  });
  await page.waitForTimeout(120);
  await page.evaluate(() => (window as any).__loadout.subtitles.show({
    caption: 'Caption collision probe.',
    speaker: 'THE GAFFER',
    seconds: 30,
    audible: false,
  }));
  const subtitle = page.locator('#gaffer-subtitle');
  await expect(subtitle).toHaveAttribute('data-visible', 'true');

  await page.locator('[data-action="open-help"]').click();
  await expect(page.locator('.modal-title')).toHaveText('Four moves. One lovely load.');
  await expect(subtitle).toHaveAttribute('data-visible', 'false');
  await expect.poll(() => subtitle.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');

  await page.locator('#modal-root [data-action="close-modal"]').last().click();
  await page.waitForTimeout(200);
  await expect(subtitle).toHaveAttribute('data-visible', 'true');
});

test('job start no longer logs the removed shadow-map warning', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning' && message.text().includes('PCFSoftShadowMap')) warnings.push(message.text());
  });
  await startFirstLevel(page);
  expect(warnings).toEqual([]);
});
