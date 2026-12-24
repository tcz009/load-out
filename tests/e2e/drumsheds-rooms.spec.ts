import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('three DRUMSHEDS rooms open from real game, save, and preview live edit',async({page},info)=>{
 test.setTimeout(210000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:390,height:844});
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 for(const [id,w,d] of [['drumsheds-x',191,175],['drumsheds-y',45,173],['drumsheds-z',25,52]] as const){
  await page.getByTestId('truss-room-'+id).click();
  await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__loadout.truss;return [t.engine.grid.width,t.engine.grid.depth,t.scene.drumshedsRoom]})).toEqual([w,d,id]);
  await page.getByTestId('truss-studio-toggle').click();
  await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
  await page.getByTestId('truss-studio-save').click();
  await page.screenshot({path:info.outputPath(id+'-plan.png')});
  await page.getByTestId('truss-room-show').click();
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.roomGlow))).toBe(true);
  await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__loadout.truss;return t.scene.roomGlow.getObjectByName('room-crowd-bodies')?.count??0})).toBeGreaterThan(75);
  await page.screenshot({path:info.outputPath(id+'-show.png')});
  await page.getByTestId('truss-hub-btn').click();
 }
 const saves=await page.evaluate(()=>Object.values(localStorage).filter(v=>v.includes('drumsheds-z')));expect(saves.some(v=>v.includes('"depth":52'))).toBe(true);
});
