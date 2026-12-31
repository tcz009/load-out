/** Deterministic, save-friendly event-management simulation. All rates are game credits
 * and compressed game time, not real staffing estimates or construction instructions. */
import {pitVariant,validKitAngle} from '../barrier/pit-placement';
import {CREATIVE_BY_ID,layoutBounds,itemPartCount,itemPrice,itemFootprint,itemQuantity,type CreativeItem} from './creative-plan';

export const CREW_DEPARTMENTS=['barriers','flooring','seating','rigging','production','power','site','exhibition'] as const;
export type CrewDept=typeof CREW_DEPARTMENTS[number];
export type Speed=0|1|2|4;
export type DeliveryService='standard'|'rush';
export type LogisticsPhase='queued'|'en-route'|'unloading'|'staged'|'installing'|'departing'|'complete';
export type LogisticsJob={
 key:number;item:CreativeItem;dept:CrewDept;phase:LogisticsPhase;
 /** Fractional progress in the current phase, not total percentage. */
 progress:number;total:number;delivered:number;installed:number;wages:number;
 dependsOn:number[];service:DeliveryService;
};
export type LogisticsState={jobs:LogisticsJob[];crew:Record<CrewDept,number>;speed:Speed;wagesPaid:number;rushFeesPaid:number;time:number};
/** Wage rate per person per simulated second. Actual cost is charged once on completion. */
export const CREW_RATES:Record<CrewDept,number>={barriers:1,flooring:1,seating:1,rigging:2,production:2,power:2,site:1,exhibition:2};
export function newLogistics():LogisticsState{return {jobs:[],crew:{barriers:2,flooring:2,seating:2,rigging:2,production:2,power:2,site:2,exhibition:2},speed:1,wagesPaid:0,rushFeesPaid:0,time:0};}
const phases:LogisticsPhase[]=['queued','en-route','unloading','staged','installing','departing','complete'];
const clamp=(value:unknown,min:number,max:number,fallback=min)=>typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
function crewFor(item:CreativeItem):CrewDept{
 const id=item.assetId,a=CREATIVE_BY_ID[id],group=a?.group??'';if(a?.hang)return 'rigging';
 if(id==='set-pit'||pitVariant(id)||/barrier|fence|chapter-8|^met-|steelshield/.test(id))return 'barriers';
 if(/flooring|trackway|carpet/.test(id))return 'flooring';
 if(id==='set-seats'||/seating|chair/.test(id))return 'seating';
 if(id==='set-power'||id==='set-indoor-power'||/generator|distro|^power-|feeder|cable.ramp/.test(id))return 'power';
 if(id==='set-expo'||id==='set-expo-drape'||id==='set-expo-island'||/expo-shell|expo-fascia|expo-counter|expo-brochure/.test(id))return 'exhibition';
 if(id==='set-headline'||id==='set-arena'||id==='set-lounge'||/truss|deck|festival-(standard|ledger|diagonal|ballast|base-jack|tower|roof|square-node)|marquee/.test(id))return 'rigging';
 if(id==='set-production'||id==='set-pa-screens'||id==='set-backline'||a?.tags.some(t=>['audio','lighting','screen','backline'].includes(t))||/audio|lighting|rigging|signals/.test(group))return 'production';
 return 'site';
}
const durationUnload=(total:number)=>5+Math.sqrt(total)*.55;
const durationInstall=(total:number,count:number)=>count>0?(1.8+total*.34)/(1+(count-1)*.52):Infinity;
// Compressed game-time and simulated supplier prices only.
const durationDrive=(service:DeliveryService)=>service==='rush'?1:3;
export const rushDeliveryFee=(item:CreativeItem)=>Math.max(25,Math.ceil(itemPrice(item)*.25));
const durationDepart=2;
export const MAX_ACTIVE_DELIVERIES=3;
const transportPhases=new Set<LogisticsPhase>(['en-route','unloading','departing']);
function duration(state:LogisticsState,j:LogisticsJob){
 switch(j.phase){
 case 'en-route':return durationDrive(j.service);
 case 'unloading':return durationUnload(j.total);
 case 'installing':return durationInstall(j.total,state.crew[j.dept]);
 case 'departing':return durationDepart;
 default:return Infinity;
 }
}
const unfinished=(j:LogisticsJob)=>j.phase!=='complete';
// The same job may be stepped once or split across thousands of frames. Do not
// let floating-point residue at an exact integer credit change the receipt.
const wageCredits=(amount:number)=>Math.max(0,Math.ceil(amount-1e-8));
export function plannedItems(state:LogisticsState):CreativeItem[]{return state.jobs.map(j=>j.item);}
export function estimatedWages(state:LogisticsState,item:CreativeItem):number{
 const dept=crewFor(item),count=state.crew[dept]||1;
 return wageCredits(count*CREW_RATES[dept]*durationInstall(itemPartCount(item),count));
}
export function reservedWages(state:LogisticsState):number{
 return state.jobs.reduce((sum,j)=>{
 const count=state.crew[j.dept]||1;
 const remaining=j.installed===j.total?0:j.phase==='installing'?1-j.progress:1;
 return sum+wageCredits(j.wages+remaining*count*CREW_RATES[j.dept]*durationInstall(j.total,count));
 },0);
}
export const reservedRushFees=(state:LogisticsState)=>state.jobs.reduce((sum,j)=>sum+(j.service==='rush'?rushDeliveryFee(j.item):0),0);
export const deliveryCost=(state:LogisticsState)=>state.rushFeesPaid+reservedRushFees(state);
export function quote(state:LogisticsState,item:CreativeItem,service:DeliveryService='standard'){
 const dept=crewFor(item),pieces=itemPartCount(item),hire=itemPrice(item),wages=estimatedWages(state,item);
 const delivery=service==='rush'?rushDeliveryFee(item):0;
 return {hire,wages,delivery,total:hire+wages+delivery,seconds:durationDrive(service)+durationUnload(pieces)+durationInstall(pieces,state.crew[dept])+durationDepart,dept,pieces};
}
/** Projected simulated seconds to completion, including crew and bay contention.
 * Cache one forecast per state snapshot so rendering many queue rows does not rerun
 * the scheduler per row. A paused simulation retains its ETA; zero staff can block
 * the whole queue if all parking bays are occupied. */
