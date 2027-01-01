import {hasPreviewCompletion,retainPreviewCompletion} from '../game/preview-completion';
import {STAGES,TASKS,stageTasks,type Stage,type Task} from './riverside-plan';
/** Rules and saved progress for the riverside shift. No drawing, no timing. */
export const RIVERSIDE_KEY='loadout-nye-riverside-v1';
/** `stage` is the stage id, so re-ordering the plan does not move a saved job. */
export type RiversideState={version:1;stage:string;done:string[];cue:number;byHand:number;mistakes:number};
export const COMPLETE='complete';
export const initialRiverside=():RiversideState=>({version:1,stage:STAGES[0].id,done:[],cue:0,byHand:0,mistakes:0});
export const stageOf=(s:RiversideState):Stage|undefined=>STAGES.find(x=>x.id===s.stage);
/** Tasks open to pick now: the first unfinished group, in working order. */
export function openTasks(s:RiversideState,claimed:readonly string[]=[]):Task[]{
 const stage=stageOf(s);if(!stage)return [];
 const left=stageTasks(stage).filter(t=>!s.done.includes(t.id)),free=left.find(t=>!claimed.includes(t.id));
 // The next group opens as the last piece of this one goes down, not before, so
 // there is time to watch the crew; the next kind of kit waits for all of it.
 if(!free||free.kit!==left[0].kit)return [];const first=left.filter(t=>t.group===left[0].group).length>1?left[0]:free;
 return left.filter(t=>t.group===first.group&&t.kit===first.kit&&!claimed.includes(t.id));
}
/** Everything the crew can get on with at once when the whole job is theirs: each
 * end has its own pair, so neither waits for the other. Mats still go down before
 * extinguishers and cable before its ramps, wherever the same crew does both. */
export function crewTasks(s:RiversideState,claimed:readonly string[]=[]):Task[]{
 const stage=stageOf(s);if(!stage)return [];const left=stageTasks(stage).filter(t=>!s.done.includes(t.id));
 return left.filter(t=>!claimed.includes(t.id)&&t.kit===left.find(o=>o.crew===t.crew&&o.end===t.end)!.kit);
}
/** The one numbered piece due next, when the number matters. */
export const nextTask=(s:RiversideState,claimed:readonly string[]=[])=>openTasks(s,claimed)[0];
export type MarkPick={ok:true;task:Task}|{ok:false;wanted?:Task};
export function pickMark(s:RiversideState,id:string,claimed:readonly string[]=[]):MarkPick{
 const open=openTasks(s,claimed),task=open.find(t=>t.id===id);if(!task)return {ok:false};
 return task.pick==='match'&&task!==open[0]?{ok:false,wanted:open[0]}:{ok:true,task};
}
const onward=(s:RiversideState):RiversideState=>{const i=STAGES.findIndex(x=>x.id===s.stage);return {...s,stage:STAGES[i+1]?.id??COMPLETE,done:[],cue:0};};
export function finishTask(s:RiversideState,id:string,byHand:boolean):RiversideState{
 const stage=stageOf(s),list=stage?stageTasks(stage):[];if(!list.some(t=>t.id===id)||s.done.includes(id))return s;
 const next={...s,done:[...s.done,id],byHand:s.byHand+Number(byHand)};
 return next.done.length===list.length?onward(next):next;
}
/** `which` is the desk button; only the one Jim called moves the show on. */
export function pressCue(s:RiversideState,which=s.cue):RiversideState{const n=stageOf(s)?.cues?.length;if(!n)return s;if(which!==s.cue)return {...s,mistakes:s.mistakes+1};return s.cue+1>=n?onward(s):{...s,cue:s.cue+1};}
/** Is this piece standing on its mark, by the saved job alone? */
export function isOut(s:RiversideState,t:Task):boolean{
 const now=STAGES.findIndex(x=>x.id===s.stage),at=now<0?STAGES.length:now,when=(way:'out'|'back')=>STAGES.findIndex(x=>x.way===way&&x.kits?.includes(t.kit));
 const past=(i:number)=>i<at||i===at&&s.done.includes(t.id);
 return past(when('out'))&&!past(when('back'));
}
export const outCount=(s:RiversideState,kit:Task['kit'])=>TASKS[kit].filter(t=>isOut(s,t)).length;
const whole=(n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>=0;
export function validRiverside(x:unknown):x is RiversideState{
 if(!x||typeof x!=='object')return false;const s=x as RiversideState;
 if(s.version!==1||typeof s.stage!=='string'||!Array.isArray(s.done)||![s.cue,s.byHand,s.mistakes].every(whole))return false;
 if(s.stage===COMPLETE)return !s.done.length&&s.cue===0;
 const stage=stageOf(s);if(!stage)return false;
 const ids=stageTasks(stage).map(t=>t.id);
 return stage.cues?!s.done.length&&s.cue<stage.cues.length:s.cue===0&&new Set(s.done).size===s.done.length&&s.done.length<ids.length&&s.done.every(id=>ids.includes(id));
}
const finished=(x:unknown)=>validRiverside(x)&&x.stage===COMPLETE;
/** Until 31 December 2026 half the kit stood over the river. A job saved then opens with
 * the same pieces done: that bank's fence, cable and ramps are now the east end's. */
const OLD_PLACE=/^(fence|cable|ramp)-(eye|far)-(west|east)$/;
const moved=(x:unknown)=>{const s=x as RiversideState|null;return s&&Array.isArray(s.done)?{...s,done:s.done.map(id=>typeof id==='string'?id.replace(OLD_PLACE,(_,kit,bank,side)=>kit+'-'+(bank==='eye'?'west':'east')+'-'+(side==='west'?'a':'b')):id)}:x;};
export function loadRiverside():RiversideState{try{const s=moved(JSON.parse(localStorage.getItem(RIVERSIDE_KEY)??'null'));return validRiverside(s)?s:initialRiverside();}catch{return initialRiverside();}}
export function saveRiverside(s:RiversideState){try{retainPreviewCompletion(localStorage,RIVERSIDE_KEY,s.stage===COMPLETE,finished);localStorage.setItem(RIVERSIDE_KEY,JSON.stringify(s));}catch{/* private browsing */}}
export const isRiversideCompleted=(storage?:Pick<Storage,'getItem'>)=>{try{return hasPreviewCompletion(storage??localStorage,RIVERSIDE_KEY,finished);}catch{return false;}};
