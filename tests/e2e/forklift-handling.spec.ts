import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';

test('reverse stays clear of the yard wall, Fork View aligns a pallet, and creep brakes', async ({ page }, info) => {
  await page.setViewportSize({ width: 402, height: 812 });
  await page.goto('/');
  await openWorkshopJob(page,'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
  await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    Object.assign(ff.fork, { x: 0, z: 8.1, heading: Math.PI, speed: 0 });
  });
  await page.keyboard.down('s');
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.fork.z)).toBeGreaterThan(8.7);
  await page.keyboard.up('s');
  const reverse = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    return { camZ: ff.camera.position.z, forkliftZ: ff.fork.z };
  });
  expect(reverse.camZ).toBeLessThan(9.5);
  expect(reverse.forkliftZ).toBeGreaterThan(8.7);
  await page.getByRole('button', { name: 'Fork View' }).click();
  await expect(page.getByRole('button', { name: 'Creep speed' })).toHaveAttribute('aria-pressed', 'true');
  const align = async (lift: number, offset: number) => page.evaluate(({ lift, offset }) => {
    const ff = (window as any).__loadout.forklift;
    const cargo = ff.cargos.find((c: any) => c.state === 'yard');
    // Square onto the long side of the pallet, the forks right in.
    const back = ff.getDebugState().machine.face + 0.25 + 0.05;
    Object.assign(ff.fork, { x: cargo.origin[0] + offset, z: cargo.origin[1] - back, heading: 0, speed: 0, lift, tilt: 0, shift: 0 });
  }, { lift, offset });
  await align(0.4, 0);
  await expect(page.locator('#ff-prompt')).toContainText('Lower the forks');
  await align(0, 0.65);
  await expect(page.locator('#ff-prompt')).toContainText('line the guides');
  await align(0, 0);
  await expect(page.locator('#ff-prompt')).toContainText('Lined up');
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.guideMaterial.color.getHexString())).toBe('54f5a2');
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    return ff.guide.children.every((dash: any) => {
      const xy = dash.getWorldPosition(ff.camera.position.clone()).project(ff.camera);
      return Math.abs(xy.x) < 1 && Math.abs(xy.y) < 1 && xy.z > 0 && xy.z < 1;
    });
  })).toBe(true);
  await page.screenshot({ path: info.outputPath('fork-view.png') });
  const before = await page.evaluate(() => ({ ...(window as any).__loadout.forklift.fork }));
  await page.locator('[data-ff="primary"]').click();
  expect(await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    return { loaded: Boolean(ff.carry), x: ff.fork.x, z: ff.fork.z };
  })).toEqual({ loaded: true, x: before.x, z: before.z });
  await page.getByRole('button', { name: 'Fork View' }).click();
  await expect(page.getByRole('button', { name: 'Switch camera' })).toHaveAttribute('data-camera-mode', 'FOLLOW');
  await page.getByRole('button', { name: 'Creep speed' }).click();
  await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    Object.assign(ff.fork, { x: -7, z: 0, heading: 0, speed: 0 });
  });
  await page.keyboard.down('w');
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.fork.speed)).toBeGreaterThan(0.8);
  expect(await page.evaluate(() => (window as any).__loadout.forklift.fork.speed)).toBeLessThanOrEqual(1.25);
  await page.keyboard.up('w');
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.fork.speed), { timeout: 1200 }).toBe(0);
});
