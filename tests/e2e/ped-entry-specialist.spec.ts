import {test,expect} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {PED_ENTRY_DRAWING,PED_ENTRY_ID,PED_ENTRY_KEY} from '../../src/barrier/ped-entry-plan';
import {BARRIER_PROGRESS_KEY,BARRIER_FAMILIES,barrierKey} from '../../src/barrier/barrier-progression';
import {LOGISTICS_JOBS,LOGISTICS_SAVE} from '../../src/barrier/logistics-plan';
import {ARTIC_JOBS} from '../../src/barrier/artic-unload-state';
import {FINAL_MOJO_KEY} from '../../src/barrier/capstone-plan';
const pedProgress=['ped','ped-2','ped-3'];
test('normal Ped Crew entry specialist actually builds two gates, admits guests and returns every piece',async({page},info)=>{
 test.setTimeout(1200000);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(({key,progress})=>localStorage.setItem(key,JSON.stringify(progress)),{key:BARRIER_PROGRESS_KEY,progress:pedProgress});
 const look=async(name:string)=>{await info.attach(name,{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});};
 await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),card=hub.locator('[data-ped-specialist="'+PED_ENTRY_ID+'"]');
 await expect(hub.locator('[data-career-tier]')).toHaveCount(31);await expect(card).toBeEnabled();await card.click();
 const s=page.locator('.pe-shift'),btn=(id:string)=>s.locator('[data-pe="'+id+'"]');
 await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(s).toHaveAttribute('data-gate-art','articulated-lineup');await expect(s.getByText('2 CREW · PUBLIC ENTRY')).toBeVisible();
 await btn('delivery').click();await expect(s).toHaveAttribute('data-phase','build',{timeout:45000});await page.screenshot({path:info.outputPath('delivered-nine-peds-two-gates.png')});
 for(const [i,p] of PED_ENTRY_DRAWING.entries()){
  await expect(s).toHaveAttribute('data-plan-bay',p.id);await btn('pick').click();
  if(i===0){await btn('bay').filter({hasText:'Access route'}).click();await btn('fit').click();await expect(s.locator('.bc-challenge-message')).toContainText('marked drawing bay');}
  await btn('turn').click();
  if(i===1){const view=s.locator('.bc-view');const x=Number(await view.getAttribute('data-target-x')),y=Number(await view.getAttribute('data-target-y'));await view.locator('canvas').click({position:{x,y}});}
  else{await btn('bay').filter({hasText:'Marked bay'}).click();await btn('fit').click();}
  if(i===9)for(let n=1;n<=7;n++){await page.waitForTimeout(4200);await look('gate going together '+n);}
  if(i===0||i===4||i===8)for(const [n,at] of [3,6,9].entries()){await page.waitForTimeout(n?2400:3200);await look(p.id+' carried '+at);}
  await expect(s).toHaveAttribute('data-placed',String(i+1),{timeout:150000});await expect(s).toHaveAttribute('data-pedestrian-violations','0');
 }
 await expect(s).toHaveAttribute('data-phase','inspect');await btn('inspect').filter({hasText:'Fill the open route'}).click();await expect(s.locator('.bc-challenge-message')).toContainText('gate mouths');await btn('inspect').filter({hasText:'Both gate mouths clear'}).click();
 await expect(s).toHaveAttribute('data-lane-counts','0,0');await expect(s).toHaveAttribute('data-guest-visible','6',{timeout:45000});await page.screenshot({path:info.outputPath('two-complete-lineup-gates.png')});await look('queue at the gates');
 await btn('camera').click();await look('gates close');await s.locator('[data-pe="open"][data-lane="0"]').click();await expect(s).toHaveAttribute('data-lane-counts','3,0',{timeout:120000});await expect(s).toHaveAttribute('data-gate-open','true,false');await expect(s).toHaveAttribute('data-pedestrian-violations','0');await page.screenshot({path:info.outputPath('steward-opens-gate-a.png')});
 await s.locator('[data-pe="close"][data-lane="0"]').click();await s.locator('[data-pe="open"][data-lane="1"]').click();await expect(s).toHaveAttribute('data-lane-counts','3,3',{timeout:120000});await expect(s).toHaveAttribute('data-guest-visible','0');
 await s.locator('[data-pe="close"][data-lane="1"]').click();await expect(btn('begin-strike')).toBeEnabled({timeout:45000});await btn('begin-strike').click();await expect(s).toHaveAttribute('data-phase','strike');
 await btn('camera').click();await btn('return').filter({hasText:'Leave in route'}).click();await expect(s.locator('.bc-challenge-message')).toContainText('marked piece');
 for(const [i,p] of [...PED_ENTRY_DRAWING].reverse().entries()){await s.locator('[data-pe="return"][data-id="'+p.id+'"]').click();if(i===0||i===3){if(i===3)await page.setViewportSize({width:844,height:390});for(const n of [1,2,3]){await page.waitForTimeout(2600);await look('home '+p.id+' '+n);}if(i===3)await page.setViewportSize({width:390,height:844});}await expect(s).toHaveAttribute('data-returned',String(i+1),{timeout:150000});await expect(s).toHaveAttribute('data-pedestrian-violations','0');}
 await expect(s).toHaveAttribute('data-phase','complete');await page.screenshot({path:info.outputPath('all-eleven-returned.png')});
 expect(await page.evaluate(k=>localStorage.getItem(k),PED_ENTRY_KEY)).toBe('complete');expect(await page.evaluate(k=>localStorage.getItem(k),BARRIER_PROGRESS_KEY)).toBe(JSON.stringify(pedProgress));
 await btn('exit').click();await expect(card).toContainText('COMPLETE');await card.click();await expect(s).toHaveAttribute('data-phase','delivery',{timeout:60000});
});
test('optional specialist never re-locks an existing complete career lead-in',async({page})=>{
 test.setTimeout(90000);await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),card=hub.locator('[data-ped-specialist="'+PED_ENTRY_ID+'"]');await expect(card).toBeDisabled();
 const progress=BARRIER_FAMILIES.flatMap(f=>([1,2,3] as const).map(l=>barrierKey(f,l)));
 await page.evaluate(({p,b,l,art,m})=>{localStorage.setItem(b,JSON.stringify(p));for(const k of l)localStorage.setItem(k,'true');for(const k of art)localStorage.setItem(k,'true');localStorage.setItem(m,'true');},{p:progress,b:BARRIER_PROGRESS_KEY,l:LOGISTICS_JOBS.map(j=>LOGISTICS_SAVE+'.'+j.id+'.complete'),art:ARTIC_JOBS.map(j=>'loadout.artic-unload.v1.'+j.id+'.complete'),m:FINAL_MOJO_KEY});
 await page.reload();await openWorkshopJob(page,'open-barrier-shift');await expect(hub.locator('[data-career-tier]')).toHaveCount(31);await expect(hub.locator('[data-bch="full-festival"]')).toBeEnabled();await expect(card).toBeEnabled();await expect(card).not.toContainText('✓ COMPLETE');
});
