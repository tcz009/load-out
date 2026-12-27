import { expect, test } from '@playwright/test';
import { EQUIPMENT } from '../../src/game/equipment';
import { applyPlacementHint, boot, debugState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('home and the first loading bay work before the detailed Gaffer downloads', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let started = false;
  // The asset registry adds `?v=<manifestVersion>`; match the hashed GLB and any query.
  await page.route(/\/jim-v3-mobile-[^/]+\.glb(?:\?.*)?$/, async (route) => {
    started = true;
    await held;
    await route.continue();
  });

  try {
    await boot(page);
    const detailedGaffer = () => page.evaluate(() =>
      Boolean((window as any).__loadout.scene.gafferRig.root.getObjectByName('jim_v3')),
    );
    expect(await detailedGaffer()).toBe(false);
    // The Home truck hero deliberately hides the rig and its timing parts.
    // Give its old double-rAF startup path time to run: no detailed fetch yet.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.waitForTimeout(100);
    expect(started).toBe(false);
    expect(await page.evaluate(() => ({
      hidden: (window as any).__loadout.scene.gafferRig.root.parent.visible === false,
      // No older-looking Jim may stand in while V3 is on its way.
      drawn: (window as any).__loadout.scene.gafferRig.root.children.filter((part: any) => part.visible).length,
    }))).toEqual({ hidden: true, drawn: 0 });
    expect((await debugState(page)).thumbs).toBe(EQUIPMENT.length);
    await page.locator('[data-action="open-next"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    const thumbs = page.locator('.manifest-chip img');
    await expect(thumbs).toHaveCount(3);
    await expect.poll(() => thumbs.evaluateAll((images) => images.every(
      (image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0,
    ))).toBe(true);
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    expect((await debugState(page)).play.placed).toHaveLength(1);

    await expect.poll(() => started).toBe(true);
    release();
    await expect.poll(detailedGaffer).toBe(true);
    expect((await debugState(page)).play.placed).toHaveLength(1);
  } finally {
    release();
  }
});
