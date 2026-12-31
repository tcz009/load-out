import {describe,expect,it} from 'vitest';
import {RiserPilot} from '../src/changeover/changeover-assist';
import {SHIFTS,allRisers} from '../src/changeover/changeover-plan';
import {beginShift,riserMiss,solidsNow} from '../src/changeover/changeover-state';
import {RiserMotion,still} from '../src/changeover/riser-motion';
import type {Solid} from '../src/plant/forklift-motion';
import {gentle} from './e2e/band-changeover-player';
/* Pushing a riser with slow eyes and slow hands. */
type Hands={/** seconds between two looks */every:number;/** seconds from the look to the hands */late:number;gentle?:boolean;/** something the pusher does not know of */fault?:'wall'|'brakes'};
function push(id:2|3,i:number,h:Hands){
 const plan=allRisers(SHIFTS[id-1])[i],s=beginShift({stars:[3,3,3],tips:[0,0,0]},id),n=s.risers[plan.id],from={x:n.x,z:n.z,heading:n.heading};for(const r of allRisers(SHIFTS[id-1]).slice(0,i))Object.assign(s.risers[r.id],{...r.to,step:'done'});n.step='rolling';for(const k of Object.keys(s.items))s.items[k].at='case';
 const seen=solidsNow(s,plan.id),q=plan.route[Math.floor(plan.route.length/2)],solids:readonly Solid[]=h.fault==='wall'?[...seen,{id:'wall',x:(from.x+q.x)/2,z:(from.z+q.z)/2,hx:2,hz:2,y0:0,y1:2}]:seen;
 const m=new RiserMotion(still(from.x,from.z,from.heading),plan.body),pilot=new RiserPilot(plan),way:{at:number;o:Parameters<RiserMotion['step']>[1]}[]=[],dt=Math.min(1/20,h.every);let hands:Parameters<RiserMotion['step']>[1]={throttle:0,steer:0,side:0},t=0,due=0,swings=0,side=0;
 while(t<300){
  t+=dt;const inside=riserMiss(plan,m.pose).inside;if(inside&&m.speed<.12)return {t,swings,end:'home'};
  if(t>=due){due=t+h.every;const o=pilot.next(Math.min(.1,h.every),m,seen);if(pilot.lost)return {t,swings,end:'gives up'};way.push({at:t+h.late,o:inside?{throttle:0,steer:0,side:0}:h.gentle?gentle(o,h.every):o});}
  while(way.length&&way[0].at<=t)hands=way.shift()!.o;m.step(dt,hands,solids,h.fault==='brakes');m.events=[];
  const v=m.pose.vx*Math.cos(m.pose.heading)-m.pose.vz*Math.sin(m.pose.heading),now=Math.abs(v)>.06?Math.sign(v):side;if(now!==side){if(side)swings++;side=now;}
 }
 return {t,swings,end:'never'};
}
const ALL=([2,3] as const).flatMap(id=>allRisers(SHIFTS[id-1]).map((r,i)=>({id,i,name:id+' '+r.id})));
describe('Band Changeover: pushing a riser with slow eyes',()=>{
 it.each([.25,.3,.4])('ten pictures a second and hands %s s behind: no weaving, no slower',late=>{for(const {id,i,name} of ALL){const quick=push(id,i,{every:1/60,late:0}),slow=push(id,i,{every:.1,late});expect(slow.end,name).toBe('home');expect(slow.swings,name).toBeLessThanOrEqual(quick.swings);expect(slow.t,name).toBeLessThan(quick.t+3);}});
 it('a look every 0.9 s weaves with full pushes, and goes straight with gentle ones',()=>{const swings=(g:boolean)=>ALL.reduce((n,{id,i})=>n+push(id,i,{every:.9,late:.6,gentle:g}).swings,0);expect(swings(false)).toBeGreaterThan(15);expect(swings(true)).toBe(0);for(const {id,i,name} of ALL)expect(push(id,i,{every:.9,late:.6,gentle:true}).end,name).toBe('home');});
 it('gentle pushes do not get a riser home that cannot move',()=>{for(const fault of ['wall','brakes'] as const)for(const every of [.5,.9])for(const {id,i,name} of ALL)expect(push(id,i,{every,late:.4,gentle:true,fault}).end,fault+' '+name).not.toBe('home');});
});
