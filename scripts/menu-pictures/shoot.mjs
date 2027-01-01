/*
 * Every picture on the menus, taken from the running game. Run it again whenever the game's look changes:
 *
 *   node scripts/menu-pictures/shoot.mjs                  everything
 *   node scripts/menu-pictures/shoot.mjs jobs             the job cards only (or: crew, home)
 *   node scripts/menu-pictures/shoot.mjs cable-crew jim   just these
 *   node scripts/menu-pictures/shoot.mjs --turn MARK ...  a turn of about a minute: skips what was taken since the file
 *                                                         MARK was last touched, then stops; run it until it says done
 *   node scripts/menu-pictures/shoot.mjs --look DIR ...   whole uncropped views into DIR, to choose a crop from
 *
 * It needs Google Chrome and nothing else: it starts the game itself, writes the .webp files and leaves the rest alone.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), { chromium } = createRequire(import.meta.url)('playwright-core');
const PORT = 47394, GAME = `http://127.0.0.1:${PORT}/`;

/** A person: how far round the camera stands, how much of them it shows and at what height. */
const CREW = { jim: { tall: 0.8, y: 1.5, yaw: 10 }, terry: {}, jake: {}, rigger: { y: 1.43 }, maya: { y: 1.46 }, dj: { y: 1.4 }, colin: { y: 1.44 }, rosa: { y: 1.34 }, lee: { y: 1.53 }, sam: {}, medic: { y: 1.38 }, sound: {} };
const HOME = {
  lorry: ['lorry', { job: 'touring', place: 9, pieces: 9, azimuth: 1, elevation: 0.42, zoom: 0.74, left: 0.17, width: 1200, height: 750 }],
  jim: ['jim', { width: 700, height: 780, tea: true, at: 9, tall: 0.95, y: 1.35, yaw: 18, x: -0.03 }],
};
/**
 * The part of the job's own opening view that goes on its card: left, top and width, as parts of the whole view (the
 * card is 8 by 5). `press` gets through a menu to the job itself, `save` starts it part way, `wait` is how many seconds
 * to let it settle. `lorry` is for the loading jobs, which are drawn part loaded like the big picture on Home.
 */
const FIELD_DONE = { 'loadout.field-to-festival.v1': { step: 45, hardwareChecked: true } };
const JOBS = {
  'dispatch-picker': { lorry: { job: 'touring', pieces: 7 } },
  'lighting-rig': { lorry: { job: 'lighting', pieces: 7 } },
  'scenic-shift': { lorry: { job: 'scenic', pieces: 6 } },
  empties: { press: ['[data-em-action="start"]'], play: 'empties', box: [0.26, 0, 0.48] },
  // This one is a stock board, not a 3D place: the picture is the board itself.
  'advanced-rigging': { press: ['[data-contract-action="start"]'], play: 'board', board: '.cc-alloc-grid', phone: true, wait: 1 },
  'lamp-focus': { box: [0.15, 0.25, 0.6] },
  'roof-lamps': { box: [0.3, 0.25, 0.7] },
  telehandler: { box: [0.1, 0.15, 0.75] },
  'plant-drop': { box: [0, 0.2, 0.95] },
  'forklift-frenzy': { press: ['[data-ff="level"]'], box: [0.15, 0, 0.8] },
  'plant-yard': { press: ['text="Training" >> nth=1'] },
  'barrier-shift': { press: ['[data-job="mojo"]'], box: [0.24, 0.12, 0.6] },
  'toilet-compound': { box: [0, 0.2, 1] },
  'flooring-crew': { box: [0.15, 0.12, 0.65] },
  'chair-clear-up': { box: [0, 0.2, 0.72] },
  'rubbish-round': { box: [0, 0.12, 1] },
  'stadium-exterior': { box: [0.2, 0.02, 0.62] },
  'fizzy-pop-run': { box: [0, 0, 1] },
  'seating-crew': { press: ['text="Conference Call"'] },
  'car-park': { box: [0.42, 0.2, 0.56] },
  'site-access': { box: [0.2, 0, 0.6] },
  'power-crew': { box: [0.25, 0, 0.6] },
  'chippy-crew': { press: ['text="Pop-up Get-In"'] },
  'water-round': { box: [0.3, 0, 0.5] },
  'red-can-round': { box: [0.2, 0, 0.53] },
  'sort-cage-round': { box: [0.25, 0, 0.53] },
  'yellow-folding': { box: [0.05, 0, 0.53] },
  'signal-round': { box: [0.2, 0, 0.53] },
  'truss-hoists': { box: [0.15, 0.2, 0.65] },
  'first-rig': { box: [0.38, 0.3, 0.5] },
  'truss-master': { box: [0.3, 0.25, 0.45] },
  'rig-prep': { play: 'rigPrep', box: [0.24, 0.35, 0.52] },
  'cable-crew': { box: [0.14, 0.26, 0.6] },
  changeover: { box: [0.12, 0.25, 0.75] },
  followspot: { box: [0, 0.1, 1] },
  'patch-crew': { box: [0.11, 0.25, 0.34] },
  'show-control': { box: [0.2, 0, 0.6] },
  'led-technician': { box: [0.15, 0, 0.7] },
  'led-ground-stack': { box: [0.15, 0, 0.7] },
  'led-flown': { box: [0.15, 0, 0.7] },
  'stadium-pyro': { box: [0.25, 0.2, 0.75] },
  'nye-riverside': { save: { 'loadout-nye-riverside-v1': { version: 1, stage: 'midnight', done: [], cue: 1, byHand: 0, mistakes: 0 } }, wait: 10 },
  'field-to-festival': { save: FIELD_DONE, wait: 12 },
  'stadium-changeover': { box: [0, 0.2, 1] },
  'venue-takeover': { box: [0, 0.1, 1] },
  'nye-crew': { box: [0, 0, 1] },
  'drone-crew': { box: [0.1, 0.2, 0.9] },
  'pontoon-crew': { box: [0.1, 0.05, 0.9] },
  'vehicle-showroom': { box: [0.24, 0.25, 0.5] },
  'kit-showroom': { box: [0.1, 0.1, 0.8] },
  'main-stage-build': { all: true },
};

