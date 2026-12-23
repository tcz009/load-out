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
  await boot(page);
  await page.locator('[data-action="nav-settings"]').click();
  await page.locator('[data-action="set-quality"][data-quality="low"]').click();
  // Capture the visible media and check the held driving input inside the
  // page itself, rather than racing a five-second real-time clip through slow
  // external browser protocol round trips.
  await page.evaluate(() => {
    const start = () => {
      const e = document.querySelector<HTMLElement>('[data-testid="gaffer-cinematic"][data-kind="intro"][data-state="playing"]');
      if (!e || (window as any).__gafferIntroObserved) return;
      const caption = e.querySelector<HTMLElement>('[data-testid="gaffer-cinematic-caption"]')!;
      const skip = e.querySelector<HTMLButtonElement>('[data-testid="gaffer-cinematic-skip"]')!;
      const a = caption.getBoundingClientRect();
      const b = skip.getBoundingClientRect();
      const video = e.querySelector('video')!;
      (window as any).__gafferIntroObserved = { ...e.dataset, caption: caption.textContent,
        canvas: !!e.querySelector('canvas'), muted: video.muted, width: video.videoWidth,
        separate: a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left };
      // Dispatch the same keyboard event path used by the driver controls.
      const ff = (window as any).__loadout.forklift;
      const before = ff.fork.x;
      const key = (type: string) => document.body.dispatchEvent(new KeyboardEvent(type, { key: 'w', code: 'KeyW', bubbles: true }));
      key('keydown');
      const deadline = performance.now() + 4000;
      const wait = () => {
        if (ff.fork.x !== before && e.isConnected) {
          const atSkip = ff.fork.x;
          skip.click();
          const after = () => {
            if (ff.fork.x > atSkip || performance.now() >= deadline) {
              key('keyup');
              (window as any).__gafferIntroDrive = { movedDuring: true, movedAfter: ff.fork.x > atSkip, removed: !e.isConnected };
            } else requestAnimationFrame(after);
          };
          requestAnimationFrame(after);
        } else if (performance.now() >= deadline || !e.isConnected) {
          key('keyup');
          (window as any).__gafferIntroDrive = { movedDuring: false, movedAfter: false, removed: !e.isConnected };
        } else requestAnimationFrame(wait);
      };
      requestAnimationFrame(wait);
    };
    new MutationObserver(start).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-state']});
  });
  await openFirstForklift(page);
  await expect.poll(() => page.evaluate(() => (window as any).__gafferIntroObserved), {timeout: 20000}).toMatchObject({
    kind: 'intro', clip: 'gaffer_forklift_intro', medium: 'video',
    caption: "Right, you're on the forks. Nice and easy, yeah?", canvas: false, muted: true, separate: true
  });
  expect(await page.evaluate(() => (window as any).__gafferIntroObserved.width)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => (window as any).__gafferIntroDrive), {timeout: 20000}).toEqual({
    movedDuring: true, movedAfter: true, removed: true
  });
  await expect(layer(page)).toHaveCount(0);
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
  await boot(page);
  await page.locator('[data-action="nav-settings"]').click();
  // This is a media/dispatch regression, not a stress test of a ten-piece load.
  // Use the first tutorial-free career load and the supported low-quality setting.
  await page.locator('[data-action="set-quality"][data-quality="low"]').click();
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(1));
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
        muted: e.querySelector('video')?.muted, canvas: !!e.querySelector('canvas'),
      };
    };
    new MutationObserver(record).observe(document.body, {subtree:true,childList:true,attributes:true,attributeFilter:['data-state','data-clip']});
  });
  await page.locator('[data-action="send"]').click();
  await expect(layer(page)).toBeVisible({timeout: 20_000});
  await expect.poll(() => page.evaluate(() => (window as any).__observedDispatch), {timeout: 20_000})
    .toEqual({clip:'gaffer_dispatch_signal', medium:'video', caption:'Straps on. Lovely. Send it.', resultVisible:false, muted:true, canvas:false});
  await layer(page).waitFor({ state: 'detached', timeout: 10_000 });
  await expect(page.locator('.result-modal')).toBeVisible({ timeout: 12_000 });
  expect(legacy).toEqual([]); expect(errors).toEqual([]);
});

test('Subtitles Off hides the actual forklift cinematic caption without removing Skip', async ({page}) => {
  await boot(page);
  await page.locator('[data-action="nav-settings"]').click();
  await page.locator('label.switch-row').filter({has:page.locator('input[data-setting="subtitles"]')}).click({timeout:8000});
  await expect(page.locator('input[data-setting="subtitles"]')).not.toBeChecked();
  await page.locator('[data-action="set-quality"][data-quality="low"]').click();
  await page.evaluate(() => {
    const observe = () => {
      const e = document.querySelector<HTMLElement>('[data-testid="gaffer-cinematic"][data-state="playing"]');
      if (!e || (window as any).__captionOffObserved) return;
      const caption = e.querySelector<HTMLElement>('.gc-caption')!;
      const skip = e.querySelector<HTMLButtonElement>('[data-testid="gaffer-cinematic-skip"]')!;
      (window as any).__captionOffObserved = {
        hidden: getComputedStyle(caption).display === 'none',
        skip: skip.getBoundingClientRect().width > 0,
        medium: e.dataset.medium,
      };
      skip.click();
    };
    new MutationObserver(observe).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});
  });
  await openFirstForklift(page);
  await expect.poll(() => page.evaluate(() => (window as any).__captionOffObserved), {timeout:20000}).toMatchObject({hidden:true,skip:true});
  await expect(layer(page)).toHaveCount(0);
});
