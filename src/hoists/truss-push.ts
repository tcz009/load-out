import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {Contacts,near,type Part} from '../plant/platform-lift';
import {DOLLY,REST,RIDE,TRUSS,dollyAt} from './truss-plan';
/** One truss length on its trolley, pushed from behind. All four castors turn,
 * so the person at the back swings the tail and the nose follows. Same heading
 * rule as every machine: 0 faces +Z, +PI/2 faces +X. Game maths, in metres. */
export type PushPose={x:number;z:number;heading:number;speed:number;turn:number;rolled:number};
export const PUSH={forward:1.35,reverse:.9,creepForward:.45,creepReverse:.4,accel:1.05,brake:2.2,turn:.95,turnAccel:3.2,/** how far behind the end the person walks */behind:.42,person:.24} as const;
export class PushMotion{
 pose:PushPose;events:{id:string;hit:number}[]=[];private contacts=new Contacts();
 constructor(readonly length:number,start:{x:number;z:number;heading:number}){this.pose={...start,speed:0,turn:0,rolled:0};}
 /** The truss rides over anything lower than itself; its dollies and the person pushing do not. */
 static parts(length:number,p:{x:number;z:number;heading:number}):Part[]{return [{rect:{x:p.x,z:p.z,hx:.27,hz:length/2,yaw:p.heading},top:RIDE+TRUSS.size,bottom:RIDE},...dollyAt(length).map(o=>({rect:{...at(p,0,o),...DOLLY,yaw:p.heading},top:RIDE})),{rect:{...at(p,0,-length/2-PUSH.behind),hx:PUSH.person,hz:PUSH.person,yaw:p.heading},top:1.8}];}
 get parts(){return PushMotion.parts(this.length,this.pose);}
 /** Where the person behind it stands. */
 get person(){return at(this.pose,0,-this.length/2-PUSH.behind);}
 step(dt:number,i:{throttle:number;steer:number;creep?:boolean},solids:readonly Solid[]){
  if(!(dt>0))return;const p=this.pose,creep=!!i.creep;
  p.speed=proportionalDriveSpeed(p.speed,i.throttle,dt,PUSH.accel,PUSH.brake,creep?PUSH.creepForward:PUSH.forward,creep?PUSH.creepReverse:PUSH.reverse,creep);
  const roll=Math.min(1,Math.abs(p.speed)/.8),want=-Math.max(-1,Math.min(1,i.steer))*PUSH.turn*(.5+.5*roll)*(this.length>2?.8:1)*(creep?.6:1);p.turn+=Math.max(-PUSH.turnAccel*dt,Math.min(PUSH.turnAccel*dt,want-p.turn));
  const from=this.parts;
  if(Math.abs(p.turn)>1e-4){
   // Turns about a point well forward, because the hands are on the tail.
   const f=this.length*.2,c=at(p,0,f),heading=p.heading+p.turn*dt,q=at({x:c.x,z:c.z,heading},0,-f),hit=this.contacts.stops(from,PushMotion.parts(this.length,{...q,heading}),solids);
   if(hit){if(this.contacts.fresh(hit))this.events.push({id:hit,hit:Math.abs(p.turn)*this.length*.4});p.turn=0;}else{p.x=q.x;p.z=q.z;p.heading=wrapAngle(heading);}
  }
  if(Math.abs(p.speed)>1e-4){
   const q=at(p,0,p.speed*dt),hit=this.contacts.stops(this.parts,PushMotion.parts(this.length,{...q,heading:p.heading}),solids);
   if(hit){if(this.contacts.fresh(hit))this.events.push({id:hit,hit:Math.abs(p.speed)});p.speed=0;}else{p.x=q.x;p.z=q.z;p.rolled+=p.speed*dt;}
  }
  this.contacts.settle(this.parts,solids);
 }
 clear(solids:readonly Solid[],gap=0){return near(this.parts,solids,gap).size===0;}
}
/** Close enough to its place in the run, and slow enough, for the crew to lift it off and set it down. GUESS */
export const DOCK={across:.2,along:.24,yaw:.1,speed:.62} as const;
/** How a length lies compared with its place: + across is towards the front, + along is still to the right of it. */
export function lineUpLength(p:{x:number;z:number;heading:number},x:number){const yaw=wrapAngle(p.heading+Math.PI/2);return {across:p.z,along:p.x-x,yaw:Math.abs(yaw)>Math.PI/2?wrapAngle(yaw+Math.PI):yaw};}
export const docked=(p:PushPose,x:number)=>{const e=lineUpLength(p,x);return Math.abs(e.across)<=DOCK.across&&Math.abs(e.along)<=DOCK.along&&Math.abs(e.yaw)<=DOCK.yaw&&Math.abs(p.speed)<=DOCK.speed;};
/** Height of the underside while the crew lift it off its trolley and set it down; `u` runs from 0 to 1. */
export const setDown=(u:number)=>{const k=Math.max(0,Math.min(1,u)),smooth=(n:number)=>n*n*(3-2*n);return k<.3?RIDE+.08*smooth(k/.3):REST+(RIDE+.08-REST)*(1-smooth((k-.3)/.7));};
