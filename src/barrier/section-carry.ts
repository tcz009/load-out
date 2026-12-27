import * as T from 'three';
import {STRIDE,smooth,walkPhase} from './mojo-motion';
import {foldLinkage} from './pit-fold-linkage';
import type {makeMojoCrew} from './mojo-crew-actor';
/** How two people hold, carry, open and shut one 1 m front-of-stage section.
 * One copy, used by The Pit Team and by the hands-on Front of Stage shifts. */
export type CrewActor=ReturnType<typeof makeMojoCrew>['actors'][number];
export type Script=Generator<void,void,number>;
const lerp=T.MathUtils.lerp,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** A point in a section's own frame, out in the world. */
export const around=(at:T.Vector3,yaw:number,x:number,z:number,y=0)=>V(at.x+x*Math.cos(yaw)+z*Math.sin(yaw),y,at.z-x*Math.sin(yaw)+z*Math.cos(yaw));
export function* tween(t:number,fn:(u:number)=>void,ease=true):Script{let e=0;while(e<t){e+=yield;const u=Math.min(1,e/t);fn(ease?smooth(u):u);}fn(1);}
type Walker={x:number;z:number;phase:number;dx:number;dz:number};
/** Poses a person from how far they really moved since the last step, in
 * whatever direction that was, so the standing foot stays put. */
export class CrewWalk{
 dt=0;private walkers=new Map<T.Object3D,Walker>();
 pose(a:CrewActor,crouch=0,reach=0,grip=.76,hands?:T.Vector3[],lean?:number){
  const p=a.root.position;let w=this.walkers.get(a.root);if(!w){w={x:p.x,z:p.z,phase:0,dx:0,dz:0};this.walkers.set(a.root,w);}
  let mx=p.x-w.x,mz=p.z-w.z,d=Math.hypot(mx,mz);w.x=p.x;w.z=p.z;if(d>.4)d=0;const on=d>1e-5&&this.dt>0;if(!on)mx=mz=0;w.phase+=walkPhase(d);
  const c=Math.cos(a.root.rotation.y),n=Math.sin(a.root.rotation.y),k=Math.min(1,this.dt*9),gx=on?(mx*c-mz*n)/d*STRIDE:0,gz=on?(mx*n+mz*c)/d*STRIDE:0;w.dx+=(gx-w.dx)*k;w.dz+=(gz-w.dz)*k;
  a.pose(w.phase,on||Math.hypot(w.dx,w.dz)>.02,crouch,reach,grip,{gait:{x:w.dx,z:w.dz},...hands?{hands}:{},...lean===undefined?{}:{lean}});
 }
}
/** Two world points as this person's left and right wrist targets. */
export function wrists(a:CrewActor,points:readonly T.Vector3[]):T.Vector3[]{const y=a.root.rotation.y,c=Math.cos(y),n=Math.sin(y),l=points.map(p=>{const q=p.clone().sub(a.root.position);return V(q.x*c-q.z*n,q.y,q.x*n+q.z*c);});return l[0].x<l[1].x?l:[l[1],l[0]];}
/** Where person i stands round a flat section, in its own frame. End -1 is
 * the leading edge, 0 is one person each side, +1 is the crowd-side edge. */
function stand(i:number,end:number){
 const s=i?1:-1,k=Math.abs(end),m=end<0?-1:1,u=1-k,q=(a:number,c:number,b:number)=>a*u*u+2*c*u*k+b*k*k;
 const facing=(from:number,to:number)=>s*lerp(from,to,k);
 return {x:s*q(.83,1.18,.3),z:q(m<0?.23:.23,m*.95,m*1.0),yaw:m<0?facing(-2.52,0):facing(-2.52,-Math.PI)};
}
export const sectionPlaces=(at:T.Vector3,yaw:number,end:number)=>[0,1].map(i=>{const p=stand(i,end);return around(at,yaw,p.x,p.z);});
export const sectionFaces=(yaw:number,end:number)=>[0,1].map(i=>yaw+stand(i,end).yaw);
/** Both wrists on the edge of the section, walking round its corner on a regrip. */
export function sectionEdge(i:number,end:number,h:number,at:T.Vector3,yaw:number){const s=i?1:-1,k=Math.abs(end),m=end<0?-1:1,u=1-k,q=(a:number,c:number,b:number)=>a*u*u+2*c*u*k+b*k*k,x=s*q(.48,.48,.29+h*.13),z=q(.23-h*.17*m,m*.57,m*.58);return around(at,yaw,x,z,at.y+.06);}
/** Crouch while a flat section is low, straighten as it comes up. */
export const lowCrouch=(y:number)=>1-smooth((y-.12)/.5);
/** Two people at the crowd edge raise or lower the hinged leaf together:
 * where they stand and where their hands are on the leaf's top rail. */
export function leafHold(slot:{x:number;z:number;yaw:number},open:number){
 const l=foldLinkage(open),r=1.08,z=l.hinge+r*Math.cos(l.angle),y=.065+r*Math.sin(l.angle),at=V(slot.x,0,slot.z),pz=z+.44;
 return {y,people:[-.3,.3].map(x=>({at:around(at,slot.yaw,x,pz,.065*smooth((.74-pz)/.12)),yaw:slot.yaw+Math.PI,hands:[-.13,.13].map(d=>around(at,slot.yaw,x+d,z,y))}))};
}
