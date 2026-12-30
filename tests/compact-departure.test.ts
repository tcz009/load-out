import {describe,expect,it} from 'vitest';
import {BACK_OFF,COMPACT_CLEAR,LEAVE_DISTANCE,LEAVE_SECONDS,LOAD_SECONDS,TIN_SITE,tinCarry,truckLeaving} from '../src/barrier/compact-departure';
import {FORK_PARK,forkWay} from '../src/barrier/carrier-drive';
const steps=(n:number)=>Array.from({length:n+1},(_,i)=>i/n);
const RACK={x:-3.8,z:1.6},DOCK={x:-7.4,z:1.6};
// Forklift footprint in its own frame: body, then the forks ahead of it.
const covers=(f:{x:number;z:number;yaw:number},p:{x:number;z:number},margin=0)=>{const dx=p.x-f.x,dz=p.z-f.z,ahead=dx*Math.sin(f.yaw)+dz*Math.cos(f.yaw),side=Math.abs(dx*Math.cos(f.yaw)-dz*Math.sin(f.yaw));return ahead>-1.45-margin&&ahead<2.67+margin&&side<(ahead>1.45?.38:.62)+margin;};
describe('Compact last load',()=>{
 for(const [name,half,offset] of [['cart',.9,2.475],['folded dolly',.6325,2.2075]] as const){
  const endX=RACK.x+offset,way=forkWay(endX,RACK.z,[]),forkApproach=(v:number)=>way.at(v*way.length);
  it(name+': the parked forklift is clear of the carrier and the waiting crew',()=>{
   const park={...FORK_PARK};for(const x of [-half,0,half])for(const z of [-.73,0,.73])expect(covers(park,{x:RACK.x+x,z:RACK.z+z})).toBe(false);
   for(const x of [-2.9,-2])expect(covers(park,{x,z:4.65},.25)).toBe(false);
  });
  it(name+': drives smoothly from its parking place to the pickup, nose first',()=>{
   expect(forkApproach(0)).toMatchObject({x:FORK_PARK.x,z:FORK_PARK.z});const end=forkApproach(1);expect(end.x).toBeCloseTo(endX);expect(end.z).toBeCloseTo(RACK.z);expect(Math.sin(end.yaw)).toBeCloseTo(-1);
   let last=forkApproach(.001);for(const v of steps(240).slice(1,-1)){const f=forkApproach(v),dx=f.x-last.x,dz=f.z-last.z,d=Math.hypot(dx,dz);if(d>1e-4)expect((dx*Math.sin(f.yaw)+dz*Math.cos(f.yaw))/d).toBeGreaterThan(.97);const turn=Math.abs(Math.atan2(Math.sin(f.yaw-last.yaw),Math.cos(f.yaw-last.yaw)));expect(turn).toBeLessThan(.12);last=f;}
  });
  it(name+': never drives over the crew or into the carrier',()=>{for(const v of steps(120)){const f=forkApproach(v);if(v>.2)for(const p of COMPACT_CLEAR)expect(covers(f,p,.2),'crew at '+v).toBe(false);if(f.x>endX+1.1||f.z>RACK.z+.02)for(const x of [-half,half])for(const z of [-.73,.73])expect(covers(f,{x:RACK.x+x,z:RACK.z+z}),'carrier at '+v).toBe(false);else expect(Math.sin(f.yaw),'straight in at '+v).toBeCloseTo(-1);}});
  it(name+': backs right out from under the load before the truck moves',()=>{
   for(const u of steps(300)){const s=truckLeaving(u*LEAVE_SECONDS);if(s.travel>0){expect(s.backOff).toBe(BACK_OFF);expect(s.doors).toBe(0);expect(DOCK.x+offset+BACK_OFF-2.67).toBeGreaterThan(DOCK.x+half+.08);}}
  });
 }
 it('ends with the truck far away, and only then is it done',()=>{expect(truckLeaving(LEAVE_SECONDS-.05).done).toBe(false);expect(truckLeaving(LEAVE_SECONDS)).toMatchObject({done:true,travel:LEAVE_DISTANCE,doors:0});expect(truckLeaving(0)).toMatchObject({travel:0,doors:1,backOff:0,done:false});});
 it('carries the toolbox by hand between the ground and the truck deck without a jump',()=>{
  const at=(w:number)=>tinCarry(w,-6.99,.55,2.7);expect(at(0).tin).toMatchObject({x:-6.99,y:.55,z:2.7});expect(at(1).tin).toMatchObject({x:TIN_SITE.x,y:0,z:TIN_SITE.z});
  let last=at(0);for(const w of steps(200).slice(1)){const c=at(w);expect(Math.hypot(c.tin.x-last.tin.x,c.tin.y-last.tin.y,c.tin.z-last.tin.z)).toBeLessThan(.06);expect(Math.hypot(c.person.x-c.tin.x,c.person.z-c.tin.z)).toBeLessThan(.75);last=c;}
  expect(LOAD_SECONDS).toBeGreaterThan(4);
 });
});
