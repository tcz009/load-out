import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { boot } from './helpers';

test('updated Jim recording ignores stale PWA voice cache and stores the exact v4 bytes', async ({ page }) => {
  test.skip(test.info().project.name.includes('webkit'), 'Offline service-worker emulation is tested in Chromium; physical Safari remains a release check.');
  const file = 'audio/packs/gaffer/ops/gaffer.v3.ops.mojo.brief.mp3';
  const expected = createHash('sha256').update(readFileSync('public/' + file)).digest('hex');
  await boot(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 30_000 });
  const result = await page.evaluate(async ({ file }) => {
    const url = new URL(file, location.href).href;
    const oldCache = await caches.open('loadout-audio-packs-v1');
    await oldCache.put(url, new Response('stale old voice bytes', { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
    const response = await fetch(url);
    const raw = await response.arrayBuffer();
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(x => x.toString(16).padStart(2, '0')).join('');
    return { sha: digest, bytes: raw.byteLength, old: await (await oldCache.match(url))?.text() };
  }, { file });
  expect(result.sha).toBe(expected);
  expect(result.bytes).toBeGreaterThan(1000);
  expect(result.old).toBe('stale old voice bytes');
  await expect.poll(async () => page.evaluate(async file => {
    const cache = await caches.open('loadout-jim-v4-20261225');
    return Boolean(await cache.match(new URL(file, location.href).href));
  }, file), { timeout: 15_000 }).toBe(true);
});