const etaCache=new WeakMap<LogisticsState,{signature:string;times:Map<number,number>}>();
export function jobEta(state:LogisticsState,j:LogisticsJob):number{
 if(j.phase==='complete')return 0;
 const signature=[state.time,...CREW_DEPARTMENTS.map(d=>state.crew[d]),...state.jobs.map(k=>k.key+':'+k.phase+':'+k.progress+':'+k.service)].join('|');
 let cached=etaCache.get(state);
 if(!cached||cached.signature!==signature){
  const sim:LogisticsState={...state,speed:1,crew:{...state.crew},jobs:state.jobs.map(k=>({...k}))};
  const times=new Map<number,number>();
  for(let i=0;i<sim.jobs.length*8+1;i++){
   schedule(sim);
   for(const k of sim.jobs)if(k.phase==='complete'&&!times.has(k.key))times.set(k.key,sim.time-state.time);
   const durations=sim.jobs.filter(k=>transportPhases.has(k.phase)||(k.phase==='installing'&&k.installed<k.total&&sim.crew[k.dept]>0)).map(k=>Math.max(1e-7,(1-k.progress)*duration(sim,k)));
   if(!durations.length)break;
   advanceLogistics(sim,Math.min(...durations));
  }
  cached={signature,times};etaCache.set(state,cached);
 }
 return cached.times.get(j.key)??Infinity;
}
function validItem(i:unknown):i is CreativeItem{
 if(!i||typeof i!=='object')return false;
 const v=i as CreativeItem;
 return !!CREATIVE_BY_ID[v.assetId]&&Number.isSafeInteger(v.key)&&[v.x,v.z,v.angle,v.height].every(Number.isFinite)&&validKitAngle(v.assetId,v.angle)&&v.height>=0&&v.height<=12;
}
function overlaps(a:CreativeItem,b:CreativeItem){
 const x=layoutBounds(a),y=layoutBounds(b);
 return x.left<y.right&&x.right>y.left&&x.near<y.far&&x.far>y.near;
}
function isStage(item:CreativeItem){return CREATIVE_BY_ID[item.assetId]?.tags.includes('stage');}
/** Jobs rely only on actual pending orders. Previously installed items need not wait. */
export function queueOrder(state:LogisticsState,item:CreativeItem,completedItems:CreativeItem[]=[],service:DeliveryService='standard'):LogisticsState{
 if(!validItem(item)||state.jobs.length>=140||state.jobs.some(j=>j.key===item.key)||completedItems.some(i=>i.key===item.key))return state;
 const clean={...item,...(item.quantity===undefined?{}:{quantity:itemQuantity(item)})};
 const dept=crewFor(clean);
 const dependsOn=state.jobs.filter(j=>unfinished(j)&&overlaps(j.item,clean)&&(
 ((dept==='rigging'||dept==='exhibition')&&j.dept==='flooring')||
 ((clean.assetId==='set-production'||clean.assetId==='set-pa-screens'||clean.assetId==='set-backline'||CREATIVE_BY_ID[clean.assetId]?.hang)&&isStage(j.item))||
 (dept==='seating'&&j.dept==='flooring')
 )).map(j=>j.key);
 state.jobs.push({key:clean.key,item:clean,dept,phase:'queued',progress:0,total:itemPartCount(clean),delivered:0,installed:0,wages:0,dependsOn,service:service==='rush'?'rush':'standard'});
 return state;
}
/** Change service only while waiting for the truck. Caller checks the event budget. */
export function rushQueuedOrder(state:LogisticsState,key:number):boolean{
 const job=state.jobs.find(j=>j.key===key&&j.phase==='queued'&&j.service==='standard');
 if(!job)return false;job.service='rush';return true;
}
/** Only untouched orders can be cancelled. Prevent orphaned dependent orders. */
export function cancelOrder(state:LogisticsState,key:number):LogisticsState{
 if(state.jobs.some(j=>j.key===key&&j.phase==='queued')&&!state.jobs.some(j=>unfinished(j)&&j.dependsOn.includes(key)))state.jobs=state.jobs.filter(j=>j.key!==key);
 return state;
}
export function completeOrder(state:LogisticsState,key:number):LogisticsState{
 const job=state.jobs.find(j=>j.key===key&&j.phase==='complete');
 if(job){
  state.wagesPaid+=wageCredits(job.wages);
  if(job.service==='rush')state.rushFeesPaid+=rushDeliveryFee(job.item);
  state.jobs=state.jobs.filter(j=>j.key!==key);
  // A fulfilled dependency cannot be reactivated if a removed kit's key is reused.
  for(const pending of state.jobs)pending.dependsOn=pending.dependsOn.filter(dep=>dep!==key);
 }
 return state;
}
export function setCrew(state:LogisticsState,dept:CrewDept,count:number):LogisticsState{
 if(CREW_DEPARTMENTS.includes(dept))state.crew[dept]=Math.round(clamp(count,0,8,state.crew[dept]));
 return state;
}
export function setSpeed(state:LogisticsState,speed:Speed):LogisticsState{
 if([0,1,2,4].includes(speed))state.speed=speed;return state;
}
function ready(state:LogisticsState,j:LogisticsJob){return j.dependsOn.every(key=>!state.jobs.some(k=>k.key===key&&k.installed<k.total));}
function schedule(state:LogisticsState){
 if(!state.jobs.some(j=>transportPhases.has(j.phase))){
  const depart=state.jobs.find(j=>j.phase==='installing'&&j.installed===j.total);
  const occupied=state.jobs.filter(j=>j.phase!=='queued'&&j.phase!=='complete').length;
  // Expedite only ready jobs: jumping a dependency can fill every parking
  // slot with dependent kit and prevent the prerequisite from arriving.
  const priority=state.jobs.find(j=>j.phase==='queued'&&j.service==='rush'&&ready(state,j));
  const next=depart??(occupied<MAX_ACTIVE_DELIVERIES?priority??state.jobs.find(j=>j.phase==='queued'):undefined);
  if(next){next.phase=depart?'departing':'en-route';next.progress=0;}
 }
 for(const dept of CREW_DEPARTMENTS){
  if(state.crew[dept]===0||state.jobs.some(j=>j.dept===dept&&j.phase==='installing'&&j.installed<j.total))continue;
  const next=state.jobs.find(j=>j.dept===dept&&j.phase==='staged'&&ready(state,j));
  if(next){next.phase='installing';next.progress=0;}
 }
}
/** Advance exactly to the next event boundary, so save, frame rate and speed don't change totals.
 * At most one truck uses the delivery bay. Once unloaded, an independent crew can install
 * while the next truck arrives; exiting trucks get priority at the shared bay. */
