import { test, expect } from '@playwright/test';
import { boot } from './helpers';

test('Home shows the lorry game with Jim, keeps the live truck ready and preserves the gameplay rig', async ({ page }) => {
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
  // The front page shows a still of the lorry game with Jim stood in front. The live truck is out of sight behind it.
  const hero = page.locator('[data-action="open-next"]');
  await expect(hero).toHaveAccessibleName(/Start here.*Load 1 of 100.*Play/);
  for (const [picture, width] of [['.lorry-card-pic img', 1200], ['.lorry-card-jim', 600]] as const) {
    await expect.poll(() => hero.locator(picture).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(width);
  }
  const frame = await page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)!.getBoundingClientRect(), jim = box('.lorry-card-jim'), card = box('.lorry-card'), go = box('.lorry-card-go');
    return { out: card.top - jim.top, clear: jim.bottom <= go.top + 1 || jim.right <= go.left || jim.left >= go.right, canvas: getComputedStyle(document.querySelector('.canvas-wrap')!).visibility };
  });
  expect(frame.out).toBeGreaterThan(10);
  expect(frame.clear).toBe(true);
  expect(frame.canvas).toBe('hidden');
  await page.screenshot({ path: test.info().outputPath('home-truck-hero.png') });
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(read).toMatchObject({ gaffer: true, truck: true, orbit: false });
  await expect(page.locator('.canvas-wrap')).toBeVisible();
  await page.locator('[data-action="pause"]').click();
  await page.locator('[data-action="pause-home"]').click();
  await expect.poll(read).toMatchObject({ gaffer: false, truck: true, centered: true });
});
