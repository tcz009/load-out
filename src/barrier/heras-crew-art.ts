import * as T from 'three';
import {buildHerasCrewInventory,herasInventoryPostOffset,type HerasCrewInventoryContact} from '../render/equipment-models';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import type {SoloGrip} from './solo-carry';

/** Existing beginner drawing dimensions, in game units only. */
export const HERAS_BEGINNER={panelWidth:3,panelHeight:1.99,panelSeatY:.075,footWidth:.70,footDepth:.30,footHeight:.125,jointSpacing:3.1,runX:1.4} as const;
export const herasSocketSpread=HERAS_BEGINNER.jointSpacing/2-herasInventoryPostOffset(HERAS_BEGINNER.panelWidth);
export function beginnerHerasInventory(kind:'heras'|'foot'){
 const d=HERAS_BEGINNER;
 return kind==='heras'?buildHerasCrewInventory('heras_fence',{width:d.panelWidth,height:d.panelHeight}):buildHerasCrewInventory('fence_foot',{width:d.footWidth,height:d.footHeight,depth:d.footDepth,socketSpread:herasSocketSpread});
}
export const herasInventoryContact=(root:T.Object3D):HerasCrewInventoryContact|undefined=>root.userData.herasInventoryContact;
export function herasFootSolid(root:T.Object3D,id:string,position=root.position,yaw=root.rotation.y):PedestrianSolid|undefined{
 const spec=herasInventoryContact(root);if(spec?.assetId!=='fence_foot')return;
 return {id,x:position.x,z:position.z,halfX:spec.width/2,halfZ:spec.depth/2,yaw};
}
/** Place both wrists on the actual two source geometry grip points, keeping
 * left/right wrists from crossing if the carrier approaches the other face. */
export function herasGripTargets(contact:HerasCrewInventoryContact,yaw:number,facing:number,reach:number,height:number):T.Vector3[]{
 const delta=yaw-facing,orientation=Math.cos(delta)>=0?1:-1,span=contact.gripHalfSpan;
 return [-1,1].map(side=>new T.Vector3(side*orientation*span*Math.cos(delta),height,reach-side*orientation*span*Math.sin(delta)));
}
export function herasWristError(model:T.Object3D,hands:readonly T.Object3D[]){
 const spec=herasInventoryContact(model);if(!spec||hands.length!==2)return 0;
 const points=[-1,1].map(side=>model.localToWorld(new T.Vector3(side*spec.gripHalfSpan,spec.gripHeight,0))),actual=hands.map(h=>h.getWorldPosition(new T.Vector3()));
 return Math.min(Math.max(actual[0].distanceTo(points[0]),actual[1].distanceTo(points[1])),Math.max(actual[0].distanceTo(points[1]),actual[1].distanceTo(points[0])));
}
/** Measure the actual transformed upright ends and socket centres of the
 * rendered pieces. One socket per post, with positive insertion depth. */
export function herasSeating(panels:readonly T.Object3D[],feet:readonly T.Object3D[]){
 const sockets=feet.flatMap((f,index)=>{const spec=herasInventoryContact(f);return spec?.assetId==='fence_foot'?spec.sockets.map((p,i)=>({id:index+':'+i,point:f.localToWorld(new T.Vector3(...p)),radius:spec.socketRadius,depth:spec.socketDepth})):[];});
 const posts=panels.flatMap(p=>{const spec=herasInventoryContact(p);return spec?.assetId==='heras_fence'?spec.posts.map(point=>p.localToWorld(new T.Vector3(...point))):[];});
 const used=new Set<string>();let maxError=0,minDepth=Infinity,seated=0;
 for(const post of posts){
  const options=sockets.filter(s=>!used.has(s.id)).map(s=>({...s,error:Math.hypot(post.x-s.point.x,post.z-s.point.z),insertion:s.point.y-post.y})).sort((a,b)=>a.error-b.error);
  const nearest=options[0];if(!nearest){maxError=Infinity;continue;}
  maxError=Math.max(maxError,nearest.error);minDepth=Math.min(minDepth,nearest.insertion);
  if(nearest.error<=.012&&nearest.insertion>.02&&nearest.insertion<nearest.depth-.005){used.add(nearest.id);seated++;}
 }
 return {posts:posts.length,seated,distinctSockets:used.size,maxError,minDepth:Number.isFinite(minDepth)?minDepth:0,used:[...used]};
}

export type HerasCarryStage={kind:'walk'|'turn';label:string;target:T.Vector3;yaw:number;facing:number;fromYaw?:number;fromFacing?:number};
/** This game-only turn interpolation is deliberately scoped to the beginner
 * inventory panel. The old shared soloYaw ignored its interpolation input;
 * other jobs keep their current motion until separately reviewed. */
export function herasTurnYaw(a:number,b:number,t:number){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*T.MathUtils.clamp(t,0,1);}
export function herasCarryGait(delta:T.Vector3,facing:number){
 const length=Math.hypot(delta.x,delta.z);if(length<.0001)return undefined;
 return {x:(delta.x*Math.cos(facing)-delta.z*Math.sin(facing))/length*.16,z:(delta.x*Math.sin(facing)+delta.z*Math.cos(facing))/length*.16};
}
/** Native panel must clear the remaining upright rack stock before turning.
 * Travel the existing open rack-front and west side of the beginner run;
 * the final lateral step seats the two tips without crossing the next panel.
 * The old Undo control uses the same waypoints in reverse. */
export function herasPanelCarryRoute(pickup:SoloGrip,drop:SoloGrip,fromYaw:number,toYaw:number,reverse:boolean,rack:T.Vector3,laneX:number,solids:readonly PedestrianSolid[]):HerasCarryStage[]|null{
 const frontZ=rack.z+2.25,front=new T.Vector3(laneX,0,frontZ);
 const backFrom=(g:SoloGrip)=>g.root.clone().add(new T.Vector3(-Math.sin(g.facing)*.80,0,-Math.cos(g.facing)*.80));
 const rackClear=new T.Vector3((reverse?drop:pickup).root.x,0,frontZ);
 const walk=(target:T.Vector3,yaw:number,facing:number,label:string):HerasCarryStage=>({kind:'walk',target,yaw,facing,label});
 const turn:HerasCarryStage={kind:'turn',target:rackClear.clone(),fromYaw,fromFacing:pickup.facing,yaw:toYaw,facing:drop.facing,label:'turn-in-clear-space'};
 const route=reverse?[
  walk(backFrom(pickup),fromYaw,pickup.facing,'clear-installed-line'),
  walk(front,fromYaw,pickup.facing,'return-open-lane'),
  walk(rackClear,fromYaw,pickup.facing,'rack-front-clear'),
  turn,
  walk(drop.root,toYaw,drop.facing,'return-to-rack'),
 ]:[
  walk(rackClear,fromYaw,pickup.facing,'clear-remaining-rack-stock'),
  turn,
  walk(front,toYaw,drop.facing,'open-lane'),
  walk(backFrom(drop),toYaw,drop.facing,'align-outside-fence'),
  walk(drop.root,toYaw,drop.facing,'seat-approach'),
 ];
 let here=pickup.root;
 for(const stage of route){if(stage.kind==='walk'&&!pedestrianRoute(here,stage.target,solids))return null;here=stage.target;}
 return route;
}