export function advanceLogistics(state:LogisticsState,dtSeconds:number):LogisticsState{
 let left=clamp(dtSeconds,0,300)*state.speed;
 if(left<=0)return state;
 while(left>1e-8){
  schedule(state);
  const active=state.jobs.filter(j=>transportPhases.has(j.phase)||(j.phase==='installing'&&j.installed<j.total&&state.crew[j.dept]>0));
  if(!active.length){state.time+=left;break;}
  const step=Math.min(left,...active.map(j=>Math.max(0,(1-j.progress)*duration(state,j))));
  state.time+=step;left-=step;
  for(const j of active){
   const d=duration(state,j);
   if(j.phase==='installing')j.wages+=step*state.crew[j.dept]*CREW_RATES[j.dept];
   j.progress=Math.min(1,j.progress+step/d);
   // A compressed grouped unload becomes delivered only when stock has been placed.
   if(j.phase==='unloading')j.delivered=0;
   if(j.phase==='installing')j.installed=Math.min(j.total,Math.floor(j.progress*j.total+1e-8));
   if(j.progress>=1-1e-8){
    j.progress=0;
    switch(j.phase){
    case 'en-route':j.phase='unloading';break;
    case 'unloading':j.phase='staged';j.delivered=j.total;break;
    case 'installing':j.installed=j.total;j.progress=1;break;
    case 'departing':j.phase='complete';j.progress=1;break;
    }
   }
  }
 }
 schedule(state);return state;
}
export function normalizeLogistics(raw:unknown):LogisticsState{
 const state=newLogistics();if(!raw||typeof raw!=='object')return state;
 const input=raw as Partial<LogisticsState>;
 for(const dept of CREW_DEPARTMENTS)setCrew(state,dept,clamp(input.crew?.[dept],0,8,state.crew[dept]));
 setSpeed(state,input.speed??1);state.wagesPaid=Math.floor(clamp(input.wagesPaid,0,1e9));state.rushFeesPaid=Math.floor(clamp(input.rushFeesPaid,0,1e9));state.time=clamp(input.time,0,1e9);
 if(!Array.isArray(input.jobs))return state;
 const keys=new Set<number>();let usedTruck=false,occupied=0;const usedCrew=new Set<CrewDept>();
 for(const rawJob of input.jobs.slice(0,140)){
  if(!rawJob||!validItem(rawJob.item)||keys.has(rawJob.item.key))continue;
  const item={...rawJob.item,...(rawJob.item.quantity===undefined?{}:{quantity:itemQuantity(rawJob.item)})};
  const total=itemPartCount(item),dept=crewFor(item);
  let phase=phases.includes(rawJob.phase)?rawJob.phase:'queued';
  let progress=clamp(rawJob.progress,0,1);
  // Valid saves never exceed the physical parking limit. For malformed saves,
  // reserve the kit but restart any impossible excess delivery from the queue.
  if(phase!=='queued'&&phase!=='complete'&&occupied>=MAX_ACTIVE_DELIVERIES){phase='queued';progress=0;}
  if(transportPhases.has(phase)){if(usedTruck){phase=phase==='departing'?'installing':'queued';progress=phase==='installing'?1:0;}else usedTruck=true;}
  if(phase==='installing'&&progress<1){if(usedCrew.has(dept)){phase='staged';progress=0;}else usedCrew.add(dept);}
  if(phase==='queued'||phase==='staged')progress=0;
  if(phase==='complete')progress=1;
  if(phase!=='queued'&&phase!=='complete')occupied++;
  const delivered=phase==='queued'||phase==='en-route'||phase==='unloading'?0:total;
  const installed=phase==='installing'?Math.floor(progress*total+1e-8):phase==='departing'||phase==='complete'?total:0;
  const wages=phase==='queued'||phase==='en-route'||phase==='unloading'?0:clamp(rawJob.wages,0,1e7);
  const dependsOn=Array.isArray(rawJob.dependsOn)?rawJob.dependsOn.filter(key=>Number.isSafeInteger(key)&&keys.has(key)):[];
  keys.add(item.key);state.jobs.push({key:item.key,item,dept,phase,progress,total,delivered,installed,wages,dependsOn,service:rawJob.service==='rush'?'rush':'standard'});
 }
 return state;
}
