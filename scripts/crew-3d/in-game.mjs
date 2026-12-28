// A crew model in the real job, at phone size and normal speed. node in-game.mjs OUTDIR
// Jim is stood beside them by this script only; the game itself does not put him there.
import { mkdirSync, writeFileSync } from 'node:fs'; import { openCarPark } from './job.mjs';
const out = process.argv[2]; mkdirSync(out, { recursive: true }); const { page, close } = await openCarPark(out + '/.vite-game');
const shot = async (name) => { await page.screenshot({ path: `${out}/game-${name}.jpg`, type: 'jpeg', quality: 88 }); };
const shift = page.locator('.car-park-shift'), idle = () => page.waitForFunction(() => { const d = document.querySelector('.car-park-shift')?.dataset; return d && (d.lastCollision || d.busy === 'false'); }, null, { timeout: 90000 });
const click = (id) => shift.locator(`[data-cp-action="${id}"]`).click(), step = async (id) => { await click(id); await page.waitForTimeout(300); await idle(); };
try {
  await page.waitForTimeout(1500);
  console.log('worn', await page.evaluate(() => { return !!window.S.terry; })); await shot('start');
  await page.evaluate(() => { const c = window.S.renderer.domElement, r = window.R = new MediaRecorder(c.captureStream(30), { mimeType: MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01F') ? 'video/mp4;codecs=avc1.42E01F' : 'video/webm', videoBitsPerSecond: 3e6 }); window.B = []; r.ondataavailable = (e) => window.B.push(e.data); r.start(500); });
  await step('open-cage'); await click('take-cones'); await page.waitForTimeout(1600); await shot('take-cones'); await idle(); await shot('holding');
  await click('place:C1'); await page.waitForTimeout(1300); await shot('carrying'); await page.waitForFunction(() => window.S.placing?.u > .8); await shot('placing'); await idle();
  for (const c of ['C2', 'C3', 'C4']) await step('place:' + c);
  await step('take-bollard'); await click('place:B1'); await page.waitForTimeout(1300); await shot('bollard'); await idle();
  const film = await page.evaluate(async () => { await new Promise((f) => { window.R.onstop = f; window.R.stop(); }); const b = new Blob(window.B, { type: window.R.mimeType }); window.B = []; const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return [b.type, btoa(s)]; });
  writeFileSync(`${out}/game.${film[0].includes('mp4') ? 'mp4' : 'webm'}`, Buffer.from(film[1], 'base64'));
  // Jim to the right of them as the camera sees it, both turned to the camera.
  await page.evaluate(async () => { const { SiteJim } = await import('/src/render/site-jim.ts'), S = window.S, a = S.site.actors[0].root, yaw = Math.atan2(4.2, 7.1); a.rotation.y = yaw; S.focus.set(a.position.x + .55, 0, a.position.z - .3);
    const jim = new SiteJim(S.scene, { kit: { id: 'x', hiVis: '#ef7d1a', hat: '#ffffff' }, x: a.position.x + 1.1, y: 0, z: a.position.z - .65, reducedMotion: false, voice: () => ({ event: null, currentTime: 0, duration: 0, playing: false, amplitude: 0, caption: '' }) }); window.J = jim.rig.root; let t = 0; const u = S.update.bind(S); S.plainUpdate = u; S.update = (dt, raw) => { jim.update(dt, t += dt, S.camera); u(dt, raw); }; });
  await page.waitForTimeout(3500); await shot('beside-jim');
  await page.evaluate(() => { const S = window.S; S.realRender = S.renderer.render; S.renderer.render = function (s, c) { const t = S.focus.clone(); c.position.set(t.x + 1.35, 1.75, t.z + 2.3); t.y = 1.25; c.lookAt(t); c.fov = 58; c.updateProjectionMatrix(); S.realRender.call(this, s, c); }; }); await page.waitForTimeout(300); await shot('beside-jim-near');
  await page.evaluate(() => { const S = window.S; S.renderer.render = S.realRender; S.worn = S.terry; S.terry = null; S.site.actors[0].wear(null); }); await page.waitForTimeout(300); await shot('beside-jim-old');
  // The cost of one frame, finished on the graphics chip, with Jim out of the way.
  await page.evaluate(() => { const S = window.S; S.update = S.plainUpdate; window.J.visible = false; });
  const cdp = await page.context().newCDPSession(page);
  for (const slow of [1, 4]) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow }); for (const round of [1, 2]) for (const who of ['old', 'new']) console.log('frame', slow + 'x', round, who, JSON.stringify(await page.evaluate((who) => {
    const S = window.S, a = S.site.actors[0], gl = S.renderer.getContext(), px = new Uint8Array(4), cpu = [], all = []; S.terry = who === 'new' ? S.worn : null; a.wear(who === 'new' ? S.worn.root : null);
    for (let i = 0; i < 90; i++) { a.pose(i * .15, true, .05, 1, 1.2, { hands: [S.focus.clone().set(-.12, 1.2, .42), S.focus.clone().set(.12, 1.2, .42)] }); const t = performance.now(); S.update(1 / 60); const m = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 20) { cpu.push(m - t); all.push(performance.now() - t); } }
    const mid = (l) => +l.sort((x, y) => x - y)[l.length >> 1].toFixed(2); return { cpu: mid(cpu), whole: mid(all), calls: S.renderer.info.render.calls, triangles: S.renderer.info.render.triangles }; }, who))); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await shift.locator('[data-cp=view]').click(); await page.waitForTimeout(1500); await shot('yard');
} finally { await close(); }
