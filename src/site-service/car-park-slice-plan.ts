/** Layout and continuous sampled vehicle paths for the small Car Park Open
 * exercise. Fictional game geometry, not a real-world traffic plan. */
import {CARS,GATE,type CarKind} from './car-park-data';
import {at,carBoxes,carInBay,driveLeave,drivePark,firstHit,makeRow,turn,type CarStep,type Pose,type Area} from './car-paths';
import {newPark,toDo,why,whyMove,type Park,type Order,type CarMove,type Mark} from './car-park';
export const GATE_POSE={x:0,z:0,heading:0};
export const CAGE_POSE={x:-6,z:4,heading:0};
export const LANE={x:0,z:-14,heading:Math.PI};
export const ROW=makeRow('A',LANE,2)!;
if(!ROW)throw new Error('Car park geometry has no legal bays');
export const MARKS:Mark[]=[
 {id:'C1',kind:'cone',x:-3.6,z:3.3},{id:'C2',kind:'cone',x:-3.6,z:7.4},
 {id:'C3',kind:'cone',x:3.6,z:3.3},{id:'C4',kind:'cone',x:3.6,z:7.4},
 {id:'B1',kind:'bollard',x:3.6,z:-4.4},
];
export const LIMITS:Area[]=[{x:-13,z:-8,hx:.3,hz:44},{x:18,z:-8,hx:.3,hz:44},{x:2.5,z:-52,hx:15.8,hz:.3},{x:2.5,z:36,hx:15.8,hz:.3}];
export const CAR_IDS=['blue-hatch','silver-estate'] as const;
export const CAR_GUESTS={'blue-hatch':['guest-a'],'silver-estate':['guest-b']} as const;
// The first bay's door approach is closed by the adjacent occupied bay.
// Dispatch the outer bay before recalling the first visitor, with no collision bypass.
export const DEPARTURE_ORDER=[CAR_IDS[1],CAR_IDS[0]] as const;
export const GUEST_HOME=[{x:-9.3,z:-27},{x:-10.3,z:-33}];
export const guestDoorPose=(p:Pose):Pose=>({...at(p,-1.45,-.62),heading:p.heading});
export const IN_CLEAR:Pose={x:0,z:-5.5,heading:Math.PI};
export const initialCarPark=()=>newPark({gate:GATE_POSE,cage:CAGE_POSE,cageStock:[null,null,['cone',4],['bollard',1]],rows:[ROW.row],bays:ROW.bays,marks:MARKS,blocked:LIMITS});
/** This specific job cannot raise an entry gate before all its kit is on its
 * designated marks. The original generic rule pack is left intact. */
export function sliceWhyOrder(s:Park,o:Order){return o.do==='gate'&&o.step==='raise'&&toDo(s).length?'Set out all the cones and bollards first.':why(s,o);}
export function sliceWhyMove(s:Park,id:string,m:CarMove,guests?:readonly string[]){return m==='enter'&&toDo(s).length?'The marked entrance kit is not ready.':whyMove(s,id,m,guests);}
const step=(p:Pose,driven=0,steer=0,reverse=false):CarStep=>({...p,driven,steer,reverse});
/** One aligned straight road segment. All samples are at most 10 cm apart. */
export function straight(from:Pose,to:Pose,gap=.1):CarStep[]{
 const h=from.heading,dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz),along=dx*Math.sin(h)+dz*Math.cos(h);
 if(Math.abs(turn(to.heading-h))>.005||Math.abs(dx*Math.cos(h)-dz*Math.sin(h))>.025)throw new Error('Road segment is not aligned');
 const n=Math.max(1,Math.ceil(len/gap));return Array.from({length:n+1},(_,i)=>step({x:from.x+dx*i/n,z:from.z+dz*i/n,heading:h},along*i/n,0,along<0));
}
/** Keep cumulative signed wheel travel continuous across path segments. */
export function concatenate(...parts:readonly CarStep[][]):CarStep[]{
 const out:CarStep[]=[];for(const p of parts){if(!p.length)continue;const last=out.at(-1),base=last?.driven??0,first=p[0];
  if(last&&Math.hypot(last.x-first.x,last.z-first.z)>.035)throw new Error('Discontinuous road path');
  out.push(...p.slice(last?1:0).map(q=>({...q,driven:base+q.driven-first.driven})));
 }return out;
}
function turnArc(kind:CarKind,p:Pose,delta:number):CarStep[]{
 const c=CARS[kind],R=c.turn,h=p.heading,side=Math.sign(delta),from=at(p,0,c.rear),
 cx=from.x+side*R*Math.cos(h),cz=from.z-side*R*Math.sin(h),len=R*Math.abs(delta),n=Math.ceil(len/.1);
 return Array.from({length:n+1},(_,i)=>{const a=h+delta*i/n,r={x:cx-side*R*Math.cos(a),z:cz+side*R*Math.sin(a),heading:a};return step({...at(r,0,-c.rear),heading:turn(a)},len*i/n,i===0||i===n?0:side*c.lock);});
}
function straightRearZ(kind:CarKind,p:Pose,z:number):CarStep[]{const r=at(p,0,CARS[kind].rear),end={x:r.x,z,heading:p.heading};return straight(p,{...at(end,0,-CARS[kind].rear),heading:p.heading});}
export const exitStop=(kind:CarKind):Pose=>({x:0,z:GATE.stopOut[1]-CARS[kind].nose,heading:0});
export function parkApproach(kind:CarKind,bay:Pose):CarStep[]{const p=drivePark(kind,LANE,bay);if(!p)throw new Error('No parking path');return concatenate(straight(IN_CLEAR,p[0]),p);}
/** A real return loop, on the opposite side from the occupied bays. The
 * rear axle follows measured turning radius; no on-the-spot spin or teleport. */
export function leaveAndReturn(kind:CarKind,bay:Pose):CarStep[]{
 const first=driveLeave(kind,LANE,bay);if(!first)throw new Error('No bay exit path');
 const a=straightRearZ(kind,first.at(-1)!,-32);
 const b=turnArc(kind,a.at(-1)!,-Math.PI);
 const c=straightRearZ(kind,b.at(-1)!,-25);
 const d=turnArc(kind,c.at(-1)!,-Math.PI/2);
 const e=turnArc(kind,d.at(-1)!,Math.PI/2);
 const f=straight(e.at(-1)!,exitStop(kind));
 return concatenate(first,a,b,c,d,e,f);
}
export const ingress=(start:Pose)=>straight(start,IN_CLEAR);
export const departure=(kind:CarKind)=>straight(exitStop(kind),{x:0,z:19,heading:0});
export const collisionAt=(kind:CarKind,p:Pose,things:readonly (Area&{id:string})[])=>firstHit(kind,[p],things,.08);
export const routeCollision=(kind:CarKind,path:readonly Pose[],things:readonly (Area&{id:string})[])=>firstHit(kind,path,things,.08);
export function parkedCarsExcept(s:Park,id:string){return Object.values(s.cars).filter(c=>c.id!==id&&c.bay&&['parked','empty'].includes(c.stage)).flatMap(c=>carBoxes(c.kind,carInBay(c.kind,s.bays[c.bay!].pose)).map((b,i)=>({...b,id:c.id+':'+i})));}
