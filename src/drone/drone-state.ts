import { hasPreviewCompletion, retainPreviewCompletion } from '../game/preview-completion';
export const DRONE_KEY='loadout-drone-show-v1';
const ACTIVE_DRONE_KEY='loadout-drone-active-variant-v1';
export const CUES=['Starburst','Heart','LOAD OUT'] as const;
export const CASES=['Show lights A','Show lights B','Show lights C','Media case','Comms case','Tool case'] as const;
export const BAYS=['A','B','C','Media','Comms','Tools'] as const;
export const DRONE_CONTRACTS={
 original:{title:'Original night show',detail:'Six cases · three classic cues',bays:[0,1,2,3,4,5],cues:[0,1,2]},
 festival:{title:'Riverside Festival',detail:'Reallocated crew bays · four visual cues',bays:[2,0,1,4,5,3],cues:[1,0,1,2]},
 celebration:{title:'City Celebration',detail:'Mixed crew allocation · five visual cues',bays:[4,2,5,0,3,1],cues:[2,1,0,2,1]}
} as const;
export type DroneVariant=keyof typeof DRONE_CONTRACTS;
export const contractFor=(s:DroneState)=>DRONE_CONTRACTS[s.variant??'original'];
export const bayFor=(s:DroneState,id:number)=>contractFor(s).bays[id]!;
export const visualCue=(s:DroneState)=>contractFor(s).cues[s.cue-1];
export const scoreDrone=(s:DroneState)=>s.phase==='complete'?Math.max(0,100-s.mistakes*5):0;
const droneKey=(variant:DroneVariant)=>variant==='original'?DRONE_KEY:DRONE_KEY+'-'+variant;
export type Place='truck'|'staged'|'ready'|'packed';
export type Phase='unload'|'sort'|'brief'|'show'|'strike'|'dispatch'|'complete';
export type DroneState={version:1;variant?:DroneVariant;phase:Phase;stock:Place[];cue:number;mistakes:number;sent:boolean};
export function initialDrone(variant:DroneVariant='original'):DroneState{return {version:1,...(variant==='original'?{}:{variant}),phase:'unload',stock:CASES.map(()=> 'truck'),cue:0,mistakes:0,sent:false};}
const moves:Partial<Record<Phase,[Place,Place,Phase]>>={unload:['truck','staged','sort'],sort:['staged','ready','brief'],strike:['ready','packed','dispatch']};
export const eligible=(s:DroneState)=>s.stock.flatMap((p,i)=>p===moves[s.phase]?.[0]?[i]:[]);
export function moveCase(s:DroneState,id:number,bay:number):DroneState{
 const rule=moves[s.phase];if(!rule||!eligible(s).includes(id))return s;
 if((s.phase==='sort'?bayFor(s,id):id)!==bay)return {...s,mistakes:s.mistakes+1};
 const stock=s.stock.map((p,i)=>i===id?rule[1]:p);return {...s,stock,phase:stock.every(p=>p===rule[1])?rule[2]:s.phase};
}
export function startShow(s:DroneState):DroneState{return s.phase==='brief'&&s.stock.every(p=>p==='ready')?{...s,phase:'show'}:s;}
export function nextCue(s:DroneState,cue:number):DroneState{
 if(s.phase!=='show')return s;
 if(cue!==contractFor(s).cues[s.cue]||s.cue>=contractFor(s).cues.length)return {...s,mistakes:s.mistakes+1};
 return {...s,cue:s.cue+1};
}
export function strike(s:DroneState):DroneState{return s.phase==='show'&&s.cue===contractFor(s).cues.length?{...s,phase:'strike'}:s;}
export function send(s:DroneState):DroneState{return s.phase==='dispatch'&&s.stock.every(p=>p==='packed')?{...s,phase:'complete',sent:true}:s;}
export function validDrone(x:unknown):x is DroneState{
 if(!x||typeof x!=='object')return false;const s=x as DroneState;
 if((s.variant!==undefined&&(!Object.prototype.hasOwnProperty.call(DRONE_CONTRACTS,s.variant)))||s.version!==1||!Array.isArray(s.stock)||s.stock.length!==CASES.length||!Number.isSafeInteger(s.cue)||s.cue<0||s.cue>contractFor(s).cues.length||!Number.isSafeInteger(s.mistakes)||s.mistakes<0||typeof s.sent!=='boolean')return false;
 switch(s.phase){
  case 'unload':case 'sort':case 'strike':{const rule=moves[s.phase]!;return !s.sent&&s.cue===(s.phase==='strike'?contractFor(s).cues.length:0)&&s.stock.every(p=>p===rule[0]||p===rule[1])&&s.stock.includes(rule[0]);}
  case 'brief':return !s.sent&&s.cue===0&&s.stock.every(p=>p==='ready');
  case 'show':return !s.sent&&s.stock.every(p=>p==='ready');
  case 'dispatch':case 'complete':return s.sent===(s.phase==='complete')&&s.cue===contractFor(s).cues.length&&s.stock.every(p=>p==='packed');
  default:return false;
 }
}
export function loadDrone(variant:DroneVariant='original'){try{const s=JSON.parse(localStorage.getItem(droneKey(variant))??'null');return validDrone(s)&&(s.variant??'original')===variant?s:initialDrone(variant);}catch{return initialDrone(variant);}}
/** The menu resumes the last selected contract; loadDrone() retains its
 * original API and v1 classic save semantics for callers and migration. */
export function loadActiveDrone():DroneState{try{const active=localStorage.getItem(ACTIVE_DRONE_KEY);return loadDrone(active&&Object.hasOwn(DRONE_CONTRACTS,active)?active as DroneVariant:'original');}catch{return initialDrone();}}
export function bestDrone(variant:DroneVariant){try{const n=Number(localStorage.getItem(droneKey(variant)+'-best'));return Number.isSafeInteger(n)&&n>=0&&n<=100?n:0;}catch{return 0;}}
export function saveDrone(s:DroneState){try{const v=s.variant??'original';retainPreviewCompletion(localStorage,droneKey(v),s.phase==='complete',x=>validDrone(x)&&(x.variant??'original')===v&&x.phase==='complete');localStorage.setItem(droneKey(v),JSON.stringify(s));localStorage.setItem(ACTIVE_DRONE_KEY,v);if(s.phase==='complete')localStorage.setItem(droneKey(v)+'-best',String(Math.max(bestDrone(v),scoreDrone(s))));}catch{/* private browsing */}}

export function isDroneCompleted(v:DroneVariant, storage?:Pick<Storage,'getItem'>):boolean{try{return hasPreviewCompletion(storage??localStorage,droneKey(v),s=>validDrone(s)&&(s.variant??'original')===v&&s.phase==='complete');}catch{return false;}}
