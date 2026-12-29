import {hasPreviewCompletion,retainPreviewCompletion} from '../game/preview-completion';
import {BIG,SHIFTS,STAGES,bigFor,shiftOf,stageAt,tasksOf,type Shift,type Spot,type Stage,type Task} from './refuse-plan';
/** Rules, stars and saved progress for the Rubbish Round. No drawing, no timing. */
export const REFUSE_KEY='loadout-rubbish-round-v1';
export const COMPLETE='complete',CHOOSE='choose';
/** `at` is where the lorry was really stopped, in whole millimetres and milliradians. */
export type RefuseState={version:1;shift:number;stage:string;done:string[];at:{x:number;z:number;yaw:number}|null;finished:number[];stars:Record<string,number>;hands:boolean;byHand:number;bang:number;knocks:number;spills:number;slams:number;seconds:number};
export const initialRefuse=(keep?:Pick<RefuseState,'finished'|'hands'|'stars'>,shift=1,stage:string=CHOOSE):RefuseState=>({version:1,shift,stage,done:[],at:null,finished:keep?.finished??[],stars:keep?.stars??{},hands:keep?.hands??true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0});
export const startShift=(s:RefuseState,n:number)=>initialRefuse(s,shiftOf(n).n,STAGES[0].id);
/** The next shift opens when the one before it is off site. */
export const isOpen=(s:RefuseState,n:number)=>n===1||s.finished.includes(n-1);
export const planOf=(s:RefuseState):Shift=>shiftOf(s.shift);
export const stageOf=(s:RefuseState):Stage|undefined=>STAGES.find(x=>x.id===s.stage);
export const tasksNow=(s:RefuseState):readonly Task[]=>tasksOf(planOf(s),s.stage);
export const isPast=(s:RefuseState,stage:string)=>s.stage===COMPLETE||stageAt(s.stage)>stageAt(stage);
export const isDone=(s:RefuseState,t:Task)=>isPast(s,t.stage)||s.stage===t.stage&&s.done.includes(t.id);
export const lorryAt=(s:RefuseState):Spot|null=>s.at&&{x:s.at.x/1000,z:s.at.z/1000,yaw:s.at.yaw/1000};
export const putLorry=(s:RefuseState,p:Spot):RefuseState=>({...s,at:{x:Math.round(p.x*1000),z:Math.round(p.z*1000),yaw:Math.round(p.yaw*1000)}});
/** Every bag, where it is by the saved job alone: nothing appears and nothing goes missing. */
export function bagCount(s:RefuseState){
 const p=planOf(s),bags=tasksOf(p,'bags'),big=tasksOf(p,'bins'),out=s.stage===COMPLETE,inBig=p.big.map(()=>0);let site=0,lorry=0;
 for(const t of bags){if(!isDone(s,t)){site++;continue;}const b=bigFor(p,t.i);if(isDone(s,big[b]))lorry++;else inBig[b]++;}
 return {total:bags.length,site,inBig,lorry:out?0:lorry,gone:out?lorry:0};
}
/** Which of the three heaps shows for this many bags. */
export const levelFor=(bags:number)=>bags?Math.min(3,Math.ceil(bags*3/BIG.holds)):0;
/** Three for a clean, quick round. Knocks, spills and slamming a bin down each cost; nobody ever gets none. */
export function starsFor(s:RefuseState):number{const p=planOf(s),bad=Math.max(0,s.knocks-1)+s.spills+s.slams;return bad===0&&s.seconds<=p.seconds?3:bad<=2+s.shift&&s.seconds<=p.seconds*1.8?2:1;}
export function finishTask(s:RefuseState,id:string,byHand:boolean):RefuseState{
 const all=tasksNow(s);if(!all.some(t=>t.id===id)||s.done.includes(id))return s;const next:RefuseState={...s,done:[...s.done,id],byHand:s.byHand+Number(byHand)};
 if(next.done.length<all.length)return next;const stage:string=STAGES[stageAt(s.stage)+1]?.id??COMPLETE,over=stage===COMPLETE,k=String(s.shift);
 return {...next,stage,done:[],finished:over&&!s.finished.includes(s.shift)?[...s.finished,s.shift].sort():s.finished,stars:over?{...s.stars,[k]:Math.max(s.stars[k]??0,starsFor(next))}:s.stars};
}
// ---- saving --------------------------------------------------------------------
const whole=(n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>=0;
export function validRefuse(x:unknown):x is RefuseState{
 if(!x||typeof x!=='object')return false;const s=x as RefuseState;
 if(s.version!==1||typeof s.stage!=='string'||!Array.isArray(s.done)||!Array.isArray(s.finished)||typeof s.hands!=='boolean'||!s.stars||typeof s.stars!=='object'||![s.shift,s.byHand,s.bang,s.knocks,s.spills,s.slams,s.seconds].every(whole)||!SHIFTS.some(p=>p.n===s.shift)||!s.finished.every(n=>SHIFTS.some(p=>p.n===n))||!Object.entries(s.stars).every(([k,v])=>SHIFTS.some(p=>String(p.n)===k)&&whole(v)&&v<4))return false;
 const a=s.at;if(a!==null&&(typeof a!=='object'||![a.x,a.z,a.yaw].every(Number.isSafeInteger)))return false;
 if(s.stage===COMPLETE||s.stage===CHOOSE)return !s.done.length;if(!stageOf(s)||(stageAt(s.stage)>stageAt('reverse'))!==(a!==null))return false;
 // Close to where it should have stopped, or the bins would be hooked on to thin air.
 if(a){const p=planOf(s).stop;if(Math.hypot(a.x/1000-p.x,a.z/1000-p.z)>1||Math.abs(a.yaw/1000-p.yaw)>.2)return false;}
 const ids=tasksNow(s).map(t=>t.id);return new Set(s.done).size===s.done.length&&s.done.length<ids.length&&s.done.every(id=>ids.includes(id));
}
const finished=(x:unknown)=>validRefuse(x)&&x.finished.length>0;
export function loadRefuse():RefuseState{try{const s=JSON.parse(localStorage.getItem(REFUSE_KEY)??'null');return validRefuse(s)?s:initialRefuse();}catch{return initialRefuse();}}
export function saveRefuse(s:RefuseState){try{retainPreviewCompletion(localStorage,REFUSE_KEY,s.finished.length>0,finished);localStorage.setItem(REFUSE_KEY,JSON.stringify(s));}catch{/* private browsing */}}
export const isRefuseCompleted=(storage?:Pick<Storage,'getItem'>)=>{try{return hasPreviewCompletion(storage??localStorage,REFUSE_KEY,finished);}catch{return false;}};
