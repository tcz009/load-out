import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {ForkliftMotion} from '../src/plant/forklift-motion';
import {blockedLine,lorryTerrain} from '../src/site-service/plant-drop-terrain';
import {restMachine,surfacesFor,toTrailer,toWorld,type Pose} from '../src/site-service/plant-drop-surface';
import {MACHINES,type TrailerState} from '../src/site-service/plant-drop-data';
const dt=1/60,ref=JSON.parse(readFileSync('tests/plant-drop-poses.json','utf8')) as {forkTop:number;tolerance:{height:number;pitch:number};poses:{z:number;y:number;pitch:number}[]};
function machine(lorry:Pose,z:number,facing=0,state:TrailerState='rampsDeployed',x=0){
 const world={lorry,state},p=toWorld(lorry,x,z),m=new ForkliftMotion(p.x,p.z,lorry.heading+facing);m.terrain=lorryTerrain(()=>world);m.pose.fork=ref.forkTop;m.settle();return {m,world,at:()=>toTrailer(lorry,m.pose.x,m.pose.z)};
}
const drive=(m:ForkliftMotion,input:object,seconds:number,each=()=>{})=>{let hit='';for(let t=0;t<seconds;t+=dt){m.bump=null;m.step({throttle:0,steer:0,lift:0,...input},dt,[],[],null);hit||=m.bump??'';each();}return hit;};
describe('Real forklift controller on the measured low-loader',()=>{
 // The lorry square to the yard, and parked at an angle somewhere else.
 for(const lorry of [{x:0,z:0,heading:0},{x:7.5,z:-3,heading:2.1}])it('driving up it sits where the real model does, lorry heading '+lorry.heading,()=>{
  const {m,at}=machine(lorry,-20);let checked=0,worst=0,lean=0;
  // Compared as it passes each measured spot, never on a line drawn between two.
  expect(drive(m,{throttle:1},16,()=>{const z=at().z,a=ref.poses.find(p=>Math.abs(p.z-z)<.009);if(!a||z>-8)return;checked++;worst=Math.max(worst,Math.abs(m.lie.y-a.y));lean=Math.max(lean,Math.abs(m.lie.pitch-a.pitch));})).toContain('neck-ramp');
  expect(checked).toBeGreaterThan(30);expect(worst).toBeLessThan(ref.tolerance.height);expect(lean).toBeLessThan(ref.tolerance.pitch);expect(m.lie.y).toBeCloseTo(.91,2);
 });
 it('comes off either way round and ends level in the yard',()=>{for(const facing of [0,Math.PI]){const {m,at}=machine({x:3,z:2,heading:-1.2},-9.5,facing);expect(m.lie.y).toBeCloseTo(.91,2);expect(drive(m,{throttle:facing?1:-1},18)).toBe('');expect(at().z).toBeLessThan(-19);expect(m.lie).toEqual({y:0,pitch:0,roll:0});}});
 it('low forks strike the ramp, and lifting them clears it',()=>{const {m,at}=machine({x:0,z:0,heading:0},-21);m.pose.fork=.18;const hit=drive(m,{throttle:1},9);expect(hit).toContain('strike:');expect(blockedLine(hit)).toContain('Lift');expect(at().z).toBeLessThan(-15);
  drive(m,{throttle:-1},1.5);drive(m,{lift:1},1.6);expect(drive(m,{throttle:1},12)).not.toContain('strike');expect(at().z).toBeGreaterThan(-12);});
 it('missing a ramp, steering off the deck or driving at raised ramps is refused, and backing away always works',()=>{
  for(const [x,z,facing,state,input,back] of [[.4,-21,0,'rampsDeployed',{throttle:1},{throttle:-1}],[0,-10,0,'rampsDeployed',{throttle:-1,steer:.5},{throttle:1,steer:.5}],[0,-21,0,'parked',{throttle:1},{throttle:-1}]] as const){
   const {m,at}=machine({x:0,z:0,heading:0},z,facing,state,x);expect(drive(m,input,10)).not.toBe('');const was=at();drive(m,back,1.5);const now=at();expect(Math.hypot(now.x-was.x,now.z-was.z)).toBeGreaterThan(.4);
  }
 });
 it('once the lorry has gone the ground is flat again',()=>{let here:{lorry:Pose;state:TrailerState}|null={lorry:{x:0,z:0,heading:0},state:'rampsDeployed'};const m=new ForkliftMotion(0,-10,0);m.terrain=lorryTerrain(()=>here);m.settle();expect(m.lie.y).toBeGreaterThan(.9);here=null;m.settle();expect(m.lie.y).toBe(0);});
});
describe('flat ground near the lorry',()=>{
 it('drives both ways with the forks right down on the ground, and still cannot push them into a ramp',()=>{
  const low=(x:number,z:number,heading:number)=>{const r=machine({x:0,z:0,heading:0},z,heading,'rampsDeployed',x);r.m.pose.fork=.06;return r;};
  // The first two are spots where the keyboard test was held fast.
  for(const [x,z,heading] of [[-3.707,-20.226,1.56],[-3.717,-23.314,1.592],[4,-20,1.57],[0,-22,Math.PI]] as const)for(const throttle of [1,-1]){const {m,at}=low(x,z,heading),from=at();expect(drive(m,{throttle},1),[x,z,throttle].join()).toBe('');const to=at();expect(Math.hypot(to.x-from.x,to.z-from.z)).toBeGreaterThan(.3);}
  const {m}=low(0,-21,0);expect(drive(m,{throttle:1},9)).toContain('strike:');expect(drive(m,{throttle:-1},1.5)).toBe('');
 });
 it('gives exactly the measured answer wherever the quick check is used',()=>{
  const surfaces=surfacesFor('neckOpen');
  for(let x=-6;x<=6;x+=.75)for(let z=-24;z<2;z+=1.3)for(const heading of [0,.8,1.571,2.9,4.4]){const t=lorryTerrain(()=>({lorry:{x:0,z:0,heading:0},state:'neckOpen'})).rest({x,z,heading,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0}),r=restMachine(surfaces,MACHINES.F25,{x,z,heading});expect(Math.abs(t.y-r.y)+Math.abs(t.pitch-r.pitch)+Math.abs(t.roll-r.roll),[x,z,heading].join()).toBeLessThan(1e-9);}
 },30000);
});
