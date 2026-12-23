import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

async function openFixture(page: import('@playwright/test').Page) {
  const js = readdirSync(`${process.env.LOADOUT_DIST_DIR ?? 'dist'}/assets`).find(name => /^gaffer-cinematic-.*\.js$/.test(name));
  if (!js) throw new Error('Build the Gaffer cinematic chunk before testing');
  await page.route('**/gaffer-media-fixture', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>',
  }));
  await page.goto('/gaffer-media-fixture');
  return js;
}

test('real dispatch video decodes and ends with the original caption', async ({ page }) => {
  const js = await openFixture(page);
  const result = await page.evaluate(async asset => {
    const { GafferCinematic } = await import('/assets/' + asset);
    return new Promise<Record<string, unknown>>(resolve => {
      const report: Record<string, unknown> = { progress: 0 };
      const cine = new GafferCinematic(document.body, 'dispatch', () => resolve({
        ...report, removed: !document.querySelector('.gc-layer'),
      }));
      const video: HTMLVideoElement = cine.root.querySelector('video')!;
      video.addEventListener('playing', () => Object.assign(report, {
        medium: cine.root.dataset.medium, duration: video.duration, width: video.videoWidth,
        muted: video.muted, caption: cine.root.querySelector('p')?.textContent,
        canvas: Boolean(cine.root.querySelector('canvas')),
      }));
      video.addEventListener('timeupdate', () => {
        report.progress = Math.max(Number(report.progress), video.currentTime);
      });
    });
  }, js);
  expect(result).toMatchObject({ medium: 'video', width: 800, muted: true,
    caption: 'Straps on. Lovely. Send it.', canvas: false, removed: true });
  expect(Number(result.duration)).toBeCloseTo(3.6, 1);
  expect(Number(result.progress)).toBeGreaterThan(3.3);
});

test('video unavailable uses the poster and releases the overlay', async ({ page }) => {
  const js = await openFixture(page);
  await page.route(/gaffer-dispatch\.(mp4|webm)$/, route => route.abort());
  const result = await page.evaluate(async asset => {
    const { GafferCinematic } = await import('/assets/' + asset);
    return new Promise<Record<string, unknown>>(resolve => {
      const cine = new GafferCinematic(document.body, 'dispatch', () => resolve({
        medium: cine.root.dataset.medium, caption: cine.root.querySelector('p')?.textContent,
        poster: cine.root.querySelector('video')?.poster, removed: !document.querySelector('.gc-layer'),
      }));
    });
  }, js);
  expect(result).toMatchObject({ medium: 'still', caption: 'Straps on. Lovely. Send it.', removed: true });
  expect(result.poster).toMatch(/gaffer-dispatch\.webp$/);
});

test('intro wave decodes and Skip closes it exactly once', async ({ page }) => {
  const js = await openFixture(page);
  const result = await page.evaluate(async asset => {
    const { GafferCinematic } = await import('/assets/' + asset);
    return new Promise<Record<string, unknown>>(resolve => {
      let callbacks = 0;
      let report: Record<string, unknown> = {};
      const cine = new GafferCinematic(document.body, 'intro', () => {
        callbacks += 1;
        setTimeout(() => resolve({ ...report, callbacks, removed: !document.querySelector('.gc-layer') }), 100);
      });
      const video: HTMLVideoElement = cine.root.querySelector('video')!;
      video.addEventListener('playing', () => {
        report = { medium: cine.root.dataset.medium, muted: video.muted, width: video.videoWidth,
          duration: video.duration, caption: cine.root.querySelector('p')?.textContent };
        (cine.root.querySelector('.gc-skip') as HTMLButtonElement).click();
      });
    });
  }, js);
  expect(result).toMatchObject({ medium: 'video', muted: true, width: 800, callbacks: 1,
    caption: "Right, you're on the forks. Nice and easy, yeah?", removed: true });
  expect(Number(result.duration)).toBeCloseTo(5, 1);
});
