import * as THREE from 'three';
import {walkPath,type WalkEnd} from './jim-walk';
export type EntryMark={x:number;z:number;scale:number};
export type EntryRoute={start:WalkEnd;end:WalkEnd;path:ReturnType<typeof walkPath>};
/** This first native entrance is deliberately scoped to the open warehouse
 * apron: the nearest rack stands from x=10 with its front face at z=-1.25, and
 * the ground in front of it between x=0 and 22 is clear.
 * The truck's actual visible mesh envelope (including doors) still overrides
 * the static apron bounds; the radius encloses Jim's independent arm sweep. */
const RACK_FRONT=-1.2;
export function warehouseEntryClear(p:{x:number;z:number},hull:THREE.Box3,scale:number):boolean{
 const r=1.95*scale+.04;
 if(p.x-r<0||p.x+r>22||p.z-r<RACK_FRONT||p.z+r>18)return false;
 const dx=Math.max(0,p.x-hull.max.x,hull.min.x-p.x),dz=Math.max(0,p.z-hull.max.z,hull.min.z-p.z);
 return Math.hypot(dx,dz)>=r;
}
const yaw=(c:THREE.PerspectiveCamera,x:number,z:number)=>Math.atan2(c.position.x-x,c.position.z-z);
function outsideRight(c:THREE.PerspectiveCamera,p:{x:number;z:number},scale:number,y0:number){
 const v=new THREE.Vector3(),r=1.95*scale+.04;
 for(const dx of [-r,r])for(const dz of [-r,r])for(const y of [y0,y0+4*scale]){
  v.set(p.x+dx,y,p.z+dz).project(c);if(v.x<=1.025||Math.abs(v.z)>=1)return false;
 }
 return true;
}
function fullBodyVisible(c:THREE.PerspectiveCamera,p:{x:number;z:number},scale:number,y0:number){
 const q=new THREE.Vector3();
 for(const dx of [-.55*scale,.55*scale])for(const y of [y0,y0+4*scale]){
  q.set(p.x+dx,y,p.z).project(c);if(Math.abs(q.x)>.98||Math.abs(q.y)>.98||Math.abs(q.z)>=1)return false;
 }
 return true;
}
export function planWarehouseEntrance(c:THREE.PerspectiveCamera,hull:THREE.Box3,mark:EntryMark,y0:number):EntryRoute|null{
 const end={x:mark.x,z:mark.z,yaw:yaw(c,mark.x,mark.z)};
 const r=mark.scale;
 if(hull.isEmpty()||!warehouseEntryClear(end,hull,r)||!fullBodyVisible(c,end,r,y0))return null;
 // Start on the real right-side apron outside the unchanged camera frame.
 // Prefer the shortest feasible natural path. No zoom, cuts or fades.
 for(const dist of [2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9,9.5,10])for(const slope of [0,-.20,.24,-.42,.48]){
  const x=mark.x+dist,z=mark.z+dist*slope;
  if(!outsideRight(c,{x,z},r,y0))continue;
  const start={x,z,yaw:Math.atan2(end.x-x,end.z-z)},path=walkPath(start,end);
  if(path.every(p=>warehouseEntryClear(p,hull,r)))return {start,end,path};
 }
 return null;
}
/** A short conversational step from the original loading-side mark toward the
 * player, without moving the camera. It remains in the approved apron. */
export function planWarehouseVisit(c:THREE.PerspectiveCamera,hull:THREE.Box3,from:EntryMark,y0:number,returnTo?:EntryMark):EntryRoute|null{
 const start={x:from.x,z:from.z,yaw:yaw(c,from.x,from.z)},r=from.scale;
 const angle=start.yaw;
 const candidates=returnTo?[{x:returnTo.x,z:returnTo.z}]:[1.5,1.15,.9,.7].flatMap(d=>[
  {x:from.x+Math.sin(angle)*d,z:from.z+Math.cos(angle)*d},
  {x:from.x,z:from.z+d},
  {x:from.x+.18,z:from.z+d},
 ]);
 for(const endP of candidates){
  const end={...endP,yaw:yaw(c,endP.x,endP.z)},path=walkPath(start,end);
  if(path.every(p=>warehouseEntryClear(p,hull,r)&&fullBodyVisible(c,p,r,y0)))return {start,end,path};
 }
 return null;
}
