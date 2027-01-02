import {expect,test} from '@playwright/test';
import {boot,crewButtonsOut,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
/** With everything really moving (the job specs switch movement off): the forklift
 * between its parking place, the lorry and both carriers, and the two banksmen. */
const SIZES=[['upright',390,844],['sideways',844,390]] as const;
test('Emergency Vehicle Access: the crew bring both carriers in, on a phone either way up',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,width,height] of SIZES){
  await page.setViewportSize({width,height});await seedBarrierPrerequisites(page,'arena-mega-exit');await boot(page);await page.evaluate(()=>localStorage.removeItem('loadout.barrier-logistics.v1.arena-mega-exit'));
  await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="arena-mega-exit"]').click();const s=page.locator('.bl-shift');await expect(s).toHaveAttribute('data-fleet-ready','true',{timeout:60000});
  await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-turn','whole');
  let shot=0;for(const phase of ['gate-delivery','pair','build'])for(const wait of phase==='build'?[500]:[3000,5000]){await expect(s).toHaveAttribute('data-phase',new RegExp(phase==='gate-delivery'?'gate-delivery':phase==='pair'?'pair|build':'build'),{timeout:120000});await page.waitForTimeout(wait);await info.attach(['mega',name,String(++shot),phase].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});}
  await crewButtonsOut(page);await page.goto('/');
 }
 expect(errors).toEqual([]);
});
test('Station to Stadium: the banksman walks to the mark, on a phone either way up',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,width,height] of SIZES){
  await page.setViewportSize({width,height});await boot(page);await page.evaluate(()=>localStorage.removeItem('loadout.stadium-exterior.v1'));await openWorkshopJob(page,'open-stadium-exterior');const s=page.locator('.stadium-exterior');await expect(s).toHaveAttribute('data-crew','true',{timeout:60000});
  await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-turn','whole');
  for(const [k,wait] of [3000,9000,15000].entries()){await page.waitForTimeout(wait);await info.attach(['station',name,String(k+1)].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});}
  await crewButtonsOut(page);await page.goto('/');
 }
 expect(errors).toEqual([]);
});
test('Stadium Pyro: the crew walk the units out, on a phone either way up',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,width,height] of SIZES){
  await page.setViewportSize({width,height});await boot(page);await page.evaluate(()=>localStorage.removeItem('loadout-stadium-pyro-v1'));await openWorkshopJob(page,'open-stadium-pyro');const s=page.locator('.sp-job');await expect(s).toHaveAttribute('data-ready','true',{timeout:60000});
  await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-turn','whole');
  for(const [k,wait] of [12000,20000,20000].entries()){await page.waitForTimeout(wait);await info.attach(['pyro',name,String(k+1)].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});}
  await crewButtonsOut(page);await page.goto('/');
 }
 expect(errors).toEqual([]);
});
test('Festival drawing: both carriers in and the first sections up, on a phone either way up',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,width,height] of SIZES){
  await page.setViewportSize({width,height});await seedBarrierPrerequisites(page,'festival-drawing-pit');await boot(page);await page.evaluate(()=>localStorage.removeItem('loadout.barrier-logistics.v1.festival-drawing-pit'));
  await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="festival-drawing-pit"]').click();const s=page.locator('.bl-shift');await expect(s).toHaveAttribute('data-fleet-ready','true',{timeout:60000});const snap=async(shot:string)=>info.attach(['festival',name,shot].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});
  await snap('1-drawing');await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-turn','whole');
  for(const [k,phase,wait] of [['2-main','gate-delivery',4000],['3-pair','pair|build',500],['4-build','build',1000],['5-carry','build',12000]] as const){await expect(s).toHaveAttribute('data-phase',new RegExp('^('+phase+')$'),{timeout:120000});await page.waitForTimeout(wait);await snap(k);}
  await crewButtonsOut(page);await page.goto('/');
 }
 expect(errors).toEqual([]);
});
test('NYE Riverside: the crew walk the kit out, on a phone either way up',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,width,height] of SIZES){
  await page.setViewportSize({width,height});await boot(page);await page.evaluate(()=>localStorage.removeItem('loadout-nye-riverside-v1'));await openWorkshopJob(page,'open-nye-riverside');const s=page.locator('.rv-job');await expect(s).toHaveAttribute('data-ready','true',{timeout:60000});
  await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-turn','whole');
  for(const [k,wait] of [10000,25000,30000].entries()){await page.waitForTimeout(wait);await info.attach(['riverside',name,String(k+1)].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});}
  await crewButtonsOut(page);await page.goto('/');
 }
 expect(errors).toEqual([]);
});
