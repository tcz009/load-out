import { expect, test } from '@playwright/test';
import { boot, solveByHints } from './helpers';

for (const job of [1, 41]) {
  test(`updated kit on job ${job}: straps and cargo finish together`, async ({ page }) => {
    if (job === 41) test.setTimeout(300_000); // long actual placement sequence on software Chromium
    await boot(page);
    if (job === 41) await page.evaluate(() => (window as any).__loadout.debugSetProgress(40));
    await page.locator('[data-action="open-next"]').tap();
    await page.locator('[data-action="confirm-start"]').tap();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    const detail = await page.evaluate((reduced) => {
      const scene = (window as any).__loadout.scene;
      scene.setReducedMotion(reduced);
      return scene.crewDetail;
    }, job === 41);
    expect(detail).toBe(true);
    await page.locator('#game-canvas').focus();
    await solveByHints(page);
    await page.locator('#send-btn').tap();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 45_000 });
    await expect.poll(() => page.evaluate((reduced) => {
      const { vehicleRig, straps, piecesRoot, visualBoxes } = (window as any).__loadout.scene;
      if (!straps?.rows.length) return false;
      const z = vehicleRig.root.position.z;
      if (reduced ? z !== 0 : z >= -0.4) return false;
      if (piecesRoot.position.z !== z) return false;
      return straps.rows.every(({ points }: { points: { y: number; z: number }[] }) => {
        const [anchor, left, middle] = points;
        const surfaces = visualBoxes.filter(({ pos, dims }: { pos: number[]; dims: number[] }) =>
          pos[2] < anchor.z && anchor.z < pos[2] + dims[2]);
        const top = Math.max(...surfaces.map(({ surfaceY }: { surfaceY: number }) => surfaceY));
        return middle.y === left.y && Math.abs(left.y - top - 0.04) < 0.0001;
      });
    }, job === 41), { timeout: 30_000 }).toBe(true);
  });
}
