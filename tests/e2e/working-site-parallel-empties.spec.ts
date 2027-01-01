import {expect,test} from '@playwright/test';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,initialSite} from '../../src/barrier/working-site-plan';

test('Full Auto shares the remaining empties across both telehandlers, reserving separate carriers and returning them before presentation',async({page},info)=>{
 test.setTimeout(300000);
 await page.emulateMedia({reducedMotion:'reduce'});
 // Resume a valid previously built game with both vehicles available. This is
 // the precise moment Tommy reported the primary parking with empties to move.
 const state=initialSite();
 state.loads.fill('empty');state.fitted=SITE_SLOTS.map(t=>t.id);
 state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.cableProgress=1;
 state.position={x:-23,z:-13};state.heading=Math.PI/2;
 state.helper.position={x:26,z:5};state.helper.heading=-Math.PI/2;
 await page.addInitScript(({key,state})=>{if(!sessionStorage.getItem('empty-fixture')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('empty-fixture','1');}},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action=open-main-stage-build]').click();
 const s=page.locator('.ws-shift'),b=(key:string)=>s.locator('[data-ws='+key+']');
 await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 await expect(s).toHaveAttribute('data-machine-art','glb');await expect(s).toHaveAttribute('data-helper-art','glb');
 await expect(s).toHaveAttribute('data-public-open','false');
 await page.setViewportSize({width:844,height:390});
 await s.evaluate(root=>{const observer=new MutationObserver(()=>{if(root.getAttribute('data-phase')==='show'&&root.getAttribute('data-auto')==='true'){(root.querySelector('[data-ws=auto]') as HTMLButtonElement).click();observer.disconnect();}});observer.observe(root,{attributes:true,attributeFilter:['data-phase']});});
 await b('auto').tap();await b('pace').tap();await expect(s).toHaveAttribute('data-pace','4');
 const read=()=>s.evaluate(e=>{const d=(e as HTMLElement).dataset;return {carried:Number(d.carried),helper:Number(d.helperCarried),loads:d.loads!.split(','),primaryJobs:Number(d.primaryEmptyJobs),helperJobs:Number(d.helperEmptyJobs),overlap:Number(d.parallelEmptyTicks),auto:d.auto};});
 // The persistent tick count records actual simultaneous distinct held
 // carriers even if a frame-skipping browser misses a transient DOM state.
 await expect.poll(async()=>(await read()).overlap,{timeout:90000}).toBeGreaterThan(0);
 const both=await read();if(both.carried>=0&&both.helper>=0&&both.carried!==both.helper)await page.screenshot({path:info.outputPath('two-telehandlers-carry-distinct-empties.png')});
 await expect.poll(async()=>(await read()).primaryJobs,{timeout:120000}).toBeGreaterThan(0);
 await expect.poll(async()=>(await read()).helperJobs,{timeout:120000}).toBeGreaterThan(0);
 await expect(s).toHaveAttribute('data-phase','show',{timeout:180000});
 const end=await read();expect(end.loads.every(l=>l==='yard')).toBe(true);
 expect(end.primaryJobs+end.helperJobs).toBe(SITE_LOADS.length);
 expect(end.overlap).toBeGreaterThan(0);expect(end.carried).toBe(-1);expect(end.helper).toBe(-1);
 await expect(s).toHaveAttribute('data-corrections','0');console.log('parallel empties result',end);
});

