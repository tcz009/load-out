// Local comparative probe. Normal gameplay navigation, identical fresh storage
// and viewport, 4x CPU slowdown; counts real GL calls per RAF with no screenshot rendering.
import {chromium} from 'playwright';
const url=process.argv[2]??'http://127.0.0.1:4419';
const scenes={
 creative:['open-own-event','creative-event','.ce-view','data-ready','events'],
 pontoon:['open-pontoon-crew','pontoon-job','.pontoon-view','data-rendered-phase'],
 drone:['open-drone-crew','drone-job','.drone-view','data-rendered-cue'],
 nye:['open-nye-crew','nye-job','.nye-view','data-rendered-show'],
 tour:['open-tour-day','tour-day','.tour-view','data-ready'],
 festival:['open-field-to-festival','field-to-festival','.f2f-view','data-visual-kit-ready'],
};
const names=process.argv.slice(3);if(!names.length)names.push('pontoon');
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader']});
try{
 for(const name of names){
  const [action,testId,view,ready,group='events']=scenes[name],ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'no-preference'});const page=await ctx.newPage();
  const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.addInitScript(({view})=>{
   const probe=window.__sceneProbe={frame:-1,frames:new Map(),tasks:[],start:0,firstShell:null,firstLoading:null,firstDraw:null,reset(){this.frames.clear();this.tasks=[];this.start=performance.now();}};
   let stamp=-1;const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(t=>{stamp=t;cb(t);});
   new PerformanceObserver(items=>{for(const entry of items.getEntries())if(entry.startTime>=probe.start)probe.tasks.push(entry.duration);}).observe({entryTypes:['longtask']});
   for(const Proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype].filter(Boolean)){
    for(const f of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
     if(typeof Proto[f]!=='function')continue;const old=Proto[f];Proto[f]=function(...a){
      if(this.canvas instanceof HTMLCanvasElement&&this.canvas.closest(view)){const row=probe.frames.get(stamp)??{calls:0,tri:0};const n=f.includes('Elements')?a[1]:a[2],inst=f.endsWith('Instanced')?(f.includes('Elements')?a[4]:a[3]):1;row.calls++;row.tri+=a[0]===this.TRIANGLES?n/3*inst:0;probe.frames.set(stamp,row);if(probe.firstDraw===null)probe.firstDraw=performance.now();}
      return old.apply(this,a);
     };
    }
   }
  },{view});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.__loadoutReady===true,{},{timeout:60000});await page.locator('[data-action="nav-workshop"]').first().click();await page.locator('#screen-workshop [data-action="workshop-group"][data-group="'+group+'"]').click();
  await page.evaluate(({testId})=>{const p=window.__sceneProbe;p.reset();const watch=()=>{const root=document.querySelector('[data-testid="'+testId+'"]');if(root&&p.firstShell===null)p.firstShell=performance.now();if(root?.querySelector('[data-scene-loading]')&&p.firstLoading===null)p.firstLoading=performance.now();if(p.firstDraw===null)requestAnimationFrame(watch);};requestAnimationFrame(watch);},{testId});
  await page.locator('#screen-workshop [data-action="'+action+'"]').click({timeout:60000});
  const root=page.getByTestId(testId),board=root.locator(view);
  if(ready==='data-ready'||ready==='data-visual-kit-ready')await root.locator('xpath=.').waitFor({state:'visible',timeout:60000});
  await page.waitForFunction(({view,ready,testId})=>{const root=document.querySelector('[data-testid="'+testId+'"]');return (root?.getAttribute(ready)==='true'||root?.querySelector(view)?.hasAttribute(ready))&&window.__sceneProbe.firstDraw!==null;},{view,ready,testId},{timeout:90000});
  if(name==='pontoon'){await board.locator('xpath=.').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('.pontoon-view')?.getAttribute('data-vehicle')==='glb'&&document.querySelector('.pontoon-view')?.getAttribute('data-kit')==='glb',{},{timeout:60000});}
  await page.waitForTimeout(1000);
  const entry=await page.evaluate(()=>{const p=window.__sceneProbe;return {shellMs:p.firstShell===null?null:Math.round(p.firstShell-p.start),loadingMs:p.firstLoading===null?null:Math.round(p.firstLoading-p.start),firstDrawMs:Math.round(p.firstDraw-p.start),settledMs:Math.round(performance.now()-p.start-1000),longestTaskMs:Math.round(Math.max(0,...p.tasks)),longTasks:p.tasks.length,marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('pontoon:')&&e.startTime>=p.start).map(e=>[e.name,Math.round(e.startTime-p.start)]))};});
  await page.evaluate(()=>window.__sceneProbe.reset());await page.waitForTimeout(10000);
  const idle=await page.evaluate(()=>{const p=window.__sceneProbe,frames=[...p.frames.values()];return {durationMs:Math.round(performance.now()-p.start),renders:frames.length,maxDraws:Math.max(0,...frames.map(f=>f.calls)),maxTriangles:Math.round(Math.max(0,...frames.map(f=>f.tri))),longestTaskMs:Math.round(Math.max(0,...p.tasks)),longTasks:p.tasks.length};});
  if(name==='pontoon'){await page.evaluate(()=>window.__sceneProbe.reset());await root.locator('[data-pontoon-action="unload"]').click();await page.waitForTimeout(2500);idle.interaction=await page.evaluate(()=>{const p=window.__sceneProbe,frames=[...p.frames.values()];return {renders:frames.length,maxDraws:Math.max(0,...frames.map(f=>f.calls)),maxTriangles:Math.round(Math.max(0,...frames.map(f=>f.tri))),longestTaskMs:Math.round(Math.max(0,...p.tasks))};});}
  console.log(JSON.stringify({scene:name,url,entry,idle,errors}));await ctx.close();
 }
}finally{await browser.close();}
