// Cable Crew's two people in the real job, front and side, at normal speed: five seconds of each thing they do with their hands. node cable-hands.mjs OUTDIR
// BARE=1 leaves out the back's reach, to see what it changes; SPEED=4 sets the crew speed.
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'), { chromium } = need('@playwright/test'), { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out] = process.argv.slice(2), bare = !!process.env.BARE; mkdirSync(out, { recursive: true });
const server = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4194, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); page.setDefaultTimeout(90000); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.addInitScript((speed) => {
    localStorage.setItem('loadout.crew-speed.v1', speed);
    const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); let t = null, queue = [];
    window.requestAnimationFrame = (f) => (t === null ? raf(f) : queue.push(f)); performance.now = () => t ?? now(); window.__hold = () => { t = now(); }; window.__step = (ms) => { t += ms; const q = queue; queue = []; for (const f of q) f(t); };
  }, process.env.SPEED ?? '1');
  await page.goto('http://127.0.0.1:4194/'); await page.waitForFunction(() => window.__loadoutReady === true);
  if (bare) await page.evaluate(async () => { const { CrewSkin } = await import('/src/render/crew-skin.ts'); CrewSkin.prototype.follow = () => {}; });
  await page.evaluate(async () => { const { CableShift } = await import('/src/cable/cable-shift.ts'), was = CableShift.prototype.frame; CableShift.prototype.frame = function (dt) { window.S = this; return was.call(this, dt); }; });
  await (await server.ssrLoadModule('/tests/e2e/helpers.ts')).openWorkshopJob(page, 'open-cable-crew'); await page.waitForSelector('.cable-run[data-rendered="true"]'); await page.locator('[data-sl=start]').click(); await page.waitForSelector('.cable-run[data-mode="push"]'); await page.waitForTimeout(1500);
  await page.locator('[data-pt=crew-whole]').first().click(); await page.evaluate(() => window.__hold()); await page.waitForTimeout(300);
  const { done, time, seen } = await page.evaluate(() => {
    const S = window.S, W = 480, H = 480, COLS = 4, ROWS = 6, done = {}, seen = {}, { renderer, scene, camera } = S; let time = 0;
    const shoot = (what, who) => {
      const s = (done[what] ??= { k: 0, sheet: Object.assign(document.createElement('canvas'), { width: W * COLS, height: H * ROWS }) }), ctx = s.sheet.getContext('2d'), x = (s.k % COLS) * W, y = Math.floor(s.k / COLS) * H, c = renderer.domElement, p = who.root.position, h = who.root.rotation.y;
      const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov, camera.aspect]; camera.fov = 40; camera.aspect = c.width / c.height; camera.updateProjectionMatrix();
      for (const [n, yaw] of [h + 0.75, h + Math.PI / 2].entries()) {
        camera.position.set(p.x + Math.sin(yaw) * 3.4, 1.7, p.z + Math.cos(yaw) * 3.4); camera.lookAt(p.x + Math.sin(h) * 0.35, 0.85, p.z + Math.cos(h) * 0.35); camera.updateMatrixWorld(true); renderer.render(scene, camera);
        const q = Math.min(c.width, c.height * 0.5); ctx.drawImage(c, (c.width - q) / 2, (c.height - q * 2) / 2, q, q * 2, x + (n * W) / 2, y, W / 2, H);
      }
      ctx.fillStyle = '#fff'; ctx.font = '700 20px sans-serif'; ctx.fillText(time.toFixed(1) + ' s', x + 6, y + 22); s.k++;
      camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.fov = keep[2]; camera.aspect = keep[3]; camera.updateProjectionMatrix();
    };
    for (let n = 0; n < 60 * 300; n++) {
      window.__step(1000 / 60); time += 1 / 60; const j = S.job, m = j.mate, on = { ['me-' + j.mode]: S.cast.player, ['mate-' + (m.piece >= 0 ? 'carry' : m.job)]: S.cast.mate };
      // The first five seconds of each move, five pictures a second.
      for (const [what, who] of Object.entries(on)) { if (/walk|idle|wait|none/.test(what) || what === 'me-') continue; seen[what] = (seen[what] ?? 0) + 1; if (seen[what] <= 288 && seen[what] % 12 === 1) shoot(what, who); }
      if (j.s.phase === 'result') break;
    }
    return { done: Object.fromEntries(Object.entries(done).map(([k, s]) => [k, s.sheet.toDataURL('image/jpeg', 0.85)])), time, seen };
  });
  for (const [k, d] of Object.entries(done)) writeFileSync(`${out}/${k}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  console.log('seconds', time.toFixed(1), JSON.stringify(seen));
} finally { await browser.close(); await server.close(); }
