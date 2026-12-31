import {expect,test,type Page,type Locator} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {backOff,driveToBar} from './restock-driver';
import {playCarPark} from './car-park-player';
/** Real navigation, one browser context; no state, clocks, positions, stock or completion seeded. */
test('combined Plant Drop, Fizzy Pop Run and Car Park normal menu and actual handover',async({page},info)=>{
 test.setTimeout(1200000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&(r.url().includes('site-service-kit')||r.url().endsWith('/sw.js')))errors.push(r.status()+' '+r.url());});
 const snap=async(n:string,root:Locator)=>{console.log(n,JSON.stringify(await root.evaluate(e=>({...((e as HTMLElement).dataset)}))));await page.screenshot({path:info.outputPath(n+'.png')});};
 await boot(page);await openWorkshopJob(page,'open-plant-drop');const plant=page.locator('.plant-drop');await expect(plant).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(plant).toHaveAttribute('data-task','open',{timeout:120000});await expect(plant).toHaveAttribute('data-busy','false',{timeout:120000});await expect(plant).toHaveAttribute('data-stock','true');await snap('01-plant-lowloader-arrived',plant);
 await plant.locator('.pt-actions [data-pt=go]').click();await expect(plant).toHaveAttribute('data-task','unstrap',{timeout:120000});await expect(plant).toHaveAttribute('data-busy','false',{timeout:120000});await snap('02-plant-opened',plant);
 await plant.locator('[data-pt=exit]').first().click();await expect(plant).toHaveCount(0);await expect(page.locator('#screen-workshop')).toBeVisible();
 await openWorkshopJob(page,'open-fizzy-pop-run');const rest=page.locator('.restock-shift');await expect(rest).toBeVisible({timeout:60000});await expect(rest).toHaveAttribute('data-total','96');await snap('03-restock-workshop-entry',rest);
 const read=()=>rest.evaluate(e=>({...((e as HTMLElement).dataset)}));const phase=(x:string)=>expect(rest).toHaveAttribute('data-phase',x,{timeout:180000});
 const until=async(key:string,field:string,op:'>'|'<'|'=',value:number|string)=>{await page.keyboard.down(key);try{await page.waitForFunction(({field,op,value})=>{const d=(document.querySelector('.restock-shift') as HTMLElement)?.dataset,actual=d?.[field];if(actual===undefined)return false;return op==='='?actual===String(value):op==='>'?Number(actual)>Number(value):Number(actual)<Number(value);},{field,op,value},{timeout:120000});}finally{await page.keyboard.up(key);}};
 const stop=()=>page.waitForFunction(()=>Math.abs(Number((document.querySelector('.restock-shift') as HTMLElement)?.dataset.speed))<.025,undefined,{timeout:45000});
 await rest.locator('[data-rs=action]').click();await phase('ready');await rest.locator('[data-rs=action]').click();await phase('pickup');await expect(rest).toHaveAttribute('data-active-id','pop-1');await snap('04-restock-pallet-on-lift',rest);
 if(Number((await read()).forkHeight)<.23)await until('r','forkHeight','>',.234);if(Number((await read()).forkZ)>4.5){await until('w','forkZ','<',4.5);await stop();}
 await rest.locator('[data-rs=creep]').click();await until('w','inserted','>',.985);await stop();await rest.locator('[data-rs=view]').click();await snap('05-restock-physical-forks',rest);await until('r','phase','=','carry');await expect(rest).toHaveAttribute('data-ledger-at','fork');await snap('06-restock-carried-stock',rest);
 await until('r','forkHeight','>',.36);await rest.locator('[data-rs=view]').click();await rest.locator('[data-rs=view]').click();await expect(rest).toHaveAttribute('data-view','rear');await rest.locator('[data-rs=creep]').click();await driveToBar(page,0);await snap('07-restock-at-bar',rest);await until('f','phase','=','clear');await expect(rest).toHaveAttribute('data-ledger-at','bay');await backOff(page,0);await expect(rest).toHaveAttribute('data-delivered','1',{timeout:120000});await expect(rest).toHaveAttribute('data-total','96');await expect(rest).toHaveAttribute('data-stage-index','1',{timeout:120000});await snap('08-restock-first-pallet-checked-in',rest);
 await rest.locator('[data-rs=exit]').click();await expect(rest).toHaveCount(0);await expect(page.locator('#screen-workshop')).toBeVisible();
 await openWorkshopJob(page,'open-car-park');const park=page.locator('.car-park-shift');await expect(park).toBeVisible({timeout:60000}); await expect(park).toHaveAttribute('data-stock','5');
 await playCarPark(page,'mixed',async(k,d)=>{
  if(k==='near-place')await snap('09-carpark-real-cones',park);
  if(k==='check-blue-hatch'){expect(d.placed).toBe('5');expect(d.queue).toBe('2');await snap('10-carpark-two-cars-queued',park);}
  if(k==='enter-blue-hatch'){expect(d.gateAngle).toBe('86');expect(d.gateZone).toBe('blue-hatch');await snap('11-carpark-real-hatch-under-arm',park);}
 },d=>d.parked==='1');
 await expect(park).toHaveAttribute('data-parked','1');await expect(park).toHaveAttribute('data-placed','5');await snap('12-carpark-hatch-parked',park);
 await park.locator('[data-cp=exit]').click();await expect(park).toHaveCount(0);await expect(page.locator('#screen-workshop')).toBeVisible();await expect(page.locator('#screen-workshop [data-action="open-car-park"]')).toBeVisible();
 const sw=await page.evaluate(async()=>{const r=await fetch('/sw.js');return {status:r.status,type:r.headers.get('content-type'),registered:!!(await navigator.serviceWorker.getRegistration())}});console.log('service worker',JSON.stringify(sw));expect(sw.status).toBe(200);expect(sw.type).toContain('javascript');expect(sw.registered).toBe(true);expect(errors).toEqual([]);
});
