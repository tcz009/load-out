import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';

/**
 * Shift 01 is the 3.5T Dropside: its left board must hinge down before the
 * first lift, stay down while both loads go on, and hinge back up on send.
 * The route uses real keys for the approach, lift gate and reverse clear;
 * only the existing test's deterministic pickup/release positions are set
 * directly, because this is a game not a physics harness.
 */
test('3.5T Dropside: loading board opens before the first lift, stays down and closes on send', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () => page.evaluate(() => (window as any).__loadout.forklift.getDebugState());

  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await openWorkshopJob(page,'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
  await page.waitForFunction(() => (window as any).__loadout.forklift?.mode === 'play', undefined, { timeout: 30_000 });

  let s = await state();
  expect(s.cameraMode).toBe('follow');
  expect(s.dropsides[0]).toMatchObject({ truckId: 'forklift-dropside35', supported: true, side: 'left', target: 'down' });
  expect(['opening', 'down']).toContain(s.dropsides[0].phase);

  await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 30_000, intervals: [100, 200, 300] }).toBe('down');
  await expect.poll(async () => (await state()).dropsides[0].source, { timeout: 30_000 }).toBe('glb');

  // Re-play the hinge from upright and press LIFT during the motion: the
  // interlock must hold the forks at zero until the board is fully down.
  await page.evaluate(() => {
    const rig = (window as any).__loadout.forklift.trucks[0].rig;
    rig.setDropsideOpen(false);
    rig.updateDropside(10);
    rig.setDropsideOpen(true);
  });
  await page.keyboard.down('r');
  await page.waitForTimeout(60);
  const during = await state();
  expect(during.dropsides[0].phase).not.toBe('down');
  expect(during.fork.lift).toBe(0);
  await page.keyboard.up('r');
  await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 30_000, intervals: [100, 200, 300] }).toBe('down');
  s = await state();
  expect(s.dropsides[0].progress).toBe(1);
  expect(s.dropsides[0].outerM).toBeCloseTo(1.42, 5);
  expect(s.dropsides[0].blockHalfWidthM).toBeCloseTo(2, 5);

  // The loading side's board is the only one that moves, and it hangs right down.
  const board = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    const glb = ff.trucks[0].rig.fleetModel;
    const diff = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const q = (name: string) => glb.node(name).quaternion.toArray() as number[];
    const rest = (name: string) => glb.restQuaternions.get(name).toArray() as number[];
    return {
      left: diff(q('Sideboard-1'), rest('Sideboard-1')),
      leftQuat: q('Sideboard-1'),
      right: diff(q('Sideboard1'), rest('Sideboard1')),
      tail: diff(q('Tailboard'), rest('Tailboard')),
      hasOperate: glb.animations.some((clip: any) => clip.name === 'Operate'),
    };
  });
  expect(board.hasOperate).toBe(true);
  expect(board.left).toBeGreaterThan(0.5);
  expect(board.leftQuat[2]).toBeCloseTo(Math.sin(1.5), 4);
  expect(board.leftQuat[3]).toBeCloseTo(Math.cos(1.5), 4);
  expect(board.right).toBeLessThan(1e-5);
  expect(board.tail).toBeLessThan(1e-5);

  // Drive up from the yard side with W and the forks above the bed: the face of
  // the machine stops at the outside of the lowered board, not inside it.
  const collision = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    const truck = ff.trucks[0];
    return { truckX: truck.x, boundary: truck.x - truck.rig.getDropsideState().outerM - ff.getDebugState().machine.face };
  });
  await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    Object.assign(ff.fork, { x: 2.4, z: 0, heading: Math.PI / 2, speed: 0, steer: 0, lift: 0.5, tilt: 0, shift: 0 });
  });
  await page.keyboard.down('w');
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: 30_000, intervals: [100, 200, 300] }).toBeGreaterThan(collision.boundary - 0.04);
  await page.keyboard.up('w');
  await page.waitForTimeout(120);
  expect((await state()).fork.x).toBeLessThanOrEqual(collision.boundary + 0.02);

  // Two real pickup -> drive to the open loading side -> release -> reverse clear rounds.
  for (let round = 0; round < 2; round += 1) {
    await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const cargo = ff.cargos.find((c: any) => c.state === 'yard');
      Object.assign(ff.fork, { x: cargo.origin[0], z: cargo.origin[1] - ff.getDebugState().machine.face - 0.3, heading: 0, speed: 0, steer: 0, lift: 0, tilt: 0, shift: 0 });
    });
    await page.waitForTimeout(200);
    await page.locator('[data-ff="primary"]').click();
    await expect.poll(async () => page.evaluate(() => Boolean((window as any).__loadout.forklift.carry)), { timeout: 15_000 }).toBe(true);

    await page.evaluate(({ boundary }) => {
      const ff = (window as any).__loadout.forklift;
      Object.assign(ff.fork, { x: boundary - 0.8, z: 0, heading: Math.PI / 2, speed: 0, steer: 0, lift: 0.7, tilt: 0, shift: 0 });
    }, collision);
    await page.keyboard.down('w');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: 30_000, intervals: [100, 200, 300] }).toBeGreaterThan(collision.boundary - 0.04);
    await page.keyboard.up('w');
    await page.waitForTimeout(150);
    await page.locator('[data-ff="primary"]').click();
    await expect.poll(async () => page.evaluate(() => Boolean((window as any).__loadout.forklift.carry)), { timeout: 15_000 }).toBe(false);
    await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 10_000 }).toBe('down');

    await page.keyboard.down('s');
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: 30_000, intervals: [100, 200, 300] }).toBeLessThan(collision.boundary - 0.35);
    await page.keyboard.up('s');
    await page.evaluate(() => { (window as any).__loadout.forklift.fork.speed = 0; });
  }

  expect(await page.evaluate(() => (window as any).__loadout.forklift.loadedCount())).toBe(2);
  await expect(page.locator('[data-ff="send"]')).toBeEnabled();
  s = await state();
  expect(s.cameraMode).toBe('follow');
  expect(s.dropsides[0].phase).toBe('down');
  const camera = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    const p = ff.rig.root.position.clone().project(ff.camera);
    return { x: p.x, y: p.y, z: p.z };
  });
  expect(Math.abs(camera.x)).toBeLessThan(1);
  expect(Math.abs(camera.y)).toBeLessThan(1);
  expect(camera.z).toBeLessThan(1);
  await page.screenshot({ path: test.info().outputPath('dropside-down-loading.png') });

  await page.locator('[data-ff="send"]').click();
  await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 10_000, intervals: [20, 30, 50, 100] }).toBe('closing');
  // The board is right up before the straps go on and the lorry leaves.
  await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 20_000 }).toBe('up');
  await page.locator('.end-skip').click();
  await expect(page.locator('.ff-win')).toBeVisible({ timeout: 30_000 });
  s = await state();
  expect(s.dropsides[0]).toMatchObject({ phase: 'up', progress: 0, target: 'up', outerM: 1.34 });
  expect(s.mode).toBe('result');
  await page.screenshot({ path: test.info().outputPath('dropside-closed-result.png') });

  // Shift 02 is another 3.5T Dropside job reached via Next Shift: it must open too.
  await page.locator('.ff-win [data-ff="next"]').click();
  await page.waitForFunction(() => (window as any).__loadout.forklift.levelIndex === 1, undefined, { timeout: 30_000 });
  await expect.poll(async () => (await state()).levelId).toBe('FF002');
  await expect.poll(async () => (await state()).dropsides[0].phase, { timeout: 30_000, intervals: [100, 200, 300] }).toBe('down');
  expect((await state()).dropsides[0]).toMatchObject({ side: 'left', target: 'down', progress: 1 });
  expect(errors).toEqual([]);
});
