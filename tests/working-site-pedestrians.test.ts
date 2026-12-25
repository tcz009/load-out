import {describe,it,expect} from 'vitest';
import {SITE_LOADS,SITE_SLOTS} from '../src/barrier/working-site-plan';
import {slotYaw,logisticsWidth} from '../src/barrier/logistics-plan';
import {closedLayoutWorldConnectors} from '../src/barrier/working-site-closed-layout';
import {WORKING_SITE_STATIC_SOLIDS,workingSiteBarrierSolids,workingCrewContact,WORKING_SITE_BARRIER_SOLIDS} from '../src/barrier/working-site-pedestrians';
import {pedestrianClear,pedestrianSegmentClear,pedestrianRoute} from '../src/render/pedestrian-nav';
describe('actual authored working-site collider map',()=>{
 it('has every installed upright and both facets of each corner',()=>{
  expect(WORKING_SITE_BARRIER_SOLIDS.size).toBe(SITE_SLOTS.length);
  for(const t of SITE_SLOTS)expect(WORKING_SITE_BARRIER_SOLIDS.get(t.id)?.length).toBe(t.kind==='pit-angle-45'?2:1);
 });
 it('leaves only the actual double gate open, not the cable pass-through',()=>{
  const all=SITE_SLOTS.map(q=>q.id),gate=SITE_SLOTS.find(q=>q.kind==='pit-gate-2m')!;
  const a={x:gate.x-2,z:gate.z},b={x:gate.x+2,z:gate.z};
  expect(pedestrianSegmentClear(a,b,workingSiteBarrierSolids(all))).toBe(false);
  expect(pedestrianSegmentClear(a,b,workingSiteBarrierSolids(all,true))).toBe(true);
  for(const slot of SITE_SLOTS.filter(q=>q.kind==='pit-cable-gate')){
    const yaw=slotYaw(slot),p={x:slot.x-2*Math.sin(yaw),z:slot.z-2*Math.cos(yaw)},q={x:slot.x+2*Math.sin(yaw),z:slot.z+2*Math.cos(yaw)};
    expect(pedestrianSegmentClear(p,q,workingSiteBarrierSolids(all,true))).toBe(false);
  }
 });
 it('pair contacts around the authored carriers stay off installed panel uprights',()=>{
  const all=SITE_SLOTS.map(q=>q.id),bad:string[]=[];
  for(const load of SITE_LOADS)for(const slot of load.slots)for(const i of [0,1]){
    const contact=workingCrewContact(slot,load.pad.cargo,slotYaw(slot),logisticsWidth(slot.kind),i,false);
    if(!pedestrianClear(contact,workingSiteBarrierSolids(all,false,slot.id)))bad.push(slot.id+':'+i);
  }
  expect(bad).toEqual([]);
 });
 it('a ground actor must go around the FOH control block rather than through it',()=>{
  const path=pedestrianRoute({x:-5,z:8.7},{x:5,z:8.7},WORKING_SITE_STATIC_SOLIDS)!;
  expect(path.length).toBeGreaterThan(2);path.forEach((q,i)=>{if(i)expect(pedestrianSegmentClear(path[i-1],q,WORKING_SITE_STATIC_SOLIDS)).toBe(true);});
 });
});
