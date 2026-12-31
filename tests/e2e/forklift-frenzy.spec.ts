import {openWorkshopJob,workshopJob} from './helpers';
import { expect, test } from '@playwright/test';

test.describe('Forklift Frenzy — Flatbed Challenge', () => {
  test('opens from Home, drives, lifts, loads Shift 01 and saves stars', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    const voiceRequests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.includes('/audio/packs/gaffer/') || path.includes('/audio/voice/')) voiceRequests.push(path);
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__loadoutReady === true);
    await expect(await workshopJob(page,'open-forklift-frenzy')).toBeVisible();

    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    await page.waitForFunction(
      () => {
        const audio = (window as any).__loadout.audio;
        const music = audio.getAudioDebugState().music;
        return music.requestedCue === 'menu' && music.playingCue === 'menu' && audio.musicSource?.buffer?.duration > 50;
      },
      undefined,
      { timeout: 20_000 },
    );
    // The garage/hub now uses the supplied Night Shift "menu" bed (Tea Break Shuffle, ~58 s).
    const hubMusic = await page.evaluate(() => {
      const audio = (window as any).__loadout.audio;
      const dbg = audio.getAudioDebugState().music;
      return { source: dbg.source, track: dbg.actualTrack, loopEnd: dbg.loopEnd, loop: audio.musicSource?.loop ?? false };
    });
    expect(hubMusic.source).toBe('pack');
    expect(hubMusic.track).toContain('audio/packs/music/menu.m4a');
    expect(hubMusic.loopEnd).toBeCloseTo(57.31, 1);
    expect(hubMusic.loop).toBe(true);
    await expect(page.locator('.ff-level')).toHaveCount(15);
    // Jim is fetched while the player picks a shift, so he is there for his first line.
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('jim-v3-mobile')))).toBe(true);
    await expect(page.locator('.ff-fleet-card')).toHaveCount(5);
    await expect(page.locator('.ff-fleet-card').last()).toContainText('OPEN TELEHANDLER CREW');

    await page.locator('.ff-level[data-index="0"]').click();
    await expect(page.locator('.ff-canvas')).toBeVisible();
    await expect(page.getByTestId('gaffer-cinematic')).toHaveCount(0);
    await expect.poll(() => voiceRequests).toContain('/audio/packs/gaffer/A/forklift.start.mp3');
    await expect(page.locator('#ff-objective')).toContainText('LOAD THE FLATBED');
    let state = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      return { mode: ff.mode, x: ff.fork.x, cameraMode: ff.cameraMode, cargos: ff.cargos.length };
    });
    expect(state).toMatchObject({ mode: 'play', cameraMode: 'follow', cargos: 2 });

    // Drag the virtual joystick up and left with a real pointer event.
    const stick = await page.locator('.ff-stick').boundingBox();
    expect(stick).toBeTruthy();
    const cx = stick!.x + stick!.width / 2;
    const cy = stick!.y + stick!.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 24, cy - 32, { steps: 4 });
    try {
      await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.fork.x), {timeout:15000}).toBeGreaterThan(-8.6);
    } finally { await page.mouse.up(); }
    const moved = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      return { x: ff.fork.x, steer: ff.fork.steer, speed: ff.fork.speed };
    });
    expect(moved.x).toBeGreaterThan(-8.6);

    // Hold the keyboard lift control and verify the hydraulic carriage rises.
    await page.keyboard.down('r');
    try {
      // Slow software-rendered WebKit frames clamp simulation delta time.
      // Keep the real key held until the measured hydraulic lift moves.
      await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.fork.lift), { timeout: 15_000 }).toBeGreaterThan(0.15);
    } finally {
      await page.keyboard.up('r');
    }

    // Camera button cycles through the four viewpoints.
    await page.locator('[data-ff="camera"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.forklift.cameraMode)).toBe('cab');
    await page.locator('[data-ff="camera"]').click();
    expect(await page.evaluate(() => (window as any).__loadout.forklift.cameraMode)).toBe('overhead');

    // Position via the debug surface for deterministic pickup/release, then use the real button + CargoState.
    for (let round = 0; round < 2; round += 1) {
      await page.evaluate(() => {
        const ff = (window as any).__loadout.forklift;
        const cargo = ff.cargos.find((c: any) => c.state === 'yard');
        ff.fork.x = cargo.origin[0];
        ff.fork.z = cargo.origin[1] - ff.getDebugState().machine.face - 0.3;
        ff.fork.heading = 0;
        ff.fork.speed = 0;
        ff.fork.steer = 0;
        ff.fork.lift = 0;
      });
      await page.waitForTimeout(120);
      await page.locator('[data-ff="primary"]').click();
      await page.waitForTimeout(120);
      await expect.poll(async () => page.evaluate(() => Boolean((window as any).__loadout.forklift.carry))).toBe(true);
      await page.evaluate(() => {
        const ff = (window as any).__loadout.forklift;
        const cargo = ff.carry;
        const truck = ff.trucks[cargo.truck];
        ff.fork.x = truck.x - truck.state.W * 0.25 - 0.2 - ff.getDebugState().machine.face;
        ff.fork.z = 0;
        ff.fork.heading = Math.PI / 2;
        ff.fork.speed = 0;
        ff.fork.lift = 0.7;
      });
      await page.waitForTimeout(150);
      await page.locator('[data-ff="primary"]').click();
      await expect.poll(async () => page.evaluate(() => Boolean((window as any).__loadout.forklift.carry)), { timeout: 15_000 }).toBe(false);
    }
    expect(await page.evaluate(() => (window as any).__loadout.forklift.loadedCount())).toBe(2);
    await expect(page.locator('[data-ff="send"]')).toBeEnabled();
    await page.locator('[data-ff="send"]').click();
    // Straps, the lorry going and the gate, or straight on to the score.
    await page.locator('.end-skip').click();
    await expect(page.locator('.ff-win')).toBeVisible();
    await expect(page.locator('.ff-stars')).toHaveText('★★★');
    await expect(page.locator('.ff-win')).toContainText('Next shift');
    await expect(page.locator('.ff-win')).toContainText('1,9'); // deterministic score ~1913 based on loaded count/par
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.forklift.v1') || '{}'));
    expect(saved.stars.FF001).toBe(3);

    await page.locator('.ff-win [data-ff="next"]').click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).__loadout.forklift.levelIndex)).toBe(1);
    await expect.poll(async () => page.evaluate(() => {
      const audio = (window as any).__loadout.audio;
      return { event: audio.getAudioDebugState().voice.currentEvent, src: audio.voiceAudio?.src };
    })).toMatchObject({ event: 'forklift.start', src: expect.stringContaining('/audio/packs/gaffer/A/forklift.start.mp3') });
    // Jim only: his job lines, plus his own approved reactions for a clean drive.
    expect(voiceRequests).toEqual(voiceRequests.filter((path) => /^\/audio\/packs\/gaffer\/(A|reactions)\//.test(path)));
    await page.locator('[data-ff="hub"]').click();
    await page.locator('[data-ff="exit"]').click();
    await expect(page.locator('#screen-workshop')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().music.requestedCue)).toBe('menu');
    await expect(page.locator('[data-action="open-forklift-frenzy"]')).toContainText('1 of 15 shifts done');
    expect(errors).toEqual([]);
  });
});
