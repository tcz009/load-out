import { expect, test } from '@playwright/test';
import { applyPlacementHint, boot, debugState, solveAllPending, solveByHints } from './helpers';

async function startViaMode(page: any, mode: string): Promise<void> {
  await page.locator('[data-action="nav-workshop"]').click();
  await page.locator(`[data-action="open-mode"][data-mode="${mode}"]`).click();
  await expect(page.locator('#modal-root')).toBeVisible();
}

test.describe('modes and progression through the UI', () => {
  test('Perfect Load adds optional bonus kit and can hit its three-star target', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(2, 3));
    await startViaMode(page, 'perfect');
    await expect(page.locator('.picker-row')).toHaveCount(1);
    await page.locator('.picker-row').first().click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(900);
    let state = await debugState(page);
    expect(state.playMode).toBe('perfect');
    expect(state.play.rows.some((row: any) => row.optional > 0)).toBe(true);
    await expect(page.locator('#space-label')).toContainText(/Full \d+%/);
    expect(await page.locator('#space-target-mark').isVisible()).toBe(true);
    await solveAllPending(page);
    state = await debugState(page);
    expect(state.play.send.ok).toBe(true);
    // This test checks the Perfect Load target itself. The assisted-rating cap
    // is covered separately, so clear the hint flag before checking three stars.
    await page.evaluate(() => { (window as any).__loadout.play.hints = 0; });
    await page.locator('#send-btn').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 45_000 });
    await expect(page.locator('.result-stars .star-on')).toHaveCount(3);
    await expect(page.locator('#modal-root')).toContainText('Perfect target hit');
    expect((await debugState(page)).result.mode).toBe('perfect');
  });

  test('Daily Shift is the seeded date puzzle and records its daily result', async ({ page }) => {
    // The current date can select a large puzzle. Keep every real placement,
    // without the optional animations taxing software renderers.
    test.setTimeout(300_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boot(page);
    const dateKey = new Date().toISOString().slice(0, 10);
    await startViaMode(page, 'daily');
    const pending = (await debugState(page)).pendingBrief;
    expect(pending.mode).toBe('daily');
    expect(pending.levelId).toBe(`DAILY-${dateKey}`);
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(900);
    expect((await debugState(page)).playLevelId).toBe(`DAILY-${dateKey}`);
    await solveByHints(page);
    await page.locator('#send-btn').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 45_000 });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.save.v1') || '{}').daily);
    expect(stored[dateKey]).toBeTruthy();
    expect(stored[dateKey].stars).toBeGreaterThan(0);
  });

  test('Load of Blocks refills the queue, scores and finishes on demand', async ({ page }) => {
    await boot(page);
    const opening = page.waitForResponse((r) => /\/audio\/packs\/gaffer\/crew\/gaffer\.blocks\.(start|cheeky)\.mp3/.test(r.url()));
    await startViaMode(page, 'tetris');
    await page.locator('[data-action="confirm-tetris"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(800);
    let state = await debugState(page);
    expect(state.isTetris).toBe(true);
    expect((await opening).ok()).toBe(true);
    await expect(page.locator('.audio-subtitle-text')).toContainText('Load of Blocks');
    expect(state.play.queue).toHaveLength(3);
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('h');
      await page.waitForTimeout(20);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(55);
    }
    state = await debugState(page);
    expect(state.play.itemsPlaced).toBeGreaterThanOrEqual(4);
    expect(state.play.queue).toHaveLength(3);
    expect(state.play.score).toBeGreaterThan(0);
    const button = page.locator('#send-btn'), loaded = state.play.itemsPlaced;
    await page.keyboard.press('h');
    await expect(button, 'with a case in hand the big button drops it').toContainText('DROP HERE');
    // Two quick taps of the same thumb: one case goes down and the run goes on (Tommy, 2 January: it ended the game).
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('#send-btn')!; b.click(); b.click(); });
    state = await debugState(page);
    expect(state.play.itemsPlaced).toBe(loaded + 1);
    expect(state.play.status).toBe('playing');
    await page.waitForTimeout(1100);
    await button.click();
    await expect(button, 'the first tap only asks').toContainText('Tap again');
    expect((await debugState(page)).play.status).toBe('playing');
    await expect(button, 'and forgets it was asked').toContainText('Clock Off', { timeout: 15_000 });
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('#send-btn')!; b.click(); b.click(); });
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 45_000 });
    await expect(page.locator('#modal-root')).toContainText('Load of Blocks — shift over!');
    await expect(page.locator('#modal-root')).toContainText('ITEMS LOADED');
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.save.v1') || '{}'));
    expect(save.stats.tetrisBest).toBeGreaterThan(0);
    expect(save.modes.tetris).toBe(1);
  });

  test('Festival Chaos chains three trucks and clears the scenario', async ({ page }) => {
    test.setTimeout(600_000);
    await boot(page);
    await page.locator('[data-action="nav-workshop"]').click();
    await page.locator('[data-action="open-mode"][data-mode="festival"]').click();
    await expect(page.locator('#toast-root')).toContainText('Festival Chaos opens after job 059');
    expect((await debugState(page)).modalKind).toBeNull();
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(59, 3));
    await startViaMode(page, 'festival');
    await expect(page.locator('.festival-card')).toHaveCount(3);
    await page.locator('.festival-card').first().click();
    await expect(page.locator('.festival-note')).toContainText('Truck 1 of 3');
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    for (let stage = 0; stage < 3; stage += 1) {
      await page.waitForTimeout(700);
      let state = await debugState(page);
      expect(state.festival.index).toBe(stage);
      expect(state.playMode).toBe('festival');
      await solveAllPending(page);
      await page.locator('#send-btn').click();
      if (stage < 2) {
        await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'stage-complete', undefined, { timeout: 45_000 });
        await page.locator('[data-action="festival-next"]').click();
        await page.waitForFunction((next) => (window as any).__loadout.getDebugState().festival?.index === next, stage + 1);
      } else {
        await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 45_000 });
      }
    }
    await expect(page.locator('#modal-root')).toContainText('Festival cleared!');
    const clears = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.save.v1') || '{}').festivalClears);
    expect(clears.weekender).toBeGreaterThanOrEqual(1);
  });

  test('Nightmare Shift hides a surprise case and reveals it mid-load', async ({ page }) => {
    await boot(page);
    await startViaMode(page, 'nightmare');
    await expect(page.locator('.picker-row')).toHaveCount(12);
    await page.locator('.picker-row[data-level-id="N002"]').click();
    await expect(page.locator('#modal-root')).toContainText('GAFFER WARNING');
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(850);
    let state = await debugState(page);
    expect(state.playMode).toBe('nightmare');
    expect(state.play.rows.reduce((sum: number, row: any) => sum + row.hidden, 0)).toBeGreaterThan(0);
    for (let i = 0; i < 50; i += 1) {
      state = await debugState(page);
      if (state.play.surpriseRevealed) break;
      try {
        await applyPlacementHint(page);
      } catch {
        break;
      }
      await page.keyboard.press('Enter');
      await page.waitForTimeout(35);
    }
    state = await debugState(page);
    expect(state.play.surpriseRevealed).toBe(true);
    expect(state.play.rows.reduce((sum: number, row: any) => sum + row.hidden, 0)).toBe(0);
  });

  test('Get Out countdown expires and offers a retry', async ({ page }) => {
    await boot(page);
    await startViaMode(page, 'getout');
    await page.locator('.picker-row').first().click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(300);
    expect((await debugState(page)).play.timeLeftSec).toBeGreaterThan(0);
    await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.play.debugSetElapsed(app.play.timeLimitSec + 1);
    });
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'failed', undefined, { timeout: 5000 });
    await expect(page.locator('.modal-title')).toHaveText('The clock got you.');
    await page.locator('[data-action="failed-retry"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    expect((await debugState(page)).play.status).toBe('playing');
  });
});
