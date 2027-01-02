import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK,STAGE_PED_SECTIONS} from '../../src/barrier/stage-ped-plan';
import {pickView} from './ws-views';
import {test,expect,type Page} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {FESTIVAL_GUESTS} from '../../src/barrier/working-site-visuals';
import {TRUCK_ORDER,SITE_LOADS,SITE_SLOTS,SITE_KEY,initialSite} from '../../src/barrier/working-site-plan';
async function start(page:Page){await seedBarrierPrerequisites(page,'working-site');await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-bch=working-site]').click();const shift=page.locator('.ws-shift');await expect(shift).toHaveAttribute('data-machine-art','glb',{timeout:60000});await expect(shift).toHaveAttribute('data-helper-art','glb',{timeout:60000});await expect(shift).toHaveAttribute('data-truck-art','glb',{timeout:60000});await expect(shift).toHaveAttribute('data-rendered','true');await expect(shift).toHaveAttribute('data-production','soundcheck');return shift;}
const button=(page:Page,key:string)=>page.locator(`.ws-shift [data-ws="${key}"]`);
async function go(page:Page,to:'pickup'|'drop'){const shift=page.locator('.ws-shift');if(!await button(page,to).isEnabled()){await button(page,'route').click();await expect(button(page,to)).toBeEnabled({timeout:150000});}await expect(shift).toHaveAttribute('data-driving','false');}
async function job(page:Page,i:number){const shift=page.locator('.ws-shift'),select=shift.locator('[data-ws-select]');await expect.poll(async()=>await select.locator(`option[value="${i}"]`).count(),{timeout:65000}).toBe(1);await select.selectOption(String(i));await go(page,'pickup');await button(page,'pickup').click();await expect(shift).toHaveAttribute('data-carried',String(i),{timeout:15000});await go(page,'drop');await button(page,'drop').click();await expect(shift).toHaveAttribute('data-carried','-1',{timeout:15000});console.log('carrier job',i,await shift.getAttribute('data-loads'),'fitted',await shift.getAttribute('data-fitted'));}

test('working site native rigid truck, telehandler, manual drive and separate crew deliveries',async({page},info)=>{test.setTimeout(480000);await page.emulateMedia({reducedMotion:'no-preference'});const s=await start(page);await page.screenshot({path:info.outputPath('rigid-two-by-two-stack.png')});await pickView(page.locator('.ws-shift'),'crewcam');await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('stage-soundcheck.png')});await pickView(page.locator('.ws-shift'),'crewcam');const initial=Number(await s.getAttribute('data-z'));await page.keyboard.down('w');try{await expect.poll(async()=>Number(await s.getAttribute('data-z')),{timeout:15000}).toBeLessThan(initial-.05);}finally{await page.keyboard.up('w');}await go(page,'pickup');await button(page,'pickup').click();await expect(s).toHaveAttribute('data-carried',String(TRUCK_ORDER[0]),{timeout:60000});await page.screenshot({path:info.outputPath('telehandler-top-dolly.png')});await pickView(page.locator('.ws-shift'),'side');await page.waitForTimeout(450);await page.screenshot({path:info.outputPath('telehandler-side-top-dolly.png')});await go(page,'drop');await page.screenshot({path:info.outputPath('stage-drop-bay.png')});await button(page,'drop').click();await expect(s).toHaveAttribute('data-carried','-1',{timeout:60000});await pickView(page.locator('.ws-shift'),'camera');await page.screenshot({path:info.outputPath('working-site-overview.png')});await button(page,'route').click();await expect(s).toHaveAttribute('data-driving','true');await expect.poll(async()=>Number(await s.getAttribute('data-active-crews')),{timeout:30000}).toBeGreaterThan(0);await expect(s).toHaveAttribute('data-public-count','0');await page.screenshot({path:info.outputPath('crew-build-while-machine-drives.png')});await pickView(page.locator('.ws-shift'),'crewcam');await page.waitForTimeout(600);await page.screenshot({path:info.outputPath('actual-crew-build-close.png')});await expect(button(page,'pickup')).toBeEnabled({timeout:60000});await button(page,'pickup').click();await expect(s).toHaveAttribute('data-carried',String(TRUCK_ORDER[1]),{timeout:60000});await go(page,'drop');await button(page,'drop').click();await expect(s).toHaveAttribute('data-carried','-1',{timeout:60000});await expect.poll(async()=>Number(await s.getAttribute('data-fitted')),{timeout:30000}).toBeGreaterThan(0);await expect(s).toHaveAttribute('data-public-count','0');await page.screenshot({path:info.outputPath('two-zones-delivered.png')});});

