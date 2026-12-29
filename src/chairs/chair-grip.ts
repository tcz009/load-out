import * as T from 'three';
import {wrists,type CrewActor} from '../barrier/section-carry';
/** Where hands go on a chair, on its real tubes, in the chair's own frame: up the
 * two back posts, and along the seat rails. Whoever is holding it takes whichever
 * two their arms reach best from where they stand. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A point on a back post, this high above the chair's feet. */
export const post=(s:number,y:number)=>V(s*.19,y,-.18-(y-.392)*Math.tan(16*Math.PI/180));
const rail=(s:number,z:number)=>V(s*.213,.402,z);
/** `low` is how high the chair's feet are: a chair high on a stack is held lower down its posts. */
const places=(low:number)=>{const y=clamp(1.08-low,.45,.7);return [-1,1].flatMap(s=>[post(s,y),rail(s,.17),rail(s,-.02)]);};
const PAIRS:readonly (readonly [number,number])[]=[0,1,2,3,4,5].flatMap(a=>[0,1,2,3,4,5].filter(b=>b>a).map(b=>[a,b] as const));
/** Shoulder to wrist with the arm out. */
export const ARM=.62;
/** One person's hold on one chair: both hands stay on the tubes wherever it goes,
 * and when they have come round it they change grip one hand after the other,
 * so there is always one on it. */
export class Hold{
 private pair=-1;private old=-1;/** 0 to 1 through a change of grip */t=1;private local:T.Vector3[]=[];/** 0 let go, 1 holding */on=0;crouch=0;lean=0;/** bent in further because the arms would not reach */private stoop=0;
 /** Wrists in the person's own frame. `take` runs 0 to 1 as they reach for it. */
 hold(dt:number,a:CrewActor,at:T.Vector3,q:T.Quaternion,take=1){
  const all=places(at.y).map(p=>p.applyQuaternion(q).add(at)),two=(k:number)=>wrists(a,PAIRS[k].map(i=>all[i])),sh=[...a.shoulders].sort((m,n)=>m.x-n.x);
  const cost=(k:number)=>{const w=two(k),wide=w[1].x-w[0].x;return Math.max(w[0].distanceTo(sh[0]),w[1].distanceTo(sh[1]))+Math.max(0,.24-wide)*1.5;};
  let best=this.pair,least=best<0?9:cost(best)-.14;for(let k=0;k<PAIRS.length;k++){const c=cost(k);if(c<least){least=c;best=k;}}
  if(best!==this.pair){this.old=this.on>.5?this.pair:-1;this.pair=best;this.t=this.old<0?1:0;}
  this.t=Math.min(1,this.t+dt/.24);const now=two(best);if(this.t<1){const was=two(this.old);now.forEach((p,i)=>{const k=clamp(this.t*2-i,0,1),u=k*k*(3-2*k);p.copy(was[i].lerp(p,u));});}
  // No arm is ever longer than it is: out of reach, the hand comes off the tube and follows.
  // Before that they bend in further, so the hands stay on.
  const far0=Math.max(...now.map((p,i)=>p.distanceTo(sh[i])));this.stoop=clamp(this.stoop+(far0-.565)*take*dt*(far0>.565?22:3),0,.3);
  now.forEach((p,i)=>{const d=p.distanceTo(sh[i]);if(d>ARM)p.sub(sh[i]).multiplyScalar(ARM/d).add(sh[i]);});
  this.local=now;this.on=take;const far=(now[0].z+now[1].z)/2,y=(now[0].y+now[1].y)/2,k=Math.min(1,dt*12);this.lean+=(clamp((far-.26)*1.2,0,.28)*take+this.stoop-this.lean)*k;this.crouch+=(clamp((1.06-y)/.5,0,1.25)*take-this.crouch)*k;return now;
 }
 /** Hands come away and the back straightens. Undefined once they are down. */
 let(dt:number){if(this.on<=0)return undefined;this.on=Math.max(0,this.on-dt/.2);const k=Math.min(1,dt*9);this.lean-=this.lean*k;this.crouch-=this.crouch*k;this.stoop=0;if(!this.on){this.pair=this.old=-1;return undefined;}return this.local;}
}
/** How far a point in the chair's frame is from the nearest back post or seat rail. */
export function offTube(p:T.Vector3){let best=9;for(const s of [-1,1])for(const [a,b] of [[post(s,.42),post(s,.775)],[rail(s,-.17),rail(s,.205)]] as const)best=Math.min(best,new T.Line3(a,b).closestPointToPoint(p,true,new T.Vector3()).distanceTo(p));return best;}
