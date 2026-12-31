import {expect,test} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {playShift} from './chair-clear-up-player';
import {READY,byHand,clear,open,saved} from './chair-clear-up-steps';
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
// Shift 3 is by far the longest and has a file to itself: chair-clear-up-three.spec.ts
for(const [id,name] of [[1,'Tidy rows'],[2,'What a mess']] as const)test('Chair Clear-up, shift '+id+' by hand, '+name,async({page},info)=>{test.setTimeout(1500000);await byHand(page,info,id);});
test('Chair Clear-up, shift 1 by nothing but the pointer',async({page},info)=>{test.setTimeout(1500000);await byHand(page,info,1,true);});
test('Chair Clear-up on the keyboard',async({page})=>{
 test.setTimeout(1500000);const {s,errors}=await open(page);const end=await playShift(page,{limit:1380000,keys:true});expect(end.hall.tally.helped).toBe(0);await expect(s.locator('.sl-stars')).toBeVisible({timeout:60000});expect((await saved(page)).stars[0]).toBeGreaterThanOrEqual(1);expect(errors).toEqual([]);
});
test('Chair Clear-up sideways',async({page},info)=>{
 test.setTimeout(1500000);await page.setViewportSize({width:844,height:390});const {s,errors}=await open(page);const end=await playShift(page,{limit:1380000,on:async b=>{await clear(page);if(b==='aim'||b==='loaded')await page.screenshot({path:info.outputPath('chairs-side-'+b+'.png')});}});
 expect(end.hall.tally.helped).toBe(0);await expect(s.locator('.sl-stars')).toBeVisible({timeout:60000});expect((await saved(page)).stars[0]).toBeGreaterThanOrEqual(2);expect(errors).toEqual([]);
});
test('Chair Clear-up keeps its place, and the crew finish the whole job when asked',async({page})=>{
 test.setTimeout(1200000);const {s}=await open(page);await playShift(page,{limit:300000,until:q=>q.hall.stacks.some(k=>k.items.length>1)});
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const kept=await saved(page);expect(kept.phase).toBe('work');
 await openWorkshopJob(page,'open-chair-clear-up');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','work');const back=await saved(page);expect(back.hall.stacks).toEqual(kept.hall.stacks);expect(Math.hypot(back.hall.me.x-kept.hall.me.x,back.hall.me.z-kept.hall.me.z)).toBeLessThan(.5);
 await s.locator('[data-pt=crew-speed]').click();await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-assist','true');/* on from one step into the next, through the change of crew, all the way to the lights */await expect(s).toHaveAttribute('data-stage','sweep',{timeout:400000});await expect(s).toHaveAttribute('data-assist','true');await expect(s).toHaveAttribute('data-phase','result',{timeout:560000});
});
