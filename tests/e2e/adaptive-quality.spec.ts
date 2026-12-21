import { expect, test, type Page } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

interface PerfState {
  setting: 'auto' | 'high' | 'medium' | 'low';
  active: 'high' | 'medium' | 'low';
  resolvedQuality: 'high' | 'medium' | 'low';
  autoLevel: 'high' | 'medium' | 'low';
  ceiling: 'high' | 'medium' | 'low';
  phase: 'manual' | 'warming' | 'steady' | 'cooldown';
  sceneKey: string;
  devicePixelRatio: number;
  rendererPixelRatio: number;
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  pointerCoarse: boolean;
  adjustments: number;
  history: Array<{ from: string; to: string; direction: string; reason: string; sceneKey: string; windowAvgFps: number }>;
  lastEvaluation: { verdict: string; avgFps: number; p95Ms: number } | null;
  tuning: { downgradeFps: number; recoverFps: number; recoverHoldMs: number; warmupMs: number; cooldownMs: number };
}

async function perf(page: Page): Promise<PerfState> {
  return page.evaluate(() => (window as any).__loadout.getPerformanceDebugState());
}

/**
 * E2E test seams for the app's rAF loop (always restored in `finally`):
 *
 * - `slow`: real rAF pacing, but the callback timestamp advances 3x real elapsed
 *   time, clamped to 35..190 ms. The monitor sees sustained ~5-29 FPS frames.
 * - `healthy`: callbacks are scheduled with `setTimeout(0)` and advance the
 *   synthetic clock by exactly 16.67 ms (60 FPS); the scene update/render calls
 *   are stubbed out for the duration so slow software-GL CI runners do not limit
 *   the observer rate (monitorPerformance still runs every loop iteration).
 *
 * No GPU flags are needed: the monitor's view of frame times is deterministic in
 * both Chromium and WebKit.
 */
async function installFakeClock(page: Page, mode: 'slow' | 'healthy' = 'slow'): Promise<void> {
  await page.evaluate((mode) => {
    const w = window as any;
    if (!w.__aqOriginalRaf) w.__aqOriginalRaf = window.requestAnimationFrame.bind(window);
    if (w.__aqRestoreRaf) w.__aqRestoreRaf();
    const original = w.__aqOriginalRaf;
    let fakeNow = typeof w.__aqFakeNow === 'number' ? w.__aqFakeNow : performance.now();
    let lastReal = performance.now();
    w.__aqRestoreRaf = () => {
      window.requestAnimationFrame = original;
      const app = w.__loadout;
      if (app) {
        if (w.__aqOrigUpdate) {
          app.scene.update = w.__aqOrigUpdate;
          w.__aqOrigUpdate = null;
        }
        if (w.__aqOrigRender) {
          app.scene.render = w.__aqOrigRender;
          w.__aqOrigRender = null;
        }
      }
      w.__aqRestoreRaf = null;
    };
    if (mode === 'healthy') {
      const app = w.__loadout;
      if (!w.__aqOrigUpdate) {
        w.__aqOrigUpdate = app.scene.update;
        w.__aqOrigRender = app.scene.render;
      }
      // Keep the loop cheap: the monitor still receives one sample per callback.
      app.scene.update = () => {};
      app.scene.render = () => {};
      window.requestAnimationFrame = (callback: FrameRequestCallback) => window.setTimeout(() => {
        fakeNow += 1000 / 60;
        w.__aqFakeNow = fakeNow;
        callback(fakeNow);
      }, 0);
      return;
    }
    window.requestAnimationFrame = (callback: FrameRequestCallback) => original((real: number) => {
      const elapsed = Math.max(1, Math.min(250, real - lastReal));
      lastReal = real;
      fakeNow += Math.min(190, Math.max(35, elapsed * 3));
      w.__aqFakeNow = fakeNow;
      callback(fakeNow);
    });
  }, mode);
}

async function restoreFakeClock(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as any;
    if (w.__aqRestoreRaf) w.__aqRestoreRaf();
    if (w.__aqOriginalRaf) {
      window.requestAnimationFrame = w.__aqOriginalRaf;
      w.__aqOriginalRaf = null;
    }
    w.__aqFakeNow = null;
  });
}

