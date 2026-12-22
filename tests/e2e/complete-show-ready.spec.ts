import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Show Ready: unload the actual four loads, use all eight LED-dolly cabinets, build and power up', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () => page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-show-ready"]').click();
  await expect.poll(async () => (await state()).screen).toBe('demo');
  let s = await state();
  expect(s.demo).toMatchObject({ phase: 'unload', showReady: true, unloaded: [], placed: 0, step: 0, dollyCabinetsRemaining: 8 });
  await expect(page.locator('[data-testid="truss-showready-unload"]')).toBeVisible();
  await expect(page.locator('[data-testid="truss-showready-load-led-dolly"]')).toContainText('8 LED cabinets');

  for (const load of ['led-dolly', 'truss-frame', 'stage-kit', 'front-kit']) {
    await page.locator(`[data-testid="truss-showready-load-${load}"]`).click();
  }
  await expect.poll(async () => (await state()).demo.phase).toBe('build');
  s = await state();
  expect(s.demo).toMatchObject({ showReady: true, placed: 1, step: 1, dollyCabinetsRemaining: 8 });
  expect(s.demo.unloaded).toEqual(['led-dolly', 'truss-frame', 'stage-kit', 'front-kit']);

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 16, undefined, { timeout: 60_000 });
  s = await state();
  expect(s.demo).toMatchObject({ step: 16, placed: 16, dollyCabinetsRemaining: 0 });
  const ledCount = await page.evaluate(() => (window as any).__loadout.truss.demoPlaced.filter((p: any) => p.componentId === 'led-cabinet-500').length);
  const ledKeys = await page.evaluate(() => new Set((window as any).__loadout.truss.demoPlaced.filter((p: any) => p.componentId === 'led-cabinet-500').map((p: any) => JSON.stringify(p))).size);
  expect(ledCount).toBe(8);
  expect(ledKeys).toBe(8);

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'reveal', undefined, { timeout: 60_000 });
  await expect.poll(async () => (await state()).powerOn.panels).toBe(8);
  await expect.poll(async () => (await state()).powerOn.logo, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await state()).powerOn.beams).toBe(2);
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'done', undefined, { timeout: 30_000 });
  s = await state();
  expect(s.demo).toMatchObject({ phase: 'done', showReady: true, placed: 22, dollyCabinetsRemaining: 0 });
  expect(s.demo.props).toHaveLength(10);
  await expect(page.locator('[data-testid="truss-demo-kicker"]')).toContainText('SHOW READY COMPLETE');
  await expect(page.locator('[data-testid="truss-demo-replay"]')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('complete-show-ready-done.png') });

  await page.locator('[data-testid="truss-demo-replay"]').click();
  await expect.poll(async () => (await state()).demo.phase).toBe('unload');
  expect((await state()).demo).toMatchObject({ showReady: true, unloaded: [], placed: 0, dollyCabinetsRemaining: 8 });
  expect(errors).toEqual([]);
});
