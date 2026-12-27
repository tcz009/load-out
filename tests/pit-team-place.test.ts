import {describe,expect,it} from 'vitest';
import {F25,ForkliftAssist,ForkliftMotion,axle,at,overlaps,type ForkInput,type StillagePose} from '../src/plant/forklift-motion';
import {LEG_START,PARK,SITE_SOLIDS,TRUCK,assistPlan,delivered,gateSolid,truckSolids,truckSupport,type Leg} from '../src/barrier/pit-team-plan';
import {LORRY,clearPlace,lorryStep,readPlace,roadGap,writePlace,type PitPlace} from '../src/barrier/pit-team-place';
const dt=1/40,still:ForkInput={throttle:0,steer:0,lift:0},yard=[...SITE_SOLIDS,...gateSolid(true)];
const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k),m};};
const touches=(m:ForkliftMotion,z:number)=>{const p=m.pose,body={...at(p,0,(F25.rear+F25.tip)/2),hx:F25.half,hz:(F25.tip-F25.rear)/2,yaw:p.heading},mid=z+(TRUCK.sill-TRUCK.nose)/2;return overlaps(body,{x:TRUCK.x,z:mid,hx:TRUCK.half,hz:(TRUCK.sill+TRUCK.nose)/2,yaw:0});};
describe('Pit Team lorry driving off',()=>{
 // The reviewer drove into the road after the lorry had started: it used to go straight through.
 it('never touches a forklift driven out in front of it, at any moment, and leaves once it is clear',()=>{
  let stopped=0;
  for(let start=0;start<4.5;start+=.25)for(const [x,z] of [[-7.4,-13.5],[-7.2,-15.6],[-6.8,-16.3]]){
   const m=new ForkliftMotion(x,z,-Math.PI/2);let lorry:number=TRUCK.z,v=0,held=0;
   for(let t=0;t<16;t+=dt){
    m.step(t>start?{...still,throttle:1}:still,dt,[...yard,...truckSolids(lorry)],[],null);
    const n=lorryStep(lorry,v,roadGap(lorry,m.pose,null),dt);if(n.v<.05&&t>1)held+=dt;lorry=n.z;v=n.v;expect(touches(m,lorry),[start,x,z,t.toFixed(2)].join(' ')).toBe(false);
   }
   if(held<2)continue;stopped++;
   // Out of the way by the nearer side: it carries on by itself, all the way.
   for(let t=0;t<70&&lorry>TRUCK.z-LORRY.run;t+=dt){const free=roadGap(lorry,m.pose,null)===Infinity;m.step({...still,throttle:free?0:Math.floor(t/12)%2?1:-1},dt,[...yard,...truckSolids(lorry)],[],null);const n=lorryStep(lorry,v,roadGap(lorry,m.pose,null),dt);lorry=n.z;v=n.v;expect(touches(m,lorry)).toBe(false);}
   expect(lorry,[start,x,z].join(' ')).toBeLessThanOrEqual(TRUCK.z-LORRY.run);
  }
  expect(stopped).toBeGreaterThan(8);
 });
 it('sees a dolly left in the road, and nothing standing beside it',()=>{
  const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);expect(roadGap(TRUCK.z,m.pose,{...LEG_START.collect})).toBe(Infinity);
  expect(roadGap(TRUCK.z,m.pose,{x:TRUCK.x+.8,z:-15,y:0,yaw:.4})).toBeLessThan(4);expect(roadGap(TRUCK.z,m.pose,{x:TRUCK.x+2.6,z:-15,y:0,yaw:0})).toBe(Infinity);
 });
});
describe('Pit Team yard edge',()=>{
 it('stops plant at the end of the service road in every lane, forwards and backwards',()=>{
  for(let x=-17;x<=-10.4;x+=.6)for(const back of [false,true]){const m=new ForkliftMotion(x,-11,back?0:Math.PI);for(let t=0;t<30;t+=dt)m.step({...still,throttle:back?-1:1},dt,yard,[],null);expect(m.pose.z,x+' '+back).toBeGreaterThan(-18.6);}
 });
});
describe('Pit Team drive picked up again later',()=>{
 const save=(m:ForkliftMotion,s:StillagePose,phase='collect'):PitPlace=>({phase,lorry:'gone',fork:m.save(),stillage:s});
 for(const leg of ['unload','collect','bring','load'] as Leg[])it(leg+': left anywhere on the way, the same drive finishes after coming back',()=>{
  const truck=leg==='unload'||leg==='load',solids=[...yard,...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[],disk=store();let m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),s:StillagePose={...LEG_START[leg]},next=7,returns=0,carried=0;
  for(const part of ['fetch','deliver'] as const){let a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));
   for(let t=0;t<200&&!a.done&&!(part==='fetch'&&m.carrying);t+=dt){
    s=m.step(a.input(m,s,dt),dt,solids,supports,s).stillage!;
    if((next-=dt)<0&&a.step?.kind==='drive'){
     // Close the game here, then come back to a brand new scene.
     next=7;returns++;writePlace('job',save(m,s),disk);const p=readPlace('job','collect',disk)!,was={...m.pose},load=m.carrying;expect(p).not.toBeNull();
     m=new ForkliftMotion(0,0,0);m.restore(p.fork);s=m.carrying?m.carried():p.stillage;if(load)carried++;
     expect(m.carrying).toBe(load);expect(m.pose).toMatchObject({x:was.x,z:was.z,heading:was.heading,fork:was.fork});expect(m.overlap(m.pose,solids,s)).toBeLessThan(.03);
     // Standing still again, the rest of the same route is driven.
     for(let i=0;i<4;i++)s=m.step(still,dt,solids,supports,s).stillage!;
    }
   }}
  expect(returns).toBeGreaterThan(3);expect(carried).toBeGreaterThan(0);expect(delivered(leg,s,m.carrying)).toBe(true);
 });
 it('ignores a place from another part of the job, damaged data and positions outside the yard',()=>{
  const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),s={...LEG_START.collect},disk=store(),read=(edit:(p:PitPlace)=>void)=>{const p=structuredClone(save(m,s));edit(p);writePlace('job',p,disk);return readPlace('job','collect',disk);};
  expect(read(()=>{})).not.toBeNull();expect(readPlace('job','dispatch',disk)).toBeNull();expect(readPlace('other','collect',disk)).toBeNull();
  expect(read(p=>{p.fork.pose.x=-40;})).toBeNull();expect(read(p=>{p.stillage.z=NaN;})).toBeNull();expect(read(p=>{p.fork.pose.fork=9;})).toBeNull();expect(read(p=>{(p as {fork:unknown}).fork=null;})).toBeNull();
  disk.setItem('loadout.pit-team.place.v1.job','{oops');expect(readPlace('job','collect',disk)).toBeNull();
  // It never writes to the shift's own saved progress.
  expect([...disk.m.keys()].every(k=>k.startsWith('loadout.pit-team.place.v1.'))).toBe(true);clearPlace('job',disk);expect(disk.m.size).toBe(0);
 });
});
