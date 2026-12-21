import { expect, test } from '@playwright/test';
import { boot } from './helpers';

// Block the PWA service worker in this file so 404/corrupt route interception is
// deterministic; the GLB happy paths still load directly from the preview server.
test.use({ serviceWorkers: 'block' });

test.describe('v2.1 Vehicle Asset Studio', () => {
  test('opens from Home, loads the supplied F25 GLB, drives the T9 telehandler, compares T14 and exits cleanly', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    // The registered SVG remains available for browsers without WebP.
    // Both modern engines must actually decode the supplied illustrated logo.
    const wordmark = page.locator('.hero-logo-art img');
    await expect(wordmark).toHaveAttribute('src', /assets\/brand\/load-out-wordmark\.svg\?v=2\.1\.0/);
    await expect.poll(async () => wordmark.evaluate((img) => (img as HTMLImageElement).currentSrc)).toMatch(/\/crew\/logo\.webp$/);
    await expect.poll(async () => wordmark.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(960);

    const launch = page.locator('[data-action="open-vehicle-showroom"]');
    await expect(launch).toContainText('VEHICLE ASSET STUDIO');
    await launch.click();
    await page.waitForFunction(() => (window as any).__loadout.showroom?.getDebugState().ready === true, undefined, { timeout: 60_000 });
    await expect(page.locator('[data-vs-root]')).toBeVisible();
    // Modal focus/inert contract: background inert, focus inside the dialog.
    await expect.poll(async () => page.evaluate(() => Boolean(document.activeElement?.closest('[data-vs-root]')))).toBe(true);
    expect(await page.evaluate(() => (document.getElementById('menu-layer') as HTMLElement).inert)).toBe(true);
    expect(await page.evaluate(() => document.querySelector('[data-vs-root]')?.getAttribute('aria-modal'))).toBe('true');

    // The default vehicle (counterbalance) lazily attaches its supplied Fleet v1.1 GLB.
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom?.getDebugState();
      return s?.vehicleId === 'counterbalance' && s.fleet.status === 'glb';
    }, undefined, { timeout: 30_000 });
    let state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.vehicleIds).toHaveLength(25);
    expect(state.group).toBe('forklift');
    expect(state.fleet).toMatchObject({
      model: 'F25',
      status: 'glb',
      assetId: 'model.forklift.counterbalance',
      source: 'DeepSeek Fleet v1.1',
      reason: null,
    });
    expect(state.stats.triangles).toBe(4776); // supplied F25, not the procedural fallback
    expect(state.stats.meshes).toBe(29);
    expect(state.stats.assetKind).toBe('fleet-glb');
    expect(state.stats.modelVersion).toContain('Fleet v1.1');
    await expect(page.locator('[data-vs-root]')).toHaveAttribute('data-fleet', 'glb');
    expect(await page.locator('[data-vs="caption-source"]').textContent()).toContain('GLB · F25');
    expect(await page.locator('[data-vs="fleet-pill"]').textContent()).toContain('GLB · F25');
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().compareFleet)).toBeNull();

    // Switch to the 9 m telehandler and prove its supplied T9 GLB is live (not the fallback).
    await page.locator('[data-vs-vehicle="tele-9m"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return s.vehicleId === 'tele-9m' && s.ready === true && s.fleet.status === 'glb';
    }, undefined, { timeout: 30_000 });
    state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.vehicleName).toContain('9');
    expect(state.fleet).toMatchObject({ model: 'T9', assetId: 'model.forklift.telehandler', source: 'DeepSeek Fleet v1.1' });
    expect(state.stats.triangles).toBe(5192); // supplied T9
    expect(state.stats.assetKind).toBe('fleet-glb');

    // Telehandler boom, beacon and bucket controls on the mobile Controls tab.
    await page.locator('[data-vs-tab="controls"]').click();
    const boom = page.locator('[data-vs-control="boomElevation"]');
    await expect(boom).toBeVisible();
    await boom.fill('55');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().controls.boomElevationDeg)).toBeGreaterThan(40);
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().metrics.boomElevationDeg)).toBeGreaterThan(40);
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().metrics.tipHeightM)).toBeGreaterThan(2);
    await page.locator('[data-vs-control="beacon"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().controls.beacon)).toBe(true);
    await page.locator('[data-vs-attachment="bucket"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().attachmentId)).toBe('bucket');
    // The supplied T9 GLB has no Leg/Pad outrigger nodes: the stabiliser toggle is honestly disabled.
    await expect(page.locator('[data-vs-control="stabiliser"]')).toBeDisabled();

    // Preset view then compare mode via real UI controls.
    await page.locator('[data-vs-tab="finish"]').click();
    await page.locator('[data-vs-action="view-side"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().view)).toBe('side');
    await page.locator('[data-vs-action="compare"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().compare.enabled)).toBe(true);
    await page.locator('[data-vs="compare-select"]').selectOption('tele-14m');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().compare.secondId)).toBe('tele-14m');
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return s.compare.enabled && s.compareFleet?.status === 'glb';
    }, undefined, { timeout: 30_000 });
    const compared = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(compared.fleet.model).toBe('T9');
    expect(compared.compareFleet).toMatchObject({ model: 'T14', status: 'glb', assetId: 'model.telehandler.14m', source: 'DeepSeek Fleet v1.1' });
    expect(compared.compareStats?.triangles).toBe(5444); // supplied T14
    expect(compared.compareSummary?.length ?? 0).toBe(14);
    const activeRow = compared.compareSummary.find((row: { label: string }) => row.label === 'Active model');
    expect(activeRow).toMatchObject({ a: 'GLB · T9', b: 'GLB · T14' });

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

  test('falls back to the procedural rig when a supplied GLB is missing or corrupt, then loads another GLB normally', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Counterbalance F25 -> HTTP 404; compact-electric E18 -> HTTP 200 with corrupt bytes.
    await page.route('**/assets/models/forklifts/counterbalance.glb*', (route) => route.fulfill({ status: 404, body: 'missing' }));
    await page.route('**/assets/models/forklifts/compact-electric.glb*', (route) =>
      route.fulfill({ status: 200, contentType: 'model/gltf-binary', body: 'definitely-not-a-binary-glTF-payload'.repeat(4) }),
    );
    await boot(page);
    await page.locator('[data-action="open-vehicle-showroom"]').click();
    await page.waitForFunction(() => (window as any).__loadout.showroom?.getDebugState().ready === true, undefined, { timeout: 60_000 });

    // Missing GLB -> handled fallback: the procedural rig stays, with an honest state.
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom?.getDebugState();
      return s?.vehicleId === 'counterbalance' && s.fleet.status === 'fallback';
    }, undefined, { timeout: 30_000 });
    let state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.fleet).toMatchObject({
      model: 'F25',
      status: 'fallback',
      assetId: 'model.forklift.counterbalance',
      source: 'DeepSeek Fleet v1.1',
    });
    expect(state.fleet.reason).toMatch(/GLB unavailable/i);
    expect(state.stats.assetKind).toBe('procedural');
    expect(state.stats.triangles).toBeGreaterThan(800);
    expect(state.stats.triangles).toBeLessThan(3000); // procedural fallback, not the 4,776-tri F25
    await expect(page.locator('[data-vs-root]')).toHaveAttribute('data-fleet', 'fallback');
    expect(await page.locator('[data-vs="caption-source"]').textContent()).toContain('FALLBACK · F25');
    expect(await page.locator('[data-vs="fleet-pill"]').textContent()).toContain('FALLBACK · F25');
    // The fallback is fully usable: mast lift still moves.
    await page.locator('[data-vs-tab="controls"]').click();
    await page.locator('[data-vs-control="lift"]').fill('1');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().controls.lift)).toBeGreaterThan(0.9);
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.showroom.getDebugState().metrics.carriageHeightM), { timeout: 8_000 }).toBeGreaterThan(1.5);

    // Corrupt GLB -> handled fallback too (no uncaught error, procedural rig stays usable).
    await page.locator('[data-vs-tab="library"]').click();
    await page.locator('[data-vs-vehicle="compact-electric"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return s.vehicleId === 'compact-electric' && s.fleet.status === 'fallback';
    }, undefined, { timeout: 30_000 });
    state = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(state.fleet).toMatchObject({ model: 'E18', status: 'fallback', assetId: 'model.forklift.compact-electric' });
    expect(state.fleet.reason).toMatch(/GLB unavailable/i);
    expect(state.stats.assetKind).toBe('procedural');
    expect(state.stats.triangles).toBeLessThan(3000);
    expect(await page.locator('[data-vs="fleet-pill"]').textContent()).toContain('FALLBACK · E18');

    // An unblocked slot still attaches its supplied GLB after the two failures.
    await page.locator('[data-vs-vehicle="tele-9m"]').click();
    await page.waitForFunction(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return s.vehicleId === 'tele-9m' && s.fleet.status === 'glb';
    }, undefined, { timeout: 30_000 });
    const loaded = await page.evaluate(() => (window as any).__loadout.showroom.getDebugState());
    expect(loaded.fleet).toMatchObject({ model: 'T9', status: 'glb', assetId: 'model.forklift.telehandler' });
    expect(loaded.stats.triangles).toBe(5192);
    expect(loaded.stats.assetKind).toBe('fleet-glb');
    expect(await page.locator('[data-vs-root]')).toHaveAttribute('data-fleet', 'glb');

    await page.locator('[data-vs-action="exit"]').click();
    await page.waitForFunction(() => (window as any).__loadout.showroom === null);
    await expect(page.locator('#screen-home')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
