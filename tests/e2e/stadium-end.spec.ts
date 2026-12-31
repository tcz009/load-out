import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playEnd} from './stadium-end-player';
import {EndAssist} from '../../src/stadium/end-assist';
import {EndJob,SAVE_KEY,freshSave,type EndSave} from '../../src/stadium/end-job';
import {PIECES,STILLAGES} from '../../src/stadium/end-plan';
import {STADIUM_KEY,availableMoves,initialStadium,pitchAction,movePitch,type StadiumState} from '../../src/stadium/stadium-changeover-state';
const SLOW=!!process.env.CI,READY={timeout:90000};
/** Shift 1 with the matting already down, which is when the stand can come out. */
const protectedPitch=()=>{let s=initialStadium();for(let i=0;i<20;i++){const p=pitchAction(s);if(!p)break;s=movePitch(s,p.id);}return s;};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY) as Promise<EndSave>,board=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),STADIUM_KEY) as Promise<StadiumState>;
/** Back on the board: its three batches are out, and nothing else has moved. */
const onBoard=async(page:Page,s:Locator)=>{await s.locator('[data-sl=leave]').click();await expect(s).toHaveCount(0);await expect(page.getByTestId('stadium-changeover')).toHaveAttribute('data-ready','true',READY);const b=await board(page);expect([b.stock.S1,b.stock.S2,b.stock.R2]).toEqual(['store','store','store']);expect([b.stock.N1,b.stock.N2,b.stock.R1]).toEqual(['inner','inner','inner']);await expect(page.locator('[data-stadium=hands]')).toHaveCount(0);};
/** Where the crew have got to after this long, so a picture does not need the whole job. */
const after=(until:(j:EndJob)=>boolean)=>{const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist();while(j.s.phase==='work'&&!until(j)){const o=a.next(1/40,j);if(o.press)j.press();j.step(1/40,o.input);j.events=[];}return j.save();};
const open=async(page:Page,save?:EndSave)=>{await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(([a,b,c,d])=>{if(!localStorage.getItem(a))localStorage.setItem(a,b);if(d&&!localStorage.getItem(c))localStorage.setItem(c,d);},[STADIUM_KEY,JSON.stringify(protectedPitch()),SAVE_KEY,save?JSON.stringify(save):''] as const);await boot(page);await openWorkshopJob(page,'open-stadium-changeover');return enter(page);};
const enter=async(page:Page)=>{await expect(page.getByTestId('stadium-changeover')).toHaveAttribute('data-ready','true',READY);await page.locator('[data-stadium=hands]').click();const s=page.locator('.end-run');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
for(const [hands,w,h] of [['touch',390,844],['keys',844,390]] as const)test('The no-crane end by '+hands+', '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?3000000:1200000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page);await page.screenshot({path:info.outputPath('end-brief.png')});await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-mode','walk');
 await playEnd(page,{hands,most:SLOW?2900000:1100000,shot:async n=>{await page.screenshot({path:info.outputPath('end-'+n+'.png')});}});
 // One of the crew rolls up with the bin before the points.
 await expect(s).toHaveAttribute('data-ending',/stopped|talking|thumbs up|staying/,{timeout:SLOW?240000:60000});await page.screenshot({path:info.outputPath('end-rolls-up.png')});
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:120000});await page.screenshot({path:info.outputPath('end-card.png')});const o=await saved(page);console.log('no-crane end '+hands+' '+w+': '+o.stars+' stars, '+Math.round(o.time)+' s, by hand '+o.mine+', clean '+o.clean+', runs '+o.runs+', crew waited '+Math.round(o.short)+' s, bumps '+o.bumps);
 expect(o.stand.some(Boolean)).toBe(false);expect(o.stillages.every(l=>l.at==='gone'||l.at==='lorry')).toBe(true);expect(o.stillages.flatMap(l=>l.pieces).sort((a,b)=>a-b)).toEqual(PIECES.map((_,i)=>i));expect(o.mine).toBeGreaterThan(0);expect(o.runs).toBeGreaterThan(0);
 await onBoard(page,s);expect(errors).toEqual([]);
});
for(const [w,h] of [[390,844],[844,390]] as const)test('The no-crane end by nothing but the pointer on foot, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?3000000:1200000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page);await s.locator('[data-sl=start]').click();await expect(s).toHaveAttribute('data-mode','walk');
 await playEnd(page,{hands:'touch',pointer:true,most:SLOW?2900000:1100000,shot:async n=>{await page.screenshot({path:info.outputPath('end-pointer-'+n+'.png')});}});const o=await saved(page);expect(o.stand.some(Boolean)).toBe(false);expect(o.mine).toBeGreaterThan(0);expect(errors).toEqual([]);
});
test('The no-crane end: crew finish it from half way, mid drive, after leaving and coming back',async({page})=>{
 test.setTimeout(SLOW?1500000:500000);const s=await open(page,after(j=>j.s.time>150&&j.motion.carrying&&Math.abs(j.motion.pose.speed)>1));await expect(s).toHaveAttribute('data-phase','work');await expect(s).toHaveAttribute('data-aboard','true');expect(await s.getAttribute('data-loads')).toContain('forks:');
 await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const was=await saved(page);await enter(page);await expect(s).toHaveAttribute('data-aboard','true');const now=await saved(page);expect(now.stand).toEqual(was.stand);expect(now.stillages.map(l=>l.pieces)).toEqual(was.stillages.map(l=>l.pieces));
 await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-phase','result',{timeout:SLOW?1400000:420000});expect((await saved(page)).stillages).toHaveLength(STILLAGES.length);
});
test('The no-crane end: the last load out clears it off the board, and the rest of the shift is as it was',async({page})=>{
 test.setTimeout(SLOW?900000:240000);const said:string[]=[];page.on('pageerror',e=>said.push(e.message));page.on('console',m=>{if(m.type()==='error')said.push(m.text());});const s=await open(page,after(j=>j.out===STILLAGES.length-2));
 await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-phase','result',{timeout:SLOW?800000:180000});await onBoard(page,s);expect(said).toEqual([]);
});
test('The no-crane end: a broken save starts again, and the quick board still works',async({page})=>{
 test.setTimeout(240000);const s=await open(page);await s.locator('.pt-head [data-pt=exit]').click();await page.evaluate(k=>localStorage.setItem(k,'not a save'),SAVE_KEY);await enter(page);await expect(s).toHaveAttribute('data-phase','brief');await page.keyboard.press('Escape');await expect(s).toHaveCount(0);await expect(page.getByTestId('stadium-changeover')).toHaveAttribute('data-ready','true',READY);
 // Whatever the board lets go first: it has its own order.
 const {id,to}=availableMoves(protectedPitch())[0];await page.locator('[data-stadium=stock][data-id='+id+']').click();await page.locator('[data-stadium=destination][data-id='+to+']').click();await expect.poll(async()=>(await board(page)).stock[id]).toBe(to);await expect(page.locator('[data-stadium=hands]')).toBeVisible();
});
for(const [w,h] of [[390,844],[844,390],[320,568]] as const)test('The no-crane end: nothing lies over anything else at '+w+' by '+h,async({page},info)=>{
 test.setTimeout(240000);await page.setViewportSize({width:w,height:h});const cab=after(j=>j.s.time>60&&j.motion.carrying),s=await open(page,cab);
 for(const foot of [false,true]){
  if(foot){await s.locator('.pt-head [data-pt=exit]').click();const save=after(j=>!j.s.aboard&&j.ready()?.act==='lift');await page.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,JSON.stringify(save)] as const);await enter(page);await expect(s).toHaveAttribute('data-mode','walk');await expect(s.locator('.co-act')).toBeVisible();}
  await page.screenshot({path:info.outputPath('end-layout-'+(foot?'foot':'cab')+'.png')});
  for(const sound of [false,true]){if(sound){await s.locator('.pt-head [data-pt=sound]').click();await expect(s.locator('.pt-sound')).toBeVisible();await page.waitForTimeout(400);await page.screenshot({path:info.outputPath('end-layout-'+(foot?'foot':'cab')+'-sound.png')});}
  // The yellow pointer may lie over the picture, never over the line of figures.
  if(!sound)await expect.poll(()=>s.evaluate(e=>{const m=e.querySelector<HTMLElement>('.way-marker')!,g=e.querySelector<HTMLElement>('.pt-gauge')!;if(m.hidden||!g.offsetParent)return 'clear';const a=m.getBoundingClientRect(),b=g.getBoundingClientRect();return a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1?'pointer over the figures':'clear';})).toBe('clear');
  const boxes=await s.evaluate(e=>[...e.querySelectorAll<HTMLElement>('.pt-sound,.pt-head button,.pt-step,.pt-stick,.pt-mid button,.pt-gauge,.pt-lift,.co-act,.pt-crew button')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden').map(b=>{const r=b.getBoundingClientRect();return {n:b.className||b.dataset.pt||'',x:r.left,y:r.top,r:r.right,b:r.bottom};}));
  for(const a of boxes){expect(a.x,a.n).toBeGreaterThanOrEqual(-1);expect(a.r,a.n).toBeLessThanOrEqual(w+1);expect(a.b,a.n).toBeLessThanOrEqual(h+1);for(const b of boxes)if(a!==b)expect(a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1,a.n+' over '+b.n+(sound?' with the sound panel open':'')).toBe(false);}}
  await s.locator('.pt-head [data-pt=sound]').click();}
});
