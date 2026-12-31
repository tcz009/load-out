import {workshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';

const STUDIO_DESIGN = {
  schema: 'loadout.truss.design',
  version: 1,
  id: 'design-1',
  name: 'Starter Goalpost',
  description: 'A tiny two-leg goalpost with two lights to edit, extend and play.',
  theme: 'warehouse',
  grid: { width: 30, depth: 20, height: 14 },
  pieces: [
    { componentId: 'base-plate', anchor: [11, 0, 10], orientation: 0 },
    { componentId: 'box-2', anchor: [11, 0, 10], orientation: 4 },
    { componentId: 'box-corner-2way', anchor: [11, 4, 10], orientation: 2 },
    { componentId: 'box-4', anchor: [11, 4, 10], orientation: 0 },
    { componentId: 'box-corner-2way', anchor: [19, 4, 10], orientation: 7 },
    { componentId: 'base-plate', anchor: [19, 0, 10], orientation: 0 },
    { componentId: 'box-2', anchor: [19, 0, 10], orientation: 4 },
    { componentId: 'clamp', anchor: [13, 4, 10], orientation: 0 },
    { componentId: 'light-par', anchor: [13, 4, 10], orientation: 0 },
    { componentId: 'clamp', anchor: [17, 4, 10], orientation: 0 },
    { componentId: 'light-beam', anchor: [17, 4, 10], orientation: 0 },
  ],
  createdAt: 0,
  updatedAt: 0,
  tags: [],
};

test.describe('v2.0 Truss Master + Blueprint Studio', () => {
  test('builds and saves Goalpost, views the blueprint, then imports and plays a Studio design', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    const launch=await workshopJob(page,'open-truss-master');
    await expect(launch).toContainText('Truss Master');
    await launch.click();
    await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
    await expect(page.locator('[data-testid="truss-root"]')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="truss-root"]')))).toBe(true);
    expect(await page.evaluate(() => (document.getElementById('menu-layer') as HTMLElement).inert)).toBe(true);
    expect(await page.evaluate(() => document.querySelector('[data-testid="truss-root"]')?.getAttribute('aria-modal'))).toBe('true');
    await expect(page.locator('button[data-testid^="truss-mode-"]')).toHaveCount(9);

    await page.locator('[data-testid="truss-level-goalpost"]').click();
    await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'play');
    let state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
    expect(state.levelName).toContain('Goalpost');
    expect(state.mode).toBe('build');
    expect(state.targetCount).toBe(12);

    // Real palette selection.
    await page.locator('[data-testid="truss-part-base-plate"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().selectedComponent)).toBe('base-plate');

    // Blueprint viewer: open, front elevation, ghost display, close.
    await page.locator('[data-testid="truss-blueprint-btn"]').click();
    await expect(page.locator('[data-testid="truss-viewer"]')).toBeVisible();
    await page.locator('[data-testid="truss-viewer-view-front"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().viewer?.view)).toBe('front');
    await page.locator('[data-testid="truss-viewer-ghost"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().viewer?.display)).toBe('ghost');
    await page.locator('[data-testid="truss-viewer-close-bottom"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().blueprintOpen)).toBe(false);

    // Solve through the module's real-rule solver, present score and persist the star record.
    await page.evaluate(() => (window as any).__loadout.truss.debugAutoSolve({ exit: true }));
    await expect(page.locator('[data-testid="truss-result"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="truss-result"]')).toHaveAttribute('data-stars', '3');
    state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
    expect(state.result?.completed).toBe(true);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.v1') || '{}'));
    expect(saved.stars?.goalpost).toBe(3);

    await page.locator('[data-testid="truss-result-hub"]').click();
    await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'hub');

    // Blueprint Studio: import a documented valid design, validate, save, preview, play and solve.
    await page.locator('[data-testid="truss-open-studio"]').click();
    await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio');
    await page.locator('[data-testid="truss-studio-more"]').click();
    await page.locator('[data-testid="truss-studio-import"]').click();
    await page.locator('[data-testid="truss-import-text"]').fill(JSON.stringify(STUDIO_DESIGN));
    await page.locator('[data-testid="truss-import-submit"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.truss.getDebugState();
      return s.screen === 'studio' && s.studio?.name === 'Starter Goalpost';
    });
    await page.locator('[data-testid="blueprint-try"]').click();
    await expect(page.locator('[data-testid="blueprint-result"]')).toHaveAttribute('data-ok', 'true');
    const skip = page.locator('[data-testid="truss-power-on-skip"]');
    if (await skip.isVisible()) await skip.click();
    // A pass clears the view to the rig; Design it brings the tools back.
    await expect(page.locator('[data-testid="truss-studio-save"]')).toBeHidden();
    await page.locator('[data-testid="blueprint-design"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.valid)).toBe(true);
    await expect(page.locator('[data-testid="truss-studio-validation"]')).toHaveAttribute('data-valid', 'true');
    await page.locator('[data-testid="truss-studio-save"]').click();
    await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.studio.v1') || '{}').designs?.length ?? 0)).toBeGreaterThan(0);
    await page.locator('[data-testid="truss-studio-preview"]').click();
    await expect(page.locator('[data-testid="truss-viewer"]')).toBeVisible();
    await page.locator('[data-testid="truss-viewer-close-bottom"]').click();
    await page.locator('[data-testid="blueprint-build"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.truss.getDebugState();
      return s.screen === 'play' && s.studioRun === true && s.phase === 'playing';
    });
    await page.evaluate(() => (window as any).__loadout.truss.debugAutoSolve());
    await expect(page.locator('[data-testid="truss-result"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="truss-result-studio"]')).toBeVisible();
    await page.locator('[data-testid="truss-result-studio"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().screen)).toBe('studio');

    await page.evaluate(() => (window as any).__loadout.truss.debugGoHub());
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().screen)).toBe('hub');
    await page.locator('[data-testid="truss-exit"]').click();
    await page.waitForFunction(() => (window as any).__loadout.truss === null);
    await expect(page.locator('#screen-workshop')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => (document.getElementById('menu-layer') as HTMLElement).inert)).toBe(false);
    await expect.poll(async () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-action'))).toBe('open-truss-master');
    expect(errors).toEqual([]);
  });

  for (const [width, height] of [[390, 844], [844, 390], [320, 568], [667, 375]] as const) test('the row of modes slides, says enough and keeps the chosen card in sight, ' + width + ' by ' + height, async ({ page, browserName }) => {
    test.setTimeout(240_000); await page.setViewportSize({ width, height }); await boot(page);
    await (await workshopJob(page, 'open-truss-master')).click();
    await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
    const row = page.getByTestId('truss-modes'), hub = page.getByTestId('truss-hub'), cards = row.locator('.tm-mode-card'), last = cards.last(), detail = page.getByTestId('truss-mode-detail');
    const tall = height > 700, chosen = () => row.locator('.is-active').getAttribute('data-mode');
    const inSight = () => row.evaluate((r) => { const a = r.querySelector('.is-active')!.getBoundingClientRect(), b = r.getBoundingClientRect(); return a.left >= b.left - 2 && a.right <= b.right + 2 && a.top >= 0 && a.bottom <= innerHeight; });
    await expect(cards).toHaveCount(9);
    // Every word of every card can be read, and each is a fair size for a thumb.
    expect(await cards.evaluateAll((all) => all.flatMap((c) => [...c.querySelectorAll<HTMLElement>('.tm-mode-name,.tm-mode-tag')].filter((t) => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1 || getComputedStyle(t).webkitLineClamp !== 'none').map((t) => t.textContent)))).toEqual([]);
    for (const h of await cards.evaluateAll((all) => all.map((c) => c.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
    // The card at the edge is cut, so it can be seen that there are more.
    const cut = await cards.evaluateAll((all) => { const edge = all[0].parentElement!.getBoundingClientRect().right; return all.map((c) => { const r = c.getBoundingClientRect(); return (edge - r.left) / r.width; }).filter((n) => n > 0 && n < 1); });
    expect(cut).toHaveLength(1); expect(cut[0]).toBeGreaterThan(0.3); expect(cut[0]).toBeLessThan(0.7);
    // A finger that slides the row moves only the row. Only Chromium can be given a real slide here.
    if (browserName === 'chromium') {
      const box = (await row.boundingBox())!, cdp = await page.context().newCDPSession(page);
const y = box.y + box.height / 2, touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      await touch('touchStart', box.x + box.width * 0.8); for (let i = 1; i <= 20; i++) { await touch('touchMove', box.x + box.width * (0.8 - i * 0.025)); await page.waitForTimeout(20); } await touch('touchEnd');
      await expect.poll(() => row.evaluate((r) => r.scrollLeft), { message: 'the row slid' }).toBeGreaterThan(40);
      expect(await hub.evaluate((h) => h.scrollTop), 'the page stayed').toBe(0); expect(await chosen()).toBe('build');
    }
    await row.evaluate((r) => { r.scrollLeft = r.scrollWidth; }); expect(await chosen()).toBe('build'); expect(await hub.evaluate((h) => h.scrollTop)).toBe(0);
    await last.click(); await expect(row.locator('.is-active')).toHaveAttribute('data-mode', 'daily'); expect(await inSight(), 'just chosen').toBe(true);
    if (tall) await expect(detail).toBeInViewport({ ratio: 1 }); else await expect(detail).toBeHidden();
    await page.getByTestId('truss-start-daily').click(); await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'play');
    await page.getByTestId('truss-hub-btn').click(); await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'hub');
    expect(await chosen()).toBe('daily'); expect(await inSight(), 'after coming back').toBe(true);
    if (tall) await expect(detail).toBeInViewport({ ratio: 1 });
  });
});
