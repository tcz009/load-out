import {openWorkshopJob} from './helpers';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { designFromLevel } from '../../src/truss/studio';
import { LEVELS } from '../../src/truss/levels';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

const handover22 = readFileSync(new URL('../../docs/handover-3d-kit/led-wall-and-pa-blueprint.json', import.meta.url), 'utf8');

test('handover 3D kit: legacy LED save opens; the 22-piece design imports, validates, saves and reopens; bench art and centred starter are intact', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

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

  // Existing legacy LED-panel assembly still opens exactly as saved.
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.valid)).toBe(true);
  let state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.placed.some((piece: any) => piece.componentId === 'led-panel')).toBe(true);
  expect(state.studio?.name).toBe(legacy.name);

  // The new 22-piece handover design arrives through the real import sheet.
  await page.locator('[data-testid="truss-studio-more"]').click();
  await page.locator('[data-testid="truss-studio-import"]').click();
  await page.locator('[data-testid="truss-import-text"]').fill(handover22);
  await page.locator('[data-testid="truss-import-submit"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.name), { timeout: 30_000 }).toBe('Festival Rig');
  state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.studio?.valid, JSON.stringify(state.studio?.errors)).toBe(true);
  expect(state.placed).toHaveLength(22);
  expect(state.placed.slice(0, 2).map((piece: any) => piece.componentId)).toEqual(['base-plate', 'base-plate']);
  expect(state.placed.slice(0, 2).map((piece: any) => piece.anchor[0])).toEqual([11, 19]);
  expect(state.placed.filter((piece: any) => piece.componentId === 'led-cabinet-500')).toHaveLength(8);
  expect(state.placed.some((piece: any) => piece.componentId === 'led-panel')).toBe(false);

  await page.locator('[data-testid="truss-studio-save"]').click();
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.studio.v1') || '{}').designs?.some((d: any) => d.name === 'Festival Rig'))).toBe(true);
  const preserved = await page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.studio.v1') || '{}').designs?.some((d: any) => d.pieces?.some((p: any) => p.componentId === 'led-panel')));
  expect(preserved).toBe(true);

  // Verify the real imported models before reloading the saved design.
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().kitBench.modelsReady === true, undefined, { timeout: 60_000 });
  // Reload and reopen the saved design: 22 pieces, still valid, still the clip's build order.
  await page.reload();
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout?.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.name), { timeout: 30_000 }).toBe('Festival Rig');
  state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.studio?.valid).toBe(true);
  expect(state.placed).toHaveLength(22);

  // The build bench exposes the handover models with their supplied thumbnails.
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().kitBench.modelsReady === true, undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-tab-dressing"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().palette.map((entry: any) => entry.id))).toEqual([
    'low-deck-top', 'short-deck-leg', 'boom-mic-stand', 'review-ped-barrier', 'review-chapter-8',
    'review-met-barrier', 'review-ped-stack', 'review-met-stillage', 'mojo-front-barrier', 'stage-hazer',
  ]);
  await expect.poll(async () => page.locator('[data-testid="truss-parts"] .tm-part-glyph.has-thumbnail img').evaluateAll((imgs) => imgs.filter((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0).length)).toBe(10);
  expect(await page.locator('[data-testid="truss-part-stage-hazer"]').isVisible()).toBe(true);
  await page.locator('[data-testid="truss-tab-support"]').click();
  await expect.poll(async () => page.locator('[data-testid="truss-part-base-plate"] .tm-part-glyph.has-thumbnail img').count()).toBe(1);

  // The supplied 8-cabinet starter is still there; both plates now come before either upright and the wall is centred.
  await page.locator('[data-testid="truss-studio-led-wall"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.filter((p: any) => p.componentId === 'led-cabinet-500').length)).toBe(8);
  state = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(state.studio?.valid).toBe(true);
  expect(state.placed.slice(0, 2).map((piece: any) => piece.componentId)).toEqual(['base-plate', 'base-plate']);
  const bases = state.placed.filter((piece: any) => piece.componentId === 'base-plate').map((piece: any) => piece.anchor[0]);
  const starts = state.placed.filter((piece: any) => piece.componentId === 'led-cabinet-500').map((piece: any) => piece.anchor[0]);
  expect(Math.min(...starts) + Math.max(...starts) + 1).toBe(Math.min(...bases) + Math.max(...bases));
  expect(errors).toEqual([]);
});
