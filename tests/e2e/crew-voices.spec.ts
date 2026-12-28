import { expect, test } from '@playwright/test';
import crewVoices from '../../src/game/audio-data/crew-voices.json' with { type: 'json' };
import { CREW_PLACES } from '../../src/game/crew-chat';
import { boot, openWorkshopJob } from './helpers';

test('Jim gives the job, then Terry has a word under their own name while Jim keeps still', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [], fetched: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => { if (request.url().includes('/audio/packs/crew/')) fetched.push(request.url()); });
  await boot(page);
  // Note every change of speaker as the player would see it.
  await page.evaluate(() => {
    const seen: unknown[] = []; (window as any).__speakers = seen; let last = '';
    setInterval(() => {
      const audio = (window as any).__loadout.audio, voice = audio.getVoiceState(), caption = document.querySelector<HTMLElement>('#gaffer-subtitle')!;
      const key = voice.active ? voice.currentEvent : '';
      if (key === last) return;
      last = key;
      if (key) seen.push({ speaker: voice.speaker, event: key, crew: caption.dataset.crew ?? null, text: caption.textContent, shown: caption.dataset.visible, jimTalks: audio.getVoicePlaybackState().playing });
    }, 40);
  });
  await openWorkshopJob(page, 'open-barrier-shift');
  await page.locator('.bc-hub [data-job="met"]').click();
  await expect(page.locator('.bc-shift')).toBeVisible();
  const id = CREW_PLACES.barrier.lines.begin, line = crewVoices[id];
  await expect.poll(() => page.evaluate(() => (window as any).__speakers.length), { timeout: 40_000 }).toBeGreaterThan(1);
  const [jim, terry] = await page.evaluate(() => (window as any).__speakers);
  expect(jim).toMatchObject({ speaker: 'gaffer', event: 'gaffer.barrier.met_intro', crew: null, jimTalks: true });
  expect(jim.text).toContain('THE GAFFER');
  expect(terry).toMatchObject({ speaker: 'terry', event: id, crew: 'terry', shown: 'true', jimTalks: false });
  expect(terry.text).toContain('TERRY · SITE CREW');
  expect(terry.text).toContain(line.words);
  // A recording is fetched only when it is played, and only if there is one.
  expect(fetched.every((url) => url.includes(`/${id}.m4a?v=`))).toBe(true);
  expect(fetched.length > 0).toBe(line.file !== null);
  expect(errors).toEqual([]);
});
