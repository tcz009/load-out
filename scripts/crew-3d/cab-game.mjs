// The driver's hands in the real Pit Team job, from the cab, on a phone. node cab-game.mjs OUTDIR upright|sideways [night] [before=COMMIT] [orbit=PIXELS]
// `before` plays the same job with that commit's hands, for pictures side by side. `night` turns the sun and sky down: no forklift job is dark enough of its own accord.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'); const { chromium } = need('@playwright/test'); const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out, way, ...rest] = process.argv.slice(2), night = rest.includes('night'), before = rest.find((x) => x.startsWith('before='))?.slice(7), size = way === 'sideways' ? { width: 844, height: 390 } : { width: 390, height: 844 }; mkdirSync(out, { recursive: true });
const parts = ['src/plant/driver-arm.ts', 'src/plant/driver-arm-data.ts', 'src/plant/f25-seated-operator.ts', 'src/plant/f25-cab-controls.ts', 'src/barrier/truck-forklift.ts', 'src/plant/forklift-motion.ts'];
const old = { name: 'old-hands', enforce: 'pre', load(id) { const f = before && parts.find((p) => id.split('?')[0].endsWith(p)); return f ? execFileSync('git', ['-C', root, 'show', `${before}:${f}`], { maxBuffer: 1e8 }).toString() : null; } };
const dark = { name: 'dark-yard', enforce: 'pre', transform(code, id) { return night && /pit-team-shift\.ts/.test(id) ? code.replace('HemisphereLight(0xdce9f7,0x9a957f,2)', 'HemisphereLight(0x8fa6d8,0x1c2030,.4)').replace('DirectionalLight(0xfff1d9,2.5)', 'DirectionalLight(0xa9c0ff,.7)').replaceAll('venue.sky', '0x0d1626') : null; } };
const server = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', plugins: [old, dark], server: { port: 4196, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: size, deviceScaleFactor: 2, serviceWorkers: 'block' }); page.on('pageerror', (e) => console.log('ERR', e.message));
const ORBIT = +(rest.find((x) => x.startsWith('orbit='))?.slice(6) ?? 290);
const tag = [before ? 'before' : 'after', way, night ? 'night' : 'day'].join('-');
const op = (f, arg) => page.waitForFunction(`(${f})(JSON.parse(document.querySelector('.pit-team').dataset.operator),${JSON.stringify(arg ?? null)})`, null, { timeout: 20000 });
try {
  await page.goto('http://127.0.0.1:4196/'); await page.waitForFunction(() => window.__loadoutReady === true, null, { timeout: 60000 });
  await page.locator('[data-action="nav-workshop"]').first().click(); await page.locator('#screen-workshop [data-action="workshop-group"][data-group="site"]').click(); await page.locator('#screen-workshop [data-action="open-barrier-shift"]').click();
  await page.locator('[data-logistics-job="pit-stillage"]').click(); await page.waitForSelector('.pit-team[data-driving="true"][data-rendered="true"]', { timeout: 60000 });
  // From outside, close in on the driver, going back. Not until the lorry has parked, or it drives between.
  await page.waitForSelector('.pit-team[data-truck="parked"],.pit-team[data-truck="ready"]', { timeout: 120000 });
  const x = size.width * 0.92, y = size.height * 0.43; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - ORBIT, y - 40, { steps: 15 }); await page.mouse.up(); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120); await page.waitForTimeout(700);
  const shoot = (n) => page.screenshot({ path: `${out}/${tag}-${n}.jpg`, type: 'jpeg', quality: 90 }); await shoot('7-outside'); await page.keyboard.down('s'); await page.waitForTimeout(1100); await shoot('8-reversing'); await page.keyboard.up('s'); await page.waitForTimeout(900);
  await page.locator('.pit-team [data-pt=view]').click(); await op('(o)=>!o.headVisible&&Math.abs(o.wheel)<.05'); await page.waitForTimeout(1200);
  const snap = (n) => page.screenshot({ path: `${out}/${tag}-${n}.jpg`, type: 'jpeg', quality: 90 }); await snap('1-straight');
  await page.keyboard.down('a'); await op('(o)=>Math.abs(o.wheel)>.68'); await page.waitForTimeout(400); await snap('2-left'); await page.keyboard.up('a');
  await page.keyboard.down('d'); await page.waitForTimeout(500); await op('(o)=>Math.abs(o.wheel)>.68'); await page.waitForTimeout(400); await snap('3-right'); await page.keyboard.up('d'); await op('(o)=>Math.abs(o.wheel)<.05');
  for (const [key, n] of [['r', '4-lift'], ['t', '5-tilt'], ['z', '6-shift']]) { await page.keyboard.down(key); await op('(o)=>o.reach>.99'); await page.waitForTimeout(150); await snap(n); await page.keyboard.up(key); await op('(o)=>o.reach<.003'); }
  await page.keyboard.down('s'); await page.waitForTimeout(900); await snap('9-cab-reversing'); await page.keyboard.up('s'); await page.waitForTimeout(500);
  const pace = await page.evaluate(() => new Promise((ok) => { const t = []; let was = performance.now(); const go = (now) => { t.push(now - was); was = now; t.length < 240 ? requestAnimationFrame(go) : ok(t.slice(5).sort((a, b) => a - b)); }; requestAnimationFrame(go); }));
  console.log(tag, 'frames a second', (1000 / (pace.reduce((a, b) => a + b, 0) / pace.length)).toFixed(1), 'slow one in a hundred', pace[Math.floor(pace.length * 0.99)].toFixed(1), 'ms');
} catch (e) { await page.screenshot({ path: `${out}/${tag}-stuck.jpg`, type: 'jpeg' }); throw e; } finally { await browser.close(); await server.close(); }
