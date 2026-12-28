import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift} from './roof-lamps-player';
const KEY='loadout.cherry-picker.roof-lamps.v1',READY={timeout:60000};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
const boom=(s:{evaluate:(f:(e:Element)=>string)=>Promise<string>})=>s.evaluate(e=>(e as HTMLElement).dataset.boom!).then(t=>t.split(',').map(Number));
// A copy of the page around every touch shows nothing of a drawn game and costs a slow browser two thirds of its looks. The trace keeps its steps and pictures.
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
test('Roof Lamps, shift one by hand: drive in, up to the truss, two lamps, fold down, home, and the show',async({page},info)=>{
 test.setTimeout(780000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-roof-lamps');
 const s=page.locator('.roof-lamps');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();await s.locator('[data-sl=start]').click();
 await playShift(page,{limit:660000,touch:info.project.name.includes('chromium'),on:async(b,l)=>{
  // Nothing under a thumb is small, and nothing lies on anything else.
  if((b==='seated'||b==='up')&&l===1){const at=await Promise.all([...b==='up'?['[data-pt-hold=tilt-back]','[data-pt-hold=tilt-forward]']:['.sl-clamp'],'.pt-stick','.pt-lift','.pt-crew [data-pt=crew-whole]','.pt-mid [data-pt=creep]','.pt-head [data-pt=exit]'].map(async q=>({q,...(await s.locator(q).boundingBox())!})));for(const a of at){expect(Math.min(a.width,a.height),a.q).toBeGreaterThanOrEqual(43.5);for(const c of at)if(a!==c)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5||a.q.includes('tilt')&&c.q.includes('tilt'),a.q+' on '+c.q).toBe(true);}}
  if(b==='mark'||b==='finale')await page.screenshot({path:info.outputPath('roof-lamps-'+b+l+'.png')});}});
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});const o=await saved(page);expect(o.stars[0]).toBeGreaterThanOrEqual(2);expect(Object.keys(o.aims)).toEqual(['1','2']);expect(o.misses.every((n:number)=>n<=.66)).toBe(true);
 await s.locator('[data-sl=next]').click();await expect(s).toHaveAttribute('data-shift','2');await expect(s).toHaveAttribute('data-phase','brief');expect(errors).toEqual([]);
});
test('Roof Lamps: will not drive with the basket up, keeps its place, and the crew can do it',async({page})=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-roof-lamps');const s=page.locator('.roof-lamps');await expect(s).toHaveAttribute('data-rendered','true',READY);await s.locator('[data-sl=start]').click();await expect(s.locator('[data-pt-hold=tilt-forward]')).toBeHidden();
 const home=await boom(s);await page.keyboard.down('r');await expect.poll(async()=>(await boom(s))[6],{timeout:20000}).toBeGreaterThan(.3);await page.keyboard.up('r');await expect(s.locator('[data-pt-hold=tilt-forward]')).toBeVisible();
 await page.keyboard.down('w');await page.waitForTimeout(900);await page.keyboard.up('w');expect((await boom(s))[0]).toBeCloseTo(home[0],2);expect((await boom(s))[1]).toBeCloseTo(home[1],2);
 const up=(await boom(s))[6];await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const kept=await saved(page);expect(kept.pose.raise).toBeGreaterThan(.25);
 await openWorkshopJob(page,'open-roof-lamps');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','work');expect(Math.abs((await boom(s))[6]-up)).toBeLessThan(.1);
 // The crew fold it down, drive over, go up and fix the first lamp. One touch takes it back.
 await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-assist','true');await expect(s).toHaveAttribute('data-done','1',{timeout:200000});
 await page.keyboard.press('s');await expect(s).toHaveAttribute('data-assist','false');
});
