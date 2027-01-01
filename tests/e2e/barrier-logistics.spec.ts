import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';

test('Mojo and SteelShield use real delivery, paired build, matching plan, inspection, strike and saved state',async({page},info)=>{
 // Two complete model-heavy shifts (the Pit Team is played in pit-team.spec; every delivery, pair, fit,
 // bolt, return and dispatch) plus a cold reopen exceed 180s on CI WebKit.
 // Keep each individual assertion bounded; allow the full real sequence 300s.
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
 // Seed completed earlier shifts for this focused delivery/build regression.
 // This one checks the choices; steelshield-delivery.spec has the player at the wheel.
 await page.addInitScript(()=>localStorage.setItem('loadout.steelshield.hands.v1','watch'));
 await seedBarrierPrerequisites(page,'surge-stillage','shield-stillage');await boot(page);await openWorkshopJob(page,'open-barrier-shift');
 const hub=page.locator('.bc-hub'),shift=hub.locator('.bl-shift');
 const action=(key:string,value?:string)=>shift.locator('.bl-console [data-bl='+key+']'+(value?'[data-value="'+value+'"]':''));
 const settled=async()=>await expect(shift).toHaveAttribute('data-busy','false',{timeout:20000});
 for(const job of LOGISTICS_JOBS.filter(j=>!j.mode&&j.id!=='pit-stillage')){
  await hub.locator('[data-logistics-job="'+job.id+'"]').click();await expect(shift).toHaveAttribute('data-phase','delivery',{timeout:60000});
  await action('delivery',job.truck==='Rigid'?'Artic':'Rigid').click();await expect(shift.locator('.bl-brief')).toContainText('wrong delivery');
  await action('delivery',job.truck).click();await settled();
  await action('pair','1').click();await expect(shift.locator('.bl-brief')).toContainText('This takes two');
  await action('pair','2').click();await expect(shift).toHaveAttribute('data-rendered','true');await page.waitForTimeout(200);await page.screenshot({path:info.outputPath(job.id+'-delivery.png')});
  for(const s of job.slots){
   await action('select',s.kind).click();
   if(s.turn)await action('rotate').click();
   await action('fit',s.id).click();await settled();await action('bolt').click();
  }
  await expect(shift).toHaveAttribute('data-phase','collect');await expect(shift).toHaveAttribute('data-installed',String(job.slots.length));
  await action('collect').click();await settled();await action('inspect','yes').click();await expect(shift).toHaveAttribute('data-phase','show');await expect(shift).toHaveAttribute('data-rendered','true');await page.waitForTimeout(200);await page.screenshot({path:info.outputPath(job.id+'-show.png')});
  await action('close').click();await action('return-rack').click();await settled();
  for(const s of [...job.slots].reverse()){await action('unbolt',s.id).click();await action('return').click();await settled();}
  await action('dispatch').click();await settled();await expect(shift).toHaveAttribute('data-phase','complete');await expect(shift).toHaveAttribute('data-rendered','true');await page.waitForTimeout(200);await page.screenshot({path:info.outputPath(job.id+'-complete.png')});await shift.locator('[data-bl=exit]').click();await expect(hub.locator('[data-logistics-job="'+job.id+'"]')).toContainText('COMPLETE');
 }
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90_000});await expect(page.locator('#screen-home')).toBeVisible();await openWorkshopJob(page,'open-barrier-shift');await hub.locator('[data-logistics-job="shield-stillage"]').click();await expect(shift).toHaveAttribute('data-phase','complete',{timeout:60000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
