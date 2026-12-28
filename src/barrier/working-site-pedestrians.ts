import { closedLayoutWorldConnectors } from './working-site-closed-layout';
import { SITE_SLOTS } from './working-site-plan';
import { PIT_VARIANT_BY_ID,pitBend,type PitVariantId } from './pit-variant-kit';
import { slotYaw } from './logistics-plan';
import { pedestrianWall,type PedestrianSolid } from '../render/pedestrian-nav';
/** Upright hard surfaces only. Low stage floorplates/ground markings are
 * walkable floor, but the upright panel remains solid. Angle variants are
 * represented by both actual authored facets. */
export const WORKING_SITE_BARRIER_SOLIDS:ReadonlyMap<string,readonly PedestrianSolid[]>=new Map(SITE_SLOTS.map(slot=>{
 const points=closedLayoutWorldConnectors(slot),spec=PIT_VARIANT_BY_ID[slot.kind as PitVariantId];
 if(points.length!==2)return [slot.id,[]];
 const yaw=slotYaw(slot),angle=spec.angleDeg;
 if(angle!==undefined){
   const midLocal={x:0,z:-pitBend(angle).rise},mid={x:slot.x+midLocal.z*Math.sin(yaw),z:slot.z+midLocal.z*Math.cos(yaw)};
   return [slot.id,[withBrace(pedestrianWall(slot.id+'-a',points[0],mid),yaw),withBrace(pedestrianWall(slot.id+'-b',mid,points[1]),yaw)]];
 }
 const wall=pedestrianWall(slot.id,points[0],points[1]);return [slot.id,[slot.kind==='pit-straight-1m'?withBrace(wall,yaw):wall]];
}));
/** The step and brace stand half a metre out on the crew's side of the upright. */
function withBrace(wall:PedestrianSolid,yaw:number):PedestrianSolid{const a=wall.yaw??0,nx=Math.sin(a),nz=Math.cos(a),side=nx*Math.sin(yaw)+nz*Math.cos(yaw)>0?-.2:.2;return {...wall,x:wall.x+nx*side,z:wall.z+nz*side,halfZ:.27};}
const ACCESS_GATE=SITE_SLOTS.find(slot=>slot.kind==='pit-gate-2m')?.id;
export function workingSiteBarrierSolids(fitted:readonly string[],openGate=false,exclude?:string){
 return fitted.flatMap(id=>id===exclude||openGate&&id===ACCESS_GATE?[]:[...(WORKING_SITE_BARRIER_SOLIDS.get(id)??[])]);
}
export const WORKING_SITE_STATIC_SOLIDS:readonly PedestrianSolid[]=[
 {id:'stage-deck',x:0,z:-20,halfX:11.5,halfZ:3.55},
 {id:'foh-control',x:0,z:8.7,halfX:2.71,halfZ:1.775},
];
/** These are authored contact positions in the puzzle. Vehicles and nearby
 * stacks are still checked separately; no special permission to walk inside
 * other hard scenery. */
export function workingCrewContact(slot:{x:number;z:number},carrier:{x:number;z:number},yaw:number,width:number,index:number,atCarrier:boolean,reach=1.24):{x:number;z:number}{
 const normal={x:Math.sin(yaw),z:Math.cos(yaw)},dx=carrier.x-slot.x,dz=carrier.z-slot.z;
 // The layout's crowd face is +Z in local slot coordinates. Stay outside
 // the barrier loop on the crew side, not on its audience side.
 const sign=dx*normal.x+dz*normal.z>.15?1:-1;
 const a=(index?1:-1)*(width*.38+.20),depth=(atCarrier?reach:.78)*sign;
 const p=atCarrier?carrier:slot;
 return {x:p.x+Math.cos(yaw)*a+normal.x*depth,z:p.z-Math.sin(yaw)*a+normal.z*depth};
}