test('manual empty collection still requires player pickup and route/drop commands',async({page})=>{
 // The mandatory Ped rack is now part of this regression, in addition to
 // the original manual carrier commands. Slow CI renders both real trips.
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});
 const state=initialSite();
 state.loads.fill('empty');state.fitted=SITE_SLOTS.map(t=>t.id);state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);
 state.cableProgress=1;state.position={x:-21,z:-13};state.heading=Math.PI/2;
 await page.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action=open-main-stage-build]').click();
 const s=page.locator('.ws-shift'),b=(key:string)=>s.locator('[data-ws='+key+']');
 await expect(s).toHaveAttribute('data-machine-art','glb',{timeout:60000});await expect(s).toHaveAttribute('data-helper-art','glb');
 // Disable while a real rack is on its forks. Both failing CI traces
 // ended with the helper idling at (-24,-24.20) and the player's loaded
 // machine held at (-24,-21.674). Do not skip or teleport either trip.
 // Off in the very moment the rack is on them: the crew keep real time on a slow
 // machine too, and a click a few seconds later finds them on their next carrier.
 await s.evaluate(el=>new Promise<void>((done,late)=>{const off=()=>{if((el as HTMLElement).dataset.stagePedStack!=='forks')return false;(el.querySelector('[data-ws=helper]') as HTMLElement).click();return true;};if(off())return done();
  const timer=setTimeout(()=>{seen.disconnect();late(new Error('no rack on the forks'));},90000),seen=new MutationObserver(()=>{if(off()){clearTimeout(timer);seen.disconnect();done();}});seen.observe(el,{attributes:true,attributeFilter:['data-stage-ped-stack']});}));
 await expect(b('helper')).toHaveAttribute('aria-pressed','false');await expect(s).toHaveAttribute('data-auto','false');
 const helperBefore=Number(await s.getAttribute('data-helper-empty-jobs'));
 await s.locator('[data-ws-select]').selectOption('0');
 await expect(b('pickup')).toBeEnabled();await expect(s).toHaveAttribute('data-carried','-1');
 await b('pickup').click();await expect(s).toHaveAttribute('data-carried','0',{timeout:10000});
 await expect(s).toHaveAttribute('data-stage-ped-stack','site',{timeout:60000});
 await expect.poll(async()=>Number(await s.getAttribute('data-helper-x')),{timeout:20000}).toBeLessThan(-26.5);
 await expect(s).toHaveAttribute('data-helper-driving','false',{timeout:20000});
 await b('route').click();await expect(b('drop')).toBeEnabled({timeout:60000});
 await expect(s).toHaveAttribute('data-carried','0');await b('drop').click();
 await expect(s).toHaveAttribute('data-primary-empty-jobs','1',{timeout:15000});
 await expect(s).toHaveAttribute('data-carried','-1');await expect(s).toHaveAttribute('data-loads',/^yard,/);
 await expect(s).toHaveAttribute('data-auto','false');
 // Disabling the helper finishes an already started lift; no new job may
 // be dispatched after that existing carrier is safely returned.
 await expect(s).toHaveAttribute('data-helper-carried','-1',{timeout:60000});
 expect(Number(await s.getAttribute('data-helper-empty-jobs'))).toBeLessThanOrEqual(helperBefore+1);
 await expect(s).toHaveAttribute('data-corrections','0');
 await expect(s).toHaveAttribute('data-pedestrian-violations','0');
 console.log('manual route after disabled helper cleared Ped bay',await s.evaluate(e=>{const d=(e as HTMLElement).dataset;return {x:d.x,z:d.z,helperX:d.helperX,helperZ:d.helperZ,stack:d.stagePedStack,primaryJobs:d.primaryEmptyJobs,helperJobs:d.helperEmptyJobs,corrections:d.corrections}}));
});

