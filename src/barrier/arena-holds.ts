import * as T from 'three';
import {around} from './section-carry';
import {foldLinkage} from './pit-fold-linkage';
import {RAIL_SLOPE} from '../render/hand-holds';
import type {Hold} from '../hoists/truss-cast';
import type {LogisticsKind} from './logistics-plan';
/** Where the two hands of each of the pair go on what they carry in the arena jobs: right hand first, in the world.
 * A folded section rests on their palms from underneath with the thumbs over its rim; low down it hangs on their hooked fingers. A gate or a pair of
 * queue posts is carried standing up: by its end post, and by its top rail or lower on the post. */
export type HandPair=readonly [Hold,Hold];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp,UP=V(0,1,0);
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
/** Half the width and half the depth of the folded section, as it is drawn. */
export const RIM={x:.498,z:.595} as const;
/** How far off the rim they stand: on their palms from below, down low with their fingers hooked under it, and right back with it up in front of their shoulders. */
const BELOW=.42,DOWN=.3,HIGH=.5;
/** Low down at its near edge they stand where they also have hold of the rail of its leaf: nobody takes a step at the bottom of a crouch, where a leg has no room for one. */
const CROUCH=.352;
/** Hands either side of the body; where along the near edge they start, and where they end: at the middle of its side, so that they walk in one line with it. */
const APART=.13,START=.3,SIDE=0,CORNER=.04;
/** From the middle of a section: how far out they stand at its near edge and at its sides, and how far forward there. */
export const SECTION={edge:RIM.z+BELOW,side:RIM.x+BELOW,front:SIDE} as const;
/** Half of a folded section `width` metres long, as it is drawn. */
export const halfRim=(width:number)=>width/2-.002;
/** Below this it hangs on their hooked fingers, their arms straight down: nobody goes on their knees to keep their palms under it. */
export const HOOK=.625;
/** Fingers fit under it from here up. */
export const FINGERS=.03;
/** A place on the rim `t` along it from the middle of the near edge, round the corner and back along the side. */
function rim(t:number,side:number,half:number){
 const past=t-half,u=clamp((past+CORNER)/(2*CORNER),0,1),a=u*Math.PI/2;
 return {x:side*Math.min(t,half),z:RIM.z-Math.max(0,past),n:V(side*Math.sin(a),0,Math.cos(a)),/** off it for the step round the corner */off:Math.sin(Math.PI*u)};
}
/** One of the pair at a folded section `at` that high: where they stand, which way they look, how low they go and where their hands are.
 * `end` is 1 at the edge the pair stand at and 0 at its sides, `side` -1 or 1, and `deeper` how much further than most this person goes down for something on the floor. They hold it from straight in front of them, always. */
