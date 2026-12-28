import * as T from 'three';
import {TURN_SPEED,turnTowards} from './crew-turn';
import {kitModel} from '../truss/kit-models';
import type {AudioEngine} from '../game/audio';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {CrewWalk,tween,wrists,type CrewActor,type Script} from './section-carry';

/** Met barriers as Tommy's photos show them: stacked upside down on a leaning
 * stillage, feet hooked over its high back rail. One person slides the top one
 * off to the side, then carries it in, every long V foot on the same side of the
 * line. Nothing is at leg height in front of the stack, so whoever takes one
 * never stands among the feet. Turning it over beside the stillage is our own
 * placeholder until Tommy says where that happens.
 * Game artwork and movement only, not handling guidance. */
export const MET_K=2.25/2.326;
/** Side view of the supplied models, in their own metres. */
const TOP=1.153,LEAN=131*Math.PI/180,STEP=.0626/Math.cos(41*Math.PI/180),CHANNEL={y:.174,z:.5},BACK=-.13,MID=.62,HOLD=.95;
/** The stillage stands here; its open, low side faces the crew. */
export const MET_RACK={x:-3.4,z:2,halfX:1.2,halfZ:.69} as const;
const FRONT=MET_RACK.z+MET_RACK.halfZ+.37,SIDE_X=-.85,LINE=FRONT-.9,/** Half a step back as it turns, clear of the foot that ends up in front. */CLEAR=FRONT+.08,LIFT=.15,CARRY=.22;
/** How far the frame is held in front on the walk, and how far off the person stops to take it up or set it down. */
export const MET_REACH=.46,MET_STAND=.62;
const EAST_X=5.3,NORTH_Z=-3.2,BACK_Z=-4.25,OUTER_Z=5.35;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp,PI=Math.PI;
const spin=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
export type MetSlot={x:number;z:number;yaw:number};
export type MetPose={x:number;y:number;z:number;tilt:number;yaw:number};
/** A barrier by the middle of its frame: `tilt` 0 is the right way up, half a turn upside down. */
const middle=(p:MetPose)=>V(p.x,p.y,p.z);
export const metMatrixPoint=(p:MetPose,x:number,y:number,z:number)=>V(x,y-MID,z).multiplyScalar(MET_K).applyEuler(new T.Euler(p.tilt,p.yaw,0,'YXZ')).add(middle(p));
const railY=(k:number)=>(CHANNEL.y+k*STEP)*MET_K;
/** Where the barriers' top rails lie; measured from the art once it is loaded. */
let channelZ=MET_RACK.z+.632;
/** Barrier k of the stack, counted from the bottom, slid `along` towards the lane. */
export function metInStack(k:number,along=0,lift=0):MetPose{const r=(MID-TOP)*MET_K;return {x:MET_RACK.x+along,y:railY(k)+r*Math.cos(LEAN)+lift,z:channelZ+r*Math.sin(LEAN),tilt:LEAN,yaw:0};}
export const metOnMark=(s:MetSlot):MetPose=>({x:s.x,y:MID*MET_K,z:s.z,tilt:0,yaw:s.yaw});
const STOOD:MetPose={x:SIDE_X,y:MID*MET_K,z:LINE,tilt:0,yaw:0};
/** Lowest the middle can be without any part touching the floor. */
const floorFor=(tilt:number)=>MET_K*Math.max(...[[0,0],[0,.671],[0,-.104],[TOP,0]].map(([y,z])=>-((y-MID)*Math.cos(tilt)-z*Math.sin(tilt))))+.03;
/** Clear of the stillage and upside down, to the right way up on the floor, 0 to
 * 1. It goes out to arm's length first, so its rail never comes near the body. */
export function metTurnOver(k:number,u:number):MetPose{
 const s=(a:number,b:number)=>{const t=clamp((u-a)/(b-a),0,1);return t*t*(3-2*t);},from=metInStack(k,0,LIFT),tilt=LEAN*(1-s(.1,.86)),floor=MID*MET_K;
 return {x:SIDE_X,y:Math.max(lerp(from.y,floor,s(.25,1)),Math.min(floorFor(tilt),lerp(9,floor,s(.86,1)))),z:lerp(from.z,LINE,s(0,.34)),tilt,yaw:0};
}
/** Floor a set-out barrier takes up, its long V foot included, for people walking round it. */
export const metSolid=(id:string,s:MetSlot):PedestrianSolid=>({id,x:s.x+Math.sin(s.yaw)*.18,z:s.z+Math.cos(s.yaw)*.18,halfX:1.3,halfZ:.3,yaw:s.yaw});
export type MetNode={x:number;z:number;facing:number};
/** From behind the stood-up barrier to its mark, always walking with the barrier
 * out in front. Lane marks go straight down the lane; the closed end is reached
 * from beyond it; the far side goes round the open end of the build. */
