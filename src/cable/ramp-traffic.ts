import {pedestrianClear,pedestrianRoute,pedestrianSegmentClear,PEDESTRIAN_RADIUS,type PedestrianSolid} from '../render/pedestrian-nav';
import type {StageWalk} from '../changeover/stage-walk';
import type {Pt} from './cable-line';
import {PIECE} from './cable-plan';
/** Two people and wide things in their arms, in one yard. Whoever has a ramp
 * says which way they are going, the way anybody does on site, and that strip
 * is theirs until they are past. The one with their hands free goes round it,
 * or waits outside it. Nobody works it out nose to nose. */
type Box=Pt&{yaw:number};
const HALF=PIECE.len/2,DEEP=PIECE.wide/2;
/** Clear space between a ramp and anybody else, on top of the room a body takes. */
const AIR=.12;
/** How far a ramp's corners reach from the feet of whoever turns round with it. */
const SWING=Math.hypot(.62+DEEP,HALF);
/** A ramp in the arms, as something to walk round. */
export const heldRamp=(p:Box,air=0):PedestrianSolid=>({id:'held',x:p.x,z:p.z,halfX:HALF+air,halfZ:DEEP+air,yaw:p.yaw});
/** The strip somebody with a ramp is about to walk, `ahead` being the places they go through, and the circle they turn round in first. */
export function roadOf(by:StageWalk,ahead:readonly Pt[],turning:boolean):PedestrianSolid[]{
 const out:PedestrianSolid[]=[];let a:Pt=by;
 for(const b of ahead){const d=Math.hypot(b.x-a.x,b.z-a.z);if(d<.05)continue;const x=(b.x-a.x)/d,z=(b.z-a.z)/d,l=d+.62+DEEP;out.push({id:'road',x:a.x+x*l/2,z:a.z+z*l/2,halfX:HALF+AIR,halfZ:l/2,yaw:Math.atan2(x,z)});a=b;}
 if(turning)out.push({id:'turn',x:by.x,z:by.z,halfX:SWING*.8,halfZ:SWING*.8,yaw:by.heading});return out;
}
/** From the nearest edge of a ramp to a point. */
export const fromRamp=(p:Box,q:Pt)=>{const c=Math.cos(p.yaw),n=Math.sin(p.yaw),x=q.x-p.x,z=q.z-p.z;return Math.hypot(Math.max(0,Math.abs(x*c-z*n)-HALF),Math.max(0,Math.abs(x*n+z*c)-DEEP));};
/** Which way to come round from one heading to another without sweeping past somebody who is standing at `them`. */
export const roundBy=(from:number,to:number,them:number)=>{const m=(a:number)=>((a-from)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);return m(them)<m(to)?-1:1;};
/** Ramp against ramp: true while there is daylight between them. */
export function rampsApart(a:Box,b:Box,air=.17){
 const ax=(p:Box)=>[{x:Math.cos(p.yaw),z:-Math.sin(p.yaw)},{x:Math.sin(p.yaw),z:Math.cos(p.yaw)}],A=ax(a),B=ax(b),dx=b.x-a.x,dz=b.z-a.z,half=(n:Pt,o:Pt[])=>HALF*Math.abs(n.x*o[0].x+n.z*o[0].z)+DEEP*Math.abs(n.x*o[1].x+n.z*o[1].z);
 return [...A,...B].some(n=>Math.abs(dx*n.x+dz*n.z)>half(n,A)+half(n,B)+air);
}
/** Places near by to stand out of somebody's road, best first: to the side of it rather than on ahead, and not in a corner. */
export function refuge(from:Pt,road:readonly PedestrianSolid[],walls:readonly PedestrianSolid[],nearest=.3):Pt[]{
 const way=road[0].yaw??0,all:{p:Pt;cost:number}[]=[];
 for(let r=nearest;r<3.8;r+=.35)for(let i=0;i<20;i++){const a=i*Math.PI/10,p={x:from.x+Math.sin(a)*r,z:from.z+Math.cos(a)*r};if(!pedestrianClear(p,road,PEDESTRIAN_RADIUS+.03)||!pedestrianClear(p,walls,PEDESTRIAN_RADIUS+.05))continue;all.push({p,cost:r+(pedestrianClear(p,walls,1.2)?0:1)+Math.max(0,Math.cos(a-way)-.3)*1.5+(pedestrianSegmentClear(from,p,walls)?0:1.5)});}
 return all.sort((a,b)=>a.cost-b.cost).slice(0,6).map(o=>o.p);
}
/** A way to a place that keeps out of a road altogether. */
export const wayRound=(from:Pt,to:Pt,road:readonly PedestrianSolid[],walls:readonly PedestrianSolid[])=>pedestrianRoute(from,to,[...walls,...road]);
/** The last place along a way that is still clear of a road, if it is worth walking to. */
export function asFarAs(from:Pt,way:readonly Pt[]|null,road:readonly PedestrianSolid[]):Pt|null{let last:Pt=from,gone=0;for(const b of way?.slice(1)??[]){const a=last,d=Math.hypot(b.x-a.x,b.z-a.z);for(let k=.1;k<d+.1;k+=.1){const u=Math.min(1,k/(d||1)),p={x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};if(!pedestrianClear(p,road,PEDESTRIAN_RADIUS+.06))return gone>.6?last:null;gone+=Math.hypot(p.x-last.x,p.z-last.z);last=p;}}return gone>.6?last:null;}
