import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const truck=(url:string)=>/\/flatbeds\/rigid18\.glb(?:\?|$)/.test(url),tele=(url:string)=>/\/forklifts\/telehandler\.glb(?:\?|$)/.test(url);
test('fresh Home flagship opens with only the initial kit, not hidden truck or telehandler; vehicle prefetch starts after the plan',async({page},info)=>{
 test.setTimeout(240000);const requests:string[]=[];await boot(page);page.on('request',r=>{if(/\.glb(?:\?|$)/.test(r.url()))requests.push(r.url());});
 const card=page.getByTestId('home-flagship');const start=Date.now();await card.focus();await card.press('Enter');const job=page.getByTestId('field-to-festival');await expect(job).toBeVisible({timeout:120000});const shell=Date.now()-start;
 await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:180000});await expect(job).toHaveAttribute('data-initial-template-count','5');await expect(job).toHaveAttribute('data-fleet-ready','');
 expect(requests.some(truck)).toBe(false);expect(requests.some(tele)).toBe(false);const report={shellMs:shell,readyMs:Date.now()-start,glbRequests:[...new Set(requests.map(u=>new URL(u).pathname))]};console.log('FIELD_STARTUP '+JSON.stringify(report));await info.attach('startup',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 await job.getByTestId('f2f-next').click();await job.getByTestId('f2f-place-control').click();await expect(job).toHaveAttribute('data-step','1');
 await expect.poll(()=>requests.some(truck),{timeout:60000}).toBe(true);expect(requests.some(tele)).toBe(false);
 await job.locator('.f2f-head [data-f2f=exit]').click();await expect(job).toHaveCount(0);
});
test('delivery-required vehicle download failure is recoverable without advancing or losing saved work',async({page})=>{
 test.setTimeout(240000);let fail=true;await page.route(/\/forklifts\/telehandler\.glb(?:\?|$)/,async r=>{if(fail){fail=false;await r.abort();}else await r.continue();});
 await boot(page);await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:6,mode:'guided',manualSteps:1,crewSteps:5})));
 await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival');await expect(job).toHaveAttribute('data-step','6');await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:180000});
 const retry=job.getByTestId('f2f-retry-kit');await expect(retry).toBeVisible({timeout:90000});await expect(job).toHaveAttribute('data-required-kit-ready','false');await expect(job).toHaveAttribute('data-step','6');
 await retry.click();await expect(job).toHaveAttribute('data-required-kit-ready','true',{timeout:90000});await expect(job).toHaveAttribute('data-fleet-ready','truck,tele');await expect(job).toHaveAttribute('data-step','6');
});
