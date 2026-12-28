import {F25,ForkliftMotion,route,type AssistStep,type ForkPose,type Pt,type Solid} from '../plant/forklift-motion';
import {LOADS} from './toilet-load';
import {DEEP,HALF,HOME_Z,type Kind,type Spot,type Unit} from './toilet-plan';
/** Trips on the forklift for whoever lets the toilet crew drive: only the same
 * stick and lever a player has. And what the machine may not drive through. */
const AXLE=F25.frontAxle,HOME_IN=1.1;
/** Height the forks go in at, and carry at. */
export const PICK=.106,CARRY=.3;
export const homeFor=(u:Unit):ForkPose=>({x:u.stock.x,z:HOME_Z,heading:0,speed:0,steer:0,roll:0,fork:PICK,tilt:0,shift:0});
/** How far behind a unit's middle the machine stands with the forks home. */
export const standOff=(kind:Kind)=>LOADS[kind].hz+F25.tip-HOME_IN;
/** From home behind this unit, on to its mark, and back to home behind the next. */
export function trip(u:Unit,mark:Spot,next?:Unit):AssistStep[]{
 const back=standOff(u.kind),sx=u.stock.x,pick=u.stock.z-back+AXLE,set=mark.z-back+AXLE,home=HOME_Z+AXLE,nx=(next??u).stock.x,p=(x:number,z:number):Pt=>({x,z});
 return [{kind:'fork',top:PICK},{kind:'drive',path:route([p(sx,home),p(sx,pick-1.5)])},{kind:'drive',path:route([p(sx,pick-1.5),p(sx,pick)]),speed:.8},{kind:'pick'},{kind:'fork',top:CARRY},
  {kind:'drive',path:route([p(sx,pick),p(sx,pick+2.4),p(mark.x,set-3),p(mark.x,set)]),speed:1.9},{kind:'drop'},{kind:'fork',top:PICK},
  {kind:'drive',path:route([p(mark.x,set),p(mark.x,set-3.2),p(sx,pick+1.2),p(sx,pick-2.4),p(nx,home+1.4),p(nx,home)]),reverse:true,speed:1.8}];
}
/** A unit as it stands this minute; `set` once it is on its mark. */
export type Standing=Readonly<{kind:Kind;at:Spot;set:boolean}>;
/** Everything the machine can hit: the other units, and the edges of the ground.
 * Plastic walls give a little, so a neat gap in the row can still be driven. */
export function yardSolids(units:readonly Standing[],room=hedges):Solid[]{
 return [...units.map((u):Solid=>{const inset=u.set?.035:0;return {id:u.set?'a toilet in the row':'a toilet waiting to go',x:u.at.x,z:u.at.z,hx:HALF[u.kind]-inset,hz:DEEP[u.kind]-inset,yaw:u.at.yaw,y1:2.35};}),...room];
}
/** Hedges round the ground. */
export const hedges:readonly Solid[]=[{id:'the hedge',x:-16,z:-8,hx:.3,hz:24},{id:'the hedge',x:20,z:-8,hx:.3,hz:24},{id:'the hedge',x:2,z:-30,hx:19,hz:.3},{id:'the path',x:2,z:9.6,hx:19,hz:.3}];
/** The one the player is going for: whatever stands nearest in front of the forks. */
export function pickTarget(m:ForkliftMotion,loose:readonly {unit:Unit;at:Spot}[]):{unit:Unit;at:Spot}|undefined{
 const p=m.pose,s=Math.sin(p.heading),c=Math.cos(p.heading);
 return loose.map(o=>{const dx=o.at.x-p.x,dz=o.at.z-p.z,along=dx*s+dz*c,across=Math.abs(dx*c-dz*s);return {o,score:along<.6?99:Math.max(0,along-2)+across*2.2};}).sort((a,b)=>a.score-b.score)[0]?.o;
}
