import {overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
import {aimAt,type LampHand} from '../plant/lamp-focus';
import {WayDriver,findWay as wayFor,findWayNow as wayNow,rollBy,type Leg,type Place,type Roller} from '../plant/way-finder';
import {giveWay} from '../plant/give-way';
import {BOOM,CLEAR,FOLDED,HOMING,basketOf,boomRect,lineUp,solve,type BoomInput,type BoomMotion,type BoomPose,type Spot} from './boom-motion';
import type {Crosser} from '../scissor/scissor-plan';
import {REACH,BAY,PERSON,lampSpot,seat,turned,type Act,type Lamp,type Park,type ShiftPlan} from './boom-plan';
/** "Crew does it": finds a way across the real field, then takes the boom in
 * easy stages - in, up, round, out - with the same controls the player has. */
const THINK=4,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const ROLLER:Roller={maxSteer:BOOM.maxSteer,wheelbase:BOOM.wheelbase,axle:BOOM.axle,turns:[0,-.24,.24,-.46,.46,-.66,.66],step:.6,cell:.5,tall:FOLDED.height+.1,span:3.1,shape:boomRect,reach:1.15,ease:2,run:6,line:2.2,change:7,back:1.2,sweep:[3.6,5]};
/** Seconds a way takes: every change of direction is a stop, a look round and a slow start. */
export const timeOf=(legs:readonly Leg[])=>legs.reduce((n,l)=>n+l.points.slice(1).reduce((d,q,i)=>d+Math.hypot(q.x-l.points[i].x,q.z-l.points[i].z),0)/(l.gear>0?BOOM.forward:BOOM.reverse),0)+(legs.length-1)*3;
/** The quickest of a few looks: either way round where it may stand both ways, and with a little more or less room. One run in and one correction
 * is good enough to stop looking. In between it hands over the best so far, for a machine that is down and ready to go. */
function* quicker(k:Roller,from:Place,spots:readonly Spot[],solids:readonly Solid[],gap:number):Generator<Leg[]|null,Leg[]|null,void>{
 let best:Leg[]|null=null;for(const room of [gap,gap*.6,gap+.1])for(const to of spots){const g=wayFor(k,from,to,solids,room);let r=g.next();while(!r.done){yield best;r=g.next();}if(r.value&&(!best||timeOf(r.value)<timeOf(best)))best=r.value;if(best&&best.length<3)return best;}
 return best;
}
export const findWayNow=(from:Place,to:Spot,solids:readonly Solid[],gap?:number)=>wayNow(ROLLER,from,to,solids,gap);
const onWalk=(p:Place,c:Crosser,gap=.3)=>{const a=c.path.from,b=c.path.to,r=boomRect(p,gap);for(let u=0;u<=c.length;u+=.33)if(overlaps(r,{x:a.x+(b.x-a.x)*u/c.length,z:a.z+(b.z-a.z)*u/c.length,hx:PERSON,hz:PERSON,yaw:0}))return true;return false;};
export type Aim3={slew:number;r:number;floor:number;raise:number;reach:number};
/** The boom that puts the basket at a lamp from where the machine stands, or null when it is out of reach. */
export function boomFor(p:{x:number;z:number;heading:number},l:Lamp):Aim3|null{
 const s=lampSpot(l),dx=s.x-p.x,dz=s.z+BOOM.mount-p.z,r=Math.hypot(dx,dz),k=solve(r,s.floor);return k&&{slew:wrapAngle(Math.atan2(dx,dz)-p.heading),r,floor:s.floor,...k};
}
/** Stick and levers for a wanted basket speed: out from the machine, round it (+ left) and up. */
function levers(p:BoomPose,out:number,round:number,up:number):Partial<BoomInput>{
 const way=p.heading+p.slew,b=basketOf(p),x=Math.sin(way)*out+Math.cos(way)*round,z=Math.cos(way)*out-Math.sin(way)*round,fx=Math.sin(b.heading),fz=Math.cos(b.heading);return {push:x*fx+z*fz,sway:-x*fz+z*fx,lift:up};
}
export type AssistTask={park:Park|null;/** where it is put away, when that is not the bay */home?:Spot;lamp:Lamp|null;hand:LampHand|null;act:Act|null;shift:ShiftPlan;solids:readonly Solid[];/** the crew member crossing, when there is one */crosser:Crosser|null};
/** What the crew are on: one of these is one "next move". */export type Doing='drive'|'up'|'lamp'|'down'|'home';
export type AssistOut={doing:Doing;input:BoomInput;swing:{pan:number;tilt:number};hold:boolean;thinking:boolean;lost:boolean;/** seconds whoever is about to cross is asked to hold on */stay:number};
/** How far under its place the basket travels, so nobody's hard hat meets the roof. */
const UNDER=2.15-REACH.best;
/** How many things the plain box round the folded machine lies on. */
const touching=(p:Place,solids:readonly Solid[])=>{const k=boomRect(p);let n=0;for(const q of solids)if((q.y0??0)<ROLLER.tall&&overlaps(k,{x:q.x,z:q.z,hx:q.hx,hz:q.hz,yaw:q.yaw??0}))n++;return n;};
const WALKED={shape:boomRect,forward:BOOM.forward,reverse:BOOM.reverse,person:PERSON,line:1};
type Stage='in'|'height'|'swing'|'out'|'up';
export class BoomAssist{
 private think:ReturnType<typeof quicker>|null=null;/** rolling clear of somebody it has boxed in */private back={go:0,time:0};private rolls=0;private way:WayDriver|null=null;private tries=0;private slack=0;private lost=false;private landed=false;private stage:Stage='in';private for='';
 /** `rough` above 1 settles for less exact places: for hands that see a little late, and read where it is to the millimetre: they go a centimetre inside the edge, not on to it */constructor(private rough=1){}
 private parkedOk(p:Place,m:Spot,home:boolean){const e=lineUp(p,m),k=home?.42:.3;return Math.abs(e.across)<=k&&Math.abs(e.along)<=k&&Math.abs(e.yaw)<=(home?.3:.2);}
 next(dt:number,m:BoomMotion,t:AssistTask):AssistOut{
  const zero:BoomInput={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0},out:AssistOut={doing:'drive',input:zero,swing:{pan:0,tilt:0},hold:false,thinking:false,lost:this.lost,stay:0},p=m.pose,home=!t.park,base:Spot=t.park??t.home??BAY,both=home||!!t.park?.both,flip=both&&Math.abs(lineUp(p,base).yaw)>1.85,spot=flip?turned(base):base;
  const want=t.lamp?boomFor(p,t.lamp):null,good=!!t.lamp&&seat(p,t.lamp,this.rough>1?-.01:0).ok,there=this.parkedOk(p,spot,home)||!!t.lamp&&!m.folded&&!!want||good;
  if(!there||home){if(!m.folded){out.doing='down';this.landed=true;out.input={...zero,...this.fold(p)};
    // On the way down they look where to go next, and whoever is about to cross there waits for the machine to be away.
    if(this.low(p)){if(!this.way&&!this.lost&&!this.back.time&&!touching(p,t.solids))this.plan(p,spot,t);out.stay=this.hold(p,spot,t.crosser);}return out;}}
  if(there&&m.stopped||there&&!m.folded){
   out.doing=home?'home':good?'lamp':'up';if(home)return out;this.think=this.way=null;if(!want){this.lost=out.lost=true;return out;}
   const key='lamp'+t.lamp!.id;if(this.for!==key){this.for=key;this.stage=good?'up':'in';}
   const near=this.reach(p,want,good);if(near){out.input={...zero,...near};if(!good)return out;}
   if(!m.still||!good||!t.act)return out;if(t.act!=='clamp'){out.hold=true;return out;}
   const h=t.hand;if(!h)return out;const a=aimAt(h.lamp),lim=.24*dt,miss=h.miss;
   out.swing={pan:clamp(a.pan-h.want.pan,-lim,lim),tilt:clamp(a.tilt-h.want.tilt,-lim,lim)};out.hold=miss<t.shift.spot*.7||h.clamp>0&&miss<t.shift.ring;return out;
  }
  this.for='';if(this.lost||there&&!this.way)return out;
  // Like any driver they let go of the stick once the basket is down: it will not roll before that.
  if(this.landed){this.landed=false;if(this.way){out.stay=this.hold(p,spot,t.crosser);return out;}}
  if(this.back.time>0){this.back.time-=dt;const o=t.crosser,far=rollBy(p,Math.sign(this.back.go)*.8,0,ROLLER);/* never on to whoever is walking behind it */if(!o||!overlaps(boomRect(far,.3),{x:o.x,z:o.z,hx:PERSON,hz:PERSON,yaw:0}))out.input={...zero,throttle:this.back.go};return out;}
  // Nose up against something: the way is planned with one plain box round machine and basket, a little bigger than it is, so roll clear first.
  if(!this.way&&!this.think&&this.rolls<4){const on=(q:Place)=>touching(q,t.solids);if(on(p)){this.rolls++;const back=[.5,1].reduce((n,d)=>n+on(rollBy(p,-d,0,ROLLER)),0),front=[.5,1].reduce((n,d)=>n+on(rollBy(p,d,0,ROLLER)),0);this.back={go:back<=front?-.6:.6,time:1.4};return out;}}
  if(!this.way){out.thinking=true;out.stay=this.hold(p,spot,t.crosser);this.plan(p,spot,t,m.folded);out.lost=this.lost;if(!this.way)return out;}
  const w=this.way.input(p);out.input={...zero,throttle:w.throttle,steer:w.steer};if(this.way.done){if(++this.tries>6)this.lost=out.lost=true;this.way=null;return out;}
  // The people on foot go first. Whoever has not set off yet holds on until it is over.
  const c=t.crosser;if(c){const g=giveWay(p,this.way.rest,c,WALKED);out.stay=g.stay;if(w.throttle)out.input={...out.input,throttle:w.throttle*g.go};}
  if(c?.blocked&&onWalk(p,c)&&Math.abs(p.speed)<.05){const k=boomRect(p),f=(c.x-k.x)*Math.sin(p.heading)+(c.z-k.z)*Math.cos(p.heading);this.back={go:f>0?-.6:.6,time:2.2};this.way=null;return {...out,input:zero};}
  // Stuck against something it did not expect: think again from here.
  this.slack=out.input.throttle&&Math.abs(p.speed)<.02?this.slack+dt:0;if(this.slack>2.5){this.slack=0;this.tries++;this.way=null;if(this.rolls++<4)this.back={go:out.input.throttle>0?-.6:.6,time:1.4};}
  return out;
 }
 /** Looks for the way a little at a time, so the picture never stutters. It keeps clear of both ends of a walkway: somebody waits there, and it would have to wait for them. */
 private plan(p:BoomPose,spot:Spot,t:AssistTask,/** down and ready: the best way so far will do */folded=false){
  const c=t.crosser;this.think??=quicker(c?{...ROLLER,wary:q=>onWalk(q,c)?1:0}:ROLLER,{x:p.x,z:p.z,heading:p.heading},!t.park||t.park.both?[spot,turned(spot)]:[spot],[...t.solids,...c?[c.path.from,c.path.to].map(q=>({id:'walkway',x:q.x,z:q.z,hx:PERSON+.3,hz:PERSON+.3})):[]],[.22,.12,.05][Math.min(2,this.tries)]);const until=performance.now()+THINK;let r=this.think.next();while(!r.done&&performance.now()<until)r=this.think.next();if(!r.done&&!(r.value&&folded))return;this.think=null;
  if(!r.value){if(++this.tries>3)this.lost=true;return;}this.way=new WayDriver(ROLLER,r.value);this.slack=0;
 }
 /** Over the front and on the way in: away in a few seconds. */
 private low(p:BoomPose){return Math.abs(p.slew)<=HOMING*.5;}
 /** How long whoever is about to cross is asked to wait for the next drive: a moment while the way is not known yet, and never when they stand in it. */
 private hold(p:BoomPose,to:Spot,c:Crosser|null){return !c?0:this.way?giveWay(p,this.way.rest,c,WALKED).stay:this.crossing(p,to,c);}
 /** Does a straight line there go over the walkway? */
 private crossing(p:BoomPose,to:Spot,c:Crosser|null){if(!c)return 0;for(let u=0;u<=1;u+=.1)if(onWalk({x:p.x+(to.x-p.x)*u,z:p.z+(to.z-p.z)*u,heading:p.heading},c))return 3;return 0;}
 /** In, up out of the way, round to the front, and down. */
 private fold(p:BoomPose):Partial<BoomInput>{
  this.for='';this.stage='in';const b=basketOf(p),wide=Math.abs(p.slew)>HOMING*.5;
  if(p.raise<CLEAR+.02)return wide||p.reach>.12?p.reach>.1&&p.raise>=CLEAR?{reach:-1}:{lift:.6}:{lift:-1};
  if(p.reach>.1)return {reach:-1};
  if(wide){if(b.floor<2.9&&Math.abs(p.slew)>HOMING*1.4)return {lift:1};return levers(p,0,clamp(-p.slew*1.8,-1,1),0);}
  return {lift:-1};
 }
 /** One stage at a time towards a place; null once it is there. */
 private reach(p:BoomPose,w:Aim3,/** both hands get there from here */good:boolean):Partial<BoomInput>|null{
  const k=this.rough,b=basketOf(p),ds=wrapAngle(w.slew-p.slew),dr=w.r-b.r,dy=w.floor-b.floor,low=w.floor-UNDER,round=clamp(ds*w.r*1.7,-1,1),go=(n:number)=>clamp(n*2.2,-1,1);
  if(this.stage==='in'){if(p.raise<CLEAR+.03)return {lift:1};if(p.reach>.1&&Math.abs(ds)>.05)return {reach:-1};this.stage='height';}
  if(this.stage==='height'){if(Math.abs(low-b.floor)>.06*k)return {lift:clamp((low-b.floor)*2,-1,1)};this.stage='swing';}
  if(this.stage==='swing'){if(Math.abs(ds)>.012*k||Math.abs(p.round)>.03*k)return levers(p,0,round,0);this.stage='out';}
  if(this.stage==='out'){if(Math.abs(dr)>.05*k)return levers(p,go(dr),clamp(round,-.3,.3),clamp((low-b.floor)*2,-.4,.4));this.stage='up';}
  if(good&&Math.abs(dy)<.05*k&&Math.abs(dr)<.06*k&&Math.abs(ds)*w.r<.06*k)return null;return levers(p,go(dr),clamp(round,-.4,.4),clamp(dy*2.2,-1,1));
 }
}
