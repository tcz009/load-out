import {expect,test} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {BARRIER_FAMILIES,barrierKey} from '../../src/barrier/barrier-progression';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';
import {ARTIC_JOBS} from '../../src/barrier/artic-unload-state';
import {CAPSTONE_FAMILIES,CAPSTONE_KEY,CAPSTONE_SITE_KEY,FINAL_MOJO_KEY} from '../../src/barrier/capstone-plan';
import {initialSite} from '../../src/barrier/working-site-plan';
test('Big Job Met and Heras game crews are solo through setup and return',async({page},info)=>{
 // Run 132 software WebGL completed every setup batch and reached the
 // Ped handover before the five-minute cumulative timer expired on exit/
 // reload. Reserve enough time for the second real menu entry and every
 // return; the existing per-batch and rendered-state deadlines stay strict.
 test.setTimeout(720000);await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:844,height:390});
 // The first Heras and Met batch in each direction is normal-motion;
 // repeated batches use the supported reduced-motion accessibility path so
 // the fixture remains focused on these representative solo carries.
 const install=[4,0,0,0,0],site=initialSite();
 await page.addInitScript(({compact,logistics,artic,final,cap,siteKey,site,installed})=>{
  localStorage.setItem('loadout.barrier-shifts.v1',JSON.stringify(compact));for(const id of logistics)localStorage.setItem('loadout.barrier-logistics.v1.'+id+'.complete','true');for(const id of artic)localStorage.setItem('loadout.artic-unload.v1.'+id+'.complete','true');localStorage.setItem(final,'true');
  if(!localStorage.getItem(cap))localStorage.setItem(cap,JSON.stringify({phase:'setup',installed,step:'delivery',mistakes:0}));
  if(!localStorage.getItem(siteKey))localStorage.setItem(siteKey,JSON.stringify(site));
 },{compact:BARRIER_FAMILIES.flatMap(f=>([1,2,3] as const).map(n=>barrierKey(f,n))),logistics:LOGISTICS_JOBS.map(j=>j.id),artic:ARTIC_JOBS.map(j=>j.id),final:FINAL_MOJO_KEY,cap:CAPSTONE_KEY,siteKey:CAPSTONE_SITE_KEY,site,installed:install});
 await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),s=page.locator('.ws-shift');await hub.locator('[data-bch=full-festival]').click();await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 const action=(a:string,v?:string)=>s.locator('[data-cap="'+a+'"]'+(v===undefined?'':'[data-value="'+v+'"]'));
 for(const i of [1,2,3]){
  const f=CAPSTONE_FAMILIES[i];await expect(s).toHaveAttribute('data-capstone-family',f.id);await action('delivery',f.zone).click();
  if(i!==2){await action('crew','2').click();await expect(s.locator('[data-ws-note]')).toContainText('Match the crew');await expect(s).toHaveAttribute('data-capstone-step','crew');}
  await action('crew','1').click();await expect(s).toHaveAttribute('data-capstone-step','fit');
  for(let j=0;j<f.batches;j++){await page.emulateMedia({reducedMotion:i!==2&&j===0?'no-preference':'reduce'});await action('fit').click();if(i!==2&&j===0){await expect.poll(async()=>Number((await s.getAttribute('data-capstone-visible'))!.split(',')[i]),{timeout:30000}).toBeGreaterThan(0);await page.screenshot({path:info.outputPath(f.id+'-big-job-solo-build.png')});}
   await expect(s).toHaveAttribute('data-capstone-busy','false',{timeout:30000});}
  await action('inspect','yes').click();
 }
 await expect(s).toHaveAttribute('data-capstone-family','ped');await s.locator('[data-ws=exit]').click();
 const returned=initialSite();returned.phase='complete';returned.loads=returned.loads.map(()=> 'returned');returned.handover=true;
 await page.evaluate(({key,siteKey,site})=>{localStorage.setItem(key,JSON.stringify({phase:'getout',installed:[4,3,3,3,0],step:'collect',mistakes:0}));localStorage.setItem(siteKey,JSON.stringify(site));},{key:CAPSTONE_KEY,siteKey:CAPSTONE_SITE_KEY,site:returned});
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await hub.locator('[data-bch=full-festival]').click();await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 for(const i of [3,2,1]){const f=CAPSTONE_FAMILIES[i];await expect(s).toHaveAttribute('data-capstone-family',f.id);for(let j=f.batches;j>0;j--){await page.emulateMedia({reducedMotion:i!==2&&j===f.batches?'no-preference':'reduce'});await action('collect').click();if(i!==2&&j===f.batches){await expect.poll(async()=>Number((await s.getAttribute('data-capstone-visible'))!.split(',')[i]),{timeout:30000}).toBeLessThan(9);await page.screenshot({path:info.outputPath(f.id+'-big-job-solo-return.png')});}await expect(s).toHaveAttribute('data-capstone-busy','false',{timeout:30000});}}
 await expect(s).toHaveAttribute('data-capstone-family','shield');await expect(s).toHaveAttribute('data-capstone-installed','4,0,0,0,0');await expect(s).toHaveAttribute('data-public-count','0');
});
