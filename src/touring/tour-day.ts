/** First playable full-shift foundation. Game-only stock and show sequence. */
import raw from './touring-day-recipe.json';
import {EQUIPMENT_BY_ID} from '../game/equipment';
import {CargoState,type SuggestedPlacement} from '../game/board';
import {vehicleDef} from '../game/vehicles';
import {COMPONENTS} from '../truss/components';
import {CREATIVE_BY_ID,partsFor,type CreativeItem} from '../venues/creative-plan';

export type Phase='rig'|'headliner-prep'|'minor-arrival'|'minor-load'|'minor-ready'|'minor-live'|'minor-pack'|'minor-dispatch'|'headliner-ready'|'headliner-live'|'headliner-pack'|'rig-strike'|'tour-dispatch'|'complete';
export type CasePlace='vehicle'|'protected'|'stage'|'returned'|'transfer';
export type ShiftCue='early'|'staying_back'|'overtime'|'extra_hour';
export const SHIFT_CUES:readonly ShiftCue[]=['early','staying_back','overtime','extra_hour'];
export type TourCase={id:string;owner:string;typeId:string;place:CasePlace};
export type TourState={schema:1;venue:number;phase:Phase;actIndex:number;rig:number[];cases:TourCase[];completedActs:string[];sentArtists:string[];tourSent:boolean;wrong:number;manual:number;scheduleCues:ShiftCue[];repairs:Record<string,RepairStatus>};
export type RepairStatus='reported'|'diagnosed'|'restored';
export type TourFault={id:string;title:string;report:string;diagnosis:string;correct:string;options:readonly {id:string;label:string}[]};
const TOUR_FAULTS:Readonly<Record<string,TourFault>>={
 act1:{id:'speaker',title:'Stage monitor out',report:'The singer reports no sound from the left monitor. The rest of the stage is working.',diagnosis:'Game diagnostics: left monitor fault; feed and stage lighting both green. The replacement monitor is marked M-02.',correct:'monitor',options:[{id:'feed',label:'Swap virtual lighting feed'},{id:'monitor',label:'Bring matching spare M-02'},{id:'screen',label:'Replace video case'}]},
 act3:{id:'feed',title:'Tent cue feed interrupted',report:'The next cue has dropped on the tent display. The monitor and main stage are still working.',diagnosis:'Game diagnostics: tent link F-02 dark; screen and monitor green. Select the tagged spare simulated feed F-02.',correct:'feed',options:[{id:'screen',label:'Replace display cabinet'},{id:'monitor',label:'Swap the stage monitor'},{id:'feed',label:'Restore virtual feed F-02'}]}
};
export function activeFault(s:TourState):TourFault|null{return s.phase==='minor-live'?TOUR_FAULTS[activeAct(s).id]??null:null;}
export function repairStatus(s:TourState):RepairStatus|null{const fault=activeFault(s);return fault?s.repairs[fault.id]??'reported':null;}
export type TourAct=typeof raw.acts[number];
export const ACTS:readonly TourAct[]=raw.acts;
export const HEADLINER=ACTS.find(a=>a.headline)!;
export const MINOR_ACTS=raw.playOrder.filter(id=>id!==HEADLINER.id).map(id=>ACTS.find(a=>a.id===id)!);
export const VENUES=['Riverside Park','City Festival Field','Next touring arena'] as const;
export const RIG_ITEMS:readonly CreativeItem[]=[
 {key:1,assetId:'set-headline',x:0,z:-16,angle:0,height:0},
 {key:2,assetId:'set-production',x:0,z:-16,angle:0,height:0},
 {key:3,assetId:'set-pit',x:0,z:-3.4,angle:0,height:0},
 {key:4,assetId:'set-power',x:-18,z:-19,angle:0,height:0},
];
const phases:readonly Phase[]=['rig','headliner-prep','minor-arrival','minor-load','minor-ready','minor-live','minor-pack','minor-dispatch','headliner-ready','headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'];
export const STOCK_KEY='loadout.full-shift.prototype.v1';
export function manifestCases():TourCase[]{
 return ACTS.flatMap(a=>Object.entries(a.ownedCarriers).flatMap(([typeId,n])=>Array.from({length:n},(_,i)=>({id:a.id+':'+typeId+':'+(i+1),owner:a.id,typeId,place:'vehicle' as const}))));
}
export type PackedTourCase={caseId:string;placement:SuggestedPlacement};
const packingCache=new Map<string,PackedTourCase[]>();
/** Reuse the real loading game placement constraints rather than invent slots. */
export function packingPlan(actorId:string):readonly PackedTourCase[]{
 const cached=packingCache.get(actorId);if(cached)return cached;
 const act=ACTS.find(a=>a.id===actorId);if(!act)throw new Error('Unknown artist '+actorId);
 const board=new CargoState(vehicleDef(act.headline?'artic44':act.vehicle));
 const cases=manifestCases().filter(c=>c.owner===actorId).sort((a,b)=>EQUIPMENT_BY_ID[b.typeId].weightKg-EQUIPMENT_BY_ID[a.typeId].weightKg);
 const plan:PackedTourCase[]=[];
 for(const c of cases){
   const p=board.findBestPlacement(c.typeId);
   if(!p||!board.place({uid:c.id,typeId:c.typeId,pos:p.pos,up:p.up,yaw:p.yaw}).ok)throw new Error('Artist manifest cannot fit: '+actorId+' '+c.typeId);
   plan.push({caseId:c.id,placement:p});
 }
 packingCache.set(actorId,plan);return plan;
}
export function createTour(venue=0):TourState{
 return {schema:1,venue:Math.max(0,Math.floor(venue)),phase:'rig',actIndex:0,rig:RIG_ITEMS.map(()=>0),cases:manifestCases(),completedActs:[],sentArtists:[],tourSent:false,wrong:0,manual:0,scheduleCues:[],repairs:{}};
}
export function activeAct(s:TourState):TourAct{
 return s.phase.startsWith('minor-')?MINOR_ACTS[s.actIndex]??MINOR_ACTS[0]:HEADLINER;
}
export function caseContents(typeId:string){return EQUIPMENT_BY_ID[typeId]?.blueprintContents??[];}
export function actorCases(s:TourState,id:string){return s.cases.filter(c=>c.owner===id);}
export function counts(s:TourState,id:string){const items=actorCases(s,id);return {total:items.length,vehicle:items.filter(c=>c.place==='vehicle').length,protected:items.filter(c=>c.place==='protected'||c.place==='transfer').length,stage:items.filter(c=>c.place==='stage').length,returned:items.filter(c=>c.place==='returned').length};}
export function rigManifest():Record<string,number>{
 const result:Record<string,number>={};for(const item of RIG_ITEMS)for(const part of partsFor(item))result[part.id]=(result[part.id]??0)+1;return result;
}
export type Move={kind:'rig'|'case'|'advance'|'diagnose'|'repair';id?:string;manual?:boolean};
export type TourResult={state:TourState;ok:boolean;message:string};
const names=(id:string)=>EQUIPMENT_BY_ID[id]?.name??id;
function moveCase(s:TourState,id:string,manual:boolean):TourResult{
 const c=s.cases.find(x=>x.id===id),a=activeAct(s);const next={...s,cases:s.cases.map(x=>({...x})),manual:s.manual+(manual&&(s.phase==='headliner-prep'||c?.place==='transfer')?1:0)};
 if(!c||c.owner!==a.id)return refuse(s,'That belongs to another artist. Check the manifest.');
 if(!availableMoves(s).some(m=>m.id===id))return refuse(s,'Follow the marked loading order so the cases stay supported.');
 const row=next.cases.find(x=>x.id===id)!;
 if(s.phase==='headliner-prep'&&c.place==='vehicle'){row.place='protected';return accept(next,names(c.typeId)+' prepared in the headliner bay.');}
 if(s.phase==='minor-load'&&c.place==='vehicle'){row.place='transfer';return accept(next,names(c.typeId)+' unloaded into the checked handover bay.');}
 if(s.phase==='minor-load'&&c.place==='transfer'){row.place='stage';return accept(next,names(c.typeId)+' unpacked for '+a.name+' on stage.');}
 if((s.phase==='minor-pack'||s.phase==='headliner-pack')&&c.place==='stage'){row.place='transfer';return accept(next,names(c.typeId)+' packed and checked at the handover bay.');}
 if((s.phase==='minor-pack'||s.phase==='headliner-pack')&&c.place==='transfer'){row.place='returned';return accept(next,names(c.typeId)+' loaded into the correct vehicle.');}
 return refuse(s,'That case is not ready to move. Follow the shift plan.');
}
function accept(state:TourState,message:string):TourResult{return {state,ok:true,message};}
function refuse(state:TourState,message:string):TourResult{return {state:{...state,wrong:state.wrong+1},ok:false,message};}
export function availableMoves(s:TourState):Move[]{
 if(s.phase==='rig')return RIG_ITEMS.flatMap((item,i)=>s.rig[i]===0?[{kind:'rig' as const,id:String(item.key)}]:[]).slice(0,1);
 if(s.phase==='rig-strike')return RIG_ITEMS.slice().reverse().flatMap(item=>s.rig[RIG_ITEMS.indexOf(item)]===1?[{kind:'rig' as const,id:String(item.key)}]:[]).slice(0,1);
 if(s.phase==='headliner-prep'||s.phase==='minor-load'||s.phase==='minor-pack'||s.phase==='headliner-pack'){
  const want=s.phase.endsWith('pack')?'stage':'vehicle';
  const a=activeAct(s),plan=[...packingPlan(a.id)];if(want==='vehicle')plan.reverse();
  const next=plan.find(row=>s.cases.some(c=>c.id===row.caseId&&(c.place===want||c.place==='transfer')));
  return next?[{kind:'case',id:next.caseId}]:[];
 }return [];
}
export function canAdvance(s:TourState){const status=repairStatus(s);return availableMoves(s).length===0&&(!status||status==='restored');}
export function applyTourMove(s:TourState,m:Move):TourResult{
 if(m.kind==='diagnose'||m.kind==='repair'){
  const fault=activeFault(s),status=repairStatus(s);
  if(!fault||status==='restored')return refuse(s,'No live fault awaiting recovery.');
  if(m.kind==='diagnose'&&status==='reported')return accept({...s,repairs:{...s.repairs,[fault.id]:'diagnosed'}},fault.diagnosis);
  if(m.kind==='repair'&&status==='diagnosed'&&m.id===fault.correct)return accept({...s,repairs:{...s.repairs,[fault.id]:'restored'}},'Correct tagged spare fitted in the game. Cue restored!');
  return refuse(s,status==='reported'?'Read the game diagnostics first.':'Wrong spare: compare the fault status with the tag.');
 }
 if(m.kind==='case')return moveCase(s,m.id??'',m.manual!==false);
 if(m.kind==='rig'){
  if(s.phase!=='rig'&&s.phase!=='rig-strike')return refuse(s,'No rig work is scheduled right now.');
  const index=RIG_ITEMS.findIndex(i=>String(i.key)===m.id);
  if(index<0||!availableMoves(s).some(x=>x.id===m.id)||s.rig[index]!==Number(s.phase==='rig-strike'))return refuse(s,'That rig group is already in the correct state.');
  const rig=s.rig.slice();rig[index]=s.phase==='rig'?1:2;return accept({...s,rig,manual:s.manual+(m.manual===false?0:1)},s.phase==='rig'?'Rig group assembled from exact stock.':'Rig group returned to the touring manifest.');
 }
 if(!canAdvance(s))return refuse(s,activeFault(s)?'Restore the live cue before ending the act.':'Finish the marked kit jobs before moving on.');
 switch(s.phase){
  case 'rig':return accept({...s,phase:'headliner-prep'},'Prepare the headliner’s kit in its protected bay.');
  case 'headliner-prep':return accept({...s,phase:'minor-arrival'},'Headliner ready. Opening artist arriving.');
  case 'minor-arrival':return accept({...s,phase:'minor-load'},'Van in the bay. Unpack the artist’s actual cases.');
  case 'minor-load':return accept({...s,phase:'minor-ready'},'Opening set ready for cue.');
  case 'minor-ready':return accept({...s,phase:'minor-live'},'GO! The stage is live.');
  case 'minor-live':return accept({...s,phase:'minor-pack',completedActs:[...s.completedActs,activeAct(s).id]},'Act finished. Pack only this artist’s kit.');
  case 'minor-pack':return accept({...s,phase:'minor-dispatch'},'Van full with its original cases. Send it.');
  case 'minor-dispatch':{
   const sentArtists=[...s.sentArtists,activeAct(s).id];
   if(s.actIndex+1<MINOR_ACTS.length)return accept({...s,sentArtists,actIndex:s.actIndex+1,phase:'minor-arrival'},'Artist departed. Next van arrives.');
   return accept({...s,sentArtists,phase:'headliner-ready'},'Day sets cleared. Headliner is already prepared.');
  }
  case 'headliner-ready':{
   return accept({...s,phase:'headliner-live',cases:s.cases.map(c=>c.owner===HEADLINER.id&&c.place==='protected'?{...c,place:'stage'}:c)},'HEADLINER GO! Prepared kit is revealed.');
  }
  case 'headliner-live':return accept({...s,phase:'headliner-pack',completedActs:[...s.completedActs,HEADLINER.id]},'Show finished. Pack the headline backline.');
  case 'headliner-pack':return accept({...s,phase:'rig-strike'},'All artist kit is accounted for. Strike the remaining production.');
  case 'rig-strike':return accept({...s,phase:'tour-dispatch'},'Touring production and exact backline ready for dispatch.');
  case 'tour-dispatch':return accept({...s,tourSent:true,phase:'complete'},'Truck sent to the next venue. The full shift is complete.');
  case 'complete':return accept(createTour(s.venue+1),'Next destination: '+VENUES[(s.venue+1)%VENUES.length]+'.');
 }
}
export function crewBatch(s:TourState):TourResult{
 let next=s,n=0;let move=availableMoves(next)[0];if(!move)return refuse(s,'No kit work waiting.');
 while(move){const r=applyTourMove(next,{...move,manual:false});if(!r.ok)return r;next=r.state;n++;move=availableMoves(next)[0];}
 return accept(next,'Crew completed '+n+' marked kit jobs.');
}
/** Fictional forecast, independent of wall-clock time. Valid crew-assisted moves
 * save two planned minutes, manual moves cost two, errors incur ten for rework.
 * Never announce an early finish on a shift with an overdue estimate. */