test('full working site preserves independent vehicle and stock progress across reload',async({page})=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});const s=await start(page);await button(page,'auto').click();await expect(s).toHaveAttribute('data-auto','true');await expect.poll(async()=>Number(await s.getAttribute('data-fitted')),{timeout:120000}).toBeGreaterThan(3);
 await button(page,'auto').click();const fitted=Number(await s.getAttribute('data-fitted'));await button(page,'exit').click();await page.reload();await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-bch=working-site]').click();await expect(s).toHaveAttribute('data-machine-art','glb',{timeout:60000});await expect.poll(async()=>Number(await s.getAttribute('data-fitted'))).toBeGreaterThanOrEqual(fitted);await expect(s).toHaveAttribute('data-public-count','0');
});

 test('final stage artwork, 2x2 high pickup reach and cable crew smoke',async({page},info)=>{test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});const s=await start(page);await expect(s).toHaveAttribute('data-hardware-tins','3');await expect.poll(()=>page.evaluate(()=>{const footer=document.querySelector('.ws-floor')!,caption=document.querySelector('#gaffer-subtitle')!;return Number.parseFloat(getComputedStyle(caption).bottom)>=footer.getBoundingClientRect().height+6;})).toBe(true);await page.screenshot({path:info.outputPath('final-rigid-stack.png')});await pickView(page.locator('.ws-shift'),'crewcam');await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('final-stage-soundcheck.png')});await pickView(page.locator('.ws-shift'),'crewcam');await go(page,'pickup');await pickView(page.locator('.ws-shift'),'side');await page.emulateMedia({reducedMotion:'no-preference'});await button(page,'pickup').click();await expect(s).toHaveAttribute('data-lifting','true');await page.waitForTimeout(900);await page.screenshot({path:info.outputPath('final-upper-rack-reach.png')});await expect(s).toHaveAttribute('data-carried','0',{timeout:60000});await page.screenshot({path:info.outputPath('final-rack-clear.png')});await page.emulateMedia({reducedMotion:'reduce'});await go(page,'drop');await button(page,'drop').click();await expect(s).toHaveAttribute('data-carried','-1',{timeout:60000});await expect(s).toHaveAttribute('data-public-count','0');await expect(s).toHaveAttribute('data-cable-progress','100',{timeout:15000});await page.screenshot({path:info.outputPath('final-stage-drop.png')});});

