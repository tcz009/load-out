// A crew person talking, as a film: close on the face, then at the job's own distance, both with sound.
//   node talk.mjs PERSON OUT.mp4 SOUND...
// The end of a SOUND's name (hello, start, well-done, careful, waiting, finish) also sets how the face acts it.
// PERSON is a name in CREW_SKINS. A SOUND called like its line in crew-voices.json (terry-hello.m4a) knows its words; any other is written "file.m4a=The words said."
import { execFileSync } from 'node:child_process'; import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { basename, dirname, extname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { openCarPark } from './job.mjs';
const here = dirname(fileURLToPath(import.meta.url)), [person, target, ...sounds] = process.argv.slice(2), out = resolve(target), RATE = 24000, FPS = 30, work = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'crew-talk-')), stem = out.slice(0, -extname(out).length);
if (!sounds.length) throw new Error('node talk.mjs PERSON OUT.mp4 SOUND...');
mkdirSync(dirname(out), { recursive: true }); mkdirSync(join(work, 'frames'));
const known = JSON.parse(readFileSync(join(here, '../../src/game/audio-data/crew-voices.json'), 'utf8'));
const lines = sounds.map((s, i) => {
  const cut = existsSync(s) ? -1 : s.indexOf('='), file = cut < 0 ? s : s.slice(0, cut), words = cut < 0 ? known[basename(s, extname(s))]?.words : s.slice(cut + 1); if (!words) throw new Error(`Say what is said in it: "${file}=The words."`);
  const wav = join(work, `${i}.wav`); execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, wav]); const b = readFileSync(wav); return { words, mood: basename(file, extname(file)).replace(/^[a-z]+-/, ''), pcm: b.subarray(b.indexOf('data') + 8) };
});
// One sound track: a breath, the lines, and the same again for the wide shot.
const quiet = (s) => Buffer.alloc(Math.round(s * RATE) * 2), take = [quiet(0.5), ...lines.flatMap((l) => [l.pcm, quiet(0.35)]), quiet(0.3)]; let at = 0.5; for (const l of lines) { l.at = at; at += l.pcm.length / 2 / RATE + 0.35; } const shot = Buffer.concat(take), length = shot.length / 2 / RATE, all = Buffer.concat([shot, shot]);
const head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + all.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(all.length, 40); writeFileSync(join(work, 'all.wav'), Buffer.concat([head, all]));
const { page, close } = await openCarPark(join(work, 'vite'));
try {
  const plan = await page.evaluate(async ([person, lines, RATE]) => {
    const [{ CrewSkin, loadCrewSkin }, { CrewTalk, MOODS }, { planSpeech }, { alignSpeech }] = await Promise.all(['/src/render/crew-skin.ts', '/src/render/crew-talk.ts', '/src/render/gaffer-speech.ts', '/src/render/speech-align.ts'].map((u) => import(u)));
    const S = window.S, a = S.site.actors[0]; S.crew.dispose(); const template = await loadCrewSkin(person); if (!template) throw new Error('No model for ' + person); const skin = new CrewSkin(a, template), talk = new CrewTalk(skin), faceAt = (a.root.updateWorldMatrix(true, true), skin.root.getObjectByName('head').matrixWorld.elements[13]) + 0.12;
    S.crew = { update: (d) => skin.update(d), dispose: () => skin.dispose() }; const run = S.update.bind(S), draw = S.renderer.render; S.update = () => {}; let shown = false, close = true, time = 0, level = 0, said = null;
    S.renderer.setPixelRatio(2); S.renderer.setSize(390, 844, false); S.camera.aspect = 390 / 844; a.root.rotation.y = Math.atan2(4.2, 7.1); S.focus.set(a.root.position.x, 0, a.root.position.z);
    S.renderer.render = function (s, c) { if (!shown) return; if (close) { const p = a.root.position, y = a.root.rotation.y + 0.14, d = 1.32, h = faceAt; c.position.set(p.x + Math.sin(y) * d, h, p.z + Math.cos(y) * d); c.lookAt(p.x + 0.0, h, p.z); c.fov = 30; c.updateProjectionMatrix(); } draw.call(this, s, c); };
    const voices = lines.map((l) => { const b = Uint8Array.from(atob(l.pcm), (c) => c.charCodeAt(0)), pcm = Float32Array.from(new Int16Array(b.buffer), (v) => v / 32768); return { at: l.at, mood: l.mood in MOODS ? l.mood : null, pcm, plan: alignSpeech(planSpeech(l.words, pcm.length / RATE), pcm, RATE) }; });
    const step = () => { time += 1 / 60; const v = voices.find((v) => time >= v.at && time < v.at + v.plan.duration), t = v ? time - v.at : 0; if ((v ?? null) !== said) { said = v ?? null; if (v) talk.say(v.plan); else talk.stop(); } const near = voices.find((v) => time >= v.at - 0.18 && time < v.at + v.plan.duration + 0.15); talk.feel(near?.mood ?? null);
      // Loudness as the game's audio engine measures it.
      let raw = 0; if (v) { const e = Math.round(t * RATE), f = Math.max(0, e - 512); for (let i = f; i < e; i++) raw += v.pcm[i] ** 2; raw = Math.min(1, Math.sqrt(raw / Math.max(1, e - f)) * 3); } level += (raw - level) * (raw >= level ? 0.65 : 0.25); talk.update(1 / 60, t, level); run(1 / 60); };
    window.film = { begin(near) { close = near; shown = false; time = -4; for (let i = 0; i < 240; i++) step(); time = 0; }, frame() { shown = false; step(); shown = true; step(); return [S.renderer.domElement.toDataURL('image/jpeg', 0.93).split(',')[1], +skin.mouth.open.toFixed(3)]; } };
    return voices.map((v) => v.plan.segments.map((s) => [s.start + v.at, s.end + v.at, s.phoneme || s.text || '-', s.viseme, s.kind]));
  }, [person, lines.map((l) => ({ ...l, pcm: l.pcm.toString('base64') })), RATE]);
  const count = Math.round(length * FPS), mouths = []; let n = 0; const name = (i) => join(work, 'frames', String(i).padStart(5, '0') + '.jpg');
  for (const near of [true, false]) { await page.evaluate((near) => window.film.begin(near), near); for (let i = 0; i < count; i++) { const [jpg, open] = await page.evaluate(() => window.film.frame()); writeFileSync(name(n++), Buffer.from(jpg, 'base64')); if (near) mouths.push(open); } }
  // Every mouth shape in order, to check by eye, and whether the lips really met.
  const cells = plan.flat().filter((s) => s[4] !== 'pause' && s[4] !== 'gap').map((s) => ({ label: `${s[2]} ${s[0].toFixed(2)}`, frame: Math.min(count - 1, Math.round(((s[0] + s[1]) / 2) * FPS) - 1), shut: s[3] === 'M', from: s[0], to: s[1] }));
  for (const c of cells.filter((c) => c.shut)) console.log('lips', c.label, 'open in the middle of the sound', mouths[c.frame]);
  const sheet = await page.evaluate(async (cells) => { const w = 260, h = 300, cols = 8, c = document.createElement('canvas'); c.width = w * cols; c.height = h * Math.ceil(cells.length / cols); const g = c.getContext('2d'); g.font = '700 22px system-ui'; for (const [i, k] of cells.entries()) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + k.jpg; await im.decode(); const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(im, 130, 560, 520, 600, x, y, w, h); g.fillStyle = k.shut ? '#c00' : '#000'; g.fillText(k.label, x + 8, y + 24); } return c.toDataURL('image/jpeg', 0.88).split(',')[1]; }, cells.map((c) => ({ ...c, jpg: readFileSync(name(c.frame)).toString('base64') })));
  writeFileSync(stem + '-mouths.jpg', Buffer.from(sheet, 'base64')); writeFileSync(stem + '-close.jpg', readFileSync(name(Math.round((lines[0].at + 0.45) * FPS)))); writeFileSync(stem + '-wide.jpg', readFileSync(name(count + Math.round((lines[0].at + 0.45) * FPS))));
} finally { await close(); }
const tool = join(here, 'film.swift'), app = join(work, 'film'); execFileSync('swiftc', ['-O', '-suppress-warnings', tool, '-o', app]); const film = join(work, 'film.mp4'); console.log(execFileSync(app, [join(work, 'frames'), String(FPS), join(work, 'all.wav'), film]).toString().trim(), copyFileSync(film, out) ?? '', (statSync(out).size / 1e6).toFixed(1) + ' MB', out); rmSync(work, { recursive: true });
