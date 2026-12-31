import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
import {playMats} from './mat-run-player';
import {SAVE_KEY,freshSave,type MatSave} from '../../src/flooring/mat-job';
import {GUESS,TILES} from '../../src/flooring/mat-plan';
const SLOW=!!process.env.CI,READY={timeout:60000},saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY) as Promise<MatSave>;
const open=async(page:Page,save?:MatSave)=>{await page.emulateMedia({reducedMotion:'reduce'});if(save)await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},[SAVE_KEY,JSON.stringify(save)] as const);await boot(page);await openWorkshopJob(page,'open-flooring-crew');const s=page.locator('.mat-run');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
for(const [hands,w,h] of [['touch',390,844],['touch',844,390],['keys',844,390]] as const)test('Flooring Crew by '+hands+', '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?1800000:660000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page);await page.screenshot({path:info.outputPath('mats-brief.png')});await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-mode','drive');
 await playMats(page,{hands,most:SLOW?1700000:600000,shot:async n=>{await page.screenshot({path:info.outputPath('mats-'+n+'.png')});}});
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:120000});await page.screenshot({path:info.outputPath('mats-card.png')});await photo(page,s,info);const o=await saved(page);console.log('mats '+hands+' '+w+': '+o.stars+' stars, '+Math.round(o.time)+' s, crew waited '+Math.round(o.short)+' s, bumps '+o.bumps+', laid by hand '+o.mine+', clean '+o.clean);expect(o.mine).toBeGreaterThan(0);expect(o.tiles.filter(t=>t===3)).toHaveLength(TILES);expect(o.loads.every(l=>l.at==='truck'&&l.left===0)).toBe(true);expect(errors).toEqual([]);
});
for(const [w,h] of [[390,844],[844,390]] as const)test('Flooring Crew by nothing but the pointer on foot, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?1800000:660000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page);await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-mode','drive');
 await playMats(page,{hands:'touch',pointer:true,most:SLOW?1700000:600000,shot:async n=>{await page.screenshot({path:info.outputPath('mats-pointer-'+n+'.png')});}});const o=await saved(page);expect(o.mine).toBeGreaterThan(0);expect(o.tiles.filter(t=>t===3)).toHaveLength(TILES);expect(errors).toEqual([]);
});
test('Flooring Crew keeps its place, and the first version is still there',async({page})=>{
 test.setTimeout(240000);const c=freshSave();c.phase='work';c.tiles[0]=c.tiles[1]=3;c.loads[1].left-=2;c.time=50;const s=await open(page,c);await expect(s).toHaveAttribute('data-phase','work');await expect(s).toHaveAttribute('data-laid','2');await expect(s.locator('.sl-card')).toBeHidden();
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);await openWorkshopJob(page,'open-flooring-crew');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','work');
 await s.locator('.pt-head [data-pt=exit]').click();await page.evaluate(k=>localStorage.setItem(k,'not a save'),SAVE_KEY);await openWorkshopJob(page,'open-flooring-crew');await expect(s).toHaveAttribute('data-phase','brief',READY);await s.locator('[data-sl=old]').click();await expect(page.locator('.floor-shift')).toBeVisible(READY);await expect(s).toHaveCount(0);
});
for(const [w,h] of [[390,844],[844,390],[320,568]] as const)test('Flooring Crew: nothing lies over anything else at '+w+' by '+h,async({page})=>{
 test.setTimeout(180000);await page.setViewportSize({width:w,height:h});const c=freshSave();c.phase='work';c.tiles[0]=c.tiles[1]=c.tiles[4]=c.tiles[5]=3;c.loads[1]={at:'down',x:-1.118,y:0,z:1.118,yaw:0,left:GUESS.perLoad-4};c.time=GUESS.due+605;const s=await open(page,c);
 // Late, with the longest line there is and somebody talking: that is the most the screen ever has to hold. Looked at in every frame and at every change, not once things have settled.
 await s.evaluate((e,[w,h])=>{const G=window as unknown as {overs:Set<string>;frames:number},over=G.overs=new Set<string>();G.frames=0;const words=()=>{const p=e.querySelector<HTMLElement>('.pt-step')!,v=e.querySelector<HTMLElement>('.pt-voice')!;if(p.textContent!==LONG)p.textContent=LONG;if(v.textContent!==SAID)v.textContent=SAID;if(v.hidden)v.hidden=false;},LONG='The crew cannot find a clear way from here. Move a little and ask again.',SAID='SAM · SAFETY OFFICER · Well, I must say, that was perfectly done. I’m thrilled!';
  const look=()=>{words();G.frames++;const boxes=[...e.querySelectorAll<HTMLElement>('.pt-head button,.pt-step,.pt-voice,.pt-crew button,.pt-stick,.pt-mid button,.pt-gauge,.pt-lift,.co-act')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden').map(b=>{const r=b.getBoundingClientRect();return {n:b.className||b.dataset.pt||'',x:r.left,y:r.top,r:r.right,b:r.bottom};});
   for(const a of boxes){if(a.x<-1||a.r>w+1||a.b>h+1)over.add(a.n+' off the screen');for(const b of boxes)if(a!==b&&a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1)over.add(e.dataset.mode+': '+a.n+' over '+b.n+' '+[a.x,a.y,a.r,a.b,b.x,b.y,b.r,b.b].map(Math.round).join());}};
  new MutationObserver(look).observe(e,{attributes:true,attributeFilter:['data-mode','hidden','data-act'],subtree:true});const each=()=>{look();requestAnimationFrame(each);};each();},[w,h] as const);
 const clean=async()=>{const n=await page.evaluate(()=>(window as unknown as {frames:number}).frames);await expect.poll(()=>page.evaluate(()=>(window as unknown as {frames:number}).frames),READY).toBeGreaterThan(n+8);expect(await page.evaluate(()=>[...(window as unknown as {overs:Set<string>}).overs])).toEqual([]);};
 await expect(s.locator('.co-act')).toBeVisible();await expect(s.locator('.pt-gauge')).toContainText('LATE 1');await clean();
 await s.locator('.co-act').dispatchEvent('pointerdown',{pointerType:'touch',pointerId:9,button:0});await expect(s).toHaveAttribute('data-mode','walk');await clean();
});
// The first vehicle and its driver, through the crew button: it comes, and a player who has seen it is not kept waiting.
test('Flooring Crew: the first vehicle turns up at the end, and Skip goes straight to the points',async({page},info)=>{
 test.setTimeout(SLOW?1500000:660000);await page.emulateMedia({reducedMotion:'no-preference'});await boot(page);await openWorkshopJob(page,'open-flooring-crew');const s=page.locator('.mat-run'),skip=page.locator('.end-skip');await expect(s).toHaveAttribute('data-rendered','true',READY);
 await s.locator('[data-sl=start]').click();await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-ending',/coming|stopped|talking/,{timeout:SLOW?1400000:600000});await expect(skip).toBeVisible();await expect(s.locator('.sl-stars')).toBeHidden();await page.screenshot({path:info.outputPath('mats-first-vehicle.png')});
 await skip.click();await expect(s.locator('.sl-stars')).toBeVisible();await expect(skip).toBeHidden();await expect(s).toHaveAttribute('data-ending','staying');
});