test('Full Auto flies camera, permits manual takeover and finishes the actual shift',async({page},info)=>{
 // Fresh complete .37 on software Chromium: 224s to show, 612s whole shift.
 test.setTimeout(1200000);
 await page.emulateMedia({reducedMotion:'reduce'});
 const s=await start(page);
 await expect(s).toHaveAttribute('data-site-staff','4');
 await expect(s).toHaveAttribute('data-site-towers','4');
 await expect(s).toHaveAttribute('data-site-lighting','stowed');
 await expect(s).toHaveAttribute('data-site-scenery','13');
 await expect(s).toHaveAttribute('data-site-signs','8');
 await expect.poll(async()=>Number(await s.getAttribute('data-perimeter-panels'))).toBeGreaterThan(80);
 await button(page,'auto').tap();
 await expect(s).toHaveAttribute('data-auto','true',{timeout:30000});
 await expect(s).toHaveAttribute('data-fly','true');
 await expect(s).toHaveAttribute('data-pace','2');await button(page,'pace').tap();await expect(s).toHaveAttribute('data-pace','4');await button(page,'pace').tap();await expect(s).toHaveAttribute('data-pace','1');
 const pose=await s.getAttribute('data-fly-pose');
 const canvas=s.locator('canvas').first(),box=await canvas.boundingBox();
 if(!box)throw Error('Fly camera canvas missing');
 await page.mouse.move(box.x+box.width*.52,box.y+box.height*.48);
 await page.mouse.down();await page.mouse.move(box.x+box.width*.72,box.y+box.height*.65,{steps:8});await page.mouse.up();
 await expect.poll(()=>s.getAttribute('data-fly-pose')).not.toBe(pose);
 await expect(s).toHaveAttribute('data-auto','true');
 await button(page,'auto').tap();
 await expect(s).toHaveAttribute('data-auto','false');
 await expect(s).toHaveAttribute('data-pace','1');
 await expect(s).toHaveAttribute('data-driving','false');
 await button(page,'auto').tap();
 await expect(s).toHaveAttribute('data-auto','true');
 await page.setViewportSize({width:844,height:390});
 await pickView(page.locator('.ws-shift'),'flyreset');
 // Hold the show for inspection automatically when the handover is observed.
 // All build jobs are performed by the game; no simulated placements.
 await page.evaluate(()=>{const timer=setInterval(()=>{const r=document.querySelector('.ws-shift');if(r)console.log('SHIP',r.getAttribute('data-phase'),r.getAttribute('data-fitted'),r.getAttribute('data-loads'),r.getAttribute('data-x'),r.getAttribute('data-z'),r.getAttribute('data-helper-x'),r.getAttribute('data-helper-z'),r.getAttribute('data-truck-state'),r.getAttribute('data-helper-carried'),r.getAttribute('data-auto'));else clearInterval(timer);},5000);});page.on('console',m=>{if(m.text().startsWith('SHIP '))console.log(m.text());});
 await s.evaluate(root=>{const observer=new MutationObserver(()=>{if(root.getAttribute('data-phase')==='show'&&root.getAttribute('data-auto')==='true'){(root.querySelector('[data-ws=auto]') as HTMLButtonElement).click();observer.disconnect();}});observer.observe(root,{attributes:true,attributeFilter:['data-phase']});});
 await button(page,'pace').tap();await expect(s).toHaveAttribute('data-pace','4');
 await expect(s).toHaveAttribute('data-phase','show',{timeout:480000});
 await expect(s).toHaveAttribute('data-auto','false');
 await expect(s).toHaveAttribute('data-pace','1');
 await expect(s).toHaveAttribute('data-fitted',String(SITE_SLOTS.length));
 await expect(s).toHaveAttribute('data-staged-empties','10');
 await expect(s).toHaveAttribute('data-barrier-teams','8');
 // Both actors' recorded jobs must account for every actual yard carrier. A
 // renderer-busy CI browser took 11s to return an already-correct DOM snapshot.
 await expect(s).toHaveAttribute('data-loads',SITE_LOADS.map(()=> 'yard').join(','),{timeout:30000});
 await expect.poll(()=>s.evaluate(e=>{const d=(e as HTMLElement).dataset,p=Number(d.primaryEmptyJobs),h=Number(d.helperEmptyJobs);return {total:p+h,bothDrivers:p>0&&h>0};}),{timeout:30000}).toEqual({total:SITE_LOADS.length,bothDrivers:true});
 await expect.poll(async()=>Number(await s.getAttribute('data-concurrent-ticks'))).toBeGreaterThan(0);
 await expect(s).toHaveAttribute('data-truck-batch','2');
 await expect(s).toHaveAttribute('data-public-count',String(FESTIVAL_GUESTS),{timeout:120000});
 await expect(s).toHaveAttribute('data-dj-live','true');
 await expect(s).toHaveAttribute('data-stage-performers','2');
 await expect(s).toHaveAttribute('data-confetti-fired','true');
 await expect(s).toHaveAttribute('data-build-markers','false');
 await expect(s).toHaveAttribute('data-truck-state','away');
 await expect.poll(()=>page.evaluate(()=>{const m=(window as any).__loadout.audio.getAudioDebugState().music;return {requested:m.requestedCue,playing:m.playingCue,source:m.source};}),{timeout:20000}).toMatchObject({requested:'timed',playing:'timed',source:'pack'});
 await expect(s).toHaveAttribute('data-last-gaffer',/./);
 await expect(s).toHaveAttribute('data-heard-cues',/gaffer.v3.ops.event.build_it/,{timeout:30000});
 await page.screenshot({path:info.outputPath('auto-fly-show.png')});
 await pickView(page.locator('.ws-shift'),'stagecam');await page.waitForTimeout(400);await page.screenshot({path:info.outputPath('headline-show-close.png')});
 await pickView(page.locator('.ws-shift'),'fly');
 await button(page,'auto').tap();
 await button(page,'pace').tap();
 await expect(s).toHaveAttribute('data-egress-state','clearing',{timeout:120000});
 await expect(s).toHaveAttribute('data-site-lighting','lit',{timeout:12000});
 await expect(s).toHaveAttribute('data-fitted','93');
 await expect(s).toHaveAttribute('data-egress-state','sweeping',{timeout:90000});
 await expect.poll(()=>s.evaluate(e=>Object.fromEntries(['siteLighting','siteLightingMast','siteLightingPowered','publicCount','cleanersSweeping','fitted'].map(k=>[k,(e as HTMLElement).dataset[k]]))),{timeout:15000}).toEqual({siteLighting:'lit',siteLightingMast:'1.000',siteLightingPowered:'true',publicCount:'0',cleanersSweeping:'10',fitted:'93'});
 await page.screenshot({path:info.outputPath('cleaning-line.png')});
 await expect(s).toHaveAttribute('data-phase','strike',{timeout:360000});
 await expect(s).toHaveAttribute('data-public-count','0');
 await expect(s).toHaveAttribute('data-pace','4');
 await expect(s).toHaveAttribute('data-phase','complete',{timeout:480000});
 await expect(s).toHaveAttribute('data-site-lighting-powered','false');
 await expect(s).toHaveAttribute('data-tower-crew-phase','returned',{timeout:180000});
 await expect(s).toHaveAttribute('data-auto','false',{timeout:60000});
 await expect(s).toHaveAttribute('data-fitted','0');
 await expect(s).toHaveAttribute('data-loads',SITE_LOADS.map(()=> 'returned').join(','));
 await expect.poll(()=>s.evaluate(e=>Number((e as HTMLElement).dataset.primaryStrikeJobs)+Number((e as HTMLElement).dataset.helperStrikeJobs)),{timeout:30000}).toBe(SITE_LOADS.length*2);
 await page.screenshot({path:info.outputPath('auto-fly-complete.png')});
});

