import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('Drone Show Crew: six 3D cases, labelled bays, three live visual cues and dispatch',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-drone-crew');
 const root=page.getByTestId('drone-job'),view=root.locator('.drone-view'),action=(a:string)=>root.locator('[data-drone-action="'+a+'"]');
 await expect(root).toHaveAttribute('data-phase','unload');await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});await expect(view).toHaveAttribute('data-vehicle','glb',{timeout:30000});await page.screenshot({path:info.outputPath('drone-crew-bay.png')});
 for(let i=0;i<6;i++){await action('select').first().click();await action('place').click();}
 await expect(root).toHaveAttribute('data-phase','sort');await action('select').first().click();await action('place').nth(1).click();await expect(root.locator('[data-drone="message"]')).toContainText('Wrong bay');await action('place').nth(0).click();
 await action('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-drone-crew');await expect(root).toHaveAttribute('data-phase','sort');
 for(let i=1;i<6;i++){await action('select').first().click();await action('place').nth(i).click();}
 await expect(root).toHaveAttribute('data-phase','brief');await action('start').click();await expect(root).toHaveAttribute('data-phase','show');await action('cue').nth(2).click();await expect(root).toHaveAttribute('data-cue','0');
 for(let i=0;i<3;i++){await action('cue').nth(i).click();await expect(root).toHaveAttribute('data-cue',String(i+1));await expect(view).toHaveAttribute('data-rendered-cue',String(i+1));await page.screenshot({path:info.outputPath('drone-cue-'+i+'.png')});}
 await action('strike').click();await expect(root).toHaveAttribute('data-phase','strike');for(let i=0;i<6;i++){await action('select').first().click();await action('place').click();}
 await expect(root).toHaveAttribute('data-packed','6');await action('send').click();await expect(root).toHaveAttribute('data-sent','true');await expect(root).toHaveAttribute('data-phase','complete');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);await action('exit').click();await expect(root).not.toBeVisible();
});
