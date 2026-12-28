import {F25,ForkliftAssist,ForkliftMotion,axle,wrapAngle,type AssistStep,type CargoProfile,type StillagePose} from '../../src/plant/forklift-motion';
/** What the player can see at one look at the screen. `clock` is the game's own
 * running time, so everything here is reckoned in game seconds: a machine that
 * draws three pictures a second is driven by the same rules as a quick one. */
export type Look={clock:number;x:number;z:number;heading:number;fork:number;speed:number;/** the steering wheel, -1 to 1 */wheel:number;carrying:boolean;stillage:StillagePose};
/** What the hands hold until the next look. */
export type Held={steer:number;throttle:number;lift:number};
export const LET_GO:Held={steer:0,throttle:0,lift:0};
const TICK=1/40,STEER=[-1,0,1],GO=[-1,0,1];
/** Hands that think ahead. What they do now reaches the machine `delay` later
 * and stays put for `span`, until the next look. So the driver first works out
 * where the machine will be by then under what is held already, then holds
 * whatever best matches driving that whole stretch attentively. It knows the
 * drawing and the machine, never the game's insides, and only ever gives the
 * same stick or keys a player has. */
export class SteadyDriver{
 /** Measured game seconds between looks, and until a control takes effect. */
 span=.02;delay=0;
 private assist:ForkliftAssist;private held:Held=LET_GO;private clock=-1;private m:ForkliftMotion;private still=0;private was='';
 constructor(steps:readonly AssistStep[],private keys:boolean,cargo?:CargoProfile){this.m=new ForkliftMotion(0,0,0,cargo);this.assist=new ForkliftAssist(steps.map(s=>({...s})));}
 get step(){return this.assist.step;}
 /** Driving forwards at this moment. */
 get pushing(){return this.held.throttle>0&&this.assist.step?.kind==='drive';}
 /** Thinks about this move only: the next one is not begun until this one is seen done. */
 private clone(){const a=Object.assign(Object.create(Object.getPrototypeOf(this.assist)) as ForkliftAssist,this.assist);return Object.assign(a,{steps:this.assist.steps.slice(0,this.assist.steps.indexOf(this.assist.step!)+1)});}
 private roll(from:ForkliftMotion,box:StillagePose|null,seconds:number,hands:(m:ForkliftMotion,dt:number)=>Held){
  const m=new ForkliftMotion(0,0,0,from.cargo);m.restore(from.save());Object.assign(m.pose,from.pose);let s=box;
  for(let left=seconds;left>1e-6;){const dt=Math.min(TICK,left);s=m.step(hands(m,dt),dt,[],[],s).stillage;left-=dt;}
  return m;
 }
 /** Nothing held, for when the job says wait. */
 rest(look:Look):Held{this.clock=look.clock;return this.held=LET_GO;}
 decide(look:Look):Held{
  const past=this.clock<0?0:Math.max(0,look.clock-this.clock),{m,assist}=this,box=look.carrying?null:look.stillage;this.clock=look.clock;
  Object.assign(m.pose,{x:look.x,z:look.z,heading:look.heading,fork:look.fork,speed:look.speed,steer:look.wheel});m.carrying=look.carrying;
  // The lever moves the forks this far between two looks: near enough is half of it.
  const s=assist.step,near=Math.max(.025,F25.liftSpeed*this.span*.55);
  if(s?.kind==='fork'&&Math.abs(s.top-m.pose.fork)<near)m.pose.fork=s.top;
  // Seldom looking up, nobody drives flat out: a set distance per look at most.
  if(s?.kind==='drive'){const steps=assist.steps as (AssistStep&{speed?:number;full?:number})[],q=steps[steps.indexOf(s)];q.full??=q.speed??(s.reverse?1.25:2.1);const slow=(q.full<1?REACH*.6:REACH)/(this.span+this.delay);if(q.speed||slow<q.full)q.speed=Math.min(q.full,Math.max(.3,slow));}
  // Up against something with next to nothing left to go: that is as far as it goes.
  const at=[look.x,look.z,look.heading].map(n=>n.toFixed(2)).join();this.still=at===this.was&&this.held.throttle?this.still+past:0;this.was=at;
  if(s?.kind==='drive'&&this.still>.8){const a=axle(m.pose),end=s.path[s.path.length-1];if(Math.hypot(end.x-a.x,end.z-a.z)<.16)(s as {path:unknown}).path=[{x:a.x-(end.x-a.x),z:a.z-(end.z-a.z)},{x:a.x,z:a.z}];}
  assist.input(m,look.stillage,past);if(!assist.step)return this.held=LET_GO;
  const start=this.roll(m,box,this.delay,()=>this.held),span=Math.max(this.span,.012);
  let n=0,steer=0,throttle=0,lift=0;const ahead=this.clone(),ideal=this.roll(start,box,span,(q,dt)=>{const i=ahead.input(q,look.stillage,dt);n+=dt;steer+=i.steer*dt;throttle+=i.throttle*dt;lift+=i.lift*dt;return i;});
  steer/=n;throttle/=n;lift=Math.abs(lift/n)>(this.span>.1?.4:.05)?Math.sign(lift):0;if(assist.step.kind!=='drive'&&assist.step.kind!=='fork'&&n)lift=assist.step.kind==='pick'?1:look.carrying?-1:0;
  // From a standstill a driver who means to move gives it enough to move.
  const go0=Math.abs(start.pose.speed)<.05&&Math.abs(throttle)>1e-3?Math.sign(throttle):0;if(go0&&Math.abs(throttle)<.1)throttle=go0*.1;
  if(!this.keys)return this.held={steer,throttle,lift};
  // Keys are all or nothing: of the ways to hold W A S D now, and once more
  // when looking up again, the pair that stays nearest to where a careful
  // driver would have the machine.
  const turned=(q:ForkliftMotion)=>q.pose.heading-q.pose.speed*q.pose.steer*.09,
   off=(q:ForkliftMotion,w:ForkliftMotion)=>{const a=axle(w.pose),b=axle(q.pose);return (b.x-a.x)**2+(b.z-a.z)**2+(.35*(q.pose.speed-w.pose.speed))**2+(1.1*wrapAngle(turned(q)-turned(w)))**2+(.05*(q.pose.steer-w.pose.steer))**2;},
   try9=(from:ForkliftMotion,want:ForkliftMotion,gos:readonly number[])=>STEER.flatMap(st=>gos.map(go=>{const end=this.roll(from,box,span,()=>({steer:st,throttle:go,lift:0}));return {end,held:{steer:st,throttle:go,lift},cost:off(end,want)+1e-7*(Math.abs(st)+Math.abs(go))};}));
  const first=try9(start,ideal,go0?[go0]:GO);let best=first[0],least=Infinity;
  const later=span>.08?this.roll(ideal,box,span,(q,dt)=>ahead.input(q,look.stillage,dt)):null;
  for(const t of first){const c=t.cost+(later?Math.min(...try9(t.end,later,GO).map(q=>q.cost)):0);if(c<least){least=c;best=t;}}
  return this.held=best.held;
 }
}
/** Metres covered between one look and the next taking effect, at most. */
export const REACH=.42;
