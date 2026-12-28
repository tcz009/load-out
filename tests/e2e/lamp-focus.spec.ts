import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift} from './lamp-focus-player';
const KEY='loadout.scissor-lift.lamp-focus.v1',READY={timeout:60000};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),KEY);
const pose=(s:{evaluate:(f:(e:Element)=>string)=>Promise<string>})=>s.evaluate(e=>(e as HTMLElement).dataset.lift!).then(t=>t.split(',').map(Number));
// A copy of the page around every touch shows nothing of a drawn game and costs a slow browser two thirds of its looks. The trace keeps its steps and pictures.
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
test('Lamp Focus, shift one by hand: drive, raise, swing, clamp, home, and the rig comes up',async({page},info)=>{
 test.setTimeout(780000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-lamp-focus');
 const s=page.locator('.lamp-focus');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s.locator('[data-sl=shift][data-value="2"]')).toBeDisabled();await s.locator('[data-sl=start]').click();
 await playShift(page,async(b,l)=>{if(b==='aim'&&l===1){const c=(await s.locator('.sl-clamp').boundingBox())!;expect(Math.min(c.width,c.height)).toBeGreaterThanOrEqual(44);}if(b==='mark'||b==='finale')await page.screenshot({path:info.outputPath('lamp-focus-'+b+l+'.png')});});
 await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});const o=await saved(page);expect(o.stars[0]).toBeGreaterThanOrEqual(2);expect(Object.keys(o.aims)).toEqual(['1','2']);expect(o.misses.every((n:number)=>n<=.62)).toBe(true);
 await s.locator('[data-sl=next]').click();await expect(s).toHaveAttribute('data-shift','2');await expect(s).toHaveAttribute('data-phase','brief');expect(errors).toEqual([]);
});
test('Lamp Focus: refuses to travel raised, keeps its place, and the crew can do it',async({page})=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-lamp-focus');const s=page.locator('.lamp-focus');await expect(s).toHaveAttribute('data-rendered','true',READY);await s.locator('[data-sl=start]').click();
 for(const b of ['.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-crew [data-pt=crew-whole]','.pt-mid [data-pt=creep]']){const q=(await s.locator(b).boundingBox())!;expect(Math.min(q.width,q.height),b).toBeGreaterThanOrEqual(43.5);}
 const home=await pose(s);await page.keyboard.down('r');await expect.poll(async()=>(await pose(s))[3],{timeout:20000}).toBeGreaterThan(1.7);await page.keyboard.up('r');
 // Out of order: the wheels do not turn while the platform is up.
 await page.keyboard.down('w');await expect(s.locator('.pt-step')).toContainText('Lower right down');await page.waitForTimeout(700);await page.keyboard.up('w');expect((await pose(s))[0]).toBeCloseTo(home[0],2);
 const up=(await pose(s))[3];await s.locator('.pt-head [data-pt=exit]').click();await expect(s).toHaveCount(0);const kept=await saved(page);expect(kept.pose.floor).toBeGreaterThan(1.6);expect(kept.tally.raised).toBe(1);
 await openWorkshopJob(page,'open-lamp-focus');await expect(s).toHaveAttribute('data-rendered','true',READY);await expect(s).toHaveAttribute('data-phase','work');expect(Math.abs((await pose(s))[3]-up)).toBeLessThan(.2);
 // In order: the crew bring it down, drive over and set the first lamp.
 await s.locator('.pt-crew [data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-assist','true');await expect(s).toHaveAttribute('data-done','1',{timeout:150000});
 await page.keyboard.press('s');await expect(s).toHaveAttribute('data-assist','false');
});
