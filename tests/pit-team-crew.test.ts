import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {LOGISTICS_JOBS,logisticsStep,newLogisticsState} from '../src/barrier/logistics-plan';
import {BAYS,LAYDOWN,PARK,STORE,delivered,stackY} from '../src/barrier/pit-team-plan';
import {PitTeamShift} from '../src/barrier/pit-team-shift';
import {CrewWalk} from '../src/barrier/section-carry';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {pedestrianClear,pedestrianSegmentClear,pedestrianWall,type PedestrianSolid} from '../src/render/pedestrian-nav';
/** The shift's own crew scripts, run without a screen: real walking, real
 * solids and real stock state. Only drawing and sound are left out. */
const listed=LOGISTICS_JOBS.find(j=>j.id==='pit-stillage')!,
 // The bays this level really builds, a metre apart; the list still holds the old job's.
 job={...listed,slots:listed.slots.map((s,i)=>({...s,x:BAYS[i]}))},all=job.slots.map(s=>s.id),dt=1/40,proto=PitTeamShift.prototype as any;
/** Half a body's width; beside a rubber fence foot, 12 cm high, only the boots count. */
const room=(id:string)=>id==='fence-foot'?.13:.2;
type Leg={from:string;time:number;recoveries:number;off:number};
function site(over:Record<string,unknown>={}){
 const actor=()=>({root:new T.Group(),pose(){}}),parts=()=>new Map(all.map(id=>[id,new T.Group()] as const)),legs:Leg[]=[],issues:string[]=[],said:string[]=[];
 const s:any=Object.create(proto);
 Object.assign(s,{job,state:logisticsStep(job,newLogisticsState(job),{type:'delivery',truck:job.truck}).state,scene:new T.Scene(),dolly:new T.Group(),tin:new T.Group(),carried:Object.assign(new T.Group(),{visible:false}),tool:new T.Group(),stock:all.map(()=>new T.Group()),panels:parts(),pins:parts(),
  fold:{root:new T.Group(),setOpen(){}},crew:{actors:[actor(),actor()]},people:new PedestrianActors(),gait:new CrewWalk(),motion:{pose:{x:PARK.x,z:PARK.z,heading:PARK.yaw}},stillage:{x:LAYDOWN.x,z:LAYDOWN.z,y:0,yaw:LAYDOWN.yaw},
  gateOpen:1,handsFull:false,dt,note:'',noteTime:0,shot:null,cut:false,busy:true,root:{dataset:{}},audio:{playYard(){}},hud(){},stockLine(){},
  act(a:any){const r=logisticsStep(job,s.state,a);if(r.issue)issues.push(r.issue);s.state=r.state;},say(t:string){said.push(t);proto.say.call(s,t);},
  // Every step anybody takes while walking is checked against what is really standing there.
  *crewTo(goals:(T.Vector3|null)[],face:number[]):Generator<void,void,number>{
   const walk=proto.crewTo.call(s,goals,face),men=s.crew.actors.map((a:any)=>a.root.position),leg:Leg={from:men.map((p:any)=>p.x.toFixed(2)+','+p.z.toFixed(2)).join(' / '),time:0,recoveries:0,off:0};walk.next();
   while(true){const step=yield,was=men.map((p:any)=>p.clone()),solids=s.solids(),r=walk.next(step);leg.time+=step;
    men.forEach((p:any,i:number)=>{if(pedestrianSegmentClear(was[i],p,solids))return;if(!pedestrianClear(was[i],solids))leg.recoveries++;else throw new Error('Person '+i+' walked through something at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' after '+leg.time.toFixed(1)+' s');});
    if(r.done){leg.off=Math.max(...goals.map((g,i)=>g?Math.hypot(g.x-men[i].x,g.z-men[i].z):0));legs.push(leg);return;}}
  }},over);
 s.crew.actors.forEach((a:any,i:number)=>a.root.position.copy(proto.rest.call(s,i)));s.syncStock();
 // Bodies, 40 cm across, against everything that stands: also while a section is
 // in their hands, when nobody is walking on the planner's legal paths. Not
 // while they swing the gate: then the leaf is in their hands.
 const near=new Set<string>(),apart={least:9},through=new Map<string,string>(),touch=()=>{const [m,n]=s.crew.actors.map((a:any)=>a.root.position);apart.least=Math.min(apart.least,Math.hypot(m.x-n.x,m.z-n.z));s.crew.actors.forEach((a:any,i:number)=>{const p=a.root.position;if(s.against&&!i)near.add(p.x.toFixed(1));for(const b of s.solids())if(!(s.against&&!i&&all.includes(b.id))&&!through.has(b.id)&&!pedestrianClear(p,[b],room(b.id)))through.set(b.id,'person '+i+' at '+p.x.toFixed(2)+','+p.z.toFixed(2));});};
  // Nobody can hold a section out by one end: off the floor and clear of the stack, there is one person each side of it.
 const held=()=>{const g=s.carried;if(!g.visible)return;const p=g.position,c=Math.cos(g.rotation.y),n=Math.sin(g.rotation.y),d=s.stillage;
  if(p.y<.02||p.y<=stackY(s.stock.filter((m:any)=>m.visible).length)+.03&&Math.hypot(p.x-d.x,p.z-d.z)<1.1)return; // its far edge, .66 back, still 13 cm onto the stack
  s.crew.actors.forEach((a:any,i:number)=>{const dx=a.root.position.x-p.x,dz=a.root.position.z-p.z;if((dx*c-dz*n)*(i?1:-1)<.6)through.set('held by one end','person '+i+' with the section at '+p.x.toFixed(2)+','+p.y.toFixed(2)+','+p.z.toFixed(2));});};
const play=(g:any,limit=400,gate=false)=>{g.next();let t=0;while(t<limit){t+=dt;const done=g.next(dt).done;if(!gate){touch();held();}if(done)return t;}throw new Error('Not finished after '+limit+' s: '+said.at(-1));};
 return {s,legs,issues,said,play,through,apart};
}
const box=(x:number,z:number,r=1):PedestrianSolid[]=>[[x-r,z-r,x+r,z-r],[x+r,z-r,x+r,z+r],[x+r,z+r,x-r,z+r],[x-r,z+r,x-r,z-r]].map(([a,b,c,d],i)=>pedestrianWall('box-'+i,{x:a,z:b},{x:c,z:d}));
describe('Pit Team crew walks',()=>{
 // Everywhere the game accepts the dolly and the parked forklift, not only dead centre.
 const spots:[string,number,number,number,number,number][]=[['centred',0,0,0,0,0],['short',-.7,0,.2,1.2,.5],['long',.7,0,-.2,-1.2,-.5],['left',0,.7,.25,0,1.3],['right',0,-.7,-.25,0,-1.3],['corner',.5,.5,.29,.9,.9],['at the gate',.7,-.2,.28,0,0],['at the gate, other way',.7,.2,-.28,0,0]];
 for(const [name,dx,dz,yaw,fx,fz] of spots)it('build and strike all four sections on legal paths, dolly '+name,()=>{
  const {s,legs,issues,said,play,through,apart}=site(),down={x:LAYDOWN.x+dx,z:LAYDOWN.z+dz,y:0,yaw:LAYDOWN.yaw+yaw};expect(delivered('unload',down,false)).toBe(true);
  s.stillage=down;Object.assign(s.motion.pose,{x:PARK.x+fx,z:PARK.z+fz});
  play(s.pairUp());for(const slot of job.slots){play(s.fit(slot));play(s.bolt(slot));}
  expect(s.state.installed).toEqual(all);
  s.stillage={x:STORE.x,z:STORE.z,y:0,yaw:STORE.yaw};s.act({type:'collect'});play(s.handover(),400,true);expect(s.gateOpen).toBe(0);play(s.swing(true),400,true);s.act({type:'close'});s.act({type:'return-rack'});
  s.stillage=down;s.syncStock();
  for(const slot of [...job.slots].reverse())play(s.strike(slot));
  expect(s.state).toMatchObject({phase:'dispatch',placed:[],installed:[],mistakes:0});expect(s.root.dataset.tin).toBe('stillage');expect(issues).toEqual([]);expect(said).toEqual([]);
  expect(Math.max(...legs.map(l=>l.off))).toBeLessThan(.3);
  expect([...through]).toEqual([]);
  // Nor through each other: going round the back, Terry once passed straight through Jake.
  expect(apart.least).toBeGreaterThan(.45);
 });
 it('someone boxed in stays inside, however long it takes, and says so',()=>{
  let walls=box(0,0);const {s,said}=site({solids:()=>walls}),p=s.crew.actors[0].root.position.set(0,0,0),g=s.crewTo([new T.Vector3(3,0,0),null],[0,0]),before=JSON.stringify(s.state);g.next();
  for(let t=0;t<120;t+=dt)expect(g.next(dt).done).toBeFalsy();
  expect(Math.max(Math.abs(p.x),Math.abs(p.z))).toBeLessThan(.7);expect(said.length).toBeGreaterThan(5);expect(JSON.stringify(s.state)).toBe(before);
  // The way opens: the same walk carries on by itself.
  walls=walls.slice(2);let done=false;for(let t=0;t<20&&!done;t+=dt)done=!!g.next(dt).done;expect(done).toBe(true);expect(p.x).toBeCloseTo(3,1);
 });
 it('a walk to a closed-off spot is never reported as done',()=>{
  // Shut in on every side, or with something standing right on the spot.
  for(const walls of [box(3,0),[{id:'crate',x:3,z:0,halfX:1,halfZ:1}]]){const {s,said}=site({solids:()=>walls});s.crew.actors[0].root.position.set(0,0,0);const g=s.crewTo([new T.Vector3(3,0,0),null],[0,0]);g.next();for(let t=0;t<60;t+=dt)expect(g.next(dt).done).toBeFalsy();expect(said.length).toBeGreaterThan(2);}
 });
 it('a blocked tin carry keeps the tin in hand and the job where it was',()=>{
  const {s,said}=site(),real=proto.solids;
  const g=s.pairUp();g.next();let t=0;while(!s.handsFull&&t<60){t+=dt;g.next(dt);}expect(s.handsFull).toBe(true);
  let held=box(s.crew.actors[1].root.position.x,s.crew.actors[1].root.position.z);s.solids=()=>[...real.call(s),...held];
  for(let u=0;u<60;u+=dt)expect(g.next(dt).done).toBeFalsy();expect(s.root.dataset.tin).toBe('hand');expect(s.state.phase).toBe('pair');expect(said.length).toBeGreaterThan(2);
  const p=s.crew.actors[1].root.position;expect(Math.hypot(p.x-s.tin.position.x,p.z-s.tin.position.z)).toBeLessThan(.5);
  held=[];let done=false;for(let u=0;u<60&&!done;u+=dt)done=!!g.next(dt).done;expect(done).toBe(true);expect(s.root.dataset.tin).toBe('pit');expect(s.state.phase).toBe('build');
 });
 it('the last bolt is counted as soon as it is in, before the pair walk away',()=>{
  const {s,play}=site();play(s.pairUp());for(const slot of job.slots.slice(0,-1)){play(s.fit(slot));play(s.bolt(slot));}const last=job.slots.at(-1)!;play(s.fit(last));
  const real=s.ratchet;let done=false;s.ratchet=function*(...a:any[]){yield* real.apply(s,a);done=true;};s.busy=true;const g=s.bolt(last);g.next();for(let t=0;t<60&&!done;t+=dt)g.next(dt);
  expect(s.state.installed).toEqual(all);expect(s.state.phase).toBe('collect');expect(s.busy).toBe(false);let end=false;for(let t=0;t<60&&!end;t+=dt)end=!!g.next(dt).done;expect(end).toBe(true);s.crew.actors.forEach((a:any,i:number)=>expect(a.root.position.distanceTo(proto.rest.call(s,i))).toBeLessThan(.2));
 });
 it('closing the gate hands the hold on the buttons to the show, so nobody can end it before it starts',()=>{
  const {s}=site();s.scripts=[];s.work=0;let shown=0;s.act=(a:any)=>{if(a.type==='inspect')s.run(s.busyRun((function*():Generator<void,void,number>{for(let t=0;t<3;t+=yield)shown=t;})()));};
  s.busy=false;s.run(s.busyRun(s.handover()));expect(s.busy).toBe(true);let free=0,t=0;
  for(;t<60&&!(shown&&!s.busy);t+=dt){const live=s.scripts;s.scripts=[];s.scripts=[...live.filter((g:any)=>!g.next(dt).done),...s.scripts];if(!s.busy&&s.scripts.length)free++;}
  expect(shown).toBeGreaterThan(2.5);expect(free).toBe(0);expect(s.busy).toBe(false);
 });
});