export function shiftForecast(s:TourState):number{
 const jobs=s.rig.reduce((n,x)=>n+x,0)+s.cases.reduce((n,c)=>n+(c.place==='returned'?2:c.place==='vehicle'||c.place==='transfer'&&s.phase==='minor-load'?0:1),0);
 const assisted=Math.max(0,jobs-s.manual);
 return s.manual*2-assisted*2+s.wrong*10;
}
export function shiftCue(s:TourState):ShiftCue|null{
 if(!['headliner-ready','headliner-pack','tour-dispatch'].includes(s.phase))return null;
 const delta=shiftForecast(s),cue=delta>=60?'extra_hour':delta>=30?'overtime':delta>=10?'staying_back':delta<=-15?'early':null;
 return cue&&!s.scheduleCues.includes(cue)?cue:null;
}
export function phaseLabel(s:TourState):string{
 return {rig:'Morning · headline production','headliner-prep':'Headliner · prepare in the wing','minor-arrival':'Artist arrives','minor-load':'Unpack and build the set','minor-ready':'Ready for show','minor-live':'Live performance','minor-pack':'Strike & pack the van','minor-dispatch':'Send this artist’s van','headliner-ready':'Headliner ready to go','headliner-live':'Headline show','headliner-pack':'Pack headline backline','rig-strike':'Final rig strike','tour-dispatch':'Touring truck return manifest','complete':'Shift complete · next destination'}[s.phase];
}
export function advanceLabel(s:TourState):string{
 return {rig:'Headliner prep','headliner-prep':'Opening artist arrives','minor-arrival':'Unload van','minor-load':'Confirm set ready','minor-ready':'GO · SHOWTIME','minor-live':'End act · changeover','minor-pack':'Confirm van loaded','minor-dispatch':'Send van','headliner-ready':'GO · HEADLINER','headliner-live':'Finish show · load out','headliner-pack':'Strike production','rig-strike':'Check touring manifest','tour-dispatch':'Strap & send touring truck',complete:'Start next destination'}[s.phase];
}
/** Validate reachability, not simply individual case IDs. Every save must
 * describe a state attainable through the public move and advance rules. */
