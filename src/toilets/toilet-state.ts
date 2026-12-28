import {hasPreviewCompletion,retainPreviewCompletion} from '../game/preview-completion';
import {ON_THE_GO,SHIFTS,STAGES,isYours,shiftOf,stageAt,tasksOf,type Kind,type Shift,type Spot,type Stage,type Task,type Unit} from './toilet-plan';
/** Rules and saved progress for the Toilet Compound. No drawing, no timing. */
export const TOILET_KEY='loadout-toilet-compound-v1';
export const COMPLETE='complete',CHOOSE='choose';
/** `at` says which mark each unit was set on while the row is going in; units of
 * a kind may go on any mark for that kind. `bang` counts units set down dead on. */
export type ToiletState={version:1;shift:number;stage:string;done:string[];at:Record<string,string>;finished:number[];hands:boolean;byHand:number;bang:number;knocks:number;over:number;turned:number};
export const initialToilets=(keep?:Pick<ToiletState,'finished'|'hands'>,shift=1,stage:string=CHOOSE):ToiletState=>({version:1,shift,stage,done:[],at:{},finished:keep?.finished??[],hands:keep?.hands??true,byHand:0,bang:0,knocks:0,over:0,turned:0});
export const startShift=(s:ToiletState,n:number)=>initialToilets(s,shiftOf(n).n,STAGES[0].id);
/** One at a time: the next shift opens when the one before it has been handed over. */
export const isOpen=(s:ToiletState,n:number)=>n===1||s.finished.includes(n-1);
export const planOf=(s:ToiletState):Shift=>shiftOf(s.shift);
export const stageOf=(s:ToiletState):Stage|undefined=>STAGES.find(x=>x.id===s.stage);
export const tasksNow=(s:ToiletState):readonly Task[]=>tasksOf(planOf(s),s.stage);
export const isPast=(s:ToiletState,stage:string)=>s.stage===COMPLETE||stageAt(s.stage)>stageAt(stage);
/** Has this piece been done, by the saved job alone? */
export function isDone(s:ToiletState,t:Task):boolean{return isPast(s,t.stage)||s.stage===t.stage&&s.done.includes(t.id);}
export const freeTask=(s:ToiletState,claimed:readonly string[]=[])=>tasksNow(s).find(t=>!s.done.includes(t.id)&&!claimed.includes(t.id));
/** The next piece to set off and whose it is, or nothing while enough are on the go. */
export function nextOff(s:ToiletState,claimed:readonly string[]=[]):{task:Task;yours:boolean}|null{
 const t=freeTask(s,claimed);return t&&claimed.length<(ON_THE_GO[t.stage]??1)?{task:t,yours:s.hands&&isYours(t)}:null;
}
export function finishTask(s:ToiletState,id:string,byHand:boolean):ToiletState{
 const list=tasksNow(s);if(!list.some(t=>t.id===id)||s.done.includes(id))return s;const next:ToiletState={...s,done:[...s.done,id],byHand:s.byHand+Number(byHand)};
 if(next.done.length<list.length)return next;const stage:string=STAGES[stageAt(s.stage)+1]?.id??COMPLETE;
 return {...next,stage,done:[],at:{},finished:stage===COMPLETE&&!s.finished.includes(s.shift)?[...s.finished,s.shift].sort():s.finished};
}
// ---- setting units down ----------------------------------------------------
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Close enough for the crew to shuffle it on to its mark, and dead on. */
export const NEAR={off:.62,turn:.5},BANG={off:.14,turn:.075};
/** Marks to fill now: one lot at a time, furthest first. */
export const freeMarks=(s:ToiletState):readonly Unit[]=>{if(s.stage!=='place')return [];const left=planOf(s).units.filter(u=>!Object.values(s.at).includes(u.id)),lot=Math.min(...left.map(u=>u.lot));return left.filter(u=>u.lot===lot);};
/** Kinds the lot going in now still needs. */
export const wanted=(s:ToiletState):ReadonlySet<Kind>=>new Set(freeMarks(s).map(u=>u.kind));
/** The mark to steer for: the one nearest that takes this kind. */
export function markFor(s:ToiletState,unit:Unit,at:{x:number;z:number}):Unit|undefined{
 return freeMarks(s).filter(m=>m.kind===unit.kind).sort((a,b)=>Math.hypot(a.mark.x-at.x,a.mark.z-at.z)-Math.hypot(b.mark.x-at.x,b.mark.z-at.z))[0];
}
export type Drop={mark?:Unit;result:'bang'|'near'|'backwards'|'wrong-mark'|'loose';off:number;turn:number};
/** What a unit set down here counts as. */
export function judge(s:ToiletState,unit:Unit,at:Spot):Drop{
 const fit=(m:Unit)=>({m,off:Math.hypot(m.mark.x-at.x,m.mark.z-at.z),turn:Math.abs(turned(at.yaw-m.mark.yaw))}),near=freeMarks(s).map(fit).filter(f=>f.off<NEAR.off).sort((a,b)=>a.off-b.off),own=near.find(f=>f.m.kind===unit.kind),f=own??near[0];
 if(!f)return {result:'loose',off:9,turn:0};const base={mark:f.m,off:f.off,turn:f.turn};
 if(!own)return {...base,result:'wrong-mark'};
 if(f.turn>Math.PI-NEAR.turn)return {...base,result:'backwards'};
 return {...base,result:f.turn>NEAR.turn?'loose':f.off<BANG.off&&f.turn<BANG.turn?'bang':'near'};
}
export const counts=(d:Drop)=>d.result==='bang'||d.result==='near'||d.result==='backwards';
export function setDown(s:ToiletState,unit:Unit,d:Drop,byHand:boolean):ToiletState{
 if(s.stage!=='place'||!d.mark||!counts(d)||s.at[unit.id])return s;
 return finishTask({...s,at:{...s.at,[unit.id]:d.mark.id},bang:s.bang+Number(byHand&&d.result==='bang'),turned:s.turned+Number(d.result==='backwards')},unit.id,byHand);
}
// ---- saving ----------------------------------------------------------------
const whole=(n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>=0;
export function validToilets(x:unknown):x is ToiletState{
 if(!x||typeof x!=='object')return false;const s=x as ToiletState;
 if(s.version!==1||typeof s.stage!=='string'||!Array.isArray(s.done)||!Array.isArray(s.finished)||typeof s.hands!=='boolean'||!s.at||typeof s.at!=='object'||![s.shift,s.byHand,s.bang,s.knocks,s.over,s.turned].every(whole)||!SHIFTS.some(p=>p.n===s.shift)||!s.finished.every(whole))return false;
 if(s.stage===COMPLETE||s.stage===CHOOSE)return !s.done.length;if(!stageOf(s))return false;const ids=tasksNow(s).map(t=>t.id),at=Object.entries(s.at),units=planOf(s).units;
 if(new Set(s.done).size!==s.done.length||s.done.length>=ids.length||!s.done.every(id=>ids.includes(id)))return false;
 return s.stage!=='place'?!at.length:at.length===s.done.length&&new Set(at.map(a=>a[1])).size===at.length&&at.every(([u,m])=>s.done.includes(u)&&units.find(x=>x.id===u)?.kind===units.find(x=>x.id===m)?.kind);
}
const finished=(x:unknown)=>validToilets(x)&&x.finished.length>0;
export function loadToilets():ToiletState{try{const s=JSON.parse(localStorage.getItem(TOILET_KEY)??'null');return validToilets(s)?s:initialToilets();}catch{return initialToilets();}}
export function saveToilets(s:ToiletState){try{retainPreviewCompletion(localStorage,TOILET_KEY,s.finished.length>0,finished);localStorage.setItem(TOILET_KEY,JSON.stringify(s));}catch{/* private browsing */}}
export const isToiletsCompleted=(storage?:Pick<Storage,'getItem'>)=>{try{return hasPreviewCompletion(storage??localStorage,TOILET_KEY,finished);}catch{return false;}};
