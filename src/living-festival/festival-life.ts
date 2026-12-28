/** The living part of the festival: guests leaving litter, cleaners clearing it
 * and VIP cars dropping people off. Pure state, stepped with the simulation. */
import {spare,route,walkFrom,reservedCells,cellKey,random,neighbours,type Cell,type LivingState,type Person} from './simulation';
import {finishManagerJob,type ManagerJob} from './manager';
import {isCleaner} from './cleaning-animation';
import {SACK_MAX,binSack,dropLitter,groundLitter,litterFrom,releaseClaims,sackOf,sweepLitter} from './litter';
import {RIDES,SITE_SPEED,besideRide,makeRoad,rideState,type RidePlan,type Road,type Spot} from './vip-rides';
export type CleanStep={kind:'sweep'|'empty';x:number;z:number};
/** `goals` are the places VIPs end up, one each. `people` only holds those already out of a car. */
export type VipState={road:Road;plans:RidePlan[];goals:Cell[];area:string;/** Which way they stand once there; otherwise a loose group. */facing?:number;people:Person[]};
export const VIP_PEOPLE=RIDES.saloon.guests+RIDES.limo.guests+RIDES.minibus.guests;
const away=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
/** One more piece on the ground, inside a walkable cell so a cleaner can always reach it. */
export function dropNear(s:LivingState,cell:Cell,activity:string,salt:number){
 if(!s.litter)return;
 const chance=random(s.seed+s.ticks*31+salt*977),bin=s.destinations.some(d=>d.kind==='waste'&&away(d.cell,cell)<4),kind=litterFrom(activity,chance,bin);
 if(kind)dropLitter(s.litter,kind,cell.x+(chance%83/83-.5)*.8,cell.z+(chance%71/71-.5)*.8,chance%628/100);
}
/** The attendant keeps going alone. With a manager on shift the lead clears one
 * sack for each radio call, exactly as it is dispatched today. */
export function chooseCleaning(s:LivingState,p:Person,job?:ManagerJob){
 const l=s.litter;if(!l||!isCleaner(p))return false;
 releaseClaims(l,p.id);p.clean=undefined;
 if(s.manager&&p.role==='Cleaning lead'&&!job)return false;
 const load=sackOf(l,p.id).length,busy=reservedCells(s,p),free=groundLitter(l).filter(i=>!i.by),steps=walkFrom(s,p.cell,busy),far=(c:Cell)=>steps.get(cellKey(c))??Infinity;
 const go=(cells:Cell[],clean:CleanStep,target:string,task:string)=>{
  for(const cell of cells){const path=route(s,p.cell,cell,busy);if(path===undefined)continue;
   p.clean=clean;p.path=path;p.progress=0;p.target=target;p.task=task;p.dwell=path.length?0:SWEEP_TICKS;p.managerReached=!path.length;if(!path.length)faceWork(p,job);return true;}
  return false;
 };
 const bins=s.destinations.filter(d=>d.kind==='waste').sort((a,b)=>far(a.cell)-far(b.cell)||away(a.cell,p.cell)-away(b.cell,p.cell));
 const empty=()=>bins.some(d=>go([d.cell,...neighbours(d.cell),...neighbours(d.cell).flatMap(neighbours)].filter(c=>spare(s,c)&&!busy.has(cellKey(c))),{kind:'empty',...(d.at??d.cell)},d.label,'Emptying the litter sack'));
 // Full, passing a bin with a worthwhile load, or a radio call that is running out of time.
 if(load>=SACK_MAX||job&&load&&(load>=6||job.deadline-s.ticks<260)||load>=5&&bins.length&&away(bins[0].cell,p.cell)<4.5)return empty();
 // Nearest on foot, so nobody walks round a barrier for a cup they can see over it.
 // Pieces under someone's feet wait until that person has moved.
 const near=free.map(item=>{
  const c={x:Math.round(item.x),z:Math.round(item.z)},cell=[...neighbours(c),c].filter(n=>steps.has(cellKey(n))&&spare(s,n)&&!busy.has(cellKey(n))&&away(n,item)<=1.5).sort((a,b)=>far(a)-far(b))[0];
  return {item,cell,walk:cell?far(cell):Infinity};
 }).filter(n=>n.cell).sort((a,b)=>a.walk-b.walk||a.item.id-b.item.id)[0];
 if(near&&go([near.cell],{kind:'sweep',x:near.item.x,z:near.item.z},'Dropped litter','Sweeping up litter')){near.item.by=p.id;return true;}
 return load>0&&empty();
}
/** Penned in by people standing still: the nearest one with room behind steps
 * over a cell, and the gap works its way back to the cleaner. */
