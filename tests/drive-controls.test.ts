import {describe,expect,it} from 'vitest';
import {leverValue,stickHome} from '../src/plant/drive-controls';
describe('shared driving controls',()=>{
 it('gives full speed at the middle of either lever button and fine control near the centre',()=>{
  expect(leverValue(125,100,100)).toBeCloseTo(1);expect(leverValue(175,100,100)).toBeCloseTo(-1);
  expect(leverValue(150,100,100)).toBe(0);const fine=leverValue(138,100,100);expect(fine).toBeGreaterThan(0);expect(fine).toBeLessThan(.4);
  expect(leverValue(-500,100,100)).toBe(1);expect(leverValue(900,100,100)).toBe(-1);
 });
 it('brings the stick to the thumb and keeps all of it on screen',()=>{
  const area={left:0,right:180,top:500,bottom:844};
  expect(stickHome(95,650,63,area)).toEqual({x:95,y:650});expect(stickHome(5,840,63,area)).toEqual({x:63,y:781});expect(stickHome(179,501,63,area)).toEqual({x:117,y:563});
 });
});
