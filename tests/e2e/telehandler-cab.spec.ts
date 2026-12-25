import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('cab eye across camera transitions, actual Mojo exercise and phone controls',async({page},info)=>{
 await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');
 await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});
 await job.locator('[data-tel-scenario]').selectOption('TH006');
 await job.locator('[data-tel-action=cab]').tap();await expect(job).toHaveAttribute('data-camera','cab');
 const initial=await job.getAttribute('data-pose');
 await job.locator('[data-tel-hold=forward]').tap();await expect(job).not.toHaveAttribute('data-pose',initial!);
 await expect(job.locator('[data-tel-cam]')).toHaveText('DRIVER CAB');
 await page.waitForTimeout(750);await page.screenshot({path:info.outputPath('driver-cab-mojo.png')});
 await job.locator('[data-tel-view]').selectOption('overhead');await expect(job.locator('[data-tel-cam]')).toHaveText('OVERHEAD');
 await job.locator('[data-tel-action=cab]').tap();await expect(job).toHaveAttribute('data-camera','cab');
 await job.locator('[data-tel-action=restart]').tap();await expect(job).toHaveAttribute('data-pose',initial!);
 await expect(job.locator('[data-tel-hold=forward]')).toBeVisible();
 await expect(job.locator('[data-tel-action=exit]')).toBeVisible();
});
