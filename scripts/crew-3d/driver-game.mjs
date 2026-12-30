// The seated 3D driver in the real jobs, at phone size. node driver-game.mjs OUTDIR JOB upright|sideways [orbit=PIXELS]
// JOB: pit (Pit Team), ticket (forklift ticket), steel (the SteelShield lorry's own forklift), mats, pop. Prints frames a second and what the driver's model adds to the download.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'); const { chromium } = need('@playwright/test'); const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out, job, way, ...rest] = process.argv.slice(2), size = way === 'sideways' ? { width: 844, height: 390 } : { width: 390, height: 844 }, orbit = +(rest.find((x) => x.startsWith('orbit='))?.slice(6) ?? 290); mkdirSync(out, { recursive: true });
const server = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4196, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: size, deviceScaleFactor: 2, serviceWorkers: 'block' }); page.on('pageerror', (e) => console.log('ERR', e.message));
const got = {}; page.on('response', async (r) => { const m = /crew[^?]*?(\w+)[^/]*\.glb/.exec(r.url()); if (m) got[r.url().split('/').pop().split('?')[0]] = (await r.body().catch(() => [])).length; });
const shoot = (n) => page.screenshot({ path: `${out}/${job}-${way}-${n}.jpg`, type: 'jpeg', quality: 90 }), wait = (ms) => page.waitForTimeout(ms);
const workshop = async (action) => (await server.ssrLoadModule('/tests/e2e/helpers.ts')).openWorkshopJob(page, action);
let view = '[data-pt=view]';
if (job === 'steel') { await page.addInitScript(() => localStorage.setItem('loadout.steelshield.hands.v1', 'drive')); await (await server.ssrLoadModule('/tests/e2e/barrier-career-fixtures.ts')).seedBarrierPrerequisites(page, 'shield-stillage'); }
const open = {
  async pit() { await workshop('open-barrier-shift'); await page.locator('[data-logistics-job="pit-stillage"]').click(); await page.waitForSelector('.pit-team[data-driving="true"][data-rendered="true"]', { timeout: 60000 }); await page.waitForSelector('.pit-team[data-truck="parked"],.pit-team[data-truck="ready"]', { timeout: 120000 }); },
  async ticket() { await workshop('open-plant-yard'); await page.locator('.plant-yard [data-ticket="forklift"][data-plant-stage="practice"]').click(); await page.waitForSelector('.ticket-run[data-rendered="true"]', { timeout: 60000 }); await page.locator('.ticket-run [data-tr=start]').click(); view = '.ticket-run [data-pt=view]'; },
  async steel() { await workshop('open-barrier-shift'); await page.locator('.bc-hub [data-logistics-job="shield-stillage"]').click(); await page.waitForSelector('[data-lorry="parked"]', { timeout: 60000 }); await page.locator('.bl-console [data-bl=delivery][data-value=Rigid]').click(); await page.waitForSelector('[data-driving="true"]', { timeout: 60000 }); view = '.bl-wheel [data-pt=view]'; await page.keyboard.down('r'); await page.waitForSelector('[data-drive="work"]', { timeout: 20000 }); await page.keyboard.up('r'); await page.keyboard.down('s'); await wait(4500); await page.keyboard.up('s'); await wait(700); },
};
const hold = async (key, ms, name) => { await page.keyboard.down(key); await wait(ms); await shoot(name); await page.keyboard.up(key); await wait(700); };
try {
  await page.goto('http://127.0.0.1:4196/'); await page.waitForFunction(() => window.__loadoutReady === true, null, { timeout: 60000 }); await open[job](); await wait(1200);
  await shoot('0-start'); const x = size.width * 0.92, y = size.height * 0.43; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - orbit, y - 40, { steps: 15 }); await page.mouse.up(); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120); await wait(700);
  await shoot('1-outside'); await hold('w', 700, '2-driving'); await hold('r', 900, '3-lifting'); await hold('f', 900, '4-lowering'); await hold('s', 1100, '5-reversing');
  const pace = await page.evaluate(() => new Promise((ok) => { const t = []; let was = performance.now(); const go = (now) => { t.push(now - was); was = now; t.length < 240 ? requestAnimationFrame(go) : ok(t.slice(5).sort((a, b) => a - b)); }; requestAnimationFrame(go); }));
  await page.locator(view).first().click(); await wait(1200); await shoot('6-cab'); await hold('a', 800, '7-cab-left'); await hold('r', 700, '8-cab-lift'); await hold('z', 600, '9-cab-shift'); await hold('s', 1000, '10-cab-reversing');
  console.log(job, way, 'frames a second', (1000 / (pace.reduce((a, b) => a + b, 0) / pace.length)).toFixed(1), 'slow one in a hundred', pace[Math.floor(pace.length * 0.99)].toFixed(1), 'ms', JSON.stringify(got));
} catch (e) { await shoot('stuck'); throw e; } finally { await browser.close(); await server.close(); }
