import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {playShift,startShift} from './telehandler-player';
test('Stage Barrier Crew Handover driven from the cab, and the receiving crew take it',async({page},info)=>{
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:844,height:390});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});
 await startShift(page,'TH006');await job.locator('[data-pt=view]').click();await expect(job).toHaveAttribute('data-camera','cab');await expect(job).toHaveAttribute('data-handover','waiting');
 await playShift(page,async b=>{await page.screenshot({path:info.outputPath('cab-mojo-'+b.replace(' ','-')+'.png')});if(b==='handover')await expect(job).toHaveAttribute('data-handover','awaiting');});
 await expect(job).toHaveAttribute('data-handover','received',{timeout:30000});await expect(job.locator('[data-tel-heading]')).toContainText('Shift done');
});
