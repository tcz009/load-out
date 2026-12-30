import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {ColourWave,WAVE,waveColour} from '../src/render/colour-wave';
const FPS=60,/** most brightness, of 1, that one picture may gain or lose */JUMP=.04,/** light to dark or dark to light, in any one second */CHANGES=3,/** a change in brightness that counts */STEP=.1;
const light=(c:T.Color)=>.2126*c.r+.7152*c.g+.0722*c.b;
/** Brightness, picture by picture, of one place on the wave. */
const run=(wave:ColourWave,seconds:number,height:number,side:number,strength:(t:number)=>number)=>{const c=new T.Color(),own=new T.Color(0x55749a);return Array.from({length:seconds*FPS},(_,i)=>{wave.step(1/FPS,strength(i/FPS));return light(wave.mix(own,height,side,c));});};
const jump=(v:number[])=>Math.max(...v.slice(1).map((x,i)=>Math.abs(x-v[i])));
/** The most changes of direction, each worth counting, inside any one second. */
const changes=(v:number[])=>{const at:number[]=[];let low=v[0],high=v[0],way=0;v.forEach((x,i)=>{low=Math.min(low,x);high=Math.max(high,x);if(way<=0&&x-low>=STEP){way=1;at.push(i);high=x;}else if(way>=0&&high-x>=STEP){way=-1;at.push(i);low=x;}if(way>0)low=x;if(way<0)high=x;});return Math.max(0,...at.map(a=>at.filter(b=>b>=a&&b<a+FPS).length));};
const PLACES=[[0,0],[.5,.5],[1,1],[0,1]] as const;
describe('colour wave',()=>{
 it('the checks below can fail: a strobe is caught by both',()=>{const strobe=Array.from({length:FPS*2},(_,i)=>i%8<4?1:0);expect(jump(strobe)).toBeGreaterThan(JUMP);expect(changes(strobe)).toBeGreaterThan(CHANGES);});
 it('never jumps and never flashes, at the quickest it goes, while the flames keep turning it down',()=>{
  for(const speed of [1,WAVE.speed,50])for(const [h,s] of PLACES)for(const strength of [()=>1,(t:number)=>t%.75<.35?.2:1,(t:number)=>Math.floor(t*FPS)%2])
  {const v=run(new ColourWave({speed,calm:false}),30,h,s,strength);expect(jump(v)).toBeLessThanOrEqual(JUMP);expect(changes(v)).toBeLessThanOrEqual(CHANGES);}
 });
 it('goes all the way round in about three seconds and joins up',()=>{
  const a=new T.Color(),b=new T.Color(),w=new ColourWave({calm:false});for(let i=0;i<WAVE.turn*FPS;i++)w.step(1/FPS,1);w.colour(.3,.2,a);waveColour(0,.3,.2,b);for(const k of ['r','g','b'] as const)expect(a[k]).toBeCloseTo(b[k],3);
  const hues=new Set(Array.from({length:24},(_,i)=>Math.floor(waveColour(i/24,0,0,a).getHSL({h:0,s:0,l:0}).h*6)));expect(hues.size).toBeGreaterThanOrEqual(5);
 });
 it('the foot leads the top by half a second and the sides are a little apart',()=>{
  const a=new T.Color(),b=new T.Color();for(const t of [.1,.9,1.7,2.6]){expect(waveColour((t+WAVE.lead)/WAVE.turn,1,0,a).getHex()).toBe(waveColour(t/WAVE.turn,0,0,b).getHex());expect(waveColour((t+WAVE.apart)/WAVE.turn,0,1,a).getHex()).toBe(waveColour(t/WAVE.turn,0,0,b).getHex());}
 });
 it('is a slow fade for somebody who asked for less motion',()=>{
  const v=run(new ColourWave({calm:true}),60,0,0,()=>1);expect(jump(v)).toBeLessThan(JUMP/2);expect(changes(v.slice(FPS*3))).toBeLessThanOrEqual(1);
  const a=new T.Color(),b=new T.Color(),w=new ColourWave({calm:true});w.colour(0,0,a);for(let i=0;i<FPS;i++)w.step(1/FPS,1);w.colour(0,0,b);expect(Math.max(Math.abs(a.r-b.r),Math.abs(a.g-b.g),Math.abs(a.b-b.b))).toBeLessThan(.3);
 });
 it('at no strength it leaves a colour alone',()=>{const w=new ColourWave({calm:false}),own=new T.Color(0x55749a);w.step(1,0);expect(w.mix(own,.5,.5,new T.Color()).getHex()).toBe(own.getHex());});
});
