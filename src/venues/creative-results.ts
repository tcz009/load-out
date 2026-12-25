import {EXHIBITION_CONTRACT_IDS,exhibitionContractId,type ExhibitionContractId} from './exhibition-scenarios';
import {normalizeShow,type ShowReceipt,type ShowState} from './creative-show';
import type {CreativeDraft} from './creative-plan';
import {creativeMilestones} from './creative-guide';
import type {VenueFamily} from './venue-plan';
import type {ContractRating} from './creative-contracts';
export type EventResult={projectId:string;name:string;family:VenueFamily;cost:number;pieces:number;plays:number;completedAt:number;career:boolean;rating?:ContractRating;festivalHost?:true};
type Settlement={projectId:string;family:VenueFamily;receipt:ShowReceipt};
export type EventLedger={version:1;results:EventResult[];rewarded:VenueFamily[];settlements?:Settlement[];exhibitionProgress?:ExhibitionContractId[]};
const KEY='loadout.event-results.v1';
const families:VenueFamily[]=['park','field','stadium','arena','expo'];
const rewards:Record<VenueFamily,number>={park:750,field:1250,stadium:1800,arena:1250,expo:1000};
const settlementLimit=512;
const validProject=(id:unknown):id is string=>typeof id==='string'&&/^event-[a-z0-9-]{1,48}$/.test(id);
const integer=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function normalEventLedger(raw:unknown):EventLedger{
 const l:EventLedger={version:1,results:[],rewarded:[]};
 if(!raw||typeof raw!=='object')return l;const x=raw as Partial<EventLedger>;
 if(x.version!==1)return l;
 l.rewarded=Array.isArray(x.rewarded)?families.filter(f=>x.rewarded!.includes(f)):[];
 if(Array.isArray(x.results)){const seen=new Set<string>();for(const r of x.results){if(!r||typeof r.projectId!=='string'||!/^event-[a-z0-9-]{1,48}$/.test(r.projectId)||typeof r.name!=='string'||!families.includes(r.family)||!integer(r.cost)||!integer(r.pieces)||!integer(r.plays)||!integer(r.completedAt)||typeof r.career!=='boolean'||seen.has(r.projectId))continue;seen.add(r.projectId);const rating=r.rating;const validRating=rating&&(['community','band-rush','weekender'].includes(rating.contractId)||exhibitionContractId(rating.contractId)&&r.family==='expo')&&integer(rating.score)&&rating.score<=100&&typeof rating.metBrief==='boolean'&&integer(rating.seconds)&&integer(rating.cost)&&Array.isArray(rating.reasons)&&rating.reasons.every(v=>typeof v==='string')&&typeof rating.next==='string';const {festivalHost,...rest}=r;l.results.push({...rest,...(festivalHost===true?{festivalHost:true as const}:{}),name:r.name.slice(0,48),...(rating?{rating:validRating?{...rating,reasons:rating.reasons.slice(0,4).map(v=>v.slice(0,180)),next:rating.next.slice(0,240)}:undefined}:{})});if(l.results.length>=100)break;}}
 if(Array.isArray(x.exhibitionProgress)){l.exhibitionProgress=[];for(const id of EXHIBITION_CONTRACT_IDS){if(!x.exhibitionProgress.includes(id))break;l.exhibitionProgress.push(id);}}
 if(Array.isArray(x.settlements)){
  const seen=new Set<string>();
  for(const row of x.settlements){
   if(!row||!validProject(row.projectId)||!families.includes(row.family)||seen.has(row.projectId))continue;
   const r=row.receipt;
   if(!r||!integer(r.gross)||r.gross>25200||!integer(r.cost)||r.cost>300000||!integer(r.score)||r.score>100||!integer(r.pieces)||r.pieces<1||r.pieces>24000||r.career!==true||typeof r.metBrief!=='boolean'||r.net!==r.gross-r.cost||r.metBrief&&r.score<65)continue;
   (l.settlements??=[]).push({projectId:row.projectId,family:row.family,receipt:{gross:r.gross,cost:r.cost,net:r.net,score:r.score,career:true,metBrief:r.metBrief,pieces:r.pieces}});
   seen.add(row.projectId);if(seen.size>=settlementLimit)break;
  }
 }
 return l;
}
/** Closed jobs unlock progress even if poorly budgeted; only profitable completed briefs add credits. */
export function completedShowFamilies(l:EventLedger):VenueFamily[]{return families.filter(f=>l.settlements?.some(s=>s.family===f&&s.receipt.metBrief));}
export function credits(l:EventLedger){return l.rewarded.reduce((sum,f)=>sum+rewards[f],0)+(l.settlements??[]).reduce((sum,{receipt})=>sum+(receipt.metBrief?Math.max(0,receipt.net):0),0);}
export function recordEvent(l:EventLedger,r:Omit<EventResult,'plays'|'completedAt'>,time=Date.now(),legacyBonus=true){
 const old=l.results.find(x=>x.projectId===r.projectId);
 const reward=legacyBonus&&r.career&&(!r.rating||r.rating.metBrief)&&!l.rewarded.includes(r.family)?rewards[r.family]:0;
 const result:EventResult={...r,...(r.festivalHost===true||old?.festivalHost?{festivalHost:true as const}:{}),career:r.career||old?.career===true,plays:(old?.plays??0)+1,completedAt:time};
 return {ledger:{...l,version:1 as const,results:[result,...l.results.filter(x=>x.projectId!==r.projectId)].slice(0,100),rewarded:reward?[...l.rewarded,r.family]:[...l.rewarded]},reward};
}
export function recordShow(l:EventLedger,d:CreativeDraft,state:ShowState,time=Date.now()){
 const show=normalizeShow(state,d),receipt=show?.receipt;
 if(!show||!receipt||show.phase!=='complete')return {ledger:l,reward:0,receipt:undefined,alreadySettled:false};
 const settled=l.settlements?.find(r=>r.projectId===d.projectId);
 if(settled)return {ledger:l,reward:0,receipt:settled.receipt,alreadySettled:true};
 // A credited legacy project can appear without an operations receipt. Let
 // players finish the new flow, but never pay that same project a second time.
 const legacyPaid=l.rewarded.includes(d.family)&&l.results.some(r=>r.projectId===d.projectId&&r.career&&(!r.rating||r.rating.metBrief));
 if(receipt.career&&legacyPaid)return {ledger:l,reward:0,receipt,alreadySettled:true};
 if(receipt.career&&(l.settlements?.length??0)>=settlementLimit)return {ledger:l,reward:0,receipt,alreadySettled:true};
 // Preserve the legacy result history, but do not also grant its old award.
 const result=recordEvent(l,{projectId:d.projectId,name:d.name,family:d.family,pieces:receipt.pieces,cost:receipt.cost,career:receipt.career,...(d.family==='park'&&!d.contractId&&creativeMilestones(d).every(g=>g.done)?{festivalHost:true as const}:{}),rating:show.rating?{...show.rating,score:receipt.score,metBrief:receipt.metBrief,next:receipt.metBrief?'Client brief met.':'Client brief missed during build or show operations.'}:undefined},time,false);
 const id=show.rating?.contractId;
 if(receipt.metBrief&&exhibitionContractId(id)&&d.family==='expo'){
  const progress=result.ledger.exhibitionProgress??[],idx=EXHIBITION_CONTRACT_IDS.indexOf(id);
  if(EXHIBITION_CONTRACT_IDS.slice(0,idx).every(p=>progress.includes(p)))result.ledger.exhibitionProgress=EXHIBITION_CONTRACT_IDS.filter(p=>progress.includes(p)||p===id);
 }
 if(!receipt.career)return {ledger:result.ledger,reward:0,receipt,alreadySettled:false};
 const ledger={...result.ledger,settlements:[...(l.settlements??[]),{projectId:d.projectId,family:d.family,receipt}]};
 return {ledger,reward:receipt.metBrief?Math.max(0,receipt.net):0,receipt,alreadySettled:false};
}
export function readEventLedger(storage:Pick<Storage,'getItem'>=localStorage){try{return normalEventLedger(JSON.parse(storage.getItem(KEY)||'null'));}catch{return normalEventLedger(null);}}
export function saveEventLedger(l:EventLedger,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(KEY,JSON.stringify(l));return true;}catch{return false;}}