/** The first few moves of a job, played on its own buttons, so that the picture shows work and not an empty box. */
const PLAY = {
  async empties(page) {
    const moves = await page.evaluate(async () => (await import('/tests/fixtures/empties-solutions.ts')).EMPTIES_SOLUTIONS.backroom.slice(0, 8)), act = (a, id) => page.locator(`button[data-em-action="${a}"]${id ? `[data-id="${id}"]` : ''}`).click();
    await act('view'); for (const [kind, x, z, rot] of moves) { await act('select', kind); if (rot) await act('rotate'); await page.getByTestId(`empties-cell-${x}-${z}`).click(); await act('place'); } await act('view');
  },
  async rigPrep(page) { await untilDone(page, '[data-rp=pack]', 'data-packed', 6); },
  async board(page) {
    const kit = page.locator('[data-contract-action="select"]'), to = page.locator('[data-contract-action="assign"]');
    for (const [i, bin] of [[0, 0], [1, 0], [2, 1]]) { await kit.nth(i).click(); await to.nth(bin).click(); }
    await kit.last().click();
  },
};
/** Tries each button until the job's own count goes up, as many times as asked. */
async function untilDone(page, buttons, count, times) {
  const read = () => page.locator(`[${count}]`).first().getAttribute(count).then(Number);
  for (let n = await read(); n < times; n = await read()) {
    let moved = false;
    for (let i = 0, all = await page.locator(buttons).count(); i < all && !moved; i++) { await page.locator(buttons).nth(i).click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(120); moved = await read() > n; }
    if (!moved) return;
  }
}

const TURN = 30_000, JOB_LIMIT = 25_000, began = Date.now();
const args = process.argv.slice(2), mark = args[0] === '--turn' ? args.splice(0, 2)[1] : null, look = args[0] === '--look' ? args.splice(0, 2)[1] : null;
if (mark && !existsSync(mark)) writeFileSync(mark, '');
const taken = (name, kind) => { const f = `${root}public/assets/ui/${kind}/${name}.webp`; return Boolean(mark) && existsSync(f) && statSync(f).mtimeMs > statSync(mark).mtimeMs; };
const wanted = (name, kind) => (!args.length || args.includes(kind) || args.includes(name)) && !taken(name, kind);
const crew = Object.keys(CREW).filter((n) => wanted(n, 'crew')), home = Object.keys(HOME).filter((n) => wanted(n, 'home'));
const jobs = look ? args.filter((n) => !(n in CREW) && !(n in HOME)) : Object.keys(JOBS).filter((n) => wanted(n, 'jobs'));

