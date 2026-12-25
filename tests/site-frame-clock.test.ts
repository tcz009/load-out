import {describe,expect,it} from 'vitest';
import {siteFramePlan} from '../src/barrier/site-frame-clock';
describe('working site simulation frame clock',()=>{
 it('does not alter healthy frame timing or the selected pace',()=>{
  expect(siteFramePlan(1/60,1/60,4,true)).toEqual({steps:4,step:1/60});
 });
 it('recovers bounded elapsed time in stable substeps on slower displays',()=>{
  const p=siteFramePlan(.05,.22,4,true);expect(p.steps).toBe(20);expect(p.step).toBeCloseTo(.044);expect(p.steps*p.step).toBeCloseTo(.88);
 });
 it('lets visual-only show timing catch up without larger physics steps',()=>{
  const p=siteFramePlan(.05,.35,1,true,false,true);expect(p.steps).toBe(7);expect(p.step).toBeCloseTo(.05);expect(p.steps*p.step).toBeCloseTo(.35);
  const slow=siteFramePlan(.05,.8,1,true,false,true);expect(slow.steps).toBe(13);expect(slow.step).toBeCloseTo(.05);expect(slow.steps*slow.step).toBeCloseTo(.65);
  const work=siteFramePlan(.05,.8,1,true);expect(work.steps*work.step).toBeCloseTo(.25);
 });
 it('keeps direct manual steering at the original maximum',()=>{
  expect(siteFramePlan(.05,.22,1,false)).toEqual({steps:1,step:.05});
 });
 it('does not simulate a hidden or suspended period',()=>{
  expect(siteFramePlan(.05,40,4,true).steps).toBe(0);
  expect(siteFramePlan(.05,.1,4,true,true).steps).toBe(0);
  expect(siteFramePlan(0,0,1,false).steps).toBe(0);
 });
});
