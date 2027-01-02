import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { applyPlacementHint, boot, solveByHints } from './helpers';

// Keep 404/corrupt routes deterministic: the PWA runtime cache can otherwise
// satisfy a fleet/audio request before page.route sees it.
test.use({ serviceWorkers: 'block' });

/**
 * Audio v1 — gameplay + settings wiring.
 *
 * These tests drive the real UI (real clicks / key presses) and read the audio
 * snapshot from `__loadout.getDebugState().audio` (which wraps the core
 * `getAudioDebugState()` plus subtitle/mouth/loop state). They are deliberately
 * targeted; the full release matrix lives in the other specs.
 */

type AudioSnapshot = {
  musicCue: string;
  playingMusicCue: string | null;
  musicSource: string | null;
  lastVoiceEvent: string | null;
  lastCaption: string;
  voiceBusy: boolean;
  voiceActive: boolean;
  subtitleVisible: boolean;
  subtitle: { enabled: boolean; visible: boolean; event: string | null; caption: string; speaker: string; audible: boolean };
  activeLoopIds: string[];
  saidCues: string[];
  castor: { active: boolean; moving: boolean; speed: number };
  banter: {
    mode: string;
    nextBanterAt: number;
    msUntilNextBanter: number;
    directorNextJokeAtMs: number | null;
    msUntilDirectorJoke: number | null;
    lastOptionalEndedAt: number;
    lastOptionalStartDeadline: number;
    recentOptional: string[];
    lastPool: string[];
    lastAttemptAt: number;
  };
  lastCueFallback: { event: string; caption: string; at: number } | null;
  lastCueRejection: { event: string; at: number; busy: boolean } | null;
  history: { kind: string; id: string; at: number }[];
  voiceHistory: { event: string; caption: string; at: number; seconds: number; }[];
  engine: any;
};

async function audioState(page: Page): Promise<AudioSnapshot> {
  return page.evaluate(() => (window as any).__loadout.getDebugState().audio);
}

async function setRange(page: Page, setting: string, percent: number): Promise<void> {
  await page.locator(`input[data-setting="${setting}"]`).evaluate((el, value) => {
    const input = el as HTMLInputElement;
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, percent);
}

/** Wait until the tutorial cue has finished and the single-voice lock is free. */
async function waitForVoiceIdle(page: Page, timeout = 15_000): Promise<void> {
  await expect
    .poll(async () => {
      const a = await audioState(page);
      return { busy: a.voiceBusy, active: a.engine.voice.active, subtitle: a.subtitleVisible };
    }, { timeout })
    .toEqual({ busy: false, active: false, subtitle: false });
}

async function startFirstCareerViaUi(page: Page): Promise<void> {
  await page.locator('[data-action="open-next"]').click();
  await expect(page.locator('#modal-root')).toBeVisible();
  await page.locator('[data-action="confirm-start"]').click();
  // Starting after "Save & go home" asks whether to replace the parked shift.
  const replace = page.locator('[data-action="replace-shift"]');
  if (await replace.isVisible().catch(() => false)) await replace.click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000, polling: 150 });
  // Jim says his opening line once he has walked to his mark, however long the machine takes to draw that.
  await page.waitForFunction(() => !['pending', 'entering'].includes((window as any).__loadout.getDebugState().jimEntry.phase), undefined, { timeout: 90_000, polling: 100 });
}

