import {describe,expect,it} from 'vitest';
import {LEAN,LeanOut,checkBoth,sideGaps} from '../src/plant/lean-out';
import {LOADS} from '../src/toilets/toilet-load';
const pose=(heading=0)=>({x:0,z:0,heading,speed:.6,steer:0,fork:.3,tilt:0,roll:0,shift:0}),AHEAD=1.3,block=(x:number,z:number,h=.3)=>({id:'b',x,z,hx:h,hz:h,label:'a unit'});
describe('leaning out to see past a tall load',()=>{
 it('measures the gap down each side from what the machine would hit, whichever way it faces',()=>{
  // Heading 0 looks along +z with its left at +x.
  const g=sideGaps(pose(),LOADS.wc,AHEAD,[block(2,2),block(-3,3)]);expect(g.left).toBeCloseTo(1);expect(g.right).toBeCloseTo(2);
  const turned=sideGaps(pose(Math.PI/2),LOADS.wc,AHEAD,[block(2,-2)]);expect(turned.left).toBeCloseTo(1);expect(turned.right).toBe(4);
  expect(sideGaps(pose(),LOADS.wc,AHEAD,[block(1.5,-9),{...block(1.5,2),y1:.05}]),'behind it, or flat on the ground').toEqual({left:4,right:4});
 });
 it('offers the side with the closest hazards first, and does not dither when they are about the same',()=>{
  const l=new LeanOut();l.offer(1,{left:.4,right:2});expect(l.side).toBe(1);for(let i=0;i<200;i++)l.offer(1,i%2?{left:2,right:.3}:{left:.3,right:2});expect(l.side,'once is enough').toBe(1);
  l.offer(2,{left:1,right:.4});expect(l.side,'asked again for the last bit').toBe(-1);const even=new LeanOut();even.offer(1,{left:1,right:1.1});expect(even.side).toBe(-1);
 });
 it('goes to the other side at once on one drag, as often as they like, and is never overruled',()=>{
  const l=new LeanOut();expect(l.drag(LEAN.look-.05)).toBe(false);expect(l.drag(LEAN.look+.01)).toBe(true);expect(l.side).toBe(1);expect(l.drag(LEAN.look+.3),'already there: just looking further round').toBe(false);l.offer(2,{left:4,right:0});expect(l.side).toBe(1);
  for(let i=0;i<6;i++){expect(l.drag(i%2?.3:-.3)).toBe(true);expect(l.side).toBe(i%2?1:-1);}l.rest();l.offer(1,{left:0,right:3});expect(l.side,'a new load starts afresh').toBe(1);
 });
 it('comes in past the wheel and out of the other side without a jump',()=>{
  const l=new LeanOut();l.pick(1);let was=l.lean,most=0,t=0,middle=false;for(;l.lean<1&&t<3;t+=1/60){l.step(1/60);most=Math.max(most,Math.abs(l.lean-was));if(Math.abs(l.lean)<.05)middle=true;was=l.lean;}expect(l.lean).toBe(1);expect(t).toBeLessThan(LEAN.across+.05);expect(most).toBeLessThan(.09);expect(middle).toBe(true);
 });
 it('looks one side then the other',()=>{expect([0,1,1.6,2.9,3.1].map(t=>checkBoth(t,1))).toEqual([1,1,-1,-1,1]);expect(checkBoth(1.6,-1)).toBe(1);});
});
it('a drag towards the side they are on already never uses up the next drag across',()=>{
 for(const side of [1,-1] as const){const o=new LeanOut();o.pick(side);let yaw=0;const pull=(by:number)=>{for(let i=0;i<6;i++){yaw+=by/6;yaw=o.drag(yaw)?0:o.hold(yaw);}};
  pull(side*.48);expect(o.side).toBe(side);pull(side*.48);expect(o.side).toBe(side);pull(-side*.48);expect(o.side).toBe(-side);pull(side*.48);expect(o.side).toBe(side);}
});
