import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('London Eye NYE: actual 3D fixture, numbered push, save, show, strike and all four trucks',async({page},info)=>{
 test.setTimeout(160000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await openWorkshopJob(page,'open-nye-crew');const root=page.getByTestId('nye-job'),view=root.locator('.nye-view');
 await expect(root).toHaveAttribute('data-phase','unload');await expect(view).toHaveAttribute('data-fixture','glb',{timeout:30000});
 await page.screenshot({path:info.outputPath('eye-overview.png')});
 const action=(a:string)=>root.locator('[data-nye-action="'+a+'"]');
 const select=()=>action('select').first().click();
 const finish=async(phase:string)=>{for(let i=0;i<12&&(await root.getAttribute('data-phase'))===phase;i++)await action('crew').click();};
 await select();await action('place').click();await expect(root).toHaveAttribute('data-manual','1');await finish('unload');
 await expect(root).toHaveAttribute('data-phase','pods');await select();for(let i=0;i<3;i++)await action('push').click();
 await action('place').last().click();await expect(root.locator('[data-nye="message"]')).toContainText('Wrong destination');await action('place').first().click();
 await expect(view).toHaveAttribute('data-pods','1');await page.screenshot({path:info.outputPath('eye-pod-load.png')});
 await action('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-nye-crew');await expect(root).toHaveAttribute('data-phase','pods');await expect(view).toHaveAttribute('data-pods','1');
 await finish('pods');await expect(root).toHaveAttribute('data-phase','ready');await action('advance').click();await expect(root).toHaveAttribute('data-phase','show');await expect(view).toHaveAttribute('data-view','wheel');await expect(view).toHaveAttribute('data-rendered-show','true');await page.screenshot({path:info.outputPath('eye-midnight-show.png')});
 await action('advance').click();await finish('strike');await expect(root).toHaveAttribute('data-phase','pack');await select();await action('place').click();await page.screenshot({path:info.outputPath('eye-truck-load.png')});
 await finish('pack');await expect(root).toHaveAttribute('data-packed','32');for(let i=0;i<4;i++){await action('advance').click();await expect(root).toHaveAttribute('data-sent',String(i+1));}
 await expect(root).toHaveAttribute('data-phase','complete');await expect(root.locator('.nye-finished')).toContainText('32/32 returned');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
 await action('exit').click();await expect(root).not.toBeVisible();
});
