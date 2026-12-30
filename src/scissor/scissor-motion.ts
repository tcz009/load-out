import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {rollBy} from '../plant/way-finder';
import {Contacts,lineUp,near,raiseSpeed,type LiftEvent,type LiftInput,type Part,type RaiseRule,type Rect,type Spot} from '../plant/platform-lift';
export {lineUp,type LiftEvent,type LiftInput,type Spot};
/** Electric scissor lift motion for the native site-scissor-lift model. Pure
 * game maths in metres: no rendering, no storage, not operating guidance.
 *
 * Heading 0 faces +Z and +PI/2 faces +X. The rear axle is fixed. The small
 * front wheels both steer and drive, and turn so far that the machine almost
 * pivots on its back wheels: a short, slow, exact machine, not a forklift. */
export type LiftPose={x:number;z:number;heading:number;/** front wheel speed, + forwards */speed:number;/** front wheel angle, + to the machine's right */steer:number;roll:number;/** platform floor above the ground */floor:number;/** platform speed, + up */rise:number};
/** Measured from the supplied model. `rail` and `head` are above the platform floor. */
export const LIFT={half:.587,long:1.065,axle:.73,wheelbase:1.46,down:1.19,top:4.9,rail:1.075,head:1.82,maxSteer:1.28,steerRate:2.1,forward:1.5,reverse:1.05,creepForward:.42,creepReverse:.36,accel:1.15,brake:2.6,up:.62,lower:.68,liftAccel:1.1,travel:.02} as const;
/** Where the person stands on the platform while it is up, in the machine's own space. */
export const WORKER={x:0,z:.1,half:.2} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const liftRect=(p:{x:number;z:number;heading:number},grow=0):Rect=>({x:p.x,z:p.z,hx:LIFT.half+grow,hz:LIFT.long+grow,yaw:p.heading});
export type Aboard={x:number;z:number;half:number};
const workerRect=(p:LiftPose,w:Aboard):Rect=>({...at(p,w.x,w.z),hx:w.half,hz:w.half,yaw:p.heading});
/** What can touch something: the machine under its rails, and the person who stands taller. */
const partsWith=(p:LiftPose,w:Aboard):Part[]=>[{rect:liftRect(p),top:p.floor+LIFT.rail},{rect:workerRect(p,w),top:p.floor+LIFT.head}];
/** Move the fixed back axle by one arc: `go` is front wheel travel, `steer` its angle. */
export const roll=(p:{x:number;z:number;heading:number},go:number,steer:number)=>rollBy(p,go,steer,LIFT);
export class ScissorMotion{
 pose:LiftPose;
 /** What happened in the last step; the caller reads and clears it. */
 events:LiftEvent[]=[];
 private contacts=new Contacts();private refused=false;
 constructor(x:number,z:number,heading:number,/** how high its platform goes */readonly top:number=LIFT.top,/** where the person on it can be */private worker:Aboard=WORKER){this.pose={x,z,heading,speed:0,steer:0,roll:0,floor:LIFT.down,rise:0};}
 private get rule():RaiseRule{return {...LIFT,top:this.top};}
 private parts(p:LiftPose){return partsWith(p,this.worker);}
 /** Right down: the only time the machine will travel. */
 get lowered(){return this.pose.floor<=LIFT.down+LIFT.travel;}
 get stopped(){return Math.abs(this.pose.speed)<.02&&Math.abs(this.pose.rise)<.02;}
 step(dt:number,input:LiftInput,solids:readonly Solid[]){
  if(!(dt>0))return;const p=this.pose,throttle=clamp(input.throttle,-1,1),lift=clamp(input.lift,-1,1),creep=!!input.creep;
  // Real rule kept by the whole game: lower it before relocation.
  const wants=Math.abs(throttle)>.12,may=this.lowered&&Math.abs(p.rise)<.02;
  if(wants&&!may){if(!this.refused){this.refused=true;this.events.push({kind:'raised',id:'platform',hit:Math.abs(throttle)});}}else if(!wants)this.refused=false;
  const steerTo=clamp(input.steer,-1,1)*LIFT.maxSteer;p.steer+=clamp(steerTo-p.steer,-LIFT.steerRate*dt,LIFT.steerRate*dt);
  // The harder the wheels are turned, the slower it goes.
  const slow=1-.42*Math.abs(p.steer)/LIFT.maxSteer;
  p.speed=proportionalDriveSpeed(p.speed,may?throttle:0,dt,LIFT.accel,LIFT.brake,(creep?LIFT.creepForward:LIFT.forward)*slow,(creep?LIFT.creepReverse:LIFT.reverse)*slow,creep);
  if(Math.abs(p.speed)>1e-4){
   const next={...p,...roll(p,p.speed*dt,p.steer)},hit=this.contacts.stops(this.parts(p),this.parts(next),solids);
   if(hit){if(this.contacts.fresh(hit))this.events.push({kind:'bump',id:hit,hit:Math.abs(p.speed)});p.speed=0;}
   else{p.roll+=p.speed*dt;p.x=next.x;p.z=next.z;p.heading=wrapAngle(next.heading);}
  }
  // The platform waits until the wheels have stopped, then starts and stops gently.
  const was=p.floor;p.rise=raiseSpeed(p,Math.abs(p.speed)<.03?lift:0,dt,this.rule,creep);
  if(Math.abs(p.rise)>1e-4){
   const floor=clamp(p.floor+p.rise*dt,LIFT.down,this.top),hit=floor>p.floor?this.contacts.stops(this.parts(p),this.parts({...p,floor}),solids):null;
   if(hit){if(this.contacts.fresh(hit))this.events.push({kind:'overhead',id:hit,hit:p.rise});p.rise=0;}
   else{p.floor=floor;if(floor<=LIFT.down&&was>LIFT.down){p.rise=0;this.events.push({kind:'landed',id:'platform',hit:0});}else if(floor>=this.top&&was<this.top){p.rise=0;this.events.push({kind:'top',id:'platform',hit:0});}else if(floor===was)p.rise=0;}
  }
  this.contacts.settle(this.parts(p),solids);
 }
 /** Clear of everything where it stands, with a little room to spare. */
 clear(solids:readonly Solid[],gap=0){return near(this.parts(this.pose),solids,gap).size===0;}
 save(){return {pose:{...this.pose,speed:0,rise:0}};}
 restore(s:{pose:LiftPose}){this.pose={...s.pose,speed:0,rise:0};this.contacts.clear();this.events=[];this.refused=false;}
}
