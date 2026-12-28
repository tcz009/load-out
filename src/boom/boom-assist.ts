import {overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
import {aimAt,type LampHand} from '../plant/lamp-focus';
import {WayDriver,findWay as wayFor,findWayNow as wayNow,type Place,type Roller} from '../plant/way-finder';
import {BOOM,CLEAR,FOLDED,HOMING,basketOf,boomRect,lineUp,solve,type BoomInput,type BoomMotion,type BoomPose,type Spot} from './boom-motion';
import {WALK,type Crosser} from '../scissor/scissor-plan';
import {BAY,PERSON,lampSpot,seat,turned,type Act,type Lamp,type Park,type ShiftPlan} from './boom-plan';
/** "Crew does it": finds a way across the real field, then takes the boom in
 * easy stages - in, up, round, out - with the same controls the player has. */
const THINK=4,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const ROLLER:Roller={maxSteer:BOOM.maxSteer,wheelbase:BOOM.wheelbase,axle:BOOM.axle,turns:[0,-.24,.24,-.46,.46,-.66,.66],step:.6,cell:.5,tall:FOLDED.height+.1,span:3.1,shape:boomRect,reach:1.15,ease:2,run:6,line:2.2};
export const findWayNow=(from:Place,to:Spot,solids:readonly Solid[],gap?:number)=>wayNow(ROLLER,from,to,solids,gap);
/** Points along the crew's walkway, a third of a metre apart, that a machine stood here would cover. */
const covered=(p:Place,c:Crosser)=>{const out:number[]=[],a=c.path.from,b=c.path.to,r=boomRect(p,.3);for(let u=0;u<=c.length;u+=.33)if(overlaps(r,{x:a.x+(b.x-a.x)*u/c.length,z:a.z+(b.z-a.z)*u/c.length,hx:PERSON,hz:PERSON,yaw:0}))out.push(u);return out;};
const onWalk=(p:Place,c:Crosser)=>covered(p,c).length>0;
/** Seconds until whoever is walking gets to the part of the walkway it will cross. */
function reaches(c:Crosser,on:readonly Place[]){
 const all=on.flatMap(p=>covered(p,c)),lo=Math.min(...all)-.5,hi=Math.max(...all)+.5;if(c.u>=lo&&c.u<=hi)return 0;const toward=c.u<lo===c.dir>0,edge=c.u<lo?lo:hi,hold=Math.max(0,c.wait);
 return hold+(toward?Math.abs(edge-c.u):(c.dir>0?c.length-c.u:c.u)+(c.dir>0?c.length-edge:edge))/WALK+(toward?0:c.path.wait);
}
export type Aim3={slew:number;r:number;floor:number;raise:number;reach:number};
/** The boom that puts the basket at a lamp from where the machine stands, or null when it is out of reach. */
export function boomFor(p:{x:number;z:number;heading:number},l:Lamp):Aim3|null{
 const s=lampSpot(l),dx=s.x-p.x,dz=s.z+BOOM.mount-p.z,r=Math.hypot(dx,dz),k=solve(r,s.floor);return k&&{slew:wrapAngle(Math.atan2(dx,dz)-p.heading),r,floor:s.floor,...k};
}
/** Stick and levers for a wanted basket speed: out from the machine, round it (+ left) and up. */
function levers(p:BoomPose,out:number,round:number,up:number):Partial<BoomInput>{
 const way=p.heading+p.slew,b=basketOf(p),x=Math.sin(way)*out+Math.cos(way)*round,z=Math.cos(way)*out-Math.sin(way)*round,fx=Math.sin(b.heading),fz=Math.cos(b.heading);return {push:x*fx+z*fz,sway:-x*fz+z*fx,lift:up};
}
export type AssistTask={park:Park|null;lamp:Lamp|null;hand:LampHand|null;act:Act|null;shift:ShiftPlan;solids:readonly Solid[];/** the crew member crossing, when there is one */crosser:Crosser|null};
export type AssistOut={input:BoomInput;swing:{pan:number;tilt:number};hold:boolean;thinking:boolean;lost:boolean};
/** How far under its place the basket travels, so nobody's hard hat meets the roof. */
const UNDER=.6;
type Stage='in'|'height'|'swing'|'out'|'up';
export class BoomAssist{
 private think:ReturnType<typeof wayFor>|null=null;/** rolling clear of somebody it has boxed in */private back={go:0,time:0};private way:WayDriver|null=null;private tries=0;private slack=0;/** seconds spent giving way: it settles for a smaller gap in the end */private waited=0;private lost=false;private stage:Stage='in';private for='';
 private parkedOk(p:Place,m:Spot,home:boolean){const e=lineUp(p,m),k=home?.42:.3;return Math.abs(e.across)<=k&&Math.abs(e.along)<=k&&Math.abs(e.yaw)<=(home?.3:.2);}
 next(dt:number,m:BoomMotion,t:AssistTask):AssistOut{
  const zero:BoomInput={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0},out:AssistOut={input:zero,swing:{pan:0,tilt:0},hold:false,thinking:false,lost:this.lost},p=m.pose,home=!t.park,base:Spot=t.park??BAY,both=home||!!t.park?.both,flip=both&&Math.abs(lineUp(p,base).yaw)>1.85,spot=flip?turned(base):base;
  const want=t.lamp?boomFor(p,t.lamp):null,good=!!t.lamp&&seat(p,t.lamp).ok,there=this.parkedOk(p,spot,home)||!!t.lamp&&!m.folded&&!!want||good;
  if(!there||home){if(!m.folded){out.input={...zero,...this.fold(p)};return out;}}
  if(there&&m.stopped||there&&!m.folded){
   if(home)return out;this.think=this.way=null;if(!want){this.lost=out.lost=true;return out;}
   const key='lamp'+t.lamp!.id;if(this.for!==key){this.for=key;this.stage=good?'up':'in';}
   const near=this.reach(p,want);if(near){out.input={...zero,...near};if(!good)return out;}
   if(!m.still||!good||!t.act)return out;if(t.act!=='clamp'){out.hold=true;return out;}
   const h=t.hand;if(!h)return out;const a=aimAt(h.lamp),lim=.24*dt,miss=h.miss;
   out.swing={pan:clamp(a.pan-h.want.pan,-lim,lim),tilt:clamp(a.tilt-h.want.tilt,-lim,lim)};out.hold=miss<t.shift.spot*.7||h.clamp>0&&miss<t.shift.ring;return out;
  }
  this.for='';if(this.lost||there&&!this.way)return out;
  if(this.back.time>0){this.back.time-=dt;out.input={...zero,throttle:this.back.go};return out;}
  if(!this.way){{const c=t.crosser;this.think??=wayFor(c?{...ROLLER,wary:q=>onWalk(q,c)?1:0}:ROLLER,p,spot,t.solids,[.22,.12,.05][Math.min(2,this.tries)]);}out.thinking=true;const until=performance.now()+THINK;let r=this.think.next();while(!r.done&&performance.now()<until)r=this.think.next();if(!r.done)return out;this.think=null;if(!r.value){if(++this.tries>3)this.lost=out.lost=true;return out;}this.way=new WayDriver(ROLLER,r.value);this.slack=0;}
  const w=this.way.input(p);out.input={...zero,throttle:w.throttle,steer:w.steer};if(this.way.done){if(++this.tries>6)this.lost=out.lost=true;this.way=null;return out;}
  // Give way: work out where it will cross the walkway, and go only if it will be over before anybody gets there.
  const c=t.crosser;if(c&&w.throttle&&!onWalk(p,c)){const next=this.way.coming(12),i=next.findIndex(q=>onWalk(q,c));if(i>=0&&i*ROLLER.step<2.6){const run=next.slice(i),stop=run.findIndex(q=>!onWalk(q,c)),on=stop<0?run:run.slice(0,stop),time=(i+on.length)*ROLLER.step/(w.throttle>0?1.35:.95)+1.4;if(reaches(c,on)<time-this.waited*.25){this.waited+=dt;out.input={...out.input,throttle:0};}}else this.waited=0;}
  if(c?.blocked&&onWalk(p,c)&&Math.abs(p.speed)<.05){const k=boomRect(p),f=(c.x-k.x)*Math.sin(p.heading)+(c.z-k.z)*Math.cos(p.heading);this.back={go:f>0?-.6:.6,time:2.2};this.way=null;return {...out,input:zero};}
  // Stuck against something it did not expect: think again from here.
  this.slack=out.input.throttle&&Math.abs(p.speed)<.02?this.slack+dt:0;if(this.slack>2.5){this.slack=0;this.tries++;this.way=null;}
  return out;
 }
 /** In, up out of the way, round to the front, and down. */
 private fold(p:BoomPose):Partial<BoomInput>{
  this.for='';this.stage='in';const b=basketOf(p),wide=Math.abs(p.slew)>HOMING*.5;
  if(p.raise<CLEAR+.02)return wide||p.reach>.12?p.reach>.1&&p.raise>=CLEAR?{reach:-1}:{lift:.6}:{lift:-1};
  if(p.reach>.1)return {reach:-1};
  if(wide){if(b.floor<2.9&&Math.abs(p.slew)>HOMING*1.4)return {lift:1};return levers(p,0,clamp(-p.slew*1.8,-1,1),0);}
  return {lift:-1};
 }
 /** One stage at a time towards a place; null once it is there. */
 private reach(p:BoomPose,w:Aim3):Partial<BoomInput>|null{
  const b=basketOf(p),ds=wrapAngle(w.slew-p.slew),dr=w.r-b.r,dy=w.floor-b.floor,low=w.floor-UNDER,round=clamp(ds*w.r*1.7,-1,1),go=(n:number)=>clamp(n*2.2,-1,1);
  if(this.stage==='in'){if(p.raise<CLEAR+.03)return {lift:1};if(p.reach>.1&&Math.abs(ds)>.05)return {reach:-1};this.stage='height';}
  if(this.stage==='height'){if(Math.abs(low-b.floor)>.06)return {lift:clamp((low-b.floor)*2,-1,1)};this.stage='swing';}
  if(this.stage==='swing'){if(Math.abs(ds)>.012||Math.abs(p.round)>.03)return levers(p,0,round,0);this.stage='out';}
  if(this.stage==='out'){if(Math.abs(dr)>.05)return levers(p,go(dr),clamp(round,-.3,.3),clamp((low-b.floor)*2,-.4,.4));this.stage='up';}
  if(Math.abs(dy)<.05&&Math.abs(dr)<.06&&Math.abs(ds)*w.r<.06)return null;return levers(p,go(dr),clamp(round,-.4,.4),clamp(dy*2.2,-1,1));
 }
}
