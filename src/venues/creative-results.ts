import type {VenueFamily} from './venue-plan';
import type {ContractRating} from './creative-contracts';
export type EventResult={projectId:string;name:string;family:VenueFamily;cost:number;pieces:number;plays:number;completedAt:number;career:boolean;rating?:ContractRating};
export type EventLedger={version:1;results:EventResult[];rewarded:VenueFamily[]};
const KEY='loadout.event-results.v1';
const families:VenueFamily[]=['park','field','stadium','arena','expo'];
const rewards:Record<VenueFamily,number>={park:750,field:1250,stadium:1800,arena:1250,expo:1000};
const integer=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function normalEventLedger(raw:unknown):EventLedger{
 const l:EventLedger={version:1,results:[],rewarded:[]};
 if(!raw||typeof raw!=='object')return l;const x=raw as Partial<EventLedger>;
 if(x.version!==1)return l;
 l.rewarded=Array.isArray(x.rewarded)?families.filter(f=>x.rewarded!.includes(f)):[];
 if(Array.isArray(x.results)){const seen=new Set<string>();for(const r of x.results){if(!r||typeof r.projectId!=='string'||!/^event-[a-z0-9-]{1,48}$/.test(r.projectId)||typeof r.name!=='string'||!families.includes(r.family)||!integer(r.cost)||!integer(r.pieces)||!integer(r.plays)||!integer(r.completedAt)||typeof r.career!=='boolean'||seen.has(r.projectId))continue;seen.add(r.projectId);const rating=r.rating;const validRating=rating&&['community','band-rush','weekender'].includes(rating.contractId)&&integer(rating.score)&&rating.score<=100&&typeof rating.metBrief==='boolean'&&integer(rating.seconds)&&integer(rating.cost)&&Array.isArray(rating.reasons)&&rating.reasons.every(v=>typeof v==='string')&&typeof rating.next==='string';l.results.push({...r,name:r.name.slice(0,48),...(rating?{rating:validRating?{...rating,reasons:rating.reasons.slice(0,4).map(v=>v.slice(0,180)),next:rating.next.slice(0,240)}:undefined}:{})});if(l.results.length>=100)break;}}
 return l;
}
export function credits(l:EventLedger){return l.rewarded.reduce((sum,f)=>sum+rewards[f],0);}
export function recordEvent(l:EventLedger,r:Omit<EventResult,'plays'|'completedAt'>,time=Date.now()){
 const old=l.results.find(x=>x.projectId===r.projectId);
 const reward=r.career&&(!r.rating||r.rating.metBrief)&&!l.rewarded.includes(r.family)?rewards[r.family]:0;
 const result:EventResult={...r,career:r.career||old?.career===true,plays:(old?.plays??0)+1,completedAt:time};
 return {ledger:{version:1 as const,results:[result,...l.results.filter(x=>x.projectId!==r.projectId)].slice(0,100),rewarded:reward?[...l.rewarded,r.family]:[...l.rewarded]},reward};
}
export function readEventLedger(storage:Pick<Storage,'getItem'>=localStorage){try{return normalEventLedger(JSON.parse(storage.getItem(KEY)||'null'));}catch{return normalEventLedger(null);}}
export function saveEventLedger(l:EventLedger,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(KEY,JSON.stringify(l));return true;}catch{return false;}}
