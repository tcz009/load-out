import {describe,expect,it} from 'vitest';
import {ForkliftMotion,axle,type AssistStep,type StillagePose} from '../src/plant/forklift-motion';
import {LEG_START,PARK,SITE_SOLIDS,TRUCK,assistPlan,delivered,gateSolid,parked,truckSolids,truckSupport,type Leg} from '../src/barrier/pit-team-plan';
import {PED_CARGO,StationDrive,approachFor,bayFor} from '../src/stadium-exterior/station-drive';
import {exteriorStep,initialExterior} from '../src/stadium-exterior/exterior-plan';
import {LET_GO,SteadyDriver,type Held,type Look} from './e2e/forklift-driver';
import * as moves from './e2e/station-moves';
// The browser tests' driver at the frame rates it meets: the game takes the same
// small steps however slow the picture is, and the driver only gets a look, and
// a change of hands, once per picture. `late` pictures pass before it is felt.
const SLOW=[['a quick computer',1/60,0],['ten pictures a second',.1,0],['three and a half pictures a second',.29,0],['three and a half, each input a picture late',.29,1]] as const;
type Machine={clock:number;look():Look;frame(h:Held,seconds:number):void};
function drive(w:Machine,steps:()=>AssistStep[],keys:boolean,frame:number,late:number,done:()=>boolean,limit:number,replan:(d?:SteadyDriver)=>unknown=()=>0,cargo=undefined as typeof PED_CARGO|undefined){
 let d=new SteadyDriver(steps(),keys,cargo),part=replan();const queue:Held[]=Array.from({length:late},()=>LET_GO),end=w.clock+limit;
 while(!done()){
  if(w.clock>end)return false;if(replan(d)!==part){part=replan();d=new SteadyDriver(steps(),keys,cargo);}
  d.span=frame;d.delay=late*frame;queue.push(d.decide(w.look()));w.frame(queue.shift()!,frame);
 }
 return true;
}
const small=(seconds:number,step:(dt:number)=>void)=>{for(let left=seconds;left>1e-4;){const dt=Math.min(1/40,left);step(dt);left-=dt;}};
const seen=(m:ForkliftMotion,s:StillagePose,clock:number):Look=>{const p=m.pose,r=(n:number)=>+n.toFixed(3);return {clock,x:r(p.x),z:r(p.z),heading:r(p.heading),fork:r(p.fork),speed:r(p.speed),wheel:p.steer,carrying:m.carrying,stillage:s};};
describe('hand driving on a slow picture',()=>{
 for(const keys of [false,true])for(const [name,frame,late] of SLOW)it('Pit Team legs with the '+(keys?'keys':'stick')+' on '+name,()=>{
  for(const leg of ['unload','collect','bring','load'] as Leg[]){
   const truck=leg==='unload'||leg==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[],m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);let s:StillagePose={...LEG_START[leg]};const hits:string[]=[];
   const w:Machine={clock:0,look:()=>seen(m,s,w.clock),frame:(h,t)=>{small(t,dt=>{m.bump=null;s=m.step(h,dt,solids,supports,s).stillage!;if(m.bump&&Math.abs(m.pose.speed)<.05&&!/stillage|tail-lift/.test(m.bump))hits.push(m.bump);});w.clock+=t;}};
   const part=()=>m.carrying?'deliver':delivered(leg,s,false)?'park':'fetch';
   expect(drive(w,()=>assistPlan(leg,part(),s,axle(m.pose)),keys,frame,late,()=>part()==='park'&&(leg==='load'?m.pose.z>3.4:parked(m.pose)),300,part),leg+' '+JSON.stringify([m.pose,s])).toBe(true);
   expect(hits,leg).toEqual([]);
  }
 },60000);
 for(const [name,frame,late] of SLOW)it('stadium station deliveries on '+name,()=>{
  let s=initialExterior(),st=new StationDrive(s);const m=st.forklift,view=()=>({fork:m.pose,cargo:st.cargo,bay:bayFor(st.activeTag),approach:approachFor(st.activeTag)});
  const w:Machine={clock:0,look:()=>seen(m,st.cargo,w.clock),frame:(h,t)=>{small(t,dt=>{const a=st.step(s,true,h,dt);if(a)s=exteriorStep(s,a).state;});w.clock+=t;}};
  const by=(plan:(v:moves.StationView)=>AssistStep[],keys:boolean,done:()=>boolean)=>expect(drive(w,()=>plan(view()),keys,frame,late,done,120,d=>!!d&&moves.missed(view(),d.step),PED_CARGO),plan.name+' '+JSON.stringify([m.pose,st.cargo,st.issue])).toBe(true),until=(h:Partial<Held>,done:()=>boolean)=>{const end=w.clock+120;while(!done()&&w.clock<end)w.frame({...LET_GO,...h},frame);expect(done(),JSON.stringify([s.transport,st.vehicle(s),st.canDrive(s,true),st.truck,st.localGap,st.board,st.closing,st.issue,w.clock,end])).toBe(true);},still=()=>moves.stopped(view());
  for(let n=0;n<2;n++){
   s=exteriorStep(s,{type:'spot'}).state;until({},()=>st.board>=.999);
   by(moves.collect,true,()=>m.carrying);by(moves.alongYard,true,()=>m.pose.fork>.46&&st.cargo.z>-10.6&&still());by(moves.ontoVan,true,()=>st.loaded);by(moves.clearOfVan,true,()=>!!st.closing||s.transport==='flatbed');
   until({},()=>s.transport==='flatbed');until({throttle:1},()=>s.transport!=='flatbed');if(s.transport==='crossing')s=exteriorStep(s,{type:'hold'}).state;until({throttle:1},()=>st.vehicle(s)==='arena');s=exteriorStep(s,{type:'spot'}).state;until({},()=>st.board>=.999);
   by(moves.collect,true,()=>m.carrying);by(moves.offVan,true,()=>m.pose.fork<.46&&st.cargo.z<4.62&&still());const bay=view().bay,approach=view().approach;by(moves.toStripe,true,()=>st.cargo.z<=approach.z+.05&&still());by(moves.intoBay,false,()=>st.cargo.z<bay.z+.2&&still());
   expect(Math.abs(st.cargo.x-bay.x)).toBeLessThan(.65);expect(Math.abs(st.cargo.z-bay.z)).toBeLessThan(.8);
   until({lift:-1},()=>!m.carrying&&st.cargo.y===0);by(moves.outOfBay,true,()=>!!st.closing||st.done);until({},()=>st.done);
   if(!n){expect(st.startReturn(s)).toBe(true);until({throttle:-1},()=>!st.returning);}
  }
 },60000);
});
