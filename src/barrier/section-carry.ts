import * as T from 'three';
import {STRIDE,smooth,walkPhase} from './mojo-motion';
import {foldLinkage} from './pit-fold-linkage';
import type {makeMojoCrew,Rail} from './mojo-crew-actor';
/** How two people hold, carry, open and shut one 1 m front-of-stage section.
 * One copy, used by The Pit Team and by the hands-on Front of Stage shifts. */
export type CrewActor=ReturnType<typeof makeMojoCrew>['actors'][number];
export type Script=Generator<void,void,number>;
const lerp=T.MathUtils.lerp,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);export const V3=V;
/** A point in a section's own frame, out in the world. */
export const around=(at:T.Vector3,yaw:number,x:number,z:number,y=0)=>V(at.x+x*Math.cos(yaw)+z*Math.sin(yaw),y,at.z-x*Math.sin(yaw)+z*Math.cos(yaw));
export function* tween(t:number,fn:(u:number)=>void,ease=true):Script{let e=0;while(e<t){e+=yield;const u=Math.min(1,e/t);fn(ease?smooth(u):u);}fn(1);}
type Walker={x:number;z:number;phase:number;dx:number;dz:number};
/** Poses a person from how far they really moved since the last step, in
 * whatever direction that was, so the standing foot stays put. */
export class CrewWalk{
 dt=0;private walkers=new Map<T.Object3D,Walker>();
 pose(a:CrewActor,crouch=0,reach=0,grip=.76,hands?:T.Vector3[],lean?:number,rail?:Rail){
  const p=a.root.position;let w=this.walkers.get(a.root);if(!w){w={x:p.x,z:p.z,phase:0,dx:0,dz:0};this.walkers.set(a.root,w);}
  let mx=p.x-w.x,mz=p.z-w.z,d=Math.hypot(mx,mz);w.x=p.x;w.z=p.z;if(d>.4)d=0;const on=d>1e-5&&this.dt>0;if(!on)mx=mz=0;w.phase+=walkPhase(d);
  const c=Math.cos(a.root.rotation.y),n=Math.sin(a.root.rotation.y),k=Math.min(1,this.dt*9),gx=on?(mx*c-mz*n)/d*STRIDE:0,gz=on?(mx*n+mz*c)/d*STRIDE:0;w.dx+=(gx-w.dx)*k;w.dz+=(gz-w.dz)*k;
  a.pose(w.phase,on||Math.hypot(w.dx,w.dz)>.02,crouch,reach,grip,{gait:{x:w.dx,z:w.dz},...hands?{hands}:{},...lean===undefined?{}:{lean},...rail?{rail}:{}});
 }
}
/** Two world points as this person's left and right wrist targets. */
export function wrists(a:CrewActor,points:readonly T.Vector3[]):T.Vector3[]{const y=a.root.rotation.y,c=Math.cos(y),n=Math.sin(y),l=points.map(p=>{const q=p.clone().sub(a.root.position);return V(q.x*c-q.z*n,q.y,q.x*n+q.z*c);});return l[0].x<l[1].x?l:[l[1],l[0]];}
/** Which edge each person has: -1 the leading edge, 0 their own side, 1 the
 * crowd-side edge. One number when both have the same. Nobody can hold a section
 * out by one end: both may only be there while the rest of it lies on the stack
 * or the floor, and it is only ever carried with one person each side. */
export type Grip=number|readonly [number,number];
const own=(end:Grip,i:number)=>typeof end==='number'?end:end[i];
/** How far off the stack a section is drawn before anyone goes round to a side:
 * the person there is clear of the dolly and the far edge still lies on it. */
export const DRAWN=.96;
/** `back` moves a person from beside the middle, clear of the dolly, to the crowd
 * side of it, clear of the barrier already standing next door. */
/** Down at the floor both step out and turn in to the edge: toes clear of its foot plate. 0 while it is carried or on the stack, 1 on the floor. */
export const floorStance=(y:number,back=1)=>back*(1-smooth((y-.35)/.35));
function stand(i:number,end:number,back:number,wide=0){
 const s=i?1:-1,k=Math.abs(end),m=end<0?-1:1,u=1-k,q=(a:number,c:number,b:number)=>a*u*u+2*c*u*k+b*k*k;
 const facing=(from:number,to:number)=>s*lerp(from,to,k);
 return {x:s*q(.7+.13*wide,.7+.3*wide,.3),z:q(.49*back,m*(.95+.22*wide),m<0?-1:1.137),yaw:facing(-2.52+.36*wide,m<0?0:-Math.PI)};
}
export const sectionPlaces=(at:T.Vector3,yaw:number,end:Grip,back=1)=>[0,1].map(i=>{const p=stand(i,own(end,i),back,floorStance(at.y,back));return around(at,yaw,p.x,p.z);});
export const sectionFaces=(yaw:number,end:Grip,wide=0)=>[0,1].map(i=>yaw+stand(i,own(end,i),1,wide).yaw);
/** Both wrists on the edge of the section, either side of its middle when it is
 * carried, walking round its corner on a regrip. */
