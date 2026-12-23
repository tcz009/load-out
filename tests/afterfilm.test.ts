import {expect,test} from 'vitest';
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