async function startFirstCareerLevel(page: Page): Promise<void> {
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
  await page.waitForFunction(() => {
    const fleet = (window as any).__loadout.getDebugState().fleet;
    return fleet?.fleet?.status === 'glb' || fleet?.fleet?.status === 'fallback';
  });
}

test.describe('adaptive graphics quality', () => {
  test('Auto exposes diagnostics, applies the device ceiling, and manual modes are never overridden', async ({ page }) => {
    await boot(page);

    // Mobile/touch emulation is a coarse pointer: Auto's ceiling is Medium at DPR 1.5.
    let state = await perf(page);
    expect(state.setting).toBe('auto');
    expect(state.pointerCoarse).toBe(true);
    expect(state.ceiling).toBe('medium');
    expect(state.active).toBe('medium');
    expect(state.resolvedQuality).toBe('medium');
    expect(state.shadows).toBe(true);
    expect(state.shadowMapSize).toBe(1024);
    expect(state.pixelRatioCap).toBe(1.5);
    expect(state.adjustments).toBe(0);
    expect(state.history).toEqual([]);
    expect(state.tuning.downgradeFps).toBeLessThan(state.tuning.recoverFps);
    expect(state.tuning.recoverHoldMs).toBeGreaterThan(state.tuning.cooldownMs);
    // The debug state is wired into getDebugState() as well.
    expect(await page.evaluate(() => (window as any).__loadout.getDebugState().performance.active)).toBe('medium');

    // Manual Low: profile really lands on the renderer (shadows off), monitor reports manual.
    await page.locator('[data-action="nav-settings"]').click();
    await page.locator('[data-action="set-quality"][data-quality="low"]').click();
    state = await perf(page);
    expect(state.setting).toBe('low');
    expect(state.active).toBe('low');
    expect(state.resolvedQuality).toBe('low');
    expect(state.phase).toBe('manual');
    expect(state.autoLevel).toBe('medium'); // diagnostics keep the automatic level separate
    expect(state.shadows).toBe(false);
    expect(state.shadowMapSize).toBe(512);
    expect(await page.evaluate(() => (window as any).__loadout.scene.renderer.shadowMap.enabled)).toBe(false);
    expect(await page.evaluate(() => (window as any).__loadout.getDebugState().settings.quality)).toBe('low');

    // Manual High: not clamped to the coarse auto ceiling; full profile applied.
    await page.locator('[data-action="set-quality"][data-quality="high"]').click();
    state = await perf(page);
    expect(state.setting).toBe('high');
    expect(state.active).toBe('high');
    expect(state.resolvedQuality).toBe('high');
    expect(state.phase).toBe('manual');
    expect(state.autoLevel).toBe('medium');
    expect(state.shadows).toBe(true);
    expect(state.shadowMapSize).toBe(2048);
    expect(await page.evaluate(() => (window as any).__loadout.scene.renderer.shadowMap.enabled)).toBe(true);

    // Back to Auto: resets to the device ceiling with a fresh adaptive history.
    await page.locator('[data-action="set-quality"][data-quality="auto"]').click();
    state = await perf(page);
    expect(state.setting).toBe('auto');
    expect(state.active).toBe('medium');
    expect(state.ceiling).toBe('medium');
    expect(state.resolvedQuality).toBe('medium');
    expect(state.shadows).toBe(true);
    expect(state.adjustments).toBe(0);
    expect(state.history).toEqual([]);
    expect(['warming', 'steady']).toContain(state.phase);
  });

  test('sustained slow frames step Auto from Medium to Low and apply the reduced profile', async ({ page }) => {
    test.setTimeout(240_000);
    await boot(page);
    await startFirstCareerLevel(page);
    await page.waitForTimeout(500);

    // Software-rendered CI can already have suffered real slow startup frames and
    // dropped to Low before the synthetic clock is installed. Reset Auto to its
    // coarse ceiling through the same configureAuto path the Settings screen uses,
    // so this test specifically proves the synthetic sustained-slow downgrade.
    await page.evaluate(() => {
      const app = (window as any).__loadout;
      app.autoQuality = 'medium';
      app.adaptiveQuality.configureAuto('medium', performance.now());
      app.applyQualityFromSettings();
    });
    let state = await perf(page);
    expect(state.setting).toBe('auto');
    expect(state.autoLevel).toBe('medium');
    expect(state.active).toBe('medium');
    expect(state.adjustments).toBe(0);
    // configureAuto clears the scene key until the next in-game monitor sample.
    await expect.poll(async () => (await perf(page)).sceneKey).toContain('L001');

    // Present a sustained slow frame clock (~5-29 FPS) to the app loop while frames really render.
    await installFakeClock(page);
    try {
      await page.waitForFunction(
        () => {
          const s = (window as any).__loadout.getPerformanceDebugState();
          return s.setting === 'auto' && s.autoLevel === 'low' && s.adjustments >= 1;
        },
        undefined,
        // Poll on a timer: the synthetic rAF clock only advances for the app loop.
        { timeout: 120_000, polling: 100 },
      );
      state = await perf(page);
      expect(state.active).toBe('low');
      expect(state.resolvedQuality).toBe('low');
      expect(state.shadows).toBe(false);
      expect(state.shadowMapSize).toBe(512);
      expect(state.pixelRatioCap).toBe(1);
      expect(await page.evaluate(() => (window as any).__loadout.scene.renderer.shadowMap.enabled)).toBe(false);
      expect(state.autoLevel).toBe('low');
      expect(state.adjustments).toBeGreaterThanOrEqual(1);
      const last = state.history[state.history.length - 1];
      expect(last).toMatchObject({ direction: 'downgrade', to: 'low', reason: 'sustained-low-fps' });
      expect(last.sceneKey).toBe(state.sceneKey);
      expect(last.windowAvgFps).toBeLessThan(state.tuning.downgradeFps);
      expect(state.history.every((entry) => entry.direction === 'downgrade' && entry.reason === 'sustained-low-fps')).toBe(true);
      expect(state.lastEvaluation?.verdict).toBe('downgrade');
      // Downgrade reasons are driven by sustained window stats, not a single stall.
      expect(state.lastEvaluation?.avgFps).toBeGreaterThan(0);
      // The diagnostic phase reports cooldown right after a change; a slow CI
      // frame (>200 ms) can legitimately restart warm-up in the same tick.
      expect(['cooldown', 'steady', 'warming']).toContain(state.phase);
      // The in-game monitor is scoped to gameplay scenes only.
      expect(state.sceneKey).toMatch(/^game:/);
    } finally {
      await restoreFakeClock(page);
    }
  });

  test('Auto recovers from Low back to Medium when frame times are healthy again (ceiling is not lowered)', async ({ page }) => {
    test.setTimeout(300_000);
    await boot(page);
    await startFirstCareerLevel(page);
    await page.waitForTimeout(500);
    expect((await perf(page)).ceiling).toBe('medium');

    await installFakeClock(page, 'slow');
    try {
      // Slow clock: Auto must step down Medium → Low.
      await page.waitForFunction(
        () => {
          const s = (window as any).__loadout.getPerformanceDebugState();
          return s.setting === 'auto' && s.autoLevel === 'low' && s.adjustments >= 1;
        },
        undefined,
        { timeout: 120_000, polling: 100 },
      );
      let state = await perf(page);
      expect(state.autoLevel).toBe('low');
      expect(state.active).toBe('low');
      expect(state.resolvedQuality).toBe('low');
      // Regression guard for the app-level sync bug: after stepping down, the
      // ceiling must still be Medium, otherwise recovery is dead.
      expect(state.ceiling).toBe('medium');

      // Healthy frames: a deterministic 60 FPS synthetic clock (setTimeout-driven,
      // scene render stubbed) so the result does not depend on the runner's GPU.
      // The monitor only needs >= 58 FPS average with p95 <= 20 ms for 8 s.
      await installFakeClock(page, 'healthy');
      await page.waitForFunction(
        () => {
          const s = (window as any).__loadout.getPerformanceDebugState();
          return s.setting === 'auto' && s.autoLevel === 'medium' && s.active === 'medium' && s.ceiling === 'medium' && s.adjustments >= 2;
        },
        undefined,
        { timeout: 120_000, polling: 100 },
      );
      state = await perf(page);
      expect(state.autoLevel).toBe('medium');
      expect(state.active).toBe('medium');
      expect(state.resolvedQuality).toBe('medium');
      expect(state.ceiling).toBe('medium');
      expect(state.shadows).toBe(true);
      expect(state.shadowMapSize).toBe(1024);
      expect(state.adjustments).toBeGreaterThanOrEqual(2);
      const upgrade = state.history[state.history.length - 1];
      expect(upgrade).toMatchObject({ direction: 'upgrade', from: 'low', to: 'medium', reason: 'sustained-high-fps' });
      expect(upgrade.windowAvgFps).toBeGreaterThanOrEqual(state.tuning.recoverFps);
      // applyQualityFromSettings really ran: the scene is back on the Medium profile.
      expect(await page.evaluate(() => (window as any).__loadout.scene.currentQuality)).toBe('medium');
      expect(await page.evaluate(() => (window as any).__loadout.scene.renderer.shadowMap.enabled)).toBe(true);
      // No further recovery above the coarse-pointer auto ceiling.
      expect(state.history.filter((entry) => entry.to === 'high')).toEqual([]);
    } finally {
      await restoreFakeClock(page);
    }
  });

  test('manual High is never fought by adaptive Auto, even under sustained slow frames', async ({ page }) => {
    test.setTimeout(240_000);
    // Pre-seed the saved setting exactly as the Settings screen would: manual High.
    await page.addInitScript(() => {
      try {
        const key = 'loadout.save.v1';
        const raw = localStorage.getItem(key);
        const save = raw ? JSON.parse(raw) : { version: 1 };
        save.settings = { ...(save.settings || {}), quality: 'high' };
        localStorage.setItem(key, JSON.stringify(save));
      } catch {
        // ignore: the default auto setting would make the assertions below fail loudly
      }
    });
    await boot(page);
    let state = await perf(page);
    expect(state.setting).toBe('high');
    expect(state.phase).toBe('manual');
    expect(state.active).toBe('high');
    expect(state.resolvedQuality).toBe('high');
    expect(state.shadows).toBe(true);
    expect(state.autoLevel).toBe('medium'); // coarse auto ceiling stays independent

    await startFirstCareerLevel(page);
    await page.waitForTimeout(500);
    expect((await perf(page)).phase).toBe('manual');

    await installFakeClock(page);
    try {
      // Advance the synthetic clock past 2 s warm-up + several 1.5 s windows + cooldowns.
      // Auto would have stepped down twice by now; a manual setting must not move at all.
      const clockStart = await page.evaluate(() => (window as any).__loadout.getPerformanceDebugState().clock.nowMs);
      await page.waitForFunction(
        (start) => {
          const s = (window as any).__loadout.getPerformanceDebugState();
          return s.clock.nowMs - start >= 12_000;
        },
        clockStart,
        { timeout: 120_000, polling: 100 },
      );
      state = await perf(page);
      expect(state.setting).toBe('high');
      expect(state.active).toBe('high');
      expect(state.resolvedQuality).toBe('high');
      expect(state.phase).toBe('manual');
      expect(state.autoLevel).toBe('medium');
      expect(state.adjustments).toBe(0);
      expect(state.history).toEqual([]);
      expect(state.shadows).toBe(true);
      expect(state.shadowMapSize).toBe(2048);
      expect(await page.evaluate(() => (window as any).__loadout.scene.renderer.shadowMap.enabled)).toBe(true);
      expect(await page.evaluate(() => (window as any).__loadout.scene.currentQuality)).toBe('high');
    } finally {
      await restoreFakeClock(page);
    }
  });
});
