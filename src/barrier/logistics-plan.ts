/** Fictional game plans, stock tokens and crew coordination only. These are
 * not event engineering drawings, load instructions or real safety sign-off. */
export type LogisticsKind='mojo'|'shield-high'|'shield-low'|'shield-person'|'shield-vehicle';
export type LogisticsSlot={id:string;kind:LogisticsKind;x:number;z:number;turn:0|1;label:string};
export type LogisticsJob={id:string;title:string;description:string;truck:'Rigid'|'Artic';slots:readonly LogisticsSlot[];prerequisite?:string;thumbnail:string};
const slot=(id:string,kind:LogisticsKind,x:number,z:number,turn:0|1,label:string):LogisticsSlot=>({id,kind,x,z,turn,label});
const pit=(id:string,x:number,z:number,turn:0|1=0,label='Front run')=>slot(id,'mojo',x,z,turn,label);
export const LOGISTICS_JOBS:readonly LogisticsJob[]=[
 {id:'pit-stillage',title:'Mojo · The Pit Team',description:'Rigid delivery · paired carry · hardware · complete strike',truck:'Rigid',thumbnail:'mojo-front-barrier',slots:[pit('A1',-.75,-1.8),pit('A2',.75,-1.8),pit('A3',2.25,-1.8),pit('A4',3.75,-1.8)]},
 {id:'surge-stillage',title:'Mojo · Stadium Surge Run',description:'Artic delivery · read both runs and the return drawing',truck:'Artic',thumbnail:'mojo-front-barrier',prerequisite:'pit-stillage',slots:[pit('A1',-.75,-2.2),pit('A2',.75,-2.2),pit('A3',2.25,-2.2),pit('A4',3.75,-2.2),pit('B1',-.75,.6,0,'Surge run'),pit('B2',.75,.6,0,'Surge run'),pit('B3',3.75,.6,0,'Surge run'),pit('C1',4.5,-1.45,1,'Return')]},
 {id:'shield-stillage',title:'SteelShield · Festival Perimeter',description:'Artic delivery · solid perimeter panels · two gate types',truck:'Artic',thumbnail:'steelshield-panel-high',slots:[slot('A1','shield-high',-1.3,-2.9,0,'Perimeter'),slot('A2','shield-vehicle',1.7,-2.9,0,'Vehicle gate'),slot('A3','shield-high',4.7,-2.9,0,'Perimeter'),slot('B1','shield-low',5.9,-1.7,1,'Return'),slot('B2','shield-person',5.9,.1,1,'Pedestrian gate'),slot('B3','shield-low',5.9,1.9,1,'Return')]},
];
export const LOGISTICS_NAMES:Record<LogisticsKind,string>={'mojo':'Mojo section','shield-high':'High solid panel','shield-low':'Low solid panel','shield-person':'Pedestrian gate','shield-vehicle':'Vehicle gate'};
export const LOGISTICS_MODELS:Record<LogisticsKind,string>={'mojo':'mojo-front-barrier','shield-high':'steelshield-panel-high','shield-low':'steelshield-panel-low','shield-person':'steelshield-pedestrian-gate','shield-vehicle':'steelshield-vehicle-gate'};
export const logisticsWidth=(k:LogisticsKind)=>({'mojo':1.5,'shield-high':2.4,'shield-low':2.4,'shield-person':1.2,'shield-vehicle':3.6}[k]);
export type LogisticsPhase='delivery'|'pair'|'build'|'collect'|'inspect'|'show'|'strike-delivery'|'strike'|'dispatch'|'complete';
export type LogisticsState={phase:LogisticsPhase;placed:readonly string[];installed:readonly string[];bolts:number;active:string|null;kind:LogisticsKind|null;turn:0|1;crew:boolean;mistakes:number;handover:boolean};
export const newLogisticsState=():LogisticsState=>({phase:'delivery',placed:[],installed:[],bolts:0,active:null,kind:null,turn:0,crew:false,mistakes:0,handover:false});
export type LogisticsAction={type:'delivery';truck:'Rigid'|'Artic'}|{type:'pair';members:1|2}|{type:'select';kind:LogisticsKind}|{type:'rotate'}|{type:'fit';slot:string}|{type:'bolt'}|{type:'collect'}|{type:'inspect';matches:boolean}|{type:'close'}|{type:'return-rack'}|{type:'unbolt';slot:string}|{type:'return'}|{type:'dispatch'};
export const remainingStock=(job:LogisticsJob,s:LogisticsState,k:LogisticsKind)=>job.slots.filter(p=>p.kind===k&&!s.placed.includes(p.id)).length;
export function logisticsStep(job:LogisticsJob,s:LogisticsState,a:LogisticsAction):{state:LogisticsState;issue?:string}{
 const fail=(issue:string)=>({state:{...s,mistakes:s.mistakes+1},issue});
 const accept=(p:Partial<LogisticsState>)=>({state:{...s,...p}});
 if(s.phase==='delivery'&&a.type==='delivery')return a.truck===job.truck?accept({phase:'pair',bolts:job.slots.length}):fail('Read the manifest. This is the wrong delivery vehicle.');
 if(s.phase==='pair'&&a.type==='pair')return a.members===2?accept({phase:'build',crew:true}):fail('This game requires both crew members. Wait for the second.');
 if(s.phase==='build'){
  if(a.type==='select'&&!s.active)return remainingStock(job,s,a.kind)>0?accept({kind:a.kind,turn:0}):fail('That kit is not in the stillage.');
  if(a.type==='rotate'&&s.kind&&!s.active)return accept({turn:s.turn===0?1:0});
  if(a.type==='fit'&&s.kind&&!s.active){
   const target=job.slots.find(t=>t.id===a.slot);
   if(!target||s.placed.includes(target.id))return fail('Choose an empty numbered drawing bay.');
   if(target.kind!==s.kind)return fail('Wrong part for this drawing bay. Check the plan.');
   if(target.turn!==s.turn)return fail('Turn the part to match the arrow on the plan.');
   if(!s.crew)return fail('Wait for both crew members.');
   return accept({placed:[...s.placed,target.id],active:target.id,kind:null});
  }
  if(a.type==='bolt'&&s.active&&s.bolts>0){
   const installed=[...s.installed,s.active];
   return accept({installed,bolts:s.bolts-1,active:null,phase:installed.length===job.slots.length?'collect':'build'});
  }
 }
 if(s.phase==='collect'&&a.type==='collect')return accept({phase:'inspect'});
 if(s.phase==='inspect'&&a.type==='inspect')return a.matches&&s.installed.length===job.slots.length&&s.bolts===0?accept({phase:'show',handover:true}):fail('The game drawing and complete kit list must match before handover.');
 if(s.phase==='show'&&a.type==='close')return accept({phase:'strike-delivery'});
 if(s.phase==='strike-delivery'&&a.type==='return-rack')return accept({phase:'strike'});
 if(s.phase==='strike'){
  if(a.type==='unbolt'&&!s.active){
   if(a.slot!==s.installed.at(-1))return fail('Follow the reverse game build list; choose its last numbered entry.');
   return accept({installed:s.installed.slice(0,-1),active:a.slot,bolts:s.bolts+1});
  }
  if(a.type==='return'&&s.active)return accept({placed:s.placed.filter(id=>id!==s.active),active:null,phase:s.placed.length===1?'dispatch':'strike'});
 }
 if(s.phase==='dispatch'&&a.type==='dispatch'&&s.placed.length===0&&s.bolts===job.slots.length&&s.handover)return accept({phase:'complete'});
 return fail('Finish the current game task first.');
}
export const LOGISTICS_SAVE='loadout.barrier-logistics.v1';
const validPhase=(v:unknown):v is LogisticsPhase=>typeof v==='string'&&['delivery','pair','build','collect','inspect','show','strike-delivery','strike','dispatch','complete'].includes(v);
function normaliseState(job:LogisticsJob,raw:unknown):LogisticsState|null{
 if(!raw||typeof raw!=='object')return null;
 const s=raw as LogisticsState, ids=job.slots.map(p=>p.id), validList=(v:unknown):v is string[]=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(id=>ids.includes(id));
 if(!validPhase(s.phase)||!validList(s.placed)||!validList(s.installed)||!s.installed.every(id=>s.placed.includes(id))||(s.active!==null&&!s.placed.includes(s.active))||!Number.isInteger(s.bolts)||s.bolts<0||s.bolts>ids.length||!Number.isInteger(s.mistakes)||s.mistakes<0||typeof s.crew!=='boolean'||typeof s.handover!=='boolean'||(s.turn!==0&&s.turn!==1)||(s.kind!==null&&!job.slots.some(p=>p.kind===s.kind)))return null;
 if(s.phase==='delivery')return newLogisticsState();
 if(s.bolts+s.installed.length!==ids.length||s.placed.length!==s.installed.length+(s.active?1:0)||(s.active!==null&&s.installed.includes(s.active)))return null;
 if(s.phase==='pair'&&(s.placed.length||s.crew||s.handover))return null;
 if(s.phase!=='pair'&&!s.crew)return null;
 if(['collect','inspect','show','strike-delivery'].includes(s.phase)&&(s.placed.length!==ids.length||s.active!==null))return null;
 if(['show','strike-delivery','strike','dispatch','complete'].includes(s.phase)!==s.handover)return null;
 if(['dispatch','complete'].includes(s.phase)&&s.placed.length)return null;
 if(s.phase==='build'&&s.placed.length===ids.length&&!s.active)return null;
 return s;
}
const storeKey=(id:string)=>LOGISTICS_SAVE+'.'+id;
export function readLogistics(job:LogisticsJob,storage:Pick<Storage,'getItem'>=localStorage):LogisticsState{
 try{return normaliseState(job,JSON.parse(storage.getItem(storeKey(job.id))||'null'))??newLogisticsState();}catch{return newLogisticsState();}
}
export function writeLogistics(job:LogisticsJob,s:LogisticsState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(storeKey(job.id),JSON.stringify(s));if(s.phase==='complete')storage.setItem(storeKey(job.id)+'.complete','true');}catch{/* private mode */}}
export function logisticsDone(storage:Pick<Storage,'getItem'>=localStorage){return LOGISTICS_JOBS.filter(j=>{try{return storage.getItem(storeKey(j.id)+'.complete')==='true'||readLogistics(j,storage).phase==='complete';}catch{return false;}}).map(j=>j.id);}
export function logisticsUnlocked(job:LogisticsJob,storage:Pick<Storage,'getItem'>=localStorage){return !job.prerequisite||logisticsDone(storage).includes(job.prerequisite);}
