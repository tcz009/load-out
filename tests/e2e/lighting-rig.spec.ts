import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot, debugState, solveByHints } from './helpers';
import { equipmentDef } from '../../src/game/equipment';
import { pieceDims } from '../../src/game/orientation';

test('opens the lighting job from Crew Workshop and sends the complete load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  await openWorkshopJob(page,'open-lighting-rig');
  const modal = page.locator('#modal-root');
  await expect(modal.getByRole('heading', { name: 'After Hours: Lighting Rig' })).toBeVisible();
  for (const kit of ['Step Ladder', 'Extension Ladder', '1 m Truss', '3 m Truss', '90° Corner', 'DJ Player Case', 'Laptop Case', 'Stand Bag']) {
    await expect(modal.locator('.brief-new').getByText(kit, { exact: true })).toBeVisible();
  }
  await page.locator('[data-action="confirm-start"]').click();
  await expect(page.locator('#send-label')).toHaveText('Strap & Send');
  await expect(page.locator('.manifest-chip')).toHaveCount(11);
  const thumbs = page.locator('.manifest-chip img');
  await expect(thumbs).toHaveCount(11);
  await expect.poll(() => thumbs.evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await solveByHints(page);
  const loaded = await debugState(page);
  expect(loaded.play.placed).toHaveLength(11);
  expect(loaded.play.send.ok).toBe(true);
  await page.locator('#send-btn').click();
  await expect.poll(async () => (await debugState(page)).play.status).toBe('complete');
  // Jim walks over and says his line first; the sheet follows.
  await expect(modal).toBeVisible({ timeout: 45_000 });
  expect(errors).toEqual([]);
});

test('compact CDJ and laptop cases can tip, rotate and drop from the touch controls', async ({ page }) => {
  await boot(page);
  await openWorkshopJob(page,'open-lighting-rig');
  await page.locator('[data-action="confirm-start"]').click();
  for (const typeId of ['cdj_case', 'laptop_case']) {
    await page.locator(`.manifest-chip[data-type-id="${typeId}"]`).tap();
    await expect(page.locator('#tip-btn')).toBeEnabled();
    await expect(page.locator('#tip-label')).toHaveText('Tip');
    const flat = (await debugState(page)).play.ghost;
    expect(flat.up).toBe(1);
    await page.locator('#tip-btn').tap();
    const edge = (await debugState(page)).play.ghost;
    expect(edge.ok).toBe(true);
    expect(edge.up).toBe(0);
    if (typeId === 'cdj_case') expect(pieceDims(equipmentDef(typeId), edge.up, edge.yaw)).toEqual([1, 2, 1]);
    await page.locator('#rotate-btn').tap();
    const turned = (await debugState(page)).play.ghost;
    expect(turned.up).toBe(0);
    expect(turned.yaw).not.toBe(edge.yaw);
    await page.locator('#send-btn').tap();
    const placed = (await debugState(page)).play.placed.find((p: {typeId: string}) => p.typeId === typeId);
    expect(placed).toMatchObject({typeId, up: 0, yaw: turned.yaw});
  }
});

test('wheeled lighting case can cycle all three Flip poses from the loading bay', async ({ page }) => {
  await boot(page);
  await openWorkshopJob(page,'open-scenic-shift');
  await page.locator('[data-action="confirm-start"]').tap();
  await page.locator('.manifest-chip[data-type-id="lighting_case"]').tap();
  await expect(page.locator('#tip-btn')).toBeEnabled();
  await expect(page.locator('#tip-label')).toHaveText('Flip');
  const poses = new Set();
  for (let i = 0; i < 3; i++) {
    await page.locator('#tip-btn').tap();
    const ghost = (await debugState(page)).play.ghost;
    expect(ghost.ok).toBe(true);
    poses.add(ghost.up);
  }
  expect([...poses].sort()).toEqual([0, 1, 3]);
  await page.locator('#send-btn').tap();
  expect((await debugState(page)).play.placed[0].typeId).toBe('lighting_case');
});
