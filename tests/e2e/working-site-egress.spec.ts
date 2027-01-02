import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK,STAGE_PED_SECTIONS} from '../../src/barrier/stage-ped-plan';
import {pickView} from './ws-views';
import {test,expect} from '@playwright/test';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,TRUCK_DOCK,initialSite} from '../../src/barrier/working-site-plan';
import {FESTIVAL_ADMISSION_SECS,FESTIVAL_GUESTS,FESTIVAL_PIT_GUESTS,FESTIVAL_GENERAL_GUESTS,FESTIVAL_OUT,FESTIVAL_RIGID_ROUTE} from '../../src/barrier/working-site-visuals';

test('Main Mojo guests use signed OUT and walk beyond the outer field before cleaning and plant',async({page},info)=>{
 test.setTimeout(900000);await page.setViewportSize({width:844,height:390});await page.emulateMedia({reducedMotion:'no-preference'});
 const state=initialSite();state.phase='show';state.handover=true;state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedStack='site';state.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id);state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);
 state.loads=SITE_LOADS.map(()=> 'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const s=page.locator('.ws-shift'),action=(name:string)=>s.locator(`[data-ws="${name}"]`);
 await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect(s).toHaveAttribute('data-public-entrances','IN,OUT');
 await expect(s).toHaveAttribute('data-phase','show');
 // Confirmed slow-renderer admission envelope: 180s reached 31.72/33.2513s,
 // with all 216 visible, 144 pit and 66/72 outer settled. Wait for every guest.
 await expect.poll(async()=>Number(await s.getAttribute('data-show-elapsed')),{timeout:300000}).toBeGreaterThanOrEqual(FESTIVAL_ADMISSION_SECS);
 await expect(s).toHaveAttribute('data-public-count',String(FESTIVAL_GUESTS));
 await expect(s).toHaveAttribute('data-public-pit',String(FESTIVAL_PIT_GUESTS));await expect(s).toHaveAttribute('data-public-general',String(FESTIVAL_GENERAL_GUESTS));
 await action('crewcam').click();await page.waitForTimeout(900);await page.screenshot({path:info.outputPath('pit-and-outer-general-viewing.png')});
 // Capture actual frame telemetry in the page, before starting egress.
 // Remote polling and screenshots can take many seconds in software-rendered
 // CI; these short-lived positions legitimately vanish after everyone leaves.
 type Sample={phase:string;state:string;elapsed:number;count:number;outside:number;furthest:number;cleaners:number;fitted:number;driving:string;helperDriving:string};
 type EgressWindow=Window&{egressProof?:{samples:Sample[];observer:MutationObserver}};
 await s.evaluate(root=>{
  const samples:Sample[]=[];
  const capture=()=>{
   const d=(root as HTMLElement).dataset;if(!d.egressState||d.egressState==='idle')return;
   const sample:Sample={phase:d.phase??'',state:d.egressState,elapsed:Number(d.egressElapsed??0),count:Number(d.publicCount),outside:Number(d.publicOutside),furthest:Number(d.publicFurthestX),cleaners:Number(d.cleanersSweeping??0),fitted:Number(d.fitted),driving:d.driving??'',helperDriving:d.helperDriving??''};
   const last=samples.at(-1);
   if(!last||Object.keys(sample).some(k=>sample[k as keyof Sample]!==last[k as keyof Sample]))samples.push(sample);
  };
  const observer=new MutationObserver(capture);observer.observe(root,{attributes:true,attributeFilter:['data-phase','data-egress-state','data-egress-elapsed','data-public-count','data-public-outside','data-public-furthest-x','data-cleaners-sweeping','data-fitted','data-driving','data-helper-driving']});
  (window as EgressWindow).egressProof={samples,observer};
 });
 const started=Date.now();await action('strike').click();
 // In the actual slow Chromium trace, 180.016 wall seconds reached only
 // 28.33 simulated seconds: public=0, cleaners=10, all 36 Peds still
 // installed, lamps lit, both plant parked. Reserve the complete normal-
 // motion sweep plus the new physical Ped recovery without skipping checks.
 await expect(s).toHaveAttribute('data-phase','strike',{timeout:600000});
 await expect(s).toHaveAttribute('data-public-count','0');await expect(s).toHaveAttribute('data-egress-state','clear');
 const samples=await page.evaluate(()=>{const proof=(window as EgressWindow).egressProof!;proof.observer.disconnect();return proof.samples;});
 await info.attach('observed-egress-frames.json',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
 const clearing=samples.filter(f=>f.state==='clearing'),sweeping=samples.filter(f=>f.state==='sweeping');
 const field=clearing.find(f=>f.furthest>24&&f.count>0);
 const outside=clearing.find(f=>f.outside>8&&f.furthest>FESTIVAL_OUT.x+8&&f.count>0);
 expect(field,'actual audience crossing the full field').toBeDefined();
 expect(outside,'actual rendered audience beyond the OUT entrance and exterior walkway').toBeDefined();
 expect(clearing[0]?.count).toBe(FESTIVAL_GUESTS);
 expect(clearing.length).toBeGreaterThan(1);
 for(const f of clearing){expect(f.phase).toBe('show');expect(f.cleaners).toBe(0);expect(f.fitted).toBe(93);expect(f.driving).toBe('false');expect(f.helperDriving).toBe('false');}
 const clean=sweeping.find(f=>f.count===0&&f.cleaners===10);
 expect(clean,'ten actual cleaners sweep only once the audience is gone').toBeDefined();
 // Allow only the DOM's within-frame bookkeeping boundary; every sample
 // that shows cleaners actually active must have no public and no plant.
 for(const f of sweeping){if(f.cleaners!==0){expect(f.cleaners).toBe(10);expect(f.count).toBe(0);}expect(f.phase).toBe('show');expect(f.fitted).toBe(93);expect(f.driving).toBe('false');expect(f.helperDriving).toBe('false');}
 const clear=samples.find(f=>f.state==='clear'&&f.phase==='strike');
 expect(clear,'strike is released only after clearing and sweeping').toBeDefined();
 expect(clear!.count).toBe(0);expect(clear!.cleaners).toBe(0);
 expect(samples.indexOf(field!)).toBeLessThanOrEqual(samples.indexOf(outside!));
 expect(samples.indexOf(outside!)).toBeLessThan(samples.indexOf(clean!));
 expect(samples.indexOf(clean!)).toBeLessThan(samples.indexOf(clear!));
 console.log('Actual crowd crossed OUT',outside,'then cleared',clean!.elapsed,'sim seconds,',Math.round((Date.now()-started)/1000),'wall seconds');
 await page.screenshot({path:info.outputPath('post-clear-strike.png')});
});

