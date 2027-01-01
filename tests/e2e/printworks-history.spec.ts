import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';

test('historical Printworks rooms retain real dimensions, distinct cutaways, editable kit and save/reopen',async ({page},info)=>{
 test.setTimeout(240000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 for(const [id,w,d,profile] of [['printworks-press-2022',26,160,'historic-press'],['printworks-live-2022',26,130,'historic-press'],['printworks-inkwells-2022',17,236,'inkwells']] as const){
  await page.getByTestId('truss-room-'+id).click();
  await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__loadout.truss;return [t.engine.grid.width,t.engine.grid.depth,t.scene.roomClubProfile]})).toEqual([w,d,profile]);
  await page.getByTestId('truss-studio-toggle').click();
  await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
  await page.getByTestId('truss-studio-save').click();
  await page.getByTestId('truss-room-show').click();
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.roomGlow))).toBe(true);
  await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__loadout.truss;return t.scene.roomGlow.getObjectByName('room-crowd-bodies')?.count??0})).toBeGreaterThan(350);
  await page.screenshot({path:info.outputPath(id+'-show.png')});
  await page.setViewportSize({width:1280,height:800});
  await page.screenshot({path:info.outputPath(id+'-wide.png')});
  await page.setViewportSize({width:390,height:844});
  await page.getByTestId('truss-studio-toggle').click();
  await page.getByTestId('truss-room-show').click();
  await page.screenshot({path:info.outputPath(id+'-overview.png')});
  if(id==='printworks-inkwells-2022'){
   await page.getByTestId('truss-studio-toggle').click();await page.getByTestId('truss-studio-drawing').click();
   const desk=page.getByTestId('truss-drawing-school');
   await expect(desk.locator('.ds-sheet-head')).toContainText('8.5 × 118 m');
   await page.getByTestId('drawing-kit').selectOption('room-poseur-table');
   await page.getByTestId('drawing-x').fill('3');await page.getByTestId('drawing-z').fill('114');
   await page.getByTestId('drawing-place').click();
   await expect(desk.locator('.ds-caption')).toContainText('114.0 m');
   await page.getByTestId('drawing-more').click();const down=page.waitForEvent('download');await page.getByTestId('drawing-svg').click();expect((await down).suggestedFilename()).toMatch(/drawing.svg$/);
   await page.getByTestId('drawing-save').click();await page.getByTestId('drawing-close').click();
  }
  await page.getByTestId('truss-hub-btn').click();
 }
 // Reopen the venue and check the existing Studio save is on disk.
 const saves=await page.evaluate(()=>Object.values(localStorage).filter(v=>v.includes('printworks-inkwells-2022')));
 expect(saves.some(v=>v.includes('"depth":236'))).toBe(true);
 await page.getByTestId('truss-exit').click();await page.reload();
 await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90_000});await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-open-studio').click();
 await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__loadout.truss;return {depth:t.engine.grid.depth,table:t.engine.pieces.some((p:any)=>p.componentId==='room-poseur-table'&&p.anchor[2]===228)}})).toEqual({depth:236,table:true});
});
