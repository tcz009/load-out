import {gently,lampHint,seat,type Lamp} from '../src/boom/boom-plan';
import type {BoomMotion} from '../src/boom/boom-motion';
import type {Solid} from '../src/plant/forklift-motion';
const STILL={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0},DT=1/60;
/** A player who does nothing but what the line on the screen says: a third of a second to read and act, the stick right over, and half as far each time they have to come back. */
export function followHints(m:BoomMotion,l:Lamp,solids:readonly Solid[],most=90){
 const heard:string[]=[],words=new Set<string>(),push={lift:1,sway:1,push:1},last={lift:0,sway:0,push:0};let ok=0,time=0,touched=0,first='';
 for(;time<most&&ok<.9;time+=DT){
  const now=seat(m.pose,l),say=now.ok?'':m.pose.raise<.2?'Up you go.':lampHint(now,l.id,m.basket.floor);first||=say;ok=now.ok?ok+DT:0;heard.push(say);const w=heard[heard.length-20]??'';if(w)words.add(w);
  const i=!w?{...STILL}:/^Up/.test(w)?{...STILL,lift:1}:/^Too high/.test(w)?{...STILL,lift:-1}:/right/.test(w)?{...STILL,sway:1}:/left/.test(w)?{...STILL,sway:-1}:/Too close/.test(w)?{...STILL,push:-1}:{...STILL,push:1};
  for(const k of ['lift','sway','push'] as const){const v=i[k];if(v&&last[k]&&v!==last[k])push[k]=Math.max(.2,push[k]/2);if(v)last[k]=v;i[k]*=push[k];}
  m.step(DT,gently(i,now),solids);touched+=m.events.filter(e=>e.kind==='touch'||e.kind==='bump').length;m.events=[];}
 return {there:ok>=.9,time,touched,first,words:[...words]};
}
