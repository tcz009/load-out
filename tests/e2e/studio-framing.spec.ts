import {openWorkshopJob} from './helpers';

import { expect, test } from '@playwright/test';
import { boot } from './helpers';
test.use({ serviceWorkers: 'block' });

test('Studio waits for the right truck and fits the long flatbed throughout preset turns', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 402, height: 874 });
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/luton\.glb(?:\?|$)/i, async route => { await delayed; await route.continue(); });
  await boot(page);
  await openWorkshopJob(page,'open-vehicle-showroom');
  const root = page.locator('[data-vs-root]');
  await expect(root).toHaveAttribute('data-fleet', 'glb', { timeout: 30_000 });
  await page.locator('[data-vs-vehicle="luton"]').click();
  try {
    await expect(root).toHaveAttribute('data-fleet', 'loading');
    await expect(page.locator('[data-vs="stage-notice"]')).toHaveText('Loading vehicle…');
    await expect(page.locator('[data-vs="stage-notice"]')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__loadout.showroom.rigA.base.root.visible)).toBe(false);
  } finally { release(); }
  await expect(root).toHaveAttribute('data-fleet', 'glb', { timeout: 30_000 });
  await expect(page.locator('[data-vs="stage-notice"]')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().fleet.model)).toBe('LU35');
  await page.locator('[data-vs-vehicle="crane26"]').click();
  await expect(root).toHaveAttribute('data-fleet', 'glb', { timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).__loadout.showroom.getDebugState().fleet.model)).toBe('LC26');
  for (const viewport of [{ width: 402, height: 874 }, { width: 320, height: 568 }, { width: 874, height: 402 }]) {
    await page.setViewportSize(viewport);
    for (const preset of ['side', 'front', 'rear', '3q']) {
      await page.locator('[data-vs-action="view-' + preset + '"]').click();
      const framing = await page.evaluate(async () => {
        const studio = (window as any).__loadout.showroom;
        const { camera, stageRect } = studio;
        const point = camera.position.clone();
        let xMax = 0;
        let yMax = 0;
        const start = performance.now();
        let frames = 0;
        do {
          await new Promise(requestAnimationFrame);
          studio.rigA.root.traverseVisible((mesh: any) => {
            if (!mesh.isMesh) return;
            if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
            const { min, max } = mesh.geometry.boundingBox;
            for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
              point.set(x, y, z).applyMatrix4(mesh.matrixWorld).project(camera);
              xMax = Math.max(xMax, Math.abs(point.x));
              yMax = Math.max(yMax, Math.abs(point.y));
            }
          });
          frames++;
        } while (performance.now() - start < 330);
        return { frames, xMax, yMax, w: stageRect.width, h: stageRect.height };
      });
      expect(framing.frames).toBeGreaterThan(1);
      expect(framing.xMax, viewport.width + 'px ' + preset + ' horizontal framing').toBeLessThan(0.94);
      expect(framing.yMax, viewport.width + 'px ' + preset + ' vertical framing').toBeLessThan(0.97);
    }
  }
});

