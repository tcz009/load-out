export const POD_COUNT=32, TRUCK_COUNT=4, PER_TRUCK=POD_COUNT/TRUCK_COUNT;
export const NYE_KEY='loadout-nye-crew-v1';
export type Place='truck'|'staged'|'pod'|'returned'|'packed';
export type NyePhase='unload'|'pods'|'ready'|'show'|'strike'|'pack'|'dispatch'|'complete';
export type NyeState={version:1;phase:NyePhase;stock:Place[];sent:number[];manual:number;assisted:number;mistakes:number};
export const podLabel=(id:number)=>String(id+1).padStart(2,'0');
export const truckOf=(id:number)=>Math.floor(id/PER_TRUCK);
export const initialNye=():NyeState=>({version:1,phase:'unload',stock:Array(POD_COUNT).fill('truck'),sent:[],manual:0,assisted:0,mistakes:0});
export const count=(s:NyeState,p:Place)=>s.stock.filter(x=>x===p).length;
const phases:Record<NyePhase,{from?:Place;to?:Place;next?:NyePhase}>={unload:{from:'truck',to:'staged',next:'pods'},pods:{from:'staged',to:'pod',next:'ready'},ready:{next:'show'},show:{next:'strike'},strike:{from:'pod',to:'returned',next:'pack'},pack:{from:'returned',to:'packed',next:'dispatch'},dispatch:{next:'complete'},complete:{}};
export function eligible(s:NyeState):number[]{const from=phases[s.phase].from;if(!from)return [];const ids=s.stock.flatMap((p,i)=>p===from?[i]:[]);return s.phase==='unload'||s.phase==='pack'?ids.filter(i=>truckOf(i)===truckOf(ids[0])):ids;}
export const destination=(s:NyeState,id:number)=>s.phase==='unload'||s.phase==='pack'?truckOf(id):id;
export function moveNye(s:NyeState,id:number,target:number,assist=false):NyeState{
 const rule=phases[s.phase];if(!rule.to||!eligible(s).includes(id)||target!==destination(s,id))return {...s,mistakes:s.mistakes+1};
 const stock=[...s.stock];stock[id]=rule.to;return {...s,stock,phase:stock.every(p=>p===rule.to)?rule.next!:s.phase,manual:s.manual+Number(!assist),assisted:s.assisted+Number(assist)};
}
export function crewNye(s:NyeState):NyeState{for(const id of eligible(s).slice(0,4))s=moveNye(s,id,destination(s,id),true);return s;}
export function advanceNye(s:NyeState):NyeState{
 if(s.phase==='ready'&&count(s,'pod')===POD_COUNT)return {...s,phase:'show'};
 if(s.phase==='show')return {...s,phase:'strike'};
 if(s.phase==='dispatch'&&count(s,'packed')===POD_COUNT){const truck=Array.from({length:TRUCK_COUNT},(_,i)=>i).find(i=>!s.sent.includes(i));if(truck===undefined)return s;const sent=[...s.sent,truck];return {...s,sent,phase:sent.length===TRUCK_COUNT?'complete':'dispatch'};}return s;
}
export function validNye(x:unknown):x is NyeState{
 if(!x||typeof x!=='object')return false;const s=x as NyeState;
 if(s.version!==1||!Object.prototype.hasOwnProperty.call(phases,s.phase)||!Array.isArray(s.stock)||s.stock.length!==POD_COUNT||!Array.isArray(s.sent)||new Set(s.sent).size!==s.sent.length||s.sent.some((id,i)=>id!==i||id>=TRUCK_COUNT)||![s.manual,s.assisted,s.mistakes].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 const rule=phases[s.phase];if(rule.from&&rule.to){if(s.stock.some(p=>p!==rule.from&&p!==rule.to)||!s.stock.includes(rule.from))return false;}else{const expected=s.phase==='ready'||s.phase==='show'?'pod':'packed';if(s.stock.some(p=>p!==expected))return false;}
 return s.phase==='complete'?s.sent.length===TRUCK_COUNT:s.phase==='dispatch'?s.sent.length<TRUCK_COUNT:s.sent.length===0;
}
export function loadNye(){try{const s=JSON.parse(localStorage.getItem(NYE_KEY)??'null');return validNye(s)?s:initialNye();}catch{return initialNye();}}
export function saveNye(s:NyeState){try{localStorage.setItem(NYE_KEY,JSON.stringify(s));}catch{/* private browsing */}}
