import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {ColourWave,WAVE,ease,waveColour} from '../src/render/colour-wave';
import {flamePattern,lightBeams} from '../src/nye/riverside-art';import {wheelPlace,WHEEL_REST} from '../src/nye/nye-finale';
const FPS=60,/** most brightness, of 1, that one picture may gain or lose */JUMP=.04,/** light to dark or dark to light, in any one second */CHANGES=3,/** a change in brightness that counts */STEP=.1;
const light=(c:T.Color)=>.2126*c.r+.7152*c.g+.0722*c.b;
/** Strong red, the kind that counts by itself: four fifths of the light or more. */
const red=(c:T.Color)=>c.r/(c.r+c.g+c.b)>=.8;
/** One place on the wave, picture by picture. */
const film=(wave:ColourWave,seconds:number,height:number,side:number,strength:(t:number)=>number)=>{const own=new T.Color(0x55749a);return Array.from({length:seconds*FPS},(_,i)=>{wave.step(1/FPS,strength(i/FPS));return wave.mix(own,height,side,new T.Color());});};
const run=(...a:Parameters<typeof film>)=>film(...a).map(light);
/** The most times it goes into or out of strong red inside any one second. */
const reds=(v:T.Color[])=>{const at=v.flatMap((c,i)=>i&&red(c)!==red(v[i-1])?[i]:[]);return Math.max(0,...at.map(a=>at.filter(b=>b>=a&&b<a+FPS).length));};
const jump=(v:number[])=>Math.max(...v.slice(1).map((x,i)=>Math.abs(x-v[i])));
/** The most changes of direction, each worth counting, inside any one second. */
const changes=(v:number[])=>{const at:number[]=[];let low=v[0],high=v[0],way=0;v.forEach((x,i)=>{low=Math.min(low,x);high=Math.max(high,x);if(way<=0&&x-low>=STEP){way=1;at.push(i);high=x;}else if(way>=0&&high-x>=STEP){way=-1;at.push(i);low=x;}if(way>0)low=x;if(way<0)high=x;});return Math.max(0,...at.map(a=>at.filter(b=>b>=a&&b<a+FPS).length));};
const PLACES=[[0,0],[.5,.5],[1,1],[0,1]] as const;
describe('colour wave',()=>{
 it('the checks below can fail: a strobe is caught by both',()=>{const strobe=Array.from({length:FPS*2},(_,i)=>i%8<4?1:0);expect(jump(strobe)).toBeGreaterThan(JUMP);expect(changes(strobe)).toBeGreaterThan(CHANGES);
  /* red and a green just as bright: no light and dark in it, and still caught */const r=new T.Color(1,0,0),g=new T.Color(0,.2126/.7152,0);const flicker=Array.from({length:FPS*2},(_,i)=>i%8<4?r:g);expect(changes(flicker.map(light))).toBe(0);expect(reds(flicker)).toBeGreaterThan(CHANGES);});
 it('never jumps and never flashes, at the quickest it goes, while the flames keep turning it down',()=>{
  for(const speed of [1,WAVE.speed,50])for(const [h,s] of PLACES)for(const strength of [()=>1,(t:number)=>t%.75<.35?.2:1,(t:number)=>Math.floor(t*FPS)%2])
  {const f=film(new ColourWave({speed,calm:false}),30,h,s,strength),v=f.map(light);expect(jump(v)).toBeLessThanOrEqual(JUMP);expect(changes(v)).toBeLessThanOrEqual(CHANGES);expect(reds(f)).toBeLessThanOrEqual(CHANGES);}
  /* and the red is really there to be counted */expect(film(new ColourWave({calm:false}),6,0,0,()=>1).some(red)).toBe(true);
 });
 it('beams that hold their own strength are as calm, coming out of white and going back to it',()=>{
  for(const speed of [1,WAVE.speed]){const wave=new ColourWave({speed,calm:false}),white=new T.Color(0xcfe0ff);let k=0;const f=Array.from({length:FPS*20},(_,i)=>{const t=i/FPS;k=ease(k,t>1&&t<16?1:0,1/FPS);wave.step(1/FPS,t%3<1.5?.65:1);return wave.mix(white,0,.4,new T.Color(),k);}),v=f.map(light);
   expect(f[30].getHex()).toBe(white.getHex());expect(f[FPS*20-1].getHex()).toBe(white.getHex());expect(jump(v)).toBeLessThanOrEqual(JUMP);expect(changes(v)).toBeLessThanOrEqual(CHANGES);expect(reds(f)).toBeLessThanOrEqual(CHANGES);
   /* full colour while the wheel is turned down */expect(Math.min(...f.slice(FPS*4,FPS*15).map(c=>Math.min(c.r,c.g,c.b)/Math.max(c.r,c.g,c.b)))).toBeLessThan(.1);expect(Math.max(...f.slice(FPS*4,FPS*15).map(c=>Math.min(c.r,c.g,c.b)/Math.max(c.r,c.g,c.b)))).toBeLessThan(.2);}
 });
 it('the whole finale by the numbers: beams and wheel stay under the limit, and with the flames never go past the flames’ own busiest second',()=>{
  const places=Array.from({length:12},(_,i)=>new T.Vector3(-12+i*2.2,.75,2.75)),beams=lightBeams(places),wave=new ColourWave({calm:false}),white=new T.Color(0xcfe0ff);let k=0,burned=9;
  /* Every beam, every fourth pod, each flame, and a beam with a flame and a pod behind it, which is the most that can add up in one spot. */
  const rows:T.Color[][]=Array.from({length:24+8+15+24},()=>[]);
  for(let i=0;i<FPS*36;i++){const t=i/FPS,c=(t-3.4)%12,/* the order the finale plays them in */flame=(n:number)=>t<=3.4?0:flamePattern([1,3,2,4][Math.floor(c/3)],c%3,n,15);k=ease(k,1,1/FPS);const heat=Array.from({length:15},(_,n)=>flame(n));burned=heat.some(h=>h>.01)?0:burned+1/FPS;wave.step(1/FPS,burned<1.6?.65:1);
   beams.set(1,t,(_,c,x)=>{c.copy(white);wave.mix(c,0,.5+x/26.8,c,k);},()=>true);
   const beam=Array.from({length:24},(_,n)=>{const c=new T.Color();beams.mesh.getColorAt(n,c);return c;}),pod=Array.from({length:8},(_,n)=>wave.mix(WHEEL_REST,...wheelPlace(n/8),new T.Color())),hot=heat.map(h=>new T.Color(1,.62,.25).multiplyScalar(h));
   [...beam,...pod,...hot,...beam.map((c,n)=>c.clone().multiplyScalar(.4).add(pod[n%8].clone().multiplyScalar(.3)).add(hot[n%15].clone().multiplyScalar(.3)))].forEach((c,n)=>rows[n].push(c));}
  const count=rows.map(v=>changes(v.map(light))),fire=count.slice(32,47);
  /* The flames' own patterns are older than the wave, and an end flame makes four changes in its busiest second. Beams and wheel stay under the limit, and all of it together never goes past what the flames do by themselves. */
  const most=Math.max(...fire);expect(most).toBe(4);
  for(const [n,v] of rows.entries()){expect(count[n],'row '+n).toBeLessThanOrEqual(n<32?CHANGES:most);expect(reds(v.map(c=>light(c)<.02?new T.Color(.1,.1,.1):c)),'red, row '+n).toBeLessThanOrEqual(CHANGES);}
  /* next to each other at the same moment: close in colour, and not all the same */const now=rows.slice(0,24).map(v=>v[FPS*9]);expect(new Set(now.map(c=>c.getHex())).size).toBeGreaterThan(8);for(let i=2;i<24;i+=2)expect(Math.max(...(['r','g','b'] as const).map(q=>Math.abs(now[i][q]-now[i-2][q])))).toBeLessThan(.35);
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
 it('switched off, it never takes hold',()=>{const w=new ColourWave({calm:false,on:false}),own=new T.Color(0x55749a);for(let i=0;i<99;i++)w.step(1/FPS,1);expect(w.strength).toBe(0);expect(w.mix(own,.5,.5,new T.Color()).getHex()).toBe(own.getHex());});
 it('at no strength it leaves a colour alone',()=>{const w=new ColourWave({calm:false}),own=new T.Color(0x55749a);w.step(1,0);expect(w.mix(own,.5,.5,new T.Color()).getHex()).toBe(own.getHex());});
});
