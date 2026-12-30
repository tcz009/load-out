import {F25,ForkliftAssist,ForkliftMotion,TRAVEL,at,forward,line,overlaps,route,wrapAngle,type AssistStep,type CargoProfile,type ForkInput,type Solid,type StillagePose} from '../plant/forklift-motion';
import {PATH,STACK} from './cable-plan';
/** A forklift sets the pallet of ramps down by the generator, backs off it, and leaves along the public path by the way out.
 * That the ramps come this way is KNOWN, 30 December 2026. GUESS: where it comes from, and which way it leaves.
 * Game maths only: the same motion and the same driving as every other forklift. */
/** The pallet with four ramps on it. `forkTip` is as far as the tines reach, just through the pallet. */
export const RAMP_PALLET:CargoProfile={hx:STACK.hx,hz:STACK.hz,slab:.11,height:.8,loaded:.8,foot:.01,footX:.6,footZ:.4,tineAt:.29,channelBottom:.02,channelWalls:[[0,.099],[-.492,.099],[.492,.099]],engageMin:.6,engageMax:1.2,forkTip:2.36};
/** From the machine's middle to the middle of the load. */
const HOLD=F25.face+STACK.hz+.01,/** how far back it starts */BACK=1,/** the line it leaves along */OUT=(PATH.z0+PATH.z1)/2,/** the line it backs on to */SWING=19.75,GONE=-44;
/** Room it leaves round anybody, and how far ahead it looks. */
const ROOM=.45,AHEAD=1.7;
export type Body={x:number;z:number;hx:number;hz:number;yaw?:number};
export class PalletDrop{
 readonly motion:ForkliftMotion;pallet:StillagePose;input:ForkInput={throttle:0,steer:0,lift:0};/** waiting for somebody to get out of its way */held=false;/** it is on the ground, and stays there */down=false;
 private run:ForkliftAssist;
 constructor(){
  const x=STACK.x,z=STACK.z-HOLD,m=this.motion=new ForkliftMotion(x,z-BACK,0,RAMP_PALLET);m.restore({pose:{...m.pose,fork:RAMP_PALLET.slab+.24},hold:{x:0,z:HOLD,yaw:0},carrying:true,trimmed:false});this.pallet=m.carried();
  const a=F25.frontAxle,home=z+a,steps:AssistStep[]=[
   {kind:'drive',path:line({x,z:home-BACK},{x,z:home}),speed:.9},{kind:'drop'},{kind:'fork',top:.08},
   {kind:'drive',path:route([{x,z:home},{x,z:SWING},{x:x+2.8,z:SWING}],2.4),reverse:true,speed:1.6,forks:{top:TRAVEL.empty,from:1.2}},
   {kind:'drive',path:route([{x:x+2.8,z:SWING},{x:-4,z:OUT},{x:GONE,z:OUT}],6),speed:2.6},
  ];this.run=new ForkliftAssist(steps);
 }
 get pose(){return this.motion.pose;}
 /** Clear of the row where the ramps and the cable go. */
 get past(){return this.pose.x<PATH.mark-3.2;}
 /** On its last leg and going: by the time anybody has walked over with a ramp it is past. */
 get away(){return this.past||this.run.steps.indexOf(this.run.step!)===this.run.steps.length-1&&this.pose.x<-1&&!this.held;}
 /** Out through the gate, tail and all. */
 get out(){return this.pose.x<PATH.x0-2.6;}
 get gone(){return this.run.done||this.pose.x<GONE+3;}
 private boxes(p:{x:number;z:number;heading:number},room=0):Body[]{const load=this.motion.carrying,z1=load?HOLD+STACK.hz:RAMP_PALLET.forkTip!,b=(z0:number,z2:number,hx:number)=>({...at(p,0,(z0+z2)/2),hx:hx+room,hz:(z2-z0)/2+room,yaw:p.heading});return [b(F25.rear,F25.face,F25.half),b(F25.face,z1,load?STACK.hx:.36)];}
 /** What everybody else walks round. */
 solids():Solid[]{return this.boxes(this.pose).map((b,i)=>({id:'forklift'+i,...b}));}
 /** Is anybody where it is about to be? */
 private blocked(want:ForkInput,others:readonly Body[]):boolean{
  const p=this.pose,dir=Math.sign(want.throttle)||Math.sign(p.speed);if(!dir)return false;const bodies=others.map(o=>({...o,yaw:o.yaw??0})),hit=(q:{x:number;z:number;heading:number},room:number)=>this.boxes(q,room).some(b=>bodies.some(o=>overlaps(b as Required<Body>,o)));
  let h=p.heading,a=at(p,0,F25.frontAxle);const ds=AHEAD/6;for(let i=1;i<=6;i++){h-=dir*ds/F25.wheelbase*Math.tan(want.steer*F25.maxSteer);const f=forward(h);a={x:a.x+f.x*dir*ds,z:a.z+f.z*dir*ds};if(hit({x:a.x-f.x*F25.frontAxle,z:a.z-f.z*F25.frontAxle,heading:wrapAngle(h)},ROOM))return true;}return false;
 }
 step(dt:number,others:readonly Body[]){
  if(this.gone||!(dt>0))return;const m=this.motion,want=this.run.input(m,this.down?null:this.pallet,dt);this.held=this.blocked(want,others);this.input=this.held?{...want,throttle:0}:want;
  const r=m.step(this.input,dt,[],[],this.down?null:this.pallet);if(r.stillage)this.pallet=r.stillage;if(r.event==='drop'){this.down=true;this.pallet={x:STACK.x,z:STACK.z,y:0,yaw:STACK.yaw};}
 }
}
