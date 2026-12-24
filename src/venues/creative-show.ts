import {bill,CREATIVE_BY_ID,itemPartCount,showIssues,type CreativeDraft} from './creative-plan';
import {CREW_DEPARTMENTS,CREW_RATES,quote,type CrewDept,type LogisticsState} from './creative-logistics';
import type {ContractRating} from './creative-contracts';
import type {VenueFamily} from './venue-plan';

export type ShowPhase='live'|'changeover'|'strike'|'complete';
export type ShowAction='open'|'hold'|'fallback'|'ignore'|'changeover'|'rush'|'close'|'return-kit'|'call-cover';
type ShowCue={phase:ShowPhase;title:string;detail:string;options:{id:ShowAction;label:string}[]};
export type ShowReceipt={gross:number;cost:number;net:number;score:number;career:boolean;metBrief:boolean;pieces:number};
type ShowLog={action:ShowAction;staffed?:boolean};
type StrikeBatch={title:string;keys:number[];pieces:number;crew:CrewDept[];wages:number};
export type ShowState={
 version:1;projectId:string;family:VenueFamily;lockedLayout:string;career:boolean;committedCost:number;rushDeliveryCost:number;
 rating?:ContractRating;log:ShowLog[];score:number;phase:ShowPhase;operatingCost:number;returnedPieces:number;
 totalPieces:number;receipt?:ShowReceipt;cursor:number;steps:ShowCue[];batches:StrikeBatch[];counts:Record<number,number>;
};
/** Gameplay economy only. Venue packages contribute fixed fees rather than
 * reimbursing arbitrary overspending. Credits are earned on strike, not GO. */
