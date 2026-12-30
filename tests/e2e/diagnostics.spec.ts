import { expect as baseExpect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * DEVICE DIAGNOSTICS — v2.3 developer panel E2E.
 *
 * These tests drive the real built preview and the real game/audio engines.
 * They prove:
 *  1. normal players get no diagnostics DOM, global or lazy chunk (off by default);
 *  2. the hidden 7-tap version gesture and `?diag=1` lazy-load and open the panel;
 *  3. live telemetry updates from the panel's rAF probe;
 *  4. Gaffer take A/B, Yard one-shot + loop and the music loop test use the real engine;
 *  5. the 25-vehicle catalog, fit reports and the real Vehicle Asset Studio open/select/close;
 *  6. a short debug soak runs: double-start refused, samples bounded, saves restored, report valid;
 *  7. closing returns the game cleanly and opening over a live shift pauses/resumes it.
 *
 * The headless Chromium software renderer is extremely slow (≈1 fps) in CI/sandbox, so
 * action timeouts and per-test budgets are generous. No test waits for a real 10/20/30-minute
 * soak — the three real-time buttons are verified to exist/enable and debug short runs are used.
 */

const expect = baseExpect.configure({ timeout: 30_000 });

test.use({ serviceWorkers: 'block' });

// The real buttons always run 10/20/30 minutes. Tests must never launch one.
const REAL_SOAK_BUTTONS = ['10', '20', '30'];

async function waitForApp(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
}

async function waitForDiagOpen(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as any).__loadoutDiag) && (window as any).__loadoutDiag.state().open === true,
    undefined,
    { timeout: 60_000 },
  );
  await expect(page.locator('#loadout-diag')).toBeVisible();
}

async function openDiag(page: Page): Promise<void> {
  await page.goto('/?diag=1', { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await waitForDiagOpen(page);
}

/** DOM-level click for heavy list rows and tabs: avoids Playwright actionability stalls at ~1 fps. */
async function domClick(page: Page, selector: string): Promise<void> {
  const clicked = await page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return false;
    el.click();
    return true;
  }, selector);
  expect(clicked, `element exists for DOM click: ${selector}`).toBe(true);
}

/** Set an input/select value and fire the same input/change events a real edit would. */
async function setInputValue(page: Page, selector: string, value: string): Promise<void> {
  const ok = await page.evaluate(
    ([sel, val]) => {
      const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(sel);
      if (!el) return false;
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    [selector, value],
  );
  expect(ok, `input exists: ${selector}`).toBe(true);
}

/** Read rendered text without Playwright actionability waits (headless Chromium can be at ~1 fps). */
async function textOf(page: Page, selector: string): Promise<string> {
  return page.evaluate((sel) => document.querySelector<HTMLElement>(sel)?.innerText ?? '', selector);
}

async function closeHeader(page: Page): Promise<void> {
  await domClick(page, ".diag-header [data-diag-action=\"close\"]");
  await page.waitForFunction(() => (window as any).__loadoutDiag.state().open === false, undefined, { timeout: 30_000 });
  await expect(page.locator('#loadout-diag')).toBeHidden();
}

function attachErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe('Device diagnostics — hidden by default, lazy-loaded on opt-in', () => {
  test('normal load loads no diagnostics; the 7-tap pill and ?diag=1 open it; telemetry updates; close/reopen is clean', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = attachErrorCollector(page);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    // --- Normal players: no panel, no global, no diagnostics chunk request/DOM.
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitForApp(page);
    await expect(page.locator('#loadout-diag')).toHaveCount(0);
    expect(await page.evaluate(() => typeof (window as any).__loadoutDiag)).toBe('undefined');
    expect(await page.evaluate(() => document.documentElement.classList.contains('diag-open'))).toBe(false);
    await page.waitForTimeout(1_500);
    expect(requests.filter((url) => /diagnostics/i.test(url))).toEqual([]);
    expect(
      await page.evaluate(
        () => document.querySelectorAll('script[src*="diagnostics"], link[href*="diagnostics"], #loadout-diag').length,
      ),
    ).toBe(0);

    // --- 7 taps on the version pill within 2.5 s → hidden opt-in (tab-scoped flag) + lazy import.
    await page.evaluate(() => {
      const pill = document.getElementById('version-pill');
      for (let i = 0; i < 7; i += 1) pill?.click();
    });
    await waitForDiagOpen(page);
    expect(requests.some((url) => /diagnostics-panel-[^/]+\.js(\?|$)/.test(url))).toBe(true);
    expect(requests.some((url) => /diagnostics-panel-[^/]+\.css(\?|$)/.test(url))).toBe(true);
    expect(await page.evaluate(() => sessionStorage.getItem('loadout.diag'))).toBe('1');
    expect(await page.evaluate(() => (window as any).__loadoutDiag.enabled)).toBe(true);
    expect(await page.evaluate(() => (window as any).__loadout.inert)).toBe(true);

    // --- Live telemetry updates from the panel's own rAF probe.
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadoutDiag.getTelemetry().stats.samples), { timeout: 45_000 })
      .toBeGreaterThan(0);
    const first = await page.evaluate(() => {
      const t = (window as any).__loadoutDiag.getTelemetry();
      return { frames: t.frameCount, samples: t.stats.samples, avgMs: t.stats.avgMs, p95Ms: t.stats.p95Ms, p99Ms: t.stats.p99Ms };
    });
    expect(first.samples).toBeGreaterThan(0);
    expect(first.avgMs).toBeGreaterThan(0);
    expect(first.p95Ms).toBeGreaterThanOrEqual(first.avgMs);
    expect(first.p99Ms).toBeGreaterThanOrEqual(first.p95Ms);
    await page.waitForTimeout(1_500);
    const second = await page.evaluate(() => (window as any).__loadoutDiag.getTelemetry().frameCount);
    expect(second).toBeGreaterThan(first.frames);
    await expect(page.locator('[data-diag-ref="tel-fps"]')).not.toHaveText('--');
    await expect(page.locator('[data-diag-ref="tel-total"]')).not.toHaveText('--');
    const canvas = await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('[data-diag-ref="tel-graph"]');
      return c ? { width: c.width, height: c.height } : null;
    });
    expect(canvas?.width ?? 0).toBeGreaterThan(0);
    expect(canvas?.height ?? 0).toBeGreaterThan(0);
    const telemetryDom = await textOf(page, '[data-diag-ref="tel-ua"]');
    expect(telemetryDom.length).toBeGreaterThan(10);
    // Renderer and device rows are populated (not placeholders).
    await expect(page.locator('[data-diag-ref="tel-draws"]')).not.toHaveText('—');
    await expect(page.locator('[data-diag-ref="tel-q-effective"]')).not.toHaveText('—');
    await expect(page.locator('[data-diag-ref="tel-gpu-source"]')).not.toHaveText('—');

    // --- Close returns the page to the normal state.
    await closeHeader(page);
    expect(
      await page.evaluate(() => ({
        open: (window as any).__loadoutDiag.state().open,
        inert: (window as any).__loadout.inert,
        diagClass: document.documentElement.classList.contains('diag-open'),
        hidden: (document.querySelector('#loadout-diag') as HTMLElement | null)?.hidden,
      })),
    ).toEqual({ open: false, inert: false, diagClass: false, hidden: true });

    // --- ?diag=1 auto-opens on a fresh navigation; tab switching and footer close work.
    await openDiag(page);
    expect(await page.evaluate(() => (window as any).__loadoutDiag.state().activeTab)).toBe('telemetry');
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"audio\"]");
    await expect(page.locator('#diag-panel-audio')).toBeVisible();
    await expect(page.locator('[data-diag-ref="aud-avail"]')).toContainText('engine');
    await expect(page.locator('[data-diag-ref="aud-context"]')).not.toHaveText('—');
    await domClick(page, ".diag-footer [data-diag-action=\"close\"]");
    await page.waitForFunction(() => (window as any).__loadoutDiag.state().open === false, undefined, { timeout: 30_000 });
    await expect(page.locator('#loadout-diag')).toBeHidden();

    expect(errors, 'no page errors across normal load, opt-in, telemetry and close').toEqual([]);
  });
});

