import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('native fairground scenery is visible and moves during show',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true})));
 await boot(page);await openWorkshopJob(page,'open-field-to-festival');
 const field=page.getByTestId('field-to-festival');await expect(field).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await expect(field).toHaveAttribute('data-finished','true');
 await page.getByTestId('f2f-fairground').click();await page.waitForTimeout(1200);
 const first=await page.screenshot({path:info.outputPath('fairground-motion-a.png')});
 await page.waitForTimeout(3600);const second=await page.screenshot({path:info.outputPath('fairground-motion-b.png')});
 expect(first.equals(second)).toBe(false);await expect(field).toHaveAttribute('data-step','45');
});
