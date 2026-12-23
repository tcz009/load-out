import {expect,test,vi} from 'vitest';
import {afterfilmDuration,afterfilmFilename,afterfilmMime,afterfilmSupport,recordAfterfilm,wrapFilmTitle} from '../src/venues/afterfilm';
test('uses browser supported format with native extension and safe filenames',()=>{
 expect(afterfilmMime(m=>m==='video/mp4')).toBe('video/mp4');
 expect(afterfilmMime(m=>m==='video/webm;codecs=vp8')).toBe('video/webm;codecs=vp8');
 expect(afterfilmMime(()=>false)).toBe('');
 expect(afterfilmMime(()=>{throw Error('not available');})).toBe('');
 expect(afterfilmFilename('Fête / Our Event!','video/mp4;codecs=avc1')).toBe('load-out-fete-our-event-aftermovie.mp4');
 expect(afterfilmFilename('•••','video/webm')).toBe('load-out-my-event-aftermovie.webm');
});
test('duration and text are bounded; title wraps long words safely',()=>{
 expect([undefined,1,30000,NaN].map(afterfilmDuration)).toEqual([10000,8000,12000,10000]);
 const result=wrapFilmTitle('Future Myth Roller Express',13,t=>t.length);
 expect(result).toEqual(['Future Myth','Roller Express'.slice(0,12)+'…']);
 const long=wrapFilmTitle('Supercalifragilisticexpialidocious',8,t=>t.length);
 expect(long.length).toBe(2);expect(long.at(-1)).toMatch(/…$/);expect(long.every(s=>s.length<=8)).toBe(true);
});
test('unsupported recording rejects rather than returning pretend video',async()=>{
 expect(afterfilmSupport().supported).toBe(false);
 await expect(recordAfterfilm({canvas:{} as HTMLCanvasElement,eventName:'Test',venueName:'Park'})).rejects.toThrow('unavailable');
});
import {DEFAULT_AFTERFILM_SHOTS,normalizeAfterfilmShots,sampleAfterfilmShot} from '../src/venues/afterfilm';
test('director shot plan is ordered, bounded and deterministic',()=>{
 expect(normalizeAfterfilmShots(null)).toEqual(DEFAULT_AFTERFILM_SHOTS);
 const plan=normalizeAfterfilmShots([{id:'detail',weight:2},{id:'fly-in',weight:2},{id:'bad',weight:1}]);
 expect(sampleAfterfilmShot(plan,0)).toEqual({id:'detail',index:0,local:0,eased:0});
 expect(sampleAfterfilmShot(plan,.25)).toEqual({id:'detail',index:0,local:.5,eased:.5});
 expect(sampleAfterfilmShot(plan,.5)).toMatchObject({id:'fly-in',index:1,local:0});
 expect(sampleAfterfilmShot(plan,1)).toMatchObject({id:'fly-in',index:1,local:1,eased:1});
 expect(normalizeAfterfilmShots([{id:'wide-orbit',weight:999}])).toEqual([{id:'wide-orbit',weight:5}]);
});

test('recording clock excludes expensive first render and flushes the last painted frame',async()=>{
 let now=0,first=true,started=-1,stopped=-1,frameId=0;
 const pending=new Map<number,FrameRequestCallback>();
 const track={stop:vi.fn()},stream={getVideoTracks:()=>[track],getTracks:()=>[track]};
 const noop=()=>{};
 const context={fillRect:noop,drawImage:noop,fillText:noop,save:noop,restore:noop,translate:noop,
  createLinearGradient:()=>({addColorStop:noop}),measureText:(text:string)=>({width:10*text.length})};
 class Canvas{width=1280;height=720;getContext(){return context;}captureStream(){return stream;}}
 class Recorder{
  static isTypeSupported(){return true;}
  mimeType='video/mp4';state='inactive';ondataavailable:((e:{data:Blob})=>void)|null=null;onstop:(()=>void)|null=null;onerror:(()=>void)|null=null;
  start(){started=now;this.state='recording';}
  stop(){stopped=now;this.state='inactive';this.ondataavailable?.({data:new Blob(['frame'])});this.onstop?.();}
 }
 const advance=(time:number)=>{now=time;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(cb=>cb(now));};
 try{
  vi.stubGlobal('performance',{now:()=>now});vi.stubGlobal('HTMLCanvasElement',Canvas);vi.stubGlobal('MediaRecorder',Recorder);
  vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{pending.set(++frameId,cb);return frameId;});
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>pending.delete(id));
  vi.stubGlobal('document',{hidden:false,createElement:()=>new Canvas(),addEventListener:noop,removeEventListener:noop});vi.stubGlobal('window',{setTimeout});
  const progress:number[]=[];
  const result=recordAfterfilm({canvas:new Canvas() as unknown as HTMLCanvasElement,eventName:'Slow',venueName:'Park',durationMs:8000,onFrame:()=>{if(first){now+=2600;first=false;}},onProgress:p=>progress.push(p)});
  expect(started).toBe(2600);expect(progress).toEqual([0]);
  advance(3000);expect(progress.at(-1)).toBe(.05);
  advance(10500);expect(stopped).toBe(-1);expect(progress.at(-1)).toBe(.9875);
  advance(10600);expect(progress.at(-1)).toBe(1);expect(stopped).toBe(-1);
  advance(10642);expect(stopped-started).toBe(8042);
  expect((await result).durationMs).toBe(8000);expect(track.stop).toHaveBeenCalledOnce();
 }finally{vi.unstubAllGlobals();}
});
