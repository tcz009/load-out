import {describe,it,expect} from 'vitest';
import {thumbAxes,proportionalDriveSpeed} from '../src/forklift/drive-input';
describe('Forklift proportional thumb control',()=>{
 it('starts neutral, deadzone suppresses noise, moves diagonally and clamps the radius',()=>{
  expect(thumbAxes(0,0,40)).toEqual({x:0,y:0,steer:0,throttle:0});expect(thumbAxes(1,1,40).throttle).toBe(0);
  const a=thumbAxes(-24,-24,40);expect(a.steer).toBeLessThan(0);expect(a.throttle).toBeGreaterThan(0);expect(a.throttle).toBeCloseTo(-a.steer);
  const far=thumbAxes(100,100,40);expect(Math.hypot(far.x,far.y)).toBeCloseTo(1);expect(far.throttle).toBeLessThan(0);
 });
 it('partial thumb settles at partial speed, reversing and releasing stop the prior motion',()=>{
  let speed=0;const tick=(throttle:number)=>speed=proportionalDriveSpeed(speed,throttle,.02,3,7,4,2,false);
  for(let i=0;i<1000;i++)tick(.32);expect(speed).toBeCloseTo(1.28,3);
  for(let i=0;i<1000;i++)tick(.12);expect(speed).toBeCloseTo(.48,3);
  for(let i=0;i<25;i++)tick(0);expect(speed).toBe(0);
  for(let i=0;i<500;i++)tick(-.5);expect(speed).toBeCloseTo(-1,3);
  for(let i=0;i<1000;i++)tick(1);expect(speed).toBeCloseTo(4,3);
  expect(proportionalDriveSpeed(4,1,.02,3,7,1.25,.95,true)).toBeLessThanOrEqual(1.25);
 });
});
