import { expect, test } from '@playwright/test';

test('Forklift Frenzy: drag the scene to orbit freely, steer without the view swinging, VIEW returns to Follow', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () => page.evaluate(() => (window as any).__loadout.forklift.getDebugState());

  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await page.locator('[data-action="open-forklift-frenzy"]').click();
  await page.locator('.ff-level[data-index="0"]').click();
  await page.waitForFunction(() => (window as any).__loadout.forklift?.mode === 'play', undefined, { timeout: 30_000 });
  await page.waitForTimeout(300);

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

  const orbit = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    const offset = ff.camera.position.clone().sub(ff.fork.x === undefined ? ff.camera.position : new (ff.camera.position.constructor)(ff.fork.x, 1.1, ff.fork.z));
    return { yaw: ff.orbitYaw, offset: offset.toArray() as number[] };
  });

  // Steering changes the forklift heading but not the manually chosen orbit.
  await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    ff.fork.heading += 1.1;
    ff.fork.x += 1.2;
  });
  s = await state();
  expect(s.cameraMode).toBe('orbit');
  expect(s.cameraOrbit.yaw).toBeCloseTo(orbit.yaw, 6);
  // Wait for the eased camera to catch up with the moved forklift. The offset
  // must converge to the same vector: the orbit did not swing with the heading.
  await expect.poll(async () => page.evaluate((expected) => {
    const ff = (window as any).__loadout.forklift;
    const offset = ff.camera.position.clone().sub(new (ff.camera.position.constructor)(ff.fork.x, 1.1, ff.fork.z)).toArray() as number[];
    return Math.max(...offset.map((value, index) => Math.abs(value - expected[index]!)));
  }, orbit.offset), { timeout: 30_000, intervals: [100, 200, 400] }).toBeLessThan(0.12);

  await page.screenshot({ path: test.info().outputPath('forklift-orbit-camera.png') });
  await page.locator('[data-ff="camera"]').click();
  await expect.poll(async () => (await state()).cameraMode, { timeout: 10_000 }).toBe('follow');
  await expect(page.locator('[data-ff="camera"]')).toContainText('FOLLOW');
  expect(errors).toEqual([]);
});
