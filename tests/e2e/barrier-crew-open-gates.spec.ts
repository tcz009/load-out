import {workshopJob,prepareBasePedStock} from './helpers';
import { expect, test } from '@playwright/test';

test('Barrier Crew: four peds, one queue, undo, gate reveal and replay', async ({ page }) => {
  test.setTimeout(480000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const workshop = await workshopJob(page,'open-barrier-shift');
  await workshop.click();
  await page.locator('.bc-hub-grid button[data-job=ped]').click();
  const job = page.locator('.bc-shift');
  await expect(job.getByRole('heading', { name: 'Open the Gates' })).toBeVisible({ timeout: 60_000 });
  const action = (name: string) => job.getByRole('button', { name, exact: true });
  const fit = async (n: number) => {
    const pickup = action('Pick up barrier');
    const bounds = await pickup.boundingBox();
    const viewport = page.viewportSize();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport!.width + 1);
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    await pickup.click();
    await action('Hook it on').click();
    await expect(job).toHaveAttribute('data-placed', String(n));
  };
  await prepareBasePedStock(job);
  await expect(job).toHaveAttribute('data-placed', '0');
  await expect(job.getByRole('button', { name: /Drive to|Turn 90|Gaffer’s walk-round/ })).toHaveCount(0);
  await fit(1);
  await action('Undo').click();
  await expect(job).toHaveAttribute('data-placed', '0');
  await expect(job).toHaveAttribute('data-ped-stock-count','4',{timeout:60000});
  for (let i = 1; i <= 4; i++) await fit(i);
  await expect(job).toHaveAttribute('data-phase', 'open');
  await expect(job.getByText('GATES OPEN', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await action('Begin get-out').click();
  for(let i=3;i>=0;i--){await action('Return barrier').click();await expect(job).toHaveAttribute('data-ped-stock-count',String(4-i),{timeout:60000});}
  await action('Secure returned pack').click();await action('Collect PED pack').click();await expect(job).toHaveAttribute('data-phase','complete',{timeout:60000});
  await action('Play again').click();
  await expect(job).toHaveAttribute('data-placed', '0');
  await action('Back to shifts').click();
  await page.getByRole('button',{name:'Back to Home'}).click();
  await expect(job).toHaveCount(0);
  await expect(workshop).toBeVisible();
});
