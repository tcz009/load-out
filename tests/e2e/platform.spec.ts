import { EQUIPMENT } from '../../src/game/equipment';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { jimOnHisMark, boot, debugState, startFirstLevel } from './helpers';

test.describe('platform, accessibility and offline', () => {
  test('portrait game becomes a usable side-dock layout in landscape', async ({ page }) => {
    await startFirstLevel(page);
    await page.setViewportSize({ width: 844, height: 390 });
    // Resize handling queues the side-dock geometry in requestAnimationFrame.
    // Wait for that frame to apply instead of racing it with a fixed sleep on a busy runner.
    await expect.poll(async () => page.evaluate(() => {
      const app = document.getElementById('app')!;
      const wrap = document.getElementById('canvas-wrap')!.getBoundingClientRect();
      const dock = document.getElementById('dock')!.getBoundingClientRect();
      const hud = document.getElementById('hud')!.getBoundingClientRect();
      return app.classList.contains('layout-landscape') && dock.width > 0
        && wrap.x >= dock.width - 2 && wrap.y >= hud.height - 2;
    }), { timeout: 15_000 }).toBe(true);
    const layout = await page.evaluate(() => {
      const app = document.getElementById('app')!;
      const wrap = document.getElementById('canvas-wrap')!.getBoundingClientRect();
      const dock = document.getElementById('dock')!.getBoundingClientRect();
      const hud = document.getElementById('hud')!.getBoundingClientRect();
      return {
        landscape: app.classList.contains('layout-landscape'),
        wrap: { x: wrap.x, y: wrap.y, w: wrap.width, h: wrap.height },
        dock: { x: dock.x, y: dock.y, w: dock.width, h: dock.height },
        hud: { x: hud.x, y: hud.y, w: hud.width, h: hud.height },
        overflow: document.documentElement.scrollWidth > innerWidth + 2,
      };
    });
    expect(layout.landscape).toBe(true);
    expect(layout.dock.x).toBe(0);
    expect(layout.dock.h).toBeGreaterThan(380);
    expect(layout.wrap.x).toBeGreaterThanOrEqual(layout.dock.w - 2);
    expect(layout.wrap.y).toBeGreaterThanOrEqual(layout.hud.h - 2);
    expect(layout.wrap.w).toBeGreaterThan(400);
    expect(layout.wrap.h).toBeGreaterThan(280);
    expect(layout.hud.x).toBeGreaterThanOrEqual(layout.dock.w - 2);
    expect(layout.overflow).toBe(false);
    await page.screenshot({ path: '.qa/e2e-landscape.png' });
    // Back to portrait sanity.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => page.evaluate(() => document.getElementById('app')!.classList.contains('layout-landscape')), { timeout: 5_000 }).toBe(false);
  });

  test('320x568 dock fits its primary Send action without clipping', async ({ page }) => {
    await startFirstLevel(page);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(450);
    const metrics = await page.evaluate(() => {
      const send = document.getElementById('send-btn')!.getBoundingClientRect();
      const actions = document.getElementById('dock')!.querySelector('.dock-actions') as HTMLElement;
      return {
        sendRight: send.right,
        sendWidth: send.width,
        scrollWidth: actions.scrollWidth,
        clientWidth: actions.clientWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    expect(metrics.sendRight).toBeLessThanOrEqual(320.5);
    expect(metrics.sendWidth).toBeGreaterThan(95);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.overflow).toBe(false);
    await page.screenshot({ path: '.qa/e2e-320.png' });
  });

  test('reduced motion stops home camera drift and persists', async ({ page }) => {
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('input[data-setting="reducedMotion"]').check({ force: true });
    await page.locator('[data-action="nav-home"]').click();
    await page.waitForTimeout(350);
    expect(await page.evaluate(() => (window as any).__loadout.getDebugState().settings.reducedMotion)).toBe(true);
    expect(await page.evaluate(() => (window as any).__loadout.scene.getAutoOrbit())).toBe(false);
    expect(await page.evaluate(() => document.getElementById('app')!.classList.contains('reduce-motion'))).toBe(true);
  });

  test('the bundled Gaffer voice clip is served from the PWA', async ({ page }) => {
    const clip = page.waitForResponse((response) =>
      /\/audio\/packs\/gaffer\/[AB]\/[^/]+\.mp3$/.test(new URL(response.url()).pathname)
      && response.ok());
    await startFirstLevel(page);
    const media = await clip;
    // WebKit may begin with a two-byte range probe. Verify the full asset separately.
    const response = await page.request.get(media.url());
    expect(response.status()).toBe(200);
    expect((await response.body()).byteLength).toBeGreaterThan(1000);
  });

  test('service worker caches the app shell for offline play', async ({ page, context }) => {
    test.skip(test.info().project.name.includes('webkit'), 'Offline service-worker emulation is covered in Chromium; WebKit Safari needs a real device check.');
    await boot(page);
    await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) throw new Error('No service worker support');
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 20_000 });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 90_000 });
    await expect(page.locator('#screen-home .workshop-job-card')).toHaveCount(3);
    expect(await page.evaluate(() => Object.keys((window as any).__loadout.debugGetThumbnails()).sort())).toEqual(EQUIPMENT.map(({ id }) => id).sort());
    await context.setOffline(false);
  });

  test('home, brief, settings, playfield, pause, career and crew pass a serious/critical axe scan', async ({ page }) => {
    await boot(page);
    const scan = async (label: string) => {
      // Modal pop/opacity transitions change computed contrast while they run. Let the UI settle.
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const bad = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
      if (bad.length) {
        console.log(`AXE ${label}`, JSON.stringify(bad.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target) })), null, 2));
      }
      expect(bad, `axe ${label}`).toEqual([]);
    };
    await scan('home');
    await page.locator('[data-action="open-next"]').click();
    await page.waitForTimeout(150);
    await scan('brief');
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
    await page.waitForTimeout(900);
    await scan('playfield');
    await page.locator('[data-action="pause"]').click();
    await page.waitForTimeout(150);
    await scan('pause');
    await page.locator('[data-action="pause-home"]').click();
    await page.waitForTimeout(250);
    await page.locator('[data-action="nav-settings"]').click();
    await page.waitForTimeout(250);
    await scan('settings');
    await page.locator('[data-action="nav-career"]').click();
    await page.waitForTimeout(250);
    await scan('career');
    await page.locator('[data-action="nav-crew"]').click();
    await page.waitForTimeout(250);
    await scan('crew');
    await page.locator('[data-action="crew-locker"]').click();
    await page.waitForTimeout(250);
    await scan('locker');
    await page.locator('[data-action="nav-workshop"]').click();
    await page.waitForTimeout(250);
    await scan('jobs');
  });


  test('the supplied Night Shift menu bed loads as a real looping menu bed', async ({ page }) => {
    await boot(page);
    await page.locator('[data-action="nav-settings"]').click();
    await page.waitForFunction(
      () => {
        const audio = (window as any).__loadout.audio;
        return audio.getAudioDebugState().music.playingCue === 'menu' && audio.musicSource?.buffer?.duration > 50;
      },
      undefined,
      { timeout: 20_000 },
    );
    const music = await page.evaluate(() => {
      const audio = (window as any).__loadout.audio;
      const dbg = audio.getAudioDebugState().music;
      return {
        loaded: Boolean(audio.musicSource),
        loop: audio.musicSource?.loop,
        duration: audio.musicSource?.buffer?.duration,
        channels: audio.musicSource?.buffer?.numberOfChannels,
        contextState: audio.context?.state,
        loadStarted: audio.musicLoadStarted,
        synthTimer: audio.musicTimer,
        source: dbg.source,
        track: dbg.actualTrack,
        loopEnd: dbg.loopEnd,
      };
    });
    expect(music.loaded).toBe(true);
    expect(music.loop).toBe(true);
    expect(music.source).toBe('pack');
    expect(music.track).toContain('audio/packs/music/menu.m4a');
    expect(music.loopEnd).toBeCloseTo(57.31, 1);
    expect(music.duration).toBeGreaterThan(55);
    expect(music.duration).toBeLessThan(60);
    expect(music.channels).toBe(2);
    expect(music.contextState).toBe('running');
    expect(music.loadStarted).toBe(true);
    expect(music.synthTimer).toBeNull();
  });

  test('locking the screen suspends the music and returning resumes it', async ({ page }) => {
    await startFirstLevel(page);
    await page.waitForFunction(
      () => {
        const audio = (window as any).__loadout.audio;
        return audio.musicSource?.buffer?.duration > 40 && audio.context?.state === 'running';
      },
      undefined,
      { timeout: 15_000 },
    );

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.audio.context.state)).toBe('suspended');
    await expect(page.locator('.modal-kicker')).toHaveText('SHIFT PAUSED');

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.audio.context.state)).toBe('running');
  });

  test('the procedural soundtrack remains the fallback if the bundled theme cannot load', async ({ page }) => {
    // Block at window.fetch level: a service worker can satisfy page.route() from its cache.
    // Both the new pack (primary) and the old Suno beds (fallback) must fail for the synth to take over.
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) => /audio\/packs\/music\/|doors-horn-lovely(?:-loading-mix)?\.(mp3|m4a)/.test(String(input))
        ? Promise.reject(new Error('theme blocked for fallback test'))
        : originalFetch(input, init);
    });
    await startFirstLevel(page);
    await page.waitForFunction(() => (window as any).__loadout.audio.musicTimer !== null, undefined, { timeout: 15_000 });
    const music = await page.evaluate(() => {
      const audio = (window as any).__loadout.audio;
      return { synthTimer: audio.musicTimer, recordedSource: audio.musicSource, source: audio.getAudioDebugState().music.source };
    });
    expect(music.synthTimer).not.toBeNull();
    expect(music.recordedSource).toBeNull();
    expect(music.source).toBe('synth');
  });


  test('one V3 Jim stands beside the truck, gestures and wears the chosen crew kit', async ({ page }) => {
    test.setTimeout(180_000);
    await startFirstLevel(page);
    const jim = () => page.evaluate(() => {
      const root = (window as any).__loadout.scene.gafferRig.root;
      const drawn: string[] = [];
      root.traverseVisible((o: any) => { if (o.isMesh) drawn.push(o.name); });
      const hand = root.getObjectByName('handR');
      root.updateMatrixWorld(true);
      const kits: string[] = [];
      root.getObjectByName('jim_v3')?.traverse((o: any) => { if (o.isMesh && o.material.userData.crewKit) kits.push(o.material.userData.crewKit); });
      return { drawn, handY: hand ? hand.matrixWorld.elements[13] : 0, at: root.position.toArray(), kits };
    });
    await expect.poll(async () => (await jim()).drawn.length, { timeout: 15_000 }).toBeGreaterThan(0);
    await jimOnHisMark(page);
    const start = await jim();
    expect(start.drawn.every((name) => name.startsWith('Jim_'))).toBe(true);
    expect(start.kits).toEqual([]);
    // His opening gesture is 2.5 s of game time, which GitHub's Chromium stretches past 20 s at 2 to 3 pictures a second.
    await expect.poll(async () => (await jim()).handY, { timeout: 60_000 }).toBeLessThan(0.4);
    // Watched on every drawn frame: a slow machine can draw the whole wave between two outside checks.
    await page.evaluate(() => {
      const rig = (window as any).__loadout.scene.gafferRig, hand = rig.root.getObjectByName('handR');
      (window as any).__wave = 0;
      const look = () => { (window as any).__wave = Math.max((window as any).__wave, hand.matrixWorld.elements[13]); requestAnimationFrame(look); };
      look(); rig.react('wave', 2);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__wave), { timeout: 15_000 }).toBeGreaterThan(1);
    expect((await jim()).at).toEqual(start.at);
    await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.debugSetProgress(100, 3);
      app.pickCrewKit('pink');
      app.showScreen('home');
    });
    await expect.poll(async () => (await jim()).kits).toEqual(expect.arrayContaining(['vest:#ff5fa2', 'hat:#ffd52d']));
  });

  test.describe('without the offline copy', () => {
    // The game's own offline store would answer for him and the block would block nothing.
    test.use({ serviceWorkers: 'block' });
    test('a blocked Jim download never brings back a different-looking Jim', async ({ page }) => {
      await page.route(/jim-v3-mobile-[^/]+\.glb/, (route) => route.abort());
      await startFirstLevel(page);
      await page.waitForTimeout(1500);
      // No Jim yet means no body at all, never the plain timing parts behind him.
      expect(await page.evaluate(() => {
        const drawn: string[] = [];
        (window as any).__loadout.scene.gafferRig.root.traverseVisible((part: any) => { if (part.isMesh || part.isSprite) drawn.push(part.name); });
        return drawn;
      })).toEqual([]);
    });
  });
});
