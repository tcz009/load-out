import {expect,test,type Locator} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {keep,lastButton} from './story-tea-moves';
const tea=(job:Locator)=>job.locator('[data-tour="tea"]');
const memory=(job:Locator)=>job.page().evaluate(()=>{const j=(window as any).__loadout.tourDayJob,m=j.renderer.info.memory;return {shapes:m.geometries as number,pictures:m.textures as number};});
/** The crew with a tea, straight after the last button of the story. */
test('the last truck away brings the whole crew together for a tea, once, and gives the phone its memory back',async({page},info)=>{
 test.setTimeout(900000);await keep(page,lastButton());await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day'),press=async(id:string)=>{const b=job.locator('[data-tour-action="'+id+'"]');await expect(b).toBeEnabled({timeout:90000});await b.click();};await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 await press('open-story');await press('advance');await expect(job).toHaveAttribute('data-tea','on',{timeout:120000});await expect(job).toHaveAttribute('data-story-phase','chapter-complete');
 const seen:string[]=[],state=()=>page.evaluate(()=>(window as any).__loadout.tourDayJob.getDebugState().tea as {beat:string;at:number;people:number;dog:boolean}|undefined);
 const at=[['open',1.1],['open',2.3],['sam',1.5],['knock',.55],['knock',.95],['knock',2.2],['jake',1.1],['jake',3.6],['terry',1.2],['jim',1.8],['end',1.2],['end',2.3]] as const;
 for(const [beat,when] of at){await expect.poll(async()=>{const s=await state();return s?s.beat===beat&&s.at>=when||['open','sam','knock','jake','terry','jim','end'].indexOf(s.beat)>['open','sam','knock','jake','terry','jim','end'].indexOf(beat):'over';},{timeout:120000,intervals:[40]}).toBe(true);
  const s=(await state())!;expect(s.people).toBe(11);expect(s.dog,'the guard dog is there').toBe(true);if(beat==='jim')await expect(page.locator('#gaffer-subtitle')).toBeVisible();await info.attach('tea-'+beat+'-'+when+'.jpg',{body:await page.screenshot({type:'jpeg',quality:86}),contentType:'image/jpeg'});seen.push(s.beat);}
 expect(seen.length).toBe(at.length);
 // Over by itself: back to the finished card, with a way to see it again.
 await expect(tea(job)).toBeHidden({timeout:60000});await expect(job).not.toHaveAttribute('data-tea',/.+/);await expect(job.locator('[data-tour="story-card"]')).toContainText('Festival story complete');
 await page.waitForTimeout(1500);const after=await memory(job);
 for(let i=0;i<2;i++){await press('story-tea');await expect(job).toHaveAttribute('data-tea','on',{timeout:120000});await page.waitForTimeout(1200);
  const skip=job.getByRole('button',{name:'Skip',exact:true}),box=(await skip.boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
  if(i)await page.keyboard.press('Escape');else await skip.click();
  await expect(tea(job)).toBeHidden();await expect(job).toBeVisible();await page.waitForTimeout(1500);}
 const end=await memory(job);expect(end.shapes,JSON.stringify({after,end})).toBeLessThanOrEqual(after.shapes);expect(end.pictures,JSON.stringify({after,end})).toBeLessThanOrEqual(after.pictures);
 // A story that is already finished does not play it at you again when you come back.
 await press('exit');await expect(job).toHaveCount(0);await openWorkshopJob(page,'open-tour-day');await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});await press('open-story');await expect(job).toHaveAttribute('data-story-phase','chapter-complete');await expect(tea(job)).toBeHidden();
});
test('sideways everybody is in the picture, and Skip works before it has even loaded',async({page},info)=>{
 test.setTimeout(600000);await page.setViewportSize({width:844,height:390});await keep(page,lastButton());await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day'),press=async(id:string)=>{const b=job.locator('[data-tour-action="'+id+'"]');await expect(b).toBeEnabled({timeout:90000});await b.click();};await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 await press('open-story');await press('advance');await expect(tea(job)).toBeVisible({timeout:90000});await job.getByRole('button',{name:'Skip',exact:true}).click();await expect(tea(job)).toBeHidden();await page.waitForTimeout(6000);await expect(tea(job)).toBeHidden();await expect(job).not.toHaveAttribute('data-tea',/.+/);
 await press('story-tea');await expect(job).toHaveAttribute('data-tea','on',{timeout:120000});
 const shot=async(beat:string,at:number)=>{await page.evaluate(({beat,at})=>{const t=(window as any).__loadout.tourDayJob.tea,order=['open','sam','knock','jake','terry','jim','end'];t.start(order.indexOf(beat));for(let i=0;i<at*20;i++)t.update(.05);},{beat,at});await page.waitForTimeout(700);await info.attach('tea-wide-'+beat+'-'+at+'.jpg',{body:await page.screenshot({type:'jpeg',quality:86}),contentType:'image/jpeg'});};
 for(const [beat,at] of [['open',1.5],['sam',1],['knock',.9],['jake',1],['terry',1],['jim',1],['end',1.2],['end',2.6]] as const)await shot(beat,at);
 // The last look is at the very end of it, so it is over by itself; Skip half way through is another go.
 await expect(tea(job)).toBeHidden({timeout:60000});await press('story-tea');await expect(job).toHaveAttribute('data-tea','on',{timeout:120000});await job.getByRole('button',{name:'Skip',exact:true}).click({timeout:30000});await expect(tea(job)).toBeHidden();
});
