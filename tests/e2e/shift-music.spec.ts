import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test('menu and loading mixes switch, loop and duck under audible Gaffer speech', async ({ page }) => {
  await boot(page);
  const cue = () => page.evaluate(() => {
    const dbg = (window as any).__loadout.audio.getAudioDebugState().music;
    return {
      requested: dbg.requestedCue,
      playing: dbg.playingCue,
      source: dbg.source,
      track: dbg.actualTrack,
      loop: dbg.active && dbg.loopEnd > 0,
      end: dbg.loopEnd,
    };
  });
  await page.locator('[data-action="open-next"]').click();
  await expect.poll(cue, { timeout: 20_000 }).toMatchObject({ requested: 'menu', playing: 'menu', source: 'pack', loop: true });
  const menuMix = await cue();
  expect(menuMix.track).toContain('audio/packs/music/menu.m4a');
  expect(menuMix.end).toBeCloseTo(57.31, 1);

  await page.locator('[data-action="confirm-start"]').click();
  await expect.poll(cue, { timeout: 20_000 }).toMatchObject({ requested: 'loading', playing: 'loading', source: 'pack', loop: true });
  const mix = await cue();
  expect(mix.track).toContain('audio/packs/music/loading.m4a');
  expect(mix.end).toBeCloseTo(68.57, 1);

  expect(mix.end).toBeGreaterThan(68);

  // Request a real supplied Gaffer cue through the public engine API (after the
  // user clicks above have unlocked the context) and prove the shared speech duck.
  const delivery = await page.evaluate(() => (window as any).__loadout.audio.requestVoice(['banter.tea'], { force: true }));
  expect(delivery?.caption).toContain('Milk, two sugars');
  const mixGain = () => page.evaluate(() => {
    const dbg = (window as any).__loadout.audio.getAudioDebugState();
    return {
      speaking: dbg.speaking,
      voicePlaying: dbg.voice.playing,
      voiceActive: dbg.voiceActive,
      gain: dbg.gains.music,
      baseGain: dbg.gainsBase.music,
      ducked: dbg.music.ducked,
    };
  });
  await expect.poll(mixGain, { timeout: 10_000 }).toMatchObject({ speaking: true, voicePlaying: true, ducked: true });
  const ducked = await mixGain();
  // -9 dB duck: unducked music gain is master(1) × musicVolume(0.34); ducked ≈ 0.1206.
  expect(ducked.baseGain).toBeCloseTo(0.34, 2);
  expect(ducked.gain).toBeLessThan(ducked.baseGain * 0.45);
  await expect.poll(async () => (await mixGain()).speaking, { timeout: 20_000 }).toBe(false);
  await expect.poll(async () => (await mixGain()).gain, { timeout: 5_000 }).toBeGreaterThan(0.3);

  await page.keyboard.press('Escape');
  await page.locator('[data-action="pause-home"]').click();
  await expect.poll(cue, { timeout: 20_000 }).toMatchObject({ requested: 'menu', playing: 'menu', source: 'pack', loop: true });
});

test('missing pack loading mix falls back to the recorded legacy loading theme', async ({ page }) => {
  await page.addInitScript(() => {
    const native = window.fetch.bind(window);
    window.fetch = (input, init) => String(input).includes('audio/packs/music/loading')
      ? Promise.reject(new Error('missing pack loading clip')) : native(input, init);
  });
  await boot(page);
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  // The new pack is primary; when loading.m4a is unavailable the old loading mix is the fallback.
  await expect.poll(() => page.evaluate(() => {
    const dbg = (window as any).__loadout.audio.getAudioDebugState().music;
    return { requested: dbg.requestedCue, playing: dbg.playingCue, source: dbg.source, track: dbg.actualTrack };
  }), { timeout: 25_000 }).toMatchObject({ requested: 'loading', playing: 'loading', source: 'legacy' });
  const fallback = await page.evaluate(() => {
    const dbg = (window as any).__loadout.audio.getAudioDebugState().music;
    return { track: dbg.actualTrack, loopEnd: dbg.loopEnd, active: dbg.active };
  });
  expect(fallback.track).toContain('doors-horn-lovely-loading-mix');
  expect(fallback.loopEnd).toBeCloseTo(41.93, 1);
  expect(fallback.active).toBe(true);
});