test.describe('Device diagnostics — real audio engine auditions', () => {
  test('audio status, Gaffer A/B, Yard one-shot + loop and the music loop test all use the real engine', async ({ page }) => {
    test.setTimeout(600_000);
    const errors = attachErrorCollector(page);
    await openDiag(page);

    // ---------------- Audio status tab ----------------
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"audio\"]");
    await expect(page.locator('#diag-panel-audio')).toBeVisible();
    await expect(page.locator('[data-diag-ref="aud-avail"]')).toContainText('engine');
    await domClick(page, "[data-diag-action=\"audio-unlock\"]");
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().contextState), { timeout: 45_000 })
      .toBe('running');
    await expect(page.locator('[data-diag-ref="aud-context"]')).toHaveText('running');
    await expect(page.locator('[data-diag-ref="aud-unlocked"]')).toHaveText('yes');
    await expect(page.locator('[data-diag-ref="aud-int-doc"]')).toContainText('visible');
    // Headings are text-transform: uppercase, so compare the rendered (uppercased) text.
    const audioDom = (await textOf(page, '#diag-panel-audio')).toUpperCase();
    for (const needle of ['VOICE / GAFFER', 'MUSIC', 'YARD (SFX, LOOPS, AMBIENCE)', 'INTERRUPTION / BACKGROUND STATUS', 'VISIBILITY & FOCUS LOG']) {
      expect(audioDom, `audio tab shows ${needle}`).toContain(needle);
    }

    // ---------------- Gaffer audition: 100 cues, search/filter, real take A + take B ----------------
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"gaffer\"]");
    await expect(page.locator('#diag-panel-gaffer')).toBeVisible();
    await expect(page.locator('[data-cue-row]')).toHaveCount(100);
    await expect(page.locator('[data-diag-ref="gaffer-count"]')).toHaveText('100 of 100 cues');
    await expect(page.locator('[data-diag-ref="gaffer-capability"]')).toHaveText('exact take A/B');

    // Search filters the list without losing the input (event delegation, no full re-render).
    await setInputValue(page, '[data-diag-input="gaffer-search"]', 'tutorial');
    await expect(page.locator('[data-cue-row]')).toHaveCount(15);
    await expect(page.locator('[data-diag-ref="gaffer-count"]')).toHaveText('15 of 100 cues');
    await setInputValue(page, '[data-diag-input="gaffer-search"]', '');
    await expect(page.locator('[data-cue-row]')).toHaveCount(100);
    // Category chip + optional filter.
    await domClick(page, "[data-diag-action=\"gaffer-category\"][data-category=\"secret\"]");
    await expect(page.locator('[data-cue-row]')).toHaveCount(5);
    await domClick(page, "[data-diag-action=\"gaffer-category\"][data-category=\"all\"]");
    await expect(page.locator('[data-cue-row]')).toHaveCount(100);
    await setInputValue(page, '[data-diag-input="gaffer-optional"]', 'optional');
    const optionalRows = await page.locator('[data-cue-row]').count();
    expect(optionalRows).toBeGreaterThan(0);
    expect(optionalRows).toBeLessThan(100);
    await setInputValue(page, '[data-diag-input="gaffer-optional"]', 'all');
    await expect(page.locator('[data-cue-row]')).toHaveCount(100);

    // Take A via the row button → real engine audition, counts increment, last delivery shown in the panel.
    const voiceBefore = await page.evaluate(() => {
      const d = (window as any).__loadout.audio.getAudioDebugState();
      return { auditions: d.counters.voiceAuditions ?? 0, deliveries: d.voice.deliveries };
    });
    await domClick(page, "[data-cue-row=\"tutorial.open\"] [data-diag-action=\"gaffer-play\"][data-take=\"0\"]");
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const a = (window as any).__loadout.audio;
            const d = a.getAudioDebugState();
            return {
              lastEvent: d.voice.lastEvent,
              auditions: d.counters.voiceAuditions ?? 0,
              playback: a.getVoicePlaybackState?.() ?? null,
            };
          }),
        { timeout: 45_000 },
      )
      .toMatchObject({ lastEvent: 'tutorial.open' });
    const afterA = await page.evaluate(() => {
      const a = (window as any).__loadout.audio;
      const d = a.getAudioDebugState();
      return { auditions: d.counters.voiceAuditions ?? 0, lastEvent: d.voice.lastEvent, p: a.getVoicePlaybackState?.() ?? null };
    });
    expect(afterA.auditions).toBeGreaterThan(voiceBefore.auditions);
    expect(afterA.lastEvent).toBe('tutorial.open');
    await expect(page.locator('[data-diag-ref="gaffer-last"]')).toContainText('tutorial.open');
    if (afterA.p && afterA.p.event === 'tutorial.open') expect(afterA.p.audition).toBe(true);

    // Take B via the public API (same path the button uses); the panel must show "take B".
    const takeB = await page.evaluate(async () => {
      const api = (window as any).__loadoutDiag;
      const audio = (window as any).__loadout.audio;
      await api.stopVoice();
      const result = await api.auditionGaffer('banter.tea', 1);
      const d = audio.getAudioDebugState();
      const p = audio.getVoicePlaybackState?.() ?? null;
      return { result, lastEvent: d.voice.lastEvent, currentEvent: d.voice.currentEvent, take: d.voice.currentTake, auditions: d.counters.voiceAuditions ?? 0, p };
    });
    expect(takeB.result.ok).toBe(true);
    expect(takeB.lastEvent).toBe('banter.tea');
    expect(takeB.auditions).toBeGreaterThanOrEqual(afterA.auditions + 1);
    await expect(page.locator('[data-diag-ref="gaffer-last"]')).toContainText('banter.tea · B');
    if (takeB.currentEvent === 'banter.tea') {
      expect(takeB.take, 'exact take B was requested through auditionGaffer(event, 1)').toBe(1);
      expect(takeB.p?.audition ?? true).toBe(true);
    }
    // Unknown cues are rejected by the panel API without throwing.
    const invalid = await page.evaluate(() => (window as any).__loadoutDiag.auditionGaffer('not.a.real.cue', 0));
    expect(invalid.ok).toBe(false);
    expect(String(invalid.error)).toContain('Unknown');
    await page.evaluate(() => (window as any).__loadoutDiag.stopVoice());
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().voice.active), { timeout: 20_000 }).toBe(false);

    // ---------------- Yard SFX: 77 sounds, grouped, one-shot + loop start/stop ----------------
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"sfx\"]");
    await expect(page.locator('#diag-panel-sfx')).toBeVisible();
    await expect(page.locator('[data-sfx-row]')).toHaveCount(77);
    await expect(page.locator('[data-sfx-row="kit.drape_drop"]')).toHaveCount(1);
    await expect(page.locator('[data-sfx-row="venue.night_yard"]')).toHaveCount(1);
    await expect(page.locator('[data-diag-action="sfx-group"][data-group="machine"]')).toContainText('24');
    await expect(page.locator('[data-diag-action="sfx-group"][data-group="kit"]')).toContainText('33');
    await expect(page.locator('[data-diag-action="sfx-group"][data-group="venue"]')).toContainText('10');
    await expect(page.locator('[data-diag-action="sfx-group"][data-group="animal"]')).toContainText('10');
    await domClick(page, "[data-diag-action=\"sfx-group\"][data-group=\"venue\"]");
    await expect(page.locator('[data-sfx-row]')).toHaveCount(10);
    await domClick(page, "[data-diag-action=\"sfx-group\"][data-group=\"all\"]");
    await expect(page.locator('[data-sfx-row]')).toHaveCount(77);
    await setInputValue(page, '[data-diag-input="sfx-search"]', 'reverse');
    await expect(page.locator('[data-sfx-row]')).toHaveCount(1);
    await setInputValue(page, '[data-diag-input="sfx-search"]', '');

    const yardBefore = await page.evaluate(() => {
      const d = (window as any).__loadout.audio.getAudioDebugState();
      return { plays: d.yard.plays, failures: d.yard.failures, loops: d.yard.activeLoops };
    });
    await domClick(page, "[data-sfx-row=\"machine.reverse_beep\"] [data-diag-action=\"sfx-play\"]");
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const a = (window as any).__loadout.audio;
            const d = a.getAudioDebugState();
            return {
              plays: d.yard.plays,
              last: document.querySelector('[data-diag-ref="sfx-last"]')?.textContent ?? '',
              status: a.getYardSoundStatus?.('machine.reverse_beep') ?? null,
            };
          }),
        { timeout: 60_000 },
      )
      .toMatchObject({ last: expect.stringContaining('machine.reverse_beep') });
    const yardAfter = await page.evaluate(() => {
      const a = (window as any).__loadout.audio;
      const d = a.getAudioDebugState();
      return {
        plays: d.yard.plays,
        failures: d.yard.failures,
        status: a.getYardSoundStatus?.('machine.reverse_beep') ?? null,
        last: document.querySelector('[data-diag-ref="sfx-last"]')?.textContent ?? '',
      };
    });
    expect(yardAfter.plays).toBeGreaterThan(yardBefore.plays);
    expect(yardAfter.last).not.toContain('failed');
    expect(yardAfter.status).toBe('cached');

    // Loop start/stop on a real looping sample.
    await domClick(page, "[data-sfx-row=\"machine.diesel_idle\"] [data-diag-action=\"sfx-loop\"]");
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().yard.activeLoops), { timeout: 45_000 })
      .toBeGreaterThanOrEqual(1);
    await expect(page.locator('[data-diag-ref="sfx-loop-count"]')).toContainText('1 loop active');
    await domClick(page, "[data-sfx-row=\"machine.diesel_idle\"] [data-diag-action=\"sfx-loop-stop\"]");
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().yard.activeLoops), { timeout: 30_000 })
      .toBe(0);
    await expect(page.locator('[data-diag-ref="sfx-loop-count"]')).toContainText('0 loops active');

    // ---------------- Music: real cue playback, 2-wrap loop test, stop ----------------
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"music\"]");
    await expect(page.locator('#diag-panel-music')).toBeVisible();
    await expect(page.locator('[data-music-card]')).toHaveCount(3);
    await domClick(page, "[data-diag-action=\"music-play\"][data-cue=\"menu\"]");
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const d = (window as any).__loadout.audio.getAudioDebugState();
            return { requested: d.music.requestedCue, playing: d.music.playingCue, source: d.music.source, loopEnd: d.music.loopEnd };
          }),
        { timeout: 60_000 },
      )
      .toMatchObject({ requested: 'menu', playing: 'menu', source: 'pack' });
    await expect(page.locator('[data-diag-ref="music-requested"]')).toContainText('menu → menu');

    await domClick(page, "[data-diag-action=\"music-loop-test\"]");
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadoutDiag.getMusicLoopTest().status), { timeout: 120_000 })
      .toBe('completed');
    const loopTest = await page.evaluate(() => (window as any).__loadoutDiag.getMusicLoopTest());
    expect(loopTest.error).toBeNull();
    expect(loopTest.targetLoops).toBe(2);
    expect(loopTest.loopsCompleted).toBe(2);
    expect(loopTest.loopEndSec).toBeCloseTo(57.31, 1);
    expect(loopTest.loopStartSec).toBe(0);
    expect(loopTest.positionSource).toBe('engine');
    expect(loopTest.loopCountSource).toBe('engine');
    expect(loopTest.loopsObservedEnd).toBeGreaterThanOrEqual(1);
    expect(typeof loopTest.seamMode).toBe('string');
    expect(loopTest.seamCrossfadeMs).toBeGreaterThanOrEqual(0);
    await expect(page.locator('[data-diag-ref="music-test-card"]')).toContainText('completed');
    await expect(page.locator('[data-diag-ref="music-test-card"]')).toContainText('2 / 2');

    // Stop music (real stopMusic path), then closing the panel must restart the game's cue.
    await domClick(page, "[data-diag-action=\"music-stop\"]");
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const d = (window as any).__loadout.audio.getAudioDebugState();
            return { playing: d.music.playingCue, stops: d.music.stops };
          }),
        { timeout: 30_000 },
      )
      .toMatchObject({ playing: null });
    expect(await page.evaluate(() => (window as any).__loadout.audio.getAudioDebugState().music.stops)).toBeGreaterThanOrEqual(1);

    await closeHeader(page);
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const m = (window as any).__loadout.audio.getAudioDebugState().music;
            return { requested: m.requestedCue, playing: m.playingCue, loading: m.loading };
          }),
        { timeout: 45_000 },
      )
      .toMatchObject({ requested: 'menu', playing: 'menu', loading: false });
    expect(await page.evaluate(() => ({ inert: (window as any).__loadout.inert, screen: (window as any).__loadout.getDebugState().screen }))).toEqual({ inert: false, screen: 'home' });
    expect(errors).toEqual([]);
  });
});

