/** The game itself on this Mac, at phone size, standing in Car Park Open. window.S is the job. */
import { readdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
export async function openCarPark(cacheDir, port = 4198, before = async () => {}) {
  const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'), { chromium } = need('@playwright/test'), { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
  const server = await createServer({ root, cacheDir, logLevel: 'error', server: { port, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), close = async () => { await browser.close(); await server.close(); };
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); page.setDefaultTimeout(60000); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
    // AS=jake puts a new person, who has no job yet, on Terry's figure, so cones.mjs and heard.mjs can try them before they are in a job.
    if (process.env.AS) { const as = readdirSync(root + 'public/assets/models/crew').find((f) => f.startsWith(process.env.AS + '-')); if (!as) throw new Error('No model for ' + process.env.AS); await page.route(/models\/crew\/terry-/, (r) => r.continue({ url: r.request().url().replace(/terry-[0-9a-f]+\.glb/, as) })); }
    await before(page); await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.__loadoutReady === true, null, { timeout: 90000 });
    await page.locator('[data-action="nav-workshop"]').first().click(); const job = page.locator('#screen-workshop [data-action="open-car-park"]');
    if (!await job.isVisible()) { const group = await page.evaluate(async () => (await import('/src/ui/workshop-menu.ts')).groupForAction('open-car-park')); await page.locator(`#screen-workshop [data-action="workshop-group"][data-group="${group}"]`).click(); }
    await job.click(); await page.locator('.car-park-shift').waitFor(); await page.waitForFunction(() => window.S = window.__loadout.carParkShift);
    return { page, close };
  } catch (e) { await close(); throw e; }
}
