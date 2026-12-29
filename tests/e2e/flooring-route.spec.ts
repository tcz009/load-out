import { expect,test,type Page } from '@playwright/test';
import { openWorkshopJob } from './helpers';
/** The first version of the job is kept behind the new one's card. */
const openFirst=async(page:Page)=>{await openWorkshopJob(page,'open-flooring-crew');await page.locator('.mat-run [data-sl=old]').click({timeout:60000});await expect(page.locator('.floor-shift')).toBeVisible({timeout:60000});};
test('Flooring: plan a constrained route, build, open and unlock the next contract',async({page},info)=>{
 test.setTimeout(120000); await page.emulateMedia({reducedMotion:'reduce'}); await page.goto('/'); await openFirst(page);
 const job=page.locator('.floor-shift'); await expect(job.locator('[data-floor-route=night-diversion]')).toBeDisabled();
 await job.locator('[data-floor-route=wet-field]').click(); const route=job.locator('.floor-route'); await expect(route).toBeVisible();
 await route.locator('[data-cell="19"]').click();await expect(route.locator('[data-route-message]')).toContainText('fenced off');
 await route.locator('[data-cell="5"]').click();await expect(route.locator('[data-route-message]')).toContainText('must touch');
 await route.locator('[data-route-action=submit]').click();await expect(route.locator('[data-route-message]')).toContainText('Finish a connected');
 await route.locator('[data-cell="25"]').click();await route.locator('[data-route-action=undo]').click();await expect(route).toHaveAttribute('data-panels','1');
 for(const id of [18,12,6,0,1,2,3,4,5])await route.locator('[data-cell="'+id+'"]').click();
 await expect(route).toHaveAttribute('data-panels','10');await route.locator('[data-route-action=submit]').click();
 await expect(route).toHaveAttribute('data-phase','ready');await route.locator('[data-route-action=open]').click();await expect(route.locator('[data-route-message]')).toContainText('Gold plan');
 await page.screenshot({path:info.outputPath('flooring-route-open.png')});
 await route.locator('[data-route-action=exit]').click();await expect(job.locator('[data-floor-route=wet-field]')).toContainText('BEST: 10 PANELS');await expect(job.locator('[data-floor-route=night-diversion]')).toBeEnabled();
 await job.locator('[data-floor-route=night-diversion]').click();
 for(const id of [25,26,27,28,22,16,15,14,13,7,1,2,3,4,5])await route.locator('[data-cell="'+id+'"]').click();
 await route.locator('[data-route-action=submit]').click();await expect(route).toHaveAttribute('data-phase','ready');await route.locator('[data-route-action=open]').click();
 await expect(route.locator('[data-route-message]')).toContainText('Gold plan');
 await page.reload();await openFirst(page);await expect(job.locator('[data-floor-route=night-diversion]')).toContainText('BEST: 16 PANELS');
});
test('the original two flooring shifts still collect, rotate, connect and complete',async({page})=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openFirst(page);
 const job=page.locator('.floor-shift');const action=(name:string)=>job.locator('[data-floor="'+name+'"]');
 for(const [id,count] of [['walkway',10],['road',7]] as const){
  await job.locator('[data-job='+id+']').click();
  for(let i=0;i<count;i++){
   await action('collect').click();await expect(job).toHaveAttribute('data-phase','place');
   if(i%3===1)await action('rotate').click();
   await job.locator('[data-slot].active').click();await expect(job).toHaveAttribute('data-phase','lock');
   await action('lock').click();
  }
  await expect(job).toHaveAttribute('data-phase','ready');await action('open').click();
  await expect(job.locator('[data-floor-count]')).toContainText('SHIFT COMPLETE');
  await action('menu').click();await expect(job.locator('[data-job=walkway]')).toBeVisible();
 }
});
