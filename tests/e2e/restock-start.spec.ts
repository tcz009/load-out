import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** The first press of the job on a phone that manages two pictures a second. It used to leave the lorry crawling in
 * for over three minutes, which looks just as if START did nothing. */
test('Fizzy Pop Run: START brings the lorry in on a very slow phone too',async({page})=>{
 test.setTimeout(240_000);
 await page.addInitScript(()=>{const w=window as any,raf=window.requestAnimationFrame.bind(window);w.__slow=false;w.__pictures=0;window.requestAnimationFrame=f=>raf(t=>{if(w.__slow)setTimeout(()=>{w.__pictures++;f(performance.now());},500);else f(t);});});
 await boot(page);await openWorkshopJob(page,'open-fizzy-pop-run');const job=page.locator('.restock-shift');await expect(job.locator('canvas')).toBeVisible({timeout:60_000});
 await page.evaluate(()=>{(window as any).__slow=true;});await expect(job).toHaveAttribute('data-phase','arrival');
 await job.locator('[data-rs=action]').click();const from=Date.now();await expect(job).toHaveAttribute('data-phase','opening');
 await expect(job).toHaveAttribute('data-phase','ready',{timeout:90_000});console.log('lorry in and open after',((Date.now()-from)/1000).toFixed(0),'s,',await page.evaluate(()=>(window as any).__pictures),'pictures');
 await expect(job.locator('[data-rs=action]')).toBeVisible();await page.evaluate(()=>{(window as any).__slow=false;});
});
