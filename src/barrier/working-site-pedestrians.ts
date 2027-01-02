import { closedLayoutWorldConnectors } from './working-site-closed-layout';
import { SITE_SLOTS } from './working-site-plan';
import { PIT_VARIANT_BY_ID,flatCorner,pitBend,type PitVariantId } from './pit-variant-kit';
import { slotYaw } from './logistics-plan';
import { pedestrianWall,type PedestrianSolid } from '../render/pedestrian-nav';
/** Upright hard surfaces only. Low stage floorplates/ground markings are
 * walkable floor, but the upright panel remains solid. A fixed corner is one
 * flat panel; the other bent pieces are their two facets. */
export const WORKING_SITE_BARRIER_SOLIDS:ReadonlyMap<string,readonly PedestrianSolid[]>=new Map(SITE_SLOTS.map(slot=>{
 const points=closedLayoutWorldConnectors(slot),spec=PIT_VARIANT_BY_ID[slot.kind as PitVariantId];
 if(points.length!==2)return [slot.id,[]];
 const yaw=slotYaw(slot),angle=spec.angleDeg;
 if(angle!==undefined&&!flatCorner(spec)){
   const midLocal={x:0,z:-pitBend(angle).rise},mid={x:slot.x+midLocal.z*Math.sin(yaw),z:slot.z+midLocal.z*Math.cos(yaw)};
   return [slot.id,[pedestrianWall(slot.id+'-a',points[0],mid),pedestrianWall(slot.id+'-b',mid,points[1])]];
 }
 return [slot.id,[pedestrianWall(slot.id,points[0],points[1])]];
}));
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
export function workingCrewContact(slot:{x:number;z:number},carrier:{x:number;z:number},yaw:number,width:number,index:number,at:{x:number;z:number}):{x:number;z:number}{
 const normal={x:Math.sin(yaw),z:Math.cos(yaw)},dx=carrier.x-slot.x,dz=carrier.z-slot.z;
 // The layout's crowd face is +Z in local slot coordinates. Stay outside
 // the barrier loop on the crew side, not on its audience side.
 const sign=dx*normal.x+dz*normal.z>.15?1:-1;
 const a=(index?1:-1)*(width*.38+.20),depth=1.12*sign;
 return {x:at.x+Math.cos(yaw)*a+normal.x*depth,z:at.z-Math.sin(yaw)*a+normal.z*depth};
}
