import {pedestrianWall,type PedestrianSolid} from '../render/pedestrian-nav';
/** Original game scenery and virtual crowd/vehicle choreography only; these
 * numbers are not real venue design, access-control or engineering guidance. */
export const FESTIVAL_IN={x:44,z:-1.2};
export const FESTIVAL_OUT={x:44,z:-8.4};
export const FESTIVAL_EDGE_X=62;
export const FESTIVAL_ENTRY_LANES=[-1.5,0,1.5].map((offset,i)=>({id:i,x:FESTIVAL_IN.x,z:FESTIVAL_IN.z+offset,walkZ:FESTIVAL_IN.z+offset+.15}));
export const FESTIVAL_ENTRY_QUEUE_WIDTH=2.25;
export const FESTIVAL_ENTRY_QUEUE_START=46.425;
export const FESTIVAL_ENTRY_QUEUE_LINES=[-2.25,-.75,.75,2.25].map(offset=>({x:FESTIVAL_ENTRY_QUEUE_START,z:FESTIVAL_IN.z+offset}));
export const FESTIVAL_ENTRY_QUEUE_END=FESTIVAL_ENTRY_QUEUE_START+3.5*FESTIVAL_ENTRY_QUEUE_WIDTH;
export const FESTIVAL_ENTRY_INNER_X=42.40;
export const FESTIVAL_ENTRY_OPEN_SECS=.75;
export const FESTIVAL_ENTRY_CLOSE_SECS=.65;
export const festivalEntryLane=(guest:number)=>FESTIVAL_ENTRY_LANES[guest%FESTIVAL_ENTRY_LANES.length];
const unit=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const x=unit(v);return x*x*(3-2*x);};
export function entryLeafFraction(time:number,clearBy:number){return smooth(time/FESTIVAL_ENTRY_OPEN_SECS)*(1-smooth((time-clearBy)/FESTIVAL_ENTRY_CLOSE_SECS));}
/** Geometry matches the existing native LineupFrontLeaf and LineupRearLeaf
 * pivot offsets and the contiguous existing single-person queue panels. */
export function festivalEntrySolids(fractions:readonly number[],queues=true):PedestrianSolid[]{
 const out:PedestrianSolid[]=[];
 if(queues)for(const [i,line] of FESTIVAL_ENTRY_QUEUE_LINES.entries())for(let j=0;j<4;j++)out.push({id:'entry-queue-'+i+'-'+j,x:line.x+j*FESTIVAL_ENTRY_QUEUE_WIDTH,z:line.z,halfX:FESTIVAL_ENTRY_QUEUE_WIDTH/2,halfZ:.31});
 for(const [i,lane] of FESTIVAL_ENTRY_LANES.entries()){
  out.push({id:'entry-housing-'+i,x:lane.x,z:lane.z-.35,halfX:1.12,halfZ:.17},
    {id:'entry-opposite-rail-'+i,x:lane.x,z:lane.z+.52,halfX:1.12,halfZ:.045});
  const a=unit(fractions[i]??0)*Math.PI/2;
  // Local +Z maps to world -X, local +X maps to world +Z.
  for(const side of [-1,1]){
   const start={x:lane.x-side*.66,z:lane.z-.18};
   const yaw=side*a,end={x:start.x+.65*Math.sin(yaw),z:start.z+.65*Math.cos(yaw)};
   out.push(pedestrianWall('entry-leaf-'+i+'-'+side,start,end,.04));
  }
 }
 return out;
}
/** The lorry of the festival at its real size: an articulated trailer, 2.5 m by 7.5 m inside. */
export const FESTIVAL_TRUCK={model:'artic44',scale:.5,half:1.4,long:10.5} as const;
export const FESTIVAL_RIGID_ROUTE={rootX:-35.25,centerX:-34,nearZ:9.3,farZ:-69,halfWidth:3.1,groundNorthZ:-60};
export const FESTIVAL_VEHICLE_GATE={x:FESTIVAL_RIGID_ROUTE.centerX,z:-39,width:7.2};
export const FESTIVAL_TRUCK_NOSE=2.3;
export const FESTIVAL_TRUCK_TAIL=8.4;
export type RigidMotion='parked'|'closing'|'leaving'|'away'|'returning'|'opening';
/** North leaves swing toward the exterior. Keep them fully open until the
 * entire scripted truck artwork clears their swept envelope in either direction. */
export function vehicleGateNeedsOpen(state:RigidMotion,truckZ:number){
 const z=FESTIVAL_VEHICLE_GATE.z;
 return state==='closing'||state==='leaving'&&truckZ+FESTIVAL_TRUCK_TAIL>=z-FESTIVAL_VEHICLE_GATE.width/2-.65
  ||state==='returning'&&truckZ-FESTIVAL_TRUCK_NOSE<=z+.85;
}
export function vehicleGateProgress(previous:number,wanted:boolean,dt:number,reduced=false){
 return unit(previous+(wanted?1:-1)*Math.max(0,dt)/(reduced?.20:.85));
}
export function vehicleGateSolids(fraction:number):PedestrianSolid[]{
 const g=FESTIVAL_VEHICLE_GATE,angle=unit(fraction)*Math.PI/2,boxes:PedestrianSolid[]=[];
 for(const side of [-1,1]){
  const pivot={x:g.x+side*(g.width/2-.035),z:g.z};
  boxes.push({id:'vehicle-gate-post-'+side,...pivot,halfX:.11,halfZ:.39});
  const len=g.width/2-.09,tip={x:pivot.x-side*len*Math.cos(angle),z:pivot.z-len*Math.sin(angle)};
  boxes.push(pedestrianWall('vehicle-gate-leaf-'+side,pivot,tip,.06));
 }
 return boxes;
}
