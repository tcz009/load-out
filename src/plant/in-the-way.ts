import type {Pt} from './forklift-motion';
/** A box on the ground, seen from above. */
export type Footprint=Pt&{hx:number;hz:number;yaw?:number};
/** Does the line from the camera to whoever it is watching cross this box, seen from above? `short` is how many metres before them it stops counting. */
export function crosses(eye:Pt,to:Pt,b:Footprint,short=0):boolean{
 const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),turn=(x:number,z:number)=>[x*c-z*n,x*n+z*c],[ex,ez]=turn(eye.x-b.x,eye.z-b.z),[dx,dz]=turn(to.x-eye.x,to.z-eye.z);
 let from=0,end=1-short/Math.max(.01,Math.hypot(dx,dz));
 for(const [e,d,h] of [[ex,dx,b.hx],[ez,dz,b.hz]]){if(Math.abs(d)<1e-6){if(Math.abs(e)>h)return false;continue;}const u=(-h-e)/d,v=(h-e)/d;from=Math.max(from,Math.min(u,v));end=Math.min(end,Math.max(u,v));}
 return from<end;
}
