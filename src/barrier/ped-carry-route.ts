import * as T from 'three';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import type {SoloGrip} from './solo-carry';
import type {HerasCarryStage} from './heras-crew-art';

/** One person carrying one Ped flat out in front: clear of the pack before it is
 * turned, up the open middle of the lane, turned there, then on to its mark. The
 * get-out is the same way home. Game movement only, not handling guidance. */
export const PED_LANE_X=-.66,PED_CLEAR_Z=5.1;
/** The side a Ped is set down from: always the open lane, or the crowd's end for one across it. */
export const pedMarkFacing=(slot:{pos:{x:number};yaw:number})=>Math.abs(Math.cos(slot.yaw))>.5?Math.PI:slot.pos.x>PED_LANE_X?Math.PI/2:-Math.PI/2;
export function pedCarryRoute(pickup:SoloGrip,drop:SoloGrip,fromYaw:number,reverse:boolean,solids:readonly PedestrianSolid[]):HerasCarryStage[]|null{
 // The barrier keeps one angle to the person all the way, so it turns only when they do.
 const held=fromYaw-pickup.facing,at=(x:number,z:number)=>new T.Vector3(x,0,z),stages:HerasCarryStage[]=[];let here=pickup.root,facing=pickup.facing;
 const walk=(target:T.Vector3,label:string)=>{if(here.distanceTo(target)>.01)stages.push({kind:'walk',target,yaw:facing+held,facing,label});here=target;};
 const turn=(to:number)=>{const next=facing+Math.atan2(Math.sin(to-facing),Math.cos(to-facing));if(Math.abs(next-facing)<.01)return;stages.push({kind:'turn',target:here.clone(),fromYaw:facing+held,fromFacing:facing,yaw:next+held,facing:next,label:'turn-in-clear-space'});facing=next;};
 const mark=reverse?pickup:drop,pack=reverse?drop:pickup,across=Math.abs(Math.sin(mark.facing))<.5,south=at(PED_LANE_X,PED_CLEAR_Z),beside=at(pack.root.x,PED_CLEAR_Z),level=at(PED_LANE_X,mark.root.z);
 if(!reverse){
  walk(beside,'clear-of-pack');turn(Math.PI/2);walk(south,'round-the-pack');turn(Math.PI);
  if(!across){walk(level,'open-lane');turn(drop.facing);}
  walk(drop.root,'set-on-line');
 }else{
  if(!across){walk(level,'off-the-line');turn(0);}
  walk(south,'open-lane');turn(-Math.PI/2);walk(beside,'round-the-pack');turn(Math.PI);walk(drop.root,'up-to-the-pack');
 }
 here=pickup.root;for(const s of stages){if(s.kind==='walk'&&!pedestrianRoute(here,s.target,solids))return null;here=s.target;}
 return stages;
}
