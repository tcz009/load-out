import {test,expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS,LOGISTICS_MODELS,gateCargo,foldedCargo} from '../../src/barrier/logistics-plan';
import {logisticsFleetBinding} from '../../src/barrier/logistics-fleet';
test.use({serviceWorkers:'block',viewport:{width:390,height:844}});
test('all seven remaining logistic cards render genuine fleet and actual counted stock, prerequisite fixture only',async({page},info)=>{
 test.setTimeout(360000);const errors:string[]=[],http:string[]=[],trace:any[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());});
 // Deliberately only the prerequisite-completed flags in this private ephemeral
 // browser context; no job-phase, vehicle, mesh or animation state injection.
 await seedBarrierPrerequisites(page,'surge-stillage','arena-corner','arena-stadium','arena-cable','arena-mega-exit','arena-mixed-finish','arena-vario-flex');
 await page.goto('/?inventoryAudit=1');await page.waitForFunction(()=>window.__loadoutReady===true,null,{timeout:45000});await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),shift=hub.locator('.bl-shift');await expect(hub.locator('[data-career-tier]')).toHaveCount(31,{timeout:60000});
 for(const id of ['surge-stillage','arena-corner','arena-stadium','arena-cable','arena-mega-exit','arena-mixed-finish','arena-vario-flex']){
  const j=LOGISTICS_JOBS.find(j=>j.id===id)!;const b=logisticsFleetBinding(j);await hub.locator('[data-logistics-job="'+id+'"]').tap();await expect(shift).toHaveAttribute('data-phase','delivery');await expect(shift).toHaveAttribute('data-fleet-ready','true',{timeout:60000});
  const read=async()=>JSON.parse(await shift.getAttribute('data-inventory-audit')||'{}');
  await expect.poll(async()=>{const s=await read();return [s.truck?.status,s.machine?.status,s.truck?.visibleModels,s.machine?.visibleModels];},{timeout:30000}).toEqual(['glb','glb',[b.truckCode],['F25']]);
  const snap=await read();expect(snap.truck.assetId).toBe(b.truckAsset);expect(snap.machine.assetId).toBe(b.machineAsset);expect(snap.carrier).toContain('pit-dolly-empty');expect(snap.payload).toEqual(Array(id==='surge-stillage'?j.slots.length:foldedCargo(j).length).fill('pit-folded'));expect(snap.gatePayload).toEqual(gateCargo(j).map(s=>LOGISTICS_MODELS[s.kind]).sort());
  trace.push({id,data:snap});writeFileSync(info.outputPath('unplayed-arrival-partial.json'),JSON.stringify({trace,errors,http},null,2));await page.screenshot({path:info.outputPath(id+'-arrival-portrait.png')});await shift.locator('[data-bl=exit]').tap();
 }
 expect(errors).toEqual([]);expect(http).toEqual([]);writeFileSync(info.outputPath('unplayed-arrival-proof.json'),JSON.stringify({fixture:'390×844 Chromium; real Workshop menu with only saved prerequisite flags in ephemeral context; actual normal render, no phase/model injection',trace,errors,http},null,2));
});
