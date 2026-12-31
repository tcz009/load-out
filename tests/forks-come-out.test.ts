import {expect,it} from 'vitest';
import {F25,ForkliftMotion,forward,wrapAngle,type ForkInput,type Solid,type StillagePose} from '../src/plant/forklift-motion';
import {SITE_SOLIDS,STORE,gateSolid} from '../src/barrier/pit-team-plan';
import {SteelDrive} from '../src/barrier/steelshield-drive';
import {MatJob,freshSave} from '../src/flooring/mat-job';
import {RestockYard} from '../src/site-service/restock-yard';
import {CASES,FORK_COURSES,yardSolids as ticketSolids} from '../src/plant/ticket-plan';
import {LOADS as WC} from '../src/toilets/toilet-load';
import {SHIFTS} from '../src/toilets/toilet-plan';
import {yardSolids as toiletSolids} from '../src/toilets/toilet-run';
import {StationDrive} from '../src/stadium-exterior/station-drive';
import {initialExterior} from '../src/stadium-exterior/exterior-plan';
import {SITE as DROP_SITE,newPair} from '../src/site-service/forklift-pair';
/* Forks part of the way into a load, however they went in, full stick back and the wheel over: turned, they press on
 * the side of it, and the machine stood there for as long as anybody liked. Straight back was free all the time. */
export type Rig={m:ForkliftMotion;load:()=>StillagePose;step:(i:ForkInput,dt:number)=>void};
type Any=any; // eslint-disable-line @typescript-eslint/no-explicit-any
const plain=(m:ForkliftMotion,at:StillagePose,solids:readonly Solid[]):Rig=>{let s={...at};return {m,load:()=>s,step:(i,dt)=>{s=m.step(i,dt,solids,[],s).stillage??s;}};};
/** The job's own machine, load and walls. Pit Team, ticket, Toilets and Plant Drop need a page to run, so theirs are put together from the same parts. */
export const JOBS:Record<string,()=>Rig>={
 'Pit Team':()=>plain(new ForkliftMotion(0,0,0),{x:STORE.x,z:STORE.z,y:0,yaw:STORE.yaw},[...SITE_SOLIDS,...gateSolid(true)]),
 Steelshield:()=>{const d=new SteelDrive('load'),i=d.target!;return {m:d.motion,load:()=>d.boxes[i].at,step:(q,dt)=>{d.step(q,dt,[]);}};},
 Flooring:()=>{const j=new MatJob({...freshSave(),phase:'work'}) as Any,l=j.s.loads.at(-1);return {m:j.motion,load:()=>l,step:(i,dt)=>j.drive(dt,i)};},
 Restock:()=>{const y=new RestockYard();y.offer(0);y.cargo={x:0,z:7,y:0,yaw:Math.PI};return {m:y.motion,load:()=>y.cargo!,step:(i,dt)=>{y.step(i,dt);}};},
 'Forklift ticket':()=>{const c=FORK_COURSES.practice;return plain(new ForkliftMotion(0,0,0,CASES),{...c.load,y:0,yaw:0},ticketSolids(c));},
 ...Object.fromEntries((['wc','access','urinal'] as const).map(k=>['Toilets, '+k,()=>{const all=SHIFTS.flatMap(s=>s.units.map(u=>({u,s}))),{u,s}=all.find(o=>o.u.kind===k)!;return plain(new ForkliftMotion(0,0,0,WC[k]),{x:u.stock.x,z:u.stock.z,y:0,yaw:u.stock.yaw},toiletSolids(s.units.filter(o=>o!==u).map(o=>({kind:o.kind,at:{...o.stock,y:0},set:false}))));}])),
 Station:()=>{const r=new StationDrive(initialExterior()) as Any;return {m:r.forklift,load:()=>r.cargo,step:(i,dt)=>{r.forklift.step(i,dt,r.solids(),[r.deck()],r.cargo);}};},
 'Plant Drop':()=>plain(new ForkliftMotion(0,0,0),{...newPair().loads[0].pose},DROP_SITE),
};
const FPS=[20,40,60];
/** In by hand, crooked or beside the channels, till it is as far in as asked or against something; then back with the wheel over. */
export function tries(make:()=>Rig){
 const out={states:0,tried:0,jammed:[] as string[],/** by something else: the tail would swing into it */others:0,/** straight back is not free either */shut:0};let n=0;
 for(const turn of [0,Math.PI])for(const across of [0,-.1,.1,-.26,.26])for(const off of [0,-.05,.05,-.15,.15,-.3,.3])for(const secs of [.6,1,2]){
  const r=make(),{m}=r,s=r.load(),h=wrapAngle(s.yaw+turn),f=forward(h),along=m.tip+m.cargo.hz+.35,dt=1/FPS[n++%3];
  Object.assign(m.pose,{x:s.x-f.x*along+f.z*across,z:s.z-f.z*along-f.x*across,heading:wrapAngle(h+off),fork:Math.max(F25.minTop,s.y+m.cargo.slab-.012),speed:0,steer:0,shift:0});
  const go=(i:Partial<ForkInput>,t:number)=>{for(let q=0;q<t;q+=dt)r.step({throttle:0,steer:0,lift:0,...i},dt);};
  const x0=m.pose.x,z0=m.pose.z;go({throttle:.5},.1);if(Math.hypot(m.pose.x-x0,m.pose.z-z0)<.001)continue;/* something else stands there */go({throttle:.5},secs);go({},.4);
  if(m.carrying||m.entry(r.load()).inserted<.03)continue;out.states++;const from=m.save();
  let alone=false;const real=m.step.bind(m);m.step=(i,d,solids,decks,load)=>real(i,d,alone?[]:solids,decks,load);
  const gets=(steer:number)=>{m.restore(from);const {x,z}=m.pose;go({throttle:-1,steer},2.5);return Math.hypot(m.pose.x-x,m.pose.z-z);};
  if(gets(0)<1){out.shut++;continue;}for(const steer of [-1,-.5,.5,1]){out.tried++;const d=gets(steer);if(d>=.6)continue;/* with nothing else there it would come: then it is not the load that holds it */alone=true;const own=gets(steer)<.6;alone=false;if(!own)out.others++;else out.jammed.push([across,off,secs,steer,Math.round(1/dt)].join()+': '+d.toFixed(2)+' m');}
 }
 return out;
}
it.each(Object.keys(JOBS))('%s: with the wheel over, full back always brings the forks out',k=>{const o=tries(JOBS[k]);expect(o.states).toBeGreaterThan(20);expect(o.jammed).toEqual([]);},60000);

