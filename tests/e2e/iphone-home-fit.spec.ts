import { expect, test } from '@playwright/test';
import { boot, startFirstLevel } from './helpers';

test('phone Home keeps both shift buttons visible and keeps top tabs safe and scrolls content to the bottom edge', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await startFirstLevel(page);
  await page.locator('[data-action="pause"]').click();
  await page.locator('[data-action="pause-home"]').click();
  await boot(page);
  const next = page.locator('[data-action="open-next"]');
  const resume = page.locator('[data-action="resume-shift"]');
  await expect(resume).toBeVisible();
  for (const size of [
    { width: 402, height: 874, top: 62, right: 0, bottom: 34, left: 0 },
    { width: 402, height: 812, top: 62, right: 0, bottom: 34, left: 0 },
    { width: 320, height: 568, top: 47, right: 0, bottom: 34, left: 0 },
    { width: 874, height: 402, top: 0, right: 62, bottom: 21, left: 62 },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height });
    // Desktop browser emulation has zero hardware insets; exercise real-sized
    // values through the same CSS variables populated from env() on an iPhone.
    await page.evaluate((range) => {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        document.documentElement.style.setProperty('--app-safe-' + side, range[side] + 'px');
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, size);
    const nav = await page.locator('.menu-nav').boundingBox();
    const button = await page.locator('[data-action="nav-home"]').boundingBox();
    const header = await page.locator('.studio-mark').boundingBox();
    expect(nav!.y).toBeGreaterThanOrEqual(size.top);
    expect(nav!.y + nav!.height).toBeLessThan(size.top + 105);
    expect(button!.y + button!.height).toBeLessThanOrEqual(size.height - size.bottom + 1);
    expect(button!.x).toBeGreaterThanOrEqual(size.left);
    expect(header!.y).toBeGreaterThanOrEqual(size.top);
    expect(header!.x).toBeGreaterThanOrEqual(size.left);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    if (size.height > size.width) {
      for (const action of [next, resume]) {
        const target = (await action.boundingBox())!;
        expect(target.y).toBeGreaterThan(nav!.y + nav!.height);
        expect(target.y + target.height).toBeLessThan(size.height - size.bottom);
        expect(target.x).toBeGreaterThanOrEqual(0);
        expect(target.x + target.width).toBeLessThanOrEqual(size.width);
      }
    }
    // The compact Home now keeps the mode grid in the first screen; the last
    // Workshop card is the bottom-edge scroll check.
    const tailCard = page.locator('.home-mode-grid .mode-card').last();
    const hit = await tailCard.evaluate((el) => {
      window.scrollBy(0, el.getBoundingClientRect().bottom - (innerHeight - 14));
      const r = el.getBoundingClientRect();
      return { scroll: window.scrollY, y: r.bottom, reachable: el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 3)) };
    });
    expect(hit.scroll).toBeGreaterThan(0);
    expect(Math.abs(hit.y - (size.height - 14))).toBeLessThanOrEqual(1);
    expect(hit.reachable).toBe(true);
    expect((await page.locator('.menu-nav').boundingBox())!.y).toBe(nav!.y);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await resume.click();
  await expect(page.locator('#game-canvas')).toBeVisible();
});
