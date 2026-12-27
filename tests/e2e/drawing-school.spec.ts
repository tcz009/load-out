import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('draw a ballroom from the real 2D workspace, measure, save, export and preview in 3D',async({page},info)=>{
 test.setTimeout(180000); const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-room-gala').click();await page.getByTestId('truss-studio-toggle').click();await page.getByTestId('truss-studio-drawing').click();
 const desk=page.getByTestId('truss-drawing-school');await expect(desk).toBeVisible();
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 // Real SVG tap: transform grid position to viewport coordinates.
 const point=async(x:number,z:number)=>{const plan=page.getByTestId('drawing-plan');await plan.scrollIntoViewIfNeeded();const p=await plan.evaluate((svg,xy)=>{const q=new DOMPoint(xy.x,xy.z).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);return {x:q.x,y:q.y};},{x,z});await page.mouse.click(p.x,p.y);};
 await page.getByTestId('drawing-kit').selectOption('room-banquet-table');await point(13,10);await expect.poll(count).toBe(1);
 await point(13,10);await expect.poll(count).toBe(1);await expect(desk.locator('.ds-caption')).toContainText('overlaps');
 await page.getByTestId('drawing-kit').selectOption('seating-vip-padded-chair');await point(16,10);await expect.poll(count).toBe(2);
 await page.getByTestId('drawing-measure').click();await point(10,10);await point(16,10);await expect(desk.locator('.ds-caption')).toContainText('3.00 m');
 await page.getByTestId('drawing-kit').selectOption('room-banquet-table');
 await point(24,10);await point(13,20);await point(24,20);
 await page.getByTestId('drawing-kit').selectOption('seating-vip-padded-chair');
 await point(27,10);await point(16,20);await point(27,20);await expect.poll(count).toBe(8);
 await page.getByTestId('drawing-kit').selectOption('room-dancefloor-panel');
 await point(18,25);await point(20,25);await expect.poll(count).toBe(10);
 await page.getByTestId('drawing-name').fill('Tommy’s Ballroom');await page.getByTestId('drawing-save').click();await expect(desk.locator('.ds-sheet-head')).toContainText('Tommy’s Ballroom');await expect(desk.locator('.ds-quantity')).toContainText('game hire credits');await expect(desk.locator('.ds-caption')).toContainText('saved');
 await desk.evaluate(el=>{el.scrollTop=0;el.scrollLeft=0;});await page.screenshot({path:info.outputPath('drawing-mobile.png')});
 await page.getByTestId('drawing-more').click();const down=page.waitForEvent('download');await page.getByTestId('drawing-svg').click();expect((await down).suggestedFilename()).toMatch(/drawing.svg$/);
 await page.setViewportSize({width:1440,height:900});await page.screenshot({path:info.outputPath('drawing-desk.png')});
 await page.getByTestId('drawing-close').click();await expect.poll(count).toBe(10);await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
 await page.getByTestId('truss-studio-toggle').click();await page.screenshot({path:info.outputPath('drawing-3d.png')});
 await page.getByTestId('truss-exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-open-studio').click();await expect.poll(count).toBe(10);expect(errors).toEqual([]);
});

test('drawing desk uses the rig engine and plays the same validated design',async({page})=>{
 test.setTimeout(180000);
 await boot(page);await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-open-drawing-school').click();
 const desk=page.getByTestId('truss-drawing-school');await expect(desk).toBeVisible();
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 const before=await count();
 await page.getByTestId('drawing-x').fill('2');await page.getByTestId('drawing-z').fill('2');
 await page.getByTestId('drawing-place').click();await expect.poll(count).toBe(before+1);
 await desk.locator('[data-ds=undo]').click();await expect.poll(count).toBe(before);
 await page.getByTestId('drawing-step-build').click();await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.truss.getDebugState().screen)).toBe('play');
});