test.describe('Device diagnostics — vehicle inspection and fit reports', () => {
  test('lists 25 vehicles / 23 GLBs, shows fleet bay fit reports, selects in the real studio and closes cleanly', async ({ page }) => {
    test.setTimeout(420_000);
    const errors = attachErrorCollector(page);
    await openDiag(page);

    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"vehicles\"]");
    await expect(page.locator('#diag-panel-vehicles')).toBeVisible();
    await expect(page.locator('[data-vehicle-row]')).toHaveCount(25);
    await expect(page.locator('[data-diag-ref="veh-counts"]')).toContainText('25 vehicles');
    await expect(page.locator('[data-diag-ref="veh-counts"]')).toContainText('23 GLBs');
    await expect(page.locator('[data-diag-ref="veh-counts"]')).toContainText('2 procedural-only');
    // The two procedural-only entries are present and labelled.
    const catalog = await page.evaluate(() => {
      return Array.from(document.querySelectorAll<HTMLElement>('[data-vehicle-row]')).map((row) => ({
        id: row.dataset.vehicleRow,
        text: row.textContent ?? '',
        state: row.querySelector<HTMLElement>('[data-vehicle-state]')?.textContent ?? '',
      }));
    });
    expect(catalog).toHaveLength(25);
    expect(catalog.find((row) => row.id === 'counterbalance')?.text).toContain('F25');
    expect(catalog.find((row) => row.id === 'counterbalance')?.text).toContain('4,776 tris');
    expect(catalog.find((row) => row.id === 'curtain18')?.text).toContain('procedural');
    expect(catalog.find((row) => row.id === 'crane18')?.text).toContain('procedural');

    // Search narrows the list (F25 is unique to counterbalance).
    await setInputValue(page, '[data-diag-input="veh-search"]', 'F25');
    await expect(page.locator('[data-vehicle-row]')).toHaveCount(1);
    await expect(page.locator('[data-vehicle-row]')).toHaveAttribute('data-vehicle-row', 'counterbalance');
    await setInputValue(page, '[data-diag-input="veh-search"]', '');
    await expect(page.locator('[data-vehicle-row]')).toHaveCount(25);

    // Fleet bay fit reports: the real fleet-fit module is loaded lazily by the panel
    // (5 career + 6 flatbed planned rows) and runtime rows overlay once a rig exists.
    await expect.poll(async () => page.evaluate(() => (window as any).__loadoutDiag.state().fitRows), { timeout: 30_000 }).toBeGreaterThanOrEqual(11);
    await expect(page.locator('[data-diag-ref="veh-fit"]')).toContainText('Career fit rows');
    await expect(page.locator('[data-diag-ref="veh-fit"]')).toContainText('Flatbed fit rows');
    await expect(page.locator('[data-diag-ref="veh-fit"]')).toContainText('fit ok');
    await expect(page.locator('[data-diag-ref="veh-fit-source"]')).not.toHaveText('no fit API yet');

    // Selecting a vehicle opens the real Vehicle Asset Studio on it.
    await domClick(page, "[data-vehicle-row=\"counterbalance\"] [data-diag-action=\"vehicle-select\"]");
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.showroom?.getDebugState?.().vehicleId ?? null), { timeout: 90_000 })
      .toBe('counterbalance');
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const state = (window as any).__loadout.showroom?.getDebugState?.();
            return state ? `${state.ready}:${state.fleet.status}` : 'none';
          }),
        { timeout: 90_000 },
      )
      .toMatch(/^(true):(glb|fallback)$/);
    const studio = await page.evaluate(() => {
      const s = (window as any).__loadout.showroom.getDebugState();
      return { vehicleId: s.vehicleId, fleet: s.fleet, errors: s.errors };
    });
    expect(studio.vehicleId).toBe('counterbalance');
    expect(['glb', 'fallback']).toContain(studio.fleet.status);
    expect(await page.evaluate(() => (window as any).__loadoutDiag.state().studioOpenedByDiag)).toBe(true);
    await expect(page.locator('[data-diag-ref="veh-active-studio"]')).toContainText('counterbalance');
    await expect(page.locator('[data-diag-ref="veh-studio-fleet"]')).toContainText(studio.fleet.status);
    await expect(page.locator('[data-vehicle-row="counterbalance"]')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('[data-vehicle-row="counterbalance"] [data-vehicle-active-tag]')).toBeVisible();
    await expect(page.locator('[data-diag-ref="veh-message"]')).toContainText('Opened Vehicle Asset Studio on counterbalance');
    // The active career truck is reported separately (the default career rig is present on Home).
    await expect(page.locator('[data-diag-ref="veh-career"]')).not.toHaveText('—');

    // While a studio is open, telemetry reads the active overlay renderer.
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"telemetry\"]");
    await expect(page.locator('[data-diag-ref="tel-renderer-src"]')).toHaveText('showroom renderer');
    await expect(page.locator('[data-diag-ref="tel-draws"]')).not.toHaveText('N/A');
    // Back to vehicles, fit reports now include at least one measured row from the live rigs.
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"vehicles\"]");
    await domClick(page, "[data-diag-action=\"vehicle-refresh\"]");
    await expect(page.locator('[data-diag-ref="veh-fit"]')).toContainText('measured');

    // Closing the panel closes the studio it opened and returns to Home cleanly.
    await closeHeader(page);
    await expect.poll(async () => page.evaluate(() => Boolean((window as any).__loadout.showroom)), { timeout: 30_000 }).toBe(false);
    expect(
      await page.evaluate(() => {
        const app = (window as any).__loadout;
        return { screen: app.getDebugState().screen, inert: app.inert, modal: app.getDebugState().modalKind };
      }),
    ).toEqual({ screen: 'home', inert: false, modal: null });
    expect(errors).toEqual([]);
  });
});

