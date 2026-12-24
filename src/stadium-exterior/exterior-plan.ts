/** Fictional numbered tile-matching game. Not a real venue map, route design
 * or professional crowd management / forklift handling instruction. */
export const BATCHES=['01','02','03','04','05','06','07','08','09','10'] as const;
export type Batch=typeof BATCHES[number];
export const crossingFor=(b:Batch|null)=>b==='01'||b==='05'||b==='09'?'Fan marker':b==='02'||b==='06'||b==='10'?'Delivery bike marker':null;
export const BATCH_SIZE=4,TOTAL=BATCHES.length*BATCH_SIZE;
export type Turn='across'|'along';
export type Segment={id:string;label:string;count:2|4|6|8;turn:Turn;zone:'blue'|'amber';replacement?:boolean};
export const SEGMENTS:readonly Segment[]=[
 {id:'a-short',label:'Blue 01',count:2,turn:'along',zone:'blue'},
 {id:'a-long',label:'Blue 02',count:8,turn:'across',zone:'blue'},
 {id:'a-mid',label:'Blue 03',count:4,turn:'across',zone:'blue'},
 {id:'a-six',label:'Blue 04',count:6,turn:'along',zone:'blue'},
 {id:'b-short',label:'Amber 01',count:2,turn:'across',zone:'amber'},
 {id:'b-long',label:'Amber 02',count:8,turn:'along',zone:'amber'},
 {id:'b-mid',label:'Amber 03',count:4,turn:'along',zone:'amber'},
 {id:'b-six',label:'Amber 04',count:6,turn:'across',zone:'amber'},
 {id:'a-out',label:'Blue 05',count:8,turn:'along',zone:'blue',replacement:true},
 {id:'b-out',label:'Amber 05',count:8,turn:'across',zone:'amber',replacement:true},
];
export const IN_SEGMENTS=SEGMENTS.filter(s=>!s.replacement);
export const OUT_SEGMENTS=SEGMENTS.filter(s=>s.replacement||s.count!==8);
export const CHANGES=IN_SEGMENTS.filter(s=>s.count===8);
export type Phase='delivery'|'arrival-build'|'arrival'|'change'|'egress'|'clear'|'return'|'complete';
export type Action={type:'load'|'travel'|'deliver'|'return';batch:Batch;bay:Batch}|{type:'assist'|'assist-return'|'hold'|'rush'|'spot'}|{type:'fit';id:string;count:number;turn:Turn}|{type:'remove';id:string}|{type:'advance'};
export type ExteriorState={phase:Phase;transport:'yard'|'flatbed'|'crossing'|'stadium';active:Batch|null;banksmanReady:boolean;delivered:Batch[];installed:string[];removed:string[];returned:Batch[];moves:number;mistakes:number;history:Action[]};
export const initialExterior=():ExteriorState=>({phase:'delivery',transport:'yard',active:null,banksmanReady:false,delivered:[],installed:[],removed:[],returned:[],moves:0,mistakes:0,history:[]});
export const panelsInstalled=(s:ExteriorState)=>s.installed.reduce((n,id)=>n+(SEGMENTS.find(p=>p.id===id)?.count??0),0);
export const panelsAvailable=(s:ExteriorState)=>s.delivered.length*BATCH_SIZE-panelsInstalled(s)-s.returned.length*BATCH_SIZE;
export const isFinished=(s:ExteriorState)=>s.phase==='complete';
export const scoreExterior=(s:ExteriorState)=>isFinished(s)?Math.max(0,100-5*s.mistakes):0;
export function exteriorStep(s:ExteriorState,a:Action):{state:ExteriorState;issue?:string}{
 const fail=(issue:string)=>({state:{...s,mistakes:s.mistakes+1},issue});
 const ok=(patch:Partial<ExteriorState>)=>({state:{...s,...patch,moves:s.moves+1,history:[...s.history,a]}});
 if(s.phase==='complete')return {state:s,issue:'Shift already complete.'};
 if(a.type==='spot'){
  if(!(s.phase==='delivery'&&(s.transport==='yard'||s.transport==='stadium')||s.phase==='return')||s.banksmanReady)return fail('Banksman ready check only belongs to the next virtual lift.');
  return ok({banksmanReady:true});
 }
 if(a.type==='load'){
  if(!s.banksmanReady)return fail('Wait for the game banksman ready marker first.');
  if(s.phase!=='delivery'||s.transport!=='yard'||a.batch!==BATCHES[s.delivered.length]||a.bay!==a.batch)return fail('Choose the next tagged yard stillage on the flatbed manifest.');
  return ok({active:a.batch,transport:'flatbed',banksmanReady:false});
 }
 if(a.type==='travel'){
  if(s.phase!=='delivery'||s.transport!=='flatbed'||s.active!==a.batch||a.bay!==a.batch)return fail('Load the tagged batch before dispatch.');
  return ok({transport:crossingFor(s.active)?'crossing':'stadium'});
 }
 if(a.type==='hold'||a.type==='rush'){
  if(s.phase!=='delivery'||s.transport!=='crossing')return fail('No game crossing marker active.');
  return a.type==='hold'?ok({transport:'stadium'}):fail('Game crossing occupied. Hold for the marker to clear.');
 }
 if(a.type==='deliver'){
  if(!s.banksmanReady)return fail('Wait for the game banksman ready marker first.');
  if(s.phase!=='delivery'||s.transport!=='stadium'||s.active!==a.batch||a.batch!==a.bay||s.delivered.includes(a.batch))return fail('Match the stillage tag to its labelled game bay after dispatch.');
  const delivered=[...s.delivered,a.batch];return ok({delivered,active:null,banksmanReady:false,transport:'yard',phase:delivered.length===BATCHES.length?'arrival-build':s.phase});
 }
 if(a.type==='assist'){
  if(s.phase!=='delivery'||s.transport!=='yard'||s.delivered.length<2)return fail('Complete two manual yard-to-stadium runs before crew assist.');
  const delivered=[...s.delivered,...BATCHES.slice(s.delivered.length,s.delivered.length+2)];return ok({delivered,banksmanReady:false,phase:delivered.length===BATCHES.length?'arrival-build':s.phase});
 }
 if(a.type==='fit'){
  const p=SEGMENTS.find(t=>t.id===a.id);
  if(!p||s.installed.includes(p.id)||!(s.phase==='arrival-build'&&!p.replacement||s.phase==='change'&&p.replacement))return fail('Choose an unused segment on the current drawing.');
  if(s.phase==='change'&&!s.removed.includes(CHANGES.find(t=>t.zone===p.zone)!.id))return fail('Collect the earlier segment carrying this colour first.');
  if(p.count!==a.count||p.turn!==a.turn)return fail('Match the drawn game count and arrow.');
  if(panelsAvailable(s)<p.count)return fail('Not enough panels staged. Collect or deliver the required stock.');
  const installed=[...s.installed,p.id];
  return ok({installed,phase:s.phase==='arrival-build'&&IN_SEGMENTS.every(t=>installed.includes(t.id))?'arrival':s.phase==='change'&&OUT_SEGMENTS.every(t=>installed.includes(t.id))?'egress':s.phase});
 }
 if(a.type==='remove'){
  const p=SEGMENTS.find(t=>t.id===a.id);
  if(!p||!s.installed.includes(p.id)||!(s.phase==='change'&&CHANGES.includes(p)||s.phase==='clear'))return fail('Only remove a segment called for by this game stage.');
  const installed=s.installed.filter(id=>id!==p.id),removed=[...s.removed,p.id];
  return ok({installed,removed,phase:s.phase==='clear'&&installed.length===0?'return':s.phase});
 }
 if(a.type==='assist-return'){
  if(s.phase!=='return'||s.returned.length<2||panelsAvailable(s)<BATCH_SIZE)return fail('Return two tagged stillages yourself first.');
  const returned=[...s.returned,...BATCHES.filter(b=>!s.returned.includes(b)).slice(0,2)];return ok({returned,banksmanReady:false,phase:returned.length===BATCHES.length?'complete':'return'});
 }
 if(a.type==='return'){
  if(!s.banksmanReady)return fail('Wait for the game banksman ready marker first.');
  if(s.phase!=='return'||!BATCHES.includes(a.batch)||a.batch!==a.bay||s.returned.includes(a.batch)||panelsAvailable(s)<BATCH_SIZE)return fail('Return four available panels on the matching labelled stillage.');
  const returned=[...s.returned,a.batch];return ok({returned,banksmanReady:false,phase:returned.length===BATCHES.length?'complete':'return'});
 }
 if(a.type==='advance'){
  if(s.phase==='arrival')return ok({phase:'change'});
  if(s.phase==='egress')return ok({phase:'clear'});
  return fail('The current drawing or manifest is not complete.');
 }
 return fail('Unknown game action.');
}
export const EXTERIOR_KEY='loadout.stadium-exterior.v1';
export type ExteriorRecord={best:number;plays:number;complete:boolean};
export function normalExterior(raw:unknown):ExteriorState{
 if(!raw||typeof raw!=='object')return initialExterior();const q=raw as Partial<ExteriorState>;
 if(!Array.isArray(q.history)||q.history.length>100||!Number.isSafeInteger(q.mistakes)||q.mistakes!<0||q.mistakes!>10000)return initialExterior();
 let s=initialExterior();
 for(const a of q.history){if(!a||typeof a!=='object')return initialExterior();const x=exteriorStep(s,a);if(x.issue)return initialExterior();s=x.state;}
 return {...s,mistakes:q.mistakes!};
}
export function readExterior(storage:Pick<Storage,'getItem'>=localStorage){try{return normalExterior(JSON.parse(storage.getItem(EXTERIOR_KEY)??'null'));}catch{return initialExterior();}}
export function writeExterior(s:ExteriorState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(EXTERIOR_KEY,JSON.stringify(s));}catch{/* optional local game save */}}
export function readExteriorRecord(storage:Pick<Storage,'getItem'>=localStorage):ExteriorRecord{
 try{const r=JSON.parse(storage.getItem(EXTERIOR_KEY+'.record')??'null');if(r&&Number.isInteger(r.best)&&r.best>=0&&r.best<=100&&Number.isInteger(r.plays)&&r.plays>0&&r.complete===true)return r;}catch{/* optional */}
 return {best:0,plays:0,complete:false};
}
export function recordExterior(s:ExteriorState,storage:Pick<Storage,'getItem'|'setItem'>=localStorage):ExteriorRecord{
 const old=readExteriorRecord(storage);if(!isFinished(s))return old;
 const r={best:Math.max(old.best,scoreExterior(s)),plays:old.plays+1,complete:true};try{storage.setItem(EXTERIOR_KEY+'.record',JSON.stringify(r));}catch{/* optional */}
 return r;
}
