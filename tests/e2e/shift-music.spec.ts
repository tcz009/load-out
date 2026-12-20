import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test('menu and loading mixes switch, loop and duck under audible Gaffer speech', async ({ page }) => {
  await boot(page);
  const cue = () => page.evaluate(() => {
    const audio = (window as any).__loadout.audio;
    const source = audio.musicSource;
    return { name: audio.playingMusicCue, seconds: source?.buffer.duration, loop: source?.loop, end: source?.loopEnd };
  });
  await page.locator('[data-action="open-next"]').click();
  await expect.poll(cue).toMatchObject({ name: 'menu', loop: true });
  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(cue, { timeout: 12_000 }).toMatchObject({ name: 'bay', loop: true });
  const mix = await cue();
  expect(mix.seconds).toBeGreaterThan(41);
  expect(mix.seconds).toBeLessThan(43);
  expect(mix.end).toBeGreaterThan(41);

  // Trigger again through a real trusted click to guarantee an audible test on
  // Safari and exercise the same app path as an in-game Gaffer cue.
  await page.evaluate(() => {
    const app = (window as any).__loadout;
    const btn = document.createElement('button');
    btn.textContent = 'Play Gaffer cue';
    btn.style.cssText = 'position:fixed;top:50%;left:8px;z-index:10000;';
    btn.addEventListener('click', () => app.say('start', { force: true }));
    document.body.append(btn);
  });
  await page.getByRole('button', { name: 'Play Gaffer cue' }).click();
  const mixGain = () => page.evaluate(() => {
    const { audio, voice } = (window as any).__loadout;
    return { speaking: audio.voiceActive, playing: !voice.audio.paused, gain: audio.musicGain.gain.value };
  });
  await expect.poll(mixGain, { timeout: 10_000 }).toMatchObject({ speaking: true, playing: true });
  await expect.poll(async () => (await mixGain()).gain).toBeLessThan(.085);
  await expect.poll(async () => (await mixGain()).speaking, { timeout: 15_000 }).toBe(false);
  await expect.poll(async () => (await mixGain()).gain).toBeGreaterThan(.14);

  await page.keyboard.press('Escape');
  await page.locator('[data-action="pause-home"]').click();
  await expect.poll(cue).toMatchObject({ name: 'menu', loop: true });
});

test('missing bay mix falls back to the recorded title theme', async ({ page }) => {
  await page.addInitScript(() => {
    const native = window.fetch.bind(window);
    window.fetch = (input, init) => String(input).includes('loading-mix')
      ? Promise.reject(new Error('missing bay clip')) : native(input, init);
  });
  await boot(page);
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.audio.playingMusicCue)).toBe('menu');
});
