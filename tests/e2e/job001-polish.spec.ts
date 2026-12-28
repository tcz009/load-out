import { expect, test } from '@playwright/test';
import { boot, debugState, solveByHints } from './helpers';

/**
 * The preview pass touched framing, models, placement feedback and the Gaffer's
 * dock strip. Exercise the real Job 001 flow at the three sizes the design was
 * checked on, in whichever browser this Playwright project runs.
 */
test.describe('Job 001 polish — full shift flow', () => {
  const viewports = [
    { name: '390px', width: 390, height: 844, mobile: true },
    { name: '320px', width: 320, height: 568, mobile: true },
    { name: 'desktop', width: 1280, height: 800, mobile: false },
  ];

  for (const vp of viewports) {
    test(`${vp.name}: open, rotate, drag, blocked drop, undo and Strap & Send`, async ({ browser }) => {
      test.setTimeout(300_000);
      const baseURL = (test.info().project.use.baseURL as string) ?? 'http://127.0.0.1:4173';
      const context = await browser.newContext({
        baseURL,
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));

      // This is a layout check for the *non-dialogue* Gaffer guidance bubble.
      // New Gaffer 100 voice cues deliberately hide the old bubble so two captions
      // never overlap; set dialogue frequency Off before the shift so a late
      // tutorial cue cannot clear the deliberately long-lived layout bubble.
      await boot(page);
      await page.evaluate(() => (window as any).__loadout.audio.setSettings({ banterFrequency: 'off' }));
      await page.locator('[data-action="open-next"]').click();
      await expect(page.locator('.modal-title')).toHaveText('First Day, First Deck');
      await page.locator('[data-action="confirm-start"]').click();
      await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
      await page.waitForTimeout(1000);
      await page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]').click();
      await page.waitForTimeout(150);
      let state = await debugState(page);
      expect(state.play.selected.typeId).toBe('steeldeck_4x2');
      expect(state.play.ghost.ok).toBe(true);

      // The Gaffer's line belongs to the dock strip, above the manifest and outside the stage.
      // Hold a fresh line open so this layout check is not racing the normal speech timeout.
      await page.evaluate(() => (window as any).__loadout.showBubble('Layout check: the Gaffer stays in the dock strip.', 60_000));
      await page.waitForTimeout(60);
      const bubble = page.locator('#gaffer-bubble');
      await expect(bubble).toBeVisible();
      const strip = await page.evaluate(() => {
        const bubbleEl = document.getElementById('gaffer-bubble')!;
        const dock = document.getElementById('dock')!.getBoundingClientRect();
        const manifest = document.getElementById('manifest-chips')!.getBoundingClientRect();
        const canvas = document.getElementById('game-canvas')!.getBoundingClientRect();
        const rect = bubbleEl.getBoundingClientRect();
        return {
          insideDock: document.getElementById('dock')!.contains(bubbleEl),
          insideCanvasWrap: document.getElementById('canvas-wrap')!.contains(bubbleEl),
          bubbleBottom: rect.bottom,
          manifestTop: manifest.top,
          bubbleTop: rect.top,
          canvasBottom: canvas.bottom,
          dockTop: dock.top,
          active: !bubbleEl.hidden,
        };
      });
      expect(strip.insideDock, `${vp.name}: Gaffer strip is in dock`).toBe(true);
      expect(strip.insideCanvasWrap, `${vp.name}: Gaffer strip is outside 3D drop area`).toBe(false);
      expect(strip.active, `${vp.name}: Gaffer strip is showing`).toBe(true);
      expect(strip.bubbleBottom, `${vp.name}: strip ends above manifest`).toBeLessThanOrEqual(strip.manifestTop + 1);
      expect(strip.bubbleTop, `${vp.name}: strip starts below canvas`).toBeGreaterThanOrEqual(strip.canvasBottom - 1);


      // Every floor/layer cell centre and all 8 cargo-volume corners stay on screen
      // and clear of the two tool overlays while a piece is selected.
      const visibility = await page.evaluate(() => {
        const app = (window as any).__loadout;
        const [W, H, D] = app.scene.getVehicleDims();
        const canvas = document.getElementById('game-canvas')!.getBoundingClientRect();
        const overlays = ['ghost-tools', 'stage-tools']
          .map((id) => document.getElementById(id)!)
          .filter((el) => !(el as HTMLElement).hidden)
          .map((el) => el.getBoundingClientRect());
        let outside = 0;
        let covered = 0;
        let cornersOutside = 0;
        for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) {
          const p = app.debugProjectCell(x, z, y);
          if (!p.inside) outside += 1;
          if (overlays.some((r) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom)) covered += 1;
        }
        for (const x of [0, W]) for (const y of [0, H]) for (const z of [0, D]) {
          const p = app.scene.projectPoint([x, y, z]);
          if (!p.inside) cornersOutside += 1;
          if (overlays.some((r) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom)) covered += 1;
        }
        return { outside, covered, cornersOutside, dims: [W, H, D], cells: W * H * D, canvas: [canvas.width, canvas.height] };
      });
      expect(visibility.dims).toEqual([4, 4, 5]);
      expect(visibility.cells).toBe(80);
      expect(visibility.outside, `${vp.name}: all 80 drop-cell centres inside canvas`).toBe(0);
      expect(visibility.cornersOutside, `${vp.name}: all cargo corners inside canvas`).toBe(0);
      expect(visibility.covered, `${vp.name}: no drop cell or corner under tools`).toBe(0);

      // Rotate the chosen deck, then drag it across the bed and release to place it.
      const yawBefore = state.play.selected.yaw;
      await page.locator('#rotate-btn').click();
      await page.waitForTimeout(80);
      state = await debugState(page);
      expect(state.play.selected.typeId).toBe('steeldeck_4x2');
      expect(state.play.selected.yaw, `${vp.name}: rotate button changes yaw`).not.toBe(yawBefore);
      expect(state.play.ghost.ok, `${vp.name}: rotated deck still previews valid`).toBe(true);

      const dragTarget = await page.evaluate(() => (window as any).__loadout.debugProjectCell(0, 0, 0));
      expect(dragTarget.inside).toBe(true);
      const anchorBeforeDrag = state.play.ghost.pos;
      expect(anchorBeforeDrag, `${vp.name}: deck starts at another anchor`).not.toEqual([0, 0, 0]);
      await page.mouse.move(dragTarget.x, dragTarget.y);
      await page.mouse.down();
      await page.waitForTimeout(60);
      const duringDrag = await debugState(page);
      expect(duringDrag.play.ghost.pos, `${vp.name}: pointer drag moves the preview to the target cell`).toEqual([0, 0, 0]);
      await page.mouse.move(dragTarget.x + 12, dragTarget.y + 6, { steps: 3 });
      await page.mouse.move(dragTarget.x, dragTarget.y, { steps: 3 });
      await page.mouse.up();
      await page.waitForTimeout(220);
      state = await debugState(page);
      expect(state.play.placed, `${vp.name}: dragged deck lands`).toHaveLength(1);
      expect(state.play.placed[0].typeId).toBe('steeldeck_4x2');
      expect(state.play.placed[0].pos, `${vp.name}: deck lands where the pointer released it`).toEqual([0, 0, 0]);
      expect(state.play.selected).toBeNull();

      // Raise the next preview off the floor and try it: it must stay refused and unplaced.
      await page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]').click();
      await page.waitForTimeout(80);
      await page.locator('[data-action="layer-up"]').click();
      await page.waitForTimeout(80);
      state = await debugState(page);
      expect(state.play.ghost.ok, `${vp.name}: floating deck is blocked`).toBe(false);
      expect(state.play.ghost.pos[1]).toBeGreaterThan(0);
      await page.locator('#game-canvas').focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
      state = await debugState(page);
      expect(state.play.placed, `${vp.name}: refused drop adds nothing`).toHaveLength(1);
      expect(state.play.selected, `${vp.name}: refused drop leaves kit selected`).not.toBeNull();
      expect(state.play.status, `${vp.name}: refused drop keeps shift running`).toBe('playing');

      await page.locator('#undo-btn').click();
      await page.waitForTimeout(180);
      state = await debugState(page);
      expect(state.play.placed, `${vp.name}: undo removes the placed deck`).toHaveLength(0);

      // Finish the shift through the normal hint + Enter controls, then Strap & Send.
      await solveByHints(page);
      state = await debugState(page);
      expect(state.play.send.ok, `${vp.name}: all required kit is loaded`).toBe(true);
      await page.locator('#send-btn').click();
      // Jim walks over and says his line first; the sheet follows.
    await expect(page.locator('#modal-root')).toBeVisible({ timeout: 45_000 });
      await page.waitForFunction(() => (window as any).__loadout.getDebugState().modalKind === 'result', undefined, { timeout: 8_000 });
      expect(await page.locator('.result-stars .star-on').count(), `${vp.name}: a scored result is shown`).toBeGreaterThan(0);
      await expect(page.locator('#modal-root')).toContainText('Next job');
      expect(errors, `${vp.name}: no page errors`).toEqual([]);

      await context.close();
    });
  }
});