test.describe('Device diagnostics — soak tests and report export', () => {
  test('short debug soak: real Job 001 scenario, double-start refused, bounded samples, saves restored, valid JSON/Markdown export', async ({ page }) => {
    test.setTimeout(540_000);
    const errors = attachErrorCollector(page);
    await openDiag(page);

    // The three real-time buttons exist with the right minute labels and are not replaced by debug durations.
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"soak\"]");
    await expect(page.locator('#diag-panel-soak')).toBeVisible();
    const minuteButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[data-diag-action="soak-start"]')).map((button) => ({
        minutes: button.dataset.minutes,
        text: button.textContent ?? '',
        disabled: button.disabled,
      })),
    );
    expect(minuteButtons.map((button) => button.minutes)).toEqual(REAL_SOAK_BUTTONS);
    for (const button of minuteButtons) {
      expect(button.text).toContain(button.minutes ?? '');
      expect(button.text).toContain('real clock');
      expect(button.disabled).toBe(false);
    }
    // Starting with a value that is not 10/20/30 (and no debug seconds) is refused.
    const invalidMinutes = await page.evaluate(() => (window as any).__loadoutDiag.startSoak({ minutes: 5 }));
    expect(invalidMinutes.ok).toBe(false);
    expect(String(invalidMinutes.error)).toContain('10, 20 or 30');

    // Pre-soak saves/state (must be identical after the soak).
    const before = await page.evaluate(() => ({
      save: localStorage.getItem('loadout.save.v1'),
      shift: localStorage.getItem('loadout.active-shift.v1'),
      forklift: localStorage.getItem('loadout.forklift.v1'),
      screen: (window as any).__loadout.getDebugState().screen,
    }));
    expect(before.screen).toBe('home');

    // Start the short debug soak (never a real 10/20/30-minute run in CI).
    const started = await page.evaluate(() => (window as any).__loadoutDiag.startSoak({ seconds: 8 }));
    expect(started.ok).toBe(true);
    expect(typeof started.id).toBe('string');
    // A second start while active is refused; the UI buttons are disabled; no second session starts.
    const duplicate = await page.evaluate(() => (window as any).__loadoutDiag.startSoak({ seconds: 8 }));
    expect(duplicate.ok).toBe(false);
    expect(String(duplicate.error)).toContain('already running');
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadoutDiag.state().soak.active), { timeout: 30_000 })
      .toBe(true);
    const soakUi = await page.evaluate(() => ({
      disabled: Array.from(document.querySelectorAll<HTMLButtonElement>('[data-diag-action="soak-start"]')).every((button) => button.disabled),
      stopDisabled: (document.querySelector<HTMLButtonElement>('[data-diag-action="soak-stop"]')?.disabled ?? false),
      scenarioDisabled: (document.querySelector<HTMLSelectElement>('[data-diag-input="soak-scenario"]')?.disabled ?? false),
      state: (window as any).__loadoutDiag.state().soak,
      statusText: document.querySelector('[data-soak-status]')?.textContent ?? '',
    }));
    expect(soakUi.disabled).toBe(true);
    expect(soakUi.stopDisabled).toBe(false);
    expect(soakUi.scenarioDisabled).toBe(true);
    expect(soakUi.state.debug).toBe(true);
    expect(soakUi.state.scenario).toBe('career-job001');
    expect(soakUi.state.remainingMs).toBeGreaterThanOrEqual(0);
    expect(soakUi.state.remainingMs).toBeLessThanOrEqual(8_000);
    expect(soakUi.statusText).not.toContain('IDLE');
    // The running scenario is a real live game screen (not a mock).
    const scenario = await page.evaluate(() => {
      const d = (window as any).__loadout.getDebugState();
      return { screen: d.screen, playMode: d.playMode, level: d.playLevelId, modal: d.modalKind, play: d.play?.status ?? null };
    });
    expect(scenario.screen).toBe('game');
    expect(scenario.playMode).toBe('career');
    expect(scenario.modal).toBeNull();
    expect(scenario.play).toBe('playing');
    // Mid-run (or immediately after, if headless was very slow): the soak tab showed
    // a live status card with a countdown/progress, never the IDLE placeholder.
    const liveCard = await page.evaluate(() => {
      const card = document.querySelector('[data-soak-status]');
      return { status: card?.getAttribute('data-soak-status') ?? '', text: card?.textContent ?? '', hasCountdown: Boolean(document.querySelector('[data-diag-ref="soak-countdown"]')) };
    });
    expect(liveCard.status).not.toBe('idle');
    expect(liveCard.hasCountdown || /RUNNING|WARM-UP|COMPLETED/.test(liveCard.text)).toBe(true);

    // Wait for completion: wall-clock debug run, ~6 s + slow headless overhead.
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const state = (window as any).__loadoutDiag.state();
            return { sessions: state.soakSessions, active: state.soak.active, finishing: state.soak.finishing };
          }),
        { timeout: 150_000 },
      )
      .toEqual({ sessions: 1, active: false, finishing: false });

    const session = await page.evaluate(() => (window as any).__loadoutDiag.getSessions()[0]);
    expect(session.id).toBe(started.id);
    expect(session.status).toBe('completed');
    expect(session.debug).toBe(true);
    expect(session.scenario).toBe('career-job001');
    expect(session.requestedMs).toBe(8_000);
    expect(session.elapsedMs).toBeGreaterThanOrEqual(8_000);
    expect(session.samples.length).toBeGreaterThanOrEqual(1);
    expect(session.samples.length).toBeLessThanOrEqual(480);
    expect(session.summary.sampleCount).toBe(session.samples.length);
    expect(session.summary.avgFps).toBeGreaterThan(0);
    expect(session.summary.avgFrameMs).toBeGreaterThan(0);
    expect(session.summary.worstP95Ms).toBeGreaterThan(0);
    expect(session.saveUnchanged).toBe(true);
    expect(session.error).toBeNull();
    expect(session.hiddenMs).toBe(0);
    expect(session.visibilityEvents).toEqual([]);
    expect(['granted', 'denied', 'unsupported', 'released', 'not-requested']).toContain(session.wakeLock.status);
    expect(typeof session.wakeLock.supported).toBe('boolean');
    for (const sample of session.samples) {
      expect(sample.visible).toBe(true);
      expect(Number.isFinite(sample.fps)).toBe(true);
      expect(sample.drawCalls === null || sample.drawCalls > 0).toBe(true);
      expect(sample.triangles === null || sample.triangles > 0).toBe(true);
      expect(sample.audio === null || sample.audio.contextState === 'running' || sample.audio.contextState === null).toBe(true);
    }
    // Note: the audio context is never unlocked in this test (no gesture was required), so audio may be null/suspended — that is honest.

    // After the run: back on Home, scenario left, saves/shift/forklift storage byte-identical to before.
    const after = await page.evaluate(() => ({
      save: localStorage.getItem('loadout.save.v1'),
      shift: localStorage.getItem('loadout.active-shift.v1'),
      forklift: localStorage.getItem('loadout.forklift.v1'),
      screen: (window as any).__loadout.getDebugState().screen,
      play: (window as any).__loadout.getDebugState().play,
      showroom: Boolean((window as any).__loadout.showroom),
      forkliftInstance: Boolean((window as any).__loadout.forklift),
    }));
    expect(after.save).toBe(before.save);
    expect(after.shift).toBe(before.shift);
    expect(after.forklift).toBe(before.forklift);
    expect(after.screen).toBe('home');
    expect(after.play).toBeNull();
    expect(after.showroom).toBe(false);
    expect(after.forkliftInstance).toBe(false);
    expect(await page.evaluate(() => (window as any).__loadoutDiag.state().open)).toBe(true);
    // The completed session is visible in the Soak tab.
    await expect(page.locator('[data-soak-status]')).toContainText('COMPLETED');
    await expect(page.locator('[data-diag-ref="soak-sessions"]')).toContainText(started.id);

    // ---------------- Report export ----------------
    const report = await page.evaluate(() => (window as any).__loadoutDiag.exportReport());
    expect(report.schema).toBe('loadout.device-diagnostics/v1');
    expect(typeof report.generatedAt).toBe('string');
    expect(report.app.version, 'app version is read from the real build').toMatch(/^\d+\.\d+\.\d+/);
    expect(report.app.screen).toBe('home');
    expect(report.environment.userAgent.length).toBeGreaterThan(20);
    expect(report.environment.viewport).toEqual({ width: 390, height: 844 });
    expect(report.environment.dpr).toBe(1);
    expect(typeof report.environment.isIos).toBe('boolean');
    expect(typeof report.environment.isSafari).toBe('boolean');
    expect(typeof report.gpu.available).toBe('boolean');
    expect(report.settings).toHaveProperty('game');
    expect(report.settings).toHaveProperty('audio');
    expect(report.telemetry.summary.samples).toBeGreaterThan(0);
    expect(report.telemetry.frameCount).toBeGreaterThan(0);
    expect(Array.isArray(report.telemetry.history)).toBe(true);
    expect(report.telemetry.history.length).toBeGreaterThan(0);
    expect(report.audio.available).toBe(true);
    expect(report.audio.state).not.toBeNull();
    expect(report.audio).toHaveProperty('visibility');
    expect(report.soak.sessions).toHaveLength(1);
    expect(report.soak.sessions[0].id).toBe(started.id);
    expect(report.soak.sessions[0].samples.length).toBe(session.samples.length);
    expect(report.soak.sessions[0].samples.length).toBeGreaterThanOrEqual(1);
    expect(report.soak.sessions[0].summary.sampleCount).toBe(session.samples.length);
    expect(report.soak.active).toBeNull();
    expect(report.vehicles.total).toBe(25);
    expect(report.vehicles.glbCount).toBe(23);
    expect(report.vehicles.rows).toHaveLength(25);
    expect(report.vehicles.fleetFit).not.toBeNull();
    expect(report.vehicles.fleetFit.rows.length).toBeGreaterThanOrEqual(11);
    expect(report).toHaveProperty('audition');
    expect(Array.isArray(report.notes)).toBe(true);
    expect(report.notes.length).toBeGreaterThan(0);
    // Round-trip through JSON (proves finite numbers, no undefined / circular refs).
    const jsonText = JSON.stringify(report);
    expect(jsonText).not.toContain('undefined');
    expect(jsonText).not.toContain('NaN');
    const roundTrip = JSON.parse(jsonText);
    expect(roundTrip.schema).toBe(report.schema);
    expect(roundTrip.soak.sessions[0].id).toBe(started.id);

    // Markdown / text export options.
    const markdown = await page.evaluate(() => (window as any).__loadoutDiag.exportReport('markdown'));
    expect(typeof markdown).toBe('string');
    for (const heading of ['# LOAD OUT — Device diagnostics report', '## Live telemetry', '## Audio state', '## Soak sessions', '## Vehicles', '## Notes and limits']) {
      expect(markdown).toContain(heading);
    }
    expect(markdown).toContain(started.id);
    expect(markdown).toContain('8.0 s');
    expect(markdown).toContain('debug short run');
    const textReport = await page.evaluate(() => (window as any).__loadoutDiag.exportReport('text'));
    expect(textReport).toContain('Device and browser');
    expect(textReport).not.toContain('| ---');

    // Download via the real Blob + <a download> path (JSON), parsed back from disk.
    await domClick(page, "[data-diag-action=\"tab\"][data-tab=\"report\"]");
    await expect(page.locator('#diag-panel-report')).toBeVisible();
    await expect(page.locator('[data-diag-ref="report-preview"]')).toContainText('loadout.device-diagnostics/v1');
    const downloadPromise = page.waitForEvent('download', { timeout: 60_000 });
    await domClick(page, "[data-diag-action=\"report-download\"][data-format=\"json\"]");
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^loadout-diagnostics-.*\.json$/);
    const savedPath = await download.path();
    expect(savedPath).toBeTruthy();
    const saved = JSON.parse(readFileSync(savedPath!, 'utf8'));
    expect(saved.schema).toBe(report.schema);
    expect(saved.app.version).toBe(report.app.version);
    expect(saved.soak.sessions[0].id).toBe(started.id);
    expect(saved.vehicles.rows).toHaveLength(25);
    expect(saved.telemetry.history.length).toBeGreaterThan(0);

    // Markdown download via the same button path.
    const mdDownloadPromise = page.waitForEvent('download', { timeout: 60_000 });
    await domClick(page, "[data-diag-action=\"report-download\"][data-format=\"markdown\"]");
    const mdDownload = await mdDownloadPromise;
    expect(mdDownload.suggestedFilename()).toMatch(/^loadout-diagnostics-.*\.md$/);
    const mdPath = await mdDownload.path();
    const mdSaved = readFileSync(mdPath!, 'utf8');
    expect(mdSaved).toContain('# LOAD OUT — Device diagnostics report');
    expect(mdSaved).toContain('## Soak sessions');
    expect(mdSaved).toContain(started.id);

    // Close: panel hidden, game at Home, API still enabled for reopening, nothing left running.
    await closeHeader(page);
    expect(
      await page.evaluate(() => {
        const app = (window as any).__loadout;
        return {
          open: (window as any).__loadoutDiag.state().open,
          enabled: (window as any).__loadoutDiag.enabled,
          inert: app.inert,
          screen: app.getDebugState().screen,
          modal: app.getDebugState().modalKind,
          soakActive: (window as any).__loadoutDiag.state().soak.active,
        };
      }),
    ).toEqual({ open: false, enabled: true, inert: false, screen: 'home', modal: null, soakActive: false });
    expect(errors).toEqual([]);
  });
});

