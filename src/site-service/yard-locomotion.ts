import * as T from 'three';
import type {PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';

/** Yard actors face local +Z (eyes, nose, boot toes). Ordinary transit follows
 * the actual cleared route segment, including detours. A terminal work mark
 * facing is separate; no translation is permitted while turning sharply. */
const TURN_RATE=5,TRAVEL_YAW=.20,ARRIVAL_YAW=.025,ARRIVAL_DISTANCE=.018;
export const yawError=(target:number,current:number)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));
export type YardWalkOptions={arrivalHeading?:number; /** Only an intentional short, grip-constrained alignment/retreat. */ workAligned?:boolean};
export type YardWalkStep={arrived:boolean; turning:boolean; turnRadians:number;mode:'travel'|'aligned'|'turn'|'idle'};
type Stats={travelSamples:number;minForwardDot:number;travelDistance:number;alignedSamples:number;alignedReverse:number;turnSamples:number;maxYawRate:number;travelFeetSamples:number;travelFeetDrift:number;turnFeetSamples:number;turnFeetDrift:number};
const stats=new WeakMap<PedestrianActors,Stats>();
const feet=new WeakMap<T.Object3D,{nav:PedestrianActors;mode:YardWalkStep['mode'];points:T.Vector3[]}>();
export function yardWalkStats(nav:PedestrianActors){let s=stats.get(nav);if(!s){s={travelSamples:0,minForwardDot:1,travelDistance:0,alignedSamples:0,alignedReverse:0,turnSamples:0,maxYawRate:0,travelFeetSamples:0,travelFeetDrift:0,turnFeetSamples:0,turnFeetDrift:0};stats.set(nav,s);}return s;}
/** Observe actual rendered boot roots after the pose, not a synthetic gait
 * calculation. Consecutive grounded stance samples within the same movement
 * mode are measured separately from turn and intentional alignment. */
export function trackYardFeet(nav:PedestrianActors,actor:{root:T.Object3D;boots:readonly T.Object3D[]},step:YardWalkStep){
 const s=yardWalkStats(nav),points=actor.boots.map(b=>b.getWorldPosition(new T.Vector3())),prior=feet.get(actor.root);
 if(prior?.nav===nav&&prior.mode===step.mode&&(step.mode==='travel'||step.mode==='turn'))for(let i=0;i<points.length;i++){const a=prior.points[i],b=points[i];if(a.y<=.005&&b.y<=.005){const drift=Math.hypot(a.x-b.x,a.z-b.z);if(step.mode==='travel'){s.travelFeetSamples++;s.travelFeetDrift=Math.max(s.travelFeetDrift,drift);}else{s.turnFeetSamples++;s.turnFeetDrift=Math.max(s.turnFeetDrift,drift);}}}
 feet.set(actor.root,{nav,mode:step.mode,points});
}
export function publishYardWalk(root:HTMLElement,nav:PedestrianActors){const s=yardWalkStats(nav);Object.assign(root.dataset,{yardTravelSamples:String(s.travelSamples),yardForwardDot:s.minForwardDot.toFixed(5),yardTravelMetres:s.travelDistance.toFixed(3),yardAlignedSamples:String(s.alignedSamples),yardAlignedReverse:String(s.alignedReverse),yardTurnSamples:String(s.turnSamples),yardMaxYawRate:s.maxYawRate.toFixed(3),yardTravelFeetSamples:String(s.travelFeetSamples),yardTravelFeetDrift:s.travelFeetDrift.toFixed(5),yardTurnFeetSamples:String(s.turnFeetSamples),yardTurnFeetDrift:s.turnFeetDrift.toFixed(5)});}

export function advanceYardWalk(nav:PedestrianActors,root:T.Object3D,target:T.Vector3,solids:readonly PedestrianSolid[],speed:number,dt:number,{arrivalHeading,workAligned=false}:YardWalkOptions={}):YardWalkStep{
 const elapsed=Math.max(0,dt),start=root.position.clone(),startYaw=root.rotation.y;
 const turn=(heading:number)=>{root.rotation.y+=T.MathUtils.clamp(yawError(heading,root.rotation.y),-elapsed*TURN_RATE,elapsed*TURN_RATE);root.updateMatrixWorld(true);return Math.abs(yawError(heading,root.rotation.y));};
 if(workAligned&&arrivalHeading===undefined)throw Error('Work-aligned step requires an explicit work heading');
 if(root.position.distanceTo(target)<ARRIVAL_DISTANCE){
  if(arrivalHeading!==undefined)turn(arrivalHeading);
 }else{
  nav.move(root,target,solids,Math.max(0,speed)*elapsed,false,(from,to)=>{
   const h=workAligned?arrivalHeading!:Math.atan2(to.x-from.x,to.z-from.z);
   return turn(h)<=TRAVEL_YAW;
  });
 }
 const moved=root.position.distanceTo(start)>1e-7,turnRadians=Math.abs(yawError(root.rotation.y,startYaw));
 // Finish facing only after the translation has settled. Never add a second
 // steering update to the same moving frame or replace the route position.
 const arrived=root.position.distanceTo(target)<ARRIVAL_DISTANCE&&(arrivalHeading===undefined||Math.abs(yawError(arrivalHeading,root.rotation.y))<ARRIVAL_YAW);
 const turning=!moved&&turnRadians>1e-6,mode=moved?(workAligned?'aligned':'travel'):turning?'turn':'idle',s=yardWalkStats(nav);
 if(elapsed>0)s.maxYawRate=Math.max(s.maxYawRate,turnRadians/elapsed);
 if(turning)s.turnSamples++;
 if(moved){const d=root.position.clone().sub(start),length=Math.hypot(d.x,d.z),dot=length>1e-7?(d.x*Math.sin(root.rotation.y)+d.z*Math.cos(root.rotation.y))/length:1;if(mode==='travel'){s.travelSamples++;s.travelDistance+=length;s.minForwardDot=Math.min(s.minForwardDot,dot);}else{s.alignedSamples++;if(dot<0)s.alignedReverse++;}}
 return {arrived,turning,turnRadians,mode};
}
