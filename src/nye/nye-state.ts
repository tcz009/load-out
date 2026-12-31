import { hasPreviewCompletion, retainPreviewCompletion } from '../game/preview-completion';
export const POD_COUNT=32, TRUCK_COUNT=4, PER_TRUCK=POD_COUNT/TRUCK_COUNT;
export const NYE_KEY='loadout-nye-crew-v1';
const ACTIVE_KEY='loadout-nye-active-variant-v1';
export type NyeVariant='classic'|'split-loads'|'midnight-recovery';
export const NYE_VARIANTS=[
 {id:'classic',name:'Original NYE shift',detail:'Four numbered truck loads; all 32 pods.'},
 {id:'split-loads',name:'Split deliveries',detail:'Staggered pod numbers across four wagons. Match each dolly to its own truck manifest.'},
 {id:'midnight-recovery',name:'Midnight recovery',detail:'A simulated pod cue drops during the show. Identify the tagged spare case, restore the cue, and return it.'},
] as const;
export type Place='truck'|'staged'|'pod'|'returned'|'packed';
export type NyePhase='unload'|'pods'|'ready'|'show'|'strike'|'pack'|'dispatch'|'complete';
export type NyeState={version:1;phase:NyePhase;stock:Place[];sent:number[];manual:number;assisted:number;mistakes:number;variant?:Exclude<NyeVariant,'classic'>;cue?:'pending'|'diagnosed'|'restored';spare?:'truck'|'staged'|'used'|'returned'};
export const variantOf=(s:NyeState):NyeVariant=>s.variant??'classic';
export const isNyeVariant=(x:unknown):x is NyeVariant=>NYE_VARIANTS.some(v=>v.id===x);
export const podLabel=(id:number)=>String(id+1).padStart(2,'0');
export const truckOf=(id:number,variant:NyeVariant='classic')=>variant==='split-loads'?id%TRUCK_COUNT:Math.floor(id/PER_TRUCK);
export const truckIds=(truck:number,variant:NyeVariant='classic')=>Array.from({length:POD_COUNT},(_,i)=>i).filter(i=>truckOf(i,variant)===truck);
export const truckOrder=(s:NyeState):number[]=>variantOf(s)==='split-loads'?[2,0,3,1]:[0,1,2,3];
export const nextTruck=(s:NyeState)=>truckOrder(s).find(i=>!s.sent.includes(i))??0;
export const FAULT_POD=15;
export const initialNye=(variant:NyeVariant='classic'):NyeState=>({version:1,phase:'unload',stock:Array(POD_COUNT).fill('truck'),sent:[],manual:0,assisted:0,mistakes:0,...(variant==='classic'?{}:{variant}),...(variant==='midnight-recovery'?{cue:'pending' as const,spare:'truck' as const}:{})});
export const count=(s:NyeState,p:Place)=>s.stock.filter(x=>x===p).length;
const phases:Record<NyePhase,{from?:Place;to?:Place;next?:NyePhase}>={unload:{from:'truck',to:'staged',next:'pods'},pods:{from:'staged',to:'pod',next:'ready'},ready:{next:'show'},show:{next:'strike'},strike:{from:'pod',to:'returned',next:'pack'},pack:{from:'returned',to:'packed',next:'dispatch'},dispatch:{next:'complete'},complete:{}};
function needsSpare(s:NyeState){return variantOf(s)==='midnight-recovery'&&s.spare!=='returned';}
export function eligible(s:NyeState):number[]{const from=phases[s.phase].from;if(!from)return [];const ids=s.stock.flatMap((p,i)=>p===from?[i]:[]);if(s.phase!=='unload'&&s.phase!=='pack')return ids;const variant=variantOf(s),truck=truckOrder(s).find(t=>ids.some(i=>truckOf(i,variant)===t));return ids.filter(i=>truckOf(i,variant)===truck);}
export const destination=(s:NyeState,id:number)=>s.phase==='unload'||s.phase==='pack'?truckOf(id,variantOf(s)):id;
export function moveNye(s:NyeState,id:number,target:number,assist=false):NyeState{
 const rule=phases[s.phase];if(!rule.to||!eligible(s).includes(id)||target!==destination(s,id))return {...s,mistakes:s.mistakes+1};
 const stock=[...s.stock];stock[id]=rule.to;
 const done=stock.every(p=>p===rule.to||s.phase==='unload'&&p==='pod'),awaitSpare=s.phase==='pack'&&needsSpare(s);
 return {...s,stock,phase:done&&!awaitSpare?rule.next!:s.phase,manual:s.manual+Number(!assist),assisted:s.assisted+Number(assist)};
}
export function crewNye(s:NyeState):NyeState{for(const id of eligible(s).slice(0,4))s=moveNye(s,id,destination(s,id),true);return s;}
export function diagnoseNye(s:NyeState):NyeState{return s.phase==='show'&&s.variant==='midnight-recovery'&&s.cue==='pending'?{...s,cue:'diagnosed'}:s;}
export function repairNye(s:NyeState,tag:number):NyeState{
 if(s.phase!=='show'||s.variant!=='midnight-recovery'||s.cue!=='diagnosed'||s.spare!=='staged')return s;
 return tag===FAULT_POD?{...s,cue:'restored',spare:'used'}:{...s,mistakes:s.mistakes+1};
}
export function returnNyeSpare(s:NyeState):NyeState{
 if(s.variant!=='midnight-recovery'||!['strike','pack'].includes(s.phase)||s.spare!=='used')return s;
 return {...s,spare:'returned',phase:s.phase==='pack'&&count(s,'packed')===POD_COUNT?'dispatch':s.phase};
}
export function faultPod(s:NyeState):number|null{return s.phase==='show'&&s.variant==='midnight-recovery'&&s.cue!=='restored'?FAULT_POD:null;}
export function advanceNye(s:NyeState):NyeState{
 if(s.phase==='ready'&&count(s,'pod')===POD_COUNT)return {...s,phase:'show',...(s.variant==='midnight-recovery'?{spare:'staged' as const}:{})};
 if(s.phase==='show')return faultPod(s)===null?{...s,phase:'strike'}:s;
 if(s.phase==='dispatch'&&count(s,'packed')===POD_COUNT&&!needsSpare(s)){const truck=nextTruck(s);if(s.sent.includes(truck))return s;const sent=[...s.sent,truck];return {...s,sent,phase:sent.length===TRUCK_COUNT?'complete':'dispatch'};}return s;
}
export function validNye(x:unknown):x is NyeState{
 if(!x||typeof x!=='object')return false;const s=x as NyeState;
 if(s.version!==1||s.variant!==undefined&&!['split-loads','midnight-recovery'].includes(s.variant)||!Object.prototype.hasOwnProperty.call(phases,s.phase)||!Array.isArray(s.stock)||s.stock.length!==POD_COUNT||!Array.isArray(s.sent)||new Set(s.sent).size!==s.sent.length||s.sent.some((id,i)=>id!==truckOrder(s)[i]||id>=TRUCK_COUNT)||![s.manual,s.assisted,s.mistakes].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 if(s.variant==='midnight-recovery'){
  if(!['pending','diagnosed','restored'].includes(s.cue??'')||!['truck','staged','used','returned'].includes(s.spare??''))return false;
  if(['unload','pods','ready'].includes(s.phase)&&(s.cue!=='pending'||s.spare!=='truck'))return false;
  if(s.phase==='show'&&(s.cue==='restored'?s.spare!=='used':s.spare!=='staged'))return false;
  if(['strike','pack'].includes(s.phase)&&(s.cue!=='restored'||!['used','returned'].includes(s.spare??'')))return false;
  if(['dispatch','complete'].includes(s.phase)&&(s.cue!=='restored'||s.spare!=='returned'))return false;
 }else if(s.cue!==undefined||s.spare!==undefined)return false;
 const rule=phases[s.phase];if(rule.from&&rule.to){if(s.stock.some(p=>p!==rule.from&&p!==rule.to&&!(s.phase==='unload'&&p==='pod'))||!s.stock.includes(rule.from)&&!(s.phase==='pack'&&needsSpare(s)))return false;
  if(s.variant==='split-loads'&&(s.phase==='unload'||s.phase==='pack')){
   let awaiting=false;for(const truck of truckOrder(s)){const members=truckIds(truck,s.variant),waiting=members.some(i=>s.stock[i]===rule.from);if(awaiting&&members.some(i=>s.stock[i]===rule.to))return false;if(waiting)awaiting=true;}
  }
 }else{const expected=s.phase==='ready'||s.phase==='show'?'pod':'packed';if(s.stock.some(p=>p!==expected))return false;}
 return s.phase==='complete'?s.sent.length===TRUCK_COUNT:s.phase==='dispatch'?s.sent.length<TRUCK_COUNT:s.sent.length===0;
}
const keyFor=(variant:NyeVariant)=>variant==='classic'?NYE_KEY:NYE_KEY+'-'+variant;
export function loadNye(variant?:NyeVariant){try{const active=localStorage.getItem(ACTIVE_KEY);const selected=variant??(isNyeVariant(active)?active:'classic');const s=JSON.parse(localStorage.getItem(keyFor(selected))??'null');return validNye(s)&&variantOf(s)===selected?s:initialNye(selected);}catch{return initialNye(variant);}}
/** There is a shift of this kind to go back to. */
export function hasNyeSave(v:NyeVariant):boolean{try{const s=JSON.parse(localStorage.getItem(keyFor(v))??'null');return validNye(s)&&variantOf(s)===v;}catch{return false;}}
export function saveNye(s:NyeState){try{const variant=variantOf(s);retainPreviewCompletion(localStorage,keyFor(variant),s.phase==='complete',x=>validNye(x)&&variantOf(x)===variant&&x.phase==='complete');localStorage.setItem(keyFor(variant),JSON.stringify(s));localStorage.setItem(ACTIVE_KEY,variant);}catch{/* private browsing */}}

export function isNyeCompleted(v:NyeVariant, storage?:Pick<Storage,'getItem'>):boolean{try{return hasPreviewCompletion(storage??localStorage,keyFor(v),s=>validNye(s)&&variantOf(s)===v&&s.phase==='complete');}catch{return false;}}