const server = spawn(`${root}node_modules/.bin/vite`, ['--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
process.on('exit', () => server.kill('SIGTERM'));
server.on('exit', (code) => { if (code) { console.log(`Port ${PORT} is taken: no pictures, so that none come from another copy of the game.`); process.exit(1); } });
process.on('SIGTERM', () => process.exit(143));
for (let i = 0; i < 120; i++) { try { if ((await fetch(GAME)).ok) break; } catch { /* Not up yet. */ } await new Promise((r) => setTimeout(r, 250)); }
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let failed = 0, left = 0;
const missed = [], late = () => Boolean(mark) && Date.now() - began > TURN;
/** A job that has not been photographed in time is closed and named at the end; the rest carry on. */
const inTime = (context) => setTimeout(() => context.close().catch(() => {}), JOB_LIMIT);
const save = (dir, name, url) => {
  const to = look ?? `${root}public/assets/ui/${dir}`, bytes = Buffer.from(url.split(',')[1], 'base64'); mkdirSync(to, { recursive: true });
  writeFileSync(`${to}/${dir === 'home' && look ? 'home-' : ''}${name}.webp`, bytes); console.log(`${dir}/${name}`, `${Math.round(bytes.length / 1024)} KB`);
};

const lorries = jobs.filter((n) => JOBS[n]?.lorry);
if (crew.length || home.length || lorries.length) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 200)));
  await page.goto(`${GAME}scripts/menu-pictures/page.html`); await page.waitForFunction(() => window.P, null, { timeout: 60000 });
  const take = async (dir, name, fn, a) => { if (late()) { left++; return; } try { save(dir, name, await page.evaluate(([f, x]) => window.P[f](...x), [fn, a])); } catch (e) { failed++; console.log(dir, name, 'FAILED', String(e).slice(0, 200)); } };
  for (const n of crew) await take('crew', n, n === 'jim' ? 'jim' : 'person', n === 'jim' ? [CREW.jim] : [n, CREW[n]]);
  for (const n of home) await take('home', n, HOME[n][0], [HOME[n][1]]);
  for (const n of lorries) await take('jobs', n, 'lorry', [{ ...JOBS[n].lorry, azimuth: 1, elevation: 0.4, zoom: 0.62, half: true, width: 960, height: 600 }]);
  await page.close();
}
for (const name of jobs) {
  const { press = [], wait = 5, box = [0, 0, 1], all = false, save: saved = {}, lorry, play, board, phone } = JOBS[name] ?? {};
  if (lorry) continue;
  if (late()) { left++; continue; }
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 960, height: 640 }, deviceScaleFactor: phone ? 3 : 1.5, serviceWorkers: 'block', reducedMotion: play ? 'reduce' : 'no-preference' }), limit = inTime(context), page = await context.newPage();
  try {
    await page.goto(GAME); await page.waitForFunction(() => window.__loadoutReady === true, null, { timeout: 60000 });
    await page.evaluate((x) => { for (const [k, v] of Object.entries(x)) localStorage.setItem(k, JSON.stringify(v)); }, saved);
    // The last barrier job opens once the others are done, so this browser says they are.
    if (all) await page.evaluate(async () => {
      const m = { ...await import('/src/barrier/barrier-progression.ts'), ...await import('/src/barrier/barrier-career.ts') };
      localStorage.setItem(m.BARRIER_PROGRESS_KEY, JSON.stringify(m.BARRIER_MISSIONS.filter((x) => x.kind === 'compact').map((x) => x.id)));
      for (const x of m.BARRIER_MISSIONS) if (x.kind === 'logistics' || x.kind === 'artic') localStorage.setItem(`loadout.${x.kind === 'artic' ? 'artic-unload' : 'barrier-logistics'}.v1.${x.id}.complete`, 'true');
    });
    await page.evaluate((a) => { const b = document.createElement('button'); b.dataset.action = a; document.getElementById('screen-home').append(b); b.click(); b.remove(); }, `open-${name}`);
    await page.waitForTimeout(3000);
    for (const p of press) { await page.locator(p).first().click({ timeout: 15000 }); await page.waitForTimeout(1500); }
    if (play) await PLAY[play](page);
    if (!board) await page.waitForFunction(() => [...document.querySelectorAll('canvas')].some((x) => x.id !== 'game-canvas' && x.getBoundingClientRect().width > 200), null, { timeout: 14000 }).catch(() => {});
    await page.waitForTimeout(wait * 1000);
    if (look) await page.screenshot({ path: `${look}/${name}-ui.jpg`, type: 'jpeg', quality: 60 });
    if (board) { await page.locator(board).evaluate((e) => { e.id = 'shoot'; }); }
    // Only the job's own 3D view is left on the page for the photograph.
    const found = board || await page.evaluate(() => {
      const c = [...document.querySelectorAll('canvas')].filter((x) => x.id !== 'game-canvas' && x.getBoundingClientRect().width > 200).at(-1); if (!c) return false;
      const s = document.createElement('style'); s.textContent = 'body *{visibility:hidden!important}#shoot{visibility:visible!important;border-radius:0!important}'; document.head.append(s); c.id = 'shoot'; return true;
    });
    if (!found) throw Error('no 3D view on the page');
    const shot = `data:image/png;base64,${(await page.locator('#shoot').screenshot({ timeout: 20000 })).toString('base64')}`;
    save('jobs', name, await page.evaluate(async ([src, b, whole]) => {
      const i = new Image(); i.src = src; await i.decode(); const w = i.width * b[2], h = whole ? i.height : Math.min(i.height, w * 5 / 8), c = document.createElement('canvas');
      c.width = whole ? 960 : 480; c.height = whole ? Math.round(960 * i.height / i.width) : 300; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(i, i.width * b[0], whole ? 0 : Math.min(i.height * b[1], i.height - h), whole ? i.width : w, h, 0, 0, c.width, c.height); return c.toDataURL('image/webp', whole ? 0.8 : 0.84);
    }, [shot, look ? [0, 0, 1] : box, Boolean(look)]));
  } catch (e) { failed++; missed.push(name); console.log(name, 'FAILED', String(e).split('\n')[0].slice(0, 160)); }
  clearTimeout(limit); await context.close().catch(() => {});
}
await browser.close();
console.log(left ? `${left} left for the next turn` : 'done', missed.length ? `- no picture: ${missed.join(' ')}` : '');
process.exit(failed ? 1 : 0);