test('normal-motion full build two drivers complete closed drawing and live reveal',async({page},info)=>{
 // Keep the complete real normal-motion shift and all original checks.
 // CI #131 completed in 1565s; #132 took 993s just to finish build/show
 // and was still removing the first real carriers when its 420s AV wait
 // expired. Give the slow software renderer headroom for all 36 Peds and
 // all 26 carrier return movements without skipping or speeding game time.
 test.setTimeout(3600000);
 await page.setViewportSize({width:844,height:390});
 await page.emulateMedia({reducedMotion:'no-preference'});
 const t=Date.now(),s=await start(page);
 await expect(s).toHaveAttribute('data-barrier-teams','8');
 await expect(s).toHaveAttribute('data-stage-technicians','2');
 await s.evaluate(root=>{const observer=new MutationObserver(()=>{if(root.getAttribute('data-phase')==='show'&&root.getAttribute('data-auto')==='true'){(root.querySelector('[data-ws=auto]') as HTMLButtonElement).click();observer.disconnect();}});observer.observe(root,{attributes:true,attributeFilter:['data-phase']});});
 await page.evaluate(()=>{const timer=setInterval(()=>{const r=document.querySelector('.ws-shift');if(r)console.log('NORMAL',r.getAttribute('data-phase'),r.getAttribute('data-fitted'),r.getAttribute('data-x'),r.getAttribute('data-z'),r.getAttribute('data-helper-x'),r.getAttribute('data-helper-z'),r.getAttribute('data-helper-jobs'),r.getAttribute('data-auto'),r.getAttribute('data-loads'),'AV',r.getAttribute('data-av-get-out'),'PACE',r.getAttribute('data-pace'),'EGRESS',r.getAttribute('data-egress-state'));else clearInterval(timer);},10000);});page.on('console',m=>{if(m.text().startsWith('NORMAL '))console.log(m.text());});
 await button(page,'auto').tap();await expect(s).toHaveAttribute('data-auto','true');await expect(button(page,'pace')).toBeEnabled();await button(page,'pace').tap();await expect(s).toHaveAttribute('data-pace','4');
 await expect.poll(async()=>Number(await s.getAttribute('data-fitted')),{timeout:120000}).toBeGreaterThanOrEqual(9);
 await expect(s).toHaveAttribute('data-public-count','0');
 await page.waitForTimeout(800);await page.screenshot({path:info.outputPath('two-driver-build-in-motion.png')});
 await pickView(page.locator('.ws-shift'),'crewcam');await page.waitForTimeout(1000);await page.screenshot({path:info.outputPath('actual-crew-motion.png')});
 await pickView(page.locator('.ws-shift'),'fly');
 await expect(s).toHaveAttribute('data-phase','show',{timeout:1200000});
 await expect(s).toHaveAttribute('data-auto','false');
 await expect(s).toHaveAttribute('data-fitted','93');
 await expect(s).toHaveAttribute('data-staged-empties','10');
 await expect(s).toHaveAttribute('data-public-count',String(FESTIVAL_GUESTS),{timeout:120000});
 await expect(s).toHaveAttribute('data-stage-performers','2');
 await expect(s).toHaveAttribute('data-confetti-fired','true');
 await expect(s).toHaveAttribute('data-heard-cues',/gaffer.v3.ops.event.build_it/,{timeout:30000});
 await expect(s).toHaveAttribute('data-heard-cues',/gaffer.v3.ops.banter.phone/);
 await expect.poll(async()=>Number(await s.getAttribute('data-concurrent-ticks'))).toBeGreaterThan(0);
 await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(700);await page.screenshot({path:info.outputPath('completed-closed-drawing.png')});
 await pickView(page.locator('.ws-shift'),'stagecam');await page.waitForTimeout(700);await page.screenshot({path:info.outputPath('live-headline-stage.png')});
 console.log('NORMAL BUILT IN',Math.round((Date.now()-t)/1000),'wall sec');
 // The two large screenshots above are deliberate; return to the phone
 // viewport for the rest of the actual normal-motion shift.
 await page.setViewportSize({width:844,height:390});
 await pickView(page.locator('.ws-shift'),'fly');await button(page,'auto').tap();await expect(s).toHaveAttribute('data-auto','true');await expect(button(page,'pace')).toBeEnabled();await button(page,'pace').tap();
 await expect(s).toHaveAttribute('data-egress-state','clearing',{timeout:90000});
 await expect(s).toHaveAttribute('data-fitted','93');
 await expect(s).toHaveAttribute('data-egress-state','sweeping',{timeout:90000});
 await expect.poll(()=>s.evaluate(e=>Object.fromEntries(['siteLighting','siteLightingMast','siteLightingPowered','publicCount','cleanersSweeping','fitted'].map(k=>[k,(e as HTMLElement).dataset[k]]))),{timeout:15000}).toEqual({siteLighting:'lit',siteLightingMast:'1.000',siteLightingPowered:'true',publicCount:'0',cleanersSweeping:'10',fitted:'93'});
 await expect(s).toHaveAttribute('data-build-markers','false');
 await pickView(page.locator('.ws-shift'),'crewcam');await page.waitForTimeout(350);await page.screenshot({path:info.outputPath('actual-cleaning-line.png')});
 await expect(s).toHaveAttribute('data-phase','strike',{timeout:600000});
 await expect(s).toHaveAttribute('data-public-count','0');
 // AV work begins only after a front gap is made. CI's full physical
 // retrieval/crew approach took over three minutes to create that gap.
 await expect.poll(async()=>Number(await s.getAttribute('data-av-get-out')),{timeout:900000}).toBeGreaterThanOrEqual(4);
 await expect(s).toHaveAttribute('data-phase','complete',{timeout:1200000});
 await expect(s).toHaveAttribute('data-fitted','0');
 await expect(s).toHaveAttribute('data-loads',SITE_LOADS.map(()=> 'returned').join(','));
 await expect.poll(()=>s.evaluate(e=>Number((e as HTMLElement).dataset.primaryStrikeJobs)+Number((e as HTMLElement).dataset.helperStrikeJobs)),{timeout:30000}).toBe(SITE_LOADS.length*2);
 console.log('NORMAL COMPLETE IN',Math.round((Date.now()-t)/1000),'wall sec');
 await page.screenshot({path:info.outputPath('every-carrier-returned.png')});
});

