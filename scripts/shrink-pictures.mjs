/**
 * Small copies of the game's pictures. No download, no outside service: the
 * encoder is the Chrome already on this Mac.
 *
 *   npm run pictures:shrink           make what is missing or out of date
 *   npm run pictures:check            fail if anything is missing, old or far too big
 *
 * Pictures: every PNG under public/assets and src/render/equipment-thumbs is the
 * original and is never changed. A WebP is written beside it and the game asks
 * for that one (src/assets/small-picture.ts).
 * Models: PNG textures inside a GLB are repacked as lossless WebP, and only when
 * every pixel comes back exactly the same. The file keeps its name.
 * Never touched: app icons and share pictures (public/icons), Jim and the crew.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const RECORD = 'scripts/small-pictures.json';
const PICTURE_DIRS = ['public/assets', 'src/render/equipment-thumbs'];
/** Byte for byte as approved: people, the locked riverside kit, and kits whose fingerprints are written down. */
const LOCKED_MODELS = /^public\/assets\/(?:models\/(?:crew|gaffer)\/|(?:prolight|red-can|recycling-cage|site-service)-kit\/|site-service\/|blueprint-kit\/models\/foh-lighting-desk\.glb|festival-kit\/models\/(?:v3-light-outdoor-longthrow|power-generator-trailer)\.glb)/;
/** The company's own artwork gets a little more. */
const BRAND = /(?:cockney-entertainment-led-wall|cockney-entertainment-gold)\.png$/;
const QUALITY = 0.9, BRAND_QUALITY = 0.95;
/** Longest side. Nothing in the game is drawn larger on a phone at 3x. */
const MAX_SIDE = 1280, MAX_TEXTURE_SIDE = 1024;
const MAX_BYTES = 200 * 1024;
/** A PNG texture this small inside a model is not worth a repack. */
const TEXTURE_FLOOR = 4096;

