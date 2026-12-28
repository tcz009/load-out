import {describe,expect,it} from 'vitest';
import {ForkliftMotion,axle,type AssistStep,type StillagePose} from '../src/plant/forklift-motion';
import {LEG_START,PARK,SITE_SOLIDS,TRUCK,assistPlan,delivered,gateSolid,parked,truckSolids,truckSupport,type Leg} from '../src/barrier/pit-team-plan';
import {PED_CARGO,StationDrive,approachFor,bayFor} from '../src/stadium-exterior/station-drive';
import {exteriorStep,initialExterior} from '../src/stadium-exterior/exterior-plan';
import {BAY,SITE,deckGap,deckPlace,parkedInBay,parkedOnDeck,planOff,planOn} from '../src/site-service/forklift-pair';
import {lorryTerrain} from '../src/site-service/plant-drop-terrain';
import {LET_GO,SteadyDriver,type Held,type Look} from './e2e/forklift-driver';
import {driveSeat,type Player,type Seen} from './e2e/forklift-leg';
import {pitMoves} from './e2e/pit-team-moves';
import * as moves from './e2e/station-moves';
// The browser tests' driver at the frame rates it meets: the game takes the same
// small steps however slow the picture is, and the driver only gets a look, and
// a change of hands, once per picture. `late` pictures pass before it is felt.
const SLOW=[['a quick computer',1/60,0],['ten pictures a second',.1,0],['three and a half pictures a second',.29,0],['three and a half, each input a picture late',.29,1]] as const;
type Machine={clock:number;look():Look;frame(h:Held,seconds:number):void};
function drive(w:Machine,steps:()=>AssistStep[],keys:boolean,frame:number,late:number,done:()=>boolean,limit:number,replan:(d?:SteadyDriver)=>unknown=()=>0,cargo=undefined as typeof PED_CARGO|undefined){
 let d=new SteadyDriver(steps(),keys,cargo),part=replan();const queue:Held[]=Array.from({length:late},()=>LET_GO),end=w.clock+limit;
 while(!done()){
  if(w.clock>end)return false;if(replan(d)!==part){part=replan();d=new SteadyDriver(steps(),keys,cargo).after(d);}
  d.span=frame;d.delay=late*frame;queue.push(d.decide(w.look()));w.frame(queue.shift()!,frame);
 }
 return true;
}
const small=(seconds:number,step:(dt:number)=>void)=>{for(let left=seconds;left>1e-4;){const dt=Math.min(1/40,left);step(dt);left-=dt;}};
const seen=(m:ForkliftMotion,s:StillagePose,clock:number):Look=>{const p=m.pose,r=(n:number)=>+n.toFixed(3);return {clock,x:r(p.x),z:r(p.z),heading:r(p.heading),fork:r(p.fork),speed:r(p.speed),wheel:p.steer,carrying:m.carrying,stillage:s};};
/** One Pit Team leg on a model of the yard, with the very loop the browser robot runs. */
async function leg(name:Leg,keys:boolean,span:number,late:number,start?:readonly[number,number,number]){
 const truck=name==='unload'||name==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[],m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),backed:string[]=[];if(start)Object.assign(m.pose,{x:start[0],z:start[1],heading:start[2],fork:.128});
 let s:StillagePose={...LEG_START[name]},clock=0,bump='';const queue:Held[]=Array.from({length:late},()=>LET_GO);let held:Held=LET_GO;
 const part=()=>m.carrying?'deliver':delivered(name,s,false)?'park':'fetch',out=()=>part()==='park'&&(name==='load'?m.pose.z>3.4:parked(m.pose));
 const eyes=():Seen=>({clock,step:bump,driving:!out(),data:{fork:[m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.speed].map(n=>n.toFixed(3)).join()}});
 const p:Player={span,delay:span*late,look:async()=>{queue.push(held);const h=queue.shift()!;small(span,dt=>{m.bump=null;s=m.step(h,dt,solids,supports,s).stillage!;bump=m.bump??bump;});clock+=span;return eyes();},hold:async h=>{held=h;}};
 try{await driveSeat(p,keys,q=>q.driving?{part:name+' '+part(),at:seen(m,s,clock),plan:from=>pitMoves(name,part(),s,from,m.pose.heading)}:null,()=>'',n=>backed.push(n),400);return {ok:true,clock,backed};}catch(e){return {ok:false,clock,backed,why:String(e)};}
}
/** One Plant Drop forklift down the low-loader's ramps, or back up them, in the same way. */
async function ramp(k:'lower-3'|'lower-2',way:'off'|'on',keys:boolean,span:number,late:number){
 const m=way==='off'?new ForkliftMotion(0,deckPlace(k).z,0):new ForkliftMotion(BAY[k].x,BAY[k].z,BAY[k].heading),load={x:-6,z:-35.5,y:0,yaw:0},backed:string[]=[];
 m.terrain=lorryTerrain(()=>({lorry:{x:0,z:0,heading:0},state:'rampsDeployed'}));m.settle();let clock=0,held:Held=LET_GO,bump='';const queue:Held[]=Array.from({length:late},()=>LET_GO);
 const done=()=>way==='off'?parkedInBay(k,m.pose):parkedOnDeck(k,m.pose);let out=false;
 const p:Player={span,delay:span*late,look:async()=>{queue.push(held);const h=queue.shift()!;for(let l=span;l>1e-4;){const dt=Math.min(1/40,l);m.bump=null;m.step(h,dt,SITE,[],null);bump=m.bump??bump;l-=dt;out||=done();}clock+=span;return {clock,step:bump,driving:!out,data:{fork:[m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.speed].map(n=>n.toFixed(3)).join()}} as Seen;},hold:async h=>{held=h;}};
 try{await driveSeat(p,keys,q=>q.driving?{part:k+' '+way,at:{clock,x:m.pose.x,z:m.pose.z,heading:m.pose.heading,fork:m.pose.fork,speed:m.pose.speed,wheel:m.pose.steer,carrying:false,stillage:load},plan:from=>way==='off'?planOff(k,from):planOn(k,from)}:null,()=>'',n=>backed.push(n),300);return {ok:true,clock,backed,why:''};}catch(e){return {ok:false,clock,backed,why:String(e).slice(0,260)+JSON.stringify(deckGap(k,m.pose))};}
}
describe('hand driving on a slow picture',()=>{
 // Every pace between: a driver that is fine at 60, 10 and 3 pictures a second once
 // stuck fast on GitHub at seven, with the forks 4 cm short of travel height.
 for(const keys of [false,true])for(const [name,frames] of [['quick',[1/60,.07]],['middling',[.11,.135,.17]],['slow',[.2,.29]]] as const)it('Pit Team legs with the '+(keys?'keys':'stick')+' at every '+name+' pace, inputs felt at once or a picture late',async()=>{
  for(const span of frames)for(const late of [0,1])for(const l of ['unload','collect','bring','load'] as Leg[]){const r=await leg(l,keys,span,late);expect(r.ok,[l,span,late,r.why].join(' ')).toBe(true);expect(r.backed.length,[l,span,late,...r.backed].join(' ')).toBeLessThan(keys?2:1);}
 },120000);
 it('Pit Team keys from a crooked start in front of the dolly, at any pace',async()=>{
  for(const span of [1/60,.034,.07,.135,.2,.29])for(const late of [0,1])for(const at of [[-8.72,5.069,1.493],[-8.601,4.965,1.998],[-12.5,4.7,1.5]] as const){const r=await leg('collect',true,span,late,at);expect(r.ok,[span,late,at,r.why].join(' ')).toBe(true);}
 },120000);
 it('Plant Drop keys down the ramps to the bay and back up on to the deck, within 10 cm, at any pace',async()=>{
  for(const span of [1/60,.034,.07,.135,.2,.29])for(const late of [0,1])for(const k of ['lower-3','lower-2'] as const)for(const way of ['off','on'] as const){const r=await ramp(k,way,true,span,late);expect(r.ok,[k,way,span,late,r.why].join(' ')).toBe(true);}
 },120000);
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
