import { expect, test } from '@playwright/test';
import { boot } from './helpers';

const action = (id: string): string => `[data-action="${id}"]`;

test('Crew keeps the status area clear while scrolling and shows a compact, legible fleet', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 812 });
  await boot(page);
  await page.evaluate(() => {
    const el = document.documentElement;
    el.style.setProperty('--app-safe-top', '62px');
    el.style.setProperty('--app-safe-bottom', '34px');
  });
  await page.locator(action('nav-crew')).click();
  const screen = page.getByRole('region', { name: 'Crew locker' });
  const title = screen.getByRole('heading', { name: 'Crew locker' });
  const label = screen.getByText('THE FLEET', { exact: true });
  const banner = page.locator('.menu-top');
  const cards = screen.locator('.vehicle-card');
  await expect(title).toBeVisible();
  await expect(label).toHaveCSS('color', 'rgb(165, 200, 255)');
  await expect(cards).toHaveCount(5);
  await expect(cards.first().getByRole('heading', { name: 'Transit Panel Van' })).toBeVisible();
  const preview = cards.first().locator('img');
  await preview.scrollIntoViewIfNeeded();
  await expect.poll(() => preview.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(352);
  expect((await cards.first().boundingBox())!.height).toBeLessThan(142);
  for (const size of [{ width: 402, height: 812 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(size);
    await page.evaluate(() => window.scrollTo(0, 270));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(270);
    // The opacity and hit testing are both important on installed iPhone,
    // where the area behind the native status bar still shows the web surface.
    const safe = await banner.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { y: r.y, hit: el.contains(document.elementFromPoint(80, 24)), bg: getComputedStyle(el).backgroundColor };
    });
    expect(safe).toEqual({ y: 0, hit: true, bg: 'rgb(13, 26, 57)' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    await expect(page.locator(action('nav-crew'))).toBeInViewport();
  }
  await page.locator(action('nav-settings')).click();
  await expect(page.locator('#screen-settings')).toBeVisible();
  await page.locator(action('nav-crew')).click();
  await expect(title).toBeInViewport();
});

test('landscape Brief and loading controls respect notch and home-indicator bounds', async ({ page }) => {
  await page.setViewportSize({ width: 736, height: 390 });
  await boot(page);
  await page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty('--app-safe-left', '62px');
    s.setProperty('--app-safe-right', '62px');
    s.setProperty('--app-safe-bottom', '21px');
  });
  await page.locator(action('open-next')).click();
  const dialog = page.getByRole('dialog');
  const start = page.locator(action('confirm-start'));
  await start.scrollIntoViewIfNeeded();
  await expect(start).toBeInViewport();
  await expect.poll(async () => (await dialog.boundingBox())!.y).toBeGreaterThanOrEqual(5);
  const card = (await dialog.boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(61);
  expect(card.x + card.width).toBeLessThanOrEqual(675);
  expect(card.y + card.height).toBeLessThanOrEqual(370);
  await start.click();
  await expect(page.locator('.app')).toHaveClass(/layout-landscape/);
  const stats = (await page.locator('.hud-stats').boundingBox())!;
  const actions = (await page.locator('.dock-actions').boundingBox())!;
  expect(stats.x + stats.width).toBeLessThanOrEqual(675);
  expect(actions.x).toBeGreaterThanOrEqual(61);
  const tools = page.locator('.stage-tools');
  if (await tools.isVisible()) {
    const b = (await tools.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(675);
  }
});
