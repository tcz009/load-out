import { expect, test, type Page } from '@playwright/test';
import { boot, debugState, openWorkshopJob } from './helpers';

test.use({ serviceWorkers: 'block' });

/** Load the whole job hard against the left wall from the cab end, through the game's own rules. */
async function loadUpTheLeft(page: Page): Promise<void> {
  await page.evaluate(() => {
    const app = (window as any).__loadout;
    const session = app.play;
    const pending = () => session.manifestRows().filter((row: any) => row.pending > 0);
    for (let row = pending()[0]; row; row = pending()[0]) {
      session.selectType(row.typeId);
      const state = session.state;
      let best: any = null;
      for (const up of [0, 1, 2, 3]) for (const yaw of [0, 1, 2, 3]) {
        const [w, h, d] = state.dimsOf(row.typeId, up, yaw);
        for (let y = 0; y <= state.H - h; y += 1) for (let z = 0; z <= state.D - d; z += 1) for (let x = 0; x <= state.W - w; x += 1) {
          const cost = (x + w) * 100 + (z + d) * 3 + y;
          if ((!best || cost < best.cost) && state.canPlace(row.typeId, [x, y, z], up, yaw).ok) best = { cost, up, yaw, pos: [x, y, z] };
        }
      }
      if (!best) throw new Error(`No room for ${row.typeId}`);
      session.selected = { typeId: row.typeId, up: best.up, yaw: best.yaw, pos: best.pos };
      const placed = session.placeSelected(Date.now());
      if (!placed.ok) throw new Error(placed.reason);
    }
    app.afterStateChange();
  });
}

async function start(page: Page, level: number): Promise<void> {
  await boot(page);
  await page.evaluate((n) => (window as any).__loadout.debugStartCareer(n), level);
  await expect.poll(async () => (await debugState(page)).screen, { timeout: 60_000 }).toBe('game');
}

async function send(page: Page): Promise<void> {
  await page.locator('#send-btn').click();
  await expect(page.locator('.result-stats')).toBeVisible({ timeout: 60_000 });
}

async function bothWaysUp(page: Page, name: string): Promise<void> {
  for (const [way, size] of [['upright', { width: 390, height: 844 }], ['sideways', { width: 844, height: 390 }]] as const) {
    await page.setViewportSize(size);
    await page.waitForTimeout(1200);
    const path = test.info().outputPath(`${name}-${way}.png`);
    await page.screenshot({ path, animations: 'disabled', timeout: 60_000 });
    await test.info().attach(`${name}-${way}`, { path, contentType: 'image/png' });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

test('a lopsided but tidy load leaves with all three stars and a calm meter', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, 12);
  await loadUpTheLeft(page);
  const metrics = await page.evaluate(() => ({ balance: (window as any).__loadout.play.metrics().balance, tidy: (window as any).__loadout.play.tidyPct() }));
  expect(metrics.balance).toBeLessThan(65);
  expect(metrics.tidy).toBeGreaterThanOrEqual(70);
  await expect(page.locator('#balance-fill')).not.toHaveClass(/is-bad/);
  await expect(page.locator('#balance-value')).not.toHaveClass(/is-bad-text/);
  await expect(page.locator('#dock-progress')).toContainText(`Tidy ${metrics.tidy}%`);
  await expect(page.locator('#send-sub')).toHaveText('Doors, horn, lovely');
  await bothWaysUp(page, 'loading');
  await send(page);
  await expect(page.locator('.tidy-banner')).toContainText(`Tidy load ${metrics.tidy}%`);
  expect(await page.evaluate(() => (window as any).__loadout.save.stars.L012)).toBe(3);
  const said = (await debugState(page)).audio.saidCues;
  expect(said).not.toContain('truck.balance');
  expect(said).not.toContain('tutorial.balance');
  await bothWaysUp(page, 'result');
});

test('a tight-balance job says so, marks a lopsided load, and still lets it go', async ({ page }) => {
  test.setTimeout(300_000);
  await start(page, 60);
  await loadUpTheLeft(page);
  const metrics = await page.evaluate(() => (window as any).__loadout.play.metrics());
  expect(metrics.balance).toBeLessThan(70);
  await expect(page.locator('#balance-fill')).toHaveClass(/is-bad/);
  await expect(page.locator('#send-btn')).toHaveAttribute('aria-disabled', 'false');
  await send(page);
  expect(await page.evaluate(() => (window as any).__loadout.save.stars.L060)).toBe(1);
});

test('a lopsided flatbed in the forklift load game can be strapped and sent', async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  await openWorkshopJob(page, 'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
  await expect(page.locator('.ff-canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.mode)).toBe('play');
  for (let round = 0; round < 2; round += 1) {
    await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const cargo = ff.cargos.find((c: any) => c.state === 'yard');
      Object.assign(ff.fork, { x: cargo.origin[0] - 1.45, z: cargo.origin[1], heading: Math.PI / 2, speed: 0, steer: 0, lift: 0 });
    });
    await page.waitForTimeout(120);
    await page.locator('[data-ff="primary"]').click();
    await expect.poll(() => page.evaluate(() => Boolean((window as any).__loadout.forklift.carry))).toBe(true);
    await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const truck = ff.trucks[ff.carry.truck];
      Object.assign(ff.fork, { x: truck.x - truck.state.W * 0.25 - 1.1, z: 0, heading: Math.PI / 2, speed: 0, lift: 0 });
      // Put it in the first legal spot by the headboard instead of the balanced one.
      const state = truck.state;
      state.findBestPlacement = (typeId: string) => {
        for (let z = 0; z < state.D; z += 1) for (let y = 0; y < state.H; y += 1) for (let x = 0; x < state.W; x += 1) for (const up of [0, 1, 2, 3]) for (const yaw of [0, 1, 2, 3]) {
          if (state.canPlace(typeId, [x, y, z], up, yaw).ok) return { typeId, pos: [x, y, z], up, yaw, balanceAfter: 0 };
        }
        return null;
      };
    });
    await page.waitForTimeout(150);
    await page.locator('[data-ff="primary"]').click();
    await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.loadedCount())).toBe(round + 1);
  }
  const [balance, floor] = await page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    // The old rule refused below the shift's own floor, or 20 where it named none.
    return [ff.truckMetrics().minBalance, ff.level.balanceMin ?? 20];
  });
  expect(balance).toBeLessThan(floor);
  await page.locator('[data-ff="send"]').click();
  await expect(page.locator('.ff-win')).toBeVisible({ timeout: 60_000 });
});