test('Full Auto get-out uses both drivers for full carriers and serializes the shared rigid dock',async({page},info)=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});
 const state=initialSite();state.phase='strike';state.handover=true;state.loads.fill('full');state.yardOrder=SITE_LOADS.map((_,i)=>i);
 state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.cableProgress=0;
 state.position={x:-23,z:12.4};state.heading=Math.PI/2;state.helper.position={x:26,z:-10};state.helper.heading=-Math.PI/2;
 await page.addInitScript(({key,state})=>{if(!sessionStorage.getItem('strike-fixture')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('strike-fixture','1');}},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action=open-main-stage-build]').click();
 const s=page.locator('.ws-shift'),b=(key:string)=>s.locator('[data-ws='+key+']');
 await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(s).toHaveAttribute('data-machine-art','glb');await expect(s).toHaveAttribute('data-helper-art','glb');
 await page.setViewportSize({width:844,height:390});
 await s.evaluate(root=>{const observations:{owner:string|null,primary:number,helper:number,primaryDist:number,helperDist:number,loads:string[]}[]=[];(window as any).__dockObservations=observations;
  const observe=()=>{const d=(root as HTMLElement).dataset;const distance=(x:string|undefined,z:string|undefined)=>Math.hypot(Number(x)+34,Number(z)-21.35);
   observations.push({owner:d.returnDockOwner??null,primary:Number(d.carried),helper:Number(d.helperCarried),primaryDist:distance(d.x,d.z),helperDist:distance(d.helperX,d.helperZ),loads:d.loads!.split(',')});};
  const observer=new MutationObserver(observe);observer.observe(root,{attributes:true,attributeFilter:['data-return-dock-owner','data-loads']});});
 await b('auto').tap();await b('pace').tap();
 const read=()=>s.evaluate(e=>{const d=(e as HTMLElement).dataset;return {carried:Number(d.carried),helper:Number(d.helperCarried),loads:d.loads!.split(','),primaryJobs:Number(d.primaryOutJobs),helperJobs:Number(d.helperOutJobs),overlap:Number(d.parallelStrikeTicks),owner:d.returnDockOwner,auto:d.auto};});
 await expect.poll(async()=>(await read()).overlap,{timeout:90000}).toBeGreaterThan(0);
 const both=await read();if(both.carried>=0&&both.helper>=0&&both.carried!==both.helper)await page.screenshot({path:info.outputPath('both-drivers-carry-loaded-stillages.png')});
 await expect.poll(async()=>(await read()).primaryJobs,{timeout:120000}).toBeGreaterThan(0);await expect.poll(async()=>(await read()).helperJobs,{timeout:120000}).toBeGreaterThan(0);
 await expect(s).toHaveAttribute('data-phase','complete',{timeout:180000});
 const end=await read();expect(end.loads.every(l=>l==='returned')).toBe(true);expect(end.primaryJobs+end.helperJobs).toBe(SITE_LOADS.length);
 expect(end.overlap).toBeGreaterThan(0);expect(end.carried).toBe(-1);expect(end.helper).toBe(-1);await expect(s).toHaveAttribute('data-corrections','0');
 const observations=await page.evaluate(()=>(window as any).__dockObservations as Array<{owner:string,primary:number,helper:number,primaryDist:number,helperDist:number,loads:string[]}>);
 const approaches=observations.filter(d=>d.primary>=0&&d.loads[d.primary]==='out-forks'&&d.primaryDist<1.5||d.helper>=0&&d.loads[d.helper]==='out-forks'&&d.helperDist<1.5);
 expect(approaches.every(d=>!(d.primaryDist<1.5&&d.helperDist<1.5))).toBe(true);
 console.log('parallel get-out result',end,'dock approach ownership records',approaches.length);
 await page.screenshot({path:info.outputPath('all-13-carriers-loaded.png')});
});

test('both get-out drivers share yard returns and closed-loop strike before all kit is loaded',async({page})=>{
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});
 const state=initialSite();state.phase='strike';state.handover=true;state.loads.fill('yard');
 state.yardOrder=SITE_LOADS.map((_,i)=>i);state.fitted=SITE_SLOTS.map(t=>t.id);state.cableProgress=1;
 state.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);state.position={x:-22,z:-25};state.heading=Math.PI;state.helper.position={x:-26,z:-27};state.helper.heading=Math.PI;
 await page.addInitScript(({key,state})=>{if(!sessionStorage.getItem('full-strike-fixture')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('full-strike-fixture','1');}},{key:SITE_KEY,state});
 await page.goto('/');await page.locator('#screen-home [data-action=open-main-stage-build]').click();
 const s=page.locator('.ws-shift'),b=(key:string)=>s.locator('[data-ws='+key+']');
 await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(s).toHaveAttribute('data-machine-art','glb');await expect(s).toHaveAttribute('data-helper-art','glb');
 await b('auto').tap();await b('pace').tap();
 const read=()=>s.evaluate(e=>{const d=(e as HTMLElement).dataset;return {primary:Number(d.primaryStrikeJobs),helper:Number(d.helperStrikeJobs),primaryOut:Number(d.primaryOutJobs),helperOut:Number(d.helperOutJobs),overlap:Number(d.parallelStrikeTicks),loads:d.loads!.split(','),fitted:Number(d.fitted)};});
 await expect.poll(async()=>{const d=await read();return d.primary-d.primaryOut;},{timeout:120000}).toBeGreaterThan(0);
 await expect.poll(async()=>{const d=await read();return d.helper-d.helperOut;},{timeout:120000}).toBeGreaterThan(0);
 await expect(s).toHaveAttribute('data-phase','complete',{timeout:250000});
 const end=await read();expect(end.loads.every(l=>l==='returned')).toBe(true);expect(end.primary+end.helper).toBe(2*SITE_LOADS.length);expect(end.primaryOut+end.helperOut).toBe(SITE_LOADS.length);
 expect(end.overlap).toBeGreaterThan(0);expect(end.fitted).toBe(0);await expect(s).toHaveAttribute('data-pedestrian-violations','0');await expect.poll(async()=>Number(await s.getAttribute('data-pedestrian-samples'))).toBeGreaterThan(100);console.log('full parallel strike result',end,'checked pedestrian samples',await s.getAttribute('data-pedestrian-samples'));
});
