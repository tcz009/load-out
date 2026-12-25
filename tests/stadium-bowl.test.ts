import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {bowlPoint,buildStadiumBowl} from '../src/stadium/stadium-bowl';
describe('stadium architecture',()=>{
 it('forms a closed capsule with parallel straights and continuous offsets',()=>{
  expect(bowlPoint(0,19).distanceTo(bowlPoint(1,19))).toBeLessThan(1e-8);
  for(let i=0;i<144;i++)expect(bowlPoint(i/144,24).distanceTo(bowlPoint(i/144,19))).toBeCloseTo(5,5);
  expect(bowlPoint(.07,19).z).toBe(-19);
 });
 it('uses a stable two-tier architectural bowl and batches individual seats',()=>{
  const g=new T.Group();buildStadiumBowl(g);
  expect(g.userData.stadiumBowl).toMatchObject({rowsLower:15,rowsUpper:11,trackLanes:8});
  const bases=g.getObjectByName('individual-seat-bases') as T.InstancedMesh;
  const backs=g.getObjectByName('individual-seat-backs') as T.InstancedMesh;
  expect(bases.isInstancedMesh).toBe(true);expect(backs.count).toBe(bases.count);expect(bases.count).toBeGreaterThan(3500);expect(bases.count).toBeLessThan(16000);
  for(const name of ['eight-lane-running-track','athletics-lane-markings','stepped-seating-terraces','individual-tier-risers','stadium-concourse-and-fascia','segmented-roof-membrane','roof-structural-trusses','aisle-handrails','logistics-apron'])expect(g.getObjectByName(name)).toBeDefined();
  const bounds=new T.Box3().setFromObject(g);expect(bounds.max.y).toBeGreaterThan(12);expect(bounds.max.x).toBeLessThan(65);expect(bounds.min.y).toBeGreaterThan(-1);
 });
});