test('dual driver truck-lane crossing resumes without losing the loaded carrier',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'no-preference'});
 const state=initialSite();state.position={x:-28.329,z:22.5};state.heading=Math.PI/2;state.carried=2;
 state.helper={position:{x:-26,z:21.92},heading:0,carried:null};state.loads[2]='in-forks';
 for(const i of [0,1,3,4]){state.loads[i]=i===0||i===3?'yard':'empty';state.fitted.push(...SITE_LOADS[i].slots.map(slot=>slot.id));state.stagedEmpties.push(i);}
 state.yardOrder=[0,3];state.cableProgress=1;
 await page.addInitScript(({key,state})=>{if(!sessionStorage.getItem('crossing-fixture')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('crossing-fixture','1');}},{key:SITE_KEY,state});
 const s=await start(page);await expect(s).toHaveAttribute('data-carried','2');await expect(s).toHaveAttribute('data-fitted','36');
 await button(page,'auto').tap();await expect(s).toHaveAttribute('data-auto','true');await button(page,'pace').tap();
 await expect.poll(async()=>Number(await s.getAttribute('data-helper-yields')),{timeout:60000}).toBeGreaterThan(0);
 await expect.poll(()=>s.evaluate(e=>{const d=(e as HTMLElement).dataset;return Math.hypot(Number(d.x)+28.329,Number(d.z)-22.5);}),{timeout:60000}).toBeGreaterThan(5);
 await expect.poll(()=>s.getAttribute('data-loads'),{timeout:120000}).toMatch(/^(?:[^,]+,){2}(?:delivered|empty|empty-forks|yard),/);
 await expect(s).toHaveAttribute('data-auto','true');await expect(s).toHaveAttribute('data-corrections','0');
 await page.screenshot({path:info.outputPath('truck-lane-yield-recovered.png')});
});


