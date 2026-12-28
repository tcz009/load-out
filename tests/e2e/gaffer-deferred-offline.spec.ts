import {test,expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {boot,applyPlacementHint,debugState} from './helpers';

test.use({serviceWorkers:'allow',viewport:{width:390,height:844}});
test('cold Home defers the detailed hidden Gaffer and first actual offline loading bay restores it from installed precache',async({page,context},info)=>{
  test.setTimeout(180000);
  const pageGlb:string[]=[],workerGlb:string[]=[],responses:{url:string;fromSW:boolean;status:number}[]=[],errors:string[]=[];
  const isModel=(u:string)=>/\/jim-v3-mobile-[^/]+\.glb(?:\?.*)?$/.test(u);
  context.on('request',r=>{if(isModel(r.url()))(r.serviceWorker()?workerGlb:pageGlb).push(r.url());});
  page.on('response',r=>{if(isModel(r.url()))responses.push({url:r.url(),fromSW:r.fromServiceWorker(),status:r.status()});});
  // Offline, WebKit reports every sound or lorry that was never saved as a page error; Chromium keeps quiet.
  // Those are left out on purpose until first used, so only real faults count here.
  const notSaved=/^no-response: |^\/127\.0\.0\.1:\d+\/(audio|assets)\//;
  page.on('pageerror',e=>{if(!notSaved.test(e.message))errors.push(e.message);});
  const rig=()=>page.evaluate(()=>{
    const r=(window as any).__loadout.scene.gafferRig.root;
    return {otherJim:r.children.some((part:any)=>part.visible&&part.name!=='jim-v3-rig'),detailed:!!r.getObjectByName('jim_v3'),visible:r.parent.visible};
  });
  const start=Date.now();
  await boot(page);const homeReadyWallMs=Date.now()-start;
  await page.evaluate(()=>new Promise<void>(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
  expect(await rig()).toEqual({otherJim:false,detailed:false,visible:false});
  expect(pageGlb).toHaveLength(0);
  const install=await page.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    const keys=await caches.keys();return Object.fromEntries(await Promise.all(keys.map(async k=>[k,(await(await caches.open(k)).keys()).map(x=>x.url)])));
  });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  expect(Object.values(install as Record<string,string[]>).flat().some(isModel)).toBe(true);
  expect(pageGlb).toHaveLength(0);
  const coldPageResources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin)).map(x=>{const r=x as PerformanceResourceTiming;return{url:r.name,transfer:r.transferSize,decoded:r.decodedBodySize,initiator:r.initiatorType};}));
  const coldRig=await rig();
  await page.screenshot({path:info.outputPath('cold-home-hidden-procedural.png')});
  try{
    await context.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__loadoutReady===true,null,{timeout:45000});
    await expect(page.locator('#screen-home')).toBeVisible();
    expect(await rig()).toEqual({otherJim:false,detailed:false,visible:false});
    expect(pageGlb).toHaveLength(0);
    await page.locator('[data-action="open-next"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game',null,{timeout:45000});
    // Jim walks in once his model is there, so he is out of sight until then.
    await expect.poll(async()=>(await rig()).visible,{timeout:60000}).toBe(true);
    // The first actual offline game shows no Jim until Workbox
    // supplies the one V3 model from installation.
    await expect.poll(async()=>(await rig()).detailed,{timeout:30000}).toBe(true);
    await expect.poll(()=>responses.some(r=>r.fromSW&&r.status===200),{timeout:15000}).toBe(true);
    expect(pageGlb).toHaveLength(1);
    await applyPlacementHint(page);await page.keyboard.press('Enter');
    expect((await debugState(page)).play.placed).toHaveLength(1);
    const offlineRig=await rig();expect(offlineRig).toEqual({otherJim:false,detailed:true,visible:true});
    expect(errors).toEqual([]);
    await page.screenshot({path:info.outputPath('first-offline-bay-detailed-gaffer.png')});
    // Return online and to the normal Home menu. Existing already-loaded model
    // remains hidden, with no duplicate runtime request.
    await context.setOffline(false);
    await page.locator('[data-action="pause"]').click();
    await page.locator('[data-action="pause-home"]').click();
    await expect(page.locator('#screen-home')).toBeVisible();
    expect((await rig()).visible).toBe(false);expect(pageGlb).toHaveLength(1);
    const proof={homeReadyWallMs,coldRig,coldPageResources,workerGlb,pageGlb,responses,offlineRig,installedPrecacheCount:Object.entries(install as Record<string,string[]>).filter(([k])=>k.includes('precache')).flatMap(([,v])=>v).length,returnedHome:await rig(),errors};
    writeFileSync(info.outputPath('gaffer-deferred-offline-proof.json'),JSON.stringify(proof,null,2));console.log('DEFERRED Gaffer proof',JSON.stringify({...proof,coldPageResources:undefined,homeResourceCount:coldPageResources.length,homeTransfer:coldPageResources.reduce((n,r)=>n+r.transfer,0)}));
  }finally{await context.setOffline(false);}
});
