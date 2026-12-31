import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/* A new player's first visit goes straight on to the first shift, and that has a
 * dozen models to fetch. Until they are here the menu is up, and every button
 * on it has to work: nothing may open over the top of what they chose. */
const LATE=6000,hub=(page:Page)=>page.locator('.site-shift-hub');
async function visit(page:Page){
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(late=>{const real=window.fetch.bind(window),w=window as unknown as {late:boolean;held:number;landed:number};w.late=false;w.held=w.landed=0;window.fetch=(i,n)=>{const url=i instanceof Request?i.url:String(i);if(!w.late||!/\.glb/i.test(url))return real(i,n);w.held++;return new Promise(ok=>setTimeout(ok,late)).then(()=>real(i,n)).finally(()=>{w.landed++;});};},LATE);
 await boot(page);await page.evaluate(()=>{(window as unknown as {late:boolean}).late=true;});await openWorkshopJob(page,'open-site-access');await expect(hub(page).locator('.bc-hub-menu')).toBeVisible({timeout:30000});
 // Still on their way: otherwise this proves nothing.
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {held:number}).held),{timeout:15000}).toBeGreaterThan(0);expect(await page.evaluate(()=>(window as unknown as {landed:number}).landed)).toBe(0);
}
/** All of them are here, and there has been time to build the shift. */
const landed=async(page:Page)=>{await expect.poll(()=>page.evaluate(()=>{const w=window as unknown as {held:number;landed:number};return w.held-w.landed;}),{timeout:60000}).toBe(0);await page.waitForTimeout(1500);};
test('Site Access Crew, models late: Back to Home goes home and stays there',async({page})=>{
 test.setTimeout(150000);await visit(page);await hub(page).getByRole('button',{name:'Back to Home'}).click();await expect(hub(page)).toHaveCount(0);await landed(page);await expect(hub(page)).toHaveCount(0);await expect(page.locator('.sa-shift')).toHaveCount(0);
});
test('Site Access Crew, models late: Chippy Crew opens and nothing comes up over it',async({page})=>{
 test.setTimeout(150000);await visit(page);await hub(page).locator('[data-shifts=chippy]').click();await expect(hub(page).locator('h2')).toHaveText('Chippy Crew');await landed(page);await expect(hub(page).locator('.bc-hub-menu')).toBeVisible();await expect(hub(page).locator('h2')).toHaveText('Chippy Crew');await expect(page.locator('.sa-shift')).toHaveCount(0);
 await hub(page).locator('[data-shifts=site]').click();await hub(page).locator('[data-shift=induction]').click();await expect(page.locator('.sa-shift')).toBeVisible({timeout:60000});
});
test('Site Access Crew, models late: left alone, the first shift opens by itself',async({page})=>{
 test.setTimeout(150000);await visit(page);await expect(hub(page).locator('[data-sa-loadstatus]')).toHaveText('Loading shift…');await expect(page.locator('.sa-shift')).toBeVisible({timeout:60000});await expect(hub(page).locator('.bc-hub-menu')).toBeHidden();
});
