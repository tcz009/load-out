import * as T from 'three';
import {basisFor,getComponent} from '../truss/components';
import {normalizedPieces,placementExtent} from '../truss/placement';
import {isRoomKit,roomFootprint} from '../truss/room-blueprint';
import {importDesignJson,validateDesign,type DesignDef} from '../truss/studio';
import {designKind} from '../truss/blueprint-steps';
import {fingerprint} from '../truss/flown-bar';
import type {Placement} from '../festival/festival-layout';

/** A Blueprint design as one set of real kit for Own Your Event. `turn` is the
 * part's exact rotation about its own joint: truss lies, stands and hangs, which
 * a yaw cannot say. */
export type RigPart=Placement&{turn?:readonly [number,number,number,number]};
export type BlueprintSet={id:string;name:string;parts:RigPart[];footprint:readonly[number,number];stage:boolean;overlay:boolean;design:DesignDef};
const M=.5;
/** Named by content, so an event keeps the rig it was built with whatever
 * happens to the drawing afterwards. */
export function blueprintSetId(design:DesignDef):string{
 // Who hung it, and how well, is not part of what it is. A design that stands on the floor is named exactly as it always was.
 const {built:_,...flown}=design.flown??{};return 'set-blueprint-'+fingerprint(JSON.stringify([design.name,design.tags,normalizedPieces(design.pieces),...(design.flown?[flown]:[])]));
}
export function blueprintSet(design:DesignDef):BlueprintSet|null{
 // A hanging bar has no place on the ground, and until a stage has a slot for it there is nowhere else.
 if(design.flown||!validateDesign(design).ok)return null;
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
/** A design kept inside a saved event is checked like any imported file. */
export function restoreDesign(raw:unknown):DesignDef|null{
 try{const read=importDesignJson(JSON.stringify(raw));return read.ok?read.value:null;}catch{return null;}
}
const yaw=new T.Quaternion(),own=new T.Quaternion(),UP=new T.Vector3(0,1,0);
export function turnAbout(turn:readonly [number,number,number,number],angle:number):[number,number,number,number]{
 own.set(...turn).premultiply(yaw.setFromAxisAngle(UP,angle));return [own.x,own.y,own.z,own.w];
}
