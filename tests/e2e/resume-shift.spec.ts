import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { applyPlacementHint, boot, debugState, solveByHints, startFirstLevel } from './helpers';

test('save the load, reload and continue to the second job without losing undo', async ({ page }) => {
  await startFirstLevel(page);
  await page.locator('#game-canvas').focus();
  await applyPlacementHint(page);
  await page.keyboard.press('Enter');
  const first = (await debugState(page)).play.placed;
  expect(first).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Brew’s up.' })).toBeVisible();
  await page.locator('[data-action="pause-home"]').click();
  await boot(page);
  const resume = page.getByRole('button', { name: /Resume shift/ });
  await expect(resume).toBeVisible();
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect(page.getByRole('dialog', { name: 'Replace your saved shift?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep my saved shift' }).click();
  await resume.click();
  expect((await debugState(page)).play.placed).toEqual(first);
  await page.keyboard.press('u');
  expect((await debugState(page)).play.placed).toEqual([]);
  await page.locator('#game-canvas').focus();
  await solveByHints(page);
  await page.locator('#send-btn').click();
  await expect(page.locator('.result-modal')).toBeVisible({ timeout: 20_000 });
  await boot(page);
  await expect(resume).toHaveCount(0);
  await expect(page.locator('[data-action="open-next"]')).toContainText('Load 2 of 100');
});

test('truck tetris resumes the same queue and score', async ({ page }) => {
  await boot(page);
  await page.locator('[data-action="nav-workshop"]').click();
  await page.locator('[data-action="open-mode"][data-mode="tetris"]').click();
  await page.locator('[data-action="confirm-tetris"]').click();
  await page.locator('#game-canvas').focus();
  await applyPlacementHint(page);
  await page.keyboard.press('Enter');
  const before = (await debugState(page)).play;
  expect(before.placed).toHaveLength(1);
  await boot(page);
  await page.getByRole('button', { name: /Resume shift/ }).click();
  const after = (await debugState(page)).play;
  expect(after.placed).toEqual(before.placed);
  expect(after.queue).toEqual(before.queue);
  expect(after.score).toBe(before.score);
});

test('an unreadable active shift leaves the game launchable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('loadout.active-shift.v1', '{"mode":"daily","levelId":"DAILY-2026-99-99","dateKey":"2026-99-99","payload":{}}'));
  await boot(page);
  await expect(page.locator('[data-action="resume-shift"]')).toHaveCount(0);
  const build = await page.evaluate(() => window.__loadoutBuild);
  if (!build) throw new Error('Running bundle has no compiled build identity');
  expect(build.version).toBe(readFileSync(new URL('../../VERSION', import.meta.url),'utf8').trim());
  expect(build.buildId).toMatch(/^(?:[0-9a-f]{40}|unverified)$/);
  if(process.env.LOADOUT_BUILD_ID) expect(build.buildId).toBe(process.env.LOADOUT_BUILD_ID);
  await expect(page.locator('#version-pill')).toHaveText(`v${build.version} · ${build.buildId==='unverified'?'local':build.buildId.slice(0,7)}`);
});
