import {test,expect} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Home features Field to Festival under the lorry game and three jobs for today',async({page},info)=>{
 test.setTimeout(180000);await boot(page);
 const home=page.locator('#screen-home'),card=home.getByTestId('home-flagship');
 await expect(card).toBeVisible();await expect(card).toContainText('Start show build');
 await expect(home.locator('[data-action="open-next"]')).toContainText('Start here');await expect(home.locator('.is-today .workshop-job-card')).toHaveCount(3);await expect(home.locator('[data-action=all-jobs]')).toBeVisible();
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?568:844});
  // A new player's first job comes first, whole, on every phone; today's jobs start under it in the same view.
  const first=home.locator('[data-action="open-next"]');
  expect(await first.evaluate(e=>e.getBoundingClientRect().bottom<innerHeight)).toBe(true);
  expect((await first.boundingBox())!.y).toBeLessThan((await card.boundingBox())!.y);
  expect(await home.locator('.is-today').evaluate((e,small)=>small||e.getBoundingClientRect().top<innerHeight,width===320)).toBe(true);expect(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:info.outputPath('home-featured-festival.png')});
 await card.click();const field=page.getByTestId('field-to-festival');await expect(field).toBeVisible();await expect(field).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 await expect(field).toHaveAttribute('data-step','0');await expect(field).toHaveAttribute('data-mode','guided');
 await field.getByTestId('f2f-next').click();await field.getByTestId('f2f-place-control').click();
 await expect(field).toHaveAttribute('data-step','1');await field.locator('.f2f-head [data-f2f=exit]').click();
 await expect(card).toContainText('Resume build');await expect(card).toContainText('1 of 45');
 await card.click();await expect(field).toHaveAttribute('data-step','1');await expect(field).toHaveAttribute('data-mode','guided');await expect(field).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 await field.locator('.f2f-head [data-f2f=exit]').click();await expect(home.locator('[data-action="open-next"]')).toBeVisible();
});