const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`])).sort();
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 8);
const read = (path) => readFileSync(join(ROOT, path));
const small = (png) => png.replace(/\.png$/, '.webp');
export const originals = () => PICTURE_DIRS.flatMap(walk).filter((f) => f.endsWith('.png'));
export const models = () => walk('public/assets').filter((f) => f.endsWith('.glb') && !LOCKED_MODELS.test(f));

function pngSize(b) { return b.toString('latin1', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; }
export function webpSize(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return null;
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return null;
}

/** Pull a GLB apart: its JSON, its binary block and any chunk after that. */
export function openGlb(d) {
  const n = d.readUInt32LE(12), json = JSON.parse(d.toString('utf8', 20, 20 + n)), at = 20 + n;
  if (at >= d.length) return { json, bin: Buffer.alloc(0), rest: Buffer.alloc(0) };
  const len = d.readUInt32LE(at);
  return { json, bin: d.subarray(at + 8, at + 8 + len), rest: d.subarray(at + 8 + len) };
}
const viewBytes = (g, i) => { const v = g.json.bufferViews[i]; return g.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); };
export const pngTextures = (g) => (g.json.images ?? []).map((image, i) => ({ image, i }))
  .filter(({ image }) => image.mimeType === 'image/png' && image.bufferView !== undefined)
  .map(({ i, image }) => ({ i, bytes: viewBytes(g, image.bufferView) }));

/** Put the smaller textures in. Everything else is copied exactly as it was. */
export function repack(g, swaps) {
  const json = structuredClone(g.json), parts = [], byView = new Map(), copied = new Map();
  for (const [i, bytes] of swaps) byView.set(json.images[i].bufferView, bytes);
  let at = 0;
  json.bufferViews.forEach((v, i) => {
    const bytes = byView.get(i) ?? viewBytes(g, i), key = `${v.byteOffset ?? 0}:${v.byteLength}`;
    if (!byView.has(i) && copied.has(key)) { v.byteOffset = copied.get(key); return; }
    const pad = (4 - (at % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; }
    if (!byView.has(i)) copied.set(key, at);
    v.byteOffset = at; v.byteLength = bytes.length; parts.push(bytes); at += bytes.length;
  });
  for (const i of swaps.keys()) json.images[i].mimeType = 'image/webp';
  for (const t of json.textures ?? []) if (swaps.has(t.source)) {
    t.extensions = { ...t.extensions, EXT_texture_webp: { source: t.source } }; delete t.source;
  }
  for (const list of ['extensionsUsed', 'extensionsRequired']) json[list] = [...new Set([...(json[list] ?? []), 'EXT_texture_webp'])];
  json.buffers[0].byteLength = at;
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), b = pad(Buffer.concat(parts), 0);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + b.length + g.rest.length, 8);
  head.writeUInt32LE(j.length, 12); head.write('JSON', 16, 'latin1'); mid.writeUInt32LE(b.length, 0); mid.write('BIN\0', 4, 'latin1');
  return Buffer.concat([head, j, mid, b, g.rest]);
}

const record = () => (existsSync(join(ROOT, RECORD)) ? JSON.parse(readFileSync(join(ROOT, RECORD), 'utf8')) : { pictures: {}, exactTextures: {} });

export function check() {
  const bad = [], kept = record();
  for (const png of originals()) {
    const bytes = read(png), size = pngSize(bytes), copy = small(png);
    if (Math.max(...(size ?? [0])) > MAX_SIDE) bad.push(`${png} is ${size.join(' x ')}. Nothing is shown over ${MAX_SIDE} across: make it smaller.`);
    if (!existsSync(join(ROOT, copy))) { bad.push(`${png} has no small copy.`); continue; }
    if (kept.pictures[png] !== sha(bytes)) bad.push(`${png} was redrawn after its small copy was made.`);
    const made = read(copy);
    if (String(webpSize(made)) !== String(size)) bad.push(`${copy} is not the same shape as its original.`);
  }
  for (const file of PICTURE_DIRS.flatMap(walk).filter((f) => f.endsWith('.webp'))) {
    const b = read(file), size = webpSize(b);
    if (Math.max(...(size ?? [0])) > MAX_SIDE) bad.push(`${file} is ${size.join(' x ')}: make it smaller.`);
    if (b.length > MAX_BYTES) bad.push(`${file} is ${Math.round(b.length / 1024)} KB, over the ${MAX_BYTES / 1024} KB limit.`);
  }
  for (const glb of models()) for (const { i, bytes } of pngTextures(openGlb(read(glb)))) {
    const size = pngSize(bytes);
    if (size && Math.max(...size) > MAX_TEXTURE_SIDE) bad.push(`${glb} has a ${size.join(' x ')} picture inside: ${MAX_TEXTURE_SIDE} is the most.`);
    if (bytes.length >= TEXTURE_FLOOR && kept.exactTextures[glb] !== sha(read(glb))) bad.push(`${glb} has an unpacked PNG inside (picture ${i}, ${Math.round(bytes.length / 1024)} KB).`);
  }
  return bad;
}

async function shrink() {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ channel: process.env.LOADOUT_BAKE_BROWSER ?? 'chrome' }), page = await browser.newPage();
  // Returns the small file and whether every pixel survived. quality 1 is lossless in Chrome.
  const encode = async (png, quality) => {
    const [data, same] = await page.evaluate(async ([src, q]) => {
      const open = async (blob) => {
        const b = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(b, 0, 0); return { c, px: x.getImageData(0, 0, b.width, b.height).data };
      };
      // The canvas holds colour times see-through, so a half see-through pixel can shift.
      // A WebGL texture does not, and it is how the game reads them: "exact" means exact.
      const raw = async (blob) => {
        const b = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const gl = (window.shrinkGl ??= new OffscreenCanvas(1, 1).getContext('webgl2')), out = new Uint8Array(b.width * b.height * 4);
        const t = gl.createTexture(), f = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.readPixels(0, 0, b.width, b.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
        if (gl.getError() || !out.some(Boolean)) throw new Error('Could not read the picture back');
        gl.deleteFramebuffer(f); gl.deleteTexture(t); b.close(); return out;
      };
      const blob = await (await fetch(src)).blob(), made = await (await open(blob)).c.convertToBlob({ type: 'image/webp', quality: q });
      let equal = q === 1;
      if (equal) { const a = await raw(blob), b = await raw(made); equal = a.length === b.length && a.every((v, i) => v === b[i]); }
      const bytes = new Uint8Array(await made.arrayBuffer()); let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return [btoa(s), equal];
    }, [`data:image/png;base64,${png.toString('base64')}`, quality]);
    return { bytes: Buffer.from(data, 'base64'), same };
  };
  const kept = record(), next = { pictures: {}, exactTextures: {} }, sum = { made: 0, was: 0, now: 0, models: 0, mWas: 0, mNow: 0 };
  try {
    for (const png of originals()) {
      const bytes = read(png), id = sha(bytes); next.pictures[png] = id;
      if (kept.pictures[png] === id && existsSync(join(ROOT, small(png)))) continue;
      const exact = await encode(bytes, 1), lossy = await encode(bytes, BRAND.test(png) ? BRAND_QUALITY : QUALITY);
      const best = exact.bytes.length <= lossy.bytes.length ? exact : lossy;
      writeFileSync(join(ROOT, small(png)), best.bytes); sum.made++; sum.was += bytes.length; sum.now += best.bytes.length;
    }
    for (const glb of models()) {
      const file = read(glb), id = sha(file), g = openGlb(file), found = pngTextures(g).filter((t) => t.bytes.length >= TEXTURE_FLOOR);
      if (!found.length) continue;
      if (kept.exactTextures[glb] === id) { next.exactTextures[glb] = id; continue; }
      const swaps = new Map(), views = (g.json.images ?? []).map((m) => m.bufferView);
      for (const { i, bytes } of found) {
        if (views.filter((v) => v === views[i]).length > 1) continue;
        const made = await encode(bytes, 1); if (made.same && made.bytes.length < bytes.length) swaps.set(i, made.bytes);
      }
      const out = swaps.size ? repack(g, swaps) : file;
      if (swaps.size) { writeFileSync(join(ROOT, glb), out); sum.models++; sum.mWas += file.length; sum.mNow += out.length; }
      // Whatever is left cannot be packed exactly; remember that so the check passes.
      if (swaps.size < found.length) next.exactTextures[glb] = sha(out);
    }
  } finally { await browser.close(); }
  writeFileSync(join(ROOT, RECORD), `${JSON.stringify(next, null, 1)}\n`);
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(`${sum.made} pictures: ${kb(sum.was)} to ${kb(sum.now)}. ${sum.models} models: ${kb(sum.mWas)} to ${kb(sum.mNow)}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) await shrink();
  const bad = check();
  if (bad.length) { console.error(`${bad.length} picture problem(s):\n - ${bad.join('\n - ')}\nRun: npm run pictures:shrink`); process.exit(1); }
  console.log(`Picture check passed: ${originals().length} pictures have a small copy, ${models().length} models checked.`);
}