const BACK:ForkInput={throttle:-1,steer:1,lift:0};
/** Part of the way in and against the side of it: the first of a few crooked ways in that gets there. */
const stuck=()=>{for(const off of [.15,.2,.3])for(const x of [0,-.1,.1,-.26,.26]){const m=new ForkliftMotion(0,0,0);let s:StillagePose={x:0,z:0,y:0,yaw:0};Object.assign(m.pose,{x,z:-(m.tip+m.cargo.hz+.35),heading:off,fork:Math.max(F25.minTop,m.cargo.slab-.012)});
 for(let i=0;i<100;i++)s=m.step({throttle:i<80?.5:0,steer:0,lift:0},1/40,[],[],s).stillage!;if(m.entry(s).inserted>.1&&!m.carrying)return {m,s};}throw Error('none gets in');};
it('comes straight out only as far as there is room behind: a wall or a person stops it',()=>{for(const id of ['wall','person']){const {m,s}=stuck(),p=m.pose,h=p.heading,x=p.x,z=p.z,f=forward(h),d=-m.chassis.rear+.4+.3,behind:Solid={id,x:x-f.x*d,z:z-f.z*d,hx:id==='wall'?3:.3,hz:.3,yaw:h};
 expect(m.overlap(p,[behind],null)).toBe(0);for(let i=0;i<120;i++)m.step(BACK,1/40,[behind],[],s);const went=Math.hypot(p.x-x,p.z-z);expect(went).toBeGreaterThan(.2);expect(went).toBeLessThan(.45);expect(m.overlap(p,[behind],null)).toBeLessThan(1e-5);expect(m.bump).toBe(id);}});
it('does nothing for anybody going forwards',()=>{const {m,s}=stuck(),was={...m.pose};for(let i=0;i<80;i++)m.step({throttle:1,steer:0,lift:0},1/40,[],[],s);expect(m.bump).toContain('stillage');expect(Math.hypot(m.pose.x-was.x,m.pose.z-was.z)).toBeLessThan(.02);});
