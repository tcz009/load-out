import * as T from 'three';
import {pedestrianRoute,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import type {CrewActor,CrewSkin} from '../render/crew-skin';
import type {HoldName} from '../render/hand-holds';
import {PedestrianActors} from '../render/pedestrian-actors';
import {STRIDE,walkPhase,smooth} from '../barrier/mojo-motion';
import {actorLimbPose} from '../living-festival/actor-geometry';
import {trackYardFeet} from './yard-locomotion';
import {YardPath} from './yard-path';
/** What the small yard rounds share to put finished people on their plain figures: a fist on a real thing, and a way round the kit. */
type P={x:number;z:number};
/** Where the middle of a fist goes and which way its thumb points, in the world. */
export type Hold={at:T.Vector3;thumb:T.Vector3;hold?:HoldName};
const SIDE={R:0,L:1} as const,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Puts both hands where they belong and gives the plain figure its wrists. `weight` is how much of the way they are there. */
export function takeHold(skin:CrewSkin|null|undefined,actor:CrewActor,holds:{R?:Hold|null;L?:Hold|null},weight:number,crouch:number,idle:(side:-1|1)=>readonly number[],far=0):T.Vector3[]{
 actor.root.updateMatrixWorld(true);const turn=actor.root.getWorldQuaternion(new T.Quaternion()).invert(),out:T.Vector3[]=[];
 for(const s of ['R','L'] as const){const h=holds[s],m=s==='R'?-1:1,g=skin?.grips[s];if(!h){out[SIDE[s]]=V(...idle(m) as [number,number,number]);if(g){g.weight=0;g.fingers=null;}continue;}
  const at=actor.root.worldToLocal(h.at.clone()),thumb=h.thumb.clone().applyQuaternion(turn).normalize(),fingers=at.clone().sub(V(m*.17,1.3-.3*crouch,.3*crouch)).normalize();fingers.addScaledVector(thumb,-fingers.dot(thumb)).normalize();
  if(g){g.at.copy(at);g.along.copy(thumb);g.fingers=weight>0?fingers:null;g.hold=h.hold??'bar';g.weight=weight;}out[SIDE[s]]=skin?at.addScaledVector(fingers,far-.11):at;}
 return out;
}
/** How far each closed fist is from what it holds, after the body was drawn. */
export function fistGap(skin:CrewSkin,holds:{R?:Hold|null;L?:Hold|null}){let most=0;for(const s of ['R','L'] as const){const h=holds[s];if(h&&skin.grips[s].weight>=1)most=Math.max(most,skin.fist(s,V()).distanceTo(h.at));}return most;}
/** A way through these places round everything that stands there, with a little room to spare where there is any. */
export function yardWay(from:P,stops:readonly P[],solids:readonly PedestrianSolid[]):P[]{
 const out:P[]=[{x:from.x,z:from.z}];for(const to of stops){const a=out[out.length-1];let way:P[]|null=null,far=Infinity;/* with room to spare, unless that is the long way round */for(const room of [.36,.31,.272]){const w=pedestrianRoute(a,to,solids,room);if(!w)continue;const l=w.reduce((n,p,i)=>n+(i?Math.hypot(p.x-w[i-1].x,p.z-w[i-1].z):0),0);if(l<far*.75){way=w;far=l;}}if(!way)throw Error('No way round the kit to '+to.x.toFixed(2)+','+to.z.toFixed(2));for(const p of way.slice(1))out.push({x:p.x,z:p.z});}
 return out;
}
/** Is this whole way clear? */
export const wayClear=(way:readonly P[],solids:readonly PedestrianSolid[])=>way.every((p,i)=>!i||pedestrianSegmentClear(way[i-1],p,solids));
/** Somebody close up to their work steps back from it before they turn away: where to, or null when they may just walk off. */
export function stepOff(root:T.Object3D,way:readonly P[],solids:readonly PedestrianSolid[]):P|null{
 const a=root.position,first=way.find(p=>Math.hypot(p.x-a.x,p.z-a.z)>.1);if(!first)return null;const to=Math.atan2(first.x-a.x,first.z-a.z),h=root.rotation.y;if(Math.abs(Math.atan2(Math.sin(to-h),Math.cos(to-h)))<1.4)return null;
 for(const d of [.42,.3]){const p={x:a.x-Math.sin(h)*d,z:a.z-Math.cos(h)*d};if(pedestrianSegmentClear(a,p,solids))return p;}return null;
}
export type Both={R?:Hold|null;L?:Hold|null;/** how far the shoulders come forward for it, when not the usual */lean?:number;/** where the other hand leans, for somebody bent over with one hand at work: it does not pull the body along */rest?:Hold;/** how much further off the body takes it to be, metres, for somebody whose arm would end short */far?:number};
export type Grip=()=>Both;
const leant=(on:Both):Both=>on.R&&!on.L&&on.rest?{R:on.R,L:on.rest}:on;
export type Script=Generator<void,void,number>;
/** Off gently, along at one pace, and gently to a stop. */
export const glide=(t:number,soft=.2)=>{const u=Math.min(1,Math.max(0,t)),v=1/(1-soft);return u<soft?v*u*u/(2*soft):u>1-soft?1-v*(1-u)**2/(2*soft):v*(u-soft/2);};
/** One of a small round's crew: walks round the kit, takes hold of things and lets go again, with or without a finished person on the plain figure. */
export class YardHand{
 nav=new PedestrianActors();gait=0;note='';/** what both fists are shut on now */held:Grip|null=null;/** stepping back, not walking */backing=false;
 maxHandError=0;maxReach=0;reachNote='';handSamples=0;routeSamples=0;/** how fast they walk with nothing in their hands */pace=1.3;
 constructor(readonly actor:CrewActor&{boots:readonly T.Object3D[];shoulders:readonly T.Vector3[]},private skin:()=>CrewSkin|null|undefined,private solids:()=>PedestrianSolid[]){}
 reset(){this.nav=new PedestrianActors();this.gait=this.maxHandError=this.maxReach=this.handSamples=this.routeSamples=0;this.note=this.reachNote='';this.held=null;this.backing=false;}
 get at(){return this.actor.root.position;}
 hands(g:Grip|null=null,crouch=0,walking=false,dir?:P,reach=1){
  const a=this.actor,skin=this.skin(),on=g?.()??{},busy=!!(on.R||on.L),one=!!on.R&&!on.L,hands=takeHold(skin,a,leant(on),busy?reach:0,crouch,s=>actorLimbPose(s,this.gait,walking).hand,on.far);this.held=busy&&reach>.999?g:null;
  a.pose(this.gait,walking,crouch,busy?reach:0,.82,{gait:dir,hands:busy?hands:undefined,one,lean:busy?(walking?.6:1)*Math.min(1,reach*1.3)*(on.lean??(walking?0:.25*Math.min(1,crouch))):0});a.root.updateMatrixWorld(true);
  if(busy)for(const [k,s] of [[0,'R'],[1,'L']] as const){const h=on[s];if(!h)continue;const span=a.hands[k].position.distanceTo(a.shoulders[k]);if(span>this.maxReach){this.maxReach=span;this.reachNote=this.note;}if(reach>.999&&!skin){this.maxHandError=Math.max(this.maxHandError,a.hands[k].getWorldPosition(V()).distanceTo(h.at));this.handSamples++;}}
 }
 /** What the finished person's fists really did, after the body was drawn. */
 fists(){const skin=this.skin();if(!skin||!this.held)return;this.maxHandError=Math.max(this.maxHandError,fistGap(skin,leant(this.held())));this.handSamples++;}
 stride(d:P):P|undefined{const l=Math.hypot(d.x,d.z);if(l<1e-7)return undefined;this.gait+=walkPhase(l);const h=this.actor.root.rotation.y,c=Math.cos(h),s=Math.sin(h);return {x:(d.x*c-d.z*s)/l*STRIDE,z:(d.x*s+d.z*c)/l*STRIDE};}
 *tween(label:string,seconds:number,fn:(u:number)=>void,ease:(u:number)=>number=smooth):Script{this.note=label;let e=0;fn(0);while(e<seconds){e+=yield;fn(ease(Math.min(1,e/seconds)));}fn(1);}
 /** Through these places, and facing `h` at the end. `carry` moves what they hold along with them. */
 *walk(way:readonly P[],h:number|undefined,label:string,{grip=null,carry,back=false,speed}:{grip?:Grip|null;carry?:(moved:P)=>void;back?:boolean;speed?:number}={}):Script{
  const a=this.actor.root,last=way[way.length-1];if(Math.hypot(a.position.x-last.x,a.position.z-last.z)<.5)way=[last];
  if(!back){const off=stepOff(a,/* the way they really set off, round whatever stands there */yardWay(a.position,way,this.solids()),this.solids());if(off)yield* this.walk([off],a.rotation.y,label,{grip,carry,back:true,speed:.7});}
  this.note=label;this.backing=back;const path=new YardPath(back?[{x:a.position.x,z:a.position.z},...way]:yardWay(a.position,way,this.solids()),speed??(grip?1.1:this.pace),h,back,w=>wayClear(w,this.solids()));let stuck=0;
  while(true){const dt=yield,was=a.position.clone(),solids=this.solids(),walk=path.step(this.nav,a,solids,dt),d=a.position.clone().sub(was);if(d.length()>1e-7){if(!pedestrianSegmentClear(was,a.position,solids))throw Error('Crew crossed a visible kit surface');this.routeSamples++;stuck=0;}else stuck+=dt;
   if(walk.turning)this.gait+=walkPhase(.12*walk.turnRadians);carry?.(d);const g=this.stride(d);this.hands(grip,0,!!g||walk.turning,g??(walk.turning?{x:0,z:0}:undefined));trackYardFeet(this.nav,this.actor,walk);if(walk.arrived)break;if(stuck>7)throw Error('Crew could not reach the work mark');}
  this.hands(grip,0);this.backing=false;
 }
 /** Down first, then the hands close; and up again only as they come away. */
 *touch(g:Grip,c:number,label:string,also?:(u:number)=>void,/** this many times as long */slow=1):Script{yield* this.tween(label,(.6+.28*c+(g().lean?.25:0))*slow,u=>{also?.(u);this.hands(g,c*Math.min(1,u*1.25),false,undefined,u);});}
 *release(g:Grip,c:number,label:string,also?:(u:number)=>void,slow=1):Script{yield* this.tween(label,(.4+.23*c+.9*Math.max(0,c-2.5)+(g().lean?.2:0))*slow,u=>{also?.(u);this.hands(g,c*(1-u),false,undefined,Math.max(0,1-u*1.5));});this.hands();}
}
