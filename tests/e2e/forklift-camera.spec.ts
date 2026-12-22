import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';

test('Forklift Frenzy: drag the scene to orbit freely, steer without the view swinging, VIEW returns to Follow', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () => page.evaluate(() => (window as any).__loadout.forklift.getDebugState());

  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await openWorkshopJob(page,'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
  await page.waitForFunction(() => (window as any).__loadout.forklift?.mode === 'play', undefined, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const skip=page.locator('[data-testid="gaffer-cinematic-skip"]');if(await skip.isVisible())await skip.click();

  let s = await state();
  expect(s.cameraMode).toBe('follow');
  expect(s.cameraOrbit).toMatchObject({ dragging: false });

  // Find a free patch of the 3D canvas (not a HUD control) and drag it.
  const point = await page.evaluate(() => {
    for (const [x, y] of [[210, 400], [300, 350], [100, 400], [300, 260]]) {
      if (document.elementFromPoint(x, y)?.classList.contains('ff-canvas')) return [x, y] as [number, number];
    }
    return null;
  });
  expect(point).toBeTruthy();
  const before = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    return {
      fork: { ...ff.fork },
      camera: ff.camera.position.toArray() as number[],
      yaw: ff.orbitYaw,
      pitch: ff.orbitPitch,
    };
  });
  await page.mouse.move(point![0], point![1]);
  await page.mouse.down();
  await page.mouse.move(point![0] - 56, point![1] - 24, { steps: 8 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(async () => (await state()).cameraMode, { timeout: 10_000 }).toBe('orbit');

  s = await state();
  expect(s.cameraOrbit.yaw).not.toBeCloseTo(before.yaw, 3);
  expect(s.cameraOrbit.pitch).toBeGreaterThan(before.pitch);
  expect(s.fork.x).toBeCloseTo(before.fork.x, 5);
  expect(s.fork.z).toBeCloseTo(before.fork.z, 5);
  expect(s.fork.heading).toBeCloseTo(before.fork.heading, 5);
  await expect(page.locator('[data-ff="camera"]')).toContainText('ORBIT');
  const orbitYaw = s.cameraOrbit.yaw;

  // Steering changes the forklift heading but not the manually chosen orbit.
  await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    ff.fork.heading += 1.1;
    ff.fork.x += 1.2;
  });
  s = await state();
  expect(s.cameraMode).toBe('orbit');
  expect(s.cameraOrbit.yaw).toBeCloseTo(orbitYaw, 6);
  // Wait for the eased camera to catch up with the moved forklift. Its camera
  // bearing must converge on the same manually chosen yaw, not the new heading.
  await expect.poll(async () => page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    const bearing = Math.atan2(ff.camera.position.x - ff.fork.x, ff.camera.position.z - ff.fork.z);
    const delta = bearing - ff.orbitYaw;
    return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
  }), { timeout: 45_000, intervals: [100, 200, 400] }).toBeLessThan(0.06);

  const distance=(await state()).cameraOrbit.distance;
  await page.locator('[data-ff="camera-zoom-in"]').click();
  expect((await state()).cameraOrbit.distance).toBeLessThan(distance);
  await page.locator('[data-ff="fork-view"]').click();
  expect((await state()).cameraMode).toBe('forks');
  await page.locator('[data-ff="fork-view"]').click();
  expect((await state()).cameraMode).toBe('orbit');
  await page.screenshot({ path: test.info().outputPath('forklift-orbit-camera.png') });
  await page.locator('[data-ff="camera"]').click();
  await expect.poll(async () => (await state()).cameraMode, { timeout: 10_000 }).toBe('follow');
  await expect(page.locator('[data-ff="camera"]')).toContainText('FOLLOW');
  await page.locator('[data-ff="free-camera"]').click();
  expect((await state()).cameraMode).toBe('orbit');
  expect(errors).toEqual([]);
});