function validTourPhase(s:TourState):boolean{
 const minors=MINOR_ACTS.map(a=>a.id),last=minors.length-1;
 const equal=(a:string[],b:string[])=>a.length===b.length&&a.every((id,i)=>id===b[i]);
 const all=(id:string,place:CasePlace)=>actorCases(s,id).every(c=>c.place===place);
 const allMinors=(place:CasePlace)=>minors.every(id=>all(id,place));
 const rigAll=(n:number)=>s.rig.every(r=>r===n);
 const prefix=(values:number[],first:number,rest:number)=>values.every((n,i)=>n===first||n===rest&&values.slice(i).every(m=>m===rest));
 const ordered=(id:string,from:CasePlace,to:CasePlace,unpack:boolean)=>{
  const cases=actorCases(s,id);if(cases.some(c=>c.place!==from&&c.place!==to&&c.place!=='transfer')||cases.filter(c=>c.place==='transfer').length>1||(to==='protected'&&cases.some(c=>c.place==='transfer')))return false;
  if(cases.every(c=>c.place===from)||cases.every(c=>c.place===to))return true;
  const plan=[...packingPlan(id)];if(unpack)plan.reverse();
  let stillWaiting=false;for(const row of plan){const c=cases.find(x=>x.id===row.caseId)!;if(c.place===from)stillWaiting=true;else if(stillWaiting)return false;else if(c.place==='transfer')stillWaiting=true;}return true;
 };
 if(s.tourSent!==(s.phase==='complete'))return false;
 if(s.phase==='rig'||s.phase==='headliner-prep'){
  return s.actIndex===0&&s.completedActs.length===0&&s.sentArtists.length===0&&allMinors('vehicle')
   &&(s.phase==='rig'?prefix(s.rig,1,0)&&all(HEADLINER.id,'vehicle'):rigAll(1)&&ordered(HEADLINER.id,'vehicle','protected',true));
 }
 if(s.phase.startsWith('minor-')){
  const current=minors[s.actIndex],finished=minors.slice(0,s.actIndex);
  if(!rigAll(1)||!all(HEADLINER.id,'protected')||!finished.every(id=>all(id,'returned'))||!minors.slice(s.actIndex+1).every(id=>all(id,'vehicle')))return false;
  const complete=s.phase==='minor-pack'||s.phase==='minor-dispatch'?[...finished,current]:finished;
  if(!equal(s.completedActs,complete)||!equal(s.sentArtists,finished))return false;
  switch(s.phase){
   case 'minor-arrival':return all(current,'vehicle');
   case 'minor-load':return ordered(current,'vehicle','stage',true);
   case 'minor-ready':case 'minor-live':return all(current,'stage');
   case 'minor-pack':return ordered(current,'stage','returned',false);
   case 'minor-dispatch':return all(current,'returned');
  }
 }
 if(s.actIndex!==last||!allMinors('returned')||!equal(s.sentArtists,minors))return false;
 if(s.phase==='headliner-ready'||s.phase==='headliner-live')return rigAll(1)&&equal(s.completedActs,minors)&&all(HEADLINER.id,s.phase==='headliner-ready'?'protected':'stage');
 if(!equal(s.completedActs,[...minors,HEADLINER.id]))return false;
 if(s.phase==='headliner-pack')return rigAll(1)&&ordered(HEADLINER.id,'stage','returned',false);
 if(!all(HEADLINER.id,'returned'))return false;
 return s.phase==='rig-strike'?prefix(s.rig,1,2):rigAll(2);
}
/** Only exact validated saves, no arbitrary case identifiers or states. */
export function normaliseTour(rawState:unknown):TourState{
 if(!rawState||typeof rawState!=='object')return createTour();
 const s=rawState as TourState;const expected=manifestCases();
 if(s.schema!==1||!Number.isInteger(s.venue)||s.venue<0||!phases.includes(s.phase)||!Number.isInteger(s.actIndex)||s.actIndex<0||s.actIndex>=MINOR_ACTS.length||!Array.isArray(s.rig)||s.rig.length!==RIG_ITEMS.length||s.rig.some(n=>![0,1,2].includes(n))||!Array.isArray(s.cases)||s.cases.length!==expected.length||!Array.isArray(s.completedActs)||!Array.isArray(s.sentArtists)||typeof s.tourSent!=='boolean')return createTour();
 if(s.cases.some(c=>!c||typeof c!=='object'))return createTour();
 const by=new Map(s.cases.map(c=>[c.id,c]));
 if(by.size!==expected.length||expected.some(c=>{const x=by.get(c.id);return !x||x.owner!==c.owner||x.typeId!==c.typeId||!['vehicle','protected','stage','returned','transfer'].includes(x.place);}))return createTour();
 if(new Set(s.completedActs).size!==s.completedActs.length||s.completedActs.some(id=>!ACTS.some(a=>a.id===id))||new Set(s.sentArtists).size!==s.sentArtists.length||s.sentArtists.some(id=>!MINOR_ACTS.some(a=>a.id===id)))return createTour();
 if(!validTourPhase(s))return createTour();
 const repairs:Record<string,RepairStatus>={};
 const supplied=s.repairs;
 if(supplied!==undefined&&(!supplied||typeof supplied!=='object'||Array.isArray(supplied)||Object.keys(supplied).some(id=>!Object.values(TOUR_FAULTS).some(f=>f.id===id))))return createTour();
 for(const [actId,fault] of Object.entries(TOUR_FAULTS)){
  const status=supplied?.[fault.id];
  if(s.completedActs.includes(actId)){
   if(supplied!==undefined&&status!=='restored')return createTour();
   repairs[fault.id]='restored';
  }else if(activeFault(s)?.id===fault.id){
   if(status!==undefined&&!['diagnosed','restored'].includes(status))return createTour();
   if(status)repairs[fault.id]=status;
  }else if(status!==undefined)return createTour();
 }
 return {...s,repairs,scheduleCues:Array.isArray(s.scheduleCues)?[...new Set(s.scheduleCues.filter(c=>SHIFT_CUES.includes(c)))]:[],cases:expected.map(c=>({...by.get(c.id)!})),manual:Math.max(0,Number.isFinite(s.manual)?Math.round(s.manual):0),wrong:Math.max(0,Number.isFinite(s.wrong)?Math.round(s.wrong):0)};
}
export function loadTour(storage:Pick<Storage,'getItem'>=localStorage){try{return normaliseTour(JSON.parse(storage.getItem(STOCK_KEY)||'null'));}catch{return createTour();}}
export function saveTour(s:TourState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(STOCK_KEY,JSON.stringify(s));return true;}catch{return false;}}
export function validateTourCatalogue():string[]{
 const errors:string[]=[],ids=new Set(COMPONENTS.map(c=>c.id));
 for(const c of manifestCases()){const e=EQUIPMENT_BY_ID[c.typeId];if(!e?.blueprintContents?.length)errors.push('missing carrier contents '+c.typeId);else for(const content of e.blueprintContents)if(!ids.has(content.componentId)||content.count<1)errors.push('invalid contained kit '+content.componentId);}
 for(const r of RIG_ITEMS)if(!CREATIVE_BY_ID[r.assetId])errors.push('missing rig '+r.assetId);
 return [...new Set(errors)];
}
