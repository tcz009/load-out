/** Fictional event crew game only: no real loading or machinery procedures. */
export type ArticTerrain='hard'|'field';
export type ArticMachine='counterbalance'|'telehandler';
export const ARTIC_JOBS=[{id:'artic-hard',title:'Artic · Arena Get-In',terrain:'hard',machine:'counterbalance',count:3,brief:'Three fully loaded stage barrier dollies arrive at a paved arena. Pair crew inside and dispatch the marked machine.'},{id:'artic-field',title:'Artic · Festival Get-In',terrain:'field',machine:'telehandler',count:4,brief:'Four stage barrier dollies arrive at the fictional festival field. Use the assigned telehandler and return the empties.'}] as const;
export type ArticJob=typeof ARTIC_JOBS[number];
export type ArticPhase='receive'|'push'|'clear'|'collect'|'handover'|'return'|'pack'|'complete';
export type ArticState={phase:ArticPhase;delivered:number;returned:number;corrections:number};
export type ArticAction={type:'crew';count:number}|{type:'push'}|{type:'clear'}|{type:'collect'|'return';machine:ArticMachine}|{type:'handover'}|{type:'pack'};
export const newArtic=():ArticState=>({phase:'receive',delivered:0,returned:0,corrections:0});
export function articStep(job:ArticJob,s:ArticState,a:ArticAction):{state:ArticState;issue?:string}{
 const ok=(p:Partial<ArticState>)=>({state:{...s,...p}}),fail=(issue:string)=>({state:{...s,corrections:s.corrections+1},issue});
 switch(s.phase){
 case 'receive':if(a.type==='crew')return a.count===2?ok({phase:'push'}):fail('Assign the pair of virtual crew.');break;
 case 'push':if(a.type==='push')return ok({phase:'clear'});break;
 case 'clear':if(a.type==='clear')return ok({phase:'collect'});break;
 case 'collect':if(a.type==='collect')return a.machine===job.machine?ok({delivered:s.delivered+1,phase:s.delivered+1===job.count?'handover':'push'}):fail('Match the machine shown on this fictional shift card.');break;
 case 'handover':if(a.type==='handover')return ok({phase:'return'});break;
 case 'return':if(a.type==='return')return a.machine===job.machine?ok({phase:'pack'}):fail('Match the assigned machine.');break;
 case 'pack':if(a.type==='pack')return ok({returned:s.returned+1,phase:s.returned+1===job.count?'complete':'return'});break;
 }
 return fail('Finish the current game action first.');
}
const key=(j:ArticJob)=>'loadout.artic-unload.v1.'+j.id;
export function readArtic(j:ArticJob,storage:Pick<Storage,'getItem'>=localStorage):ArticState{try{
 const s=JSON.parse(storage.getItem(key(j))||'null') as ArticState;
 if(!s||!['receive','push','clear','collect','handover','return','pack','complete'].includes(s.phase)||![s.delivered,s.returned,s.corrections].every(Number.isInteger)||s.delivered<0||s.delivered>j.count||s.returned<0||s.returned>s.delivered||s.corrections<0)return newArtic();
 if(s.phase==='receive'&&(s.delivered||s.returned))return newArtic();
 if(['push','clear','collect'].includes(s.phase)&&(s.delivered>=j.count||s.returned))return newArtic();
 if(['handover','return','pack','complete'].includes(s.phase)&&s.delivered!==j.count)return newArtic();
 if(s.phase==='handover'&&s.returned!==0)return newArtic();
 if(['return','pack'].includes(s.phase)&&s.returned>=j.count)return newArtic();
 if(s.phase==='complete'&&s.returned!==j.count)return newArtic();return s;
 }catch{return newArtic();}}
export function writeArtic(j:ArticJob,s:ArticState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(key(j),JSON.stringify(s));if(s.phase==='complete')storage.setItem(key(j)+'.complete','true');}catch{/* optional storage */}}
export function articDone(j:ArticJob,storage:Pick<Storage,'getItem'>=localStorage){try{return storage.getItem(key(j)+'.complete')==='true'||readArtic(j,storage).phase==='complete';}catch{return false;}}
