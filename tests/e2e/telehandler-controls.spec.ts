import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {Fingers,startShift} from './telehandler-player';
const pose=async(job:Locator)=>(await job.getAttribute('data-pose'))!.split(',').map(Number),drive=async(job:Locator)=>(await job.getAttribute('data-drive'))!.split(',').map(Number);
const PARTS=['.pt-stick','.pt-lift:not(.pt-reach)','.pt-reach','.pt-tips','.pt-mid [data-pt=creep]','.pt-mid [data-pt=horn]','.pt-gauge','[data-tel-guide]','.pt-head [data-tel-action=exit]','.pt-head [data-tel-action=pause]','.pt-head [data-pt=view]'];
async function laidOut(page:Page,job:Locator){
 const size=page.viewportSize()!,boxes:{sel:string;x:number;y:number;w:number;h:number}[]=[];
 for(const sel of PARTS){const b=(await job.locator(sel).boundingBox())!;expect(b,sel).not.toBeNull();expect(b.x,sel).toBeGreaterThanOrEqual(-1);expect(b.y,sel).toBeGreaterThanOrEqual(-1);expect(b.x+b.width,sel).toBeLessThanOrEqual(size.width+1);expect(b.y+b.height,sel).toBeLessThanOrEqual(size.height+1);boxes.push({sel,x:b.x,y:b.y,w:b.width,h:b.height});}
 for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))expect(a.x+a.w<=b.x+1||b.x+b.w<=a.x+1||a.y+a.h<=b.y+1||b.y+b.h<=a.y+1,a.sel+' over '+b.sel+' '+JSON.stringify([a,b])).toBe(true);
 for(const b of await job.locator('.pt-drive button,.pt-head button').all()){if(!await b.isVisible())continue;const q=(await b.boundingBox())!;expect(Math.min(q.width,q.height),await b.getAttribute('aria-label')??await b.textContent()??'').toBeGreaterThanOrEqual(43);
  expect(await b.evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!h&&(h===e||e.contains(h)||!!h.closest('.pt-lift')?.contains(e));})).toBe(true);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
}
test('every control is thumb sized, on screen and clear of the others, upright and sideways, and every view works',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});
 await expect(job.locator('[data-tel-scenario] option')).toHaveCount(6);await startShift(page,'TH002');await expect(job).toHaveAttribute('data-scenario','TH002');
 for(const [name,size] of [['up',{width:390,height:844}],['small',{width:320,height:568}],['side',{width:844,height:390}]] as const){await page.setViewportSize(size);await page.waitForTimeout(400);await laidOut(page,job);await page.screenshot({path:info.outputPath('telehandler-controls-'+name+'.png')});}
 for(const view of ['cab','forks','side','top','chase']){await job.locator('[data-pt=view]').click();await expect(job).toHaveAttribute('data-camera',view);await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('telehandler-view-'+view+'.png')});}
 // Turning the phone keeps the machine where it is.
 const at0=await pose(job);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);expect(await pose(job)).toEqual(at0);
});
test('keys: it gathers speed, turns the way it is steered, rolls to a stop, and pause holds it',async({page})=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});await startShift(page,'TH002');
 const from=await pose(job);await page.keyboard.down('w');await expect.poll(async()=>(await drive(job))[0]).toBeGreaterThan(.8);await page.keyboard.down('d');
 // To the machine's right: the heading comes down.
 await expect.poll(async()=>(await pose(job))[4]).toBeLessThan(from[4]-.08);await page.keyboard.up('d');await page.keyboard.up('w');await expect.poll(async()=>(await drive(job))[0]).toBe(0);
 const stopped=await pose(job);expect(stopped[0]).toBeGreaterThan(from[0]+.3);await job.locator('[data-tel-action=pause]').click();await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w');expect((await pose(job))[0]).toBe(stopped[0]);
 await job.locator('[data-tel-action=go]').click();await page.keyboard.press('e');await expect(job).toHaveAttribute('data-precision','true');await page.keyboard.down('t');await expect.poll(async()=>(await drive(job))[2]).toBeGreaterThan(.05);await page.keyboard.up('t');
});
test('fingers: drive with one thumb, work both boom levers with others, and letting go stops it',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Several real fingers at once can only be sent to Chromium');test.setTimeout(240000);
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});await startShift(page,'TH006');
 const f=await Fingers.on(page),mid=async(s:string)=>{const b=(await job.locator(s).boundingBox())!;return {x:b.x+b.width/2,y:b.y+b.height/2,h:b.height};},from=await pose(job);
 const s=await mid('.pt-stick');await f.put(1,s);await f.put(1,{x:s.x+20,y:s.y-36});await expect.poll(async()=>(await drive(job))[0]).toBeGreaterThan(.4);await expect.poll(async()=>(await pose(job))[4]).toBeLessThan(from[4]-.03);
 await f.lift(1);await expect.poll(async()=>(await drive(job))[0]).toBe(0);
 const l=await mid('.pt-lift:not(.pt-reach)'),r=await mid('.pt-reach');await f.put(2,l);await f.put(3,r);await f.put(2,{x:l.x,y:l.y-l.h*.25});await f.put(3,{x:r.x,y:r.y-r.h*.25});
 await expect.poll(async()=>{const p=await pose(job);return p[1]>3&&p[2]>.05;},{timeout:20000}).toBe(true);await f.all();
 await expect.poll(async()=>{const a=await pose(job);await page.waitForTimeout(250);const b=await pose(job);return a.join()===b.join();}).toBe(true);
});
