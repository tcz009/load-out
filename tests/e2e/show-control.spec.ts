import {openWorkshopJob} from './helpers';
import { expect,test } from '@playwright/test';
import { CONTROL_RACKS } from '../../src/truss/show-control-kit';
test('Show Control fits and links all thirteen real modules before the show reveal',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await openWorkshopJob(page,'open-show-control');
 const root=page.locator('.sc-shift');await expect(root).toBeVisible({timeout:60000});
 await expect(root).toHaveAttribute('data-phase','fit');
 await root.locator('[data-sc=fit]:not([data-id="'+CONTROL_RACKS[0].units[0]+'"])').first().click();
 await expect(root).toHaveAttribute('data-installed','0');
 let installed=0,patched=0;
 for(const rack of CONTROL_RACKS){
  await expect(root).toHaveAttribute('data-rack',rack.family);
  for(const id of rack.units){await root.locator('[data-sc=fit][data-id="'+id+'"]').click();await expect(root).toHaveAttribute('data-installed',String(++installed));}
  await expect(root).toHaveAttribute('data-phase','patch');
  await root.locator('[data-sc=patch]:not([data-family="'+rack.family+'"])').first().click();
  await expect(root).toHaveAttribute('data-patched',String(patched));
  await page.screenshot({path:info.outputPath(rack.family+'-rack-fitted.png')});
  await root.locator('[data-sc=patch][data-family="'+rack.family+'"]').click();await expect(root).toHaveAttribute('data-patched',String(++patched));
 }
 await expect(root).toHaveAttribute('data-phase','power');
 await root.getByRole('button',{name:'Power on'}).click();await expect(root).toHaveAttribute('data-phase','ready');
 await expect(root.getByTestId('sc-count')).toContainText('SHOW READY');
 await page.screenshot({path:info.outputPath('show-control-ready.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Play again'}).click();await expect(root).toHaveAttribute('data-installed','0');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
