import { expect,test,type Locator,type Page } from '@playwright/test';
import { openWorkshopJob } from './helpers';
/** Every bay button is whole, on the picture, big enough for a thumb, and has nothing lying on it. */
const pinsApart=async(page:Page,job:Locator)=>{
 const pins=await job.locator('.se-pin').evaluateAll(all=>all.map(e=>{const r=e.getBoundingClientRect(),view=e.closest('.se-view')!.getBoundingClientRect(),in3=[.1,.5,.9].every(x=>[.1,.5,.9].every(y=>document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)===e));return {id:e.textContent,ok:in3&&r.width>=43.5&&r.height>=43.5&&r.left>=view.left&&r.right<=view.right&&r.top>=view.top&&r.bottom<=view.bottom};}));
 expect(pins.length).toBeGreaterThan(0);expect(pins.filter(p=>!p.ok),JSON.stringify(page.viewportSize())).toEqual([]);
};
test('Grandstand Build: every deck, seat, stair and rail goes on, then 24 guests sit down, both ways up',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>localStorage.setItem('loadout-seating-conference','1'));await page.goto('/');await openWorkshopJob(page,'open-seating-crew');
 const job=page.locator('.se-shift');await job.locator('button[data-job=grandstand]').click({timeout:60000});await expect(job).toHaveAttribute('data-phase','building');
 const upright=page.viewportSize()!,sections=11;
 for(let n=1;n<=sections;n++){
  if(n===5)await page.setViewportSize({width:upright.height,height:upright.width});if(n===9)await page.setViewportSize(upright);
  await job.locator('[data-se=pick]').click();const pin=job.locator('.se-pin.active');await expect(pin).toBeInViewport();
  // The first pieces of each kind show the most buttons: looked at on all three phone shapes.
  if(n===1||n===4){const now=page.viewportSize()!;for(const [width,height] of [[320,568],[390,844],[844,390]]){await page.setViewportSize({width,height});await expect(()=>pinsApart(page,job)).toPass({timeout:10000});await page.screenshot({path:info.outputPath(`grandstand-pins-${n}-${width}.png`)});}await page.setViewportSize(now);}
  await pinsApart(page,job);await pin.click();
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
