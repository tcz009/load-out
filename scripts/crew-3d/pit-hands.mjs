// Terry and Jake with one pit barrier in the real job, front and side, at normal speed. node pit-hands.mjs OUTDIR
// BARE=1 leaves out the back's reach, to see what it changes; CARRY=1 films the walk between, every 0.2 s; SPEED=4 sets the crew speed. The clock is ours, so no frame is missed however slow the Mac is: sheets show every 0.1 s of the pick up, the put down, the walk round and the leaf.
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'), { chromium } = need('@playwright/test'), { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out] = process.argv.slice(2), bare = !!process.env.BARE, carry = !!process.env.CARRY; mkdirSync(out, { recursive: true });
const server = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4193, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); page.setDefaultTimeout(90000); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.addInitScript((speed) => {
    localStorage.setItem('loadout.crew-speed.v1', speed);
    localStorage.setItem('loadout.barrier-logistics.v1.pit-stillage', JSON.stringify({ crew: true, mistakes: 0, turn: 0, kind: null, active: null, phase: 'build', placed: [], installed: [], bolts: 4, handover: false }));
    const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); let t = null, queue = [];
    window.requestAnimationFrame = (f) => (t === null ? raf(f) : queue.push(f)); performance.now = () => t ?? now(); window.__hold = () => { t = now(); }; window.__step = (ms) => { t += ms; const q = queue; queue = []; for (const f of q) f(t); };
  }, process.env.SPEED ?? '1');
  await page.goto('http://127.0.0.1:4193/'); await page.waitForFunction(() => window.__loadoutReady === true);
  if (bare) await page.evaluate(async () => { const { CrewSkin } = await import('/src/render/crew-skin.ts'); CrewSkin.prototype.follow = () => {}; });
  await page.evaluate(async () => { const { PitTeamShift } = await import('/src/barrier/pit-team-shift.ts'), was = PitTeamShift.prototype.frame; PitTeamShift.prototype.frame = function (dt) { window.S = this; return was.call(this, dt); }; });
  await (await server.ssrLoadModule('/tests/e2e/helpers.ts')).openWorkshopJob(page, 'open-barrier-shift'); await page.locator('[data-logistics-job="pit-stillage"]').click(); await page.waitForSelector('.pit-team[data-rendered="true"][data-busy="false"]'); await page.waitForTimeout(1500);
  const pace = await page.evaluate(() => new Promise((ok) => { const t = []; let was = performance.now(); const go = (n) => { t.push(n - was); was = n; t.length < 200 ? requestAnimationFrame(go) : ok(t.slice(5).sort((a, b) => a - b)); }; requestAnimationFrame(go); }));
  console.log('frames a second', (1000 / (pace.reduce((a, b) => a + b) / pace.length)).toFixed(1), 'slow one in a hundred', pace[Math.floor(pace.length * 0.99)].toFixed(1), 'ms');
  await page.locator('.pt-actions [data-pt=fit]').first().click(); await page.evaluate(() => window.__hold()); await page.waitForTimeout(300);
  const sheets = await page.evaluate((carry) => {
    const S = window.S, W = 480, H = 480, COLS = 4, ROWS = 4, done = []; let sheet = null, ctx, k = 0, time = 0, leaf = 0, busy = 0, went = false; const { renderer, scene, camera } = S;
    const flush = () => { if (sheet && k) done.push(sheet.toDataURL('image/jpeg', 0.86)); sheet = null; k = 0; };
    const shoot = (at, yaws) => {
      if (!sheet) { sheet = document.createElement('canvas'); sheet.width = W * COLS; sheet.height = H * ROWS; ctx = sheet.getContext('2d'); }
      const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov, camera.aspect], x = (k % COLS) * W, y = Math.floor(k / COLS) * H, c = renderer.domElement;
      camera.fov = 40; camera.aspect = c.width / c.height; camera.updateProjectionMatrix();
      for (const [n, yaw] of yaws.entries()) {
        camera.position.set(at.x + Math.sin(yaw) * 3.4, 2, at.z + Math.cos(yaw) * 3.4); camera.lookAt(at.x, 0.72, at.z); camera.updateMatrixWorld(true); renderer.render(scene, camera);
        const s = Math.min(c.width, c.height * 0.5); ctx.drawImage(c, (c.width - s) / 2, (c.height - s * 2) / 2, s, s * 2, x + (n * W) / 2, y, W / 2, H);
      }
      ctx.fillStyle = '#fff'; ctx.font = '700 20px sans-serif'; ctx.fillText(time.toFixed(1) + ' s', x + 6, y + 22);
      camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.fov = keep[2]; camera.aspect = keep[3]; camera.updateProjectionMatrix(); if (++k === COLS * ROWS) flush();
    };
    for (let n = 0; n < 60 * 70; n++) {
      window.__step(1000 / 60); time += 1 / 60; if (n > 60 && S.root.dataset.busy === 'false') { if (++busy > 20) break; } else busy = 0;
      const up = S.fold.root.visible, at = up ? S.fold.root.position : S.carried.position, low = S.carried.visible && at.y < 0.715; if (up) leaf++; if (S.carried.visible && !low) went = true;
      if (carry ? n % 12 === 0 && S.carried.visible && !low && !up : n % 6 === 0 && (up || low)) shoot(at, carry ? [S.carried.rotation.y + 0.4, S.carried.rotation.y + 1.9] : went ? [0.35, 1.75] : [Math.PI + 0.5, Math.PI - 0.5]);
    }
    flush(); return { done, time, leaf, went };
  }, carry);
  sheets.done.forEach((d, i) => writeFileSync(`${out}/pit-${String(i).padStart(2, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')));
  console.log('sheets', sheets.done.length, 'seconds', sheets.time.toFixed(1), 'leaf frames', sheets.leaf, 'lifted', sheets.went);
} finally { await browser.close(); await server.close(); }