export function sectionEdge(i:number,end:Grip,h:number,at:T.Vector3,yaw:number,back=1){const e=own(end,i),s=i?1:-1,k=Math.abs(e),m=e<0?-1:1,u=1-k,q=(a:number,c:number,b:number)=>a*u*u+2*c*u*k+b*k*k,x=s*q(.48,.48,.29+h*.13),z=q(.17*back-h*.15*m,m*.57,m<0?-.58:.69);return around(at,yaw,x,z,at.y+lerp(.14,.06,k));}
/** The bar a finished 3D person's fists close on there: the frame's own side, or its crowd edge. */
export function sectionRail(a:CrewActor,i:number,end:Grip,at:T.Vector3,yaw:number,back=1):Rail{
 const k=Math.abs(own(end,i));return {over:k>.5,at:wrists(a,[-1,1].map(h=>sectionEdge(i,end,h,at,yaw,back).setY(at.y+lerp(.05,.065,k))))};
}
/** Middle of a standing section's top rail above the ground. */
export const TOP_RAIL=1.185;
/** Both hands over a rail, knuckles up. */
export const railGrip=(a:CrewActor,points:readonly T.Vector3[]):Rail=>({over:true,at:wrists(a,points)});
/** Where the bolt is done from: the stage side. `x` is how far along from the
 * joint, `clear` where they walk to and `z` up on the base plate, near enough
 * for a real arm; the ratchet handle is `out` from the bolt. */
export const BOLT_STAND={x:.2,clear:-.86,z:-.66,plate:.065,out:.21} as const;
/** One fist round the ratchet handle, thumb to the bolt, the other over the top rail, thumb in: round the upright lower down, its fingers would be through the mesh. */
export function boltGrip(a:CrewActor,handle:T.Vector3,pin:T.Vector3,rail:T.Vector3):Rail{
 const at=wrists(a,[handle,rail]),turn=-a.root.rotation.y,first=wrists(a,[rail,handle])[0].y===handle.y-a.root.position.y,way=(v:T.Vector3)=>v.applyAxisAngle(new T.Vector3(0,1,0),turn).normalize(),bolt=way(pin.clone().sub(handle));
 return {over:true,at,thumbs:first?[bolt,V(-1,0,0)]:[V(1,0,0),bolt]};
}
/** One goes round, then the other, so somebody always has the free end. */
export const inTurn=(from:number,to:number,u:number):[number,number]=>[lerp(from,to,smooth(Math.min(1,u*2))),lerp(from,to,smooth(Math.max(0,u*2-1)))];
/** Hands on the section, 1, or off it, 0, for each of them on the way round:
 * let go, step round the corner, take hold again. */
export const handsRound=(u:number):[number,number]=>[upAndRound(Math.min(1,u*2)),upAndRound(Math.max(0,u*2-1))];
/** Out of the crouch and down again while walking round a section on the floor. */
export const upAndRound=(u:number)=>1-Math.min(1,Math.sin(Math.PI*u)*1.6);
/** Seconds to go round a section that lies on the floor: The Pit Team, and the quicker crew of Stage Barriers. */
export const FLOOR_ROUND=2.8,FLOOR_ROUND_BRISK=1.85;
/** Up off the floor, round, and down again, `t` seconds into `all`. Getting up and down take as long however quick the walk is: nobody springs out of a full squat, and nobody sets off before they are up. `way` is how far round, `hands` how firmly they hold. */
export const floorRound=(t:number,all:number)=>({way:smooth((t-.65)/(all-1.15)),hands:1-Math.min(1,t/.95)+Math.max(0,1-(all-t)/1.3)});
/** Crouch while a flat section is low, straighten as it comes up. */
export const lowCrouch=(y:number)=>1-smooth((y-.12)/.5);
/** Lower still from beside it, where the arms go straight down to the edge. */
export const holdCrouch=(y:number,end:Grip,i:number)=>lerp(1-smooth((y-.25)/.47),lowCrouch(y),Math.abs(own(end,i)));
/** Two people at the crowd edge raise or lower the hinged leaf together:
 * where they stand and where their hands are on the leaf's top rail. */
export function leafHold(slot:{x:number;z:number;yaw:number},open:number){
 const l=foldLinkage(open),r=1.08,z=l.hinge+r*Math.cos(l.angle),y=.065+r*Math.sin(l.angle),top=1.12,gz=l.hinge+top*Math.cos(l.angle),gy=.065+top*Math.sin(l.angle),at=V(slot.x,0,slot.z),pz=z+.44;
 return {y,people:[-.3,.3].map(x=>({at:around(at,slot.yaw,x,pz,.065*smooth((.74-pz)/.12)),yaw:slot.yaw+Math.PI,hands:[-.13,.13].map(d=>around(at,slot.yaw,x+d,z,y))})),/** The leaf's top rail is what they have hold of. */rail:(a:CrewActor,i:number):Rail=>railGrip(a,[-.13,.13].map(d=>around(at,slot.yaw,(i?.3:-.3)+d,gz,gy)))};
}