export function metWalk(s:MetSlot):MetNode[]{
 const E=PI/2,at=(x:number,z:number,facing:number)=>({x,z,facing}),home=at(SIDE_X,LINE-MET_STAND,0),stand=at(s.x-Math.sin(s.yaw)*MET_STAND,s.z-Math.cos(s.yaw)*MET_STAND,s.yaw);
 if(Math.sin(s.yaw)<-.5)return [home,at(SIDE_X,OUTER_Z,0),at(SIDE_X,OUTER_Z,E),at(EAST_X,OUTER_Z,E),at(EAST_X,OUTER_Z,PI),at(EAST_X,s.z,PI),at(EAST_X,s.z,-E),stand];
 if(Math.cos(s.yaw)>.5)return [home,at(SIDE_X,home.z,PI),at(SIDE_X,NORTH_Z,PI),at(SIDE_X,NORTH_Z,0),at(SIDE_X,BACK_Z,0),at(s.x,BACK_Z,0),stand];
 return s.z>home.z?[home,at(SIDE_X,s.z,0),at(SIDE_X,s.z,E),stand]:[home,at(SIDE_X,home.z,PI),at(SIDE_X,s.z,PI),at(SIDE_X,s.z,E),stand];
}
/** The way back to beside the stillage, turned round to walk forwards again. */
export function metWalkHome(s:MetSlot):MetNode[]{
 const E=PI/2,at=(x:number,z:number,facing:number)=>({x,z,facing}),out=metWalk(s),home=out[0],stand=out[out.length-1],off=out[out.length-2];
 if(Math.sin(s.yaw)<-.5)return [stand,off,at(EAST_X,s.z,0),at(EAST_X,OUTER_Z,0),at(EAST_X,OUTER_Z,-E),at(SIDE_X,OUTER_Z,-E),at(SIDE_X,OUTER_Z,-PI),at(SIDE_X,home.z,-PI),home];
 if(Math.cos(s.yaw)>.5)return [stand,off,at(SIDE_X,BACK_Z,0),home];
 return [stand,off,at(SIDE_X,s.z,0),home];
}
export type MetCrewDeps={scene:T.Scene;audio:AudioEngine;actor:CrewActor;move:(a:CrewActor,to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>boolean;solids:(skip?:T.Group)=>PedestrianSolid[];beat:(stage:string,travel:number)=>void;grip:(error:number,clearance:number)=>void;held:(on:boolean)=>void;still:()=>boolean};
/** Splits the supplied loaded stillage into the empty frame the stock hangs on. */
export function emptyStillage(){
 const src=kitModel('review-met-stillage'),one=kitModel('review-met-barrier');if(!src||!one)throw new Error('Approved Met art unavailable');
 const art=src.clone(true),gone:T.Object3D[]=[];art.traverse(o=>{if(/^Met[ _]barrier/.test(o.name))gone.push(o);});if(!gone.length)throw new Error('Met stillage art has changed');gone.forEach(o=>o.removeFromParent());
 const root=new T.Group();root.add(art);root.scale.setScalar(MET_K);return root;
}
/** One barrier whose own origin is the middle of its frame. */
export function metBarrier(){
 const art=kitModel('review-met-barrier')!.clone(true),b=new T.Box3().setFromObject(art),g=new T.Group(),root=new T.Group();
 art.position.x-=(b.min.x+b.max.x)/2;art.position.y-=b.min.y+MID;art.position.z+=BACK-b.min.z;g.add(art);g.scale.setScalar(MET_K);root.add(g);root.rotation.order='YXZ';root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});return root;
}
export class MetStillageCrew{
 readonly barriers:T.Group[]=[];private stillage=emptyStillage();private gait=new CrewWalk();private standing:T.Group|null=null;
 constructor(private d:MetCrewDeps,private slots:readonly MetSlot[]){
  this.stillage.position.set(MET_RACK.x,0,MET_RACK.z);this.stillage.updateWorldMatrix(true,true);const box=new T.Box3().setFromObject(this.stillage);this.stillage.position.y-=box.min.y;
  channelZ=box.max.z-.0555*MET_K;this.stillage.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});d.scene.add(this.stillage);
  for(let i=0;i<slots.length;i++){const g=metBarrier();this.barriers.push(g);d.scene.add(g);}
  this.reset();
 }
 /** Slot 0 is the top of the stack. */
 private level(index:number){return this.slots.length-1-index;}
 private put(g:T.Group,p:MetPose){g.position.set(p.x,p.y,p.z);g.rotation.set(p.tilt,p.yaw,0);}
 reset(){this.standing=null;this.barriers.forEach((g,i)=>this.put(g,metInStack(this.level(i))));}
 rest(){return V(MET_RACK.x+.5,0,FRONT+.75);}
 solids():PedestrianSolid[]{const g=this.standing;return [{id:'met-stillage',x:MET_RACK.x,z:MET_RACK.z,halfX:MET_RACK.halfX,halfZ:MET_RACK.halfZ},...g?[metSolid('met-standing',{x:g.position.x,z:g.position.z,yaw:g.rotation.y})]:[]];}
 advance(run:Script,dt:number){this.gait.dt=dt;return !!run.next(dt*(this.d.still()?30:1)).done;}
 private *walkTo(x:number,z:number,facing:number):Script{
  const a=this.d.actor,goal=V(x,0,z);let waited=0;
  while(true){const dt=yield;waited+=dt;const b=a.root.position.clone(),there=this.d.move(a,goal,this.d.solids(),dt*3)&&a.root.position.distanceTo(goal)<.09,m=a.root.position.clone().sub(b);
   if(there||m.lengthSq()<1e-7)a.root.rotation.y=turnTowards(a.root.rotation.y,facing,dt);else a.root.rotation.y=turnTowards(a.root.rotation.y,Math.atan2(m.x,m.z),dt,TURN_SPEED,Math.min(1,dt*12));
   this.gait.pose(a);if(there&&Math.abs(Math.sin((facing-a.root.rotation.y)/2))<.03||waited>9)return;}
 }
 /** Both hands on the frame or mesh at height `grip` of the barrier. The barrier
  * goes where the posed hands are, so it can never run ahead of them. */
 private hold(g:T.Group,p:MetPose,grip:number,reach=1){
  const a=this.d.actor;this.put(g,p);const points=[-.17,.17].map(x=>metMatrixPoint(p,x/MET_K,grip,0)),c=points[0].clone().add(points[1]).multiplyScalar(.5),away=Math.hypot(c.x-a.root.position.x,c.z-a.root.position.z);
  this.gait.pose(a,clamp((1.02-c.y)/.5,0,1)*reach,reach,c.y,wrists(a,points),clamp((away-.40)/1.2,0,.28)*reach);
  if(reach<1)return;a.root.updateMatrixWorld(true);const h=a.hands.map(o=>o.getWorldPosition(new T.Vector3())),m=h[0].add(h[1]).multiplyScalar(.5);this.d.grip(m.distanceTo(c),away);g.position.add(m.sub(c));
 }
 /** Held out in front of a person who is standing or walking. */
 private carryPose(lift:number,reach=MET_REACH):MetPose{const r=this.d.actor.root;return {x:r.position.x+Math.sin(r.rotation.y)*reach,y:MID*MET_K+lift,z:r.position.z+Math.cos(r.rotation.y)*reach,tilt:0,yaw:r.rotation.y};}
 private *walk(g:T.Group,nodes:readonly MetNode[]):Script{
  const a=this.d.actor,cost=nodes.slice(1).map((n,i)=>{const p=nodes[i],d=Math.hypot(n.x-p.x,n.z-p.z);return d?d/3.1+.12:Math.abs(Math.atan2(Math.sin(n.facing-p.facing),Math.cos(n.facing-p.facing)))/2.9;}),total=cost.reduce((x,y)=>x+y,0);let gone=0;
  for(const [i,t] of cost.entries()){const p=nodes[i],n=nodes[i+1];
   yield* tween(t,u=>{a.root.position.set(lerp(p.x,n.x,u),0,lerp(p.z,n.z,u));a.root.rotation.y=spin(p.facing,n.facing,u);this.hold(g,this.carryPose(CARRY),HOLD);this.d.beat('Carry piece',(gone+t*u)/total);});gone+=t;}
 }
 /** Slid off the side of the stack and turned the right way up there, or back again. */
 private *stackMove(g:T.Group,index:number,back:boolean):Script{
  const k=this.level(index),a=this.d.actor,stand=(x:number,z=FRONT)=>{a.root.position.set(x,0,z);a.root.rotation.y=PI;},far=SIDE_X-MET_RACK.x;
  const parts=[
   {t:.25,at:(u:number)=>{stand(MET_RACK.x);this.hold(g,metInStack(k,0,LIFT*u),MID);}},
   {t:1.15,at:(u:number)=>{stand(MET_RACK.x+far*u);this.hold(g,metInStack(k,far*u,LIFT),MID);}},
   {t:1.25,at:(u:number)=>{stand(SIDE_X,lerp(FRONT,CLEAR,clamp(u*1.6,0,1)));this.hold(g,metTurnOver(k,u),lerp(MID,TOP-.02,clamp(u/.36,0,1)));}},
  ];
  for(const p of back?[...parts].reverse():parts)yield* tween(p.t,u=>p.at(back?1-u:u));
 }
 private sound(id:Parameters<AudioEngine['playYard']>[0],volume:number){void this.d.audio.playYard(id,{volume});}
 *build(index:number):Script{
  const g=this.barriers[index],slot=this.slots[index],k=this.level(index),nodes=metWalk(slot),b=this.d.beat;
  b('Approach',0);yield* this.walkTo(MET_RACK.x,FRONT,PI);b('Take hold',0);yield* tween(.25,u=>this.hold(g,metInStack(k),MID,u));this.d.held(true);this.sound('kit.barrier_1',.5);
  b('Slide it off the side',0);yield* this.stackMove(g,index,false);this.d.held(false);this.sound('kit.barrier_2',.6);yield* tween(.18,u=>this.hold(g,STOOD,TOP-.02,1-u));
  this.standing=g;b('Round to the flat side',0);yield* this.walkTo(SIDE_X,nodes[0].z,0);this.standing=null;
  yield* this.raise(g,true);yield* this.walk(g,nodes);yield* this.lower(g,metOnMark(slot));
 }
 *strike(index:number):Script{
  const g=this.barriers[index],slot=this.slots[index],k=this.level(index),nodes=metWalkHome(slot),b=this.d.beat;
  // Round the barrier being fetched as well as the others, never through it.
  this.standing=g;b('Approach',0);yield* this.walkTo(nodes[0].x,nodes[0].z,nodes[0].facing);this.standing=null;yield* this.raise(g,true);yield* this.walk(g,nodes);yield* this.lower(g,STOOD);
  this.standing=g;b('Round to the foot side',1);yield* this.walkTo(SIDE_X,CLEAR,PI);this.standing=null;yield* tween(.18,u=>this.hold(g,STOOD,TOP-.02,u));this.d.held(true);
  b('Slide it back on',1);yield* this.stackMove(g,index,true);this.d.held(false);this.sound('kit.barrier_2',.7);yield* tween(.25,u=>this.hold(g,metInStack(k),MID,1-u));this.put(g,metInStack(k));
 }
 private *raise(g:T.Group,on:boolean):Script{this.d.beat('Take hold',0);const p=this.carryPose(0,MET_STAND);yield* tween(.2,u=>this.hold(g,p,HOLD,u));this.d.held(on);yield* tween(.32,u=>this.hold(g,this.carryPose(CARRY*u,lerp(MET_STAND,MET_REACH,u)),HOLD));}
 private *lower(g:T.Group,mark:MetPose):Script{this.d.beat('Set down',1);yield* tween(.34,u=>this.hold(g,this.carryPose(CARRY*(1-u),lerp(MET_REACH,MET_STAND,u)),HOLD));this.d.held(false);this.put(g,mark);yield* tween(.16,u=>this.hold(g,mark,HOLD,1-u));this.put(g,mark);}
 dispose(){this.stillage.removeFromParent();for(const g of this.barriers)g.removeFromParent();}
}
