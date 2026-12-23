import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {CORE_DEPARTMENTS} from '../../src/venues/creative-career';
test.use({serviceWorkers:'block'});
test('crew assist builds department in order, keeps telehandler and final GO manual',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-field-to-festival');
 const root=page.getByTestId('field-to-festival'),next=root.getByTestId('f2f-next'),assist=root.getByTestId('f2f-assist'),place=root.getByTestId('f2f-place-control');
 await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await next.click();await place.click();await expect(root).toHaveAttribute('data-step','1');
 await assist.click();await expect(root).toHaveAttribute('data-step','4',{timeout:30000});await expect(root).toHaveAttribute('data-assist','false');
 await assist.click();await expect(root).toHaveAttribute('data-step','7',{timeout:30000});await expect(assist).toBeHidden();
 await page.locator('.f2f-head [data-f2f=exit]').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await expect(root).toHaveAttribute('data-step','7');await next.click();
 await expect(root.getByTestId('f2f-drive')).toBeVisible();for(const d of ['up','up','right'])await root.locator('[data-dir="'+d+'"]').click();await place.click();
 for(const expected of [13,17,21,25,28,31,35,38,40,44]){await assist.click();await expect(root).toHaveAttribute('data-step',String(expected),{timeout:30000});}
 await expect(assist).toBeHidden();await next.click();await place.click();await expect(root).toHaveAttribute('data-finished','true');await expect.poll(async()=>Number(await root.getAttribute('data-show-time')||0)).toBeGreaterThan(.5);await page.screenshot({path:info.outputPath('crew-assist-finale.png')});
});
test('starter park career GO earns one bonus, ledger persists and mobile controls remain visible',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:320,height:568});await page.addInitScript(({core})=>{localStorage.setItem('loadout.event-builder.training.v1',JSON.stringify(core));localStorage.setItem('loadout.save.v1',JSON.stringify({version:1,stars:{L001:3}}));},{core:CORE_DEPARTMENTS});
 await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(n:string)=>root.locator('[data-ce="'+n+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-career-unlocked','true');await expect(root.locator('.ce-management')).not.toHaveAttribute('open','');await page.screenshot({path:info.outputPath('simplified-mobile-start.png')});
 await action('career').click();await root.locator('.ce-management>summary').click();await action('instant').click();
 const place=async(id:string,x:number,z:number)=>{await root.locator('[data-ce-action=pick][data-id='+id+']').click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('place').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('set-lounge',0,-12);await action('focus').click();await root.locator('.ce-view canvas').click();await expect(root.locator('.ce-selected')).toBeVisible();await expect(field('selected')).toContainText('Live lounge');await action('cancel').click();await place('set-power',15,0);await place('set-pit',0,-2);
 const go=await action('go').boundingBox();expect(go!.y+go!.height).toBeLessThanOrEqual(568);await action('go').click();await expect(root).toHaveAttribute('data-running','true');await expect(field('live-note')).toContainText('750 cr');await page.screenshot({path:info.outputPath('earned-event-credit.png')});
 await action('stop').click();await action('go').click();await expect(root).toHaveAttribute('data-running','true');await expect(field('live-note')).toContainText('already earned');
 const ledger=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-results.v1')!));expect(ledger.results[0]).toMatchObject({plays:2,career:true});expect(ledger.rewarded).toEqual(['park']);
 await action('exit').click();await page.locator('[data-action="nav-crew"]').click();await expect(page.locator('.event-ledger')).toContainText('750 bonus cr');await expect(page.locator('.event-ledger')).toContainText('2 show(s)');
});
