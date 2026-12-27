import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,overlaps,penetration,wrapAngle,type Solid} from '../plant/forklift-motion';
/** Electric scissor lift motion for the native site-scissor-lift model. Pure
 * game maths in metres: no rendering, no storage, not operating guidance.
 *
 * Heading 0 faces +Z and +PI/2 faces +X. The rear axle is fixed. The small
 * front wheels both steer and drive, and turn so far that the machine almost
 * pivots on its back wheels: a short, slow, exact machine, not a forklift. */
export type LiftPose={x:number;z:number;heading:number;/** front wheel speed, + forwards */speed:number;/** front wheel angle, + to the machine's right */steer:number;roll:number;/** platform floor above the ground */floor:number;/** platform speed, + up */rise:number};
/** Every value runs from -1 to 1, so a lever moved a little asks for a little. */
export type LiftInput={throttle:number;steer:number;lift:number;creep?:boolean};
/** Measured from the supplied model. `rail` and `head` are above the platform floor. */
export const LIFT={half:.587,long:1.065,axle:.73,wheelbase:1.46,down:1.19,top:5.6,rail:1.075,head:1.82,maxSteer:1.28,steerRate:2.1,forward:1.5,reverse:1.05,creepForward:.42,creepReverse:.36,accel:1.15,brake:2.6,up:.62,lower:.68,liftAccel:1.1,travel:.02} as const;
/** Where the person stands on the platform while it is up, in the machine's own space. */
export const WORKER={x:0,z:.1,half:.2} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type Rect={x:number;z:number;hx:number;hz:number;yaw:number};
const rectOf=(s:Solid):Rect=>({x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0});
export const liftRect=(p:{x:number;z:number;heading:number},grow=0):Rect=>({x:p.x,z:p.z,hx:LIFT.half+grow,hz:LIFT.long+grow,yaw:p.heading});
const workerRect=(p:LiftPose):Rect=>({...at(p,WORKER.x,WORKER.z),hx:WORKER.half,hz:WORKER.half,yaw:p.heading});
/** Move the fixed back axle by one arc: `go` is front wheel travel, `steer` its angle. */
export function roll(p:{x:number;z:number;heading:number},go:number,steer:number){
 const turn=-go*Math.sin(steer)/LIFT.wheelbase,rear=go*Math.cos(steer),b=at(p,0,-LIFT.axle),mid=p.heading+turn/2,heading=p.heading+turn;
 const x=b.x+rear*Math.sin(mid),z=b.z+rear*Math.cos(mid);return {x:x+LIFT.axle*Math.sin(heading),z:z+LIFT.axle*Math.cos(heading),heading};
}
export type LiftEvent={kind:'bump'|'overhead'|'raised'|'top'|'landed';id:string;/** speed at contact */hit:number};
export class ScissorMotion{
 pose:LiftPose;
 /** What happened in the last step; the caller reads and clears it. */
 events:LiftEvent[]=[];
 private touching=new Set<string>();private refused=false;
 constructor(x:number,z:number,heading:number){this.pose={x,z,heading,speed:0,steer:0,roll:0,floor:LIFT.down,rise:0};}
 /** Right down: the only time the machine will travel. */
 get lowered(){return this.pose.floor<=LIFT.down+LIFT.travel;}
 get stopped(){return Math.abs(this.pose.speed)<.02&&Math.abs(this.pose.rise)<.02;}
 /** How deep the machine is in each solid at a pose. Overhead steel counts only once something reaches it. */
 private depths(p:LiftPose,solids:readonly Solid[]){
  const out=new Map<string,number>(),body=liftRect(p),man=workerRect(p),rail=p.floor+LIFT.rail,head=p.floor+LIFT.head;
  for(const s of solids){
   if(Math.hypot(s.x-p.x,s.z-p.z)>Math.hypot(s.hx,s.hz)+1.3)continue;const y0=s.y0??0,r=rectOf(s);let deep=0;
   if(y0<rail)deep=penetration(body,r);if(!deep&&y0<head&&overlaps(man,r))deep=penetration(man,r);
   if(deep>1e-6)out.set(s.id,Math.max(deep,out.get(s.id)??0));
  }return out;
 }
 /** The solid that stops a move. Something already touching never holds the
  * machine: any move that does not go deeper is allowed, so there is always a way out. */
 private stops(from:LiftPose,to:LiftPose,solids:readonly Solid[]){const was=this.depths(from,solids);for(const [id,d] of this.depths(to,solids))if(d>(was.get(id)??0)+1e-5)return id;return null;}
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
   const next={...p,...roll(p,p.speed*dt,p.steer)},hit=this.stops(p,next,solids);
   if(hit){if(!this.touching.has(hit)){this.touching.add(hit);this.events.push({kind:'bump',id:hit,hit:Math.abs(p.speed)});}p.speed=0;}
   else{p.roll+=p.speed*dt;p.x=next.x;p.z=next.z;p.heading=wrapAngle(next.heading);}
  }
  // The platform waits until the wheels have stopped, then starts and stops gently.
  const still=Math.abs(p.speed)<.03,room=lift>0?LIFT.top-p.floor:p.floor-LIFT.down,near=clamp(room/.22,.16,1);
  const want=still?lift*(lift>0?LIFT.up:LIFT.lower)*near*(creep?.45:1):0,was=p.floor;
  p.rise+=clamp(want-p.rise,-LIFT.liftAccel*dt*(want===0?2.4:1),LIFT.liftAccel*dt*(want===0?2.4:1));
  if(Math.abs(p.rise)>1e-4){
   const floor=clamp(p.floor+p.rise*dt,LIFT.down,LIFT.top),hit=floor>p.floor?this.stops(p,{...p,floor},solids):null;
   if(hit){if(!this.touching.has(hit)){this.touching.add(hit);this.events.push({kind:'overhead',id:hit,hit:p.rise});}p.rise=0;}
   else{p.floor=floor;if(floor<=LIFT.down&&was>LIFT.down){p.rise=0;this.events.push({kind:'landed',id:'platform',hit:0});}else if(floor>=LIFT.top&&was<LIFT.top){p.rise=0;this.events.push({kind:'top',id:'platform',hit:0});}else if(floor===was)p.rise=0;}
  }
  // A contact is one contact until the machine has moved clear of it.
  if(this.touching.size){const near=this.near(solids,.05);for(const id of this.touching)if(!near.has(id))this.touching.delete(id);}
 }
 private near(solids:readonly Solid[],gap:number){const p=this.pose,out=new Set<string>(),r=liftRect(p,gap),up=p.floor+LIFT.rail+gap,head=p.floor+LIFT.head+gap,man=workerRect(p);for(const s of solids){const y0=s.y0??0;if(y0<up&&overlaps(r,rectOf(s))||y0<head&&overlaps({...man,hx:man.hx+gap,hz:man.hz+gap},rectOf(s)))out.add(s.id);}return out;}
 /** Clear of everything where it stands, with a little room to spare. */
 clear(solids:readonly Solid[],gap=0){return this.near(solids,gap).size===0;}
 save(){return {pose:{...this.pose,speed:0,rise:0}};}
 restore(s:{pose:LiftPose}){this.pose={...s.pose,speed:0,rise:0};this.touching.clear();this.events=[];this.refused=false;}
}
/** A spot to stop on, facing `heading`. */
export type Spot={x:number;z:number;heading:number};
/** Where the machine stands compared with a mark: + across to its left, + past the mark. */
export function lineUp(p:{x:number;z:number;heading:number},m:Spot){const dx=p.x-m.x,dz=p.z-m.z,s=Math.sin(m.heading),c=Math.cos(m.heading);return {across:dx*c-dz*s,along:dx*s+dz*c,yaw:wrapAngle(p.heading-m.heading)};}
