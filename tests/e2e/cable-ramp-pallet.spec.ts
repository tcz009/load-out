import {expect,test} from '@playwright/test';
import {FORKLIFT_LEVELS} from '../../src/forklift/forklift-data';
import {boot,openWorkshopJob} from './helpers';
import {atNextLoad,overFreeBed} from './flatbed-hands';
test.use({serviceWorkers:'block'});
test('old completed forklift ladder opens Ramp Round-Up and loads the actual packed GLBs',async({page},info)=>{
 test.setTimeout(120000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({ids})=>{const key='loadout.forklift.v1';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({stars:Object.fromEntries(ids.map(id=>[id,3])),bestScore:{},plays:{}}));},{ids:FORKLIFT_LEVELS.slice(0,14).map(l=>l.id)});
 await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');
 const card=page.locator('.ff-level[data-index="14"]');await expect(card).toBeEnabled();await card.click();
 await expect(page.locator('.ff-game-title')).toContainText('Ramp Round-Up');
 const state=()=>page.evaluate(()=>(window as any).__loadout.forklift.getDebugState());
 await expect.poll(async()=> (await state()).cargoArt.filter((r:{id:string;art:string})=>r.id==='cable_ramp_pallet'&&r.art==='glb').length,{timeout:45000}).toBe(2);
 await page.screenshot({path:info.outputPath('loaded-ramp-pallet-yard.png')});
 // Same UI-driven pickup/release path used by the existing alignment tests;
 // move the virtual forklift to the test point, but don't bypass cargo rules.
 for(let round=0;round<3;round++){
  await atNextLoad(page);
  await page.locator('[data-ff=primary]').click();await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.forklift.carry))).toBe(true);
  expect(await overFreeBed(page)).toBe(true);
  await page.locator('[data-ff=primary]').click();await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.loadedCount()),{timeout:15000}).toBe(round+1);
 }
 await expect(page.locator('[data-ff=send]')).toBeEnabled();await page.locator('[data-ff=send]').click();await page.locator('.end-skip').click();await expect(page.locator('.ff-win')).toBeVisible({timeout:60000});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.forklift.v1')||'{}'));
 expect(saved.stars.FF015).toBeGreaterThan(0);expect(Object.keys(saved.stars)).toHaveLength(15);
 await page.screenshot({path:info.outputPath('ramp-pallet-shift-complete.png')});
});
