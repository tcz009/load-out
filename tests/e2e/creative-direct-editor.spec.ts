import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';
test.use({serviceWorkers:'block'});
test('direct editor previews, drags, rotates, rejects invalid, restores edits, and saves',async({page,browserName},info)=>{
 test.setTimeout(180000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),action=(name:string,id?:string)=>root.locator('[data-ce-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'')),field=(name:string)=>root.locator('[data-ce="'+name+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await action('instant').click();
 await action('overhead').click();
 await action('pick','set-power').click();
 await expect(root).toHaveAttribute('data-preview','true',{timeout:30000});
 const canvas=root.locator('canvas').first(),box=(await canvas.boundingBox())!;
 const tapX=box.x+box.width*.5,tapY=box.y+box.height*.41;
 await page.touchscreen.tap(tapX,tapY);
 const x0=Number(await field('x').inputValue()),z0=Number(await field('z').inputValue());
 // Mouse movement exercises the same pointer-capture drag handler on a mobile viewport.
 if(browserName==='chromium'){
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tapX,y:tapY}]});
  for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tapX+box.width*.12*i/8,y:tapY+box.height*.025*i/8}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }else{await page.mouse.move(tapX,tapY);await page.mouse.down();await page.mouse.move(tapX+box.width*.12,tapY+box.height*.025,{steps:8});await page.mouse.up();}
 const x=Number(await field('x').inputValue()),z=Number(await field('z').inputValue());
 expect([x,z]).not.toEqual([x0,z0]);expect(Number.isInteger(x*2)).toBe(true);expect(Number.isInteger(z*2)).toBe(true);
 await action('rotate-view').click();await expect(field('selected-note')).toContainText('90°');
 await expect(action('confirm-target')).toBeEnabled();
 await page.screenshot({path:info.outputPath('mobile-drag-preview.png')});
 await action('drag-camera').click();await expect(action('drag-camera')).toHaveAttribute('aria-pressed','true');
 await action('focus').click();await action('drag-camera').click();await page.waitForTimeout(200);await page.screenshot({path:info.outputPath('mobile-close-placement.png')});
 await action('confirm-target').click();await expect(root).toHaveAttribute('data-items','1',{timeout:60000});
 await expect(root).toHaveAttribute('data-preview','false');
 const getItems=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-event.v1')!).items);
 expect((await getItems())[0]).toMatchObject({x,z,angle:90});
 await root.locator('summary[data-ce=manifest-summary]').click();await action('edit','1').click();
 await field('x').fill('999');await field('x').press('Tab');
 await expect(action('confirm-target')).toBeDisabled();await expect(field('drag-status')).toContainText('within the marked venue');
 await action('cancel-view').click();expect((await getItems())[0]).toMatchObject({x,z,angle:90});
 await action('edit','1').click();await action('rotate-view').click();await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false');
 expect((await getItems())[0]).toMatchObject({angle:180});
 await action('undo').click();await expect(root).toHaveAttribute('data-busy','false');expect((await getItems())[0]).toMatchObject({angle:90});
 await action('redo').click();await expect(root).toHaveAttribute('data-busy','false');expect((await getItems())[0]).toMatchObject({angle:180});
 await page.setViewportSize({width:1280,height:800});await action('focus').click();await page.waitForTimeout(250);
 await page.screenshot({path:info.outputPath('desktop-placed-kit.png')});
 await page.reload();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});expect((await getItems())[0]).toMatchObject({x,z,angle:180});
});
