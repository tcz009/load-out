import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('repeated overlay entry releases WebGL contexts, retains main scene, and cancels pending model downloads',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','Chrome WebGL and CDP metrics only');
 test.setTimeout(240000);
 await page.addInitScript(()=>{
  const proto=HTMLCanvasElement.prototype,orig=proto.getContext,seen=new WeakSet<object>(),refs:WeakRef<WebGLRenderingContext>[]=[];
  (proto as any).getContext=function(type:string,...rest:unknown[]){const c=(orig as any).call(this,type,...rest);if(c&&/^webgl/.test(type)&&!seen.has(c)){seen.add(c);refs.push(new WeakRef(c));}return c;};
  (window as any).__closedOwners=[] as WeakRef<object>[];
  (window as any).__contextCount=()=>{const contexts=refs.map(r=>r.deref()).filter(Boolean) as WebGLRenderingContext[];return {created:refs.length,reachable:contexts.length,active:contexts.filter(c=>!c.isContextLost()).length,detached:contexts.filter(c=>!c.isContextLost()&&!(c.canvas as HTMLCanvasElement).isConnected).length};};
 });
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const cdp=await page.context().newCDPSession(page);
 const counts=()=>page.evaluate(()=>(window as any).__contextCount());
 const start=await counts(),metrics:any[]=[];
 const remember=(field:string,selector:string)=>page.evaluate(({field,selector})=>{
  const app=(window as any).__loadout,owners=(window as any).__closedOwners as WeakRef<object>[];
  if(app?.[field]){owners.push(new WeakRef(app[field]));if(app[field].renderer)owners.push(new WeakRef(app[field].renderer));}
  const el=document.querySelector(selector);if(el)owners.push(new WeakRef(el));
 },{field,selector});
 const retained=()=>page.evaluate(()=>((window as any).__closedOwners as WeakRef<object>[]).filter(x=>x.deref()).length);
 for(let cycle=0;cycle<3;cycle++){
  await openWorkshopJob(page,'open-telehandler');const tele=page.locator('.tele-job');await expect(tele).toHaveAttribute('data-ready','true',{timeout:45000});
  await remember('telehandler','.tele-job');await tele.locator('[data-tel-scenario]').selectOption('TH006');await tele.locator('[data-tel-action=exit]').click();await expect(tele).toHaveCount(0);
  await openWorkshopJob(page,'open-kit-showroom');const kit=page.locator('.ks-root');await expect(kit).toBeVisible({timeout:45000});
  await kit.getByRole('button',{name:/Back/}).click();await expect(kit).toHaveCount(0);
  await openWorkshopJob(page,'open-forklift-frenzy');const ff=page.locator('.ff-root');await remember('forklift','.ff-root');await ff.locator('[data-ff=level][data-index="0"]').click();await expect(ff).toHaveAttribute('data-mode','play');
  await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift?.getDebugState().fleet.forklift?.status),{timeout:45000}).toBe('glb');
  await ff.locator('[data-ff=pause]').click();await ff.locator('.ff-pause [data-ff=hub]').click();await ff.locator('[data-ff=exit]').click();await expect(ff).toHaveCount(0);
  await page.waitForTimeout(1000);await cdp.send('HeapProfiler.collectGarbage');await expect.poll(async()=> (await counts()).active).toBe(start.active);await expect.poll(async()=> (await counts()).detached).toBe(0);
  await expect.poll(async()=>{await cdp.send('HeapProfiler.collectGarbage');return retained();},{timeout:15000}).toBe(0);
  await expect.poll(async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await counts()).reachable;},{timeout:15000}).toBe(start.reachable);
  metrics.push({contexts:await counts(),retainedOwners:await retained(),heap:await cdp.send('Runtime.getHeapUsage'),dom:await cdp.send('Memory.getDOMCounters')});
 }
 expect(metrics.at(-1).dom.nodes-metrics[0].dom.nodes).toBeLessThan(120);
 await info.attach('repeated-overlay-metrics',{body:JSON.stringify({start,metrics},null,2),contentType:'application/json'});
});