test('Main Mojo final rigid travels on the clear north road beyond perimeter',async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width:844,height:390});await page.emulateMedia({reducedMotion:'no-preference'});
 const state=initialSite();state.phase='strike';state.handover=true;state.cableProgress=.06;state.fitted=[];
 state.loads=SITE_LOADS.map(()=> 'returned');state.yardOrder=SITE_LOADS.map((_,i)=>i);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.position={...TRUCK_DOCK.center};state.heading=TRUCK_DOCK.heading;state.carried=SITE_LOADS.length-1;state.loads[state.carried]='out-forks';
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const s=page.locator('.ws-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect(s.locator('[data-ws=drop]')).toBeEnabled({timeout:60000});await pickView(s,'crewcam');await s.locator('[data-ws=drop]').click();
 await expect(s).toHaveAttribute('data-truck-state','leaving',{timeout:60000});
 await expect.poll(async()=>Number(await s.getAttribute('data-truck-world-z')),{timeout:60000}).toBeLessThan(-36);
 await page.screenshot({path:info.outputPath('rigid-clear-north-treeline.png')});
 await expect(s).toHaveAttribute('data-truck-state','away',{timeout:60000});
 await expect.poll(async()=>Number(await s.getAttribute('data-truck-world-z'))).toBe(FESTIVAL_RIGID_ROUTE.farZ);
 await expect(s).toHaveAttribute('data-phase','complete');
});
