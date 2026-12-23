import { expect, test } from '@playwright/test';
import { boot, openWorkshopJob } from './helpers';

test.use({ serviceWorkers: 'block' });

test('second pipe-and-drape bay uses metal impacts for hardware and fabric for the drape', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await openWorkshopJob(page, 'open-truss-master');
  await page.locator('[data-testid="truss-open-studio"]').click();
  await page.locator('[data-testid="truss-studio-pipe-drape-bay"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed.length)).toBe(6);
  const parts = [
    { id:'pipe-drape-base',anchor:[2,0,10] }, { id:'pipe-drape-base',anchor:[6,0,10] },
    { id:'pipe-drape-upright',anchor:[2,0,10] }, { id:'pipe-drape-upright',anchor:[6,0,10] },
    { id:'pipe-drape-crossbar',anchor:[4,4,10] }, { id:'pipe-drape-black',anchor:[4,4,10] },
  ];
  for (const part of parts) {
    await page.waitForTimeout(210);
    const placed = await page.evaluate(({id,anchor}) => (window as any).__loadout.truss.debugPlace(id,anchor,0), part);
    expect(placed,part.id).toBe(true);
    const id = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().audio.lastImpactId);
    if(part.id==='pipe-drape-black') expect(id).toBe('kit.drape_drop');
    else expect(id).toMatch(/^kit\.truss_[12]$/);
  }
  expect(errors).toEqual([]);
});
