import {expect,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {playShift} from './chair-clear-up-player';
/** What the Chair Clear-up browser tests share. */
export const KEY='loadout.chair-clear-up.v1',READY={timeout:60000};
export const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
/** Nothing under a thumb is small, and nothing lies on anything else. */
export async function clear(page:Page){
 const s=page.locator('.chair-clear-up'),at=[];for(const q of ['.pt-stick','.sl-clamp','.crew-bar [data-pt=crew-next]','.crew-bar [data-pt=crew-whole]','.crew-bar [data-pt=crew-speed]','.pt-mid [data-pt=horn]','.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-head [data-pt=sound]']){const l=s.locator(q);if(await l.isVisible()){const b=await l.boundingBox();if(b)at.push({q,...b});}}
 const v=page.viewportSize()!;for(const a of at){expect(Math.min(a.width,a.height),a.q).toBeGreaterThanOrEqual(43.5);expect(a.x>=0&&a.y>=0&&a.x+a.width<=v.width+.5&&a.y+a.height<=v.height+.5,a.q+' on the screen').toBe(true);for(const c of at)if(a!==c)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5,a.q+' on '+c.q).toBe(true);}
}
export async function open(page:Page,stars=[0,0,0],shift=1){
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 if(shift>1)await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({v:1,phase:'brief',shift,stars,help:true})] as const);
 await openWorkshopJob(page,'open-chair-clear-up');const s=page.locator('.chair-clear-up');await expect(s).toHaveAttribute('data-rendered','true',READY);
 if(shift>1)await s.locator('[data-sl=shift][data-value="'+shift+'"]').click();else await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();
 await expect(s).toHaveAttribute('data-shift',String(shift));await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-phase','work');return {s,errors};
}
/** One whole shift played by hand, checked and photographed. */
export async function byHand(page:Page,info:TestInfo,id:1|2|3,pointer=false){
 const {s,errors}=await open(page,[3,3,0],id);
 const end=await playShift(page,{limit:1380000,pointer,on:async b=>{await clear(page);if(b==='aim'||b==='loaded'||b==='rows')await page.screenshot({path:info.outputPath('chairs-'+id+'-'+b+'.png')});}});
 expect(end.hall.tally.helped).toBe(0);await expect(s).toHaveAttribute('data-phase','result',{timeout:60000});await expect(s.locator('.sl-stars')).toBeVisible({timeout:60000});await photo(page,s,info);
 const o=await saved(page);expect(o.stars[id-1]).toBeGreaterThanOrEqual(2);expect(errors).toEqual([]);
 console.log('CHAIRS',info.project.name,id,JSON.stringify({time:Math.round(end.hall.tally.time),stars:o.stars[id-1],tally:end.hall.tally}));
}
