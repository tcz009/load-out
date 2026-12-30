import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Complete handover art: 20 show-kit thumbnails load and a placed followspot uses its exact GLB', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().kitBench.modelsReady === true, undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-tab-showkit"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().palette.map((p: any) => p.id))).toEqual([
    'foh-lighting-desk', 'foh-sound-desk', 'stand-speaker-tripod', 'stand-tv-floor',
    'screen-tv-43', 'screen-tv-55', 'screen-tv-65', 'screen-tv-75',
    'light-profile-static', 'light-followspot', 'light-led-strobe', 'light-led-uplight-bar',
    'dj-turntable-1210', 'dj-cdj-player', 'dj-mixer',
    'prolight-mirror-ball', 'prolight-confetti-unit', 'prolight-co2-plume',
    'prolight-flame-unit', 'prolight-crew-extinguisher',
  ]);
  // WebKit lazy-loads the offscreen rows in the clipped palette: scroll its list to load all 20.
  await page.locator('.tm-parts').evaluate(async (el) => {
    for (let y = 0; y <= el.scrollHeight; y += 45) {
      el.scrollTop = y;
      await new Promise((resolve) => setTimeout(resolve, 90));
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    el.scrollTop = 0;
  });
  await expect.poll(async () => page.locator('[data-testid="truss-parts"] .tm-part-glyph.has-thumbnail img').evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  expect(await page.locator('[data-testid="truss-parts"] .tm-part-glyph.has-thumbnail img').count()).toBe(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && innerWidth === 390)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('complete-showkit-phone.png') });

  expect(await page.evaluate(() => (window as any).__loadout.truss.debugStudioAdd('light-followspot', [15, 0, 10], 0))).toBe(true);
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.some((p: any) => p.componentId === 'light-followspot'))).toBe(true);
  const modelName = await page.evaluate(() => {
    const g = (window as any).__loadout.truss.scene.groups.placed.children.at(-1);
    return g?.children?.[0]?.name;
  });
  expect(modelName).toBe('kit:light-followspot');

  await page.locator('[data-testid="truss-tab-box"]').click();
  await expect.poll(async () => page.locator('[data-testid="truss-part-box-2"] .tm-part-glyph.has-thumbnail img').getAttribute('src')).toContain('/assets/blueprint-kit/images/box-2.webp');
  expect(errors).toEqual([]);
});
