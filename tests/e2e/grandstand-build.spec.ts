import { expect,test } from '@playwright/test';
import { openWorkshopJob } from './helpers';
test('Grandstand Build: every deck, seat, stair and rail goes on, then 24 guests sit down, both ways up',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>localStorage.setItem('loadout-seating-conference','1'));await page.goto('/');await openWorkshopJob(page,'open-seating-crew');
 const job=page.locator('.se-shift');await job.locator('button[data-job=grandstand]').click({timeout:60000});await expect(job).toHaveAttribute('data-phase','building');
 const upright=page.viewportSize()!,sections=11;
 for(let n=1;n<=sections;n++){
  if(n===5)await page.setViewportSize({width:upright.height,height:upright.width});if(n===9)await page.setViewportSize(upright);
  await job.locator('[data-se=pick]').click();const pin=job.locator('.se-pin.active');await expect(pin).toBeInViewport();if(n===5)await page.screenshot({path:info.outputPath('grandstand-pins-sideways.png')});await pin.click();
  if(n<sections)await expect(job.locator('[data-se-progress]')).toContainText(`${n} / ${sections} SECTIONS`,{timeout:20000});
  if(n===3||n===7)await page.screenshot({path:info.outputPath(`grandstand-${n}.png`)});
 }
 await expect(job).toHaveAttribute('data-phase','complete',{timeout:20000});await expect(job.locator('[data-se-progress]')).toContainText('24 / 24 SEATS');
 await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.seatingCrew.people.filter((p:any)=>p.visible).length),{timeout:30000}).toBe(24);
 await page.screenshot({path:info.outputPath('grandstand-done.png')});
 // Leaving a half-built stand starts it afresh: this job keeps no half-built save.
 await job.locator('[data-se=replay]').click();await job.locator('[data-se=pick]').click();await job.locator('.se-pin.active').click();await expect(job.locator('[data-se-progress]')).toContainText('1 / 11 SECTIONS',{timeout:20000});
 await job.locator('[data-se=exit]').click();await openWorkshopJob(page,'open-seating-crew');await job.locator('button[data-job=grandstand]').click();await expect(job.locator('[data-se-progress]')).toContainText('0 / 11 SECTIONS');
});
