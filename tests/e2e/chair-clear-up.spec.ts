import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {playShift} from './chair-clear-up-player';
const KEY='loadout.chair-clear-up.v1',READY={timeout:60000};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
/** Nothing under a thumb is small, and nothing lies on anything else. */
async function clear(page:Page){
 const s=page.locator('.chair-clear-up'),at=[];for(const q of ['.pt-stick','.sl-clamp','.crew-bar [data-pt=crew-next]','.crew-bar [data-pt=crew-whole]','.crew-bar [data-pt=crew-speed]','.pt-mid [data-pt=horn]','.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-head [data-pt=sound]']){const l=s.locator(q);if(await l.isVisible()){const b=await l.boundingBox();if(b)at.push({q,...b});}}
 const v=page.viewportSize()!;for(const a of at){expect(Math.min(a.width,a.height),a.q).toBeGreaterThanOrEqual(43.5);expect(a.x>=0&&a.y>=0&&a.x+a.width<=v.width+.5&&a.y+a.height<=v.height+.5,a.q+' on the screen').toBe(true);for(const c of at)if(a!==c)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5,a.q+' on '+c.q).toBe(true);}
}
async function open(page:Page,stars=[0,0,0],shift=1){
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 if(shift>1)await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({v:1,phase:'brief',shift,stars,help:true})] as const);
 await openWorkshopJob(page,'open-chair-clear-up');const s=page.locator('.chair-clear-up');await expect(s).toHaveAttribute('data-rendered','true',READY);
 if(shift>1)await s.locator('[data-sl=shift][data-value="'+shift+'"]').click();else await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();
 await expect(s).toHaveAttribute('data-shift',String(shift));await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-phase','work');return {s,errors};
}
const way={shift1:'Tidy rows',shift2:'What a mess',shift3:'Next event in an hour'} as const;
for(const id of [1,2,3] as const)test('Chair Clear-up, shift '+id+' by hand, '+way['shift'+id as keyof typeof way],async({page},info)=>{
 test.setTimeout(1500000);const {s,errors}=await open(page,[3,3,0],id);
 const end=await playShift(page,{limit:1380000,on:async b=>{await clear(page);if(b==='aim'||b==='loaded'||b==='rows')await page.screenshot({path:info.outputPath('chairs-'+id+'-'+b+'.png')});}});
 expect(end.hall.tally.helped).toBe(0);await expect(s).toHaveAttribute('data-phase','result',{timeout:60000});await expect(s.locator('.sl-stars')).toBeVisible({timeout:60000});await photo(page,s,info);
 const o=await saved(page);expect(o.stars[id-1]).toBeGreaterThanOrEqual(2);expect(errors).toEqual([]);
 console.log('CHAIRS',info.project.name,id,JSON.stringify({time:Math.round(end.hall.tally.time),stars:o.stars[id-1],tally:end.hall.tally}));
});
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
