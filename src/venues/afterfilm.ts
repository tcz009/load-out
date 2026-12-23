/** Local aftermovie capture: real game pixels only. No network or remote rendering. */
export type Afterfilm={blob:Blob;filename:string;mime:string;durationMs:number};
export type AfterfilmOptions={
 canvas:HTMLCanvasElement;eventName:string;venueName:string;projectId?:string;durationMs?:number;
 signal?:AbortSignal;onProgress?:(progress:number)=>void;onFrame?:(progress:number)=>void;reducedMotion?:boolean;
};
export const AFTERFILM_MAX_BYTES=32*1024*1024;
const MIMES=['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
export const afterfilmDuration=(duration?:number)=>typeof duration==='number'&&Number.isFinite(duration)?Math.max(8000,Math.min(12000,Math.round(duration))):10000;
export function afterfilmMime(supported:(mime:string)=>boolean){return MIMES.find(m=>{try{return supported(m);}catch{return false;}})??'';}
export function afterfilmSupport(){
 if(typeof HTMLCanvasElement==='undefined'||typeof HTMLCanvasElement.prototype.captureStream!=='function'||typeof MediaRecorder==='undefined')return {supported:false,reason:'Video recording is unavailable in this browser. Try the installed app in a supported browser.',mime:''};
 const mime=afterfilmMime(m=>MediaRecorder.isTypeSupported(m));
 return mime?{supported:true,reason:'',mime}:{supported:false,reason:'This browser cannot export a supported video format.',mime:''};
}
const clean=(s:string,max=70)=>String(s??'').replace(/[\u0000-\u001F\u007F]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
export function afterfilmFilename(eventName:string,mime:string){
 const slug=clean(eventName,64).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-+|-+$/g,'').toLowerCase()||'my-event';
 return 'load-out-'+slug+'-aftermovie.'+(mime.toLowerCase().startsWith('video/mp4')?'mp4':'webm');
}
/** Canvas widths are measured using the actual font. Long single words also wrap. */
export function wrapFilmTitle(value:string,maxWidth:number,measure:(text:string)=>number,lines=2){
 const words=clean(value).split(' '),out:string[]=[];let current='';
 for(const word of words){
  const candidate=current?current+' '+word:word;
  if(measure(candidate)<=maxWidth){current=candidate;continue;}
  if(current){
   if(out.length===lines-1){for(const ch of Array.from(' '+word)){if(measure(current+ch+'…')>maxWidth)break;current+=ch;}out.push(current);current='';break;}
   out.push(current);current='';
  }
  for(const char of Array.from(word)){if(current&&measure(current+char)>maxWidth){out.push(current);current='';if(out.length>=lines)break;}current+=char;}
  if(out.length>=lines)break;
 }
 if(current&&out.length<lines)out.push(current);
 const included=out.join('').replace(/\s/g,'');
 if(included.length<clean(value).replace(/\s/g,'').length&&out.length){let last=out[out.length-1];while(last&&measure(last+'…')>maxWidth)last=last.slice(0,-1);out[out.length-1]=last+'…';}
 return out.length?out:['My event'];
}
export function recordAfterfilm(opts:AfterfilmOptions):Promise<Afterfilm>{
 const support=afterfilmSupport();
 if(!support.supported)return Promise.reject(new Error(support.reason));
 if(opts.signal?.aborted)return Promise.reject(new DOMException('Recording cancelled','AbortError'));
 if(!opts.canvas.width||!opts.canvas.height)return Promise.reject(new Error('The 3D view is not ready to record.'));
 if(document.hidden)return Promise.reject(new Error('Keep the game visible while recording.'));
 const durationMs=afterfilmDuration(opts.durationMs);
 const target=document.createElement('canvas'),portrait=opts.canvas.height>opts.canvas.width;
 target.width=portrait?720:1280;target.height=portrait?1280:720;
 const ctx=target.getContext('2d',{alpha:false});
 if(!ctx)return Promise.reject(new Error('Video compositing is unavailable.'));
 const w=target.width,h=target.height,margin=Math.round(w*.055);
 const reduced=opts.reducedMotion??(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 function draw(p:number){
  opts.onFrame?.(p);
  const src=opts.canvas,scale=Math.min(w/src.width,h/src.height),dw=src.width*scale,dh=src.height*scale;
  ctx!.fillStyle='#081222';ctx!.fillRect(0,0,w,h);
  ctx!.drawImage(src,(w-dw)/2,(h-dh)/2,dw,dh);
  const c=ctx!,reveal=reduced?1:Math.min(1,p*12+.08);
  const size=portrait?44:46,brand=portrait?18:19;
  const gradient=c.createLinearGradient(0,0,0,h*.32);gradient.addColorStop(0,'rgba(5,13,24,.90)');gradient.addColorStop(1,'rgba(5,13,24,0)');
  c.fillStyle=gradient;c.fillRect(0,0,w,h*.32);
  c.save();c.globalAlpha=reveal;c.translate(reduced?0:-12*(1-reveal),0);c.textBaseline='top';
  c.font='bold '+brand+'px system-ui, sans-serif';c.fillStyle='#ffd052';c.fillText('LOAD OUT  /  AFTERMOVIE',margin,margin);
  c.fillRect(margin,margin+brand+11,55*reveal,4);
  c.font='bold '+size+'px system-ui, sans-serif';c.fillStyle='#fffaf0';
  const lines=wrapFilmTitle(clean(opts.eventName)||'My event',w-margin*2,t=>c.measureText(t).width,2);
  lines.forEach((t,i)=>c.fillText(t,margin,margin+brand+28+i*(size+6)));
  c.font='600 '+Math.round(size*.5)+'px system-ui, sans-serif';c.fillStyle='#dce7f4';
  c.fillText(clean(opts.venueName)||'My venue',margin,margin+brand+32+lines.length*(size+6),w-margin*2);
  c.restore();
  if(!reduced&&p<.025){c.fillStyle='rgba(255,246,207,'+(Math.max(0,.18*(1-p/.025)))+')';c.fillRect(0,0,w,h);}
 }
 return new Promise((resolve,reject)=>{
  let stream:MediaStream|undefined,recorder:MediaRecorder|undefined,frame=0,deadline=0,settled=false,stopping=false,bytes=0;
  let chunks:Blob[]=[];let begun=0,last=-999;
  function cleanup(){
   cancelAnimationFrame(frame);clearTimeout(deadline);
   opts.signal?.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',hidden);
   if(recorder){recorder.ondataavailable=null;recorder.onerror=null;recorder.onstop=null;try{if(recorder.state!=='inactive')recorder.stop();}catch{/* already stopped */}}
   stream?.getTracks().forEach(t=>t.stop());chunks=[];
  }
  function fail(e:unknown){if(settled)return;settled=true;cleanup();reject(e instanceof Error?e:new Error('Video recording failed.'));}
  function abort(){fail(new DOMException('Recording cancelled','AbortError'));}
  function hidden(){if(document.hidden)fail(new Error('Keep the game visible while recording.'));}
  function finish(){if(stopping)return;stopping=true;cancelAnimationFrame(frame);try{recorder?.stop();}catch(e){fail(e);}}
  function tick(now:number){
   if(settled||stopping)return;
   try{
    const progress=Math.max(0,Math.min(1,(now-begun)/durationMs));
    if(now-last>=1000/24||progress>=1){draw(progress);last=now;opts.onProgress?.(progress);}
    // Allow the final painted canvas frame to reach the capture stream before stopping.
    if(progress>=1){frame=requestAnimationFrame(finish);return;}
    frame=requestAnimationFrame(tick);
   }catch(e){fail(e);}
  }
  try{
   // Prepare the first real 3D frame before starting the recording clock. On
   // slower software-rendered devices this render/readback can take seconds.
   draw(0);
   if(opts.signal?.aborted)throw new DOMException('Recording cancelled','AbortError');
   if(document.hidden)throw new Error('Keep the game visible while recording.');
   stream=target.captureStream(24);
   if(!stream.getVideoTracks().length)throw new Error('The browser did not create a video track.');
   recorder=new MediaRecorder(stream,{mimeType:support.mime,videoBitsPerSecond:3500000});
   recorder.ondataavailable=e=>{if(settled||!e.data.size)return;bytes+=e.data.size;if(bytes>AFTERFILM_MAX_BYTES){fail(new Error('The recording is too large to save.'));return;}chunks.push(e.data);};
   recorder.onerror=()=>fail(new Error('The browser stopped recording.'));
   recorder.onstop=()=>{if(settled)return;try{
    const mime=recorder!.mimeType||support.mime;
    const blob=new Blob(chunks,{type:mime});
    if(!blob.size)throw new Error('The recorded video is empty.');
    if(!/^video\/(mp4|webm)(;|$)/i.test(mime))throw new Error('The browser returned an unsupported video format.');
    const result={blob,mime,filename:afterfilmFilename(opts.eventName,mime),durationMs};
    settled=true;cleanup();resolve(result);
   }catch(e){fail(e);}};
   opts.signal?.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',hidden);
   recorder.start(500);begun=performance.now();opts.onProgress?.(0);frame=requestAnimationFrame(tick);
   deadline=window.setTimeout(()=>fail(new Error('Recording timed out. Try again with the game visible.')),durationMs+6000);
  }catch(e){fail(e);}
 });
}
export function downloadAfterfilm(film:Afterfilm){
 if(!film.blob.size)throw new Error('No video to download.');
 const url=URL.createObjectURL(film.blob);const a=document.createElement('a');a.href=url;a.download=film.filename;a.rel='noopener';
 document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
type StoredFilm=Omit<Afterfilm,'blob'>&{projectId:string;savedAt:number;bytes:ArrayBuffer};
const STORE='films',DB='loadout-aftermovies-v1';
function db():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{try{
  const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'projectId'});};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error??new Error('Local video storage unavailable.'));r.onblocked=()=>reject(new Error('Close the other game tab to save video.'));
 }catch(e){reject(e);}});
}
function validProject(id:string){if(typeof id!=='string'||!id.trim()||id.length>128)throw new Error('Invalid project for local video storage.');}
async function storeOperation<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore,onResult:(r:T)=>void)=>void):Promise<T>{
 const connection=await db();
 try{return await new Promise<T>((resolve,reject)=>{
  const tx=connection.transaction(STORE,mode);let result:T;
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error??new Error('Local video storage failed.'));tx.onabort=()=>reject(tx.error??new Error('Video storage was cancelled.'));
  try{fn(tx.objectStore(STORE),r=>{result=r;});}catch(e){try{tx.abort();}catch{/* inert */}reject(e);}
 });}finally{connection.close();}
}
/** Keep up to six most recently saved local films, bounded by total bytes. */
export async function saveAfterfilm(projectId:string,film:Afterfilm){
 validProject(projectId);
 if(!film.blob.size||film.blob.size>AFTERFILM_MAX_BYTES)throw new Error('Invalid video size.');
 const payload=await film.blob.arrayBuffer();
 return storeOperation<void>('readwrite',(s,done)=>{
  const all=s.getAll();all.onsuccess=()=>{
   const prior=(all.result as StoredFilm[]).filter(f=>f.projectId!==projectId).sort((a,b)=>b.savedAt-a.savedAt);
   let bytes=film.blob.size;
   prior.forEach((f,i)=>{bytes+=f.bytes.byteLength;if(i>=5||bytes>64*1024*1024)s.delete(f.projectId);});
   s.put({filename:film.filename,mime:film.mime,durationMs:film.durationMs,bytes:payload,projectId,savedAt:Date.now()});done(undefined);
  };
 });
}
export async function readAfterfilm(projectId:string):Promise<Afterfilm|null>{
 validProject(projectId);return storeOperation('readonly',(s,done)=>{const r=s.get(projectId);r.onsuccess=()=>{const film=r.result as StoredFilm|undefined;done(film?{blob:new Blob([film.bytes],{type:film.mime}),filename:film.filename,mime:film.mime,durationMs:film.durationMs}:null);};});
}
export async function deleteAfterfilm(projectId:string){validProject(projectId);return storeOperation<void>('readwrite',(s,done)=>{s.delete(projectId);done(undefined);});}


