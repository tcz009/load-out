import {groupForAction,LED_JOBS} from '../../src/ui/workshop-menu';
import { errors, expect, type Page } from '@playwright/test';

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

/**
 * Advance the hint tool to a revealed placement. The first press is a free
 * nudge in LevelSession modes; the second reveals a placement and marks the
 * run assisted. Tetris keeps its single-press hint behaviour.
 */
export async function applyPlacementHint(page: Page): Promise<void> {
  const before = await debugState(page);
  const presses = before.isTetris || before.hintNudgeActive ? 1 : 2;
  for (let press = 0; press < presses; press += 1) {
    await page.keyboard.press('h');
    await page.waitForTimeout(25);
  }
  const ghost = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.ghost);
  if (!ghost || !ghost.ok) throw new Error(`No valid placement hint: ${JSON.stringify(ghost)}`);
}

export async function solveByHints(page: Page): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    const state = await debugState(page);
    if (!state.play || state.play.status !== 'playing') return;
    if (state.play.send.ok) return;
    await applyPlacementHint(page);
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
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(40);
  }
  throw new Error('Level was not completed by the all-pending hint loop');
}

/** Enter a crew department through the same navigation the player uses. */
export async function workshopJob(page: Page, action:string) {
  const target=page.locator('#screen-workshop [data-action="'+action+'"]');
  if(await target.isVisible())return target;
  const group=groupForAction(action);if(!group)throw new Error('Unknown Workshop action '+action);
  await page.locator('[data-action="nav-workshop"]').first().click();
  await page.locator('#screen-workshop [data-action="workshop-group"][data-group="'+group+'"]').click();
  if(LED_JOBS.some(j=>j.action===action))await page.locator('#screen-workshop [data-action="open-led-menu"]').click();
  await expect(target).toBeVisible();return target;
}
export async function openWorkshopJob(page: Page,action:string){await (await workshopJob(page,action)).click();}

/** Skip a brief genuine cinematic while it is still visible. A slow runner can
 * lose the clip between visibility and click, so bound only that action and
 * accept only actual removal. An obstructed control still fails if it remains. */
export async function skipVisibleGafferCinematic(page: Page): Promise<void> {
  const cinematic = page.getByTestId('gaffer-cinematic');
  const skip = cinematic.getByTestId('gaffer-cinematic-skip');
  if (await cinematic.isVisible()) {
    try {
      await skip.click({ timeout: 2000 });
    } catch (error) {
      if (!(error instanceof errors.TimeoutError) || await cinematic.count() !== 0) throw error;
    }
  }
  await expect(cinematic).toHaveCount(0, { timeout: 15000 });
}
