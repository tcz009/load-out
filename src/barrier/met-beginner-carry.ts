import * as T from 'three';
import {pedestrianClear,pedestrianOutside,pedestrianRoute,pedestrianRouteLength,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import type {SoloGrip} from './solo-carry';
/** Beginner-only game artwork layout/animation. Authentic existing model,
 * four original stock identities, no real handling or construction guidance. */
export const BEGINNER_MET={rackDepth:3.55,rackFirstZ:-.75,pitch:.82,linePitch:2.275,cornerX:2.88,cornerZ:-2.775,reach:.40,rackClearZ:6.75,laneX:-1.80,cornerTurnZ:-3.25,cornerApproachZ:-3.90} as const;
export function metStockPosition(rack:T.Vector3,i:number){return rack.clone().add(new T.Vector3(0,0,BEGINNER_MET.rackFirstZ+i*BEGINNER_MET.pitch));}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const metTurnYaw=(from:number,to:number,t:number)=>from+wrap(to-from)*T.MathUtils.clamp(t,0,1);
export function metCarryGait(delta:T.Vector3,facing:number){const l=Math.hypot(delta.x,delta.z);return l<.0001?undefined:{x:(delta.x*Math.cos(facing)-delta.z*Math.sin(facing))/l*.16,z:(delta.x*Math.sin(facing)+delta.z*Math.cos(facing))/l*.16};}
/** Existing model's actual mesh is held across the two wrists; the model's
 * transformation is still derived from the posed hand centre every frame. */
export function metGripTargets(yaw:number,facing:number,height:number){const d=yaw-facing,side=Math.cos(d)>=0?1:-1;return [-1,1].map(s=>new T.Vector3(s*side*.15*Math.cos(d),height,BEGINNER_MET.reach-s*side*.15*Math.sin(d)));}
export function metGripAt(centre:T.Vector3,facing:number,solids:readonly PedestrianSolid[],from:T.Vector3):SoloGrip|null{
 const start=pedestrianOutside(from,solids);if(!start)return null;
 const root=new T.Vector3(centre.x-Math.sin(facing)*BEGINNER_MET.reach,0,centre.z-Math.cos(facing)*BEGINNER_MET.reach);
 if(!pedestrianClear(root,solids))return null;const route=pedestrianRoute(start,root,solids);return route?{root,facing,routeLength:pedestrianRouteLength(route)}:null;
}
export type MetStage={kind:'walk'|'turn';label:string;target:T.Vector3;yaw:number;facing:number;fromYaw:number;fromFacing:number};
type Pose={point:T.Vector3;yaw:number;facing:number;label:string};
/** The same safe route is travelled backward for native Undo. The rack is
 * withdrawn straight at the stock plane before turning in an open apron.
 * Sideways gait lets the held panel stay crosswise while walking the lane.
 * Only the final corner turns in a second open space and approaches from the
 * south, avoiding the previous leg. Reject blocked actor segments instead of
 * letting a generic path detour drag the long carried panel through stock. */
export function metCarryRoute(rackGrip:SoloGrip,siteGrip:SoloGrip,siteYaw:number,corner:boolean,reverse:boolean,solids:readonly PedestrianSolid[]):MetStage[]|null{
 const c=BEGINNER_MET,point=(x:number,z:number)=>new T.Vector3(x,0,z),rackClear=point(rackGrip.root.x,c.rackClearZ),transitYaw=-Math.PI/2,transitFacing=Math.PI/2;
 const nodes:Pose[]=[{point:rackGrip.root.clone(),yaw:0,facing:rackGrip.facing,label:'rack-grip'},
 {point:rackClear.clone(),yaw:0,facing:rackGrip.facing,label:'withdraw-straight'},
 {point:rackClear.clone(),yaw:transitYaw,facing:transitFacing,label:'turn-clear-apron'},
 {point:point(c.laneX,c.rackClearZ),yaw:transitYaw,facing:transitFacing,label:'cross-open-apron'}];
 if(corner){nodes.push({point:point(c.laneX,c.cornerTurnZ),yaw:transitYaw,facing:transitFacing,label:'follow-service-lane'},
 {point:point(c.laneX,c.cornerTurnZ),yaw:siteYaw,facing:siteGrip.facing,label:'turn-clear-corner'},
 {point:point(c.laneX,c.cornerApproachZ),yaw:siteYaw,facing:siteGrip.facing,label:'clear-end-of-installed-line'},
 {point:point(siteGrip.root.x,c.cornerApproachZ),yaw:siteYaw,facing:siteGrip.facing,label:'carry-outside-corner'});}
 else nodes.push({point:point(c.laneX,siteGrip.root.z),yaw:transitYaw,facing:transitFacing,label:'follow-service-lane'});
 nodes.push({point:siteGrip.root.clone(),yaw:siteYaw,facing:siteGrip.facing,label:'line-setdown-approach'});
 const path=reverse?[...nodes].reverse():nodes,stages:MetStage[]=[];
 for(let i=1;i<path.length;i++){const from=path[i-1],to=path[i],turn=from.point.distanceToSquared(to.point)<1e-7;
  if(!pedestrianClear(to.point,solids)||(!turn&&!pedestrianSegmentClear(from.point,to.point,solids)))return null;
  // Never introduce a hidden yaw change during a translating stage.
  if(!turn&&(Math.abs(wrap(to.yaw-from.yaw))>.002||Math.abs(wrap(to.facing-from.facing))>.002))return null;
  stages.push({kind:turn?'turn':'walk',label:reverse?'return-'+from.label:to.label,target:to.point.clone(),yaw:to.yaw,facing:to.facing,fromYaw:from.yaw,fromFacing:from.facing});
 }
 return stages;
}
