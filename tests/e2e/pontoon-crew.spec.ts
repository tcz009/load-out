import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('Pontoon Crew: full 3D riverside build, save, show and exact return',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-pontoon-crew');
 const root=page.getByTestId('pontoon-job'),view=root.locator('.pontoon-view'),action=(a:string)=>root.locator('[data-pontoon-action="'+a+'"]'),piece=(a:string,i:number)=>root.locator('[data-pontoon-action="'+a+'"][data-id="'+i+'"]');
 await expect(root).toHaveAttribute('data-phase','unload');await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});await expect(view).toHaveAttribute('data-vehicle','glb',{timeout:30000});await expect(view).toHaveAttribute('data-rendered-phase','unload');await page.screenshot({path:info.outputPath('pontoon-load-in.png')});
 for(let i=0;i<3;i++)await action('unload').click();await expect(root).toHaveAttribute('data-phase','platform');await piece('place',2).click();await expect(root.locator('[data-pontoon="message"]')).toContainText('Not connected');
 for(let i=0;i<3;i++)await piece('place',i).click();await expect(root).toHaveAttribute('data-built','3');
 await action('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-pontoon-crew');await expect(root).toHaveAttribute('data-built','3');
 for(let i=3;i<11;i++)await piece('place',i).click();await expect(root).toHaveAttribute('data-phase','ready');await expect(view).toHaveAttribute('data-rendered-phase','ready');await page.screenshot({path:info.outputPath('pontoon-built.png')});
 await action('start').click();await expect(root).toHaveAttribute('data-phase','show');await expect(view).toHaveAttribute('data-rendered-phase','show');await page.screenshot({path:info.outputPath('pontoon-riverside-live.png')});
 await action('strike').click();await piece('pack',0).click();await expect(root).toHaveAttribute('data-packed','0');for(let i=10;i>=0;i--)await piece('pack',i).click();await expect(root).toHaveAttribute('data-packed','11');await action('send').click();await expect(root).toHaveAttribute('data-phase','complete');await expect(root).toHaveAttribute('data-sent','true');expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);await action('exit').click();await expect(root).not.toBeVisible();
});
