import {test,expect} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block'});

test('Field flagship cold and warm scene metrics, cancellation, and cached-template release',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','CDP forced-GC context proof');
 // Four high-poly scene entries on the software renderer can exceed four minutes.
 test.setTimeout(600000);
 // Explicit opt-in for comparative profiling of an unchanged, possibly leaky
 // baseline. Release/CI runs do not set this flag and retain strict assertions.
 const diagnostic=process.env.LOADOUT_FIELD_PROFILE==='1';
 const sampleLabel=process.env.LOADOUT_FIELD_PROFILE_LABEL||'strict-regression';
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{
  const p=HTMLCanvasElement.prototype,original=p.getContext,seen=new WeakSet<object>(),refs:WeakRef<WebGLRenderingContext>[]=[],owners:WeakRef<object>[]=[];
  (p as any).getContext=function(type:string,...args:unknown[]){const c=(original as any).call(this,type,...args);if(c&&/^webgl/.test(type)&&!seen.has(c)){seen.add(c);refs.push(new WeakRef(c));}return c;};
  (window as any).__fieldMetrics=()=>{const contexts=refs.map(r=>r.deref()).filter(Boolean) as WebGLRenderingContext[];return {created:refs.length,reachable:contexts.length,active:contexts.filter(c=>!c.isContextLost()).length,owners:owners.filter(r=>r.deref()).length};};
  (window as any).__rememberField=()=>{const j=(window as any).__loadout?.festivalJob;if(j){owners.push(new WeakRef(j),new WeakRef(j.root));if(j.renderer)owners.push(new WeakRef(j.renderer));}};
 });
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('FIELD_CONSOLE '+m.text());});await boot(page);
 const cdp=await page.context().newCDPSession(page),counts=()=>page.evaluate(()=>(window as any).__fieldMetrics());
 const baseline=await counts(),root=page.getByTestId('field-to-festival'),card=page.getByTestId('home-flagship'),measurements:any[]=[];
 // Exercise the real accessible flagship button. Native pointer activation
 // occasionally vanished on the overloaded software-rendering host, so use the
 // equivalent keyboard activation for the resource probe, not a synthetic call.
 const open=async()=>{await card.focus();await card.press('Enter',{timeout:90000});try{await expect(root).toBeVisible({timeout:60000});}catch(error){console.log('FIELD_OPEN_STATE '+JSON.stringify(await page.evaluate(()=>{const a=(window as any).__loadout;return {screen:a?.screen,opening:a?.overlayOpening,hasJob:!!a?.festivalJob,focused:document.activeElement?.getAttribute('data-testid'),errors:document.querySelector('.toast')?.textContent};})));throw error;}};
 const close=async()=>{await page.evaluate(()=>(window as any).__rememberField());await root.locator('.f2f-head [data-f2f=exit]').click();await expect(root).toHaveCount(0);};
 const collect=async()=>{
  // Identical fixed settle/GC sample for before and after profiling; diagnostic
  // mode never throws for retained objects, so every round stays measurable.
  for(let n=0;n<3;n++){await page.waitForTimeout(350);await cdp.send('HeapProfiler.collectGarbage');}
  const sample={contexts:await counts(),dom:await cdp.send('Memory.getDOMCounters'),heap:await cdp.send('Runtime.getHeapUsage')};
  if(!diagnostic){await expect.poll(async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await counts()).reachable;},{timeout:20000}).toBe(baseline.reachable);await expect.poll(async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await counts()).owners;},{timeout:20000}).toBe(0);}
  return sample;
 };
 const stats=()=>page.evaluate(()=>{const r=(window as any).__loadout.festivalJob.renderer;return {...r.info.render,memory:{...r.info.memory}};});
 for(const [i,step] of [0,45,45,45].entries()){
  await page.evaluate(n=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:n,hardwareChecked:n>8})),step);
  const t=Date.now();await open();const shellMs=Date.now()-t;
  await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:180000});const readyMs=Date.now()-t;await page.waitForTimeout(600);
  const first=await stats();await page.waitForTimeout(700);const settled=await stats();
  const modelCount=await root.getAttribute('data-initial-template-count');
  measurements.push({iteration:i,step,shellMs,readyMs,modelCount,first,settled,idleRenderFrames:settled.frame-first.frame});
  if(!diagnostic){expect(Number(modelCount)).toBe(step===0?5:107);expect(await root.getAttribute('data-required-kit-ready')).toBe('true');}
  if(i===0||i===1)await page.screenshot({path:info.outputPath(`field-${step}.png`)});
  await close();Object.assign(measurements.at(-1),await collect());
  console.log(JSON.stringify({sampleLabel,...measurements.at(-1)}));
 }
 // Cancel while a new renderer is being prepared; no late ready mutation or leaked context.
 await open();await close();await page.waitForTimeout(1500);const cancelled=await collect();
 const report={sampleLabel,viewport:{width:390,height:844},reducedMotion:'reduce',baseline,measurements,cancelled,errors};
 await info.attach('field-performance',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 console.log('FIELD_PROFILE '+JSON.stringify(report));
 if(!diagnostic){expect(errors).toEqual([]);expect(measurements[3].dom.nodes-measurements[1].dom.nodes).toBeLessThan(120);}
});
