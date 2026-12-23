export const DRONE_KEY='loadout-drone-show-v1';
export const CUES=['Starburst','Heart','LOAD OUT'] as const;
export const CASES=['Show lights A','Show lights B','Show lights C','Media case','Comms case','Tool case'] as const;
export const BAYS=['A','B','C','Media','Comms','Tools'] as const;
export type Place='truck'|'staged'|'ready'|'packed';
export type Phase='unload'|'sort'|'brief'|'show'|'strike'|'dispatch'|'complete';
export type DroneState={version:1;phase:Phase;stock:Place[];cue:number;mistakes:number;sent:boolean};
export function initialDrone():DroneState{return {version:1,phase:'unload',stock:CASES.map(()=> 'truck'),cue:0,mistakes:0,sent:false};}
const moves:Partial<Record<Phase,[Place,Place,Phase]>>={unload:['truck','staged','sort'],sort:['staged','ready','brief'],strike:['ready','packed','dispatch']};
export const eligible=(s:DroneState)=>s.stock.flatMap((p,i)=>p===moves[s.phase]?.[0]?[i]:[]);
export function moveCase(s:DroneState,id:number,bay:number):DroneState{
 const rule=moves[s.phase];if(!rule||!eligible(s).includes(id))return s;
 if(id!==bay)return {...s,mistakes:s.mistakes+1};
 const stock=s.stock.map((p,i)=>i===id?rule[1]:p);return {...s,stock,phase:stock.every(p=>p===rule[1])?rule[2]:s.phase};
}
export function startShow(s:DroneState):DroneState{return s.phase==='brief'&&s.stock.every(p=>p==='ready')?{...s,phase:'show'}:s;}
export function nextCue(s:DroneState,cue:number):DroneState{
 if(s.phase!=='show')return s;
 if(cue!==s.cue||cue>=CUES.length)return {...s,mistakes:s.mistakes+1};
 return {...s,cue:s.cue+1};
}
export function strike(s:DroneState):DroneState{return s.phase==='show'&&s.cue===CUES.length?{...s,phase:'strike'}:s;}
export function send(s:DroneState):DroneState{return s.phase==='dispatch'&&s.stock.every(p=>p==='packed')?{...s,phase:'complete',sent:true}:s;}
export function validDrone(x:unknown):x is DroneState{
 if(!x||typeof x!=='object')return false;const s=x as DroneState;
 if(s.version!==1||!Array.isArray(s.stock)||s.stock.length!==CASES.length||!Number.isSafeInteger(s.cue)||s.cue<0||s.cue>CUES.length||!Number.isSafeInteger(s.mistakes)||s.mistakes<0||typeof s.sent!=='boolean')return false;
 switch(s.phase){
  case 'unload':case 'sort':case 'strike':{const rule=moves[s.phase]!;return !s.sent&&s.cue===(s.phase==='strike'?CUES.length:0)&&s.stock.every(p=>p===rule[0]||p===rule[1])&&s.stock.includes(rule[0]);}
  case 'brief':return !s.sent&&s.cue===0&&s.stock.every(p=>p==='ready');
  case 'show':return !s.sent&&s.stock.every(p=>p==='ready');
  case 'dispatch':case 'complete':return s.sent===(s.phase==='complete')&&s.cue===CUES.length&&s.stock.every(p=>p==='packed');
  default:return false;
 }
}
export function loadDrone(){try{const s=JSON.parse(localStorage.getItem(DRONE_KEY)??'null');return validDrone(s)?s:initialDrone();}catch{return initialDrone();}}
export function saveDrone(s:DroneState){try{localStorage.setItem(DRONE_KEY,JSON.stringify(s));}catch{/* private browsing */}}
