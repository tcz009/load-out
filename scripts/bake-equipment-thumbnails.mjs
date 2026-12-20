// From the repository root: node scripts/bake-equipment-thumbnails.mjs
// Run after changing cargo geometry; uses the installed Playwright Chromium.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env.LOADOUT_BAKE_PORT || '4228';
const url = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, [
  'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', port, '--strictPort', '--bypass-lock',
], { cwd: root, stdio: 'inherit' });
try {
  const deadline = Date.now() + 15_000;
  while (true) {
    if (server.exitCode !== null || Date.now() > deadline) throw new Error('Thumbnail Vite server did not start');
    if (await fetch(url + '/@vite/client').then((r) => r.ok, () => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  // Use a blank same-origin page so game startup and its renderer never run here.
  const browser = await chromium.launch({ channel: process.env.LOADOUT_BAKE_BROWSER || undefined });
  try {
    const page = await browser.newPage();
    await page.route(url + '/__thumb_bake', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>LOAD OUT thumbnail bake</title>' }));
    await page.goto(url + '/__thumb_bake');
    const images = await page.evaluate(async () => {
      const { renderEquipmentThumbnails } = await import('/scripts/equipment-thumbnails-browser.ts');
      const { EQUIPMENT } = await import('/src/game/equipment.ts');
      const results = renderEquipmentThumbnails();
      if (Object.keys(results).length !== EQUIPMENT.length) throw new Error('WebGL thumbnail render did not finish');
      return results;
    });
    const dir = new URL('../src/render/equipment-thumbs/', import.meta.url);
    await mkdir(dir, { recursive: true });
    for (const [id, data] of Object.entries(images)) {
      const prefix = 'data:image/png;base64,';
      if (!/^[a-z0-9_]+$/.test(id) || !data.startsWith(prefix)) throw new Error('Invalid thumbnail: ' + id);
      await writeFile(new URL(id + '.png', dir), Buffer.from(data.slice(prefix.length), 'base64'));
    }
    console.log(`Baked ${Object.keys(images).length} thumbnails.`);
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
