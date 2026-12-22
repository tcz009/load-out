import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { designFromLevel } from '../../src/truss/studio';
import { LEVELS } from '../../src/truss/levels';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

test('opens an old LED-panel Blueprint save, builds the 8-cabinet LED wall, rotates a new light, saves and reloads', async ({ page }) => {
  test.setTimeout(240_000);
  const legacyLevel = LEVELS.find((level) => level.pieces.some((piece) => piece.componentId === 'led-panel'))!;
  const legacy = designFromLevel(legacyLevel, [], 1);
  await boot(page);
  await page.evaluate((design) => localStorage.setItem('loadout.truss.studio.v1', JSON.stringify({ version: 1, designs: [design] })), legacy);
  await page.reload();
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout?.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });

  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.valid)).toBe(true);
  let state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.placed.some((piece: any) => piece.componentId === 'led-panel')).toBe(true);

  await page.locator('[data-testid="truss-tab-audio"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().palette.map((p: any) => p.id)))
    .toContain('pa-flying-frame');
  await page.locator('[data-testid="truss-tab-stage"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().palette.map((p: any) => p.id)))
    .toContain('stage-handrail');

  await page.locator('[data-testid="truss-studio-led-wall"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.filter((p: any) => p.componentId === 'led-cabinet-500').length)).toBe(8);
  state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.studio?.valid).toBe(true);
  expect(state.placed.some((piece: any) => piece.componentId === 'led-panel')).toBe(false);

  expect(await page.evaluate(() => (window as any).__loadout.truss.debugStudioAdd('light-moving-wash', [15, 4, 10], 0))).toBe(true);
  await page.evaluate(() => {
    const t = (window as any).__loadout.truss;
    t.studioSelectedKey = 'light-moving-wash@15,4,10#0';
    t.renderStudio();
  });
  await page.locator('[data-testid="truss-studio-rotate-cw"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.find((p: any) => p.componentId === 'light-moving-wash')?.orientation)).toBe(1);
  expect((await page.evaluate(() => (window as any).__loadout.truss.getDebugState())).studio?.valid).toBe(true);

  await page.locator('[data-testid="truss-studio-name"]').fill('Combined Kit LED Wall');
  await page.locator('[data-testid="truss-studio-save"]').click();
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.studio.v1') || '{}').designs?.[0]?.name)).toBe('Combined Kit LED Wall');

  await page.reload();
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout?.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.name)).toBe('Combined Kit LED Wall');
  state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.placed.filter((p: any) => p.componentId === 'led-cabinet-500')).toHaveLength(8);
  expect(state.placed.find((p: any) => p.componentId === 'light-moving-wash')?.orientation).toBe(1);
  expect(state.studio?.valid).toBe(true);
});
