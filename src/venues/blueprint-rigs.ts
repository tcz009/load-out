import * as T from 'three';
import {basisFor,getComponent} from '../truss/components';
import {normalizedPieces,placementExtent} from '../truss/placement';
import {isRoomKit,roomFootprint} from '../truss/room-blueprint';
import {importDesignJson,validateDesign,type DesignDef} from '../truss/studio';
import {designKind} from '../truss/blueprint-steps';
import {BAR,across,fingerprint,type FlownLamp} from '../truss/flown-bar';
import {HANG,TRUSS} from '../hoists/truss-plan';
import type {Placement} from '../festival/festival-layout';

/** A Blueprint design as one set of real kit for Own Your Event. `turn` is the
 * part's exact rotation about its own joint: truss lies, stands and hangs, which
 * a yaw cannot say. */
export type RigPart=Placement&{turn?:readonly [number,number,number,number];/** a light the player drew and hung: drawn with its own aim and colour, not as loose kit */lamp?:FlownLamp};
export type BlueprintSet={id:string;name:string;parts:RigPart[];footprint:readonly[number,number];stage:boolean;overlay:boolean;/** goes in a roof slot, never on the ground */hang?:boolean;design:DesignDef};
const M=.5;
/** Named by content, so an event keeps the rig it was built with whatever
 * happens to the drawing afterwards. */
export function blueprintSetId(design:DesignDef):string{
 // Who hung it, and how well, is not part of what it is. A design that stands on the floor is named exactly as it always was.
 const {built:_,...flown}=design.flown??{};return 'set-blueprint-'+fingerprint(JSON.stringify([design.name,design.tags,normalizedPieces(design.pieces),...(design.flown?[flown]:[])]));
}
export function blueprintSet(design:DesignDef):BlueprintSet|null{
 if(!validateDesign(design).ok)return null;if(design.flown)return hangingSet(design);
 const pieces=normalizedPieces(design.pieces).sort((a,b)=>a.anchor[1]-b.anchor[1]);
 let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
 for(const piece of pieces){
  const e=placementExtent(getComponent(piece.componentId)!,piece),r=isRoomKit(piece.componentId)?roomFootprint(piece):undefined;
  left=Math.min(left,r?.left??e.min[0]*M);right=Math.max(right,r?.right??e.max[0]*M);near=Math.min(near,r?.near??e.min[2]*M);far=Math.max(far,r?.far??e.max[2]*M);
 }
 const x=(left+right)/2,z=(near+far)/2,axes=new T.Matrix4(),q=new T.Quaternion();
 const parts=pieces.map((piece):RigPart=>{
  const b=basisFor(getComponent(piece.componentId)!.orientationMode,piece.orientation);
  q.setFromRotationMatrix(axes.makeBasis(new T.Vector3(...b.ex),new T.Vector3(...b.ey),new T.Vector3(...b.ez)));
  return {id:piece.componentId,p:[piece.anchor[0]*M-x,piece.anchor[1]*M,piece.anchor[2]*M-z],rotation:[0,Math.atan2(b.ez[0],b.ez[2]),0],turn:[q.x,q.y,q.z,q.w]};
 });
 const stage=parts.some(p=>p.id.includes('deck')||p.id==='room-stage-riser');
 // A bare truss rig goes over a stage that is already there; a design with its
 // own stage takes up the ground it stands on.
 return {id:blueprintSetId(design),name:design.name,parts,footprint:[Math.max(.7,right-left),Math.max(.7,far-near)],stage,overlay:!(stage&&designKind(design)==='rig'),design};
}
/** A bar from its middle and its underside, which is what a slot is measured to. */
function hangingSet(design:DesignDef):BlueprintSet{
 const axes=new T.Matrix4(),q=new T.Quaternion(),steel=normalizedPieces(design.pieces).filter(p=>p.componentId.startsWith('box-')),left=Math.min(...steel.map(p=>p.anchor[0]));
 const parts=steel.map((piece):RigPart=>{const b=basisFor(getComponent(piece.componentId)!.orientationMode,piece.orientation);q.setFromRotationMatrix(axes.makeBasis(new T.Vector3(...b.ex),new T.Vector3(...b.ey),new T.Vector3(...b.ez)));return {id:piece.componentId,p:[(piece.anchor[0]-left)*M-BAR.size/2,TRUSS.half,0],rotation:[0,0,0],turn:[q.x,q.y,q.z,q.w]};});
 for(const l of design.flown!.lamps)parts.push({id:'light-profile-static',p:[across(l.at)+(l.hung?.slip??0),-HANG,0],rotation:[0,0,0],turn:[0,0,1,0],lamp:l});
 return {id:blueprintSetId(design),name:design.name,parts,footprint:[BAR.size+.3,.6],stage:false,overlay:true,hang:true,design};
}
/** A design kept inside a saved event is checked like any imported file. */
export function restoreDesign(raw:unknown):DesignDef|null{
 try{const read=importDesignJson(JSON.stringify(raw));return read.ok?read.value:null;}catch{return null;}
}
const yaw=new T.Quaternion(),own=new T.Quaternion(),UP=new T.Vector3(0,1,0);
export function turnAbout(turn:readonly [number,number,number,number],angle:number):[number,number,number,number]{
 own.set(...turn).premultiply(yaw.setFromAxisAngle(UP,angle));return [own.x,own.y,own.z,own.w];
}