export const AFTERFILM_SHOTS=['fly-in','wide-orbit','detail','night-reveal'] as const;
export type AfterfilmShotId=typeof AFTERFILM_SHOTS[number];
export type AfterfilmShot={id:AfterfilmShotId;weight:number};
export const DEFAULT_AFTERFILM_SHOTS:readonly AfterfilmShot[]=[{id:'fly-in',weight:3},{id:'wide-orbit',weight:3},{id:'detail',weight:2},{id:'night-reveal',weight:2}];
/** Ordered shot weights map onto a bounded total capture length. Camera motion
 * and actual scene lighting are intentionally the caller's responsibility. */
export function normalizeAfterfilmShots(raw:unknown):AfterfilmShot[]{
 if(!Array.isArray(raw))return DEFAULT_AFTERFILM_SHOTS.map(s=>({...s}));
 const shots:AfterfilmShot[]=raw.slice(0,6).flatMap(s=>s&&AFTERFILM_SHOTS.includes(s.id)?[{id:s.id,weight:Number.isFinite(s.weight)?Math.max(.5,Math.min(5,s.weight)):1}]:[]);
 return shots.length?shots:DEFAULT_AFTERFILM_SHOTS.map(s=>({...s}));
}
export function sampleAfterfilmShot(plan:readonly AfterfilmShot[],progress:number){
 const shots=normalizeAfterfilmShots(plan),total=shots.reduce((n,s)=>n+s.weight,0);
 const p=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0;
 let remaining=p*total;
 for(let index=0;index<shots.length;index++){
  const shot=shots[index]!;
  if(remaining<shot.weight||index===shots.length-1){
   const local=Math.min(1,Math.max(0,remaining/shot.weight));
   return {id:shot.id,index,local,eased:local*local*(3-2*local)};
  }
  remaining-=shot.weight;
 }
 throw new Error('No camera shot configured.');
}