test('Home directly opens the earned main stage build without searching workshops',async({page})=>{
 await seedBarrierPrerequisites(page,'working-site');await page.goto('/');
 const card=page.locator('#screen-home [data-action="open-main-stage-build"]');
 await expect(card).toBeVisible();await card.click();
 const site=page.locator('.ws-shift');await expect(site).toHaveAttribute('data-rendered','true',{timeout:120000});
 await expect(site).toHaveAttribute('data-public-count','0');
 await button(page,'exit').click();await expect(page.locator('[data-bch=working-site]')).toBeVisible();
});


test('night strike resumes with diesel towers already extended and powered',async({page},info)=>{
 const state=initialSite();state.phase='strike';state.handover=true;state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);
 state.loads=SITE_LOADS.map(()=> 'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);
 state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);
 await page.addInitScript(({key,state})=>{if(!sessionStorage.getItem('lighting-fixture')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('lighting-fixture','1');}},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const shift=page.locator('.ws-shift');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect(shift).toHaveAttribute('data-phase','strike');await expect(shift).toHaveAttribute('data-site-towers','4');await expect(shift).toHaveAttribute('data-site-lighting','lit');await expect(shift).toHaveAttribute('data-site-lighting-powered','true');
 await pickView(page.locator('.ws-shift'),'fly');await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(500);
 await page.screenshot({path:info.outputPath('night-towers-resumed.png')});
});


