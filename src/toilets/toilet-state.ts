import {hasPreviewCompletion,retainPreviewCompletion} from '../game/preview-completion';
import {SHIFTS,STAGES,shiftOf,stageAt,tasksOf,type Kind,type Shift,type Spot,type Stage,type Task,type Unit} from './toilet-plan';
/** Rules and saved progress for the Toilet Compound. No drawing, no timing. */
export const TOILET_KEY='loadout-toilet-compound-v1';
export const COMPLETE='complete',CHOOSE='choose';
/** `at` says which mark each unit was set on while the row is going in; units of
 * a kind may go on any mark for that kind. `bang` counts units set down dead on. */
export type ToiletState={version:1;shift:number;stage:string;done:string[];/** Pieces of later steps done already, where the fence was ready for them. */ahead?:string[];at:Record<string,string>;finished:number[];hands:boolean;byHand:number;bang:number;knocks:number;over:number;turned:number};
export const initialToilets=(keep?:Pick<ToiletState,'finished'|'hands'>,shift=1,stage:string=CHOOSE):ToiletState=>({version:1,shift,stage,done:[],at:{},finished:keep?.finished??[],hands:keep?.hands??true,byHand:0,bang:0,knocks:0,over:0,turned:0});
export const startShift=(s:ToiletState,n:number)=>initialToilets(s,shiftOf(n).n,STAGES[0].id);
/** One at a time: the next shift opens when the one before it has been handed over. */
export const isOpen=(s:ToiletState,n:number)=>n===1||s.finished.includes(n-1);
export const planOf=(s:ToiletState):Shift=>shiftOf(s.shift);
export const stageOf=(s:ToiletState):Stage|undefined=>STAGES.find(x=>x.id===s.stage);
export const tasksNow=(s:ToiletState):readonly Task[]=>tasksOf(planOf(s),s.stage);
export const isPast=(s:ToiletState,stage:string)=>s.stage===COMPLETE||stageAt(s.stage)>stageAt(stage);
/** Has this piece been done, by the saved job alone? */
export function isDone(s:ToiletState,t:Task):boolean{return isPast(s,t.stage)||s.stage===t.stage&&s.done.includes(t.id)||!!s.ahead?.includes(t.id);}
const FENCE=stageAt('blocks');
/** Can this one be done yet? The order is the owner's, and it holds for each
 * stretch of fence by itself: a panel once both its blocks are down, a clip once
 * both its panels are up, the stands and the water once the panels by the way in are up,
 * the cloth last of all, after the water and the clips on that panel. */
