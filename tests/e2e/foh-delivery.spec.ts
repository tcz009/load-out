import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift,startShift} from './telehandler-player';
test('Two-storey FOH: sound then lighting to the upper deck, back to the bay after each, and it is saved',async({page},info)=>{
 test.setTimeout(700000);await page.emulateMedia({reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});await startShift(page,'TH005');
 await expect(job).toHaveAttribute('data-delivered','0');await expect(job.locator('[data-tel-manifest]')).toContainText('Sound desk case');
 await playShift(page,async(b,n)=>{await page.screenshot({path:info.outputPath('foh-'+n+'-'+b.replace(' ','-')+'.png')});},{limit:640000});
 await expect(job).toHaveAttribute('data-delivered','2');await expect(job.locator('[data-tel-heading]')).toContainText('Shift done',{timeout:30000});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.telehandler.shifts.v1')||'{}'));expect(saved.TH005.completions).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await job.locator('[data-tel-action=exit]').click();await expect(job).toHaveCount(0);await openWorkshopJob(page,'open-telehandler');await expect(job.locator('[data-tel-scenario] option[value="TH005"]')).toContainText('✓');expect(errors).toEqual([]);
});