export function makeWay(s:LivingState,p:Person){
 if(!isCleaner(p))return false;if(s.people.some(o=>o.aside))return true;
 const bin=s.destinations.filter(d=>d.kind==='waste').sort((a,b)=>away(a.cell,p.cell)-away(b.cell,p.cell))[0],busy=reservedCells(s,p);if(!bin)return false;
 const standing=(c:Cell)=>s.people.find(o=>o.kind==='guest'&&!o.path.length&&!o.gatePass&&!o.gateIntent&&!o.departed&&!o.withdrawn&&cellKey(o.cell)===cellKey(c));
 // Whoever is next to the cleaner on the way out, whether or not somebody working blocks the straight line.
 const queue=neighbours(p.cell).sort((a,b)=>away(a,bin.cell)-away(b,bin.cell)),seen=new Set([...queue,p.cell].map(cellKey));
 while(queue.length&&seen.size<120){
  const c=queue.shift()!,who=standing(c);if(!who)continue;
  for(const n of neighbours(c)){const k=cellKey(n);if(seen.has(k)||!spare(s,n))continue;seen.add(k);
   if(!busy.has(k)){who.path=[n];who.progress=0;who.aside=true;return true;}
   queue.push(n);}
 }
 return false;
}
export const SWEEP_TICKS=7;
export function faceWork(p:Person,job?:ManagerJob){if(p.clean)p.heading=Math.atan2(p.clean.x-p.cell.x,p.clean.z-p.cell.z);if(job)job.status='on-site';}
export function finishCleaning(s:LivingState,p:Person,job?:ManagerJob){
 const l=s.litter!,step=p.clean!;p.clean=undefined;p.visits++;
 if(step.kind==='sweep')sweepLitter(l,p.id,p.x,p.z);
 else{binSack(l,p.id);if(job)finishManagerJob(job,s.ticks);}
}
/** Runs every tick after the crew and guests. A guest steps out when the car's
 * own timetable says so, walks off the kerb, then takes a clear route in. */