const FEES:Record<VenueFamily,number>={park:850,field:1600,arena:1750,expo:1450,stadium:2800};
const integer=(x:unknown,min=0,max=200000):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const option=(id:ShowAction,label:string)=>({id,label});
const tally=(s:ShowState)=>Math.max(0,Math.min(100,s.score));
function signature(d:CreativeDraft){return JSON.stringify([d.projectId,d.family,d.seed,d.practice,d.contractId??null,d.items.map(i=>[i.key,i.assetId,i.x,i.z,i.angle,i.height,i.quantity??null])]);}
function batches(d:CreativeDraft):StrikeBatch[]{
 const defs=['Clear production kit','Strike structures and venue kit','Return ground and site kit'];
 const out=defs.map(title=>({title,keys:[] as number[],pieces:0,crew:[] as CrewDept[],wages:0}));
 for(const item of d.items){
  const tags=CREATIVE_BY_ID[item.assetId]?.tags??[];
  const quoted=quote(d.logistics!,item);
  const idx=item.height>0||tags.some(t=>['audio','lighting','screen','backline'].includes(t))&&!tags.some(t=>t==='stage'||t==='expo')?0:
      ['rigging','production','seating','exhibition'].includes(quoted.dept)?1:2;
  const b=out[idx];b.keys.push(item.key);b.pieces+=quoted.pieces;
  if(!b.crew.includes(quoted.dept))b.crew.push(quoted.dept);
 }
 // Rates already define the relative cost of departments across the game.
 // Strike quotes stay stable when reloading or exchanging a saved project.
 for(const b of out)b.wages=Math.ceil(b.pieces*.48)+b.crew.reduce((n,c)=>n+CREW_RATES[c]*7,0);
 return out.filter(b=>b.pieces>0);
}
function sequence(d:CreativeDraft,kit:StrikeBatch[]):ShowCue[]{
 const expo=d.family==='expo';
 const tags=new Set(d.items.flatMap(i=>CREATIVE_BY_ID[i.assetId]?.tags??[]));
 const displayFault=tags.has('screen')&&((d.seed>>>0)%2===0||expo);
 const fault=displayFault?
  {title:'Screen signal dropped',detail:'The display has lost its feed. Keep the audience informed while you choose how to recover.'}:
  expo?{title:'Stand lighting fault',detail:'One exhibition section has lost its lights. Affected stands can be held while visitors continue elsewhere.'}:
  {title:'PA channel dropped',detail:'One channel has gone quiet. Hold the affected segment, use the backup mix or carry on with the fault.'};
 return [
  {phase:'live',title:expo?'Open the doors':'Take the opening cue',detail:expo?'Hand the floor to the venue crew.':'Start the first set. The client expects a clean opening.',options:[option('open',expo?'Open the exhibition':'Call the opening cue')]},
  {phase:'live',...fault,options:[option('hold','Hold affected segment and fix'),option('fallback','Switch to backup service'),option('ignore','Carry on with the fault')]},
  {phase:'changeover',title:expo?'Reset the visitor floor':'Turn around for the next act',
   detail:expo?'The next exhibitor slot is due. The crew needs time to check the floor.':'The next act is ready. Give the crew a checked handover or rush the changeover.',
   options:[option('changeover',expo?'Check and reset the floor':'Confirm the checked handover'),option('rush','Rush the changeover')]},
  {phase:'live',title:expo?'Close the exhibition':'Call the final cue',detail:'Close the event before any hire stock returns.',options:[option('close',expo?'Clear the visitor floor':'End the show')]},
  ...kit.map((b):ShowCue=>({phase:'strike',title:b.title,detail:b.pieces+' pieces · '+b.crew.join(', ')+' crew · '+b.wages+' credits for the return.',options:[option('return-kit','Return this kit'),option('call-cover','Call in cover and return (+35 credits)')]}))
 ];
}
function cleanRating(r:unknown,contractId:CreativeDraft['contractId']):ContractRating|undefined{
 if(!r||typeof r!=='object'||!contractId)return undefined;
 const x=r as ContractRating;
 if(x.contractId!==contractId||!integer(x.score,0,100)||typeof x.metBrief!=='boolean'||!integer(x.seconds)||!integer(x.cost)||!Array.isArray(x.reasons)||typeof x.next!=='string')return undefined;
 return {contractId:x.contractId,score:x.score,metBrief:x.metBrief,seconds:x.seconds,cost:x.cost,reasons:x.reasons.filter((a):a is string=>typeof a==='string').slice(0,4).map(a=>a.slice(0,180)),next:x.next.slice(0,240)};
}
export function startShow(d:CreativeDraft,committedCost:number,eligibleCareer:boolean,rating?:ContractRating):ShowState|null{
 if(!d.logistics||d.logistics.jobs.length||showIssues(d).length||!integer(committedCost,0,d.practice?1000000:200000)||committedCost<bill(d.items).total+d.logistics.rushFeesPaid)return null;
 const kit=batches(d),counts=Object.fromEntries(d.items.map(i=>[i.key,itemPartCount(i)]));
 const steps=sequence(d,kit),clean=cleanRating(rating,d.contractId);
 if(d.contractId&&!clean)return null;
 return {version:1,projectId:d.projectId,family:d.family,lockedLayout:signature(d),career:eligibleCareer===true&&!d.practice,
  committedCost,rushDeliveryCost:d.logistics.rushFeesPaid,rating:clean,log:[],score:clean?.score??100,phase:'live',operatingCost:0,returnedPieces:0,
  totalPieces:kit.reduce((n,b)=>n+b.pieces,0),cursor:0,steps,batches:kit,counts};
}
export function showStep(s:ShowState):ShowCue{
 return s.steps[s.cursor]??{phase:'complete',title:'Job closed',detail:'All installed hire kit has been returned. Review your settlement.',options:[]};
}
function played(s:ShowState,a:ShowAction,staffed?:boolean):{state:ShowState;message:string}{
 const step=showStep(s);
 if(!step.options.some(o=>o.id===a))return {state:s,message:'That action is not available at this point in the show.'};
 if(a==='return-kit'&&!staffed)return {state:s,message:'A required department has no crew. Call in cover to return this kit.'};
 const t={...s,log:[...s.log,{action:a,...(a==='return-kit'?{staffed:true}:{})}],cursor:s.cursor+1};
 const notes:Partial<Record<ShowAction,string>>={
  open:'Opening cue complete.',hold:'The affected segment was held and the fault cleared. +25 operating credits.',fallback:'Backup service is in use. The client noticed the change. +10 operating credits.',
  ignore:'The event carried on with the fault. Client score down.',changeover:'Do not rush the handover: crew check complete. +15 operating credits.',rush:'The changeover ran without a full check. Client score down.',close:'Event closed to the public. Return all hire kit next.'
 };
 if(a==='hold')t.operatingCost+=25;
 if(a==='fallback'){t.operatingCost+=10;t.score-=6;}
 if(a==='ignore')t.score-=28;
 if(a==='changeover')t.operatingCost+=15;
 if(a==='rush')t.score-=16;
 let message=notes[a]??'';
 if(step.phase==='strike'){
  const b=s.batches[s.cursor-4]!;
  t.operatingCost+=b.wages+(a==='call-cover'?35:0);
  t.returnedPieces+=b.pieces;
  message=b.pieces+' pieces returned'+(a==='call-cover'?' with cover crew.':'.');
 }
 t.phase=showStep(t).phase;
 if(t.phase==='complete'){
  const score=tally(t),metBrief=(t.rating?.metBrief??true)&&score>=65;
  const cost=t.committedCost+t.operatingCost;
  const gross=t.career?Math.floor((Math.min(t.committedCost-t.rushDeliveryCost,FEES[t.family]*8)+FEES[t.family])*score/100):0;
  t.receipt={gross,cost,net:t.career?gross-cost:0,score,career:t.career,metBrief,pieces:t.totalPieces};
 }
 return {state:t,message};
}
export function advanceShow(s:ShowState,action:ShowAction,crew:LogisticsState['crew']){
 const b=s.batches[s.cursor-4],staffed=!!b&&b.crew.every(c=>CREW_DEPARTMENTS.includes(c)&&crew[c]>0);
 return played(s,action,staffed);
}
/** Return the exact number of physical parts left for a booked item. */
export function showItemRemaining(s:ShowState,key:number):number|undefined{
 if(!Object.hasOwn(s.counts,key))return undefined;
 return s.batches.slice(0,Math.max(0,s.cursor-4)).some(b=>b.keys.includes(key))?0:s.counts[key];
}
/** Replay decisions against the sanitized saved layout; never trust derived
 * state, receipts, counters, returned kit or phases from serialized data. */
export function normalizeShow(raw:unknown,d:CreativeDraft):ShowState|undefined{
 if(!raw||typeof raw!=='object')return undefined;
 const x=raw as Partial<ShowState>;
 if(x.version!==1||x.lockedLayout!==signature(d)||!integer(x.committedCost,0,d.practice?1000000:200000)||!Array.isArray(x.log)||typeof x.career!=='boolean')return undefined;
 let state=startShow(d,x.committedCost,x.career,x.rating);
 if(!state||x.log.length>state.steps.length)return undefined;
 for(const l of x.log){
  if(!l||typeof l!=='object')return undefined;
  const r=played(state,l.action,l.staffed===true);
  if(r.state===state)return undefined;
  state=r.state;
 }
 return state;
}

