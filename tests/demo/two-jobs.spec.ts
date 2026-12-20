import { expect, test } from '@playwright/test';

test('the public demo opens, resumes and completes only two jobs', async ({ page }) => {
  const errors: string[] = [];
  const otherOrigins: string[] = [];
  const origin = new URL(test.info().project.use.baseURL!).origin;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (['https:', 'http:'].includes(url.protocol) && url.origin !== origin) otherOrigins.push(url.origin);
  });
  await page.addInitScript(() => localStorage.setItem('loadout.save.v1', 'not-a-demo-save'));
  await page.goto('./');
  await expect(page).toHaveTitle(/free demo/i);
  await expect(page.getByText('TWO JOBS. TWO TRUCKS.')).toBeVisible();
  const jobs = page.locator('[data-action="open-demo-job"]');
  await expect(jobs).toHaveCount(2);
  await expect(jobs.nth(1)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Career', exact: true })).toHaveCount(0);
  await jobs.first().click();
  const start = page.locator('[data-action="confirm-start"]');
  await start.click();

  const solve = async (max: number) => {
    const hint = page.locator('#hint-btn');
    for (let i = 0; i < max; i += 1) {
      if ((await page.locator('#send-label').innerText()) === 'Strap & Send' && await page.locator('#send-btn').isEnabled()) break;
      await hint.click();
      await expect(page.locator('#send-label')).toHaveText('Drop here', { ignoreCase: true });
      await page.locator('#send-btn').click();
    }
    await expect(page.locator('#send-label')).toHaveText('Strap & Send', { ignoreCase: true });
    await expect(page.locator('#send-btn')).toBeEnabled();
    await page.locator('#send-btn').click();
  };

  await page.reload();
  await page.getByRole('button', { name: /Resume shift/ }).click();
  await expect(page.locator('#hud-title')).toContainText('First Day, First Deck');
  await solve(8);
  await page.getByRole('button', { name: /Next truck: Luton/ }).click();
  await expect(page.locator('#hud-title')).toContainText('Let There Be Bass');
  await solve(24);
  await expect(page.getByRole('heading', { name: 'Demo complete!' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to demo' }).click();
  await expect(page.getByRole('heading', { name: 'Both trucks sent!' })).toBeVisible();
  await page.reload();
  await expect(jobs.nth(1)).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem('loadout.save.v1'))).toBe('not-a-demo-save');
  expect(!!await page.evaluate(() => localStorage.getItem('demo.loadout.save.v1'))).toBe(true);
  expect(errors).toEqual([]);
  expect(otherOrigins).toEqual([]);
});
