import {describe,it,expect} from 'vitest';
import {pedestrianClear,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {FESTIVAL_IN,FESTIVAL_OUT,FESTIVAL_ENTRY_LANES,FESTIVAL_ENTRY_QUEUE_LINES,FESTIVAL_VEHICLE_GATE,FESTIVAL_RIGID_ROUTE,FESTIVAL_TRUCK_NOSE,FESTIVAL_TRUCK_TAIL,festivalEntryLane,festivalEntrySolids,vehicleGateNeedsOpen,vehicleGateProgress,vehicleGateSolids} from '../src/barrier/working-site-access-plan';
import {FESTIVAL_GUESTS,FESTIVAL_ADMISSION_SECS,CROWD_CLEAR_SECS,festivalAdmissionStart,festivalEntryGatePose,guestPosition,departingGuest} from '../src/barrier/working-site-visuals';
import {logisticsArt} from '../src/barrier/logistics-art';
import * as T from 'three';
const p=(x:number,z:number)=>({x,z});
describe('working-site entry gates and vehicle access game choreography',()=>{
 it('creates three actual visitor lanes with fixed queue rails and closed leaves that block crossing',()=>{
  expect(FESTIVAL_ENTRY_LANES).toHaveLength(3);
  expect(FESTIVAL_ENTRY_QUEUE_LINES).toHaveLength(4);
  const closed=festivalEntrySolids([0,0,0]),open=festivalEntrySolids([1,1,1]);
  expect(closed.filter(q=>q.id.startsWith('entry-queue')).length).toBe(16);
  for(const lane of FESTIVAL_ENTRY_LANES){
   expect(pedestrianSegmentClear(p(55,lane.walkZ),p(42.0,lane.walkZ),closed,.20)).toBe(false);
   expect(pedestrianSegmentClear(p(55,lane.walkZ),p(42.0,lane.walkZ),open,.20)).toBe(true);
  }
  for(const f of [closed,open])expect(pedestrianSegmentClear(p(42,FESTIVAL_OUT.z),p(62,FESTIVAL_OUT.z),f,.20)).toBe(true);
 });
 it('opens each leaf before actual guests cross it and counts the whole game audience',()=>{
  expect(festivalEntryGatePose(0).fractions).toEqual([0,0,0]);
  expect(festivalEntryGatePose(FESTIVAL_ADMISSION_SECS+3).fractions).toEqual([0,0,0]);
  expect(festivalEntryGatePose(FESTIVAL_ADMISSION_SECS+3).passes.reduce((a,b)=>a+b,0)).toBe(FESTIVAL_GUESTS);
  for(let i=0;i<FESTIVAL_GUESTS;i++){
   let last=guestPosition(i,festivalAdmissionStart(i)+.001);const lane=festivalEntryLane(i);let crossed=false;
   for(let t=festivalAdmissionStart(i)+.05;t<=FESTIVAL_ADMISSION_SECS;t+=.05){
    const now=guestPosition(i,t);
    if(Math.min(last.x,now.x)>41.8&&Math.max(last.x,now.x)<55.1)expect(pedestrianSegmentClear(last,now,festivalEntrySolids(festivalEntryGatePose(t).fractions),.20),`Guest ${i} clips lane at ${t}`).toBe(true);
    if(last.x>=FESTIVAL_IN.x&&now.x<FESTIVAL_IN.x){crossed=true;expect(Math.abs(now.z-lane.walkZ)).toBeLessThan(.05);expect(festivalEntryGatePose(t).fractions[lane.id]).toBe(1);}
    last=now;
   }expect(crossed).toBe(true);
  }
 });
 it('holds entry leaves for actual walkers already inside the lanes during early closure',()=>{
  for(const admission of [1,8,16,22]){
   for(let i=0;i<FESTIVAL_GUESTS;i++){
    let last=departingGuest(i,admission,0);if(!last.visible)continue;
    for(let t=.05;t<=CROWD_CLEAR_SECS;t+=.05){const now=departingGuest(i,admission,t);
     if(Math.min(last.x,now.x)>41.8&&Math.max(last.x,now.x)<55.1&&Math.abs(last.z-FESTIVAL_IN.z)<2.2&&Math.abs(now.z-FESTIVAL_IN.z)<2.2)
      expect(pedestrianSegmentClear(last,now,festivalEntrySolids(festivalEntryGatePose(admission+t,{start:admission,elapsed:t}).fractions),.20),`Early close ${admission} guest ${i} t=${t}`).toBe(true);
     last=now;
    }
   }
   expect(festivalEntryGatePose(admission+CROWD_CLEAR_SECS,{start:admission,elapsed:CROWD_CLEAR_SECS}).fractions).toEqual([0,0,0]);
  }
 });
 it('retains stock SteelShield geometry and uses independently pivoted wide game vehicle gate',()=>{
  const stock=logisticsArt('steelshield-vehicle-gate'),gate=logisticsArt('steelshield-vehicle-gate',{width:FESTIVAL_VEHICLE_GATE.width,articulated:true});
  expect(stock.getObjectByName('VehicleLeftLeaf')).toBeUndefined();expect(new T.Box3().setFromObject(stock).getSize(new T.Vector3()).x).toBeLessThan(4);expect(new T.Box3().setFromObject(gate).getSize(new T.Vector3()).x).toBeGreaterThan(7);
  const left=gate.getObjectByName('VehicleLeftLeaf')!,right=gate.getObjectByName('VehicleRightLeaf')!;
  expect(left.children.length).toBeGreaterThan(0);expect(right.children.length).toBeGreaterThan(0);left.rotation.y=Math.PI/2;right.rotation.y=-Math.PI/2;gate.updateMatrixWorld(true);
  for(const leaf of [left,right]){const b=new T.Box3().setFromObject(leaf);expect(b.max.z).toBeLessThan(.15);expect(b.min.z).toBeLessThan(-3);}
  expect(pedestrianSegmentClear(p(FESTIVAL_VEHICLE_GATE.x,-47),p(FESTIVAL_VEHICLE_GATE.x,-31),vehicleGateSolids(0),FESTIVAL_RIGID_ROUTE.halfWidth)).toBe(false);
  expect(pedestrianSegmentClear(p(FESTIVAL_VEHICLE_GATE.x,-47),p(FESTIVAL_VEHICLE_GATE.x,-31),vehicleGateSolids(1),FESTIVAL_RIGID_ROUTE.halfWidth)).toBe(true);
  for(const z of [-45,-42,-39,-36])expect(pedestrianClear(p(FESTIVAL_VEHICLE_GATE.x,z),vehicleGateSolids(1),FESTIVAL_RIGID_ROUTE.halfWidth)).toBe(true);
 });
 it('requires fully open before traversing and closes only beyond the whole virtual rigid envelope',()=>{
  let f=0;for(let i=0;i<20;i++)f=vehicleGateProgress(f,true,.05);expect(f).toBe(1);const z=FESTIVAL_VEHICLE_GATE.z;
  for(let x=FESTIVAL_RIGID_ROUTE.nearZ;x>FESTIVAL_RIGID_ROUTE.farZ;x-=.1)if(!vehicleGateNeedsOpen('leaving',x))expect(x+FESTIVAL_TRUCK_TAIL).toBeLessThan(z-FESTIVAL_VEHICLE_GATE.width/2-.65);
  for(let x=FESTIVAL_RIGID_ROUTE.farZ;x<FESTIVAL_RIGID_ROUTE.nearZ;x+=.1)if(!vehicleGateNeedsOpen('returning',x))expect(x-FESTIVAL_TRUCK_NOSE).toBeGreaterThan(z+.85);
  for(let i=0;i<20;i++)f=vehicleGateProgress(f,false,.05);expect(f).toBe(0);
 });
});
