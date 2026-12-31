import type {Solid} from '../plant/forklift-motion';
import {TUNNEL} from './end-plan';
import {BOWL_SEGMENTS,bowlPoint,type BowlPlan} from './stadium-bowl';
type Pt={x:number;z:number};
/** The bowl's own shape, stretched until the floor fits inside it, its long way down the pitch. */
export const BOWL={x:-4.2,z:-60.2,across:1.9,up:1.55} as const;
/** A place on the bowl, `t` of the way round and `r` out from its spine, where it is drawn on this floor. */
export const bowlAt=(t:number,r:number):Pt=>{const q=bowlPoint(t,r);return {x:BOWL.x+q.z*BOWL.across,z:BOWL.z-q.x*BOWL.across};};
const mid=(i:number)=>bowlAt((i+.5)/BOWL_SEGMENTS,27);
/** Left out of the seats, for the ways out. */
export const wayThrough=(i:number)=>{const q=mid(i);return q.x>30&&q.z>TUNNEL.z0-1.4&&q.z<-9.5;};
/** Low in front of the wall behind the stand, with the big side and far end up to the roof. */
export const BOWL_PLAN:BowlPlan={grounds:false,open:wayThrough,far:i=>!wayThrough(i),high:i=>{const q=mid(i);return !wayThrough(i)&&q.z<4&&Math.abs(q.z+20)>13;},wall:i=>!wayThrough(i)&&mid(i).z<4};
/** The foot of the first row, and the outside wall. */
const FOOT=25.12,OUTSIDE=41.7;
/** The seats and the concourse behind them, one box for each segment that is drawn, from the same shape. Beside
 * a way out the box is cut in four across the rows, so that its end follows the end of the seats. */
export const SEATING:readonly Solid[]=Array.from({length:BOWL_SEGMENTS},(_,i)=>i).filter(i=>!wayThrough(i)).flatMap(i=>{
 const n=BOWL_SEGMENTS,end=[1,-1].some(d=>wayThrough((i+d+n)%n)),rings=end?[FOOT,27.5,31,35,OUTSIDE]:[FOOT,OUTSIDE];
 return rings.slice(1).map((r1,k)=>{const r0=rings[k],a=bowlAt(i/n,r0),b=bowlAt((i+1)/n,r0),c=bowlAt(i/n,r1),d=bowlAt((i+1)/n,r1),x=(a.x+b.x+c.x+d.x)/4,z=(a.z+b.z+c.z+d.z)/4,yaw=-Math.atan2(b.z-a.z,b.x-a.x);
  const cos=Math.cos(yaw),sin=Math.sin(yaw),deep=Math.abs((c.x-a.x)*sin+(c.z-a.z)*cos),wide=/* the end of the seats fans out: as wide as it gets */end?Math.hypot(d.x-c.x,d.z-c.z):Math.hypot(b.x-a.x,b.z-a.z);
  return {id:'the seats',x,z,hx:wide/2+.02,hz:deep/2,yaw,y0:0,y1:4};});
});
const reach=(s:Solid)=>Math.hypot(s.hx,s.hz);
/** Those near enough to matter. The floor inside is one clear shape, so the rest are never in the way. */
export const seatsBy=(p:Pt,r=6):Solid[]=>SEATING.filter(s=>Math.hypot(s.x-p.x,s.z-p.z)<r+reach(s));
/** Round the part of the floor anybody works on. */
export const SEATS_HERE:readonly Solid[]=SEATING.filter(s=>s.x-reach(s)<40&&s.x+reach(s)>-24&&s.z+reach(s)>-34&&s.z-reach(s)<9);
/** Is this inside the bowl, or in a way out as far as the curtain? */
export const onTheFloor=(p:Pt)=>{const qx=(BOWL.z-p.z)/BOWL.across,qz=(p.x-BOWL.x)/BOWL.across,straight=15.5,r=Math.hypot(Math.max(0,Math.abs(qx)-straight),qz);return r<FOOT||p.x<TUNNEL.curtain&&p.x>30&&p.z>TUNNEL.z0&&p.z<TUNNEL.lorry1;};