export function sectionGrip(at:T.Vector3,yaw:number,end:number,side:number,deeper=0,half:number=RIM.x){
 const y=at.y,k=smooth((y-HOOK)/.07),palms=k>=.5,high=smooth((y-1.17)/.06),small=half<.4,start=small?.19:Math.max(START,Math.min(.5,half-.25)),front=half-start,arc=BELOW*Math.PI/2,back=RIM.z-SIDE,s=(1-end)*(front+arc+back);
 const a=clamp((s-front)/BELOW,0,Math.PI/2),off=lerp(lerp(lerp(DOWN,CROUCH,end),BELOW,k),HIGH,high)-.06*Math.sin(2*a),t=s<front?start+s:half+Math.max(0,s-front-arc),n0=V(side*Math.sin(a),0,Math.cos(a)),mid={x:side*Math.min(t,half),z:RIM.z-Math.max(0,t-half)};
 // At the edge of a narrow end piece their hands are closer together than their shoulders.
 const corner=small?1-smooth(s/.3):0,apart=lerp(APART,.0875,corner);
 const place=around(at,yaw,mid.x+n0.x*off+side*.06*corner,mid.z+n0.z*off).setY(0),face=yaw+Math.atan2(-n0.x,-n0.z);
 const hands=[true,false].map(right=>{
  const r=rim(t+(right===side>0?apart:-apart),side,half),n=r.n.applyAxisAngle(UP,yaw),inwards=n.clone().negate(),p=around(at,yaw,r.x,r.z,y).addScaledVector(n,.035*r.off+.06*Math.max(0,1-y/FINGERS));
  if(!palms){const along=n.clone().cross(UP),body=around(place,face,right?-.18:.18,.04),down=V(0,-1,0).addScaledVector(along,clamp(p.clone().sub(body).setY(0).dot(along)/.5,-.4,.4)).normalize();return {pose:'Grip_Handle',hold:'board',at:p.addScaledVector(n,/* its sides are drawn a hair wider than its edge */.0062+.003*Math.abs(Math.sin(a))).add(V(0,-.003,0)),from:down.clone().negate(),thumb:right?down.cross(inwards):inwards.clone().cross(down),/* the elbow out along the rim: straight up behind the hand it would bend the wrist, and the hand would turn with it into the rim. Back where an arm has it by itself before their palms go under */elbow:along.multiplyScalar(right?-1:1).lerp(V(0,-1,0).addScaledVector(along,.55).addScaledVector(n,.35),smooth((y-.55)/.07))};}
  if(high>.5)return {pose:'Flat',hold:'flat',at:p.addScaledVector(n,-.09),from:n.clone(),thumb:right?inwards.cross(UP):UP.clone().cross(inwards)};
  p.y-=.0015;return {pose:'Grip_Handle',hold:'tray',at:p,from:n.clone(),thumb:right?inwards.cross(UP):UP.clone().cross(inwards)};}) as unknown as HandPair;
 return {place,face,hands,/* measured with both of them at every height: their arms stay straight */low:lerp(clamp(Math.max((.48+deeper-y)/.2,(.6435+deeper-y)/.29)+.15*end*(1-smooth((y-.1)/.16)),0,2.75),clamp(Math.max((.9-y)/.22,(.98-y)/.31),0,3.1),k),/* upright once it is up in front of their shoulders */lean:lerp(.28,0,smooth((y-.85)/.3))+.12*smooth((y-.12)/.1)*(1-k)};
}
/** How the pair stand a section's hinged leaf up: seconds to bring it up to their waist, to turn their hands over one after the other, and to push it upright. */
export const RAISE={up:.55,turn:.4,push:.55,/** how far up it waits for their hands */wait:.5} as const;
export const RAISING=RAISE.up+RAISE.turn+RAISE.push;
/** So far into it: how far the leaf is up, and how far their hands have turned. */
export function raising(t:number){
 const {up,turn,push,wait}=RAISE;return {open:t<up?wait*smooth(t/up):lerp(wait,1,smooth((t-up-turn)/push)),turned:clamp((t-up)/turn,0,1)};
}
/** The middle of the leaf's top rail: along the leaf from its hinge. */
const LEAF=1.12;
/** One of the pair at the hinged leaf of a section: they stand in front of its top rail and hold on to that rail all the way up. Low down their fingers are hooked under it;
 * with it at their waist first the right hand and then the left goes over the top, and so they push it upright. */
export function leafGrip(at:T.Vector3,yaw:number,open:number,turned:number,side:number,deeper=0,half:number=RIM.x){
 const l=foldLinkage(open),y=.065+LEAF*Math.sin(l.angle),z=l.hinge+LEAF*Math.cos(l.angle),narrow=half<.4,/* they stand still while they rise with it, and go after it once they are up */pz=Math.min(RIM.z+CROUCH,z+.43),mid=narrow?.25:Math.max(.3,Math.min(.5,half-.25));
 const place=around(at,yaw,side*mid,pz,/* a step up on to its base plate */.065*smooth((.78-pz)/.2)),face=yaw+Math.PI,out=V(0,-Math.cos(l.angle),Math.sin(l.angle)),up=V(0,Math.sin(l.angle),Math.cos(l.angle)),S=Math.sin(RAIL_SLOPE),C=Math.cos(RAIL_SLOPE);
 const under=up.clone().multiplyScalar(S).addScaledVector(out,-C),over=up.clone().multiplyScalar(S).addScaledVector(out,C);
 // On a narrow end piece they have their hands closer together; from underneath their thumbs keep clear of its end posts.
 const grip=narrow?half-.195:mid-.04,apart=narrow?.0875:.12;
 const hands=[true,false].map(right=>{
  const k=smooth(clamp(turned*2-(right?0:1),0,1)),x=side*(grip-(narrow?0:.02*(1-k)))+(right?1:-1)*apart,from=under.clone().lerp(over,k).normalize(),lift=UP.clone().addScaledVector(from,-from.y).normalize();
  const along=V(right?1:-1,0,0).multiplyScalar(Math.cos(Math.PI*k)).addScaledVector(lift,Math.sin(Math.PI*k)).normalize();
  return {pose:'Grip_Handle',hold:'rail',at:around(at,yaw,x,z,at.y+y).addScaledVector(from.clone().applyAxisAngle(UP,yaw),.08*Math.sin(Math.PI*k)),from:from.applyAxisAngle(UP,yaw),thumb:along.applyAxisAngle(UP,yaw),/* the forearm comes from above it while they pull, and from below once they push */elbow:V((right?1:-1)*(.1+Math.sin(Math.PI*k)),Math.cos(Math.PI*k),.2*(1-k)).applyAxisAngle(UP,yaw)};}) as unknown as HandPair;
 return {place,face,hands,low:clamp((.85+deeper-y)/.22,0,(narrow?2.9:2.6)+deeper*6),lean:lerp(.28,.04,smooth((y-.4)/.5))};
}
/** Where the two hands go on something carried upright, for one side of it, in its own frame: the hand nearer the end first.
 * `way` runs along what is held there, towards the end or, on a post, up it. */
