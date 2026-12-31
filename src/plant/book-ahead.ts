import {StageWalk,facingPace,ease} from '../changeover/stage-walk';
import {penetration,wrapAngle,type Pt} from './forklift-motion';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
/** Rule 2: nobody, and nothing in anybody's hands, goes through anybody else. Nobody here
 * dodges anybody step by step. Before they set off they look at where everybody else will be,
 * for how long, and take the way that gets them there soonest without meeting: straight on,
 * straight on a moment later, or round. Then they walk exactly that. Any job on foot can use it. */
export type Pose=Pt&{heading:number};
/** A piece of floor: a box, or a circle when it has `r`. */
export type Floor=Pt&{hx:number;hz:number;yaw:number;r?:number};
/** What somebody takes up so many seconds from now. */
export type Later=(ahead:number)=>readonly Floor[];
/** Seconds between two looks. */
export const TICK=.05;
export const disc=(p:Pt,r:number):Floor=>({x:p.x,z:p.z,hx:r,hz:r,yaw:0,r});
/** A box straight in front of somebody, from so far to so far. */
export const ahead=(w:Pose,half:number,from:number,to:number):Floor=>{const m=(from+to)/2;return {x:w.x+Math.sin(w.heading)*m,z:w.z+Math.cos(w.heading)*m,hx:half,hz:(to-from)/2,yaw:w.heading};};
function meets(a:Floor,b:Floor,spare:number):boolean{
 const dx=b.x-a.x,dz=b.z-a.z,far=(a.r??a.hx+a.hz)+(b.r??b.hx+b.hz)+spare*2;if(dx*dx+dz*dz>far*far)return false;
 if(a.r!==undefined&&b.r!==undefined)return dx*dx+dz*dz<(a.r+b.r+spare)**2;
 if(b.r!==undefined)return meets(b,a,spare);
 if(a.r!==undefined){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),x=Math.max(0,Math.abs(dx*c-dz*s)-b.hx),z=Math.max(0,Math.abs(dx*s+dz*c)-b.hz);return x*x+z*z<(a.r+spare)**2;}
 return penetration({x:a.x,z:a.z,hx:a.hx+spare,hz:a.hz+spare,yaw:a.yaw},b)>0;
}
/** Is any of this on any of that? */
export function clash(a:readonly Floor[],b:readonly Floor[],spare=0){for(const p of a)for(const q of b)if(meets(p,q,spare))return true;return false;}
/** How deep any of this is in any of that, counting `spare` all round. Boxes only, as people are drawn. */
export function depth(a:readonly Floor[],b:readonly Floor[],spare:number){let d=0;for(const p of a)for(const q of b)if(meets(p,q,spare))d=Math.max(d,penetration({...p,hx:p.hx+spare,hz:p.hz+spare},q));return d;}
/** People are taken 2 cm larger all round than they are drawn: two of them this far into that are still clear of each other. */
export const TOUCH=.024;
export type Meeting={t:number;who:number;at:Pt};
/** The first time two of them would want the same bit of floor. */
export function meeting(mine:Later,others:readonly Later[],until:number,spare:number,from=0,/** nearer than that already: how near, and it holds for the first second */close:readonly number[]=[]):Meeting|null{
 for(let t=from;t<=until+1e-9;t+=TICK){const a=mine(t);for(let k=0;k<others.length;k++){const b=others[k](t);if(t<1&&close[k]===-1){/* touching: out from them, and never further in on the way */if(clash(a,b,-.012)&&depth(a,b,0)>TOUCH)return {t,who:k,at:b[b.length-1]};if(t<.6)continue;}if(clash(a,b,t<1&&close[k]!==-1?close[k]??spare:t<1?0:spare))return {t,who:k,at:b[b.length-1]};}}return null;
}
/** How near each of them is already, when that is nearer than anybody would walk by. -1: touching. */
export const nearness=(mine:readonly Floor[],others:readonly Later[],usual:number)=>others.map(o=>[usual,.035,.015,0,-.012].find(d=>d<=usual&&!clash(mine,o(0),d))??-1);
/** The whole walk, a look at a time: wait, come round, go, and come round to what is there. `way`: which way to come round first, on the spot. */
export function walkOut(w:Pose,route:readonly Pt[],face:Pt|null,top:number,turn:number,wait=0,way=0):Pose[]{
 let {x,z,heading}=w,left=[...route];const out:Pose[]=[{x,z,heading}];for(let t=0;t<wait-1e-9;t+=TICK)out.push({x,z,heading});
 for(let n=0;n<900;n++){
  if(!left.length){if(!face)break;const to=Math.atan2(face.x-x,face.z-z);if(Math.abs(wrapAngle(to-heading))<.02)break;heading=ease(heading,to,TICK,turn);out.push({x,z,heading});continue;}
  const q=left[0],dx=q.x-x,dz=q.z-z,d=Math.hypot(dx,dz);if(d<1e-6){left=left.slice(1);continue;}const to=Math.atan2(dx,dz),off=wrapAngle(to-heading);
  if(way){if(Math.abs(off)<.3||Math.sign(off)===way&&Math.abs(off)<1)way=0;else{heading=wrapAngle(heading+way*turn*TICK);out.push({x,z,heading});continue;}}
  const go=Math.min(d,top*TICK*facingPace(heading,to));x+=dx/d*go;z+=dz/d*go;heading=ease(heading,to,TICK,turn);if(go>=d-1e-9)left=left.slice(1);out.push({x,z,heading});
 }
 return out;
}
/** Where they are on it at `t`; at the end of it from then on. */
export function poseAt(p:readonly Pose[],t:number):Pose{const f=Math.max(0,Math.min(p.length-1,t/TICK)),i=Math.min(p.length-1,Math.floor(f)),a=p[i],b=p[Math.min(p.length-1,i+1)],u=f-i;return u<1e-9?a:{x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,heading:a.heading+wrapAngle(b.heading-a.heading)*u};}
export const lasts=(p:readonly Pose[])=>(p.length-1)*TICK;
/** Somebody who walks what they have looked over beforehand, or as the stick says. */
export class BookedWalk extends StageWalk{
 plan:Pose[]|null=null;/** seconds into it */at=0;
 book(plan:Pose[]){super.stop();this.plan=plan;this.at=0;this.halt();}
 override stop(){super.stop();this.plan=null;}
 override goTo(to:Pt,face:Pt|null,solids:readonly PedestrianSolid[]){this.plan=null;return super.goTo(to,face,solids);}
 get left(){return this.plan?Math.max(0,lasts(this.plan)-this.at):0;}
 override get arrived(){return this.plan?this.left<=0:super.arrived;}
 override get busy(){return this.plan?this.left>0:super.busy;}
 override get facing(){return this.plan?this.left<=0:super.facing;}
 /** Where the next `dt` takes them. */
 next(dt:number):Pose{return this.plan?poseAt(this.plan,this.at+dt):this;}
 follow(dt:number){const p=this.next(dt);this.x=p.x;this.z=p.z;this.heading=wrapAngle(p.heading);this.at+=dt;}
}
export type Trip={/** what they take up, as they walk it */on:(p:Pose)=>readonly Floor[];/** and from when they are there, seconds after */then:(end:Pose,after:number)=>readonly Floor[];pace:number;turn:number;/** to each side of their own middle */half:number;/** seconds after they are there to look at as well */stay:number};
/** What they take up all along a walk, and after it. */
export const along=(plan:readonly Pose[],trip:Trip,at=0):Later=>{const end=lasts(plan);return t=>{const s=t+at;return s<end?trip.on(poseAt(plan,s)):trip.then(plan[plan.length-1],s-end);};};
const WAITS=[.35,.7,1.1,1.6,2.2,3] as const,SPARE=.06;
/** The soonest way there that meets nobody, or null. `least`: nothing slower than this is any use. */
export function wayThere(w:Pose,to:Pt,face:Pt|null,solids:readonly PedestrianSolid[],others:readonly Later[],trip:Trip,least=99,/** steps taken before anything else, such as straight back off a pallet */back:readonly Pose[]|null=null):Pose[]|null{
 if(back)w=back[back.length-1];
 const close=nearness(trip.on(back?back[0]:w),others,SPARE);let best:Pose[]|null=null,most=least;let first:Pt[]|null=null,met:Meeting|null=null;
 const good=(walk:Pose[])=>{const p=back?[...back.slice(0,-1),...walk]:walk,n=lasts(p);if(n>=most)return null;met=meeting(along(p,trip),others,n+trip.stay,SPARE,0,close);if(!met){best=p;most=n;}return met;};
 /** Something to walk round, drawn in where they are stood beside it already, or are going to be. */
 const box=(at:Pt,want:number):PedestrianSolid|null=>{let r=want;const near=(q:Pt)=>Math.max(Math.abs(q.x-at.x),Math.abs(q.z-at.z))<r+.28;while(r>.1&&(near(w)||near(to)))r-=.06;return r>.1?{id:'somebody',x:at.x,z:at.z,halfX:r,halfZ:r}:null;};
 const search=(walls:PedestrianSolid[],tries:number)=>{for(let k=0;k<tries;k++){
  const way=pedestrianRoute(w,to,walls)?.slice(1);if(!way)return;first??=way;met=null;good(walkOut(w,way,face,trip.pace,trip.turn));const m=met as Meeting|null;if(!m)return;
  // Round where they would have met.
  const wide=Math.max(0,...others[m.who](m.t).map(f=>f.r?0:Math.max(f.hx,f.hz)))/* what they carry is wider than they are */,b=box(m.at,Math.min(.95,trip.half+Math.max(m.t<.4?.35:.45,wide>.5?wide+.08:0)));if(!b)return;walls.push(b);}};
 search([...solids],3);
 // Round everybody and everything that is stood still, all at once.
 if(!best){const still=others.flatMap(o=>{const a=o(0),c=o(2.5);return a.length&&c.length&&Math.hypot(a[0].x-c[0].x,a[0].z-c[0].z)<.05?a.flatMap(f=>box(f,Math.max(f.hx,f.hz)+trip.half+.08)??[]):[];});if(still.length)search([...solids,...still],3);}
 if(first){
  for(const way of [1,-1] as const){met=null;good(walkOut(w,first,face,trip.pace,trip.turn,0,way));}
  for(const s of WAITS){if(s>=most)break;good(walkOut(w,first,face,trip.pace,trip.turn,s));if(best&&lasts(best)<=most&&!met)break;}
 }
 return best;
}
