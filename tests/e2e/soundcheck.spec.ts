import {openWorkshopJob} from './helpers';
import { expect,test } from '@playwright/test';
import { SOUNDCHECK_STEPS } from '../../src/truss/wireless-comms-kit';
test('Soundcheck & Comms issues all twelve devices and tests three virtual signal routes',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await openWorkshopJob(page,'open-soundcheck');const root=page.locator('.wc-shift');await expect(root).toBeVisible({timeout:60000});
 await root.locator('[data-wc=issue]:not([data-id="'+SOUNDCHECK_STEPS[0].id+'"])').first().click();await expect(root).toHaveAttribute('data-issued','0');
 let checked=0;
 for(const [i,step] of SOUNDCHECK_STEPS.entries()){
  await expect(root).toHaveAttribute('data-family',step.family);
  await root.locator('[data-wc=issue][data-id="'+step.id+'"]').click();await expect(root).toHaveAttribute('data-issued',String(i+1));
  if(i===SOUNDCHECK_STEPS.length-1||SOUNDCHECK_STEPS[i+1].family!==step.family){
   await expect(root).toHaveAttribute('data-phase','check');
   await root.locator('[data-wc=check]:not([data-family="'+step.family+'"])').first().click();await expect(root).toHaveAttribute('data-checked',String(checked));
   await page.screenshot({path:info.outputPath(step.family+'-check.png')});
   await root.locator('[data-wc=check][data-family="'+step.family+'"]').click();await expect(root).toHaveAttribute('data-checked',String(++checked));
  }
 }
 await expect(root).toHaveAttribute('data-phase','ready');await expect(root.getByTestId('wc-count')).toContainText('SHOW READY');
 await page.screenshot({path:info.outputPath('soundcheck-ready.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Play again'}).click();await expect(root).toHaveAttribute('data-issued','0');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
