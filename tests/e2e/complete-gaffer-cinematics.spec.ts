import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { boot, solveByHints } from './helpers';

test.use({ serviceWorkers: 'block' });
const layer = (page: Page) => page.locator('[data-testid="gaffer-cinematic"]');

async function openFirstForklift(page: Page) {
  await openWorkshopJob(page,'open-forklift-frenzy');
  await page.locator('.ff-level[data-index="0"]').click();
}

test('Gaffer intro cinematic plays the new Gaffer reaction clip with Jim caption, leaves controls live, and skips once', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = []; const legacy: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => { if (request.url().includes('/audio/voice/')) legacy.push(request.url()); });
  await boot(page); await openFirstForklift(page);
  await layer(page).waitFor();
  await expect(layer(page)).toHaveAttribute('data-state', 'playing');
  const state = await page.evaluate(() => { const e = document.querySelector('[data-testid="gaffer-cinematic"]') as HTMLElement; return { ...e.dataset, caption: e.querySelector('[data-testid="gaffer-cinematic-caption"]')?.textContent }; });
  expect(state).toMatchObject({ kind: 'intro', clip: 'gaffer_forklift_intro', medium: 'video', caption: "Right, you're on the forks. Nice and easy, yeah?" });
  await expect(layer(page).locator('canvas')).toHaveCount(0);
  await expect(layer(page).locator('video')).toHaveJSProperty('muted', true);
  expect(await layer(page).locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  // The panel is non-modal: drive input still moves the forklift while it plays.
  const beforeX = await page.evaluate(() => (window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w');
  try {
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: 4_000, intervals: [50, 100, 200] }).not.toBe(beforeX);
  } finally { await page.keyboard.up('w'); }
  await expect(layer(page)).toHaveAttribute('data-state', 'playing');
  // Caption is inside the panel and never overlaps the Skip button.
  const a = await page.locator('[data-testid="gaffer-cinematic-caption"]').boundingBox();
  const b = await page.locator('[data-testid="gaffer-cinematic-skip"]').boundingBox();
  expect(a && b && (a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x)).toBe(true);
  // A held accelerator must also survive closing the non-modal clip.
  // Dispatch the actual Skip click synchronously with the measurement;
  // a slow renderer may otherwise consume the five-second clip in screenshots.
  await page.keyboard.down('w');
  try {
    const atSkip = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const button = document.querySelector<HTMLButtonElement>('[data-testid="gaffer-cinematic-skip"]');
      if (!button) throw new Error('Intro finished before Skip could be tested');
      const x = ff.fork.x;
      button.click();
      return x;
    });
    await expect(layer(page)).toHaveCount(0);
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: 5_000, intervals: [50, 100, 200] }).toBeGreaterThan(atSkip);
  } finally { await page.keyboard.up('w'); }
  // Retry/next entry in the same Forklift Frenzy visit does not replay the first-entry intro.
  await page.locator('[data-ff="hub"]').click();
  await page.locator('.ff-level[data-index="0"]').click();
  await page.waitForTimeout(900);
  await expect(layer(page)).toHaveCount(0);
  expect(legacy).toEqual([]); expect(errors).toEqual([]);
});

test('Gaffer dispatch cinematic follows a real valid Strap & Send with the Jim line and clears before result buttons', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = []; const legacy: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => { const u = request.url(); if (u.includes('/audio/voice/')) legacy.push(u); });
  // Hold the real reaction video response until after dispatch. This reproduces the
  // cold/slow-load race where the scene used to be removed after 1.88 seconds.
  let releaseModel!: () => void;
  const modelGate = new Promise<void>(resolve => { releaseModel = resolve; });
  await page.route(/gaffer-dispatch\.(mp4|webm)$/, async route => {
    await modelGate;
    await route.continue();
  });
  await boot(page);
  await page.locator('[data-action="nav-settings"]').click();
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(6));
  await page.locator('[data-action="nav-home"]').click();
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await solveByHints(page);
  await expect.poll(async () => (await page.evaluate(() => (window as any).__loadout.getDebugState().play)).send?.ok, { timeout: 20_000 }).toBe(true);
  // Observe actual visible playback and caption from inside the document.
  await page.evaluate(() => {
    const record = () => {
      const e = document.querySelector<HTMLElement>('[data-testid="gaffer-cinematic"][data-state="playing"][data-kind="dispatch"]');
      if (e) (window as any).__observedDispatch = {
        clip: e.dataset.clip, medium: e.dataset.medium, caption: e.querySelector('[data-testid="gaffer-cinematic-caption"]')?.textContent,
        resultVisible: !!document.querySelector('.result-modal'),
      };
    };
    new MutationObserver(record).observe(document.body, {subtree:true,childList:true,attributes:true,attributeFilter:['data-state','data-clip']});
  });
  await page.locator('[data-action="send"]').click();
  await expect(layer(page)).toBeVisible({timeout: 20_000});
  // The result must not open while the actual video is still loading.
  await page.waitForTimeout(2100);
  await expect(page.locator('.result-modal')).toHaveCount(0);
  releaseModel();
  await expect.poll(() => page.evaluate(() => (window as any).__observedDispatch), {timeout: 20_000})
    .toEqual({clip:'gaffer_dispatch_signal', medium:'video', caption:'Straps on. Lovely. Send it.', resultVisible:false});
  await expect(layer(page).locator('canvas')).toHaveCount(0);
  await expect(layer(page).locator('video')).toHaveJSProperty('muted', true);
  await expect.poll(() => layer(page).locator('video').evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 3000 }).toBeGreaterThan(0.5);
  await page.screenshot({path: 'test-results/gaffer-dispatch-'+test.info().project.name+'.png'});
  await layer(page).waitFor({ state: 'detached', timeout: 10_000 });
  await expect(page.locator('.result-modal')).toBeVisible({ timeout: 12_000 });
  expect(legacy).toEqual([]); expect(errors).toEqual([]);
});
