import {ForkliftMotion,axle,stillageSolids,type AssistStep,type Solid,type StillagePose} from '../src/plant/forklift-motion';
import {LEG_START,PARK,SITE_SOLIDS,TRUCK,assistPlan,delivered,gateSolid,parked,truckSolids,truckSupport,type Leg} from '../src/barrier/pit-team-plan';
import {PED_CARGO,StationDrive,approachFor,bayFor} from '../src/stadium-exterior/station-drive';
import {exteriorStep,initialExterior} from '../src/stadium-exterior/exterior-plan';
import {BAY,DELIVERY,DIESEL,GAS,SCISSOR,SITE,STAGE,deckPlace,onStage,parkedInBay,parkedOnDeck,planDeliver,planHome,planOff,planOn,type MachineKey} from '../src/site-service/forklift-pair';
import {MACHINES} from '../src/site-service/plant-drop-data';
import {fetchMoves} from './e2e/plant-drop-moves';
import {lorryTerrain} from '../src/site-service/plant-drop-terrain';
import {LET_GO,SteadyDriver,type Held,type Look} from './e2e/forklift-driver';
import {driveSeat,type Player,type Seen} from './e2e/forklift-leg';
import {pitMoves} from './e2e/pit-team-moves';
import * as moves from './e2e/station-moves';
// The browser tests' driver at the frame rates it meets: the game takes the same
// small steps however slow the picture is, and the driver only gets a look, and
// a change of hands, once per picture. `late` pictures pass before it is felt.
export const SLOW=[['a quick computer',1/60,0],['ten pictures a second',.1,0],['three and a half pictures a second',.29,0],['three and a half, each input a picture late',.29,1]] as const;
export type Machine={clock:number;look():Look;frame(h:Held,seconds:number):void};
export function drive(w:Machine,steps:()=>AssistStep[],keys:boolean,frame:number,late:number,done:()=>boolean,limit:number,replan:(d?:SteadyDriver)=>unknown=()=>0,cargo=undefined as typeof PED_CARGO|undefined){
 let d=new SteadyDriver(steps(),keys,cargo),part=replan();const queue:Held[]=Array.from({length:late},()=>LET_GO),end=w.clock+limit;
 while(!done()){
  if(w.clock>end)return false;if(replan(d)!==part){part=replan();d=new SteadyDriver(steps(),keys,cargo).after(d);}
  d.span=frame;d.delay=late*frame;queue.push(d.decide(w.look()));w.frame(queue.shift()!,frame);
 }
 return true;
}
export const small=(seconds:number,step:(dt:number)=>void)=>{for(let left=seconds;left>1e-4;){const dt=Math.min(1/40,left);step(dt);left-=dt;}};
export const seen=(m:ForkliftMotion,s:StillagePose,clock:number):Look=>{const p=m.pose,r=(n:number)=>+n.toFixed(3);return {clock,x:r(p.x),z:r(p.z),heading:r(p.heading),fork:r(p.fork),speed:r(p.speed),wheel:p.steer,carrying:m.carrying,stillage:s};};
/** One Pit Team leg on a model of the yard, with the very loop the browser robot runs. */
export async function leg(name:Leg,keys:boolean,span:number,late:number,start?:readonly[number,number,number]){
 const truck=name==='unload'||name==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[],m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),backed:string[]=[];if(start)Object.assign(m.pose,{x:start[0],z:start[1],heading:start[2],fork:.128});
 let s:StillagePose={...LEG_START[name]},clock=0,bump='';const queue:Held[]=Array.from({length:late},()=>LET_GO);let held:Held=LET_GO;
 const part=()=>m.carrying?'deliver':delivered(name,s,false)?'park':'fetch',out=()=>part()==='park'&&(name==='load'?m.pose.z>3.4:parked(m.pose));
 const eyes=():Seen=>({clock,step:bump,driving:!out(),data:{fork:[m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.speed].map(n=>n.toFixed(3)).join()}});
 const p:Player={span,delay:span*late,look:async()=>{queue.push(held);const h=queue.shift()!;small(span,dt=>{m.bump=null;s=m.step(h,dt,solids,supports,s).stillage!;bump=m.bump??bump;});clock+=span;return eyes();},hold:async h=>{held=h;}};
 try{await driveSeat(p,keys,q=>q.driving?{part:name+' '+part(),at:seen(m,s,clock),plan:from=>pitMoves(name,part(),s,from,m.pose.heading)}:null,()=>'',n=>backed.push(n),400);return {ok:true,clock,backed};}catch(e){return {ok:false,clock,backed,why:String(e)};}
}
const standing=(k:MachineKey)=>{const q=BAY[k],b=MACHINES[k===SCISSOR?'site-scissor-lift':'F25'].box,m=(b.z0+b.z1)/2,s=Math.sin(q.heading),c=Math.cos(q.heading);return {id:'machine',x:q.x+m*s,z:q.z+m*c,hx:b.x,hz:(b.z1-b.z0)/2,yaw:q.heading,y0:0,y1:2.5};};
/** One Plant Drop forklift down the ramps, through its work, or back up on to the deck,
 * among what stands in the yard. At a quick pace looks and inputs come a little unevenly;
 * at a slow one every picture is one full step of the game, as on GitHub. */
