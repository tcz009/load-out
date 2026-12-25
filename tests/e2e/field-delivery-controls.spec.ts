import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Field longer telehandler journey uses real thumb input, precision, stop and landing',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','Native CDP touch movement');test.setTimeout(240000);
 await boot(page);await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:7,mode:'guided',manualSteps:1,crewSteps:6})));
 await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival'),next=job.getByTestId('f2f-next'),place=job.getByTestId('f2f-place-control');
 await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await next.click();await expect(place).toBeDisabled();
 expect(Number(await job.getAttribute('data-delivery-distance'))).toBeGreaterThan(25);
 const joystick=job.locator('[data-f2f-stick]');await joystick.scrollIntoViewIfNeeded();const box=(await joystick.boundingBox())!,x=box.x+box.width/2,y=box.y+box.height/2;
 const touch=await page.context().newCDPSession(page);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+9,y:y-18,id:1}]});await expect(job).toHaveAttribute('data-field-motion','forward');await page.waitForTimeout(350);
 await touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await expect(job).toHaveAttribute('data-field-motion','stopped');const stopped=await job.getAttribute('data-tele-at');await page.waitForTimeout(500);expect(await job.getAttribute('data-tele-at')).toBe(stopped);
 await job.locator('[data-f2f=precision]').click();await expect(job.locator('[data-f2f=precision]')).toHaveAttribute('aria-pressed','true');await job.locator('[data-f2f=precision]').click();
 // Restart the saved delivery before the uninterrupted real forward journey.
 await job.locator('.f2f-head [data-f2f=exit]').click();await openWorkshopJob(page,'open-field-to-festival');await expect(job).toHaveAttribute('data-step','7');await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await next.click();
 await page.screenshot({path:info.outputPath('field-telehandler-controls.png')});
 await page.keyboard.down('ArrowUp');try{await expect(place).toBeEnabled({timeout:120000});}finally{await page.keyboard.up('ArrowUp');}
 expect(Number(await job.getAttribute('data-delivery-distance'))).toBeLessThanOrEqual(1.71);await expect(job).toHaveAttribute('data-field-motion','stopped');await page.screenshot({path:info.outputPath('field-telehandler-landing.png')});
 await place.click();await expect(job).toHaveAttribute('data-step','8');await expect(job.getByTestId('f2f-drive')).toBeHidden();
});
