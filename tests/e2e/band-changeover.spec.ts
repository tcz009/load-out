import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift} from './band-changeover-player';
import {SHIFTS} from '../../src/changeover/changeover-plan';
import {SAVE_KEY,beginShift,type ChangeSave} from '../../src/changeover/changeover-state';
/** No graphics card: a few pictures a second at best. */
const SLOW=!!process.env.CI;
const READY={timeout:60000},saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY) as Promise<ChangeSave>;
const open=async(page:Page,save?:ChangeSave)=>{await page.emulateMedia({reducedMotion:'reduce'});if(save)await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},[SAVE_KEY,JSON.stringify(save)] as const);await boot(page);await openWorkshopJob(page,'open-changeover');const s=page.locator('.changeover');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
/** Front line in its cases, the old riser still on stage. */
const cleared=()=>{const s=beginShift({stars:[3,0,0],tips:[0,0,0]},2);for(const i of SHIFTS[1].clear)Object.assign(s.items['clear:'+i.id],{at:'case',lead:null});s.phase='off';return s;};
test('Band Changeover, shift one by hand: unplug, case, set, plug, line check, clear',async({page},info)=>{
 test.setTimeout(SLOW?1100000:420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const s=await open(page);await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();await expect(s.locator('.co-order')).toContainText('Keyboard duo');await s.locator('[data-sl=start]').click();
 await playShift(page,async b=>{await page.screenshot({path:info.outputPath('changeover-'+b+'.png')});},SLOW?1000000:360000);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});const o=await saved(page);expect(o.stars[0]).toBeGreaterThanOrEqual(2);expect(SHIFTS[0].set.every(i=>o.items['set:'+i.id].lead===i.socket)).toBe(true);
 await s.locator('[data-sl=next]').click();await expect(s).toHaveAttribute('data-shift','2');await expect(s).toHaveAttribute('data-phase','brief');expect(errors).toEqual([]);
});
for(const id of [2,3] as const)test('Band Changeover, shift '+id+' by hand: risers off and on, skirt, steps, front line'+(id===3?', lighting cart':'')+' and strip',async({page},info)=>{
 // GitHub's Chromium draws two or three pictures a second: too few to steer a riser by. WebKit there and Chrome on a real machine play it.
 test.skip(SLOW&&info.project.name==='iphone-chromium','needs a normal frame rate to steer');test.setTimeout(900000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const s=await open(page,beginShift({stars:[3,3,0],tips:[0,0,0]},id));await s.locator('[data-sl=start]').click();const drawn:string[]=[];
 await playShift(page,async b=>{await page.waitForTimeout(700);drawn.push(b+' '+await s.getAttribute('data-calls'));await page.screenshot({path:info.outputPath('shift'+id+'-'+b+'.png')});},840000);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});const o=await saved(page),t=o.tally;console.log('shift '+id+': '+o.stars[id-1]+' stars, '+Math.round(t.time)+' s, bumps '+t.bumps+', pieces drawn '+drawn.join(', '));
 expect(o.stars[id-1]).toBeGreaterThanOrEqual(2);for(const r of [...SHIFTS[id-1].risersOff,...SHIFTS[id-1].risersOn])expect(o.risers[r.id].brakes,r.id).toEqual([true,true,true,true]);expect(errors).toEqual([]);
});
for(const [id,w,h] of [[1,390,844],[2,844,390]] as const)test('Band Changeover, shift '+id+' by nothing but the pointer, '+w+' by '+h,async({page},info)=>{
 test.skip(id>1&&SLOW&&info.project.name==='iphone-chromium','needs a normal frame rate to steer');test.setTimeout(1100000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});const s=await open(page,beginShift({stars:[3,3,0],tips:[0,0,0]},id));await s.locator('[data-sl=start]').click();
 await playShift(page,async b=>{await page.screenshot({path:info.outputPath('pointer'+id+'-'+b+'.png')});},1000000,true);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});const o=await saved(page);console.log('pointer only, shift '+id+': '+o.stars[id-1]+' stars, '+Math.round(o.tally.time)+' s');expect(errors).toEqual([]);
});
test('Band Changeover: front line before risers, keeps its place, and the crew can do it',async({page})=>{
 test.setTimeout(300000);const early=beginShift({stars:[3,0,0],tips:[0,0,0]},2);early.phase='clear';early.me={x:-1.9,z:-2.7};const s=await open(page,early);
 for(const b of ['.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-crew [data-pt=crew-whole]']){const q=(await s.locator(b).boundingBox())!;expect(Math.min(q.width,q.height),b).toBeGreaterThanOrEqual(43.5);}
 // Out of order: no brake target is offered while the front line stands.
 expect(await s.getAttribute('data-targets')).not.toContain('brake');await expect(s.locator('.pt-step')).toContainText(/Front line first|Unplug/);
 await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-assist','true');await expect.poll(async()=>(await saved(page)).items['clear:vox'].at,{timeout:90000}).not.toBe('stage');await page.keyboard.press('s');await expect(s).toHaveAttribute('data-assist','false');
 const was=await saved(page);await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);await openWorkshopJob(page,'open-changeover');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','clear');expect((await saved(page)).items['clear:vox'].at).toBe(was.items['clear:vox'].at);
});
test('Band Changeover: brakes hold the riser, then it rolls slowly and carries on',async({page})=>{
 test.setTimeout(240000);const c=cleared();c.me={x:-1.75,z:-2.7};const s=await open(page,c),x=async()=>Number(((await s.getAttribute('data-riser'))||'0').split(',')[0]);await expect(s).toHaveAttribute('data-mode','walk');
 // Two brakes on this side are the player's: touch each one, and the stagehand walks to it and lets it off. The other two are the mate's.
 for(const b of ['brake:old:0','brake:old:1']){const spot=async()=>((await s.getAttribute('data-spots'))||'').split(' ').find(t=>t.startsWith(b+'@'))?.split('@')[1].replace('!','').split(',').map(Number);await expect.poll(async()=>!!(await spot()),{timeout:15000}).toBe(true);
  // The picture may still be coming round on a slow page: then the brake has left the finger, and they touch it again. A brake that stays under the finger and does nothing is a fault.
  const off=async()=>!(await saved(page)).risers.old.brakes[Number(b.at(-1))];
  for(let n=1;!await off();n++){await page.waitForTimeout(500);const [x,y]=(await spot())!,box=(await s.locator('canvas').boundingBox())!;await page.mouse.click(box.x+x,box.y+y);/* Look again once a new picture is up, or it has not had time to move. */await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));const now=await spot(),slid=now?Math.hypot(now[0]-x,now[1]-y):0;
   const took=await expect.poll(async()=>await off()||!!(await s.getAttribute('data-going')),{timeout:8000}).toBe(true).then(()=>true,()=>false);if(took){await expect.poll(off,{timeout:20000}).toBe(true);break;}console.log(b+' touched '+n+' times, slid '+slid.toFixed(0)+' px, says '+await s.locator('.pt-step').textContent());expect(slid,'it was under the finger and did nothing').toBeGreaterThan(25);expect(n).toBeLessThan(4);}
 }
 await expect(s).toHaveAttribute('data-mode','push',{timeout:30000});await expect(s).toHaveAttribute('data-grip','true',{timeout:30000});
 const from=await x();await page.keyboard.down('w');await page.waitForTimeout(1800);await page.keyboard.up('w');const let0=await x();expect(let0).toBeGreaterThan(from+.2);await page.waitForTimeout(700);expect(await x()).toBeGreaterThan(let0);expect((await saved(page)).risers.old.brakes).toEqual([false,false,false,false]);
});
for(const [w,h] of [[390,844],[844,390],[320,568]] as const)test('Band Changeover: nothing lies over anything else at '+w+' by '+h,async({page})=>{
 test.setTimeout(180000);await page.setViewportSize({width:w,height:h});const c=cleared();c.risers.old={...c.risers.old,brakes:[false,false,false,false],step:'rolling'};const s=await open(page,c);await expect(s).toHaveAttribute('data-mode','push');
 const boxes=await s.evaluate(e=>[...e.querySelectorAll<HTMLElement>('.pt-head button,.pt-step,.pt-stick,.pt-mid button,.pt-gauge,.pt-trim button')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden').map(b=>{const r=b.getBoundingClientRect();return {n:b.className||b.dataset.pt||b.dataset.ptHold||'',x:r.left,y:r.top,r:r.right,b:r.bottom};}));
 for(const a of boxes){expect(a.x,a.n).toBeGreaterThanOrEqual(-1);expect(a.r,a.n).toBeLessThanOrEqual(w+1);expect(a.b,a.n).toBeLessThanOrEqual(h+1);for(const b of boxes)if(a!==b)expect(a.x<b.r-1&&b.x<a.r-1&&a.y<b.b-1&&b.y<a.b-1,a.n+' over '+b.n).toBe(false);}
});
