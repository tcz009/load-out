import {describe,expect,test} from 'vitest';
import {T9,TeleMotion,forkHeight,forkPoint,liftFor,type TeleInput,type TeleWorld} from '../src/telehandler/tele-motion';
import {TELE_SCENARIOS,socket} from '../src/telehandler/job';
import {TeleShift} from '../src/telehandler/tele-shift';
const EMPTY:TeleWorld={solids:[],decks:[],loads:[]},still:TeleInput={throttle:0,steer:0,lift:0};
const run=(m:TeleMotion,seconds:number,input:Partial<TeleInput>,w=EMPTY,dt=1/60)=>{for(let t=0;t<seconds-1e-6;t+=dt)m.step(dt,{...still,...input},w);};
const hold=(s:TeleShift,seconds:number,input:Partial<TeleInput>)=>{for(let t=0;t<seconds;t+=1/60)s.step(1/60,{...still,...input});};
describe('weight',()=>{
 test('gathers speed, rolls on after the stick is let go, then stands still',()=>{
  const m=new TeleMotion(0,0,0);run(m,.2,{throttle:1});expect(m.pose.speed).toBeGreaterThan(.1);expect(m.pose.speed).toBeLessThan(.6);run(m,3,{throttle:1});expect(m.pose.speed).toBeCloseTo(T9.forward,1);
  const z=m.pose.z;run(m,2,{});expect(m.pose.speed).toBe(0);expect(m.pose.z-z).toBeGreaterThan(.3);
 });
 test('never turns on the spot, and steers to the side the stick is pushed in both gears',()=>{
  const m=new TeleMotion(0,0,0);run(m,1,{steer:1});expect(m.pose.heading).toBe(0);run(m,1.5,{throttle:1,steer:1});expect(m.pose.heading).toBeLessThan(-.2);expect(m.pose.x).toBeLessThan(0);
  const b=new TeleMotion(0,0,0);run(b,2,{throttle:-1,steer:1});expect(b.pose.heading).toBeGreaterThan(.1);
 });
 test('comes out much the same at 10 pictures a second as at 60',()=>{
  const go=(fps:number)=>{const m=new TeleMotion(0,0,0);for(let i=0;i<fps*3;i++){let left=1/fps;while(left>1e-6){const d=Math.min(1/40,left);m.step(d,{throttle:.8,steer:.4,lift:0},EMPTY);left-=d;}}return m.pose;};
  const a=go(60),b=go(10);expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeLessThan(.06);expect(Math.abs(a.heading-b.heading)).toBeLessThan(.02);
 });
});
describe('boom',()=>{
 test('the forks go where the angle and the reach put them, and match the point other jobs use',()=>{
  for(const [lift,reach] of [[0,0],[12,.4],[25,1]]){const q=forkPoint({lift,reach,tilt:0},T9.forkY,.85),s=socket({z:0,lift,extension:reach});expect(q.y).toBeCloseTo(s.y,6);expect(q.z).toBeCloseTo(s.z,6);}
  expect(forkHeight({lift:liftFor(2.2,.5),reach:.5,tilt:0})).toBeCloseTo(2.2,6);
 });
 test('starts and stops smoothly, and both levers work together',()=>{
  const m=new TeleMotion(0,0,0);run(m,1/60,{lift:1,reach:1});expect(m.pose.lift).toBeLessThan(.05);run(m,2,{lift:1,reach:1});expect(m.pose.lift).toBeGreaterThan(8);expect(m.pose.reach).toBeGreaterThan(.2);
  const a=m.pose.reach;run(m,1,{});expect(m.pose.reach).toBeGreaterThan(a);expect(m.pose.reachRate).toBe(0);expect(m.pose.liftRate).toBe(0);
 });
 test('will not travel with the boom out or up, and says which',()=>{
  const m=new TeleMotion(0,0,0);run(m,2,{reach:1});run(m,1,{});const z=m.pose.z;run(m,1,{throttle:1});expect(m.pose.z).toBe(z);expect(m.refused).toMatch(/Retract the boom/);
  const h=new TeleMotion(0,0,0);run(h,3,{lift:1});run(h,1,{throttle:1});expect(h.pose.z).toBe(0);expect(h.refused).toBe('Lower the boom before driving.');
 });
});
describe('contact',()=>{
 const yard=()=>new TeleShift(TELE_SCENARIOS[0]);
 test('low forks meet the barrier, stop there and say to raise them',()=>{
  const s=yard();s.loads[0].x=5;s.motion.pose.z=-.5;hold(s,4,{throttle:.6});const tip=s.motion.pose.z+T9.pivotZ+T9.arm+T9.tip;
  expect(tip).toBeLessThan(5.05-.23);expect(tip).toBeGreaterThan(4.6);expect(s.motion.pose.speed).toBe(0);expect(s.message).toBe('Raise the empty forks to clear the barrier.');expect(s.rough).toBe(true);
  // It is not stuck: it can always come away.
  hold(s,2,{throttle:-1});expect(s.motion.pose.z+T9.pivotZ+T9.arm+T9.tip).toBeLessThan(4);
 });
 test('the fence is solid and one long push is one knock',()=>{
  const s=yard();s.loads[0].x=5;Object.assign(s.motion.pose,{x:3,z:0,heading:Math.PI/2});hold(s,5,{throttle:1});expect(s.events.filter(e=>e.kind==='bump').length).toBe(1);expect(s.message).toMatch(/yard/);expect(s.motion.pose.x).toBeLessThan(7.8);
 });
 test('forks out of line push up against the pallet instead of going through it',()=>{
  const s=yard();s.motion.pose.x=.3;hold(s,8,{throttle:.5});expect(s.motion.entry(s.loads[0]).inserted).toBeLessThan(.06);expect(s.message).toMatch(/slots/);expect(s.loads[0].z).toBe(TELE_SCENARIOS[0].pickup);
 });
 test('a pallet the forks are only half under will not lift',()=>{
  const s=yard();while(s.motion.entry(s.loads[0]).inserted<.4)s.step(1/60,{...still,throttle:.5});hold(s,1,{});hold(s,1,{lift:1});expect(s.motion.load).toBeNull();expect(s.message).toMatch(/heels/);expect(s.loads[0].y).toBeLessThan(.01);
 });
 test('forks pulled back against the far side of the barrier can always be raised over it',()=>{
  const s=yard();s.loads[0].x=5;Object.assign(s.motion.pose,{z:1.7,lift:14,reach:.5});hold(s,3,{lift:-.6});hold(s,4,{reach:-1});expect(s.message).toBe('Raise the empty forks to clear the barrier.');const at0=s.motion.pose.lift;hold(s,2,{lift:1});expect(s.motion.pose.lift).toBeGreaterThan(at0+8);hold(s,6,{reach:-1});expect(s.motion.pose.reach).toBe(0);
 });
 test('parked well past the line, it is told to reverse clear, and that finishes the shift',()=>{
  const s=yard(),l=s.loads[0];Object.assign(l,{x:-.16,z:8.5,y:.68,kept:true});s.phase='retract';s.delivered=1;Object.assign(s.motion.pose,{z:2.6,lift:16,reach:.05});hold(s,2,{reach:-1});
  expect(s.phase).toBe('retract');expect(s.guide()).toMatch(/Reverse until/);hold(s,3,{throttle:-1});expect(s.phase).toBe('complete');
 });
 test('driven right up to the heels it simply stops, and still lifts from there',()=>{
  const s=yard();hold(s,8,{throttle:.5});expect(s.motion.entry(s.loads[0]).engaged).toBe(true);expect(s.events.filter(e=>e.kind==='bump')).toEqual([]);hold(s,1,{lift:-1});hold(s,1,{lift:1});expect(s.phase).toBe('carry');
 });
 test('picked up, the pallet rides on the tines; put down on the ground, it can be taken again',()=>{
  const s=yard();for(let i=0;i<900&&!s.motion.entry(s.loads[0]).engaged;i++)s.step(1/60,{...still,throttle:.5});hold(s,1,{});const before=s.loads[0].y;hold(s,.25,{lift:1});expect(s.phase).toBe('carry');expect(s.loads[0].y-before).toBeLessThan(.4);hold(s,1,{lift:1});
  expect(s.loads[0].y+.096).toBeCloseTo(forkHeight(s.motion.pose),2);const z=s.loads[0].z;hold(s,1,{throttle:-.6});expect(s.loads[0].z).toBeLessThan(z-.2);
  hold(s,1.5,{});hold(s,4,{lift:-1});expect(s.motion.load).toBeNull();expect(s.phase).toBe('collect');hold(s,.5,{});hold(s,1,{lift:1});expect(s.phase).toBe('carry');
 });
});
