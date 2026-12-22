import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

test('handover clip replay: base plates first, eight LED panels, 32 beats, blue wash + warm blinder + haze logo, then camera restores', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () => page.evaluate(() => (window as any).__loadout.truss.getDebugState());

  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().kitBench.modelsReady === true, undefined, { timeout: 60_000 });
  const savedBefore = await page.evaluate(() => JSON.stringify(localStorage));
  await page.locator('[data-testid="truss-power-on-demo"]').click();
  await expect.poll(async () => (await state()).screen).toBe('demo');
  let s = await state();
  expect(s.demo).toMatchObject({ phase: 'build', step: 1, total: 32, placed: 1, label: 'BASE PLATE 1/2' });
  expect(s.demo?.kitModelsReady).toBe(true);

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 2, undefined, { timeout: 30_000 });
  s = await state();
  expect(s.demo).toMatchObject({ label: 'BASE PLATE 2/2', placed: 2 });
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 3, undefined, { timeout: 30_000 });
  expect((await state()).demo).toMatchObject({ label: 'UPRIGHT 1/2', placed: 3 });

  // The wall is eight distinct placements, never the legacy 2 × 1 m panel assembly.
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 16, undefined, { timeout: 60_000 });
  expect((await state()).demo).toMatchObject({ label: 'LED PANEL 8/8', placed: 16 });
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 22, undefined, { timeout: 60_000 });
  expect((await state()).demo).toMatchObject({ placed: 22, props: [] });

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.step === 32, undefined, { timeout: 60_000 });
  s = await state();
  expect(s.demo).toMatchObject({ phase: 'build', step: 32, total: 32, placed: 22, label: 'STAGE HAZER' });
  expect(s.demo?.props).toEqual(['leg-1', 'leg-2', 'leg-3', 'leg-4', 'low-mic-deck', 'boom-mic', 'mojo-barrier-1', 'mojo-barrier-2', 'mojo-barrier-3', 'stage-hazer']);
  const cameraBefore = s.camera;

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'reveal', undefined, { timeout: 30_000 });
  await expect.poll(async () => (await state()).powerOn.panels, { timeout: 10_000 }).toBe(8);
  await expect.poll(async () => (await state()).powerOn.beams, { timeout: 10_000 }).toBe(2);
  await expect.poll(async () => (await state()).powerOn.logo, { timeout: 30_000 }).toBe(true);
  s = await state();
  expect(s.powerOn.hazeActive).toBe(true);
  expect(s.powerOn.hazeOrigin).toBeTruthy();
  await page.screenshot({ path: test.info().outputPath('power-on-handover-logo.png') });

  // Mist begins at the hazer GLB's actual nozzle, not at its bounding-box centre.
  const nozzle = await page.evaluate(() => {
    const scene = (window as any).__loadout.truss.scene;
    const group = scene.cinematicGroupObject().children.find((child: any) => child.userData.cinematicModel === 'stage-hazer');
    group.updateMatrixWorld(true);
    const point = group.position.clone().set(-0.2175, 0.1805, 0.0100);
    group.localToWorld(point);
    return point.toArray() as number[];
  });
  for (let i = 0; i < 3; i += 1) expect(Math.abs(s.powerOn.hazeOrigin![i] - nozzle[i]!)).toBeLessThan(0.01);
  expect(s.powerOn.hazeDirection).toEqual([-1, 0, 0]);
  expect(s.powerOn.hazeOrigin![1]).toBeLessThan(0.3);

  const beams = await page.evaluate(() => (window as any).__loadout.truss.scene.powerOn.beams.map((b: any) => b.kind));
  expect(beams.sort()).toEqual(['blinder', 'wash']);

  // Camera swings, returns to centre, then pushes in while clearing the mic.
  await page.waitForFunction(() => {
    const d = (window as any).__loadout.truss.getDebugState();
    return d.powerOn.active && d.powerOn.elapsed >= 5.0;
  }, undefined, { timeout: 30_000 });
  s = await state();
  expect(Math.abs(s.camera.yaw)).toBeLessThan(0.02);
  const centredDist = s.camera.dist;
  await page.waitForFunction(() => {
    const d = (window as any).__loadout.truss.getDebugState();
    return d.powerOn.active && d.powerOn.elapsed >= 6.7;
  }, undefined, { timeout: 30_000 });
  s = await state();
  expect(s.camera.dist).toBeLessThan(centredDist * 0.55);
  expect(s.powerOn.logo).toBe(true);
  const micVisible = await page.evaluate(() => {
    const scene = (window as any).__loadout.truss.scene;
    return scene.cinematicGroupObject().children.find((child: any) => child.userData.cinematicModel === 'boom-mic-stand')?.visible;
  });
  expect(micVisible).toBe(false);

  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'done', undefined, { timeout: 30_000 });
  s = await state();
  expect(s.powerOn.active).toBe(false);
  expect(s.demo?.phase).toBe('done');
  expect(s.camera.yaw).toBeCloseTo(cameraBefore.yaw, 5);
  expect(s.camera.pitch).toBeCloseTo(cameraBefore.pitch, 5);
  expect(s.camera.dist).toBeCloseTo(cameraBefore.dist, 5);
  for (let i = 0; i < 3; i += 1) expect(s.camera.target[i]).toBeCloseTo(cameraBefore.target[i], 4);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(savedBefore);
  expect(s.kitSpots).toContain('rig-power-on');
  await expect(page.locator('[data-testid="truss-demo-replay"]')).toBeVisible();
  await expect(page.locator('[data-testid="truss-demo-kicker"]')).toContainText('BLUEPRINT COMPLETE');
  const layout = await page.evaluate(() => {
    const viewport = window.innerWidth;
    const rects = ['truss-demo-replay', 'truss-demo-exit'].map((id) => {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    });
    const card = document.querySelector('[data-testid="truss-power-demo"] .tm-demo-card')!.getBoundingClientRect();
    return { viewport, scrollWidth: document.documentElement.scrollWidth, rects, card: { left: card.left, right: card.right, top: card.top } };
  });
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewport + 1);
  for (const r of layout.rects) {
    expect(r.left, r.id).toBeGreaterThanOrEqual(0);
    expect(r.right, r.id).toBeLessThanOrEqual(layout.viewport);
    expect(r.top, r.id).toBeGreaterThanOrEqual(0);
    expect(r.bottom, r.id).toBeLessThanOrEqual(844);
  }
  expect(layout.card.left).toBeGreaterThanOrEqual(0);
  expect(layout.card.right).toBeLessThanOrEqual(layout.viewport);

  // Replay then Skip mid-reveal: overlay clears and the build camera is restored again.
  await page.locator('[data-testid="truss-demo-replay"]').click();
  await expect.poll(async () => (await state()).demo?.phase).toBe('build');
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'reveal', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-power-on-skip"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().demo.phase === 'done', undefined, { timeout: 10_000 });
  s = await state();
  expect(s.powerOn.active).toBe(false);
  for (let i = 0; i < 3; i += 1) expect(s.camera.target[i]).toBeCloseTo(cameraBefore.target[i], 4);

  // Muted/sound-off still runs the demo, but fires no new kit spot effects.
  const spotsBeforeMute = (await state()).kitSpots.length;
  await page.evaluate(() => {
    const t = (window as any).__loadout.truss;
    t.progress.settings.sound = false;
    t.startPowerOnDemo();
  });
  await page.waitForTimeout(900);
  expect((await state()).kitSpots.length).toBe(spotsBeforeMute);
  await page.evaluate(() => { const t = (window as any).__loadout.truss; t.showHub(); t.progress.settings.sound = true; });
  expect(await page.evaluate(() => (window as any).__loadout.truss.getDebugState().screen)).toBe('hub');
  expect(errors).toEqual([]);
});
