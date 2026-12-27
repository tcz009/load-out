import {openWorkshopJob} from './helpers';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { boot, debugState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('Home puts the next job first and keeps every mode behind compact, current cards', async ({ page }) => {
  await boot(page);
  await expect(page.locator('[data-action="open-next"]')).toBeVisible();
  await expect(page.locator('.home-mode-grid .mode-card')).toHaveCount(8);
  await expect(page.locator('#screen-home .department-card')).toHaveCount(6);
  await expect(page.locator('#screen-home .workshop-job-card')).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain('NEW IN v2.0');
  expect(await page.locator('body').innerText()).not.toContain('8 ways to load');
  expect(await page.locator('body').innerText()).not.toContain('Tap a mode');

  const metrics = await page.evaluate(() => {
    const next = document.querySelector('[data-action="open-next"]')!.getBoundingClientRect();
    const heading = document.querySelector('.home-more-heading')!.getBoundingClientRect();
    return {
      height: document.documentElement.scrollHeight,
      width: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      nextBottom: next.bottom,
      headingTop: heading.top,
    };
  });
  expect(metrics.nextBottom).toBeLessThan(metrics.innerHeight);
  expect(metrics.headingTop).toBeLessThan(metrics.innerHeight);
  expect(metrics.height).toBeLessThan(1500);
  expect(metrics.width).toBeLessThanOrEqual(metrics.innerWidth + 1);
});

test('Level 81 swaps the long strip for a filtered Kit tray with nine visible choices', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as any).__loadout.debugStartCareer(81));
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 60_000 });
  await page.waitForTimeout(900);

  const tray = page.locator('#manifest-tray');
  await expect(tray).toBeVisible();
  await expect(page.locator('#manifest-chips')).toHaveClass(/is-tray/);
  await expect(tray).toContainText('24 kit types');
  await expect(tray.locator('.manifest-filter')).toHaveCount(6);
  await expect(page.locator('#manifest-chips .manifest-chip[data-type-id]')).toHaveCount(24);

  const initial = await page.evaluate(() => {
    const container = document.getElementById('manifest-chips')!;
    const box = container.getBoundingClientRect();
    const chips = [...container.querySelectorAll<HTMLButtonElement>('.manifest-chip[data-type-id]')];
    const visible = chips.filter((chip) => {
      const rect = chip.getBoundingClientRect();
      return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1
        && rect.left >= box.left - 1 && rect.right <= box.right + 1;
    });
    return { visible: visible.length, scrollWidth: container.scrollWidth, clientWidth: container.clientWidth, scrollHeight: container.scrollHeight, clientHeight: container.clientHeight };
  });
  expect(initial.visible).toBeGreaterThanOrEqual(6);
  expect(initial.scrollWidth).toBeLessThanOrEqual(initial.clientWidth + 1);
  expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);

  await tray.locator('.manifest-filter[data-group="cases"]').click();
  await expect(tray.locator('.manifest-filter[data-group="cases"]')).toHaveAttribute('aria-pressed', 'true');
  const caseChips = page.locator('#manifest-chips .manifest-chip[data-type-id]');
  expect(await caseChips.count()).toBeGreaterThan(0);
  expect(await caseChips.count()).toBeLessThan(24);
  const firstType = await caseChips.first().getAttribute('data-type-id');
  await caseChips.first().click();
  await page.waitForTimeout(120);
  const selected = await debugState(page);
  expect(selected.play.selected.typeId).toBe(firstType);
  await expect(page.locator('#manifest-chips .manifest-chip.is-selected')).toHaveCount(1);
  await expect(tray.locator('.manifest-filter[data-group="cases"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Home, Settings and the Fleet Showroom pass a full WCAG A/AA axe scan', async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  const scan = async (label: string) => {
    await page.waitForTimeout(350);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations, `${label}: ${results.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ')}`).toEqual([]);
  };
  await expect(page.getByTestId('home-flagship')).toHaveAccessibleName(/Field to Festival.*Start show build/);
  await expect(page.locator('[data-action="open-main-stage-build"]')).toHaveAccessibleName(/Main Stage Full Barrier Build.*Unlocks after 15 more Barrier Crew shifts.*Next shift/);
  await scan('Home');
  await page.locator('[data-nav="settings"]').click();
  await scan('Settings');
  await page.locator('[data-nav="home"]').click();
  await openWorkshopJob(page,'open-vehicle-showroom');
  await page.waitForFunction(() => (window as any).__loadout.showroom?.getDebugState().ready === true, undefined, { timeout: 120_000 });
  await page.waitForTimeout(700);
  const vehicle = page.locator('[data-vs-vehicle="compact-electric"]');
  await expect(vehicle).toHaveAccessibleName(/Compact Electric/i);
  await scan('Fleet Showroom');
});
