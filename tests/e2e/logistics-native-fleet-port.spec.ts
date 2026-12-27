import {test,expect,type Page} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS,LOGISTICS_MODELS,foldedCargo,gateCargo,surveyKinds} from '../../src/barrier/logistics-plan';
import {logisticsFleetBinding} from '../../src/barrier/logistics-fleet';
test.use({serviceWorkers:'block',viewport:{width:844,height:390}});
test('real normal menu native fleet, actual inventory stock and first fitting: Velvet, Nine, SteelShield; Main Stage control',async({page},info)=>{
 test.setTimeout(540000);const trace:any[]=[],errors:string[]=[],http:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());});
 // Mechanics only: prerequisite completion fixtures are not actual earned history.
 await page.addInitScript(()=>localStorage.setItem('loadout.steelshield.hands.v1','watch'));await seedBarrierPrerequisites(page,'arena-dolly','shield-stillage','festival-drawing-pit');await page.goto('/?inventoryAudit=1');await page.waitForFunction(()=>window.__loadoutReady===true,null,{timeout:45000});await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),shift=hub.locator('.bl-shift');
 await expect(hub.locator('[data-career-tier]')).toHaveCount(31,{timeout:60000});
 const read=async()=>JSON.parse(await shift.getAttribute('data-inventory-audit')||'{}');
 const click=async(action:string,v?:string)=>{await shift.locator('.bl-console [data-bl="'+action+'"]'+(v===undefined?'':'[data-value="'+v+'"]')).tap();await expect(shift).toHaveAttribute('data-busy','false',{timeout:40000});};
 const capture=async(label:string)=>{const d=await read();trace.push({label,data:d,layout:await shift.evaluate(el=>({scrollWidth:document.documentElement.scrollWidth,screenWidth:innerWidth,pointer:el.querySelector('.bl-console')?.getBoundingClientRect().top}))});writeFileSync(info.outputPath('native-fleet-port-partial.json'),JSON.stringify({trace,errors,http},null,2));await page.screenshot({path:info.outputPath(label+'.png')});return d;};
 for(const id of ['reception-queue','arena-dolly','shield-stillage','festival-drawing-pit']){
  const job=LOGISTICS_JOBS.find(j=>j.id===id)!;const binding=logisticsFleetBinding(job);
  await hub.locator('[data-logistics-job="'+id+'"]').tap();await expect(shift).toHaveAttribute('data-fleet-ready','true',{timeout:60000});
  if(job.survey){await expect(shift).toHaveAttribute('data-phase','survey');for(const kind of surveyKinds(job))for(const _ of job.slots.filter(s=>s.kind===kind))await click('count',kind+'|1');await click('survey-confirm');}
  await expect(shift).toHaveAttribute('data-phase','delivery');
  if(id==='shield-stillage'){
   // Its own lorry and the site forklift are real models from the first frame, with no stand-in to hide.
   await expect.poll(async()=>{const s=await read();return [s.phase,s.truck,s.machine];},{timeout:30000}).toEqual(['delivery',[binding.truckCode],['F25']]);
   const arrival=await capture(id+'-arrival');expect(arrival.carrier).toContain('steelshield-transport-stillage');expect(arrival.payload).toEqual(job.slots.map(s=>LOGISTICS_MODELS[s.kind]).sort());
  }else{
  await expect.poll(async()=>{const s=await read();return [s.phase,s.truck?.status,s.machine?.status,s.truck?.visibleModels,s.machine?.visibleModels];},{timeout:30000}).toEqual(['delivery','glb','glb',[binding.truckCode],['F25']]);
  const arrival=await capture(id+'-arrival');expect(arrival.truck.assetId).toBe(binding.truckAsset);expect(arrival.machine.assetId).toBe(binding.machineAsset);expect(arrival.truck.hiddenProcedural).toBeGreaterThan(0);expect(arrival.machine.hiddenProcedural).toBeGreaterThan(0);
  if(job.mode==='arena'){expect(arrival.carrier).toContain('pit-dolly-empty');expect(arrival.payload).toEqual(Array(foldedCargo(job).length).fill('pit-folded'));}
  }
  if(job.survey){await shift.locator('[data-bl=exit]').tap();continue;}
  await click('delivery',job.truck);await expect(shift).toHaveAttribute('data-phase',gateCargo(job).length?'gate-delivery':'pair');await capture(id+'-unloaded');
  if(gateCargo(job).length)await click('gate-transport');await click('pair','2');const first=job.slots[0];await click('select',first.kind);for(let i=0;i<first.turn;i++)await click('rotate');await click('fit',first.id);await click('bolt',job.mode==='arena'?'1':job.mode==='queue'?'0':undefined);await expect(shift).toHaveAttribute('data-installed','1');await expect.poll(async()=>(await read()).installed,{timeout:30000}).toEqual([LOGISTICS_MODELS[first.kind]]);
  const fitted=await capture(id+'-first-installed');if(job.mode==='arena')expect(fitted.payload).toEqual(Array(foldedCargo(job).length-1).fill('pit-folded'));if(id==='shield-stillage')expect(fitted.payload).toEqual(job.slots.slice(1).map(s=>LOGISTICS_MODELS[s.kind]).sort());
  await shift.locator('[data-bl=exit]').tap();
 }
 expect(errors).toEqual([]);expect(http).toEqual([]);writeFileSync(info.outputPath('native-fleet-port-proof.json'),JSON.stringify({fixture:'normal Workshop menu with explicit prerequisite fixture only; native taps/default motion, Chromium 844×390; read-only actual attached visible mesh audit',trace,errors,http},null,2));
});
