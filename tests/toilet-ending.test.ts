import {describe,expect,it} from 'vitest';
import {rollIn} from '../src/render/arrivals/jim-rolls-up';
import {along,visits,type Loo} from '../src/toilets/toilet-public';
import {DEEP,HALF,SHIFTS} from '../src/toilets/toilet-plan';
import {JIM_WAY} from '../src/toilets/toilet-way';
const loosOf=(n:number):Loo[]=>SHIFTS[n-1].units.filter(u=>u.kind!=='urinal'&&u.mark.yaw===0&&u.mark.z>-2).map(u=>({stand:[u.mark.x+.1,u.mark.z+DEEP[u.kind]+.66],inside:[u.mark.x,u.mark.z-.1],yaw:Math.PI,open(){}}));
describe('the end of the toilets',()=>{
 it('Jim rolls in without a jump and stops where he should',()=>{
  const m=rollIn(JIM_WAY),end=m.at(-1)!;expect(Math.hypot(end.x-JIM_WAY.to[0],end.z-JIM_WAY.to[1])).toBeLessThan(.1);expect(end.speed).toBe(0);
  for(let i=1;i<m.length;i++){expect(Math.hypot(m[i].x-m[i-1].x,m[i].z-m[i-1].z)).toBeLessThan(.06);expect(Math.abs(m[i].bend)).toBeLessThan(1/3);}
 });
 it.each([1,2,3])('shift %i: his truck keeps clear of the water tank, the wash stand and the fence',n=>{
  const p=SHIFTS[n-1];for(const q of rollIn(JIM_WAY)){for(const t of p.ibc)expect(Math.hypot(q.x-t.x,q.z-t.z)).toBeGreaterThan(1.6);for(const b of p.basins)expect(Math.hypot(q.x-b.x,q.z-b.z)).toBeGreaterThan(2.2);expect(q.z-p.fence.z1).toBeGreaterThan(2.2);}
 });
 it.each([1,2,3])('shift %i: nobody walks through anybody, the truck, the stand or a toilet',n=>{
  const p=SHIFTS[n-1],all=visits([p.wayIn.x,p.wayIn.z],loosOf(n),16),end=rollIn(JIM_WAY).at(-1)!;expect(all.filter(v=>v.loo).length).toBe(loosOf(n).length);
  for(let t=0;t<30;t+=.1){const at=all.map((v,i)=>{const d=t*1.55-i*.92;return d<0||v.loo&&d>v.length+1?null:along(v.path,Math.min(d,v.length));});
   for(const [i,a] of at.entries()){if(!a)continue;for(const b of at.slice(i+1))if(b)expect(Math.hypot(a.x-b.x,a.z-b.z),'at '+t.toFixed(1)).toBeGreaterThan(.44);
    for(const k of [-.6,.6,1.8])expect(Math.hypot(a.x-end.x-Math.sin(end.yaw)*k,a.z-end.z-Math.cos(end.yaw)*k)).toBeGreaterThan(.95);
    for(const b of p.basins)expect(Math.abs(a.x-b.x)>.95||Math.abs(a.z-b.z)>.55).toBe(true);
    for(const u of p.units)expect(Math.abs(a.x-u.mark.x)>HALF[u.kind]+.15||Math.abs(a.z-u.mark.z)>DEEP[u.kind]+.15).toBe(true);}}
 });
});
