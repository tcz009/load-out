import {describe,expect,it} from 'vitest';
import {RiserPilot} from '../src/changeover/changeover-assist';
import {SHIFTS,allRisers} from '../src/changeover/changeover-plan';
import {beginShift,riserMiss,solidsNow} from '../src/changeover/changeover-state';
import {RiserMotion,still} from '../src/changeover/riser-motion';
import type {Solid} from '../src/plant/forklift-motion';
import {SlowHand} from './e2e/riser-hand';
/* Pushing a riser with slow eyes and slow hands. */
type Hands={/** seconds between two looks */every:number;/** seconds from the look to the hands */late:number;};
type Fault='wall'|'brakes';
/** The stage as it stands when that riser rolls, and a wall in its way that the pusher does not know of. */
function stage(id:2|3,i:number,fault?:Fault){
 const plan=allRisers(SHIFTS[id-1])[i],s=beginShift({stars:[3,3,3],tips:[0,0,0]},id),n=s.risers[plan.id],from={x:n.x,z:n.z,heading:n.heading};for(const r of allRisers(SHIFTS[id-1]).slice(0,i))Object.assign(s.risers[r.id],{...r.to,step:'done'});n.step='rolling';for(const k of Object.keys(s.items))s.items[k].at='case';
 const seen=solidsNow(s,plan.id),q=plan.route[Math.floor(plan.route.length/2)],solids:readonly Solid[]=fault==='wall'?[...seen,{id:'wall',x:(from.x+q.x)/2,z:(from.z+q.z)/2,hx:2,hz:2,y0:0,y1:2}]:seen;return {plan,from,seen,solids};
}
function push(id:2|3,i:number,h:Hands){
 const {plan,from,seen,solids}=stage(id,i);
 const m=new RiserMotion(still(from.x,from.z,from.heading),plan.body),pilot=new RiserPilot(plan),way:{at:number;o:Parameters<RiserMotion['step']>[1]}[]=[],dt=Math.min(1/20,h.every);let hands:Parameters<RiserMotion['step']>[1]={throttle:0,steer:0,side:0},t=0,due=0,swings=0,side=0;
 while(t<300){
  t+=dt;const inside=riserMiss(plan,m.pose).inside;if(inside&&m.speed<.12)return {t,swings,end:'home'};
  if(t>=due){due=t+h.every;const o=pilot.next(Math.min(.1,h.every),m,seen);if(pilot.lost)return {t,swings,end:'gives up'};way.push({at:t+h.late,o:inside?{throttle:0,steer:0,side:0}:o});}
  while(way.length&&way[0].at<=t)hands=way.shift()!.o;m.step(dt,hands,solids);m.events=[];
  const v=m.pose.vx*Math.cos(m.pose.heading)-m.pose.vz*Math.sin(m.pose.heading),now=Math.abs(v)>.06?Math.sign(v):side;if(now!==side){if(side)swings++;side=now;}
 }
 return {t,swings,end:'never'};
}
/** The same calls in the same order as tests/e2e/band-changeover-player.ts. `per`: seconds for a look and one move. */
function play(id:2|3,i:number,per:number,start:number,fault?:Fault,limit=400){
 let seed=start*7919+13;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;},off=()=>start?rnd()-.5:0,{plan,from,seen,solids}=stage(id,i,fault);
 const m=new RiserMotion(still(from.x+off()*.06,from.z+off()*.06,from.heading+off()*.03),plan.body),eye=new RiserMotion(still(0,0,0),plan.body),hand=new SlowHand(plan),on={throttle:0,steer:0,side:0,creep:false},frame=1/6;let t=0,due=frame,last=0,swings=0,way=0;
 const go=(s:number)=>{const to=t+s;for(;due<=to;due+=frame){for(let k=0;k<2;k++)m.step(frame/2,on,solids,fault==='brakes');m.events=[];const w=Math.abs(m.pose.turn)>.05?Math.sign(m.pose.turn):way;if(way&&w!==way)swings++;way=w;}t=to;},call=()=>go(per/2*(.7+.6*rnd()));
 const letGo=()=>{if(on.throttle||on.steer){call();on.throttle=on.steer=0;}if(on.side){call();on.side=0;}};
 while(t<limit){
  call();for(const k of ['x','z','heading','vx','vz','turn','castor'] as const)eye.pose[k]=Number(m.pose[k].toFixed(3));const o=hand.next(t-last,eye,seen);last=t;if(o.lost)return {t,swings,end:'gives up'};
  if(o.brake){letGo();call();if(m.stopped&&riserMiss(plan,m.pose).inside)return {t,swings,end:'parked'};go(.15);last=t;continue;}
  if(o.rest){letGo();go(.08);last=t;continue;}
  if(on.creep!==!!o.creep){call();on.creep=!!o.creep;}if(on.throttle!==o.throttle||on.steer!==o.steer){call();on.throttle=o.throttle;on.steer=o.steer;}if(on.side!==o.side){call();on.side=o.side;}
  if(o.hold!==undefined){go(o.hold);letGo();last=t;}
 }
 return {t,swings,end:'never'};
}
const ALL=([2,3] as const).flatMap(id=>allRisers(SHIFTS[id-1]).map((r,i)=>({id,i,name:id+' '+r.id})));
describe('Band Changeover: pushing a riser with slow eyes',()=>{
 it.each([.25,.3,.4])('ten pictures a second and hands %s s behind: no weaving, no slower',late=>{for(const {id,i,name} of ALL){const quick=push(id,i,{every:1/60,late:0}),slow=push(id,i,{every:.1,late});expect(slow.end,name).toBe('home');expect(slow.swings,name).toBeLessThanOrEqual(quick.swings);expect(slow.t,name).toBeLessThan(quick.t+3);}});
 /* The play-through on GitHub: 6 pictures a second, and every look, thumb move and key is a call to the page that takes its time. */
 it.each([[.3,60],[.6,75],[.9,100],[1.2,230]])('a test player with %s s to a decision parks every riser, brakes on, inside %s s',(per,most)=>{
  let worst=0;for(const {id,i,name} of ALL)for(let start=0;start<6;start++){const r=play(id,i,per,start);expect(r.end,name+' start '+start).toBe('parked');expect(r.t,name+' start '+start).toBeLessThan(most);expect(r.swings,name+' start '+start).toBeLessThanOrEqual(1);worst=Math.max(worst,r.t);}console.log(per+' s a decision: slowest push '+Math.round(worst)+' s');});
 it('and it does not park a riser that cannot move',()=>{for(const fault of ['wall','brakes'] as const)for(const per of [.5,.9])for(const {id,i,name} of ALL)expect(play(id,i,per,0,fault,60).end,fault+' '+name).not.toBe('parked');});
});