export async function plant(k:typeof GAS|typeof DIESEL,way:'off'|'work'|'on',span:number,late:number,jitter=.3){
 const id=k===GAS?'A' as const:'B' as const,other=id==='A'?'B' as const:'A' as const,m=way==='off'?new ForkliftMotion(0,deckPlace(k).z,0):new ForkliftMotion(BAY[k].x,BAY[k].z,BAY[k].heading);let load:StillagePose={...DELIVERY[id]},at='delivery';const backed:string[]=[];
 m.terrain=lorryTerrain(()=>({lorry:{x:0,z:0,heading:0},state:'rampsDeployed'}));m.settle();
 const solids:Solid[]=[...SITE,...(way==='work'?[k===GAS?DIESEL:GAS,SCISSOR]:way==='off'&&k===DIESEL?[GAS]:way==='on'&&k===DIESEL?[GAS]:[]).map(q=>standing(q as MachineKey)),...way==='work'?stillageSolids(k===GAS?DELIVERY[other]:{x:STAGE[other].x,z:STAGE[other].z,y:0,yaw:0}):[]] as Solid[];
 let clock=0,held:Held=LET_GO,bump='',out=false,n=0;const q:{at:number;h:Held}[]=[];const rnd=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};n=7;const parts:string[]=[];
 const leg=()=>way!=='work'?way:m.carrying?'deliver':at==='stage'?'home':'fetch';let felt=LET_GO;
 const p:Player={span,delay:span*late,look:async()=>{const s=span>.25?span:span*(1+jitter*(rnd()*2-1));const d=span>.25?span*Math.max(0,late+(rnd()<jitter/2?1:0)-(rnd()<jitter/2?1:0)):span*late*(1+jitter*(rnd()*2-1));q.push({at:clock+d,h:held});for(let l=s;l>1e-4;){const dt=Math.min(1/40,l);while(q.length&&q[0].at<=clock+1e-6&&(span<=.25||l===s))felt=q.shift()!.h;m.bump=null;const r=m.step(felt,dt,solids,[],way==='work'?load:null);if(r.stillage)load=r.stillage;if(r.event==='drop')at=onStage(id,load)?'stage':'delivery';bump=m.bump??bump;l-=dt;clock+=dt;out||=way==='off'?parkedInBay(k,m.pose):way==='on'?parkedOnDeck(k,m.pose):leg()==='home'&&parkedInBay(k,m.pose);}if(parts.at(-1)?.split(':')[0]!==leg())parts.push(leg()+':'+clock.toFixed(0));return {clock,step:bump,driving:!out,data:{fork:[m.pose.x,m.pose.z,m.pose.heading,m.pose.fork,m.pose.speed].map(v=>v.toFixed(3)).join()}} as Seen;},hold:async h=>{held=h;}};
 try{await driveSeat(p,true,s=>s.driving?{part:k+' '+leg(),at:{clock,x:m.pose.x,z:m.pose.z,heading:m.pose.heading,fork:m.pose.fork,speed:m.pose.speed,wheel:m.pose.steer,carrying:m.carrying,stillage:load},plan:from=>{const l=leg();return l==='off'?planOff(k,from):l==='on'?planOn(k,from):l==='fetch'?fetchMoves(k,from,load):l==='deliver'?planDeliver(id,from):planHome(k,from);}}:null,()=>'',s=>backed.push(s),500);return {ok:true,why:''};}catch(e){return {ok:false,why:parts.join(' ')+' '+String(e)};}
}
