import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.describe('v2.0 Vehicle Asset Studio', () => {
  test('opens from Home, inspects a telehandler, tests boom/livery tools, compares and exits cleanly', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    // The Home wordmark is a replaceable asset resolved through the registry.
    const wordmark = page.locator('.hero-logo-art img');
    await expect(wordmark).toHaveAttribute('src', /assets\/brand\/load-out-wordmark\.svg\?v=2\.0\.0/);
    await expect.poll(async () => wordmark.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);

    const launch = page.locator('[data-action="open-vehicle-showroom"]');
    await expect(launch).toContainText('VEHICLE ASSET STUDIO');
    await launch.click();
    await page.waitForFunction(() => (window as any).__loadout.showroom?.getDebugState().ready === true, undefined, { timeout: 60_000 });
    await expect(page.locator('[data-vs-root]')).toBeVisible();
    // Modal focus/inert contract: background inert, focus inside the dialog.
    await expect.poll(async () => page.evaluate(() => Boolean(document.activeElement?.closest('[data-vs-root]')))).toBe(true);
    expect(await page.evaluate(() => (document.getElementById('menu-layer') as HTMLElement).inert)).toBe(true);
    expect(await page.evaluate(() => document.querySelector('[data-vs-root]')?.getAttribute('aria-modal'))).toBe('true');

    let state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.vehicleIds).toHaveLength(18);
    expect(state.group).toBe('forklift');
    expect(state.stats.triangles).toBeGreaterThan(1000);

    // Switch to the 9 m telehandler and prove the new rig is live.
    await page.locator('[data-vs-vehicle="tele-9m"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return s.vehicleId === 'tele-9m' && s.ready === true;
    });
    state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.vehicleName).toContain('9');
    expect(state.stats.triangles).toBeGreaterThan(1500);

    // Telehandler boom, beacon and bucket controls on the mobile Controls tab.
    await page.locator('[data-vs-tab="controls"]').click();
    const boom = page.locator('[data-vs-control="boomElevation"]');
    await expect(boom).toBeVisible();
    await boom.fill('55');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().controls.boomElevationDeg)).toBeGreaterThan(40);
    await page.locator('[data-vs-control="beacon"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().controls.beacon)).toBe(true);
    await page.locator('[data-vs-attachment="bucket"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().attachmentId)).toBe('bucket');

    // Preset view then compare mode via real UI controls.
    await page.locator('[data-vs-tab="finish"]').click();
    await page.locator('[data-vs-action="view-side"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().view)).toBe('side');
    await page.locator('[data-vs-action="compare"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().compare.enabled)).toBe(true);
    await page.locator('[data-vs="compare-select"]').selectOption('tele-14m');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().compare.secondId)).toBe('tele-14m');
    const compared = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(compared.compareStats?.triangles ?? 0).toBeGreaterThan(1500);
    expect(compared.compareSummary?.length ?? 0).toBeGreaterThan(8);

    // Clean presentation mode and exit.
    await page.locator('[data-vs-action="clean"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().cleanMode)).toBe(true);
    await expect(page.locator('[data-vs-action="close-clean"]')).toBeVisible();
    await page.locator('[data-vs-action="close-clean"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().cleanMode)).toBe(false);
    await page.locator('[data-vs-action="exit"]').click();
    await page.waitForFunction(() => (window as any).__loadout.showroom === null);
    await expect(page.locator('#screen-home')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => (document.getElementById('menu-layer') as HTMLElement).inert)).toBe(false);
    await expect.poll(async () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-action'))).toBe('open-vehicle-showroom');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)).toBe(false);
    expect(errors).toEqual([]);
  });
});
