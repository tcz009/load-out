import {test,expect} from '@playwright/test';import {boot} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('The Night Itself hero photo from the actual finished game stage',async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width:1440,height:1000});await boot(page);await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true,mode:'guided',manualSteps:7,crewSteps:38})));
 const card=page.getByTestId('home-flagship');await card.focus();await card.press('Enter');const root=page.getByTestId('field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await expect(root).toHaveAttribute('data-finished','true');
 const frame=()=>page.evaluate(()=>(window as any).__loadout.festivalJob.renderer.info.render.frame);
 for(const view of ['stage','lounge','site']){const f=await frame();await root.locator(`[data-f2f=${view}]`).click();await page.waitForTimeout(450);if(await frame()===f){await root.locator('[data-f2f=task]').click();await root.locator(`[data-f2f=${view}]`).click();}await expect.poll(frame).toBeGreaterThan(f);await page.waitForTimeout(350);await root.getByTestId('field-to-festival-canvas').screenshot({path:info.outputPath(`hero-${view}.png`)});}
});
