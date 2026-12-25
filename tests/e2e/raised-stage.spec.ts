import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {RAISED_STAGE_BATCHES,RAISED_STAGE_STOCK} from '../../src/truss/raised-stage-plan';
test('raised stage native stock builds in order, frame and motor shots, save and final reveal',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-raised-stage').click();const job=page.getByTestId('raised-stage-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});
 await job.locator('[data-rs=deck]').click();await expect(job).toHaveAttribute('data-step','0');await expect(job).toHaveAttribute('data-mistakes','1');
 for(const [i,b] of RAISED_STAGE_BATCHES.entries()){
  await job.locator('[data-rs='+b.id+']').click();await expect(job).toHaveAttribute('data-step',String(i+1));await expect(job).toHaveAttribute('data-busy','false');
  if(b.id==='frame'){await job.locator('[data-rs=view-frame]').first().click();await page.screenshot({path:info.outputPath('raised-stage-braced-frame.png')});}
  if(b.id==='rig'){await job.locator('[data-rs=view-rig]').first().click();await page.screenshot({path:info.outputPath('raised-stage-rig.png')});await job.locator('[data-rs=exit]').click();await page.getByTestId('truss-raised-stage').click();await expect(job).toHaveAttribute('data-ready','true');await expect(job).toHaveAttribute('data-step','5');}
 }
 await expect(job).toHaveAttribute('data-complete','true');await expect(job).toHaveAttribute('data-stock',String(RAISED_STAGE_STOCK));await job.locator('[data-rs=front]').click();await page.screenshot({path:info.outputPath('raised-stage-finished.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await job.locator('[data-rs=exit]').click();await expect(page.getByTestId('truss-hub')).toBeVisible();
});
