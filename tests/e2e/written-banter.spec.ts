import { test, expect } from '@playwright/test';
import { boot } from './helpers';
import { PHONE_BANTER, PHONE_BANTER_EVENT } from '../../src/game/written-banter';

test('rare spoken phone joke uses compact comms without a second voice', async ({ page }) => {
  const requested = new Set<string>();
  page.on('response', res => {if(res.ok())requested.add(res.url());});
  await boot(page);
  // Open an ordinary career shift beyond the tutorial by using the existing
  // QA progress hook. The actual shift enters through its normal UI.
  await page.evaluate(() => (window as any).__loadout.debugSetProgress(2));
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
  // No joke before Jim has walked in and opened the shift, however long the machine takes to draw that.
  await page.waitForFunction(() => !['pending', 'entering'].includes((window as any).__loadout.getDebugState().jimEntry.phase), undefined, { timeout: 90_000, polling: 100 });
  await expect.poll(async () => page.evaluate(() => !(window as any).__loadout.getDebugState().audio.voiceBusy), {timeout:20_000}).toBe(true);
  // Control only the rare slot's random/time prerequisites to avoid waiting
  // several minutes. Production tickBanter renders the actual caption.
  const result = await page.evaluate(() => {
    const app = (window as any).__loadout;
    app.hideBubble();
    app.optionalHistory = ['banter.tea','banter.pen','banter.radio'].map(event => ({event,at:Date.now()-60000}));
    const schedule = app.banterSchedule;
    const random = Math.random;
    try {
      app.nextBanterAt = 0;
      app.lastOptionalEndedAt = 0;
      app.banterSchedule = () => null;
      Math.random = () => 0;
      app.tickBanter();
      const state = app.getDebugState().audio;
      return {busy:state.voiceBusy,visible:state.subtitleVisible,event:state.history.at(-1)};
    } finally {
      Math.random = random;
      app.banterSchedule = schedule;
    }
  });
  expect(result.busy).toBe(true);
  expect(result.visible).toBe(true);
  expect(result.event).toMatchObject({kind:'voice',id:PHONE_BANTER_EVENT});
  await expect(page.locator('#gaffer-bubble')).toBeHidden();
  await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('data-event', PHONE_BANTER_EVENT);
  await expect(page.locator('.audio-subtitle-text')).toHaveText(PHONE_BANTER);
  await expect.poll(()=>[...requested].some(url=>url.includes('/ops/'+PHONE_BANTER_EVENT+'.mp3')),{timeout:15000}).toBe(true);
  const fits = await page.locator('#gaffer-subtitle').evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  });
  expect(fits).toBe(true);
  if (process.env.LOADOUT_PROOF_DIR) await page.screenshot({path: process.env.LOADOUT_PROOF_DIR + '/jim-phone-banter.png'});
});
