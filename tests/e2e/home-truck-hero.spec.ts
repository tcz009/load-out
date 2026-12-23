import { test, expect } from '@playwright/test';
import { boot } from './helpers';

test('Home shows the loaded truck without the Gaffer and preserves the gameplay rig', async ({ page }) => {
  await boot(page);
  const read = () => page.evaluate(() => {
    const scene = (window as any).__loadout.scene;
    return {
      gaffer: scene.gafferRig.root.parent.visible,
      truck: scene.activeVehicle.root.visible,
      cargo: scene.piecesRoot.children.length,
      centered: scene.target.x === scene.activeVehicle.W / 2,
      orbit: scene.autoOrbit,
    };
  });
  await expect.poll(read).toMatchObject({ gaffer: false, truck: true, centered: true });
  expect((await read()).cargo).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.scene.activeVehicle.getFleetState().status), { timeout: 25_000 }).toBe('glb');
  await page.screenshot({ path: test.info().outputPath('home-truck-hero.png') });
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(read).toMatchObject({ gaffer: true, truck: true, orbit: false });
  await page.locator('[data-action="pause"]').click();
  await page.locator('[data-action="pause-home"]').click();
  await expect.poll(read).toMatchObject({ gaffer: false, truck: true, centered: true });
});
