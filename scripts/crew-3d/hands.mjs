// Everybody's right hand in every hold, close up from three sides: the old way above, the new way below, with how far each finger's skin is from the thing (minus is through it).
//   node hands.mjs OUT_FOLDER [name...]     (PX=300: size of one picture; FOUR=1: the DJ without the extra finger)
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'), { chromium } = need('@playwright/test'), { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out, ...only] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const names = 'jim terry maya lee sam dj rosa rigger colin jake medic sound'.split(' ').filter((n) => !only.length || only.includes(n)), px = Number(process.env.PX ?? 300);
const file = (n) => { const dir = `assets/models/${n === 'jim' ? 'gaffer' : 'crew'}`; return `/${dir}/${readdirSync(`${root}public/${dir}`).find((f) => f.startsWith(n === 'jim' ? 'jim-v3-mobile-' : n + '-') && f.endsWith('.glb'))}`; };
const server = await createServer({ root, configFile: false, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4199, host: '127.0.0.1', hmr: false, watch: null }, define: { __APP_VERSION__: '"x"', __APP_BUILD_ID__: '"x"' } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const name of names) {
    const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.log(name, 'error', e.message));
    await page.goto(`http://127.0.0.1:4199/scripts/crew-3d/hands.html?glb=${file(name)}${process.env.FOUR ? '&four' : ''}`); await page.waitForFunction(() => window.H, null, { timeout: 40000 });
    for (const [part, holds] of [['empty', 'relaxed thumb fist wave point flat edge panel'], ['held', 'bar tool lever knob radio mug pinch']]) {
      const got = await page.evaluate(([p, h]) => ({ ...window.H.sheet(p, h.split(' ')), size: window.H.size }), [px, holds]); writeFileSync(`${out}/${name}-${part}.jpg`, Buffer.from(got.url.split(',')[1], 'base64'));
      if (part === 'empty') console.log(name, JSON.stringify(got.size, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) : v))); for (const [k, v] of Object.entries(got.facts)) if (Object.keys(v).length) console.log(name, k, Object.entries(v).map(([f, d]) => `${f} ${d.join('/')}`).join('  '));
    } await page.close();
  }
} finally { await browser.close(); await server.close(); }
