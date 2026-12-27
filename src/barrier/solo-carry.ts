import * as T from 'three';
import {pedestrianClear,pedestrianOutside,pedestrianRoute,pedestrianRouteLength,type PedestrianSolid} from '../render/pedestrian-nav';
/** Animation contact points for fictional game art, not a lifting method. */
export type SoloKit='met'|'heras'|'foot';
export type SoloGripProfile={height:number;lift:number;crouch:number};
export const SOLOCARRY:Readonly<Record<SoloKit,SoloGripProfile>>={met:{height:.72,lift:.22,crouch:.08},heras:{height:.94,lift:.16,crouch:.12},foot:{height:.12,lift:.32,crouch:.80}};
export const soloKit=(kind:string):kind is SoloKit=>kind==='met'||kind==='heras'||kind==='foot';
export type SoloGrip={root:T.Vector3;facing:number;routeLength:number};
const HAND_REACH=.40;
const angleOffsets=[0,Math.PI,.32,-.32,Math.PI-.32,Math.PI+.32,.58,-.58,Math.PI-.58,Math.PI+.58];
/** Keep hands at the centre of the game mesh; choose an accessible side
 * instead of trying to phase the worker through a rack or an installed panel. */
export function soloGripAt(centre:T.Vector3,yaw:number,solids:readonly PedestrianSolid[],from:T.Vector3,reach=HAND_REACH,preferredFacing?:number):SoloGrip|null{
 const start=pedestrianOutside(from,solids);if(!start)return null;let best:SoloGrip|null=null,bestCost=Infinity;
 for(const offset of angleOffsets){
  const facing=yaw+offset+Math.PI;if(preferredFacing!==undefined&&Math.abs(Math.atan2(Math.sin(facing-preferredFacing),Math.cos(facing-preferredFacing)))>.05)continue;const root=new T.Vector3(centre.x-Math.sin(facing)*reach,0,centre.z-Math.cos(facing)*reach);
  if(!pedestrianClear(root,solids))continue;const route=pedestrianRoute(start,root,solids);if(!route)continue;
  const length=pedestrianRouteLength(route),normalPenalty=Math.abs(Math.sin(offset))*.40,cost=length+normalPenalty;
  if(cost<bestCost){best={root,facing,routeLength:length};bestCost=cost;}
 }
 return best;
}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const soloYaw=(a:number,b:number,t:number)=>a+wrap(b-a);
/** Mesh planes have the same game footprint after a half turn. Keep the
 * load across the actor, not lengthwise through their body, even when a
 * destination must be approached from the other face. */
export function soloCarryOrientation(fromYaw:number,fromFacing:number,toYaw:number,toFacing:number){
 const side=Math.cos(fromFacing-fromYaw)>0?0:Math.PI,fromTilt=wrap(fromFacing-fromYaw-side);
 const endYaw=Math.cos(toFacing-toYaw-side)>0?toYaw:toYaw+Math.PI,toTilt=wrap(toFacing-endYaw-side);
 return {endYaw,yawAt(t:number){return soloYaw(fromFacing,toFacing,t)-side-(fromTilt+(toTilt-fromTilt)*t);}};
}
export function soloBodyClearance(model:T.Object3D,actor:T.Object3D){
 const yaw=model.rotation.y;return Math.abs((actor.position.x-model.position.x)*Math.sin(yaw)+(actor.position.z-model.position.z)*Math.cos(yaw));
}
export function soloHandCentre(hands:readonly T.Object3D[]):T.Vector3{
 const centre=new T.Vector3();for(const hand of hands)centre.add(hand.getWorldPosition(new T.Vector3()));return centre.multiplyScalar(1/Math.max(1,hands.length));
}
/** The actual posed hand meshes are authoritative for a carried item's
 * world transform. No route clock is allowed to move the kit ahead of them. */
export function attachSoloKit(model:T.Object3D,hands:readonly T.Object3D[],yaw:number,localGripHeight:number){
 const middle=soloHandCentre(hands);model.position.set(middle.x,middle.y-localGripHeight,middle.z);model.rotation.y=yaw;
 return middle.distanceTo(model.position.clone().add(new T.Vector3(0,localGripHeight,0)));
}
