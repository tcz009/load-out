import {careerAwardCredits,readCareerAwards} from '../game/career-rewards';
import {readSave} from '../game/save';
import {totalStars} from '../game/progression';
import {completedShowFamilies,credits,readEventLedger} from './creative-results';
import type {VenueFamily} from './venue-plan';
export const DEPARTMENTS=['Forklift','Truss construction','Telehandler','Flooring','Barriers','Rigging','Cable','LED','Power','Seating','Soundcheck','Patch','Show control','Followspot','Site access','Exhibition'] as const;
export type Department=typeof DEPARTMENTS[number];
const KEY='loadout.event-builder.training.v1';
export function trained(raw:unknown):Department[]{return Array.isArray(raw)?DEPARTMENTS.filter(d=>raw.includes(d)):[];}
export function readTraining(storage:Pick<Storage,'getItem'>=localStorage){try{const list=trained(JSON.parse(storage.getItem(KEY)||'[]'));const add=(d:Department)=>{if(!list.includes(d))list.push(d);};const parse=(k:string)=>{try{return JSON.parse(storage.getItem(k)||'null');}catch{return null;}};const fork=parse('loadout.forklift.v1');if(Object.values(fork?.stars??{}).some(n=>typeof n==='number'&&n>0))add('Forklift');const truss=parse('loadout.truss.v1');if(Object.values(truss?.best??{}).some(r=>typeof (r as {stars?:number})?.stars==='number'&&((r as {stars:number}).stars)>0))add('Truss construction');if(storage.getItem('loadout-seating-conference')==='1')add('Seating');if(readEventLedger(storage).exhibitionProgress?.includes('expo-small'))add('Exhibition');return DEPARTMENTS.filter(d=>list.includes(d));}catch{return [];}}
export function markCrew(d:Department){try{const list=readTraining();if(!list.includes(d))localStorage.setItem(KEY,JSON.stringify([...list,d]));}catch{/* optional browser persistence */}}
export const CORE_DEPARTMENTS=['Forklift','Truss construction','Barriers','Power'] as const;
export function creativeCareer(stars:number,departments:readonly Department[],earnedCredits=0,completedVenues:readonly VenueFamily[]=[]){
 const completed=new Set(trained(departments));const trainedList=DEPARTMENTS.filter(d=>completed.has(d));
 const advanced=stars>=8&&DEPARTMENTS.every(d=>completed.has(d)),unlocked=stars>=3&&CORE_DEPARTMENTS.every(d=>completed.has(d));
 const settledVenues=new Set(completedVenues);const paidPath=settledVenues.has('park');
 return {stars,trained:trainedList,missing:DEPARTMENTS.filter(d=>!completed.has(d)),coreMissing:CORE_DEPARTMENTS.filter(d=>!completed.has(d)),unlocked,advanced,paidPath,settledVenueCount:settledVenues.size,budget:12000+Math.min(300,Math.max(0,stars))*150+completed.size*1200+Math.max(0,earnedCredits)};
}
export function careerVenueAllowed(c:ReturnType<typeof creativeCareer>,family:VenueFamily){return c.advanced||c.unlocked&&(family==='park'||(c.paidPath&&(family!=='stadium'||c.settledVenueCount>=2)));}
export function currentCreativeCareer(){const ledger=readEventLedger();return creativeCareer(totalStars(readSave()),readTraining(),credits(ledger)+careerAwardCredits(readCareerAwards()),completedShowFamilies(ledger));}

/** Describe the same unlock predicate used by the actual venue selection. */
export function careerPathText(c:ReturnType<typeof creativeCareer>){
 if(c.advanced||c.unlocked&&c.paidPath&&c.settledVenueCount>=2)return 'All event career venues unlocked.';
 if(c.unlocked&&c.paidPath)return 'Park, field, arena and expo career unlocked. Complete one more different venue to unlock stadium.';
 if(c.unlocked)return 'Park career unlocked. Finish a park show and return all hire kit with the client brief met to unlock field, arena and expo.';
 return 'Earn three stars and four core qualifications: Forklift, Truss, Barriers and Power. Practice is free.';
}
