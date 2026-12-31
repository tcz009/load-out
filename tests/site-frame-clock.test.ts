import {describe,expect,it} from 'vitest';
import {siteFramePlan} from '../src/barrier/site-frame-clock';
describe('working site simulation frame clock',()=>{
 it('does not alter healthy frame timing or the selected pace',()=>{
  expect(siteFramePlan(1/60,4)).toEqual({steps:4,step:1/60});
 });
 it('recovers bounded elapsed time in stable substeps on slower displays',()=>{
  const p=siteFramePlan(.22,4);expect(p.steps).toBe(20);expect(p.step).toBeCloseTo(.044);expect(p.steps*p.step).toBeCloseTo(.88);
 });
 it('lets visual-only show timing catch up without larger physics steps',()=>{
  const p=siteFramePlan(.35,1,false,true);expect(p.steps).toBe(7);expect(p.step).toBeCloseTo(.05);expect(p.steps*p.step).toBeCloseTo(.35);
  const slow=siteFramePlan(.8,1,false,true);expect(slow.steps).toBe(13);expect(slow.step).toBeCloseTo(.05);expect(slow.steps*slow.step).toBeCloseTo(.65);
  const work=siteFramePlan(.8,1);expect(work.steps*work.step).toBeCloseTo(.25);
 });
 it('steers in real time too, never in a longer step than before',()=>{
  const p=siteFramePlan(.22,1);expect(p.steps*p.step).toBeCloseTo(.22);expect(p.step).toBeLessThanOrEqual(.05);
 });
 it('gives less of a slow picture to the player on the forks',()=>{
  const p=siteFramePlan(.22,1,false,false,true);expect(p.steps).toBe(3);expect(p.steps*p.step).toBeCloseTo(.15);
  expect(siteFramePlan(1/60,1,false,false,true)).toEqual({steps:1,step:1/60});
 });
 it('does not simulate a hidden or suspended period',()=>{
  expect(siteFramePlan(40,4).steps).toBe(0);
  expect(siteFramePlan(.1,4,true).steps).toBe(0);
  expect(siteFramePlan(0,1).steps).toBe(0);
 });
});
