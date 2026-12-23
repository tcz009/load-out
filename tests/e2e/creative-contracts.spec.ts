import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {CORE_DEPARTMENTS} from '../../src/venues/creative-career';
test.use({serviceWorkers:'block'});
test('starter contract supports guided orders without coordinates, real logistics and persistent client rating',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:320,height:568});
 await page.addInitScript(({core})=>{localStorage.setItem('loadout.event-builder.training.v1',JSON.stringify(core));localStorage.setItem('loadout.save.v1',JSON.stringify({version:1,stars:{L001:3}}));},{core:CORE_DEPARTMENTS});
 await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'), action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(n:string)=>root.locator('[data-ce="'+n+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(action('start-contract')).toHaveCount(3);
 await root.locator('[data-ce-action=start-contract][data-id=community]').click();
 await expect(root).toHaveAttribute('data-contract','community');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await page.setViewportSize({width:390,height:844});
 // Wait for the responsive layout to settle after rotating/resizing; the
 // original visibility constraint remains unchanged.
 await expect.poll(async()=>{const cta=await action('next-kit').boundingBox(),scroll=await root.locator('.ce-build').boundingBox();return !!cta&&!!scroll&&cta.y>=scroll.y-1&&cta.y+cta.height<=scroll.y+scroll.height+1;},{timeout:10000}).toBe(true);
 await page.setViewportSize({width:320,height:568});
 await action('career').click();await expect(field('budget')).toContainText('4,400');await expect(action('instant')).toBeDisabled();
 for(let i=0;i<4;i++){await action('next-kit').click();await expect(action('confirm-target')).toBeVisible();await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});}
 await action('skip').click();await expect(root).toHaveAttribute('data-pending','0',{timeout:90000});await expect(root).toHaveAttribute('data-items','4');await page.screenshot({path:info.outputPath('contract-guided-layout.png')});
 await action('go').click();await expect(root).toHaveAttribute('data-running','true');await expect(field('rating-score')).toContainText('/100');await expect(field('rating-reasons')).toContainText('4/4');await expect(field('live-note')).toContainText('750 cr');await page.screenshot({path:info.outputPath('contract-rating.png')});
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-results.v1')!).results[0]);expect(result.rating).toMatchObject({contractId:'community',metBrief:true});expect(result.rating.seconds).toBeLessThan(300);
 await action('stop').click();await action('go').click();await expect(field('live-note')).toContainText('already earned');
 await action('exit').click();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-contract','community');await expect(field('rating-score')).toContainText('/100');
});
