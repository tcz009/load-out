// Cuts the driver's gripping hands and forearms for the cab out of a finished crew model. node cab-hands.mjs GLB_URL OUTDIR [write]
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'); const { chromium } = need('@playwright/test'); const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const out = process.argv[2], list = process.argv.slice(3); mkdirSync(out, { recursive: true });
const server = await createServer({ root, configFile: false, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4198, host: '127.0.0.1', hmr: false, watch: null }, define: { __APP_VERSION__: '"x"', __APP_BUILD_ID__: '"x"' } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: +(process.env.WIDE ?? 1200), height: +(process.env.TALL ?? 500) }, deviceScaleFactor: 2 }); page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text()));
try {
  for (const glb of list) {
    await page.goto(`http://127.0.0.1:4198/scripts/crew-3d/${process.env.PAGE ?? "cab-hands"}.html?glb=${glb}`); await page.waitForFunction(() => window.H, null, { timeout: 60000 });
    const name = glb.split('/').pop().split('-')[0]; await page.screenshot({ path: `${out}/${name}.png` }); console.log(name, await page.evaluate(() => window.H.info));
    await page.evaluate(() => window.H.close()); await page.screenshot({ path: `${out}/${name}-close.png` }); if (process.env.WRITE) writeFileSync(process.env.WRITE, await page.evaluate(() => window.H.code()));
  }
} finally { await browser.close(); await server.close(); }
