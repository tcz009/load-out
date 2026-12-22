import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });

async function openBay(page: Page): Promise<void> {
  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().kitBench.modelsReady === true, undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-studio-pipe-drape-bay"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().placed.length === 6, undefined, { timeout: 30_000 });
}

test('Pipe & Drape v2: one six-piece bay loads in order onto its four exact GLBs, validates, saves and reopens', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await openBay(page);
  let s = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(s.studio?.valid).toBe(true);
  expect(s.placed.map((p: any) => p.componentId)).toEqual([
    'pipe-drape-base', 'pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black',
  ]);
  expect(s.placed.map((p: any) => p.anchor)).toEqual([[10, 0, 10], [14, 0, 10], [10, 0, 10], [14, 0, 10], [12, 4, 10], [12, 4, 10]]);
  const names = await page.evaluate(() => (window as any).__loadout.truss.scene.groups.placed.children.map((g: any) => g.children[0]?.name));
  expect(names).toEqual(['kit:pipe-drape-base', 'kit:pipe-drape-base', 'kit:pipe-drape-upright', 'kit:pipe-drape-upright', 'kit:pipe-drape-crossbar', 'kit:pipe-drape-black']);

  await page.locator('[data-testid="truss-tab-drape"]').click();
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().palette.map((p: any) => p.id))).toEqual([
    'pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black',
  ]);
  await expect.poll(async () => page.locator('[data-testid="truss-parts"] .tm-part-glyph.has-thumbnail img').evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await page.waitForTimeout(3600); // let the "loaded bay" toast clear for the review screenshot
  await page.screenshot({ path: test.info().outputPath('pipe-drape-bay-desktop.png') });

  // The bay validates, saves locally, survives reload and reopens with all six placements and its name.
  await page.locator('[data-testid="truss-studio-name"]').fill('Pipe & Drape Bay QA');
  await page.locator('[data-testid="truss-studio-save"]').click();
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('loadout.truss.studio.v1') || '{}').designs?.some((d: any) => d.name === 'Pipe & Drape Bay QA'))).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
  await openWorkshopJob(page,'open-truss-master');
  await page.waitForFunction(() => (window as any).__loadout.truss?.getDebugState().screen === 'hub', undefined, { timeout: 60_000 });
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.waitForFunction(() => (window as any).__loadout.truss.getDebugState().screen === 'studio', undefined, { timeout: 60_000 });
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().studio?.name), { timeout: 30_000 }).toBe('Pipe & Drape Bay QA');
  await expect.poll(async () => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.length)).toBe(6);
  s = await page.evaluate(() => (window as any).__loadout.truss.getDebugState());
  expect(s.studio?.valid).toBe(true);
  expect(s.placed.map((p: any) => p.componentId)).toEqual(['pipe-drape-base', 'pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black']);
  expect(errors).toEqual([]);
});

test('Pipe & Drape v2: 390 px portrait keeps the four-bench and bay controls within the viewport', async ({ page }) => {
  test.setTimeout(300_000);
  await openBay(page);
  await page.locator('[data-testid="truss-tab-drape"]').click();
  await expect.poll(async () => page.locator('[data-testid="truss-parts"] .tm-part-glyph.has-thumbnail img').evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const layout = await page.evaluate(() => {
    const rect = (sel: string) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? { left: r.left, right: r.right } : null; };
    return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, bayButton: rect('[data-testid="truss-studio-pipe-drape-bay"]'), palette: rect('[data-testid="truss-parts"]') };
  });
  expect(layout.width).toBe(390);
  expect(layout.scrollWidth).toBeLessThanOrEqual(390);
  expect(layout.bayButton!.left).toBeGreaterThanOrEqual(0);
  expect(layout.bayButton!.right).toBeLessThanOrEqual(390);
  expect(layout.palette!.left).toBeGreaterThanOrEqual(0);
  expect(layout.palette!.right).toBeLessThanOrEqual(390);
  await page.waitForTimeout(3600);
  await page.screenshot({ path: test.info().outputPath('pipe-drape-bay-portrait.png') });
});
