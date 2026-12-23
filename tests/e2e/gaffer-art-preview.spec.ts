import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';

for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
  test(`compact animated Gaffer comms leave the forklift view clear at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__loadoutReady === true);
    const logo = page.locator('.hero-logo-art img');
    await expect(logo).toHaveAttribute('src', /load-out-wordmark\.webp/);
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(960);
    const touchIcon = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
    expect(touchIcon).toContain('icon-180.png?v=gaffer');
    const iconWidth = await page.evaluate(async (href) => {
      const icon = new Image();
      icon.src = new URL(href!, document.baseURI).href;
      await icon.decode();
      return icon.naturalWidth;
    }, touchIcon);
    expect(iconWidth).toBe(180);
    if (height === 844) await page.screenshot({ path: info.outputPath('home.png') });
    await openWorkshopJob(page,'open-forklift-frenzy');
    await page.locator('.ff-level[data-index="0"]').click();
    // The original clip replaces the old radio portrait, without taking over the screen.
    const cinematic = page.getByTestId('gaffer-cinematic');
    await expect(cinematic).toBeVisible({ timeout: 20_000 });
    await expect(cinematic).toHaveAttribute('data-kind', 'intro');
    const subtitle = page.locator('.audio-subtitle-layer');
    await expect(subtitle.locator('img')).toBeHidden();
    await expect(subtitle.locator('img')).not.toHaveAttribute('src', /.+/);
    expect(await cinematic.evaluate(el=>el.parentElement?.id)).toBe('gaffer-subtitle');
    expect(await cinematic.locator('video').evaluate(el=>el.getBoundingClientRect().width)).toBeLessThanOrEqual(54);
    const radio = (await subtitle.boundingBox())!;
    const canvas = (await page.locator('.ff-canvas').boundingBox())!;
    const header = (await page.locator('.ff-gamebar').boundingBox())!;
    const controls = (await page.locator('.ff-controls').boundingBox())!;
    expect(radio.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(radio.y + radio.height).toBeLessThanOrEqual(canvas.y + 1);
    expect(radio.y + radio.height).toBeLessThanOrEqual(controls.y);
    expect(radio.x).toBeGreaterThanOrEqual(0);
    expect(radio.x + radio.width).toBeLessThanOrEqual(width);
    const prompt = (await page.locator('.ff-prompt').boundingBox())!;
    const dock = (await page.locator('.ff-action-dock').boundingBox())!;
    expect(prompt.y).toBeGreaterThanOrEqual(canvas.y + canvas.height - 1);
    expect(prompt.y + prompt.height).toBeLessThanOrEqual(dock.y);
    if (width > height) {
      const secondary = (await page.locator('.ff-secondary').boundingBox())!;
      const stick = (await page.locator('.ff-stick').boundingBox())!;
      const objective = (await page.locator('.ff-objective').boundingBox())!;
      // Free-camera controls intentionally moved below the Gaffer radio to
      // make room for the added camera modes; verify actual separation rather
      // than the old top-header placement.
      const hydraulics = (await page.locator('.ff-hydraulics').boundingBox())!;
      expect(secondary.y).toBeGreaterThanOrEqual(radio.y + radio.height - 1);
      expect(secondary.y + secondary.height).toBeLessThanOrEqual(hydraulics.y);
      expect(secondary.x).toBeGreaterThanOrEqual(objective.x + objective.width);
      expect(secondary.x + secondary.width).toBeLessThanOrEqual(width);
      expect(objective.y + objective.height).toBeLessThanOrEqual(stick.y);
    }
    await page.screenshot({ path: info.outputPath('forklift.png') });
    if(await cinematic.isVisible())await cinematic.getByTestId('gaffer-cinematic-skip').click();
    await expect(cinematic).toHaveCount(0);
    await page.getByRole('button', { name: 'Switch camera' }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.cameraMode)).toBe('cab');
  });
}
