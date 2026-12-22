import { expect, test } from '@playwright/test';
import { boot } from './helpers';
test.use({ serviceWorkers: 'block' });

test('Kit Showroom distinguishes actual models, case contents and references', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await boot(page);
  await page.locator('#screen-home [data-action="open-kit-showroom"]').click();
  const root = page.locator('.ks-root');
  const stage = root.locator('.ks-stage');
  await expect(root).toHaveAttribute('aria-modal', 'true');
  await expect(stage).toHaveAttribute('data-kit-state', 'ready', { timeout: 60_000 });
  await expect(root.locator('[data-kind="all"]')).toContainText('317');
  const select = async (kind:string,query:string,key:string) => {
    await root.locator(`[data-kind="${kind}"]`).click();
    await root.locator('input').fill(query);
    await root.locator(`[data-key="${key}"]`).click();
    await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});
  };
  await select('blueprint','band-kick','blueprint:band-kick');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('cargo','led_dolly','cargo:led_dolly');
  await expect(root.locator('.ks-notes')).toContainText('8 × LED cabinet');
  await select('blueprint','box-tee','blueprint:box-tee');
  await expect(root.locator('.ks-detail')).toContainText('Actual game-generated');
  await root.locator('[data-ks="compare"]').click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});
  await expect(root.locator('.ks-detail')).toContainText('not used in gameplay');
  await root.locator('[data-ks="top"]').click();
  await select('reference','drumkit','reference:band-drumkit');
  await expect(root.locator('.ks-detail')).toContainText('not extra stock');
  expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await root.locator('[data-ks="exit"]').click();
  await expect(root).toHaveCount(0);
  expect(errors).toEqual([]);
});
