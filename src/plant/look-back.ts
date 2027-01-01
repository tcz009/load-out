import * as T from 'three';
/** Rule 75 for somebody who drives standing up: in reverse they turn from the hips and look over the right shoulder, and keep looking a
 * moment after it stops. Radians, radians a second and seconds; the head eases round at a person's pace. */
export const BACK_LOOK={yaw:-.55,neck:-1,turn:1.5,eyes:2.2,wait:.6} as const;
const toward=(v:number,to:number,step:number)=>v+Math.max(-step,Math.min(step,to-v));
export class LookBack{
 private behind=0;/** how far round the hips are */yaw=0;private neck=0;private readonly at=new T.Vector3();
 /** Once a frame. `free`: the hands are on the levers and nothing else. */
 step(dt:number,speed:number,throttle:number,free=true){
  this.behind=!free?0:speed<-.04||throttle<-.05?BACK_LOOK.wait:speed>.04?0:Math.max(0,this.behind-dt);const back=this.behind>0;
  this.yaw=toward(this.yaw,back?BACK_LOOK.yaw:0,dt*BACK_LOOK.turn);this.neck=toward(this.neck,back?BACK_LOOK.neck:0,dt*BACK_LOOK.eyes);
 }
 /** What they look at, for somebody at `p` whose body faces `yaw`; null when they look ahead. */
 from(p:T.Vector3,yaw:number):T.Vector3|null{const a=yaw+this.neck;return Math.abs(this.neck)<.01?null:this.at.set(p.x+Math.sin(a)*6,p.y+1.2,p.z+Math.cos(a)*6);}
}
