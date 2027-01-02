import {expect,test} from '@playwright/test';
import {pickView} from './ws-views';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,initialSite} from '../../src/barrier/working-site-plan';
import {STAGE_PED_SECTIONS,SHOW_PRIMARY_PARK,SHOW_HELPER_PARK} from '../../src/barrier/stage-ped-plan';
import {FESTIVAL_ADMISSION_SECS} from '../../src/barrier/working-site-visuals';
test('five people take the Ped line down as the crowd leaves and the forklifts go as the roads open',async({page},info)=>{
 test.setTimeout(900000);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 const state=initialSite();state.phase='show';state.handover=true;state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);state.loads=SITE_LOADS.map(()=>'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id);state.stagePedStack='site';state.stageEgress={start:FESTIVAL_ADMISSION_SECS+10,elapsed:0};
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));type Row={phase:string;people:number;left:number;carrying:number;moving:boolean;elapsed:number};const rows:Row[]=[];(window as unknown as {pedRows:Row[]}).pedRows=rows;
  new MutationObserver(()=>{const d=(document.querySelector('.ws-shift') as HTMLElement|null)?.dataset;if(!d?.stagePedWorkers)return;const row={phase:d.phase??'',people:Number(d.publicCount),left:Number(d.stagePedInstalled),carrying:(d.stagePedWorkers.match(/"gripped":true/g)??[]).length,moving:d.driving==='true'||d.helperDriving==='true',elapsed:Number(d.egressElapsed??0)};if(JSON.stringify(rows.at(-1))!==JSON.stringify(row))rows.push(row);}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','data-public-count','data-stage-ped-installed','data-stage-ped-workers','data-driving','data-helper-driving']});},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const s=page.locator('.ws-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await s.locator('[data-ws=auto]').click();await pickView(s,'crewcam');
 await expect.poll(async()=>(await s.getAttribute('data-stage-ped-workers')??'').match(/"gripped":true/g)?.length??0,{timeout:180000,intervals:[60]}).toBeGreaterThanOrEqual(3);
 await page.screenshot({path:info.outputPath('five-on-the-ped-pick-up.png')});
 await expect(s).toHaveAttribute('data-phase','strike',{timeout:400000});await pickView(s,'crewcam');
 await expect.poll(async()=>await s.getAttribute('data-driving')==='true'||await s.getAttribute('data-helper-driving')==='true',{timeout:60000,intervals:[60]}).toBe(true);
 await page.screenshot({path:info.outputPath('forklift-away-as-roads-open.png')});
 const rows=await page.evaluate(()=>(window as unknown as {pedRows:{phase:string;people:number;left:number;carrying:number;moving:boolean}[]}).pedRows);
 expect(rows.some(r=>r.people>0&&r.left<36),'some sections stacked before the last guest has gone').toBe(true);
 expect(Math.max(...rows.map(r=>r.carrying))).toBeGreaterThanOrEqual(4);
 expect(rows.some(r=>r.people>0&&r.moving),'no machine moves among the public').toBe(false);
 await expect(s).toHaveAttribute('data-stage-ped-installed','0',{timeout:400000});await expect(s).toHaveAttribute('data-pedestrian-violations','0');
});
test('by hand: a stillage is not set down on a barrier that still stands; back off, the crew take it out, drive in again',async({page},info)=>{
 test.setTimeout(300000);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 // The player has come into the first bay a little crooked, forks over barrier 16.
 const state=initialSite();state.phase='strike';state.handover=true;state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);state.loads=SITE_LOADS.map((_,i)=>i?'yard':'return-forks');state.yardOrder=SITE_LOADS.map((_,i)=>i).slice(1);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.carried=0;state.position={x:-20.6,z:-13.4};state.heading=Math.PI/2+.3;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedInstalled=[16];state.stagePedStack='site';
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const s=page.locator('.ws-shift'),x=async()=>Number(await s.getAttribute('data-x')),drop=s.locator('[data-ws=drop]');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await s.locator('[data-ws=helper]').click();
 await expect(drop).toBeEnabled();await drop.click();await expect(s).toContainText('Back off a little. The Ped crew need room to take out the barrier here.');await page.screenshot({path:info.outputPath('barrier-under-the-bay.png')});
 await expect(s).toHaveAttribute('data-carried','0');await expect(s).toHaveAttribute('data-stage-ped-installed','1');
 await page.keyboard.down('s');try{await expect.poll(x,{timeout:30000,intervals:[50]}).toBeLessThan(-23);}finally{await page.keyboard.up('s');}
 await expect(s).toHaveAttribute('data-stage-ped-installed','0',{timeout:90000});await page.screenshot({path:info.outputPath('barrier-taken-out.png')});
 await page.keyboard.down('w');try{await expect.poll(x,{timeout:30000,intervals:[30]}).toBeGreaterThan(-20.6);}finally{await page.keyboard.up('w');}
 await expect(drop).toBeEnabled({timeout:15000});await drop.click();await expect(s).toHaveAttribute('data-carried','-1',{timeout:20000});await expect(s).toHaveAttribute('data-auto','false');
});