test('manual night egress cranks the towers up before the lamps switch on',async({page},info)=>{
 test.setTimeout(180000);
 const state=initialSite();state.phase='show';state.handover=true;state.position=SHOW_PRIMARY_PARK.center;state.heading=SHOW_PRIMARY_PARK.heading;state.helper.position=SHOW_HELPER_PARK.center;state.helper.heading=SHOW_HELPER_PARK.heading;state.stagePedStack='site';state.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id);state.cableProgress=1;state.fitted=SITE_SLOTS.map(s=>s.id);
 state.loads=SITE_LOADS.map(()=> 'yard');state.yardOrder=SITE_LOADS.map((_,i)=>i);
 state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);
 await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));},{key:SITE_KEY,state});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();
 const shift=page.locator('.ws-shift');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(shift).toHaveAttribute('data-phase','show');
 await expect(shift).toHaveAttribute('data-site-lighting','stowed');await pickView(page.locator('.ws-shift'),'crewcam');
 // Observe the three values together before closing the show. A remote
 // locator can return after the brief, already-correct raising phase ends.
 type LightingSample={mode:string;powered:boolean;mast:number};
 type LightingTraceRoot=HTMLElement&{__nightLightingSamples:LightingSample[]};
 await shift.evaluate(element=>{
  const root=element as LightingTraceRoot,samples:LightingSample[]=[];
  root.__nightLightingSamples=samples;
  const record=()=>{const d=root.dataset,next={mode:d.siteLighting??'',powered:d.siteLightingPowered==='true',mast:Number(d.siteLightingMast)};const previous=samples[samples.length-1];if(!previous||next.mode!==previous.mode||next.powered!==previous.powered||next.mast!==previous.mast)samples.push(next);return next;};
  record();
  const observer=new MutationObserver(()=>{if(record().mode==='lit')observer.disconnect();});
  observer.observe(root,{attributes:true,attributeFilter:['data-site-lighting','data-site-lighting-powered','data-site-lighting-mast']});
 });
 await button(page,'strike').click();
 await page.screenshot({path:info.outputPath('night-egress-after-click.png')});
 await expect(shift).toHaveAttribute('data-site-lighting','lit',{timeout:60000});await expect(shift).toHaveAttribute('data-site-lighting-mast','1.000');await expect(shift).toHaveAttribute('data-site-lighting-powered','true');
 const samples=await shift.evaluate(root=>(root as LightingTraceRoot).__nightLightingSamples);
 await info.attach('night-lighting-ordered-samples',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
 expect(samples[0]).toEqual({mode:'stowed',powered:false,mast:0});
 const raising=samples.findIndex(s=>s.mode==='raising');
 const lit=samples.findIndex(s=>s.mode==='lit');
 expect(raising).toBeGreaterThan(0);expect(lit).toBeGreaterThan(raising);
 expect(samples.filter(s=>s.mode==='raising').every(s=>!s.powered&&s.mast>0&&s.mast<1)).toBe(true);
 expect(samples.slice(0,lit).every(s=>!s.powered&&s.mast<1)).toBe(true);
 expect(samples.every((s,i)=>i===0||s.mast>=samples[i-1].mast)).toBe(true);
 expect(samples[lit]).toEqual({mode:'lit',powered:true,mast:1});
 await pickView(page.locator('.ws-shift'),'fly');await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('lit-night-field.png')});
});