export type Upright={at:readonly [T.Vector3,T.Vector3];way:readonly [T.Vector3,T.Vector3];/** where they stand to it, when that is not straight in front of their hands */stand?:readonly [number,number];/** how far they bend their knees */low?:number};
/** How far in from the end the hands are, between the bars, and the middle of a fist below the top of the rail. */
const RAIL:Partial<Record<LogisticsKind,readonly [number,number,number]>>={'pit-cable-gate':[.19,.35,.0285],'pit-mega-exit':[.14,.56,.021]},PLAIN_RAIL=[.14,.4,.036] as const;
/** Its top rail, measured on the drawn thing itself, wherever it runs. */
export function uprightOf(thing:T.Object3D,side:number,kind:LogisticsKind):Upright{
 const [near,far,fist]=RAIL[kind]??PLAIN_RAIL;
 thing.updateWorldMatrix(true,true);const own=thing.matrixWorld.clone(),box=new T.Box3(),p=V();{/* its real size, however it was scaled */const at=V(),turn=new T.Quaternion();own.decompose(at,turn,V());own.compose(at,turn,V(1,1,1));}const world=own.clone();own.invert();
 thing.traverse(o=>{if(!(o instanceof T.Mesh))return;const a=o.geometry.getAttribute('position');for(let i=0;i<a.count;i++)box.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).applyMatrix4(own));});
 const ray=new T.Raycaster(),end=side<0?-box.min.x:box.max.x,down=V(0,-1,0).transformDirection(world);
 const top=(x:number)=>{const hits:T.Vector3[]=[];for(let k=box.min.z;k<=box.max.z;k+=.005){ray.set(V(side*x,box.max.y+1,k).applyMatrix4(world),down);const h=ray.intersectObject(thing,true)[0];if(h){const q=h.point.clone().applyMatrix4(own);if(q.y>box.max.y-.045)hits.push(q);}}
  if(!hits.length)return null;const z=hits.map(q=>q.z);return V(side*x,Math.max(...hits.map(q=>q.y)),(Math.min(...z)+Math.max(...z))/2);};
 // The bent ends of a snake gate are too short to hold: one hand over its middle rail, the other round the end post.
 if(kind==='pit-snake-gate'){const rail=top(.175)!.setZ(-.239),y=rail.y-fist;rail.y=y+.005;return {at:[V(side*.488,y-.275,-.021),rail],way:[V(0,1,0),V(side,.1,0).normalize()],stand:[.6,.32],low:.3};}
 const [one,two]=[near,far].map(d=>{const at=top(end-d)??V(side*(end-d),box.max.y,0);at.y-=fist;return at;});
 return {at:[one,two],way:[V(side,0,0),V(side,0,0)]};
}
/** The post of a queue barrier, one hand above the other. */
export const postOf=(x:number):Upright=>({at:[V(x,.86,0),V(x,.76,0)],way:[V(0,1,0),V(0,1,0)],low:.4});
/** Where they stand to it: from its middle, along it and out in front. */
export const uprightPlace=(u:Upright)=>u.stand?{spread:u.stand[0],reach:u.stand[1]}:{spread:Math.abs(u.at[0].x+u.at[1].x)/2,reach:(u.at[0].z+u.at[1].z)/2+BELOW};
export function uprightHands(u:Upright,at:T.Vector3,yaw:number,side:number):HandPair{
 const hands=u.at.map((p,i)=>({pose:'Grip_Handle',/* a post in the fist, a rail with the sheet between fingers and thumb */hold:u.way[i].y>.9?'mug':'rail',...u.way[i].y>.9?{}:{from:V(0,Math.sin(RAIL_SLOPE),Math.cos(RAIL_SLOPE)).applyAxisAngle(UP,yaw)},at:around(at,yaw,p.x,p.z,at.y+p.y),/* thumbs towards each other along a rail, and up a post */thumb:u.way[i].clone().multiplyScalar(u.way[i].y>.9||i?1:-1).applyAxisAngle(UP,yaw)}) as unknown as Hold);
 return side>0?[hands[0],hands[1]]:[hands[1],hands[0]];
}
