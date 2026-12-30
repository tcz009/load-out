import {driveWay,type Berth} from '../plant/drive-plan';
import {comingAt,footprint} from '../plant/banksman';
import {F25,ForkliftAssist,ForkliftMotion,TRAVEL,axle,forward,line,overlaps,wrapAngle,type AssistStep,type ForkInput,type Pt,type Solid,type StillagePose,type Support} from '../plant/forklift-motion';
import {END_ON,GOODS_IN_Z,LOW_LIFT,PICK_Z,PLATE,START_Z,TRUCK_Z,insideGoodsIn,palletYaw} from './restock-plan';
import {FIXED,HOME,PICKED,RestockCrew} from './restock-crew';
/** The machine among the people: what it can run into, what it has on, and the
 * crew's own way of driving it. No drawing and no stock counting in here. */
const EDGES:readonly Solid[]=[{id:'west yard edge',x:-13,z:-5,hx:.3,hz:30},{id:'east yard edge',x:13,z:-5,hx:.3,hz:30},{id:'south yard edge',x:0,z:19,hx:13,hz:.3}];
export class RestockYard{
 readonly crew=new RestockCrew();readonly motion=new ForkliftMotion(0,START_Z,Math.PI,END_ON);
 /** The pallet the machine is after, or has on. */cargo:StillagePose|null=null;index=0;
 constructor(){this.tell();}
 /** The one waiting on the lift is now the driver's to pick up. */
 offer(k:number){const p=this.crew.pallets[k];this.index=k;this.cargo={x:p.x,y:p.y,z:p.z,yaw:Math.PI};}
 /** Checked in: it belongs to whoever is on the bar's pallet truck. */
 hand(){const k=this.index,at=this.cargo!;this.cargo=null;this.crew.pallets[k].where='bay';this.crew.put(k,{...at,yaw:palletYaw(at)});}
 private tell(){this.crew.machine={pose:this.motion.pose,cargo:this.cargo,carrying:this.motion.carrying};}
 solids():Solid[]{
  const l=this.crew.lorry,y=l.lift,lorry:Solid[]=l.here||l.offset<.01?[{id:'lorry body',x:0,z:-5.7,hx:1.27,hz:4.15,y1:3.8},{id:'lorry cab',x:0,z:TRUCK_Z-1.05,hx:1.27,hz:1.05,y1:3.4},{id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge)/2,hx:PLATE.hx,hz:(PLATE.edge-PLATE.inner)/2,y0:Math.max(0,y-.14),y1:y}]:[];
  return [...FIXED,...EDGES,...lorry,...this.crew.solids(this.cargo?this.index:-1)];
 }
 supports():Support[]{const l=this.crew.lorry;return l.here?[{id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge)/2,hx:PLATE.hx,hz:(PLATE.edge-PLATE.inner)/2,y:l.lift,label:'tail lift'}]:[];}
 onBay(){return !!this.cargo&&insideGoodsIn({...this.cargo,yaw:palletYaw(this.cargo)});}
 /** Drives the machine, then everybody else gets on with it. */
 step(input:ForkInput|null,dt:number){
  let result:ReturnType<ForkliftMotion['step']>|null=null;
  if(input){result=this.motion.step(input,dt,this.solids(),this.supports(),this.cargo);if(result.stillage&&this.cargo){this.cargo=result.stillage;Object.assign(this.crew.pallets[this.index],{x:this.cargo.x,y:this.cargo.y,z:this.cargo.z,yaw:palletYaw(this.cargo),pitch:this.cargo.pitch??0,where:'machine'});}}
  this.tell();this.crew.step(dt);return result;
 }
 /** Nothing of the machine's is over the lift, so the next one can be fetched. */
 get liftClear(){const p=this.motion.pose,f=forward(p.heading),nose=this.motion.carrying?HOME+END_ON.hz:F25.tip,z=Math.min(p.z,p.z+f.z*nose);return z>PLATE.edge+1.2;}
}
export type RestockTask='wait'|'pickup'|'carry'|'clear';
const STILL:ForkInput={throttle:0,steer:0,lift:0};
/** Front axle, for a machine facing the lorry with its pallet's middle here. */
const mark=(z:number)=>z+PICKED;
/** Where it waits for the next one, and where it is clear of the bay. */
export const WAIT_AXLE=START_Z-F25.frontAxle,CLEAR=GOODS_IN_Z+4.9-F25.frontAxle;
/** The bare forks, as something to look out for. */
const BARE={...END_ON,hx:.42,hz:.6},BARE_AT=2.09-F25.frontAxle;
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** How far back it lines up before the forks go in. */
const RUN_UP=2.8;
/** Long enough for any one move. Still driving after this, it is not getting there. */
const LONG=100;
const OPEN:readonly Berth[]=[{x:0,z:11.5,h:Math.PI},{x:0,z:14,h:Math.PI},{x:-1,z:13,h:Math.PI/2},{x:0,z:12,h:-Math.PI/2},{x:-3,z:4,h:Math.PI/2},{x:0,z:11,h:0}];
export class RestockAssist{
 private key='';private queue:(()=>AssistStep[]|null)[]=[];private run:ForkliftAssist|null=null;private rest=0;private tries=0;private jam=0;private held=0;private stuck=0;private round=0;private went=0;private idled=0;private last='';lost=false;
 private way(y:RestockYard,to:Berth):AssistStep[]|null{
  const m=y.motion,p=m.pose,a=axle(p),h=p.heading;if(gap(a,to)<.12&&Math.abs(wrapAngle(h-to.h))<.03)return [];
  // Straight up or down the lane, when that is all it is.
  const f=forward(to.h),dx=to.x-a.x,dz=to.z-a.z,along=dx*f.x+dz*f.z,across=dx*f.z-dz*f.x;if(Math.abs(wrapAngle(h-to.h))<.06&&Math.abs(across)<.12)return [{kind:'drive',path:line(a,to,.2),reverse:along<0,speed:along<0?1.6:2}];
  const go=(there:Berth)=>driveWay({x:a.x,z:a.z,h},there,{solids:y.solids().filter(s=>(s.y0??0)<2),hx:m.carrying?END_ON.hx:.42,front:m.carrying?HOME+END_ON.hz:F25.tip,ok:(_,b)=>Math.abs(b.x)<12&&b.z<18.4}),straight=go(to);if(straight)return straight;
  // Turned right round, or tight in somewhere: by way of open ground, and on from there.
  // Going round and round is not getting there: after a few it is no way at all.
  if(this.round<OPEN.length)for(const by of OPEN){const steps=go(by);if(steps?.length){this.round++;this.queue.unshift(()=>this.way(y,to));return steps;}}
  return null;
 }
 private build(y:RestockYard,t:RestockTask){
  const m=y.motion,low=TRAVEL.empty,q=this.queue=[] as (()=>AssistStep[]|null)[];this.run=null;
  const out=(d:number)=>():AssistStep[]=>{const a=axle(m.pose),f=forward(m.pose.heading);return [{kind:'drive',path:line(a,{x:a.x-f.x*d,z:a.z-f.z*d},.2),reverse:true,speed:1.2}];};
  if(t==='wait')q.push(()=>Math.abs(m.pose.fork-low)<.03?[]:[{kind:'fork',top:low}],()=>this.way(y,{x:0,z:WAIT_AXLE,h:Math.PI}));
  if(t==='pickup'){
   const s=y.cargo!,near=Math.abs(wrapAngle(s.yaw-m.pose.heading))<Math.PI/2?s.yaw:s.yaw+Math.PI,spot=(h:number,back:number)=>{const f=forward(h);return {x:s.x-f.x*(PICKED+back),z:s.z-f.z*(PICKED+back),h};};
   // The end it faces already, if a machine can stand there at all. On the lift one end is inside the lorry.
   const solids=y.solids().filter(o=>(o.y0??0)<2),room=(h:number)=>!footprint(spot(h,RUN_UP),h,BARE,BARE_AT,.01).some(b=>solids.some(o=>overlaps(b,{x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0}))),h=room(near)||!room(near+Math.PI)?near:near+Math.PI,on=spot(h,0),from=spot(h,RUN_UP);
   if(gap(axle(m.pose),on)<RUN_UP-.2)q.push(out(RUN_UP));
   q.push(()=>[{kind:'fork',top:s.y+END_ON.slab-.004}],()=>this.way(y,from),()=>[{kind:'drive',path:line({x:from.x,z:from.z},on,.15),speed:.8},{kind:'pick'}]);
  }
  if(t==='carry')q.push(()=>[{kind:'fork',top:(y.cargo!.z<2?LOW_LIFT:0)+END_ON.slab+TRAVEL.load}],()=>this.way(y,{x:0,z:mark(GOODS_IN_Z),h:Math.PI}),()=>[{kind:'drop'}]);
  if(t==='clear')q.push(()=>{const a=axle(m.pose),f=forward(m.pose.heading);return Math.cos(m.pose.heading)<-.8?[{kind:'drive',path:line(a,{x:a.x,z:CLEAR},.2),reverse:true,speed:1.5}]:[{kind:'drive',path:line(a,{x:a.x-f.x*3,z:a.z-f.z*3},.2),reverse:true,speed:1.4}];});
 }
 /** Moves off along the way it points, then looks for a way again. */
 private backOff(y:RestockYard,t:RestockTask,by:number):ForkInput{
  // The other way next time, and further, if that was no good.
  const n=this.stuck++;by*=(n%2?-1:1)*(1+.25*Math.min(4,n>>1));this.jam=this.held=0;this.lost||=n>11;this.build(y,t);this.queue.unshift(()=>{const p=y.motion.pose,a=axle(p),f=forward(p.heading);return [{kind:'drive',path:line(a,{x:a.x+f.x*by,z:a.z+f.z*by},.2),reverse:by<0,speed:.8}];});return STILL;
 }
 /** Everything on the list is done. Waiting in the right place is fine; anywhere else, or with the job not done, it starts again. */
 private idle(dt:number,y:RestockYard,t:RestockTask):ForkInput{
  const a=axle(y.motion.pose),there=t==='wait'&&gap(a,{x:0,z:WAIT_AXLE})<.3;if(there||(this.idled+=dt)<1)return STILL;
  this.idled=0;this.lost||=++this.stuck>11;this.build(y,t);return STILL;
 }
 next(dt:number,y:RestockYard,t:RestockTask):ForkInput{
  const key=t+y.index;if(key!==this.key){this.key=key;this.held=this.stuck=this.tries=this.round=this.went=this.idled=0;this.lost=false;this.build(y,t);}
  if((this.rest-=dt)>0)return STILL;
  while(!this.run||this.run.done){const make=this.queue[0];if(!make){this.run=null;return this.idle(dt,y,t);}this.queue.shift();const steps=make();if(!steps){this.rest=.6;this.queue.unshift(make);this.lost||=++this.tries>12;/* no way from here: a little way on there may be */return this.tries%3?STILL:this.backOff(y,t,1.5);}this.run=new ForkliftAssist(steps);}
  const m=y.motion,p=m.pose,i=this.run.input(m,y.cargo,dt);if((i.throttle||i.lift)&&(this.went+=dt)>LONG)this.lost=true;
  // Anybody or anything of theirs in front of it, or about to be: it waits.
  if(Math.abs(i.throttle)>.03){
   const soon={...p,speed:Math.sign(i.throttle)*Math.max(.8,Math.abs(p.speed)),steer:i.steer},on=m.carrying?END_ON:BARE,far=m.carrying?PICKED:BARE_AT,theirs=y.crew.solids(y.cargo?y.index:-1).filter(s=>(s.y0??0)<1.5&&!y.crew.pallets.some((g,k)=>g.where!=='cart'&&s.id==='pallet '+(k+1)));
   if(theirs.some(s=>{const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0);return [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]].some(([u,v])=>{const q={x:s.x+u*s.hx*c+v*s.hz*n,z:s.z-u*s.hx*n+v*s.hz*c};if(!comingAt({...p,speed:0},on,far,q,0,.26))return comingAt(soon,on,far,q,1.1,.26);
     // Beside it already: it may go, as long as that is not any nearer.
     const f=forward(p.heading),d=Math.sign(i.throttle)*.25,room=(x:number,z:number)=>[.2,.15,.1,.05,0,-.05].find(r=>!comingAt({...p,x,z,speed:0},on,far,q,0,r))??-1;return room(p.x+f.x*d,p.z+f.z*d)<room(p.x,p.z);});}))
    // They get a while to move. Somebody who is not going to is gone round, from a bit further off.
    return (this.held+=dt)>5?this.backOff(y,t,i.throttle>0?-1.6:1.2):{...STILL,steer:i.steer};
   this.held=Math.max(0,this.held-dt*.25);
  }
  const now=[p.x,p.z,p.heading,p.fork].map(v=>v.toFixed(3)).join();this.jam=now===this.last&&(i.throttle||i.lift)?this.jam+dt:0;this.last=now;if(this.jam>2)return this.backOff(y,t,-1);
  return i;
 }
}
