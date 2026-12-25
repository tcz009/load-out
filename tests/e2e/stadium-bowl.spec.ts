import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('stadium architectural cutaway and working pitch cameras render from the ordinary Workshop route',async({page},info)=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1280,height:800});await boot(page);await openWorkshopJob(page,'open-stadium-changeover');
 const root=page.getByTestId('stadium-changeover'),canvas=root.locator('canvas'),btn=(action:string,id?:string)=>root.locator(`[data-stadium="${action}"]${id?`[data-id="${id}"]`:''}`);
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL().length)).toBeGreaterThan(15000);
 await page.screenshot({path:info.outputPath('stadium-architecture-desktop.png')});
 await btn('plan').click();await page.waitForTimeout(140);await page.screenshot({path:info.outputPath('stadium-architecture-plan.png')});
 await btn('pitch','deliver-underlay').click();await btn('pitch-view').click();await page.waitForTimeout(140);await page.screenshot({path:info.outputPath('stadium-architecture-pitch.png')});
 await btn('pitch','lay-underlay').click();await expect(root).toHaveAttribute('data-pitch-cover','terram');
 await page.setViewportSize({width:390,height:844});await btn('overview').click();await page.waitForTimeout(140);await expect(canvas).toBeVisible();await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL().length)).toBeGreaterThan(15000);await page.screenshot({path:info.outputPath('stadium-architecture-phone.png')});
 await btn('yard').click();await page.waitForTimeout(140);await page.screenshot({path:info.outputPath('stadium-architecture-yard.png')});
 expect(errors).toEqual([]);
});
