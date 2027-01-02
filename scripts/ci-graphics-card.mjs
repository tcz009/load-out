// Names what draws WebGL in the browser the tests will use, and fails when it is software.
import { chromium, webkit } from 'playwright';
const safari = process.argv[2] === 'iphone-webkit';
const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  const card = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'no WebGL2'; const info = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); });
  console.log('Draws with:', card);
  if (!/apple|metal/i.test(card) || /swiftshader|software/i.test(card)) { console.error('Not the graphics card'); process.exitCode = 1; }
} finally { await browser.close(); }
