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
  await page.evaluate(() => {
    const app = (window as any).__loadout;
    for (let i = 0; i < 240; i += 1) {
      const play = app.play;
      if (!play || play.status !== 'playing' || play.sendCheck().ok) return;
      app.useHint();
      const ghost = app.getDebugState().play?.ghost;
      if (!ghost || !ghost.ok) throw new Error(`No valid hint at iteration ${i}: ${JSON.stringify(ghost)}`);
      if (!app.attemptPlaceSelected()) throw new Error(`Hint placement failed at iteration ${i}`);
    }
    throw new Error('Level was not completed by the hint loop');
  });
}

export async function solveAllPending(page: Page): Promise<void> {
  await page.evaluate(() => {
    const app = (window as any).__loadout;
    for (let i = 0; i < 320; i += 1) {
      const play = app.play;
      if (!play) throw new Error('No active play session');
      if (play.status !== 'playing') return;
      const debug = app.getDebugState().play;
      const pending = debug.rows.reduce((sum: number, row: { pending: number }) => sum + row.pending, 0);
      const hidden = debug.rows.reduce((sum: number, row: { hidden?: number }) => sum + (row.hidden ?? 0), 0);
      if (pending === 0 && hidden === 0) return;
      app.useHint();
      const ghost = app.getDebugState().play?.ghost;
      if (!ghost || !ghost.ok) throw new Error(`No valid hint at iteration ${i}: ${JSON.stringify(ghost)}`);
      if (!app.attemptPlaceSelected()) throw new Error(`Hint placement failed at iteration ${i}`);
    }
    throw new Error('Level was not completed by the all-pending hint loop');
  });
}