export function isReady(s:ToiletState,t:Task):boolean{
 const at=stageAt(s.stage),mine=stageAt(t.stage);if(at<0||mine<at)return false;if(mine===at&&mine<FENCE)return true;if(at<FENCE||isDone(s,t))return false;
 const did=(stage:string,i:number)=>{const l=tasksOf(planOf(s),stage).find(q=>q.i===i);return !l||isDone(s,l);},all=(stage:string)=>tasksOf(planOf(s),stage).every(q=>isDone(s,q));
 switch(t.stage){
  case 'blocks':return true;
  case 'panels':return did('blocks',t.i)&&did('blocks',t.i+1);
  case 'clips':return did('panels',t.i-1)&&did('panels',t.i);
  case 'basins':{const p=planOf(s);return p.panels.every((q,i)=>q.z<p.fence.z1-.1||did('panels',i));}
  case 'water':return did('basins',t.i);
  case 'cloth':return all('water')&&did('clips',t.i)&&did('clips',t.i+1);
  default:return mine===at;
 }
}
/** Everything somebody could start on this minute, from both ends of the fence at once. */
export function openTasks(s:ToiletState,claimed:readonly string[]=[]):Task[]{
 return STAGES.slice(Math.max(0,stageAt(s.stage))).flatMap(q=>{const l=tasksOf(planOf(s),q.id);return l.map((_,i)=>l[i%2?l.length-1-(i>>1):i>>1]);}).filter(t=>!claimed.includes(t.id)&&!isDone(s,t)&&isReady(s,t));
}
export function finishTask(s:ToiletState,id:string,byHand:boolean):ToiletState{
 const now=tasksNow(s).find(t=>t.id===id),t=now??STAGES.slice(stageAt(s.stage)+1).flatMap(q=>tasksOf(planOf(s),q.id)).find(t=>t.id===id);if(!t||isDone(s,t)||!now&&!isReady(s,t))return s;
 let next:ToiletState={...s,byHand:s.byHand+Number(byHand),...now?{done:[...s.done,id]}:{ahead:[...s.ahead??[],id]}};
 // On to the next step, with whatever of it is done already; and past it, if that is all of it.
 while(next.stage!==COMPLETE&&next.done.length>=tasksNow(next).length){
  const stage:string=STAGES[stageAt(next.stage)+1]?.id??COMPLETE,ids=tasksOf(planOf(next),stage).map(q=>q.id),ahead=next.ahead??[];
  next={...next,stage,done:ahead.filter(q=>ids.includes(q)),ahead:ahead.filter(q=>!ids.includes(q)),at:{},finished:stage===COMPLETE&&!next.finished.includes(next.shift)?[...next.finished,next.shift].sort():next.finished};}
 return next;
}
// ---- setting units down ----------------------------------------------------
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Close enough for the crew to shuffle it on to its mark, and dead on. */
export const NEAR={off:.62,turn:.5},BANG={off:.14,turn:.075};
/** Marks to fill now: one lot at a time, furthest first. */
export const freeMarks=(s:ToiletState):readonly Unit[]=>{if(s.stage!=='place')return [];const left=planOf(s).units.filter(u=>!u.set&&!Object.values(s.at).includes(u.id)),lot=Math.min(...left.map(u=>u.lot));return left.filter(u=>u.lot===lot);};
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
 const ahead=s.ahead??[];if(!Array.isArray(ahead))return false;if(s.stage===COMPLETE||s.stage===CHOOSE)return !s.done.length&&!ahead.length;if(!stageOf(s))return false;const ids=tasksNow(s).map(t=>t.id),at=Object.entries(s.at),units=planOf(s).units;
 if(new Set(s.done).size!==s.done.length||s.done.length>=ids.length||!s.done.every(id=>ids.includes(id)))return false;
 const later=STAGES.slice(stageAt(s.stage)+1).flatMap(q=>tasksOf(planOf(s),q.id)).map(t=>t.id);if(new Set(ahead).size!==ahead.length||!ahead.every(id=>later.includes(id))||ahead.length&&stageAt(s.stage)<FENCE)return false;
 return s.stage!=='place'?!at.length:at.length===s.done.length&&new Set(at.map(a=>a[1])).size===at.length&&at.every(([u,m])=>s.done.includes(u)&&units.find(x=>x.id===u)?.kind===units.find(x=>x.id===m)?.kind);
}
const finished=(x:unknown)=>validToilets(x)&&x.finished.length>0;
export function loadToilets():ToiletState{try{const s=JSON.parse(localStorage.getItem(TOILET_KEY)??'null');if(validToilets(s))return s;
 // A shift saved half way through before its layout changed starts again; the shifts handed over still count.
 const over=s?.version===1&&Array.isArray(s.finished)?initialToilets({finished:s.finished,hands:s.hands!==false}):null;return over&&validToilets(over)?over:initialToilets();}catch{return initialToilets();}}
export function saveToilets(s:ToiletState){try{retainPreviewCompletion(localStorage,TOILET_KEY,s.finished.length>0,finished);localStorage.setItem(TOILET_KEY,JSON.stringify(s));}catch{/* private browsing */}}
export const isToiletsCompleted=(storage?:Pick<Storage,'getItem'>)=>{try{return hasPreviewCompletion(storage??localStorage,TOILET_KEY,finished);}catch{return false;}};
