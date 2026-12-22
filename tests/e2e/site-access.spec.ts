import {openWorkshopJob} from './helpers';
import {expect,test} from '@playwright/test';
import {SITE_PLAN} from '../../src/truss/site-access-kit';
test('Site Access Crew places ten exact kit pieces, then drives utility cart through three checkpoints',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-site-access');const root=page.locator('.sa-shift');await expect(root).toBeVisible({timeout:60000});
 await root.locator('[data-sa=pick]:not([data-id=site-mesh-gate])').first().click();await root.locator('[data-sa=place]').click();await expect(root).toHaveAttribute('data-placed','0');
 for(let i=0;i<SITE_PLAN.length;i++){await root.locator('[data-sa=pick][data-id="'+SITE_PLAN[i].id+'"]').click();await root.locator('[data-sa=place]').click();await expect(root).toHaveAttribute('data-placed',String(i+1));}
 await expect(root).toHaveAttribute('data-phase','drive');await root.locator('[data-sa=camera]').click();await root.locator('[data-sa=camera]').click();
 await page.screenshot({path:info.outputPath('site-access-drive.png')});
 for(let i=0;i<5;i++)await root.locator('[data-sa=drive][data-id=forward]').click();
 await expect(root).toHaveAttribute('data-phase','ready');await expect(root).toHaveAttribute('data-waypoint','3');
 await page.screenshot({path:info.outputPath('site-access-ready.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Play again'}).click();await expect(root).toHaveAttribute('data-placed','0');await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
