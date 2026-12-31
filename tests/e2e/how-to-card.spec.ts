import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** The how-to words as a player meets them on the Flooring start card: all of it in reach, nothing off the side. */
for(const [shape,width,height] of [['upright',390,844],['sideways',844,390]] as const)test('A how-to card reads well · '+shape,async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-flooring-crew');
 const shift=page.locator('.mat-run'),card=shift.locator('.sl-card'),start=card.locator('[data-sl=start]');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect(card.locator('.ht-steps li')).not.toHaveCount(0);await info.attach('card-'+shape+'-top',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 await start.scrollIntoViewIfNeeded();await expect(start).toBeInViewport({ratio:1});await info.attach('card-'+shape+'-start',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 for(const li of await card.locator('.ht-steps li').all()){const b=(await li.boundingBox())!;expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(width);}
});
