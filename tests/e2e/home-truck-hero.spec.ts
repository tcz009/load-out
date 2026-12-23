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
  // The CSS slot is the actual renderer, not a crop of the full game canvas.
  const frame = await page.evaluate(() => {
    const slot = document.querySelector('.home-scene-gap')!.getBoundingClientRect();
    const canvas = document.querySelector('#game-canvas')!.getBoundingClientRect();
    const logo = document.querySelector('.hero-logo-art')!.getBoundingClientRect();
    const scene = (window as any).__loadout.scene;
    const original = scene.azimuth;
    let worst = 0;
    for (const offset of [-.27, -.135, 0, .135, .27]) {
      scene.azimuth = scene.baseAzimuth + offset;
      scene.updateCamera();
      for (const point of scene.fitPoints) {
        const v = point.clone().project(scene.camera);
        worst = Math.max(worst, Math.abs(v.x), Math.abs(v.y));
      }
    }
    scene.azimuth = original;
    scene.updateCamera();
    return {
      aligned: Math.abs(slot.x - canvas.x) + Math.abs(slot.y - canvas.y) +
        Math.abs(slot.width - canvas.width) + Math.abs(slot.height - canvas.height) < 4,
      separate: logo.right <= canvas.left,
      worst,
    };
  });
  expect(frame.aligned).toBe(true);
  expect(frame.separate).toBe(true);
  expect(frame.worst).toBeLessThan(1);
  await page.screenshot({ path: test.info().outputPath('home-truck-hero.png') });
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(read).toMatchObject({ gaffer: true, truck: true, orbit: false });
  await page.locator('[data-action="pause"]').click();
  await page.locator('[data-action="pause-home"]').click();
  await expect.poll(read).toMatchObject({ gaffer: false, truck: true, centered: true });
});
