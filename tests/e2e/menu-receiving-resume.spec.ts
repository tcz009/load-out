import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block'});
/** Coming back to a delivery brings the same guide as coming straight from the lorry, with a ? of its own room at every size. */
async function guide(page:Page,job:Locator){
 const ask=job.locator('.job-guide-button');await expect(ask).toBeVisible();
 for(const [width,height] of [[320,568],[844,390],[667,375],[390,844]] as const){
  await page.setViewportSize({width,height});await page.waitForTimeout(300);
  expect(await ask.evaluate(b=>{const g=b.getBoundingClientRect(),lies=(r:DOMRect)=>Math.min(r.right,g.right)-Math.max(r.left,g.left)>1&&Math.min(r.bottom,g.bottom)-Math.max(r.top,g.top)>1;
   return [...b.parentElement!.querySelectorAll('small,h2,button')].filter(e=>{if(e===b)return false;const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].some(lies)||e.matches('button')&&lies(e.getBoundingClientRect());}).map(e=>e.textContent);}),width+' by '+height).toEqual([]);
 }
 await ask.click();await expect(page.locator('.job-guide h2')).toHaveText('Touring Deliveries');await page.locator('.job-guide .primary-button').click();await expect(page.locator('.job-guide')).toHaveCount(0);
}
test('pending delivery resumes from Home and Jobs',async({page})=>{
 test.setTimeout(240000);await page.addInitScript(()=>{if(!localStorage.getItem('loadout.dispatch.receipt.v1'))localStorage.setItem('loadout.dispatch.receipt.v1',JSON.stringify({jobId:'tour-control',checked:1}));});await boot(page);
 await page.locator('[data-action=resume-delivery]').click();let job=page.locator('.delivery-shift');await expect(job).toHaveAttribute('data-checked','1',{timeout:60000});await guide(page,job);await job.locator('[data-dr=exit]').click();await expect(page.locator('#screen-home')).toBeVisible();
 await page.locator('[data-action=nav-workshop]').click();await page.locator('[data-action=resume-delivery-workshop]').click();await expect(job).toHaveAttribute('data-checked','1',{timeout:60000});await guide(page,job);await job.locator('[data-dr=exit]').click();await expect(page.locator('#screen-workshop [data-action=resume-delivery-workshop]')).toBeVisible();
});