export function stepVips(s:LivingState){
 const v=s.vip;if(!v)return;const now=s.ticks*.25;let seat=0;
 for(const plan of v.plans){
  const first=seat;seat+=RIDES[plan.kind].guests;const ride=rideState(plan,now);
  for(let i=first;i<first+ride.out;i++){
   if(v.people.some(p=>p.id==='vip-'+i))continue;
   const door=besideRide(ride,RIDES[plan.kind].door),busy=reservedCells(s),goal=v.goals[i%v.goals.length];
   const cell=nearCells(s,door,7).filter(c=>!busy.has(cellKey(c))).sort((a,b)=>away(a,door)*1.2+away(a,goal)*.2-away(b,door)*1.2-away(b,goal)*.2)[0];if(!cell)break;
   v.people.push({id:'vip-'+i,name:'VIP '+(i+1),role:'VIP guest',kind:'guest',x:door.x,z:door.z,heading:Math.atan2(cell.x-door.x,cell.z-door.z),task:'Stepping out of the '+RIDES[plan.kind].name,target:v.area,visits:0,cell,path:[],dwell:0,progress:0,blockedTicks:0,kerb:{x:door.x,z:door.z,start:s.ticks}});
  }
 }
 for(const p of v.people){
  if(p.kerb){
   const span=Math.max(.01,away(p.kerb,p.cell)),t=Math.min(1,(s.ticks-p.kerb.start)*.25*WALK/span);
   p.x=p.kerb.x+(p.cell.x-p.kerb.x)*t;p.z=p.kerb.z+(p.cell.z-p.kerb.z)*t;if(t===1){p.kerb=undefined;p.dwell=1;}continue;
  }
  const n=p.path[0];
  if(n){
   if(p.progress===0&&reservedCells(s,p).has(cellKey(n))){if(++p.blockedTicks>=6){p.path=[];p.blockedTicks=0;p.dwell=2;}continue;}
   p.blockedTicks=0;p.heading=Math.atan2(n.x-p.cell.x,n.z-p.cell.z);p.progress=Math.min(1,p.progress+.25);p.x=p.cell.x+(n.x-p.cell.x)*p.progress;p.z=p.cell.z+(n.z-p.cell.z)*p.progress;
   if(p.progress===1){p.cell=p.path.shift()!;p.progress=0;}
  }else if(p.dwell>0)p.dwell--;
  else if(!p.admitted){
   const goal=v.goals[Number(p.id.slice(4))%v.goals.length];
   if(cellKey(goal)===cellKey(p.cell)){p.admitted=true;p.visits++;p.task='Enjoying the '+v.area;const n=Number(p.id.slice(4));p.heading=v.facing===undefined?s.seed%7+n*1.9:v.facing+Math.sin(n*2.3)*.7;continue;}
   const path=route(s,p.cell,goal,reservedCells(s,p));if(path?.length){p.path=path;p.task='Walking in to the '+v.area;}else p.dwell=4;
  }
 }
}
export const WALK=1;
function nearCells(s:LivingState,at:Spot,reach:number){const out:Cell[]=[];for(let x=Math.ceil(at.x-reach);x<=at.x+reach;x++)for(let z=Math.ceil(at.z-reach);z<=at.z+reach;z++)if(spare(s,{x,z})&&Math.hypot(x-at.x,z-at.z)<=reach)out.push({x,z});return out;}
/** The Creative park already has a service lane along each end, just outside the
 * walkable field. Cars use whichever end gives VIPs the shorter clear walk. */
export function parkVips(s:LivingState,width:number,length:number,show:Cell):VipState|undefined{
 const goals:Cell[]=[];for(const side of [-1,1])for(let i=0;i<Math.ceil(VIP_PEOPLE/2);i++){const c={x:show.x+side*(5+i%3*2),z:show.z+1+Math.floor(i/3)*2};const near=nearCells(s,c,4).filter(n=>!goals.some(g=>cellKey(g)===cellKey(n))).sort((a,b)=>away(a,c)-away(b,c))[0];if(near)goals.push(near);}
 if(goals.length<VIP_PEOPLE)return;
 let best:{end:number;walk:number}|undefined;
 for(const end of [-1,1]){const kerb=nearCells(s,{x:0,z:end*(length/2+.7)},7).sort((a,b)=>away(a,{x:0,z:end*length/2})-away(b,{x:0,z:end*length/2}))[0],path=kerb&&route(s,kerb,goals[0]);if(path&&(!best||path.length<best.walk))best={end,walk:path.length};}
 if(!best)return;
 const z=best.end*(length/2+2.2),far=width/2+PARK_RUN,road=makeRoad([{x:-best.end*far,z},{x:best.end*far,z}]),stop=far;
 return {road,goals,area:'show',people:[],plans:[{kind:'saloon',at:10,road,stop},{kind:'limo',at:70,road,stop},{kind:'minibus',at:135,road,stop}]};
}
/** How far past the park the cars come from and go to. */
export const PARK_RUN=27;
export {SITE_SPEED};