test.describe('Audio v1 — gameplay + settings integration', () => {
  test('settings: full mixer, banter select, subtitles and mute-all persist and silence every bus', async ({ page }) => {
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click();

    // Every mixer control from the brief is present.
    for (const setting of ['masterVolume', 'musicVolume', 'sfxVolume', 'ambienceVolume', 'voiceVolume']) {
      await expect(page.locator(`input[type="range"][data-setting="${setting}"]`)).toBeVisible();
    }
    await expect(page.locator('select[data-setting="banterFrequency"] option')).toHaveCount(4);
    await expect(page.locator('select[data-setting="banterFrequency"] option')).toHaveText(['Off', 'Quiet', 'Normal', 'Chatty']);
    for (const setting of ['subtitles', 'voiceEnabled', 'familyFriendly', 'haptics', 'muteAll']) {
      await expect(page.locator(`input[type="checkbox"][data-setting="${setting}"]`)).toHaveCount(1);
    }
    await expect(page.locator('.settings-card').first()).toContainText('UK Garage');
    await expect(page.locator('.settings-card').first()).toContainText('Funky Breaks');
    await expect(page.locator('.settings-card').first()).toContainText('Drum & Bass');

    // Change a slider, the banter select and mute-all.
    await setRange(page, 'musicVolume', 50);
    await expect(page.locator('output[data-output="musicVolume"]')).toHaveText('50%');
    await page.locator('select[data-setting="banterFrequency"]').selectOption('chatty');
    await expect(page.locator('#banter-frequency-hint')).toContainText('12 seconds');
    await page.locator('input[data-setting="subtitles"]').uncheck({ force: true });
    await page.locator('input[data-setting="muteAll"]').check({ force: true });
    await expect(page.locator('#mute-note')).toBeVisible();

    let a = await audioState(page);
    expect(a.engine.muted).toBe(true);
    expect(a.engine.gains.master).toBe(0);
    expect(a.engine.gains.music).toBe(0);
    expect(a.engine.gains.sfx).toBe(0);
    expect(a.engine.gains.ambience).toBe(0);
    expect(a.engine.gains.voice).toBe(0);
    // Mute-all must not touch the slider values.
    expect(a.engine.settings.musicVolume).toBeCloseTo(0.5, 5);
    expect(a.engine.settings.banterFrequency).toBe('chatty');
    expect(a.engine.settings.subtitles).toBe(false);
    expect(a.subtitle.enabled).toBe(false);

    // Reload: every change survives via loadout.save.v1.
    await page.reload();
    await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000, polling: 150 });
    await page.locator('[data-action="nav-settings"]').click();
    await expect(page.locator('input[data-setting="musicVolume"]')).toHaveValue('50');
    await expect(page.locator('select[data-setting="banterFrequency"]')).toHaveValue('chatty');
    await expect(page.locator('output[data-output="musicVolume"]')).toHaveText('50%');
    await expect(page.locator('input[data-setting="subtitles"]')).not.toBeChecked();
    await expect(page.locator('input[data-setting="muteAll"]')).toBeChecked();
    a = await audioState(page);
    expect(a.engine.settings).toMatchObject({ musicVolume: 0.5, banterFrequency: 'chatty', subtitles: false, muteAll: true });
    expect(a.engine.gains.master).toBe(0);

    // Unmute: sliders and gains come straight back.
    await page.locator('input[data-setting="muteAll"]').uncheck({ force: true });
    await expect(page.locator('#mute-note')).toBeHidden();
    await expect.poll(async () => (await audioState(page)).engine.gains.master).toBeCloseTo(1, 2);
    a = await audioState(page);
    expect(a.engine.muted).toBe(false);
    expect(a.engine.settings.musicVolume).toBeCloseTo(0.5, 5);
  });

  test('music follows menu → loading → timed → menu with the new pack cues and loops', async ({ page }) => {
    await boot(page);
    // A real click unlocks the audio context.
    await page.locator('[data-action="nav-settings"]').click();
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { requested: a.musicCue, playing: a.playingMusicCue, source: a.musicSource };
      }, { timeout: 20_000 })
      .toEqual({ requested: 'menu', playing: 'menu', source: 'pack' });
    let engine = (await audioState(page)).engine;
    expect(engine.music.actualTrack).toContain('menu.m4a');
    expect(engine.music.loopEnd).toBeCloseTo(57.31, 1);
    expect(engine.music.failures).toBe(0);

    // Standard career shift → Funky Breaks loading bed.
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { requested: a.musicCue, playing: a.playingMusicCue, source: a.musicSource };
      }, { timeout: 20_000 })
      .toEqual({ requested: 'loading', playing: 'loading', source: 'pack' });
    engine = (await audioState(page)).engine;
    expect(engine.music.actualTrack).toContain('loading.m4a');
    expect(engine.music.loopEnd).toBeCloseTo(68.57, 1);
    expect(engine.music.active).toBe(true);

    // Pause → home → menu bed comes back.
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-action="pause-home"]')).toBeVisible();
    await page.locator('[data-action="pause-home"]').click();
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { requested: a.musicCue, playing: a.playingMusicCue, source: a.musicSource };
      }, { timeout: 20_000 })
      .toEqual({ requested: 'menu', playing: 'menu', source: 'pack' });

    // Get Out countdown → Drum & Bass timed bed.
    await page.locator('[data-action="nav-workshop"]').click();
    await page.locator('[data-action="open-mode"][data-mode="getout"]').click();
    await page.locator('[data-action="pick-level"][data-level-id="L001"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    const replaceGetOut = page.locator('[data-action="replace-shift"]');
    if (await replaceGetOut.isVisible().catch(() => false)) await replaceGetOut.click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000, polling: 150 });
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { requested: a.musicCue, playing: a.playingMusicCue, source: a.musicSource };
      }, { timeout: 20_000 })
      .toEqual({ requested: 'timed', playing: 'timed', source: 'pack' });
    engine = (await audioState(page)).engine;
    expect(engine.music.actualTrack).toContain('timed.m4a');
    expect(engine.music.loopEnd).toBeCloseTo(44.14, 1);
    // Only one player: the live source's loopEnd matches the debug state.
    const live = await page.evaluate(() => {
      const src = (window as any).__loadout.audio.musicSource;
      return { loop: src?.loop, loopEnd: src?.loopEnd ?? null, sources: document.querySelectorAll('audio').length };
    });
    expect(live.loop).toBe(true);
    expect(live.loopEnd).toBeGreaterThan(43);
    expect(live.sources).toBeLessThanOrEqual(1);
  });

  test('new Gaffer cue: subtitle + mouth + reaction start together, block overlap, and stop cleanly on end', async ({ page }) => {
    await boot(page);
    // Skip the tutorial job so one shift-start cue plays with no auto-coach queued behind it.
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(1));
    await startFirstCareerViaUi(page);

    // Jim saves his opening line until he has walked in, so let him say it first.
    await expect.poll(() => page.evaluate(() => ((window as any).__loadout.getDebugState().audio.saidCues as string[]).some((e) => /^(shift\.start|truck\.start)$/.test(e))), { timeout: 45_000 }).toBe(true);

    // Slow software Chromium can take long enough to return from the level start
    // that the automatic shift.start cue has already finished. Restart a real
    // shift.start cue through the same engine/UI path so the transient subtitle,
    // mouth, wave and single-voice-lock states can be observed deterministically.
    await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.audio.stopVoice();
      app.audio.requestVoice(['shift.start'], { force: true });
    });

    let seen: any = null;
    await expect
      .poll(async () => {
        seen = await page.evaluate(() => {
          const app = (window as any).__loadout;
          const a = app.getDebugState().audio;
          const r = app.scene.gafferRig;
          const el = document.getElementById('gaffer-subtitle');
          const busy = a.voiceBusy;
          // While a cue is speaking a second request must be refused (single-voice lock).
          const overlap = busy && a.engine.voice.active ? app.audio.requestVoice(['banter.tea', 'pause.open']) : 'not-checked';
          return {
            event: a.engine.voice.currentEvent,
            busy,
            visible: a.subtitleVisible,
            text: el?.textContent ?? '',
            caption: a.engine.voice.currentCaption ?? '',
            speaker: a.subtitle.speaker,
            audible: a.subtitle.audible,
            playing: a.engine.voice.playing,
            deliveries: a.engine.voice.deliveries,
            talkTime: r.talkTime as number,
            reaction: r.reaction as string,
            said: a.saidCues,
            bubbleHidden: (document.getElementById('gaffer-bubble') as HTMLElement).hidden,
            overlap,
          };
        });
        return {
          okEvent: /^(shift\.start|truck\.start)$/.test(seen.event ?? ''),
          busy: seen.busy,
          visible: seen.visible,
          reaction: seen.reaction,
          bubbleHidden: seen.bubbleHidden,
          overlapRefused: seen.overlap === null || seen.overlap === 'not-checked',
        };
      }, { timeout: 8_000 })
      .toEqual({ okEvent: true, busy: true, visible: true, reaction: 'wave', bubbleHidden: true, overlapRefused: true });

    // The dedicated live region carries the exact caption that is being spoken.
    expect(seen.caption.length).toBeGreaterThan(8);
    expect(seen.text).toContain(seen.caption);
    expect(seen.speaker).toBe('THE GAFFER');
    expect(seen.audible).toBe(true);
    expect(seen.playing).toBe(true);
    expect(seen.talkTime).toBeGreaterThan(0.3);
    // The automatic opening cue is booked against saidCues; the deterministic
    // restart above bypasses the app-level wrapper and calls the audio engine directly.
    expect(seen.deliveries).toBeGreaterThanOrEqual(1);
    expect(seen.said.some((event: string) => /^(shift\.start|truck\.start)$/.test(event))).toBe(true);
    await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('aria-live', 'polite');
    await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('role', 'status');
    await expect(page.locator('#gaffer-bubble')).toBeHidden();

    // Speech end (actual audio ended / watchdog) hides the caption and stops the mouth.
    await waitForVoiceIdle(page, 15_000);
    const after = await audioState(page);
    expect(after.lastVoiceEvent).toBe(seen.event);
    expect(after.subtitleVisible).toBe(false);
    expect(after.subtitle.caption).toBe('');
    await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('data-visible', 'false');
    await expect(page.locator('#gaffer-subtitle')).toHaveText('');
    expect(await page.evaluate(() => (window as any).__loadout.scene.gafferRig.talkTime)).toBe(0);
    expect(after.engine.voice.ended).toBeGreaterThanOrEqual(1);
    expect(after.engine.voice.errors).toBe(0);
  });

  test('subtitles off hides spoken captions but keeps voice audio and non-dialogue instructions', async ({ page }) => {
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('input[data-setting="subtitles"]').uncheck({ force: true });
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(1));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);

    // Voice still plays (audible) and the mouth animates, but no caption is shown.
    let seen: any = null;
    await expect
      .poll(async () => {
        seen = await page.evaluate(() => {
          const app = (window as any).__loadout;
          const a = app.getDebugState().audio;
          const el = document.getElementById('gaffer-subtitle');
          return {
            event: a.engine.voice.currentEvent,
            busy: a.voiceBusy,
            visible: a.subtitleVisible,
            enabled: a.subtitle.enabled,
            audible: a.subtitle.audible,
            playing: a.engine.voice.playing,
            talkTime: app.scene.gafferRig.talkTime as number,
            text: el?.textContent ?? '',
            ariaVisible: el?.getAttribute('data-visible'),
            coach: document.getElementById('dock-coach')?.textContent ?? '',
          };
        });
        return {
          okEvent: /^(shift\.start|truck\.start)$/.test(seen.event ?? ''),
          busy: seen.busy,
          visible: seen.visible,
          enabled: seen.enabled,
        };
      }, { timeout: 8_000 })
      .toEqual({ okEvent: true, busy: true, visible: false, enabled: false });
    expect(seen.audible).toBe(true);
    expect(seen.playing).toBe(true);
    expect(seen.talkTime).toBeGreaterThan(0.3);
    expect(seen.text).toBe('');
    expect(seen.ariaVisible).toBe('false');
    // Static, non-dialogue guidance still shows (coach line + hint UI).
    expect(seen.coach.toLowerCase()).toContain('kit');
    await expect(page.locator('#dock-coach')).toBeVisible();

    await waitForVoiceIdle(page, 15_000);
    // A hint uses normal UI text, not a spoken caption.
    await applyPlacementHint(page);
    await page.waitForTimeout(300);
    expect((await audioState(page)).subtitleVisible).toBe(false);
    await expect(page.locator('#ghost-readout')).toBeVisible();
  });

  test('banter frequency: quiet and off suppress optional pause banter; normal brings it back', async ({ page }) => {
    const deliveries = async () => (await audioState(page)).engine.voice.deliveries;
    await boot(page);
    // Unlock audio with a real click, then set quiet and unlock job 3 via the real UI.
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('select[data-setting="banterFrequency"]').selectOption('quiet');
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(2));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page); // L003 — not the tutorial job
    await expect
      .poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 })
      .toMatch(/^(shift\.start|truck\.start)$/);
    await waitForVoiceIdle(page);
    let before = await deliveries();

    // Pause is optional banter: quiet excludes it.
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-action="pause-home"]')).toBeVisible();
    await page.waitForTimeout(900);
    let a = await audioState(page);
    expect(a.engine.voice.deliveries).toBe(before);
    expect(a.voiceBusy).toBe(false);
    expect(a.voiceHistory.map((v) => v.event)).not.toContain('pause.open');
    expect(a.voiceHistory.map((v) => v.event)).not.toContain('banter.tea');

    // Normal mode: pause now delivers optional Gaffer chatter.
    await page.locator('[data-action="pause-home"]').click();
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('select[data-setting="banterFrequency"]').selectOption('normal');
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 }).toMatch(/^(shift\.start|truck\.start)$/);
    await waitForVoiceIdle(page);
    await page.keyboard.press('Escape');
    await expect
      .poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 6_000 })
      .toMatch(/^(pause\.open|banter\.tea)$/);
    a = await audioState(page);
    // The pause sheet suppresses the caption layer while it is open; the
    // delivered cue and its caption are still held for the closed-overlay state.
    expect(a.subtitleVisible).toBe(false);
    expect(a.subtitle.caption.length).toBeGreaterThan(0);
    expect(a.engine.voice.mode).toBe('normal');

    // Off: even required cues are silent and no pause chatter is delivered.
    await page.locator('[data-action="pause-home"]').click();
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('select[data-setting="banterFrequency"]').selectOption('off');
    before = await deliveries();
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-action="pause-home"]')).toBeVisible();
    await page.waitForTimeout(900);
    a = await audioState(page);
    expect(a.engine.voice.deliveries).toBe(before);
    expect(a.voiceBusy).toBe(false);
    expect(a.subtitleVisible).toBe(false);
  });

  test('banter scheduler: gap after optional end, context pool, recent-history repetition guard', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('select[data-setting="banterFrequency"]').selectOption('chatty');
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(2));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page); // L003 — warehouse, no cable kit, not the tutorial job
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 }).toMatch(/^(shift\.start|truck\.start)$/);
    await waitForVoiceIdle(page);

    // First optional: pause delivers from the context pool and starts the chatty gap clock.
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 6_000 }).toMatch(/^(pause\.open|banter\.tea)$/);
    const firstEvent = (await audioState(page)).lastVoiceEvent!;
    await waitForVoiceIdle(page);
    let a = await audioState(page);
    expect(a.banter.mode).toBe('chatty');
    expect(a.banter.recentOptional).toContain(firstEvent);
    expect(a.banter.lastOptionalEndedAt).toBeGreaterThan(0);
    // 12 s after the optional ENDS (+0.45 s safety), not a 16 s quantised tick.
    // The real expiry is the later of the already-reserved start deadline
    // and actual audio end + the chatty gap. A short/early-ending take can
    // legitimately retain a longer director deadline; measure it, not a
    // guessed upper bound or time lost to browser rendering.
    const expectedDeadline = (s: typeof a) => Math.max(s.banter.lastOptionalStartDeadline, s.banter.lastOptionalEndedAt + 12_450, (s.banter.directorNextJokeAtMs ?? 0) + 40);
    expect(Math.abs(a.banter.nextBanterAt - expectedDeadline(a))).toBeLessThanOrEqual(2);
    if (a.banter.directorNextJokeAtMs !== null) expect(a.banter.nextBanterAt).toBeGreaterThanOrEqual(a.banter.directorNextJokeAtMs);

    // Close and immediately pause again: recent history + the core gap refuse a repeat.
    await page.locator('.modal-actions [data-action="close-modal"]').click();
    await expect(page.locator('#modal-root')).toBeHidden();
    const before = a.engine.voice.deliveries;
    const attemptsBefore = a.banter.lastAttemptAt;
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-action="pause-home"]')).toBeVisible();
    await page.waitForTimeout(900);
    a = await audioState(page);
    expect(a.engine.voice.deliveries).toBe(before);
    expect(a.voiceBusy).toBe(false);
    expect(a.banter.recentOptional).toContain(firstEvent);
    expect(a.banter.lastAttemptAt).toBe(attemptsBefore);

    // Back to the load; the scheduler becomes due at the real 12 s gap (not 16 s).
    await page.locator('.modal-actions [data-action="close-modal"]').click();
    await expect(page.locator('#modal-root')).toBeHidden();
    await expect
      .poll(async () => {
        const s = await audioState(page);
        return { deliveries: s.engine.voice.deliveries, attempted: s.banter.lastAttemptAt > attemptsBefore || s.banter.lastPool.length > 0 };
      }, { timeout: 16_000 })
      .toMatchObject({ attempted: true });
    await expect.poll(async () => (await audioState(page)).engine.voice.deliveries, { timeout: 6_000 }).toBeGreaterThan(before);
    const secondEvent = (await audioState(page)).lastVoiceEvent!;
    expect(secondEvent).toMatch(/^banter\./);
    expect(secondEvent).not.toBe(firstEvent);
    a = await audioState(page);
    expect(a.banter.lastPool).not.toContain(firstEvent);
    expect(a.banter.lastPool).not.toContain('banter.cable');
    expect(a.banter.lastPool).not.toContain('banter.weather');
    await waitForVoiceIdle(page);
    a = await audioState(page);
    expect(a.banter.recentOptional).toEqual(expect.arrayContaining([firstEvent, secondEvent]));
    // After the second optional, the 12 s gap restarts from its end.
    expect(Math.abs(a.banter.nextBanterAt - expectedDeadline(a))).toBeLessThanOrEqual(2);

    // Pausing again must not replay the recent line; any other pause line is still
    // blocked by the director's 12 s gap, so no optional is delivered.
    const afterSecond = a.engine.voice.deliveries;
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-action="pause-home"]')).toBeVisible();
    await page.waitForTimeout(800);
    a = await audioState(page);
    expect(a.engine.voice.deliveries).toBe(afterSecond);
    expect(a.voiceBusy).toBe(false);
  });

  test('career yard audio: ambience, engine loop, castor loop, kit impact, ratchet/doors/horn and reward cue', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click(); // unlock audio
    // Sound is on test here, not graphics: on a slow drawing machine Jim cannot reach his mark in time to speak.
    await page.locator('[data-action="set-quality"][data-quality="low"]').click();
    // Unlock job 7 (Cable Tangle: has cable_trunk, transit van) via debug progress, then use the real UI.
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(6));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);
    await expect(page.locator('#hud-mode')).toHaveText('Career');

    // Venue ambience + transit diesel idle loop.
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { ambience: a.engine.yard.ambience, loops: a.activeLoopIds.includes('machine.diesel_idle') };
      }, { timeout: 12_000 })
      .toEqual({ ambience: 'venue.warehouse', loops: true });
    let a = await audioState(page);
    expect(a.history.some((h) => h.kind === 'ambience' && h.id === 'venue.warehouse')).toBe(true);
    await expect.poll(async () => (await audioState(page)).engine.yard.loopsStarted, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);

    // v2.3: selecting a wheeled cable trunk alone must NOT start the castor loop.
    await page.locator('[data-action="select-kit"][data-type-id="cable_trunk"]').click();
    await page.waitForTimeout(650);
    let staticSel = await audioState(page);
    expect(staticSel.castor.active).toBe(false);
    expect(staticSel.activeLoopIds.includes('kit.castors_smooth')).toBe(false);
    expect(staticSel.history.some((h) => h.kind === 'loop' && h.id === 'kit.castors_smooth')).toBe(false);
    // Hint + Enter places it: equipment-specific impact sample.
    const beforePlays = (await audioState(page)).engine.yard.plays;
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => {
        const s = await audioState(page);
        return { impact: s.history.some((h) => h.kind === 'impact' && /^kit\.cable_trunk_[12]$/.test(h.id)), castors: s.activeLoopIds.includes('kit.castors_smooth') };
      }, { timeout: 8_000 })
      .toEqual({ impact: true, castors: false });
    await expect.poll(async () => (await audioState(page)).engine.yard.plays, { timeout: 8_000 }).toBeGreaterThan(beforePlays);

    // Finish the load, then send: ratchet, barn doors, van horn and a reward cue.
    await solveByHints(page);
    await expect.poll(async () => {
      const s = await page.evaluate(() => (window as any).__loadout.getDebugState().play);
      return s?.send?.ok;
    }, { timeout: 20_000 }).toBe(true);
    await page.locator('[data-action="send"]').click();
    await expect(page.locator('.result-modal')).toBeVisible({ timeout: 45_000 });
    await expect
      .poll(async () => {
        const s = await audioState(page);
        const kinds = s.history.map((h) => `${h.kind}:${h.id}`);
        return {
          ratchet: s.history.some((h) => h.id === 'kit.ratchet'),
          doors: s.history.some((h) => h.kind === 'doors' && h.id === 'kit.barn_doors'),
          horn: kinds.includes('horn:machine.van_horn'),
        };
      }, { timeout: 8_000 })
      .toEqual({ ratchet: true, doors: true, horn: true });
    // Result modal gets a state-true reward cue (never the tutorial or a mistake line).
    // A machine too slow to walk Jim to his mark opens the results without it, by design.
    const sendOff = await page.evaluate(() => (window as any).__loadout.scene.jimDispatch);
    if (sendOff === 'cancelled') expect((await audioState(page)).lastVoiceEvent).toBe('truck.dispatch');
    else await expect
      .poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 })
      .toMatch(/^(level\.threeStars|reward\.[a-z]+|truss\.done)$/);
    a = await audioState(page);
    // Jim says his line beside the bay before the sheet opens, so nothing of
    // it is left painted over the results.
    expect(a.subtitleVisible).toBe(false);
    expect(a.history.some((h) => h.kind === 'voice' && /^(reward\.|level\.threeStars)/.test(h.id))).toBe(sendOff !== 'cancelled');
    // Closing the career result returns Home: bay loops/ambience stop, menu bed returns.
    await page.locator('.result-modal [data-action="close-modal"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'home', undefined, { timeout: 30_000, polling: 150 });
    await expect.poll(async () => (await audioState(page)).musicCue, { timeout: 8_000 }).toBe('menu');
    expect((await audioState(page)).engine.yard.ambience).toBeNull();
    expect((await audioState(page)).activeLoopIds).toEqual([]);
  });

  test('castor loop: only while a wheeled case is actually rolling — never on static selection', async ({ page }) => {
    test.setTimeout(180_000);
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click(); // unlock audio
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(6));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);

    await page.locator('[data-action="select-kit"][data-type-id="cable_trunk"]').click();
    // Static selection: wait longer than the 220 ms stationary window — no loop, no loop log.
    await page.waitForTimeout(700);
    let s = await audioState(page);
    expect(s.castor.active).toBe(false);
    expect(s.activeLoopIds.includes('kit.castors_smooth')).toBe(false);
    expect(s.history.some((h) => h.kind === 'loop' && h.id === 'kit.castors_smooth')).toBe(false);

    // Real pointer drag across the load bed: project two cells and move in small steps.
    const p1 = await page.evaluate(() => (window as any).__loadout.debugProjectCell(1, 2, 0));
    const p2 = await page.evaluate(() => (window as any).__loadout.debugProjectCell(3, 2, 0));
    expect(p1.inside).toBe(true);
    expect(p2.inside).toBe(true);
    const downAt = Date.now();
    await page.mouse.move(p1.x, p1.y);
    await page.mouse.down();
    const cells = new Set<string>();
    // Cross between two cells four times with the pointer held. Each ghost-cell
    // change is real rolling; read the durable loop log rather than racing the
    // 220 ms active window under CI load.
    for (let round = 0; round < 4; round += 1) {
      const to = round % 2 === 0 ? p2 : p1;
      await page.mouse.move(to.x, to.y, { steps: 3 });
      const pos = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.selected?.pos ?? null);
      if (pos) cells.add(pos.join(','));
    }
    expect(cells.size).toBeGreaterThan(1);
    const castorLogs = async () => (await audioState(page)).history.filter((h) => h.kind === 'loop' && h.id === 'kit.castors_smooth');
    const duringDrag = await castorLogs();
    expect(duringDrag.length).toBeGreaterThanOrEqual(1);
    expect(duringDrag.some((entry) => entry.at >= downAt)).toBe(true);

    // Hold the pointer still: rolling stops after the 220 ms stationary window.
    await page.waitForTimeout(500);
    await expect.poll(async () => (await audioState(page)).castor.active, { timeout: 3_000 }).toBe(false);
    expect((await audioState(page)).activeLoopIds.includes('kit.castors_smooth')).toBe(false);
    const settledLogs = (await castorLogs()).length;

    // Move again to the OTHER cell (the four rounds end at p1): the loop restarts
    // (a durable log entry proves it even if the short active window falls between
    // polls on a loaded machine).
    await page.mouse.move(p2.x, p2.y, { steps: 4 });
    await expect.poll(async () => (await castorLogs()).length, { timeout: 4_000 }).toBeGreaterThan(settledLogs);

    // Release: no castor loop survives pointer-up, whether the case is placed or stays in hand.
    await page.mouse.up();
    await expect.poll(async () => (await audioState(page)).castor.active, { timeout: 3_000 }).toBe(false);
    expect((await audioState(page)).activeLoopIds.includes('kit.castors_smooth')).toBe(false);
  });

  test('forklift yard audio: garage menu → loading bed, engine/mast/horn cues, clean stop back in the hub', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    await expect.poll(async () => (await audioState(page)).musicCue, { timeout: 10_000 }).toBe('menu');
    await expect.poll(async () => (await audioState(page)).playingMusicCue, { timeout: 20_000 }).toBe('menu');

    await page.locator('.ff-level[data-index="0"]').click();
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.mode)).toBe('play');
    await expect
      .poll(async () => {
        const ff = await page.evaluate(() => (window as any).__loadout.forklift.getDebugState());
        const a = await audioState(page);
        return { music: a.musicCue, engine: ff.audio.engineKind, idle: ff.audio.idleLoop, pull: ff.audio.pullLoop, ambience: a.engine.yard.ambience };
      }, { timeout: 15_000 })
      .toEqual({ music: 'loading', engine: 'diesel', idle: 'machine.diesel_idle', pull: 'machine.diesel_pull', ambience: 'venue.warehouse' });
    await expect.poll(async () => (await audioState(page)).engine.yard.loopsStarted, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);

    // Drive forward: the forklift starts at x=-8.6 and forward increases x. Poll the
    // real position instead of a fixed 700 ms wait: slow WebKit CI may only move a
    // centimetre or two in that time, which is real movement but not 5 cm.
    await page.keyboard.down('w');
    try {
      await expect
        .poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.x), { timeout: process.env.CI ? 30_000 : 8_000 })
        .toBeGreaterThan(-8.5);
    } finally {
      await page.keyboard.up('w');
    }
    const afterDrive = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      return { x: ff.fork.x, pullActive: Boolean(ff.enginePullLoop?.active), plays: (window as any).__loadout.audio.getAudioDebugState().yard.plays };
    });
    expect(afterDrive.x).toBeGreaterThan(-8.55);

    // Lift + release: hydraulic loop while held, end one-shot afterwards.
    const playsBeforeLift = (await audioState(page)).engine.yard.plays;
    await page.keyboard.down('r');
    await expect
      .poll(async () => page.evaluate(() => Boolean((window as any).__loadout.forklift.mastLoop)), { timeout: 5_000 })
      .toBe(true);
    await page.keyboard.up('r');
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.forklift.mastLoop === null), { timeout: 5_000 })
      .toBe(true);
    await page.waitForTimeout(300);
    await expect.poll(async () => (await audioState(page)).engine.yard.plays, { timeout: 8_000 }).toBeGreaterThan(playsBeforeLift);

    // Horn uses a real yard sample (heavy/rough get truck horn; electric gets van horn).
    const playsBeforeHorn = (await audioState(page)).engine.yard.plays;
    await page.locator('[data-ff="horn"]').click();
    await page.waitForTimeout(200);
    await expect.poll(async () => (await audioState(page)).engine.yard.plays, { timeout: 8_000 }).toBeGreaterThan(playsBeforeHorn);

    // Backgrounding inside the overlay: the context suspends, then resumes with loops/ambience intact.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await audioState(page)).engine.contextState, { timeout: 10_000 }).toBe('suspended');
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await audioState(page)).engine.contextState, { timeout: 12_000 }).toBe('running');
    await expect
      .poll(async () => {
        const ff = await page.evaluate(() => (window as any).__loadout.forklift.getDebugState());
        const a = await audioState(page);
        return { music: a.musicCue, idle: ff.audio.idleLoop, ambience: a.engine.yard.ambience, busy: a.voiceBusy, subtitle: a.subtitleVisible };
      }, { timeout: 10_000 })
      .toEqual({ music: 'loading', idle: 'machine.diesel_idle', ambience: 'venue.warehouse', busy: false, subtitle: false });

    // Back to garage: loops stop, ambience stops, menu bed returns.
    await page.locator('[data-ff="hub"]').click();
    await expect(page.locator('.ff-hub')).toBeVisible();
    await expect
      .poll(async () => {
        const ff = await page.evaluate(() => (window as any).__loadout.forklift.getDebugState());
        const a = await audioState(page);
        return { music: a.musicCue, loops: a.activeLoopIds, idle: ff.audio.idleLoop, ambience: ff.audio.ambience, activeLoops: a.engine.yard.activeLoops };
      }, { timeout: 8_000 })
      .toEqual({ music: 'menu', loops: [], idle: null, ambience: null, activeLoops: 0 });

    // Exit returns to the Workshop department where the player entered.
    await page.locator('[data-ff="exit"]').click();
    await expect(page.locator('#screen-workshop')).toBeVisible();
    await expect(page.locator('#screen-workshop [data-action="open-forklift-frenzy"]')).toBeFocused();
    expect((await audioState(page)).musicCue).toBe('menu');
    await page.locator('[data-action="nav-home"]').click();
    await expect(page.locator('#screen-home')).toBeVisible();
    expect((await audioState(page)).musicCue).toBe('menu');
    expect(errors).toEqual([]);
  });

  test('truss audio: build uses loading, clock uses timed, spigot/pin only after a valid join, reward cue on result', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await openWorkshopJob(page,'open-truss-master');
    await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 90_000, polling: 200 });
    await expect.poll(async () => (await audioState(page)).musicCue, { timeout: 8_000 }).toBe('menu');

    // Start a standard (untimed) build through the debug helper after opening the real overlay.
    await page.evaluate(() => (window as any).__loadout.truss.debugStartLevel('goalpost', 'build'));
    await expect
      .poll(async () => {
        const t = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().audio);
        const a = await audioState(page);
        return { music: a.musicCue, ambience: t.ambience, cue: t.lastCueEvent };
      }, { timeout: 10_000 })
      .toEqual({ music: 'loading', ambience: 'venue.warehouse', cue: 'truss.start' });
    await expect.poll(async () => (await audioState(page)).subtitleVisible, { timeout: 6_000 }).toBe(true);

    // A first base plate is not a truss join: kit impact only, no spigot/pin.
    const basePlays = (await audioState(page)).engine.yard.plays;
    await page.evaluate(() => (window as any).__loadout.truss.debugPlace('base-plate', [6, 0, 4], 0));
    await page.waitForTimeout(350);
    let t = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().audio);
    expect(t.lastImpactId).toMatch(/^kit\.steeldeck_[12]$/);
    await expect.poll(async () => (await audioState(page)).engine.yard.plays, { timeout: 8_000 }).toBeGreaterThanOrEqual(basePlays + 1);

    // A real truss piece snapped onto the base plate gets the spigot + pin after validation.
    const joinPlays = (await audioState(page)).engine.yard.plays;
    await page.evaluate(() => (window as any).__loadout.truss.debugPlace('box-2', [6, 0, 4], 4));
    await page.waitForTimeout(450);
    t = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().audio);
    expect(t.lastImpactId).toMatch(/^kit\.truss_[12]$/);
    await expect.poll(async () => (await audioState(page)).engine.yard.plays, { timeout: 8_000 }).toBeGreaterThanOrEqual(joinPlays + 3); // impact + spigot + pin

    // Solve the rig: reward cue + music stays on the run bed.
    await page.evaluate(() => (window as any).__loadout.truss.debugAutoSolve({ exit: true }));
    await expect(page.locator('[data-testid="truss-result"]')).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 })
      .toMatch(/^(reward\.|level\.threeStars|truss\.done|truss\.arch|truss\.square)/);
    expect((await audioState(page)).musicCue).toBe('loading');

    // Timed truss mode switches to the timed bed.
    await page.evaluate(() => (window as any).__loadout.truss.debugStartLevel('goalpost', 'clock'));
    await expect.poll(async () => (await audioState(page)).musicCue, { timeout: 8_000 }).toBe('timed');
    await expect.poll(async () => (await audioState(page)).playingMusicCue, { timeout: 20_000 }).toBe('timed');

    // Back to hub: menu bed and no venue bed.
    await page.evaluate(() => (window as any).__loadout.truss.debugGoHub());
    await expect
      .poll(async () => {
        const s = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().audio);
        return { music: (await audioState(page)).musicCue, ambience: s.ambience };
      }, { timeout: 8_000 })
      .toEqual({ music: 'menu', ambience: null });
    expect(errors).toEqual([]);
  });

  test('UI lifecycle: hide clears caption/duck and stops bay loops; return refreshes audio and resumes loops once', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click(); // unlock audio
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(1));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page); // L002 — Transit: diesel idle + warehouse bed, no tail lift
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 10_000 }).toMatch(/^(shift\.start|truck\.start)$/);
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { amb: a.engine.yard.ambience, idle: a.activeLoopIds.filter((id) => id === 'machine.diesel_idle').length, busy: a.voiceBusy };
      }, { timeout: 12_000 })
      .toEqual({ amb: 'venue.warehouse', idle: 1, busy: true });

    // Simulate locking the screen / hiding the tab mid-cue.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(async () => {
        const a = await audioState(page);
        const modal = await page.evaluate(() => (window as any).__loadout.getDebugState().modalKind);
        return { modal, busy: a.voiceBusy, subtitle: a.subtitleVisible, speaking: a.engine.speaking, loops: a.activeLoopIds };
      }, { timeout: 10_000 })
      .toMatchObject({ modal: 'pause', busy: false, subtitle: false, speaking: false, loops: [] });
    expect(await page.evaluate(() => (window as any).__loadout.scene.gafferRig.talkTime)).toBe(0);
    expect(errors).toEqual([]);

    // Returning to the page resumes the context; the pause sheet stays up and no duck/caption remains.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await audioState(page)).engine.contextState, { timeout: 12_000 }).toBe('running');
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return { speaking: a.engine.speaking, subtitle: a.subtitleVisible, music: a.playingMusicCue, ducked: a.engine.music.ducked };
      }, { timeout: 8_000 })
      .toEqual({ speaking: false, subtitle: false, music: 'loading', ducked: false });
    const returned = await audioState(page);
    expect(returned.engine.gains.music).toBeCloseTo(returned.engine.gainsBase.music, 4);
    expect(returned.engine.gains.sfx).toBeCloseTo(returned.engine.gainsBase.sfx, 4);

    // Back to the load: the bay bed and exactly one diesel idle loop come back; music continues.
    await page.locator('.modal-actions [data-action="close-modal"]').click();
    await expect(page.locator('#modal-root')).toBeHidden();
    await expect
      .poll(async () => {
        const a = await audioState(page);
        return {
          amb: a.engine.yard.ambience,
          idle: a.activeLoopIds.filter((id) => id === 'machine.diesel_idle').length,
          loops: a.engine.yard.activeLoops,
          playing: a.playingMusicCue,
          ducked: a.engine.music.ducked,
        };
      }, { timeout: 12_000 })
      .toEqual({ amb: 'venue.warehouse', idle: 1, loops: 1, playing: 'loading', ducked: false });
    expect(errors).toEqual([]);
  });

  test('missing/corrupt new audio packs fall back cleanly: legacy/synth music, Gaffer caption only, caption cleared, no page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const oldVoiceRequests: string[] = [];
    page.on('request', (request) => { if (new URL(request.url()).pathname.includes('/audio/voice/')) oldVoiceRequests.push(request.url()); });
    // 404 the music + yard packs; corrupt (HTTP 200, not audio) the Gaffer takes.
    await page.route('**/audio/packs/gaffer/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'this is not a valid mp3' }));
    await page.route('**/audio/packs/yard/**', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' }));
    await page.route('**/audio/packs/music/**', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' }));
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click(); // unlock

    // New music pack missing → legacy Suno bed or procedural synth, never a crash.
    await expect
      .poll(async () => (await audioState(page)).musicSource, { timeout: 20_000 })
      .toMatch(/^(legacy|synth)$/);
    const music = (await audioState(page)).engine.music;
    expect(['legacy', 'synth']).toContain(music.source);
    expect(music.active).toBe(true);

    // Start a shift: corrupt Gaffer takes must hold the original caption without substituting a clip.
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page);
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 10_000 }).toBe('tutorial.open');
    await waitForVoiceIdle(page, 20_000);
    // The tutorial coach can schedule the next cue (e.g. tutorial.select) as soon as
    // tutorial.open ends; on slow CI that may already be showing. Disable further
    // tutorial scheduling, interrupt any follow-up, then assert the failed fallback
    // cue's caption/mouth is cleared without racing the next tutorial cue.
    await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.tutorial.active = false;
      // Without the tutorial Jim is free to tell a joke, and one started between the wait and the reading below.
      app.save.settings.banterFrequency = 'quiet';
      app.audio.stopVoice();
    });
    await waitForVoiceIdle(page, 10_000);
    let a = await audioState(page);
    const voice = a.engine.voice as any;
    expect(voice.fallbacks ?? 0).toBeGreaterThanOrEqual(1);
    // The live `fallback` kind resets after the cue ends; `lastFallback` keeps why it fell back.
    expect(voice.lastFallback?.kind ?? voice.fallback).toBe('text-only');
    expect(oldVoiceRequests).toEqual([]);
    expect(voice.errors ?? 0).toBeGreaterThanOrEqual(1);
    expect(a.subtitleVisible).toBe(false);
    expect(a.subtitle.caption).toBe('');
    await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('data-visible', 'false');
    expect(await page.evaluate(() => (window as any).__loadout.scene.gafferRig.talkTime)).toBe(0);

    // A real action still works: hint + place; missing yard samples use synth fallbacks.
    await applyPlacementHint(page);
    await page.waitForTimeout(150);
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await page.evaluate(() => (window as any).__loadout.getDebugState().play))?.placed?.length ?? 0, { timeout: 8_000 })
      .toBeGreaterThan(0);
    a = await audioState(page);
    const yard = a.engine.yard as any;
    expect((yard.fallbacks ?? 0) + (yard.failures ?? 0)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('invalid cue ids are dropped and a failed new cue falls back to its caption content', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click(); // unlock audio
    await page.evaluate(() => (window as any).__loadout.debugSetProgress(2));
    await page.locator('[data-action="nav-home"]').click();
    await startFirstCareerViaUi(page); // L003 — not the tutorial job
    await expect.poll(async () => (await audioState(page)).lastVoiceEvent, { timeout: 8_000 }).toMatch(/^(shift\.start|truck\.start)$/);
    await waitForVoiceIdle(page);

    // Unknown ids never reach the engine and never throw; they are logged for QA
    // and do not consume a director delivery.
    const bad = await page.evaluate(() => {
      const app = (window as any).__loadout;
      const result = app.requestCues(['not.a.real.cue']);
      const content = app.requestCues(['not.a.real.cue'], { contentFallback: true });
      const a = app.getDebugState().audio;
      return {
        result,
        content,
        invalidLogged: a.history.filter((h: any) => h.kind === 'cue-invalid').map((h: any) => h.id),
        deliveries: a.engine.voice.deliveries,
      };
    });
    expect(bad.result).toBeNull();
    expect(bad.content).toBeNull();
    expect(bad.invalidLogged).toEqual(expect.arrayContaining(['not.a.real.cue']));
    expect(bad.deliveries).toBe(1); // only the shift opener so far — invalid ids consumed nothing

    // Simulate the cue API failing: a required cue falls back to its caption as guidance.
    const fallback = await page.evaluate(() => {
      const app = (window as any).__loadout;
      const engine = app.audio;
      const original = engine.requestVoice.bind(engine);
      let result: any = 'unset';
      try {
        engine.requestVoice = () => {
          throw new Error('simulated cue API failure');
        };
        result = app.requestCues(['truck.row'], { contentFallback: true });
      } finally {
        engine.requestVoice = original;
      }
      const a = app.getDebugState().audio;
      return {
        result,
        fallback: a.lastCueFallback,
        history: a.history.map((h: any) => `${h.kind}:${h.id}`),
        bubble: document.getElementById('gaffer-text')?.textContent ?? '',
        bubbleHidden: (document.getElementById('gaffer-bubble') as HTMLElement).hidden,
      };
    });
    expect(fallback.result).toBeNull();
    expect(fallback.fallback).toMatchObject({ event: 'truck.row', caption: "Now that's a lovely straight row." });
    expect(fallback.history).toContain('cue-error:truck.row');
    expect(fallback.history).toContain('cue-fallback:truck.row');
    expect(fallback.bubbleHidden).toBe(false);
    expect(fallback.bubble).toBe("Now that's a lovely straight row.");
    // No voice lock, stale caption or mouth movement is left behind by the failed request.
    const a = await audioState(page);
    expect(a.voiceBusy).toBe(false);
    expect(a.subtitleVisible).toBe(false);
    expect(errors).toEqual([]);
  });
});
