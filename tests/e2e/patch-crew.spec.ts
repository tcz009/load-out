import {openWorkshopJob} from './helpers';
import { expect,test } from '@playwright/test';
import { PATCH_PLAN } from '../../src/truss/signal-cable-kit';
test('Patch Crew selects and physically routes all eleven cable game models to their virtual patch points',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await openWorkshopJob(page,'open-patch-crew');const root=page.locator('.pc-shift');await expect(root).toBeVisible({timeout:60000});
 await root.locator('[data-pc=pick]:not([data-id="'+PATCH_PLAN[0].id+'"])').first().click();await expect(root).toHaveAttribute('data-patched','0');
 for(const [i,p] of PATCH_PLAN.entries()){
  await expect(root).toHaveAttribute('data-family',p.family);
  await root.locator('[data-pc=pick][data-id="'+p.id+'"]').click();await expect(root).toHaveAttribute('data-phase','patch');
  if(i===0){await root.locator('[data-pc=patch]:not([data-target="'+p.target+'"])').first().click();await expect(root).toHaveAttribute('data-patched','0');}
  await root.locator('[data-pc=patch][data-target="'+p.target+'"]').click();await expect(root).toHaveAttribute('data-patched',String(i+1));
  if(i===2||i===5||i===9)await page.screenshot({path:info.outputPath(p.family+'-routing.png')});
 }
 await expect(root).toHaveAttribute('data-phase','ready');await expect(root).toHaveAttribute('data-final-links','11');await expect(root.getByTestId('pc-count')).toContainText('SHOW READY');
 await page.screenshot({path:info.outputPath('patch-crew-ready.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Play again'}).click();await expect(root).toHaveAttribute('data-patched','0');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
