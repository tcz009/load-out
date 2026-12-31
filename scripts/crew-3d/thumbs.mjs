// Everybody's thumbs up, close up from three sides and once from the waist, one sheet for each person.
//   node thumbs.mjs OUT_FOLDER [name...]     (REST=1: the same hand hanging at the side)
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)), need = createRequire(root + 'package.json'), { chromium } = need('@playwright/test'), { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const [out, ...only] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const names = 'maya terry lee colin dj rigger rosa jake sam medic sound'.split(' ').filter((n) => !only.length || only.includes(n)), dir = 'public/assets/models/crew';
const server = await createServer({ root, configFile: false, cacheDir: out + '/.vite', logLevel: 'error', server: { port: 4199, host: '127.0.0.1', hmr: false, watch: null }, define: { __APP_VERSION__: '"x"', __APP_BUILD_ID__: '"x"' } }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const name of names) {
    const file = process.env.GLB ?? `/${dir.slice(7)}/${readdirSync(root + dir).find((f) => f.startsWith(name + '-'))}`, page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.log(name, 'ERR', String(e).slice(0, 300)));
    await page.goto(`http://127.0.0.1:4199/scripts/crew-3d/viewer.html?glb=${file}`); await page.waitForFunction(() => window.V, null, { timeout: 90000 });
    const got = await page.evaluate((rest) => {
      const V = window.V, { T, skin, camera, renderer, scene } = V, w = 460, h = 460, c = document.createElement('canvas'); c.width = w * 4; c.height = h; const g = c.getContext('2d'); renderer.setPixelRatio(1); renderer.setSize(w, h); camera.aspect = 1;
      scene.traverse((o) => { if (o.isDirectionalLight) { Object.assign(o.shadow.camera, { left: -1, right: 1, top: 2.2, bottom: -1 }); o.shadow.camera.updateProjectionMatrix(); o.shadow.normalBias = 0.004; } });
      skin.thumbsUp = rest ? 0 : 1; V.act('stand', 1); V.actor.root.updateWorldMatrix(true, true); const at = skin.fist('R', new T.Vector3()); at.y += 0.02;
      const pictures = [[0, 5, 1.05, rest ? new T.Vector3(0, 0.95, 0) : new T.Vector3(-0.08, 1.38, 0.1)], [0, 5, 0.27, at], [-60, 10, 0.27, at], [70, 15, 0.27, at]];
      pictures.forEach(([yaw, pitch, tall, look], i) => { camera.fov = 24; const d = tall / 2 / Math.tan((camera.fov * Math.PI) / 360), r = (yaw * Math.PI) / 180, q = (pitch * Math.PI) / 180; camera.near = 0.02; camera.updateProjectionMatrix(); camera.position.set(look.x + Math.sin(r) * Math.cos(q) * d, look.y + Math.sin(q) * d, look.z + Math.cos(r) * Math.cos(q) * d); camera.lookAt(look); V.draw(); g.drawImage(renderer.domElement, i * w, 0); });
      return { url: c.toDataURL('image/jpeg', 0.92), wrist: skin.wrist('R') };
    }, !!process.env.REST); writeFileSync(`${out}/${name}.jpg`, Buffer.from(got.url.split(',')[1], 'base64')); console.log(name, 'wrist bent', (got.wrist * 57.3).toFixed(0)); await page.close();
  }
} finally { await browser.close(); await server.close(); }
