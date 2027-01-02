import {expect,test,type Page} from '@playwright/test';
import {pickView} from './ws-views';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {SITE_KEY,SITE_LOADS,initialSite} from '../../src/barrier/working-site-plan';
async function start(page:Page){await seedBarrierPrerequisites(page,'working-site');await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const shift=page.locator('.ws-shift');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});return shift;}
test('site crew tow lights into place and paired crews assemble four mesh enclosures',async({page},info)=>{
 test.setTimeout(900000);await page.emulateMedia({reducedMotion:'no-preference'});
 // The lights are only on tow for the first few seconds, so that is looked at before a view is picked: on a slow machine the two taps took longer.
 const shift=await start(page);
 await expect.poll(async()=>shift.evaluate(e=>{const d=(e as HTMLElement).dataset;return Number(d.towerTowing)>0&&d.towerFencePanels==='0'&&d.siteLightingPowered==='false';}),{timeout:90000,intervals:[100]}).toBe(true);
 await pickView(shift,'crewcam');
 await page.screenshot({path:info.outputPath('site-crew-towing-light.png')});
 await expect.poll(async()=>Number(await shift.getAttribute('data-tower-fence-teams')),{timeout:90000}).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('fence-crew-fitting-light-enclosure.png')});
 await shift.evaluate(root=>{const observer=new MutationObserver(()=>{if(root.getAttribute('data-tower-crew-phase')==='ready'&&root.getAttribute('data-auto')==='true'){(root.querySelector('[data-ws=auto]') as HTMLButtonElement).click();observer.disconnect();}});observer.observe(root,{attributes:true,attributeFilter:['data-tower-crew-phase']});});
 await page.emulateMedia({reducedMotion:'reduce'});await shift.locator('[data-ws=auto]').click();await shift.locator('[data-ws=pace]').click();await expect.poll(async()=>Number(await shift.getAttribute('data-buggies-moving')),{timeout:600000}).toBeGreaterThan(0);await expect(shift).toHaveAttribute('data-show-plant-parked','true');
 await page.screenshot({path:info.outputPath('site-crew-buggy-drives-to-backstage.png')});
 await expect(shift).toHaveAttribute('data-tower-crew-phase','ready',{timeout:240000});await expect(shift).toHaveAttribute('data-buggies-parked','4');await expect(shift).toContainText('Buggies 4/4 parked',{timeout:12000});await page.screenshot({path:info.outputPath('four-buggies-parked-by-backstage.png')});
 await expect(shift).toHaveAttribute('data-tower-placed','4');await expect(shift).toHaveAttribute('data-tower-fence-panels','24');
 await expect(shift).toHaveAttribute('data-site-lighting','stowed');await expect(shift).toHaveAttribute('data-public-count','0');
 await pickView(shift,'camera');await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('all-four-fenced-diesel-towers.png')});
});
test('last get-out turns towers off and lowers them ahead of fence removal and tow-back',async({page},info)=>{
 test.setTimeout(600000);await page.emulateMedia({reducedMotion:'reduce'});
 const state=initialSite();state.phase='strike';state.handover=true;state.loads=SITE_LOADS.map(()=> 'returned');state.cableProgress=.85;
 await page.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SITE_KEY,state});
 const shift=await start(page);await expect(shift).toHaveAttribute('data-site-lighting','lit');await expect(shift).toHaveAttribute('data-tower-fence-panels','24');
 // Observe coherent in-page states before the automatic cable recovery
 // finishes. Separate remote locators can cross the short lowering boundary.
 type TowerSample={mode:string;powered:boolean;mast:number;crewPhase:string;panels:number;placed:number};
 type TowerTraceRoot=HTMLElement&{__getoutTowerSamples:TowerSample[]};
 await shift.evaluate(element=>{
  const root=element as TowerTraceRoot,samples:TowerSample[]=[];root.__getoutTowerSamples=samples;
  const record=()=>{const d=root.dataset,next={mode:d.siteLighting??'',powered:d.siteLightingPowered==='true',mast:Number(d.siteLightingMast),crewPhase:d.towerCrewPhase??'',panels:Number(d.towerFencePanels),placed:Number(d.towerPlaced)};const previous=samples[samples.length-1];if(!previous||JSON.stringify(next)!==JSON.stringify(previous))samples.push(next);return next;};
  record();
  const observer=new MutationObserver(()=>{if(record().crewPhase==='returned')observer.disconnect();});
  observer.observe(root,{attributes:true,attributeFilter:['data-site-lighting','data-site-lighting-powered','data-site-lighting-mast','data-tower-crew-phase','data-tower-fence-panels','data-tower-placed']});
 });
 await pickView(shift,'crewcam');await expect(shift).toHaveAttribute('data-phase','complete',{timeout:130000});
 await expect(shift).toHaveAttribute('data-site-lighting-powered','false');
 await page.screenshot({path:info.outputPath('getout-transition-after-complete.png')});
 await expect(shift).toHaveAttribute('data-site-lighting','stowed',{timeout:80000});
 await expect(shift).toHaveAttribute('data-tower-crew-phase','returning',{timeout:120000});
 await expect.poll(async()=>Number(await shift.getAttribute('data-tower-fence-panels')),{timeout:240000}).toBeLessThan(24);
 await page.screenshot({path:info.outputPath('getout-after-fence-removal.png')});
 await expect(shift).toHaveAttribute('data-tower-crew-phase','returned',{timeout:150000});
 await expect(shift).toHaveAttribute('data-tower-placed','0');await expect(shift).toHaveAttribute('data-tower-fence-panels','0');
 const samples=await shift.evaluate(root=>(root as TowerTraceRoot).__getoutTowerSamples);
 await info.attach('getout-tower-ordered-samples',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
 expect(samples[0]).toEqual({mode:'lit',powered:true,mast:1,crewPhase:'ready',panels:24,placed:4});
 const lowering=samples.findIndex(s=>s.mode==='lowering'),firstFence=samples.findIndex(s=>s.panels<24),returned=samples.findIndex(s=>s.crewPhase==='returned');
 expect(lowering).toBeGreaterThan(0);expect(firstFence).toBeGreaterThan(lowering);expect(returned).toBeGreaterThan(firstFence);
 expect(samples.filter(s=>s.mode==='lowering').every(s=>!s.powered&&s.mast>0&&s.mast<1&&s.panels===24&&s.placed===4)).toBe(true);
 expect(samples.slice(0,firstFence).every(s=>s.panels===24&&s.placed===4)).toBe(true);
 expect(samples.slice(lowering).every(s=>!s.powered)).toBe(true);
 expect(samples.slice(firstFence).every(s=>s.mode==='stowed'&&!s.powered&&s.mast===0)).toBe(true);
 expect(samples.every((s,i)=>i===0||s.mast<=samples[i-1].mast&&s.panels<=samples[i-1].panels&&s.placed<=samples[i-1].placed)).toBe(true);
 expect(samples[returned]).toEqual({mode:'stowed',powered:false,mast:0,crewPhase:'returned',panels:0,placed:0});
 await page.screenshot({path:info.outputPath('lighting-units-returned.png')});
});
