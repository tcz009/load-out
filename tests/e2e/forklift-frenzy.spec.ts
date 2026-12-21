import { expect, test } from '@playwright/test';

test.describe('Forklift Frenzy — Flatbed Challenge', () => {
  test('opens from Home, drives, lifts, loads Shift 01 and saves stars', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__loadoutReady === true);
    await expect(page.locator('[data-action="open-forklift-frenzy"]')).toBeVisible();

    await page.locator('[data-action="open-forklift-frenzy"]').click();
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
    await expect(page.locator('.ff-level')).toHaveCount(10);
    await expect(page.locator('.ff-fleet-card')).toHaveCount(5);
    await expect(page.locator('.ff-fleet-card').last()).toContainText('FUTURE UNLOCK');

    await page.locator('.ff-level[data-index="0"]').click();
    await expect(page.locator('.ff-canvas')).toBeVisible();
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
    await page.waitForTimeout(500);
    await page.mouse.up();
    const moved = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      return { x: ff.fork.x, steer: ff.fork.steer, speed: ff.fork.speed };
    });
    expect(moved.x).toBeGreaterThan(-8.6);

    // Hold the keyboard lift control and verify the hydraulic carriage rises.
    await page.keyboard.down('r');
    await page.waitForTimeout(450);
    await page.keyboard.up('r');
    expect(await page.evaluate(() => (window as any).__loadout.forklift.fork.lift)).toBeGreaterThan(0.15);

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
        ff.fork.x = cargo.origin[0] - 1.45;
        ff.fork.z = cargo.origin[1];
        ff.fork.heading = Math.PI / 2;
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
        ff.fork.x = truck.x - truck.state.W * 0.25 - 1.1;
        ff.fork.z = 0;
        ff.fork.heading = Math.PI / 2;
        ff.fork.speed = 0;
        ff.fork.lift = 0;
      });
      await page.waitForTimeout(150);
      await page.locator('[data-ff="primary"]').click();
      await page.waitForTimeout(180);
    }
    expect(await page.evaluate(() => (window as any).__loadout.forklift.loadedCount())).toBe(2);
    await expect(page.locator('[data-ff="send"]')).toBeEnabled();
    await page.locator('[data-ff="send"]').click();
    await expect(page.locator('.ff-win')).toBeVisible();
    await expect(page.locator('.ff-stars')).toHaveText('★★★');
    await expect(page.locator('.ff-win')).toContainText('Next shift');
    await expect(page.locator('.ff-win')).toContainText('1,9'); // deterministic score ~1913 based on loaded count/par
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.forklift.v1') || '{}'));
    expect(saved.stars.FF001).toBe(3);

    await page.locator('.ff-win [data-ff="next"]').click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).__loadout.forklift.levelIndex)).toBe(1);
    await page.locator('[data-ff="hub"]').click();
    await page.locator('[data-ff="exit"]').click();
    await expect(page.locator('#screen-home')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().music.requestedCue)).toBe('menu');
    await expect(page.locator('[data-action="open-forklift-frenzy"]')).toContainText('1 / 10 shifts done');
    expect(errors).toEqual([]);
  });
});

test('Gaffer, alerts and driving hints share one clear strip across phone layouts', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true);
  await page.locator('[data-action="open-forklift-frenzy"]').click();
  await page.locator('.ff-level[data-index="0"]').click();
  await expect(page.locator('.ff-readout')).toBeAttached();
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.audio.stopVoice();
      const find = (s: string) => document.querySelector<HTMLElement>(s)!;
      const visible = (s: string) => find(s).getClientRects().length > 0;
      app.forklift.toast('No room on that flatbed. Try the other lorry or rearrange.');
      app.subtitles.show({ event: 'shift.start', speaker: 'THE GAFFER',
        caption: 'Right, crew. Load it, stack it, strap it, send it. Keep the heavy kit down low.' });
      const caption = find('#gaffer-subtitle');
      const portrait = getComputedStyle(caption, '::before').backgroundImage;
      const checks = (s: string) => {
        const box = find(s).getBoundingClientRect();
        const conflicts = ['.ff-stick', '.ff-hydraulics', '.ff-action-dock', '.ff-objective',
          '.ff-secondary', '.ff-gamebar', '.ff-timer'].filter(selector => {
          const other = find(selector).getBoundingClientRect();
          return box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;
        });
        return { conflicts, inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight };
      };
      const active = ['#gaffer-subtitle', '#ff-toast', '#ff-caption', '#ff-prompt'].filter(visible);
      const spoken = checks('#gaffer-subtitle');
      app.subtitles.hide();
      const feedback = checks('#ff-toast');
      const resumed = visible('#ff-toast') && !visible('#ff-prompt') && !visible('#ff-caption');
      return { active, spoken, feedback, resumed, portrait };
    });
    expect(result, width + 'x' + height).toMatchObject({
      active: ['#gaffer-subtitle'], spoken: { conflicts: [], inside: true },
      feedback: { conflicts: [], inside: true }, resumed: true, portrait: expect.stringContaining('welcome.webp'),
    });
  }
  await page.locator('[data-ff="hub"]').click();
  await page.locator('[data-ff="exit"]').click();
  await expect(page.locator('.app > #gaffer-subtitle')).toHaveCount(1);
});
