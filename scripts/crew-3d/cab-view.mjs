// Pictures of the driver's hands on the wheel and levers. node cab-view.mjs OUTDIR [night] [noshadow] [seat close front right left truck move]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'); const { chromium } = need('@playwright/test'); const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const out = process.argv[2], rest = process.argv.slice(3), night = rest.includes('night'), shows = rest.filter((x) => !['night', 'noshadow'].includes(x)); mkdirSync(out, { recursive: true });
const server = await createServer({ root, configFile: false, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4197, host: '127.0.0.1', hmr: false, watch: null }, define: { __APP_VERSION__: '"x"', __APP_BUILD_ID__: '"x"' } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1560, height: 960 } }); page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text()));
try {
  await page.goto(`http://127.0.0.1:4197/scripts/crew-3d/cab-view.html?${night ? 'night&' : ''}${rest.includes('noshadow') ? 'noshadow' : ''}`); await page.waitForFunction(() => window.H, null, { timeout: 60000 });
  for (const s of shows.length ? shows : ['seat', 'close', 'front', 'right', 'left']) { const info = await page.evaluate((x) => window.H.draw(x), s); if (['seat', 'right', 'truck', 'move'].includes(s)) console.log(s + '\n' + info); await page.screenshot({ path: `${out}/${night ? 'night-' : ''}${s}.jpg`, type: 'jpeg', quality: 88 }); }
} finally { await browser.close(); await server.close(); }
