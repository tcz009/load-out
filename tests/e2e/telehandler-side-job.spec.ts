import {expect,test,type Locator} from '@playwright/test';
import {boot,openWorkshopJob,workshopJob} from './helpers';
import {playShift,startShift} from './telehandler-player';
const READY={timeout:60000},pose=async(job:Locator)=>(await job.getAttribute('data-pose'))!.split(',').map(Number);
test('Over the Barrier by hand: pick up, reach over, land it, bring the boom home, back to the Workshop',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);const mount=await workshopJob(page,'open-telehandler');await mount.click();
 const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',READY);await startShift(page,'TH001');await expect(job).toHaveAttribute('data-driving','true');
 await playShift(page,async b=>{await page.screenshot({path:info.outputPath('over-the-barrier-'+b.replace(' ','-')+'.png')});},{touch:info.project.name.includes('chromium')});
 await expect(job.locator('[data-tel-heading]')).toContainText('Shift done',{timeout:30000});await page.screenshot({path:info.outputPath('over-the-barrier-result.png')});
 const load=(await job.getAttribute('data-loads'))!.split(',').map(Number);expect(load[1]).toBeCloseTo(.68,2);expect(Math.abs(load[2]-8.5)).toBeLessThan(.33);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.telehandler.shifts.v1')||'{}'));expect(saved.TH001.completions).toBe(1);
 await job.locator('[data-tel-action=exit]').click();await expect(job).toHaveCount(0);await expect(mount).toBeFocused();expect(errors).toEqual([]);
});
test('Out of order is refused, and it says why',async({page})=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',READY);
 // Nothing moves until the shift is started.
 const home=await pose(job);await page.keyboard.down('w');await page.waitForTimeout(400);await page.keyboard.up('w');expect(await pose(job)).toEqual(home);
 await startShift(page,'TH001');const guide=job.locator('[data-tel-guide]');
 await page.keyboard.down('c');await expect.poll(async()=>(await pose(job))[2],{timeout:20000}).toBeGreaterThan(.12);await page.keyboard.up('c');await expect.poll(async()=>{const a=(await pose(job))[2];await page.waitForTimeout(300);return (await pose(job))[2]-a;}).toBe(0);
 const out=await pose(job);await page.keyboard.down('w');await expect(guide).toContainText('Retract the boom');await page.waitForTimeout(500);await page.keyboard.up('w');expect((await pose(job))[0]).toBe(out[0]);
 // Restart puts everything back where it was.
 await job.locator('[data-tel-action=pause]').click();await expect(job).toHaveAttribute('data-paused','true');await job.locator('[data-tel-action=restart]').click();await expect.poll(async()=>{const p=await pose(job);return [p[0],p[2],p[3],p[4]];}).toEqual([home[0],home[2],home[3],home[4]]);
});
