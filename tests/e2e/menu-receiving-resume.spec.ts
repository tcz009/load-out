import {expect,test} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block'});
test('pending delivery resumes from Home and the Logistics department',async({page})=>{
 test.setTimeout(120000);await page.addInitScript(()=>{if(!localStorage.getItem('loadout.dispatch.receipt.v1'))localStorage.setItem('loadout.dispatch.receipt.v1',JSON.stringify({jobId:'tour-control',checked:1}));});await boot(page);
 await page.locator('[data-action=resume-delivery]').click();let job=page.locator('.delivery-shift');await expect(job).toHaveAttribute('data-checked','1',{timeout:60000});await job.locator('[data-dr=exit]').click();await expect(page.locator('#screen-home')).toBeVisible();
 await page.locator('#screen-home [data-action=workshop-group][data-group=logistics]').click();await page.locator('[data-action=resume-delivery-workshop]').click();await expect(job).toHaveAttribute('data-checked','1',{timeout:60000});await job.locator('[data-dr=exit]').click();await expect(page.locator('#screen-workshop [data-action=resume-delivery-workshop]')).toBeVisible();
});
