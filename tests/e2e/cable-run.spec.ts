import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {playCable} from './cable-run-player';
import {SAVE_KEY,freshSave,type CableSave} from '../../src/cable/cable-job';
import {ENDS} from '../../src/cable/cable-plan';
const SLOW=!!process.env.CI,READY={timeout:60000},saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY) as Promise<CableSave>;
const open=async(page:Page,save?:CableSave)=>{await page.emulateMedia({reducedMotion:'reduce'});if(save)await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},[SAVE_KEY,JSON.stringify(save)] as const);await boot(page);await openWorkshopJob(page,'open-cable-crew');const s=page.locator('.cable-run');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
for(const [hands,start,w,h,cableFirst] of [['touch','stage',390,844,false],['touch','foh',844,390,true],['keys','foh',844,390,false]] as const)test('Cable Crew by '+hands+', from '+start+', '+w+' by '+h+(cableFirst?', cable first':', ramps first'),async({page},info)=>{
 test.setTimeout(SLOW?900000:300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page);await page.screenshot({path:info.outputPath('cable-brief.png')});await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-phase','push',READY);
 await playCable(page,{hands,start,cableFirst,most:SLOW?800000:240000,shot:async n=>{await page.screenshot({path:info.outputPath('cable-'+n+'.png')});}});
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:60000});await page.screenshot({path:info.outputPath('cable-card.png')});await photo(page,s,info);const o=await saved(page);console.log('cable '+hands+' '+start+': '+o.stars+' stars, '+Math.round(o.time)+' s, snags '+o.snags+', '+o.order+' first');expect(o.start).toBe(start);expect(o.order).toBe(cableFirst?'cable':'ramps');expect(o.pieces.every(p=>p.shut&&p.in)).toBe(true);expect(errors).toEqual([]);
});
test('Cable Crew keeps its place, and the first version is still there',async({page})=>{
 test.setTimeout(240000);const c=freshSave();c.phase='work';c.start='stage';c.lid=1;c.trunk={x:ENDS.stage.x+.3,z:ENDS.stage.z,heading:-.6};c.me={x:-5,z:29};const s=await open(page,c);await expect(s).toHaveAttribute('data-phase','work');await expect(s).toHaveAttribute('data-start','stage');await expect(s.locator('.sl-card')).toBeHidden();
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);await openWorkshopJob(page,'open-cable-crew');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','work');
 await page.evaluate(k=>localStorage.setItem(k,'not a save'),SAVE_KEY);await s.locator('.pt-head [data-pt=exit]').click();await page.evaluate(k=>localStorage.setItem(k,'not a save'),SAVE_KEY);await openWorkshopJob(page,'open-cable-crew');await expect(s).toHaveAttribute('data-phase','brief',READY);await s.locator('[data-sl=old]').click();await expect(page.locator('.cc-shift')).toBeVisible(READY);await expect(s).toHaveCount(0);
});
for(const [w,h] of [[390,844],[844,390],[320,568]] as const)test('Cable Crew: nothing lies over anything else at '+w+' by '+h,async({page})=>{
 test.setTimeout(180000);await page.setViewportSize({width:w,height:h});const s=await open(page,{...freshSave(),phase:'push'});await expect(s).toHaveAttribute('data-mode','push');
 const boxes=await s.evaluate(e=>[...e.querySelectorAll<HTMLElement>('.pt-head button,.pt-step,.pt-stick,.pt-mid button,.pt-gauge,.pt-trim button,.co-act')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden').map(b=>{const r=b.getBoundingClientRect();return {n:b.className||b.dataset.pt||b.dataset.ptHold||'',x:r.left,y:r.top,r:r.right,b:r.bottom};}));
 for(const a of boxes){expect(a.x,a.n).toBeGreaterThanOrEqual(-1);expect(a.r,a.n).toBeLessThanOrEqual(w+1);expect(a.b,a.n).toBeLessThanOrEqual(h+1);for(const b of boxes)if(a!==b)expect(a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1,a.n+' over '+b.n).toBe(false);}
});
