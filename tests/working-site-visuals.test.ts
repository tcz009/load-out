import {describe,it,expect} from 'vitest';
import {festivalEntryLane,festivalEntrySolids,vehicleGateNeedsOpen,vehicleGateProgress,vehicleGateSolids,FESTIVAL_VEHICLE_GATE} from '../src/barrier/working-site-access-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {festivalEntryGatePose,guestPosition,departingGuest,visibleFestivalGuestCount,FESTIVAL_GUESTS,FESTIVAL_PIT_GUESTS,FESTIVAL_GENERAL_GUESTS,FESTIVAL_VENDORS,festivalGuestStanding,festivalAdmissionStart,FESTIVAL_ADMISSION_SECS,FESTIVAL_IN,FESTIVAL_OUT,FESTIVAL_EDGE_X,FESTIVAL_RIGID_ROUTE,FESTIVAL_TREE_CANOPY_RADIUS,festivalTreelinePositions,festivalRigidFenceOpening,festivalFenceOpening,CROWD_CLEAR_SECS} from '../src/barrier/working-site-visuals';
describe('festival crowd visual choreography',()=>{
 it('keeps audience invisible before show time and fills the whole planned visual audience gradually',()=>{
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,0).visible).every(v=>!v)).toBe(true);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,2).visible).filter(Boolean).length).toBeLessThan(FESTIVAL_GUESTS);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,25).visible).every(Boolean)).toBe(true);
 });
 it('settles each actor into a distinct, bounded standing location',()=>{
  const positions=Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,FESTIVAL_ADMISSION_SECS));
  for(const p of positions){if(p.zone==='pit'){expect(p.x).toBeGreaterThan(-10);expect(p.x).toBeLessThan(10);expect(p.z).toBeGreaterThan(-12);expect(p.z).toBeLessThan(5);}else{expect(Math.abs(p.x)>12.5||p.z>13).toBe(true);}expect(p.walking).toBe(false);}
  expect(positions.filter(p=>p.zone==='pit')).toHaveLength(FESTIVAL_PIT_GUESTS);expect(positions.filter(p=>p.zone==='general')).toHaveLength(FESTIVAL_GENERAL_GUESTS);
  for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)expect(Math.hypot(positions[i].x-positions[j].x,positions[i].z-positions[j].z)).toBeGreaterThan(.75);
 });
 it('holds the departing audience briefly then clears every admitted guest',()=>{
  expect(departingGuest(0,FESTIVAL_ADMISSION_SECS,0).visible).toBe(true);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>departingGuest(i,FESTIVAL_ADMISSION_SECS,CROWD_CLEAR_SECS).visible).every(v=>!v)).toBe(true);
  expect(departingGuest(179,1,0).visible).toBe(false);
 });
 it('enters through IN, exits exclusively through OUT and keeps each guest alive beyond the exterior fence',()=>{
  expect(FESTIVAL_IN.z).not.toBe(FESTIVAL_OUT.z);
  for(const z of [-9.6,-7.2,-2.4,0])expect(festivalFenceOpening(z)).toBe(true);
  for(const z of [-12,-4.8,2.4])expect(festivalFenceOpening(z)).toBe(false);
  for(let i=0;i<FESTIVAL_GUESTS;i++){
   let entered=false,exited=false,last=guestPosition(i,festivalAdmissionStart(i)+.0001);
   for(let t=festivalAdmissionStart(i)+.05;t<=FESTIVAL_ADMISSION_SECS;t+=.05){const p=guestPosition(i,t);
    if(last.x>=FESTIVAL_IN.x&&p.x<FESTIVAL_IN.x){entered=true;expect(Math.abs(p.z-festivalEntryLane(i).walkZ)).toBeLessThan(.1);}
    last=p;
   }
   expect(entered).toBe(true);
   last=departingGuest(i,FESTIVAL_ADMISSION_SECS,0);
   for(let t=.05;t<=CROWD_CLEAR_SECS;t+=.05){const p=departingGuest(i,FESTIVAL_ADMISSION_SECS,t);
    expect(Math.hypot(p.x-last.x,p.z-last.z)).toBeLessThan(.31);
    if(last.x<FESTIVAL_OUT.x&&p.x>=FESTIVAL_OUT.x){exited=true;expect(Math.abs(p.z-FESTIVAL_OUT.z)).toBeLessThan(1.4);expect(p.visible).toBe(true);}
    if(last.visible&&!p.visible){expect(p.x).toBeGreaterThan(FESTIVAL_EDGE_X);expect(exited).toBe(true);break;}
    last=p;
   }
   expect(exited).toBe(true);
  }
 });
 it('general viewers use the outer flanks and rear, never cross the closed pit or food plaza',()=>{
  const insidePit=(p:{x:number;z:number})=>Math.abs(p.x)<11.707&&p.z>-13&&p.z<11.414;
  const standing=Array.from({length:FESTIVAL_GUESTS},(_,i)=>festivalGuestStanding(i));
  expect(standing.filter(p=>p.zone==='general'&&p.z>13)).toHaveLength(48);
  expect(standing.filter(p=>p.zone==='general'&&p.x>12)).toHaveLength(12);
  expect(standing.filter(p=>p.zone==='general'&&p.x< -12)).toHaveLength(12);
  for(const [id,x,z] of FESTIVAL_VENDORS.slice(0,3)){expect(id).toMatch(/festival-/);expect(x).toBeGreaterThan(30);expect(z).toBeGreaterThan(12);}
  for(let i=FESTIVAL_PIT_GUESTS;i<FESTIVAL_GUESTS;i++){
   for(let t=festivalAdmissionStart(i)+.025;t<=FESTIVAL_ADMISSION_SECS;t+=.10){const p=guestPosition(i,t);expect(insidePit(p)).toBe(false);}
   for(let t=0;t<=CROWD_CLEAR_SECS;t+=.10){const p=departingGuest(i,FESTIVAL_ADMISSION_SECS,t);expect(insidePit(p)).toBe(false);}
  }
 });
 it('handles an early close without a shortcut through the outer fencing',()=>{
  for(const admission of [1,8,16,22])for(let i=0;i<FESTIVAL_GUESTS;i++){
   let last=departingGuest(i,admission,0);if(!last.visible)continue;
   let exited=false;
   for(let t=.10;t<=CROWD_CLEAR_SECS;t+=.1){const p=departingGuest(i,admission,t);
    expect(Math.hypot(p.x-last.x,p.z-last.z)).toBeLessThan(.59);
    if(last.x<FESTIVAL_OUT.x&&p.x>=FESTIVAL_OUT.x){exited=true;expect(Math.abs(p.z-FESTIVAL_OUT.z)).toBeLessThan(1.4);}
    if(last.visible&&!p.visible){expect(p.x).toBeGreaterThan(FESTIVAL_EDGE_X);expect(exited).toBe(true);break;}
    last=p;
   }
   expect(departingGuest(i,admission,CROWD_CLEAR_SECS).visible).toBe(false);
  }
 });
 it('uses the same visible crowd count for intermediate frames, admission and egress',()=>{
  for(const t of [0,.085,1,4,15,25]){
   expect(visibleFestivalGuestCount(true,t)).toBe(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,t).visible).filter(Boolean).length);
   for(const elapsed of [0,2,5,13,18,CROWD_CLEAR_SECS])for(const reduced of [true,false]){
    expect(visibleFestivalGuestCount(true,t,{start:t,elapsed},reduced)).toBe(Array.from({length:FESTIVAL_GUESTS},(_,i)=>departingGuest(i,t,elapsed,reduced).visible).filter(Boolean).length);
   }
  }
  expect(visibleFestivalGuestCount(false,25)).toBe(0);
 });
 it('keeps every decorative tree and north fence panel out of the rigid animation envelope',()=>{
  const trees=festivalTreelinePositions(),r=FESTIVAL_RIGID_ROUTE;
  expect(trees).toHaveLength(20);
  for(const [x,z] of trees)if(z>=r.farZ-FESTIVAL_TREE_CANOPY_RADIUS&&z<=r.nearZ+FESTIVAL_TREE_CANOPY_RADIUS){
   expect(Math.abs(x-r.centerX)-FESTIVAL_TREE_CANOPY_RADIUS).toBeGreaterThan(r.halfWidth);
  }
  for(let x=-46;x<=42;x+=2.4)if(!festivalRigidFenceOpening(x)){
   expect(Math.abs(x-r.centerX)-1.2).toBeGreaterThanOrEqual(r.halfWidth);
  }
  expect(r.farZ+9).toBeLessThanOrEqual(r.groundNorthZ);
 });
 it('admits all 216 virtual guests in their three assigned lanes with clear hard footprints, then closes the leaves',()=>{
  for(let t=.025;t<=FESTIVAL_ADMISSION_SECS;t+=.1){
   const pose=festivalEntryGatePose(t),solids=festivalEntrySolids(pose.fractions);
   for(let i=0;i<FESTIVAL_GUESTS;i++){const p=guestPosition(i,t);if(p.visible&&p.x>=42.4&&p.x<=56){expect(Math.abs(p.z-festivalEntryLane(i).walkZ)).toBeLessThan(.05);expect(pedestrianClear(p,solids)).toBe(true);}}
  }
  const pose=festivalEntryGatePose(FESTIVAL_ADMISSION_SECS+1);
  expect(pose.passes).toEqual([72,72,72]);expect(pose.fractions).toEqual([0,0,0]);
 });
 it('keeps the north vehicle leaves open until the entire truck artwork clears',()=>{
  const z=FESTIVAL_VEHICLE_GATE.z;
  expect(vehicleGateNeedsOpen('closing',8)).toBe(true);
  expect(vehicleGateNeedsOpen('leaving',z-10)).toBe(true);
  expect(vehicleGateNeedsOpen('leaving',z-16)).toBe(false);
  expect(vehicleGateNeedsOpen('returning',z+1)).toBe(true);
  expect(vehicleGateNeedsOpen('returning',z+6)).toBe(false);
  expect(vehicleGateProgress(0,true,1)).toBe(1);
  expect(vehicleGateProgress(1,false,1)).toBe(0);
  expect(pedestrianClear(FESTIVAL_VEHICLE_GATE,vehicleGateSolids(0))).toBe(false);
  expect(pedestrianClear(FESTIVAL_VEHICLE_GATE,vehicleGateSolids(1))).toBe(true);
 });
 it('supports reduced motion without jumping the admission policy',()=>{
  expect(guestPosition(179,1,true).visible).toBe(false);
  expect(guestPosition(0,2,true).walking).toBe(true);
  expect(guestPosition(0,2,true).x).toBe(guestPosition(0,2,false).x);
  expect(guestPosition(0,2,true).y).toBe(0);
 });
});
