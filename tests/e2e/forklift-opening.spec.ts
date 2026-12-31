import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
/** Jim must not talk over a still screen. The same run also says where the time goes while the first level opens. */
test('Jim starts after the first forklift level is on screen, and the opening time is measured',async({page},info)=>{
 test.setTimeout(120000);await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');
 await page.evaluate(()=>{
  const w=window as any,job=w.__loadout.forklift,start=performance.now(),m=w.__opening={lines:[] as {at:number;drawn:boolean}[],stalls:[] as number[][],calls:{} as Record<string,{n:number;ms:number}>,start,shown:0};
  const add=(name:string,ms:number)=>{const c=m.calls[name]??={n:0,ms:0};c.n+=1;c.ms+=ms;};
  const wrap=(o:any,key:string,name:string)=>{const f=o?.[key];if(typeof f!=='function')return;o[key]=function(...a:unknown[]){const t=performance.now();try{return f.apply(this,a);}finally{add(name,performance.now()-t);}};};
  const drawn=new WeakSet<object>();let using:object|null=null;const kind=(k:string)=>/Shader|Program|Uniform|Attrib/.test(k)?'shader build and set-up':/tex|mipmap|pixelStore/i.test(k)?'pictures to the graphics chip':/buffer/i.test(k)?'shapes to the graphics chip':/draw|clear/i.test(k)?'drawing':'other graphics calls';
  const gl=WebGL2RenderingContext.prototype as any;for(const k of Object.getOwnPropertyNames(gl)){const d=Object.getOwnPropertyDescriptor(gl,k);if(d&&typeof d.value==='function'&&k!=='constructor')wrap(gl,k,kind(k));}
  // Which draws cost the time: the very first with each shader (the phone finishing the shader), or all the rest?
  const use=gl.useProgram;gl.useProgram=function(q:object|null){using=q;return use.call(this,q);};
  for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=gl[k];gl[k]=function(...a:unknown[]){const t=performance.now();const r=f.apply(this,a);const first=Boolean(using&&!drawn.has(using));if(using)drawn.add(using);add(first?'first draw with a shader':'every later draw',performance.now()-t);return r;};}
  for(const k of ['buildLevelWorld','startLevel','update'])wrap(job,k,'[whole] '+k);wrap(job.renderer,'render','[whole] render');wrap(JSON,'parse','reading model lists (JSON)');
  const ac=(window.AudioContext??w.webkitAudioContext)?.prototype;const decode=(Object.getPrototypeOf(ac)?.decodeAudioData?Object.getPrototypeOf(ac):ac);
  if(decode?.decodeAudioData){const f=decode.decodeAudioData;decode.decodeAudioData=function(...a:unknown[]){const t=performance.now(),r=f.apply(this,a);add('sound decoding, call only',performance.now()-t);return r;};}
  let last=start;(function beat(){const now=performance.now();if(now-last>200)m.stalls.push([Math.round(last-start),Math.round(now-last)]);last=now;setTimeout(beat,10);})();
  (function shown(){const r=document.querySelector<HTMLElement>('.ff-root');if(r?.dataset.mode==='play'&&r.dataset.warming===undefined)m.shown=Math.round(performance.now()-start);else setTimeout(shown,10);})();let was='';new MutationObserver(()=>{const l=document.querySelector<HTMLElement>('.audio-subtitle-layer'),now=l?.dataset.visible==='true'?l.dataset.event??'':'';if(now!==was&&now==='forklift.start')m.lines.push({at:Math.round(performance.now()-start),drawn:document.querySelector<HTMLElement>('.ff-root')?.dataset.drawn==='true'});was=now;}).observe(document.body,{subtree:true,attributes:true,childList:true});
 });
 await page.locator('.ff-level[data-index="0"]').click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__opening.lines.length),{timeout:60000}).toBe(1);
 await page.waitForTimeout(5000);
 const seen=await page.evaluate(()=>{const {start,...m}=(window as any).__opening;const ps=(window as any).__loadout.forklift.renderer.info.programs;return {...m,programs:ps.length,names:ps.map((q:any)=>q.name+' x'+q.usedTimes)};});
 for(const c of Object.values(seen.calls) as {ms:number}[])c.ms=Math.round(c.ms);
 console.log('OPENING '+info.project.name+' '+JSON.stringify(seen));
 expect(seen.lines).toHaveLength(1);expect(seen.lines[0].drawn).toBe(true);
 const over=(seen.stalls as number[][]).filter(([at,ms])=>at+ms>seen.lines[0].at+100&&at<seen.lines[0].at+3000&&ms>700);
 const bare=(seen.stalls as number[][]).filter(([at,ms])=>at>=seen.shown&&ms>700);expect(bare,'the picture stops after the yard is shown').toEqual([]);
 expect(over,'the picture stops while Jim is talking').toEqual([]);
});
