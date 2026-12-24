/** Visual game geometry only. These are not engineered layout or installation checks. */
import {PIT_VARIANT_KIT} from './pit-variant-kit';
type Connector={x:number;z:number;headingDeg:number};
type Spec={id:string;dims:readonly [number,number,number];bounds?:readonly [number,number,number,number];connectors?:readonly Connector[]};
const specs=new Map<string,Spec>(PIT_VARIANT_KIT.map(v=>[v.id,v]));
export const pitVariant=(id:string)=>specs.get(id);
export const pitInstalled=(id:string)=>id.startsWith('pit-')&&!['pit-folded','pit-dolly-empty','pit-dolly-loaded'].includes(id)&&!!specs.get(id);
export const queueBarrier=(id:string)=>id.startsWith('queue-belt-')&&!!specs.get(id);
export const fineBarrier=(id:string)=>pitInstalled(id)||queueBarrier(id);
export const BARRIER_ANGLE_STEP=2.8125;
export const angleStepFor=(id:string)=>fineBarrier(id)?BARRIER_ANGLE_STEP:90;
export const normalizedAngle=(degree:number)=>((degree%360)+360)%360;
export function validKitAngle(id:string,value:number){const step=angleStepFor(id);return Number.isFinite(value)&&(fineBarrier(id)?value>=0&&value<360:Math.abs(value/step-Math.round(value/step))<1e-6);}
type Pose={assetId:string;x:number;z:number;angle:number;quantity?:number;height?:number};
export function localBarrierBounds(id:string):readonly [number,number,number,number]|undefined{
 const s=pitVariant(id);if(!s)return;
 return s.bounds??[-s.dims[0]/2,s.dims[0]/2,-s.dims[2]/2,s.dims[2]/2];
}
function rotate(x:number,z:number,yaw:number):[number,number]{const a=yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [x*c+z*s,-x*s+z*c];}
export function barrierBounds(p:Pose):{left:number;right:number;near:number;far:number}|undefined{
 const b=localBarrierBounds(p.assetId);if(!b)return;const [l,r,n,f]=b,extra=p.assetId==='pit-straight-1m'?Math.max(0,(p.quantity??1)-1)*.5:0,pts=[[l-extra,n],[l-extra,f],[r+extra,n],[r+extra,f]].map(([x,z])=>rotate(x,z,p.angle));
 return {left:p.x+Math.min(...pts.map(v=>v[0])),right:p.x+Math.max(...pts.map(v=>v[0])),near:p.z+Math.min(...pts.map(v=>v[1])),far:p.z+Math.max(...pts.map(v=>v[1]))};
}
const connectorGeometry=(p:Pose)=>(pitVariant(p.assetId)?.connectors??[]).map(c=>({...c,x:c.x+(p.assetId==='pit-straight-1m'?Math.sign(c.x)*Math.max(0,(p.quantity??1)-1)*.5:0)}));
function connectorPoints(p:Pose){return connectorGeometry(p).map(c=>{const [x,z]=rotate(c.x,c.z,p.angle);return {x:p.x+x,z:p.z+z,heading:normalizedAngle(c.headingDeg-p.angle)};});}
function angleDifference(a:number,b:number){return Math.abs(((a-b+540)%360)-180);}
export function barrierJoint(a:Pose,b:Pose,tolerance=.07){
 if(!pitInstalled(a.assetId)||!pitInstalled(b.assetId))return false;
 return connectorPoints(a).some(x=>connectorPoints(b).some(y=>Math.hypot(x.x-y.x,x.z-y.z)<=tolerance&&angleDifference(x.heading,normalizedAngle(y.heading+180))<.15));
}
/** Magnetic visual endpoint, only when close to a neighbour and facing the intended direction.
 * Opposite or unrelated edges never auto-rotate. */
export function snapBarrierPose<T extends Pose>(draft:T,others:readonly Pose[],radius=.36):T{
 if(!pitInstalled(draft.assetId))return draft;
 const spec=pitVariant(draft.assetId);if(!spec?.connectors?.length)return draft;
 let best=Infinity,choice:T|undefined;
 for(const other of others){
  if(!pitInstalled(other.assetId))continue;
  for(const from of connectorGeometry(draft)){const [px,pz]=rotate(from.x,from.z,draft.angle);
   for(const target of connectorPoints(other)){
    const dist=Math.hypot(draft.x+px-target.x,draft.z+pz-target.z);
    if(dist>radius)continue;
    const wanted=normalizedAngle(from.headingDeg-target.heading-180);
    const angle=normalizedAngle(Math.round(wanted*10000)/10000),turn=angleDifference(draft.angle,angle);
    if(turn>25)continue;
    const [dx,dz]=rotate(from.x,from.z,angle),cost=dist+turn*.005;
    if(cost<best){best=cost;choice={...draft,x:Math.round((target.x-dx)*10000)/10000,z:Math.round((target.z-dz)*10000)/10000,angle};}
   }
  }
 }
 return choice??draft;
}
