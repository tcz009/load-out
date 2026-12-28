import {F25,wrapAngle,type ForkInput} from '../plant/forklift-motion';
import {CHANGES,BATCHES,IN_SEGMENTS,OUT_SEGMENTS,SEGMENTS,type Action,type ExteriorState} from './exterior-plan';
import {PED_CARGO,STATION,StationDrive,approachFor,bayFor,stockFor} from './station-drive';
import {RecoveryDrive} from './station-recovery';
/** The crew's own driver for Station to Stadium. It only ever works the same
 * stick and levers as the player, looking at where things really are, so
 * everything the player can bump into stops it as well. */
type Ask=Partial<ForkInput>;type Go=Generator<Ask,void,void>;
const clamp=(n:number,a=-1,b=1)=>Math.max(a,Math.min(b,n)),{truckX,yardZ,endZ,followGap}=STATION;
/** Forks in the middle of the band where they are ready to lift. */
const HOME=PED_CARGO.forkTip!+PED_CARGO.hz-1,LOW=PED_CARGO.slab-.004,CARRY=.47,OVER=1.4;
/** What the drive is on: when this changes, one move is over. */
export const stationMove=(s:ExteriorState,d:StationDrive|null)=>[s.phase,s.delivered.length,s.returned.length,s.installed.length,s.removed.length,d?[d.vehicle(s),d instanceof RecoveryDrive?d.stage:d.returning,d.loaded,d.forklift.carrying].join():s.transport].join('/');
/** The drawing and the ledger, where there is nothing to drive. */
export function crewStep(s:ExteriorState):Action|null{
 const fit=(t:typeof SEGMENTS[number]):Action=>({type:'fit',id:t.id,count:t.count,turn:t.turn});
 switch(s.phase){
  case 'arrival-build':{const t=IN_SEGMENTS.find(t=>!s.installed.includes(t.id));return t?fit(t):null;}
  case 'arrival':case 'egress':return {type:'advance'};
  case 'change':{const old=CHANGES.find(t=>s.installed.includes(t.id));if(old)return {type:'remove',id:old.id};const t=OUT_SEGMENTS.find(t=>!s.installed.includes(t.id));return t?fit(t):null;}
  case 'clear':{const t=OUT_SEGMENTS.find(t=>s.installed.includes(t.id));return t?{type:'remove',id:t.id}:null;}
  // Only for an old save from before the lorry was driven.
  case 'delivery':{const batch=s.active??BATCHES[s.delivered.length],tag={batch,bay:batch};return s.transport==='flatbed'?{type:'travel',...tag}:s.transport==='crossing'?{type:'hold'}:!s.banksmanReady?{type:'spot'}:{type:s.transport==='yard'?'load':'deliver',...tag};}
  case 'return':{const batch=BATCHES.find(b=>!s.returned.includes(b));return !batch?null:s.banksmanReady?{type:'return',batch,bay:batch}:{type:'spot'};}
  default:return null;
 }
}
export class StationCrew{
 private at='';private run:Go|null=null;private stuck=0;
 clear(){this.at='';this.run=null;this.stuck=0;}
 /** Stood still for a minute, or four minutes on one move: better to hand it back than to grind on. */
 get lost(){return this.stuck>240;}
 input(d:StationDrive,s:ExteriorState,dt:number):ForkInput{
  const key=stationMove(s,d);if(key!==this.at){this.at=key;this.run=null;this.stuck=0;}this.stuck+=dt*(Math.abs(d.forklift.pose.speed)+Math.abs(d.truck.speed)<.03?4:1);
  let step=(this.run??=this.plan(d,s)).next();if(step.done){this.run=this.plan(d,s);step=this.run.next();}
  return {throttle:0,steer:0,lift:0,...step.value??{}};
 }
 private plan(d:StationDrive,s:ExteriorState):Go{
  const v=d.vehicle(s);if(v==='truck')return this.lorry(d);
  const home=d instanceof RecoveryDrive,carrying=d.forklift.carrying;
  if(v==='yard')return !home?carrying?this.ontoDeck(d,yardZ):d.loaded?this.clearOf(d,yardZ):this.pick(d):carrying?this.toStock(d):d.loaded?this.pick(d):this.leave(d,3.72);
  return home?carrying?this.ontoDeck(d,endZ):d.loaded?this.clearOf(d,endZ):this.fetch(d):carrying?this.toBay(d):d.loaded?this.pick(d):this.leave(d,3.85);
 }
 // ---- small moves --------------------------------------------------------
 private *stop(d:StationDrive):Go{while(Math.abs(d.forklift.pose.speed)>.004)yield {};}
 private *forks(d:StationDrive,top:number):Go{for(;;){const off=top-d.forklift.pose.fork;if(Math.abs(off)<.008)return;yield {lift:clamp(off*12)};}}
 /** Keep to a lane, square with the ground, whichever way the machine is going. */
 private lane(d:StationDrive,x:number,dir:number,/** the line of a rack that was not set down square */z=0,yaw=0){const p=d.forklift.pose,off=(p.x-x)*Math.cos(yaw)-(yaw?(p.z-z)*Math.sin(yaw):0),want=yaw+clamp(-off*.35*dir,-.3,.3);return clamp(-dir*wrapAngle(want-p.heading)*3);}
 /** Along the lane until `left` runs out, slowing down for the end. */
 private *along(d:StationDrive,x:number,left:()=>number,top=1):Go{
  while(Math.abs(left())>.03){const l=left(),dir=Math.sign(l);yield {throttle:dir*clamp(Math.abs(l)*.75,.13,top),steer:this.lane(d,x,dir),creep:Math.abs(l)<.6};if(Math.abs(left())<.05)break;}
  yield* this.stop(d);
 }
 /** Over into the next lane: two opposite arcs, square again at the end. */
 private *across(d:StationDrive,x:number,dir:number):Go{
  const p=d.forklift.pose,throttle=.16;
  const arc=function*(angle:number):Go{const sign=Math.sign(angle-p.heading);if(!sign)return;const steer=-dir*sign;while(Math.abs(p.steer-steer)>.01)yield {steer};while(sign*(angle-p.heading)>.002)yield {steer,throttle:throttle*dir};while(Math.abs(p.speed)>.001)yield {steer};};
  if(Math.abs(p.heading)>.04)yield* arc(0);
  const dx=x-p.x,k=1-Math.abs(dx)*Math.tan(F25.maxSteer)/(2*F25.wheelbase);if(Math.abs(dx)<.12)return;
  yield* arc(Math.sign(dx)*dir*Math.acos(clamp(k,.05,1)));yield* arc(0);while(Math.abs(p.steer)>.02)yield {};
 }
 // ---- the work -----------------------------------------------------------
 private *lorry(d:StationDrive):Go{
  const t=d.truck,back=d instanceof RecoveryDrive?d.stage==='haul':d.returning;
  for(;;){const dir=back?-1:1,want=clamp((truckX-t.x)*.4*dir,-.08,.08);yield {throttle:dir,steer:clamp(dir*(want-t.heading)*8)};}
 }
 /** Square up behind the load, forks level with the pockets, in, and take the weight. */
 private *pick(d:StationDrive):Go{
  const p=d.forklift.pose,c=()=>d.cargo,gap=()=>Math.hypot(c().x-p.x,c().z-p.z)*Math.sign(c().z-p.z)-HOME,wide=()=>Math.abs((p.x-c().x)*Math.cos(c().yaw)-(p.z-c().z)*Math.sin(c().yaw))>.07||Math.abs(wrapAngle(p.heading-c().yaw))>.05;
  if(wide()&&gap()<2.2)yield* this.along(d,c().x,()=>c().z-HOME-2.6-p.z,.7);
  yield* this.forks(d,c().y+LOW);
  if(gap()<-.15)yield* this.along(d,p.x,gap,.4);
  while(gap()>.03){const g=gap();yield {throttle:clamp(g*.7,.14,g>3?.8:.45),steer:this.lane(d,c().x,1,c().z,c().yaw),creep:g<1.2};}
  yield* this.stop(d);const from=p.fork;while(!d.forklift.carrying){if(p.fork>from+.2)return;yield {lift:.5};}
 }
 /** The rack out of its bay: into its lane behind it first, never past another one. */
 private *fetch(d:StationDrive):Go{
  const p=d.forklift.pose,c=d.cargo,x=c.x-Math.sin(c.yaw)*3.5;yield* this.forks(d,LOW);
  if(Math.abs(p.x-x)>.4)yield* this.across(d,x,-1);yield* this.pick(d);
 }
 private *ontoDeck(d:StationDrive,z:number):Go{
  const p=d.forklift.pose,c=()=>d.cargo;yield* this.forks(d,Math.max(CARRY,Math.min(p.fork,OVER)));
  if(Math.abs(p.x-truckX)>.4)yield* this.across(d,truckX,1);
  if(p.fork<OVER-.02&&c().z<z-5.5)yield* this.along(d,truckX,()=>z-5.3-c().z);
  yield* this.forks(d,OVER);yield* this.along(d,truckX,()=>z-1.87-c().z,.5);while(d.forklift.carrying)yield {lift:-.7};
 }
 private *clearOf(d:StationDrive,z:number):Go{const p=d.forklift.pose;yield* this.along(d,truckX,()=>z-followGap-.12-p.z,.7);yield* this.forks(d,.25);yield* this.stop(d);}
 private *offDeck(d:StationDrive,z:number):Go{const p=d.forklift.pose;if(p.fork>.6||d.cargo.z>z-3.75){yield* this.forks(d,OVER);yield* this.along(d,truckX,()=>z-3.75-d.cargo.z,.5);yield* this.forks(d,CARRY-.05);}}
 private *toBay(d:StationDrive):Go{
  const p=d.forklift.pose,b=bayFor(d.activeTag),stripe=approachFor(d.activeTag).z;yield* this.offDeck(d,endZ);
  if(Math.abs(p.x-b.x)>.5){if(d.cargo.z>stripe)yield* this.along(d,truckX,()=>stripe-d.cargo.z);yield* this.across(d,b.x,-1);}
  // Square matters more than dead centre: the next one to lift it has to get it between the boards.
  yield* this.along(d,p.x,()=>b.z-d.cargo.z,.4);while(d.forklift.carrying)yield {lift:-.7};
 }
 private *toStock(d:StationDrive):Go{const h=stockFor(d.activeTag);yield* this.offDeck(d,yardZ);yield* this.along(d,h.x,()=>h.z-d.cargo.z);while(d.forklift.carrying)yield {lift:-.7};}
 /** Put down wrong by whoever had it: pick it up again. Right: back clear and stop. */
 private *leave(d:StationDrive,by:number):Go{
  const c=d.cargo,t=d instanceof RecoveryDrive?stockFor(d.activeTag):bayFor(d.activeTag);if(Math.abs(c.x-t.x)>.5||Math.abs(c.z-t.z)>.6){yield* this.pick(d);return;}
  yield* this.along(d,d.forklift.pose.x,()=>c.z-by-d.forklift.pose.z,.5);yield {};
 }
}
