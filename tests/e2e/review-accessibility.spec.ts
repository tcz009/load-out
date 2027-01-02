import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { boot, openWorkshopJob, details } from './helpers';

test.use({serviceWorkers:'block'});

test('Home has one main landmark and retains an accessible playfield only during loading gameplay', async ({page}) => {
  await boot(page);
  await expect(page.getByRole('main', {name:'Game menu'})).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.locator('#canvas-wrap')).toHaveJSProperty('inert', true);
  const checks = await new AxeBuilder({page}).withRules(['landmark-one-main','region']).analyze();
  expect(checks.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
  await page.locator('[data-action="open-next"]').click();
  await page.locator('[data-action="confirm-start"]').click();
  await expect(page.locator('#canvas-wrap')).toHaveJSProperty('inert', false);
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex','0');
});

const chapters = [
  {action:'open-pontoon-crew', id:'pontoon-job', status:'.pontoon-counts small', exit:'[data-pontoon-action="exit"]'},
  {action:'open-drone-crew', id:'drone-job', status:'.drone-status small', exit:'[data-drone-action="exit"]'},
  {action:'open-nye-crew', id:'nye-job', status:'.nye-status small', exit:'[data-nye-action="exit"]'},
  {action:'open-tour-day', id:'tour-day', status:'.tour-counters small', exit:'[data-tour-action="exit"]'},
] as const;

for (const chapter of chapters) {
  test(`${chapter.id} manifest is tappable and stock counts legible at 320 and 390px`, async ({page}) => {
    await page.emulateMedia({reducedMotion:'reduce'});
    await boot(page);
    await openWorkshopJob(page,chapter.action);
    const root = page.getByTestId(chapter.id);
    const summary = root.locator('.vt-manifest > summary');
    await details(root);
    await expect(summary).toBeVisible();
    for (const size of [{width:390,height:844},{width:320,height:568}]) {
      await page.setViewportSize(size);
      await summary.scrollIntoViewIfNeeded();
      expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(summary).toBeInViewport();
      const sizes=await root.locator(chapter.status).evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
      expect(sizes.length).toBeGreaterThan(0);
      expect(sizes.every(s=>s>=11)).toBe(true);
      expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
      await summary.click();
      await expect(root.locator('.vt-manifest')).toHaveJSProperty('open',true);
      await summary.click();
      await expect(root.locator('.vt-manifest')).toHaveJSProperty('open',false);
    }
    await root.locator(chapter.exit).click();
    await expect(root).not.toBeVisible();
  });
}

// The independent audit caught a late chapter opening after other 3D jobs.
// Keep a repeated-scene entry check at the existing readiness timeout rather
// than letting fresh-context layout checks hide that regression.
test('Full Shift shell still opens after three other chapter scenes in one session',async({page})=>{
  test.setTimeout(120000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  for(const chapter of chapters){
    await page.setViewportSize({width:390,height:844});
    await openWorkshopJob(page,chapter.action);
    const root=page.getByTestId(chapter.id),summary=root.locator('.vt-manifest > summary');
    await details(root);await expect(summary).toBeVisible();
    for(const size of [{width:390,height:844},{width:320,height:568}]){
      await page.setViewportSize(size);
      await summary.scrollIntoViewIfNeeded();
      await summary.click();
      await expect(root.locator('.vt-manifest')).toHaveJSProperty('open',true);
      await summary.click();
    }
    await root.locator(chapter.exit).click();await expect(root).not.toBeVisible();
  }
});
