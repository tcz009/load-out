import {expect,test} from '@playwright/test';
import {pickView} from './ws-views';
import {openWorkshopJob,prepareBasePedStock} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {SITE_KEY,initialSite} from '../../src/barrier/working-site-plan';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';

test('main working-site crew carries actual delivered barrier stock under the solid-surface rule',async({page},info)=>{
 test.setTimeout(180000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const s=initialSite();s.loads[0]='delivered';s.loads[1]='delivered';s.position={x:-31,z:28};s.helper.position={x:-26,z:27};
 await page.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state:s});
 await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-bch=working-site]').click();const root=page.locator('.ws-shift');
 await expect(root).toHaveAttribute('data-pedestrian-rule','solid-surfaces',{timeout:60000});await expect(root).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect.poll(async()=>Number(await root.getAttribute('data-fitted')),{timeout:120000}).toBeGreaterThan(2);
 await expect.poll(async()=>Number(await root.getAttribute('data-pedestrian-samples'))).toBeGreaterThan(100);
 await expect(root).toHaveAttribute('data-pedestrian-violations','0');await expect(root).toHaveAttribute('data-public-count','0');
 console.log('crew-navigation',await root.getAttribute('data-pedestrian-samples'),await root.getAttribute('data-pedestrian-detours'),await root.getAttribute('data-pedestrian-recoveries'));
 await pickView(root,'crewcam');await page.screenshot({path:info.outputPath('actual-crew-routed.png')});
});

test('compact ped and logistics crew use the common solid-surface rule without preventing stock work',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await seedBarrierPrerequisites(page,'surge-stillage');await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');
 const hub=page.locator('.bc-hub');
 await hub.locator('.bc-hub-grid button[data-job=ped]').click();const compact=hub.locator('.bc-shift');await prepareBasePedStock(compact);
 for(let n=1;n<=4;n++){await compact.getByRole('button',{name:'Pick up barrier',exact:true}).click();await compact.getByRole('button',{name:'Hook it on',exact:true}).click();await expect(compact).toHaveAttribute('data-placed',String(n));}
 await expect(compact).toHaveAttribute('data-phase','open');await expect(compact).toHaveAttribute('data-pedestrian-rule','solid-surfaces');await expect(compact).toHaveAttribute('data-pedestrian-violations','0');await expect.poll(async()=>Number(await compact.getAttribute('data-pedestrian-samples'))).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('ped-rule-show.png')});await compact.getByRole('button',{name:'Back to shifts'}).click();
 // Pit Team now has a different dedicated manual overlay; test the regular logistics solver.
 const job=LOGISTICS_JOBS.find(j=>j.id==='surge-stillage')!;await hub.locator('[data-logistics-job="'+job.id+'"]').click();const logistics=hub.locator('.bl-shift');
 const action=(key:string,value?:string)=>logistics.locator('.bl-console [data-bl='+key+']'+(value?'[data-value="'+value+'"]':''));
 await action('delivery',job.truck).click();await expect(logistics).toHaveAttribute('data-busy','false',{timeout:30000});await action('pair','2').click();
 for(const slot of job.slots.slice(0,3)){await action('select',slot.kind).click();if(slot.turn)await action('rotate').click();await action('fit',slot.id).click();await expect(logistics).toHaveAttribute('data-busy','false',{timeout:30000});await action('bolt').click();}
 await expect(logistics).toHaveAttribute('data-installed','3');await expect(logistics).toHaveAttribute('data-pedestrian-rule','solid-surfaces');await expect(logistics).toHaveAttribute('data-pedestrian-violations','0');await expect.poll(async()=>Number(await logistics.getAttribute('data-pedestrian-samples'))).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('logistics-rule-three-fitted.png')});
});
