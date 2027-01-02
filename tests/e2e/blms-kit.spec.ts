import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';
import {BLMS_KIT} from '../../src/festival/blms-kit';
test.use({serviceWorkers:'block'});
test('BLMS game props load through normal Own Your Event entry, place and persist',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});
 const loaded=new Set<string>();page.on('response',r=>{if(r.ok()&&r.url().includes('/blms-kit/models/'))loaded.add(r.url().split('/').at(-1)!);});
 await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await root.locator('[data-ce-action=instant]').click();
 for(const [index,kit] of BLMS_KIT.entries()){
  await root.locator('[data-ce=search]').fill('BLMS');await root.locator('[data-ce-action=pick][data-id='+kit.id+']').click();
  await root.locator('[data-ce=x]').fill(String(-3+index*2));await root.locator('[data-ce=x]').press('Tab');
  await root.locator('[data-ce=z]').fill('0');await root.locator('[data-ce=z]').press('Tab');
  await root.locator('[data-ce-action=confirm-target]').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});
  await expect(root).toHaveAttribute('data-items',String(index+1));
 }
 await expect.poll(()=>loaded.size).toBe(4);await root.locator('[data-ce-action=perspective]').click();await page.waitForTimeout(250);await root.locator('[data-ce=search]').fill('BLMS');await page.screenshot({path:info.outputPath('blms-four-asset-placement.png')});
 await page.reload();await boot(page);await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});await expect(root).toHaveAttribute('data-items','4');
});
