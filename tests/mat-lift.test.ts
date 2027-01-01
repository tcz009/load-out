import {describe,expect,it} from 'vitest';
import {offStack} from '../src/flooring/mat-cast';
import {HAND_HEIGHT,MAT_CARGO,PALLET_TOP} from '../src/flooring/mat-plan';
import {F25} from '../src/plant/forklift-motion';
const HALF=.56;
describe('a mat comes off the stack in somebody\'s hands',()=>{
 it('never jumps, and never goes through the stack, the ground or the person',()=>{
  for(const top of [.15,.5,.9,1.3])for(const away of [.95,1.1]){let was=offStack(0,away,.1,top);expect(was.y).toBeCloseTo(top,2);expect(was.lean).toBe(0);
   for(let u=0;u<=1.0001;u+=1/108){const m=offStack(u,away,.1,top),c=Math.cos(m.lean),s=Math.sin(m.lean),low=m.y-HALF*s;
    expect(Math.hypot(m.out-was.out,m.across-was.across,m.y-was.y),`step ${top} ${u.toFixed(2)}`).toBeLessThan(.05);expect(Math.abs(m.lean-was.lean)).toBeLessThan(.08);expect(Math.hypot(m.hands.out-was.hands.out,m.hands.y-was.hands.y)*60,`hands ${top} ${u.toFixed(2)}`).toBeLessThan(3);
    expect(low,'ground').toBeGreaterThan(-.001);expect(m.out-HALF*Math.abs(c),'person '+u.toFixed(2)).toBeGreaterThan(.16);
    // Wherever it is over the stack it is above it.
    for(let g=-HALF;g<=HALF;g+=.04){const x=m.out+g*c,y=m.y+g*s;if(x>away-HALF+.02)expect(y,`through the stack ${top} ${u.toFixed(2)} ${g.toFixed(2)}`).toBeGreaterThan(top-.012);}
    was=m;}
   expect(was.out).toBeCloseTo(.33,2);expect(was.y).toBeCloseTo(.9,2);expect(was.hands.y).toBeCloseTo(1.02,1);}
 });
 it('is taken from a pallet held low, its top mat no higher than a chest',()=>{
  expect(HAND_HEIGHT.high-F25.restTop+PALLET_TOP+MAT_CARGO.loaded!-PALLET_TOP).toBeLessThan(1.42);expect(HAND_HEIGHT.low).toBe(F25.minTop);
 });
});
