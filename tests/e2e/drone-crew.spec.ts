import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,details} from './helpers';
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
test('alternate virtual entertainment contracts preserve original progress and score independently',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-drone-crew');
 const root=page.getByTestId('drone-job'),view=root.locator('.drone-view'),action=(a:string)=>root.locator('[data-drone-action="'+a+'"]');
 await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});
 await action('select').first().click();await action('place').click();
 const choose=async(id:number)=>{await details(root);await root.locator('.drone-contracts summary').click();await action('contract').filter({hasText:id===1?'Riverside Festival':id===2?'City Celebration':'Original night show'}).click();};
 await details(root);await root.locator('.drone-contracts summary').click();await page.screenshot({path:info.outputPath('entertainment-contracts.png')});await action('contract').nth(1).click();
 await expect(root).toHaveAttribute('data-variant','festival');
 for(let i=0;i<6;i++){await action('select').first().click();await action('place').click();}
 await expect(root).toHaveAttribute('data-phase','sort');await details(root);await root.locator('.vt-manifest summary').click();
 await expect(root.locator('[data-drone="manifest"]')).toContainText('Show lights A · staged · Bay C');await page.screenshot({path:info.outputPath('festival-allocation.png')});
 for(const [i,bay] of [2,0,1,4,5,3].entries()){await action('select').first().click();if(i===0){await action('place').nth(0).click();await expect(root.locator('[data-drone="message"]')).toContainText('Wrong bay');}await action('place').nth(bay).click();}
 await action('start').click();
 for(const [i,cue] of [1,0,1,2].entries()){await action('cue').nth(cue).click();await expect(view).toHaveAttribute('data-rendered-cue',String(i+1));}
 await page.screenshot({path:info.outputPath('festival-visual-show.png')});
 await action('strike').click();for(let i=0;i<6;i++){await action('select').first().click();await action('place').click();}
 await action('send').click();await expect(root.locator('[data-drone="controls"]')).toContainText('Shift score: 95/100');await page.screenshot({path:info.outputPath('festival-score.png')});
 await choose(2);await expect(root).toHaveAttribute('data-variant','celebration');await action('select').first().click();await action('place').click();
 await choose(0);await expect(root).toHaveAttribute('data-variant','original');await expect(action('select')).toHaveCount(5);
 await choose(2);await expect(root).toHaveAttribute('data-phase','unload');await expect(action('select')).toHaveCount(5);
 await action('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-drone-crew');await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});
 // Resume the exact saved alternate contract, without selecting it again.
 await expect(root).toHaveAttribute('data-variant','celebration');await expect(root).toHaveAttribute('data-phase','unload');await expect(action('select')).toHaveCount(5);
 await action('select').first().click();await action('place').click();await expect(action('select')).toHaveCount(4);
 await choose(1);await expect(root).toHaveAttribute('data-phase','complete');await expect(root.locator('[data-drone="controls"]')).toContainText('Best 95/100');
 await choose(2);await expect(root).toHaveAttribute('data-phase','unload');await expect(action('select')).toHaveCount(4);
 await choose(0);await expect(action('select')).toHaveCount(5);
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
});
test('City Celebration: Terry and Maya stand by while the cases roll, upright and sideways',async({page},info)=>{
 test.setTimeout(300000);await boot(page);await openWorkshopJob(page,'open-drone-crew');
 const root=page.getByTestId('drone-job'),view=root.locator('.drone-view'),action=(a:string)=>root.locator('[data-drone-action="'+a+'"]');
 await expect(view).toHaveAttribute('data-kit','glb',{timeout:60000});await expect(view).not.toHaveAttribute('data-crew3d');// nobody is fetched for the other shows
 await details(root);await root.locator('.drone-contracts summary').click();await action('contract').filter({hasText:'City Celebration'}).click();await expect(root).toHaveAttribute('data-variant','celebration');
 await expect(view).toHaveAttribute('data-crew3d','terry,maya',{timeout:60000});
 const pictures=async(name:string)=>{for(const [w,h] of [[390,844],[844,390]] as const){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(600);await info.attach('drone-'+name+'-'+w+'x'+h,{body:await page.screenshot(),contentType:'image/png'});}await page.setViewportSize({width:390,height:844});};
 await pictures('stand-by');await action('select').first().click();await action('place').click();await page.waitForTimeout(2500);await pictures('case-rolling');
 // Close to them. The event is made in the page, because the iPhone browser has no mouse wheel to turn.
 await view.locator('canvas').evaluate(c=>{const b=c.getBoundingClientRect();for(let i=0;i<12;i++)c.dispatchEvent(new WheelEvent('wheel',{deltaY:-240,clientX:b.x+b.width/2,clientY:b.y+b.height/2,bubbles:true,cancelable:true}));});await page.waitForTimeout(800);await pictures('near');
});
