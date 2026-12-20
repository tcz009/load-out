import { expect, type Page } from '@playwright/test';

export async function boot(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => window.__loadoutReady === true, undefined, { timeout: 30_000 });
  await expect(page.locator('#screen-home')).toBeVisible();
}

export async function debugState(page: Page): Promise<any> {
  return page.evaluate(() => (window as any).__loadout.getDebugState());
}

export async function startFirstLevel(page: Page): Promise<void> {
  await boot(page);
  await page.locator('[data-action="open-next"]').click();
  await expect(page.locator('#modal-root')).toBeVisible();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
  await page.waitForTimeout(1000);
}

export async function solveByHints(page: Page): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    const state = await debugState(page);
    if (!state.play || state.play.status !== 'playing') return;
    if (state.play.send.ok) return;
    await page.keyboard.press('h');
    await page.waitForTimeout(25);
    const ghost = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.ghost);
    if (!ghost || !ghost.ok) throw new Error(`No valid hint at iteration ${i}: ${JSON.stringify(ghost)}`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(45);
  }
  throw new Error('Level was not completed by the hint loop');
}

export async function solveAllPending(page: Page): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    const state = await debugState(page);
    if (!state.play) throw new Error('No active play session');
    if (state.play.status !== 'playing') return;
    const pending = state.play.rows.reduce((sum: number, row: { pending: number }) => sum + row.pending, 0);
    if (pending === 0 && state.play.rows.reduce((sum: number, row: { hidden?: number }) => sum + (row.hidden ?? 0), 0) === 0) return;
    await page.keyboard.press('h');
    await page.waitForTimeout(20);
    const ghost = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.ghost);
    if (!ghost || !ghost.ok) throw new Error(`No valid hint at iteration ${i}: ${JSON.stringify(ghost)}`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(40);
  }
  throw new Error('Level was not completed by the all-pending hint loop');
}
