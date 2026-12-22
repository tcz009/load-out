import {openWorkshopJob} from './helpers';
import { expect,test } from '@playwright/test';
import { LIFTING_CASES,liftingCaseSlots } from '../../src/truss/lifting-kit';
test('Rigging Prep individually packs all 25 pieces and closes the three actual flightcases',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await openWorkshopJob(page,'open-rig-prep');const root=page.locator('.rp-shift');await expect(root).toBeVisible({timeout:60000});
 let packed=0,closed=0;const first=liftingCaseSlots(LIFTING_CASES[0].id)[0].key;
 await root.locator('[data-rp=pack]:not([data-id="'+first+'"])').first().click();await expect(root).toHaveAttribute('data-packed','0');
 for(const c of LIFTING_CASES){
  await expect(root).toHaveAttribute('data-case',c.id);
  for(const slot of liftingCaseSlots(c.id)){
   await root.locator('[data-rp=pack][data-id="'+slot.key+'"]').click();await expect(root).toHaveAttribute('data-packed',String(++packed));
  }
  await expect(root).toHaveAttribute('data-phase','close');await page.screenshot({path:info.outputPath(c.family+'-case-packed.png')});
  await root.getByRole('button',{name:'Close case'}).click();await expect(root).toHaveAttribute('data-closed',String(++closed));
 }
 await expect(root).toHaveAttribute('data-phase','ready');await expect(root.getByTestId('rp-count')).toContainText('READY TO LOAD');
 await page.screenshot({path:info.outputPath('rig-prep-ready.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Play again'}).click();await expect(root).toHaveAttribute('data-packed','0');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
