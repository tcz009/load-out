import {describe,expect,it} from 'vitest';
import {apart,type PlanName} from '../src/barrier/label-room';
const over=(l:readonly PlanName[])=>l.flatMap((a,i)=>l.slice(i+1).filter(b=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2)).length;
describe('names on a barrier plan',()=>{
 it('two runs of five on the smallest phone: none lies over another, and none leaves the picture',()=>{
  const names=[0,1].flatMap(r=>[0,1,2,3,4].map(i=>({x:60+i*26+r*8,y:90+r*34+(i%2?10:-9),w:i%2?34:42,h:23})));expect(over(names)).toBeGreaterThan(3);
  const out=apart(names,320,273);expect(over(out)).toBe(0);for(const [i,n] of out.entries()){expect(Math.abs(n.x-names[i].x)+Math.abs(n.y-names[i].y),'still by its place').toBeLessThan(45);expect(n.x-n.w/2).toBeGreaterThanOrEqual(0);expect(n.x+n.w/2).toBeLessThanOrEqual(320);}
 });
 it('leaves names with room where they are, and always gives the same answer',()=>{const l=[{x:50,y:50,w:30,h:20},{x:120,y:50,w:30,h:20}];expect(apart(l,320,200)).toEqual(l);const t=[{x:50,y:50,w:30,h:20},{x:60,y:52,w:30,h:20}];expect(apart(t,320,200)).toEqual(apart(t,320,200));});
});
