import * as T from 'three';
import {pedestrianRoute,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import type {CrewActor,CrewSkin} from '../render/crew-skin';
import type {HoldName} from '../render/hand-holds';
/** What the small yard rounds share to put finished people on their plain figures: a fist on a real thing, and a way round the kit. */
type P={x:number;z:number};
/** Where the middle of a fist goes and which way its thumb points, in the world. */
export type Hold={at:T.Vector3;thumb:T.Vector3;hold?:HoldName};
const SIDE={R:0,L:1} as const,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Puts both hands where they belong and gives the plain figure its wrists. `weight` is how much of the way they are there. */
export function takeHold(skin:CrewSkin|null|undefined,actor:CrewActor,holds:{R?:Hold|null;L?:Hold|null},weight:number,crouch:number,idle:(side:-1|1)=>readonly number[]):T.Vector3[]{
 actor.root.updateMatrixWorld(true);const turn=actor.root.getWorldQuaternion(new T.Quaternion()).invert(),out:T.Vector3[]=[];
 for(const s of ['R','L'] as const){const h=holds[s],m=s==='R'?-1:1,g=skin?.grips[s];if(!h){out[SIDE[s]]=V(...idle(m) as [number,number,number]);if(g){g.weight=0;g.fingers=null;}continue;}
  const at=actor.root.worldToLocal(h.at.clone()),thumb=h.thumb.clone().applyQuaternion(turn).normalize(),fingers=at.clone().sub(V(m*.17,1.3-.3*crouch,.3*crouch)).normalize();fingers.addScaledVector(thumb,-fingers.dot(thumb)).normalize();
  if(g){g.at.copy(at);g.along.copy(thumb);g.fingers=weight>0?fingers:null;g.hold=h.hold??'bar';g.weight=weight;}out[SIDE[s]]=skin?at.addScaledVector(fingers,-.11):at;}
 return out;
}
/** How far each closed fist is from what it holds, after the body was drawn. */
export function fistGap(skin:CrewSkin,holds:{R?:Hold|null;L?:Hold|null}){let most=0;for(const s of ['R','L'] as const){const h=holds[s];if(h&&skin.grips[s].weight>=1)most=Math.max(most,skin.fist(s,V()).distanceTo(h.at));}return most;}
/** A way through these places round everything that stands there, with a little room to spare where there is any. */
export function yardWay(from:P,stops:readonly P[],solids:readonly PedestrianSolid[]):P[]{
 const out:P[]=[{x:from.x,z:from.z}];for(const to of stops){const a=out[out.length-1];let way:P[]|null=null;for(const room of [.36,.31,.272])if((way=pedestrianRoute(a,to,solids,room)))break;if(!way)throw Error('No way round the kit to '+to.x.toFixed(2)+','+to.z.toFixed(2));for(const p of way.slice(1))out.push({x:p.x,z:p.z});}
 return out;
}
/** Is this whole way clear? */
export const wayClear=(way:readonly P[],solids:readonly PedestrianSolid[])=>way.every((p,i)=>!i||pedestrianSegmentClear(way[i-1],p,solids));
/** Somebody close up to their work steps back from it before they turn away: where to, or null when they may just walk off. */
export function stepOff(root:T.Object3D,way:readonly P[],solids:readonly PedestrianSolid[]):P|null{
 const a=root.position,first=way.find(p=>Math.hypot(p.x-a.x,p.z-a.z)>.1);if(!first)return null;const to=Math.atan2(first.x-a.x,first.z-a.z),h=root.rotation.y;if(Math.abs(Math.atan2(Math.sin(to-h),Math.cos(to-h)))<1.4)return null;
 for(const d of [.42,.3]){const p={x:a.x-Math.sin(h)*d,z:a.z-Math.cos(h)*d};if(pedestrianSegmentClear(a,p,solids))return p;}return null;
}