test.describe('Device diagnostics — pause/resume and visibility policy', () => {
  test('opening over an active shift pauses the clock and closing resumes it; save is untouched', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = attachErrorCollector(page);
    await openDiag(page);
    await closeHeader(page);
    await waitForApp(page);

    // Start Career Job 001 through the runtime debug entry (same startLevel path as the UI).
    await page.evaluate(() => (window as any).__loadout.debugStartCareer(1));
    await page.waitForFunction(
      () => {
        const d = (window as any).__loadout.getDebugState();
        return d.screen === 'game' && d.play?.status === 'playing';
      },
      undefined,
      { timeout: 45_000 },
    );
    await page.waitForTimeout(800);
    const preOpen = await page.evaluate(() => {
      const app = (window as any).__loadout;
      return { paused: app.play?.paused === true, elapsed: app.getDebugState().play?.elapsedSec ?? 0, modal: app.getDebugState().modalKind };
    });
    expect(preOpen.paused).toBe(false);
    expect(preOpen.modal).toBeNull();
    const saveBefore = await page.evaluate(() => localStorage.getItem('loadout.save.v1'));

    // Open the panel over the live shift.
    await page.evaluate(() => (window as any).__loadoutDiag.open());
    await waitForDiagOpen(page);
    const opened = await page.evaluate(() => {
      const app = (window as any).__loadout;
      return {
        pausedByUs: (window as any).__loadoutDiag.state().pausedForDiagnostics,
        paused: app.play?.paused === true,
        modal: app.getDebugState().modalKind,
        livebar: document.querySelector('[data-diag-ref="livebar-text"]')?.textContent ?? '',
      };
    });
    expect(opened.pausedByUs).toBe('session');
    expect(opened.paused).toBe(true);
    expect(opened.modal).toBeNull();
    expect(opened.livebar).toContain('Shift paused');

    // The shift clock is frozen while the panel is open.
    const e1 = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.elapsedSec ?? 0);
    await page.waitForTimeout(1_500);
    const e2 = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.elapsedSec ?? 0);
    expect(e2 - e1).toBeLessThan(0.3);

    // Closing resumes the same shift; its clock runs again.
    await closeHeader(page);
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.play?.paused === true), { timeout: 20_000 })
      .toBe(false);
    const resumed = await page.evaluate(() => {
      const app = (window as any).__loadout;
      return { screen: app.getDebugState().screen, modal: app.getDebugState().modalKind, inert: app.inert, pausedByUs: (window as any).__loadoutDiag.state().pausedForDiagnostics };
    });
    expect(resumed).toEqual({ screen: 'game', modal: null, inert: false, pausedByUs: 'none' });
    const e3 = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.elapsedSec ?? 0);
    await page.waitForTimeout(1_400);
    const e4 = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.elapsedSec ?? 0);
    expect(e4).toBeGreaterThan(e3);
    // Pausing parks the shift but never alters the save document (stars/settings/achievements).
    expect(await page.evaluate(() => localStorage.getItem('loadout.save.v1'))).toBe(saveBefore);

    // Closing is idempotent and does not start a soak or alter pause state.
    await page.evaluate(() => (window as any).__loadoutDiag.close());
    expect(await page.evaluate(() => (window as any).__loadoutDiag.state().open)).toBe(false);
    expect(await page.evaluate(() => (window as any).__loadout.play?.paused === true)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('a soak survives a hidden interval: sampling pauses, the app pause dialog is dismissed on return, hiddenMs is recorded', async ({ page }) => {
    test.setTimeout(420_000);
    const errors = attachErrorCollector(page);
    await openDiag(page);

    const started = await page.evaluate(() => (window as any).__loadoutDiag.startSoak({ seconds: 12 }));
    expect(started.ok).toBe(true);
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadoutDiag.state().soak.status), { timeout: 45_000 })
      .toBe('running');
    await page.waitForTimeout(1_000);

    // Simulate the page being hidden (screen lock / switch app) and returning a short time later.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(async () => page.evaluate(() => (window as any).__loadout.getDebugState().modalKind), { timeout: 20_000 })
      .toBe('pause');
    const hiddenState = await page.evaluate(() => {
      const app = (window as any).__loadout;
      return { modal: app.getDebugState().modalKind, paused: app.play?.paused === true, hidden: document.hidden };
    });
    expect(hiddenState).toEqual({ modal: 'pause', paused: true, hidden: true });

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // The soak ends at its wall-clock deadline (or completes after the gap if the deadline passed while hidden).
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const state = (window as any).__loadoutDiag.state();
            return { sessions: state.soakSessions, active: state.soak.active, finishing: state.soak.finishing };
          }),
        { timeout: 150_000 },
      )
      .toEqual({ sessions: 1, active: false, finishing: false });

    const session = await page.evaluate(() => (window as any).__loadoutDiag.getSessions()[0]);
    expect(session.status).toBe('completed');
    expect(session.debug).toBe(true);
    expect(session.visibilityEvents.length).toBeGreaterThanOrEqual(2);
    expect(session.visibilityEvents[0].state).toBe('hidden');
    expect(session.visibilityEvents[session.visibilityEvents.length - 1].state).toBe('visible');
    expect(session.hiddenMs).toBeGreaterThan(0);
    expect(session.hiddenMs).toBeLessThanOrEqual(session.elapsedMs);
    expect(String(session.rearm)).toContain('dismissed the visibility pause dialog');
    expect(session.notes.some((note: string) => note.includes('visibility return'))).toBe(true);
    expect(session.error).toBeNull();
    expect(session.saveUnchanged).toBe(true);
    // The shift was resumed and then parked/restored: we are back on Home with no pause dialog left behind.
    const after = await page.evaluate(() => {
      const app = (window as any).__loadout;
      return { screen: app.getDebugState().screen, modal: app.getDebugState().modalKind, play: app.getDebugState().play };
    });
    expect(after).toEqual({ screen: 'home', modal: null, play: null });
    expect(await page.evaluate(() => (window as any).__loadoutDiag.state().open)).toBe(true);
    await expect(page.locator('[data-diag-ref="soak-sessions"]')).toContainText(started.id);
    expect(errors).toEqual([]);
  });
});
