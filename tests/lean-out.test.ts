import {describe,expect,it} from 'vitest';
import {LEAN,LeanOut,checkBoth,headRoom,sideGaps} from '../src/plant/lean-out';
import {ForkliftAssist,ForkliftMotion} from '../src/plant/forklift-motion';
import {CASES,FORK_COURSES,PICK,forkSteps,yardSolids as ticketYard} from '../src/plant/ticket-plan';
import {EndAssist} from '../src/stadium/end-assist';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {SHIFTS} from '../src/toilets/toilet-plan';
import {homeFor,trip,yardSolids} from '../src/toilets/toilet-run';
import {HeadWatch} from './head-watch';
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
const DT=1/30;
describe('the head is never in, or within 10 cm of, anything solid',()=>{
 for(const turns of [false,true])for(const back of [true,false])it('Toilets: every one of them out of the row and on to its mark, '+(back?'across in reverse':'load first')+(turns?', looking down both sides':''),()=>{
  const bad:string[]=[];let would=0,out=0;
  for(const shift of SHIFTS){const at=new Map(shift.units.map(u=>[u,{kind:u.kind,at:u.stock,set:!!u.set}])); // Some stand on their marks already: solid, and nobody moves them.
   for(const u of shift.units.filter(u=>!u.set).sort((a,b)=>a.lot-b.lot)){
    const rest=[...at].filter(([o])=>o!==u).map(([,o])=>o),solids=yardSolids(rest),h=homeFor(u),m=new ForkliftMotion(h.x,h.z,0,LOADS[u.kind]),run=new ForkliftAssist(trip(u,u.mark,undefined,back?solids:undefined)),w=new HeadWatch(LOADS[u.kind].hx,turns);Object.assign(m.pose,h);let load={...u.stock,y:0} as any,t=0;
    for(;!run.done&&t<240;t+=DT){const r=m.step(run.input(m,load,DT),DT,solids,[],load);if(r.stillage)load=r.stillage;w.step(m.pose,[...solids,...m.carrying?[]:[{id:'the one just set down',x:load.x,z:load.z,hx:LOADS[u.kind].hx,hz:LOADS[u.kind].hz,yaw:load.yaw,y1:2.35}]],m.carrying,DT,shift.n+' '+u.id);}
    expect(run.done,shift.n+' '+u.id).toBe(true);at.set(u,{kind:u.kind,at:{x:load.x,z:load.z,yaw:load.yaw},set:true});bad.push(...w.bad);would+=w.would;out+=w.out;if(!turns)expect(w.moves,shift.n+' '+u.id+' in and out').toBeLessThanOrEqual(8);expect(w.quickest,'no jump').toBeLessThan(.115);
   }}
  // `would` counts the times a head that was always out would have been in something. Now that some toilets
  // stand on their marks from the start, the drives give 56 load first and 53 in reverse, and more when looking down
  // both sides: about half the smallest is enough to show that they really do go past things.
  expect(bad).toEqual([]);expect(would,'there was something to keep clear of').toBeGreaterThan(30);expect(out,'and it does go out').toBeGreaterThan(60);
 },120000);
 for(const turns of [false,true])it('forklift tickets: all three yards'+(turns?', looking down both sides':''),()=>{
  const bad:string[]=[];let out=0;
  for(const [name,c] of Object.entries(FORK_COURSES)){
   const solids=[...ticketYard(c),...c.cones.map((q:any,i:number)=>({id:'cone-'+i,x:q[0]??q.x,z:q[1]??q.z,hx:.16,hz:.16,y1:.7}))],still=ticketYard(c),m=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,CASES),w=new HeadWatch(CASES.hx,turns);m.pose.fork=PICK;let load={...c.load,y:0,yaw:0} as any;
   for(const part of ['fetch','out','in','set','park'] as const){const run=new ForkliftAssist(forkSteps(c,part));let t=0;for(;!run.done&&t<150;t+=DT){const r=m.step(run.input(m,load,DT),DT,still,[],load);if(r.stillage)load=r.stillage;w.step(m.pose,[...solids,...m.carrying?[]:[{id:'the cases',x:load.x,z:load.z,hx:CASES.hx,hz:CASES.hz,yaw:load.yaw,y1:CASES.loaded}]],m.carrying,DT,name+' '+part);}expect(run.done,name+' '+part).toBe(true);}
   bad.push(...w.bad);out+=w.out;if(!turns)expect(w.moves,name).toBeLessThanOrEqual(8);
  }
  expect(bad).toEqual([]);expect(out).toBeGreaterThan(10);
 },60000);
 for(const turns of [false,true])it('stadium end: a whole shift among the other machines'+(turns?', looking down both sides':''),()=>{
  const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist(),w=new HeadWatch(j.motion.cargo.hx,turns);let lifts=0,was=false,on=0;
  while(j.s.phase==='work'&&j.s.time<1500){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);if(!j.s.aboard)continue;if(j.motion.carrying&&!was)lifts++;was=j.motion.carrying;if(was)on+=DT;w.step(j.motion.pose,j.nearby(),was,DT,'lift '+lifts+(was?' on':' off'));}
  expect(j.s.phase).toBe('result');expect(lifts).toBeGreaterThan(2);console.log('stadium end',lifts,'lifts',on.toFixed(0),'s carrying, head out',w.out.toFixed(0),'s, moves',w.moves,'nearest',w.nearest.toFixed(2));
  expect(w.bad).toEqual([]);
 },240000);
});
it('a head comes in at once where it does not fit, takes the other side if they did not choose, and does not flick along a row',()=>{
 const l=new LeanOut(),run=(b:any[],s=2)=>{for(let t=0;t<s;t+=DT){l.look(pose(),.55,b,DT);l.step(DT);}return l.lean;},right=block(-1.6,.5),left=block(1.6,.5);
 expect(run([])).toBe(-1);expect(run([right],.5)).toBeCloseTo(0);expect(run([right])).toBe(1);expect(run([]),'and stays there').toBe(1);expect(run([left,right])).toBeCloseTo(0);
 let most=0,t=0,was=l.lean;for(;l.lean<1&&t<4;t+=DT){l.look(pose(),.55,[],DT);l.step(DT);most=Math.max(most,Math.abs(l.lean-was));was=l.lean;}expect(t,'out again without a jump').toBeGreaterThan(LEAN.sure+LEAN.out-.05);expect(most).toBeLessThan(.07);
 l.pick(-1);expect(run([right]),'their own choice is not swapped').toBeCloseTo(0);expect(run([])).toBe(-1);expect(headRoom(pose(),.55,[{...right,y1:1.2}]),'low enough to look over').toEqual({left:true,right:true});
 // Along between two rows, two metres off the middle of each, with the gaps opposite each other or not.
 for(const shift of [0,.9]){const o=new LeanOut(),rows=Array.from({length:12},(_,i)=>[block(-1.75,i*1.8,.6),block(1.75,i*1.8+shift,.6)]).flat();let changes=0,was=o.to;for(let z=-4;z<24;z+=1.4*DT){o.look({...pose(),z},.55,rows,DT);o.step(DT);if(o.to!==was){changes++;was=o.to;}}expect(changes,'in once, out once').toBeLessThanOrEqual(3);expect(Math.abs(o.lean)).toBe(1);}
});
