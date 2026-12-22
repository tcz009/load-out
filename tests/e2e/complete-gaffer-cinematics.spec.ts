import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { boot, solveByHints } from './helpers';

test.use({ serviceWorkers: 'block' });
const layer = (page: Page) => page.locator('[data-testid="gaffer-cinematic"]');

async function openFirstForklift(page: Page) {
  await openWorkshopJob(page,'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
}

test('Gaffer intro cinematic plays the supplied walk-in clip with Jim caption, leaves controls live, and skips once', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = []; const legacy: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => { if (request.url().includes('/audio/voice/')) legacy.push(request.url()); });
  await boot(page); await openFirstForklift(page);
  await layer(page).waitFor();
  await expect(layer(page)).toHaveAttribute('data-state', 'playing');
  const state = await page.evaluate(() => { const e = document.querySelector('[data-testid="gaffer-cinematic"]') as HTMLElement; return { ...e.dataset, caption: e.querySelector('[data-testid="gaffer-cinematic-caption"]')?.textContent }; });
  expect(state).toMatchObject({ kind: 'intro', clip: 'gaffer_forklift_intro', duration: '5.458', caption: "Right, you're on the forks. Nice and easy, yeah?" });
  // The panel is non-modal: drive input still moves the forklift while it plays.
  const beforeX = await page.evaluate(() => (window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w'); await page.waitForTimeout(420); await page.keyboard.up('w');
  expect(await page.evaluate(() => (window as any).__loadout.forklift.fork.x)).not.toBe(beforeX);
  // Caption is inside the panel and never overlaps the Skip button.
  const a = await page.locator('[data-testid="gaffer-cinematic-caption"]').boundingBox();
  const b = await page.locator('[data-testid="gaffer-cinematic-skip"]').boundingBox();
  expect(a && b && (a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('complete-gaffer-intro-phone.png') });
  await page.locator('[data-testid="gaffer-cinematic-skip"]').click();
  await expect(layer(page)).toHaveCount(0);
  // Retry/next entry in the same Forklift Frenzy visit does not replay the first-entry intro.
  await page.locator('[data-ff="hub"]').click();
  await page.locator('.ff-level[data-index="0"]').click();
  await page.waitForTimeout(900);
  await expect(layer(page)).toHaveCount(0);
  expect(legacy).toEqual([]); expect(errors).toEqual([]);
});

test('Gaffer dispatch cinematic follows a real valid Strap & Send with the Jim line and clears before result buttons', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = []; const legacy: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => { const u = request.url(); if (u.includes('/audio/voice/')) legacy.push(u); });
  await boot(page);
  await page.locator('[data-action="nav-settings"]').click();
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(6));
  await page.locator('[data-action="nav-home"]').click();
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await solveByHints(page);
  await expect.poll(async () => (await page.evaluate(() => (window as any).__loadout.getDebugState().play)).send?.ok, { timeout: 20_000 }).toBe(true);
  await page.locator('[data-action="send"]').click();
  await layer(page).waitFor({ timeout: 20_000 });
  await expect(layer(page)).toHaveAttribute('data-kind', 'dispatch');
  await expect(layer(page)).toHaveAttribute('data-state', 'playing');
  expect(await layer(page).getAttribute('data-clip')).toBe('gaffer_dispatch_signal');
  expect(await page.locator('[data-testid="gaffer-cinematic-caption"]').textContent()).toBe('Straps on. Lovely. Send it.');
  await layer(page).waitFor({ state: 'detached', timeout: 10_000 });
  await expect(page.locator('.result-modal')).toBeVisible({ timeout: 12_000 });
  expect(legacy).toEqual([]); expect(errors).toEqual([]);
});
