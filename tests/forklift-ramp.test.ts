import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {F25,ForkliftMotion,type ForkPose,type Lie,type Terrain} from '../src/plant/forklift-motion';
import {ManualForklift} from '../src/plant/manual-forklift';
const dt=1/60;
/** A deck .9 m up from z 0, with a 3 m ramp down to z -3 and 1.1 m of width either side. */
const height=(z:number)=>z>=0?.9:z<=-3?0:.9*(z+3)/3;
const rest=(p:ForkPose):Lie=>{const c=Math.cos(p.heading),r=height(p.z-F25.frontAxle*c),f=height(p.z+F25.frontAxle*c),pitch=Math.asin((f-r)/F25.wheelbase);return {y:(r+f)/2,pitch,roll:0};};
const ramp:Terrain={rest,blocked:(_,to)=>Math.abs(to.x)>.4&&height(to.z)>0?'edge':null};
const make=(z:number,heading=0,x=0)=>{const m=new ForkliftMotion(x,z,heading);m.terrain=ramp;m.settle();return m;};
const drive=(m:ForkliftMotion,input:object,seconds:number,each=(_:ForkliftMotion)=>{})=>{for(let t=0;t<seconds;t+=dt){m.bump=null;m.step({throttle:0,steer:0,lift:0,...input},dt,[],[],null);each(m);}return m;};
describe('Forklift on ramps and decks',()=>{
 it('drives down the ramp to the ground and back up, smoothly, at a crawl once both axles are on the slope',()=>{
  for(const heading of [0,Math.PI]){
   const m=make(4,heading),down=heading?1:-1;let last=m.lie.y,fastest=0,jump=0;const watch=(q:ForkliftMotion)=>{jump=Math.max(jump,Math.abs(q.lie.y-last));last=q.lie.y;if(Math.abs(q.lie.pitch)>.3)fastest=Math.max(fastest,Math.abs(q.pose.speed));};
   expect(m.lie.y).toBeCloseTo(.9,6);drive(m,{throttle:down},14,watch);expect(m.pose.z).toBeLessThan(-5);expect(m.lie).toMatchObject({y:0,pitch:0});
   drive(m,{throttle:-down},32,watch);expect(m.lie.y).toBeCloseTo(.9,6);expect(jump).toBeLessThan(.02);expect(fastest).toBeGreaterThan(.4);expect(fastest).toBeLessThan(1.1);
  }
 });
 it('leans nose down facing down the ramp and nose up facing up it, and stays put when let go',()=>{
  const up=make(-1.5,0),down=make(-1.5,Math.PI);expect(up.lie.pitch).toBeGreaterThan(.25);expect(down.lie.pitch).toBeCloseTo(-up.lie.pitch,9);
  const z=up.pose.z;drive(up,{},4);expect(up.pose.z).toBeCloseTo(z,6);
 });
 it('stops at the edge, names it, and can always leave the way it came',()=>{
  const m=make(4);let hit='';drive(m,{throttle:-1,steer:.5},8,q=>{hit||=q.bump??'';});expect(hit).toBe('edge');expect(Math.abs(m.pose.x)).toBeLessThanOrEqual(.4);
  const at={...m.pose};drive(m,{throttle:1,steer:.5},2);expect(Math.hypot(m.pose.x-at.x,m.pose.z-at.z)).toBeGreaterThan(.5);
 });
 it('leaves every flat yard job exactly as it was',()=>{
  const plain=new ForkliftMotion(0,0,.3),level=new ForkliftMotion(0,0,.3);level.terrain={rest:()=>({y:0,pitch:0,roll:0}),blocked:()=>null};
  for(let i=0;i<900;i++){const u={throttle:Math.sin(i/90),steer:Math.cos(i/70),lift:Math.sin(i/200)};plain.step(u,dt,[],[],null);level.step(u,dt,[],[],null);}
  expect(level.pose).toEqual(plain.pose);expect(plain.lie).toEqual({y:0,pitch:0,roll:0});
 });
 it('the cab leans with the machine while the outside view stays level',()=>{
  const me=(lie:Lie)=>Object.assign(Object.create(ManualForklift.prototype),{operator:{actors:[{root:{visible:true}}]},lie}) as ManualForklift,pose:ForkPose={x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork:.3,tilt:0,shift:0},look={yaw:0,pitch:0,zoom:1},slope={y:.5,pitch:.29,roll:0};
  const flat=me({y:0,pitch:0,roll:0}).view('cab',pose,look),lean=me(slope).view('cab',pose,look),aim=(v:{eye:T.Vector3;target:T.Vector3})=>v.target.clone().sub(v.eye).normalize().y;
  expect(aim(lean)).toBeGreaterThan(aim(flat)+.15);
  // The seat is behind the front axle, so nose up it rises a little less than the machine does: exactly where the seat itself goes.
  expect(lean.eye.y).toBeCloseTo(slope.y+flat.eye.y*Math.cos(slope.pitch)+flat.eye.z*Math.sin(slope.pitch),6);expect(lean.eye.y).toBeGreaterThan(flat.eye.y+.3);
  const out=me({y:0,pitch:0,roll:0}).view('chase',pose,look),high=me(slope).view('chase',pose,look);expect(high.eye.y-out.eye.y).toBeCloseTo(.5,9);expect(aim(high)).toBeCloseTo(aim(out),9);
 });
});
