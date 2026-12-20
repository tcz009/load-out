import { expect, test } from '@playwright/test';
import { debugState, startFirstLevel } from './helpers';

test.describe('playfield control pass', () => {
  test('selecting a kit makes DROP HERE the primary action; tapping the chip again cancels', async ({ page }) => {
    await startFirstLevel(page);
    await expect(page.locator('#dock-coach')).toContainText('Tap a kit box');
    await expect(page.locator('#dock-progress')).toContainText('Tidy 100%');

    const deckChip = page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]');
    await deckChip.click();
    await expect(page.locator('#send-label')).toHaveText('DROP HERE');
    await expect(page.locator('#send-sub')).toHaveText('Tap to place');
    await expect(page.locator('#send-btn')).toHaveClass(/is-drop/);
    await expect(page.locator('#send-btn')).toHaveAttribute('aria-disabled', 'false');
    await expect(page.locator('#dock-coach')).toContainText('Drag to a green spot');
    await expect(page.locator('#ghost-layer')).toHaveText('Layer 1/4');

    await page.locator('#layer-up').click();
    await expect(page.locator('#ghost-layer')).toHaveText('Layer 2/4');
    await expect.poll(async () => (await debugState(page)).play.ghost.pos[1]).toBe(1);
    await expect(page.locator('#send-label')).toHaveText('BLOCKED HERE');
    await expect(page.locator('#send-sub')).toHaveText('Try another spot.');
    await expect(page.locator('#send-btn')).toHaveAttribute('aria-disabled', 'true');
    await page.locator('#layer-down').click();
    await expect(page.locator('#send-label')).toHaveText('DROP HERE');
    await expect(page.locator('#ghost-layer')).toHaveText('Layer 1/4');

    await page.locator('#send-btn').click();
    let state = await debugState(page);
    expect(state.play.placed).toHaveLength(1);
    expect(state.play.selected).toBeNull();
    await expect(page.locator('#send-label')).toHaveText('Strap & Send');
    await expect(page.locator('#send-btn')).not.toHaveClass(/is-drop/);
    await expect(page.locator('#dock-coach')).toContainText('Tap a kit to keep loading');

    await deckChip.click();
    await expect(page.locator('#send-label')).toHaveText('DROP HERE');
    await deckChip.click();
    state = await debugState(page);
    expect(state.play.selected).toBeNull();
    expect(state.play.placed).toHaveLength(1);
    await expect(page.locator('#send-label')).toHaveText('Strap & Send');
    await expect(page.locator('#ghost-tools')).toBeHidden();
  });

  test('cancelling a picked-up kit puts it back instead of dropping the piece', async ({ page }) => {
    await startFirstLevel(page);
    const deckChip = page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]');
    await deckChip.click();
    await page.locator('#send-btn').click();
    let state = await debugState(page);
    const uid = state.play.placed[0].uid;

    const point = await page.evaluate((id) => (window as any).__loadout.debugPieceScreenPoint(id), uid);
    await page.touchscreen.tap(point.x, point.y);
    await expect.poll(async () => (await debugState(page)).play.selected?.typeId).toBe('steeldeck_4x2');
    state = await debugState(page);
    expect(state.play.placed).toHaveLength(0);

    await deckChip.click();
    state = await debugState(page);
    expect(state.play.placed).toHaveLength(1);
    expect(state.play.selected).toBeNull();
    await expect(page.locator('#send-label')).toHaveText('Strap & Send');
  });

  test('pickup hit-testing works before the next animation frame', async ({ page }) => {
    await startFirstLevel(page);
    // Stop rAF so no render can refresh matrixWorld after the drop. On a slow WebKit
    // runner, a tap can otherwise arrive before the frame that makes the new piece pickable.
    await page.evaluate(() => {
      (window as any).__realRAF = window.requestAnimationFrame.bind(window);
      (window as any).requestAnimationFrame = () => 0;
    });
    await page.waitForTimeout(250);

    const deckChip = page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]');
    await deckChip.click();
    await page.locator('#send-btn').click();
    const state = await debugState(page);
    const uid = state.play.placed[0].uid;
    const point = await page.evaluate((id) => (window as any).__loadout.debugPieceScreenPoint(id), uid);
    await page.touchscreen.tap(point.x, point.y);
    await expect.poll(async () => (await debugState(page)).play.selected?.typeId).toBe('steeldeck_4x2');
    await page.evaluate(() => {
      window.requestAnimationFrame = (window as any).__realRAF;
      (window as any).__loadout.startLoop();
    });
  });

  test('controls stay labelled and hit-sized at 320px', async ({ page }) => {
    await startFirstLevel(page);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('.manifest-chip[data-type-id="steeldeck_4x2"]').click();
    await expect(page.locator('#ghost-layer')).toHaveText('Layer 1/4');
    await expect(page.locator('.stage-tools-title')).toHaveText('View');

    const metrics = await page.evaluate(() => {
      const rect = (el: Element) => {
        const box = el.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right };
      };
      return {
        ghostTools: rect(document.querySelector('.ghost-tools')!),
        stageTools: rect(document.querySelector('.stage-tools')!),
        layerButtons: [...document.querySelectorAll<HTMLElement>('.ghost-tools .mini-button')].map(rect),
        actionButtons: [...document.querySelectorAll<HTMLElement>('.action-button')].map(rect),
        sendButton: rect(document.querySelector('#send-btn')!),
        readout: rect(document.querySelector('#ghost-readout')!),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    expect(metrics.ghostTools.right).toBeLessThanOrEqual(metrics.stageTools.x - 4);
    expect(metrics.layerButtons.every((b) => b.width >= 44 && b.height >= 44)).toBe(true);
    expect(metrics.actionButtons.every((b) => b.width >= 44 && b.height >= 44)).toBe(true);
    expect(metrics.sendButton.width).toBeGreaterThan(95);
    expect(metrics.ghostTools.height).toBeLessThanOrEqual(56);
    expect(metrics.overflow).toBe(false);
  });
});
