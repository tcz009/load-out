import { expect, test } from '@playwright/test';
import { boot } from './helpers';
import { HELP_VIDEOS } from '../../src/ui/help-videos';

test('Help streams one chosen guide, does not preload media, and preserves written help', async ({ page }) => {
  await page.setViewportSize({width:320,height:568});
  const mediaRequests: string[] = [];
  page.on('request', request => { if (request.url().includes('/help-videos/')) mediaRequests.push(request.url()); });
  await boot(page);
  expect(mediaRequests).toEqual([]);
  await page.locator('[data-action="menu-help"]').click();
  await expect(page.locator('.crew-notes')).toBeVisible();
  expect(mediaRequests).toEqual([]);
  await page.locator('[data-help-mode="videos"]').click();
  const library = page.locator('[data-help-videos]');
  await expect(library).toBeVisible();
  await expect(library.locator('[data-video]')).toHaveCount(HELP_VIDEOS.length);
  await expect(page.locator('.crew-notes')).toBeHidden();
  expect(mediaRequests.filter(url => url.endsWith('.mp4'))).toEqual([]);
  await expect(page.locator('[data-video="vehicle-controls"]')).toBeVisible();
  await page.locator('[data-video="vehicle-controls"]').click();
  const video = page.locator('[data-help-video-player] video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('src', /vehicle-controls\.mp4$/);
  expect(await video.evaluate(v => (v as HTMLVideoElement).playsInline)).toBe(true);
  // Real media bytes and byte-range support, not a missing-file HTML fallback.
  const url = await video.evaluate(v => (v as HTMLVideoElement).src);
  const header = await page.request.get(url, { headers: { Range: 'bytes=0-4095' } });
  expect([200, 206]).toContain(header.status());
  expect(header.headers()['content-type']).toContain('video/mp4');
  expect((await header.body()).subarray(4,8).toString()).toBe('ftyp');
  // Play on engines with H.264 support. Linux headless test images may have no codec.
  const supported = await video.evaluate(v => (v as HTMLVideoElement).canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') !== '');
  if (supported) {
    await video.evaluate(async v => { const element = v as HTMLVideoElement; element.muted = true; await element.play(); });
    await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime), {timeout:15000}).toBeGreaterThan(0);
  }
  // Video controls and player card remain inside the open dialog.
  await page.locator('[data-help-video-player] h3').click();
  await expect(library).toBeVisible();
  await page.locator('[data-video="led-technician"]').click();
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute('src', /led-technician\.mp4$/);
  const bounds = await video.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await page.locator('[data-help-mode="written"]').click();
  await expect(video).toHaveCount(0);
  await expect(page.locator('.crew-notes')).toBeVisible();
  await page.getByRole('button',{name:'Close dialog'}).click();
  await expect(page.locator('#modal-root')).toBeHidden();
  await expect(page.locator('#screen-home')).toBeVisible();
});
