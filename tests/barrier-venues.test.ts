import {describe,it,expect} from 'vitest';
import {compactBarrierVenue,logisticsBarrierVenue} from '../src/barrier/barrier-venues';
import {BARRIER_FAMILIES,type BarrierLevel} from '../src/barrier/barrier-progression';
import {LOGISTICS_JOBS} from '../src/barrier/logistics-plan';

describe('Barrier Crew career venues',()=>{
 it('each barrier family progresses through three unique, increasingly large fictional venues',()=>{
  const all=BARRIER_FAMILIES.flatMap(f=>[1,2,3].map(n=>compactBarrierVenue(f,n as BarrierLevel)));
  expect(new Set(all.map(v=>v.id)).size).toBe(15);
  for(const f of BARRIER_FAMILIES){const steps=[1,2,3].map(n=>compactBarrierVenue(f,n as BarrierLevel));expect(steps.map(v=>v.scale)).toEqual([1,2,3]);expect(new Set(steps.map(v=>v.name)).size).toBe(3);expect(new Set(steps.map(v=>v.ground)).size).toBe(3);expect(steps[2].profile).toMatch(/^stadium/);}
 });
 it('each logistics mission has an assigned venue and the full festival follows stadium drawings',()=>{
  const venues=LOGISTICS_JOBS.map(j=>logisticsBarrierVenue(j.id));expect(new Set(venues.map(v=>v.id)).size).toBe(LOGISTICS_JOBS.length);
  expect(logisticsBarrierVenue('reception-queue').scale).toBe(1);expect(logisticsBarrierVenue('arena-dolly').scale).toBe(2);expect(logisticsBarrierVenue('arena-stadium').scale).toBe(3);expect(logisticsBarrierVenue('festival-drawing-pit').scale).toBe(4);
 });
});
