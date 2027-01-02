import {hasPreviewCompletion,retainPreviewCompletion} from '../game/preview-completion';
import {LIT_WAYS,ON_THE_GO,STAGES,TASKS,YOURS,litUnits,stageAt,stageTasks,type Kit,type Place,type Stage,type Task} from './stadium-pyro-plan';
/** Rules and saved progress for the stadium pyro shift. No drawing, no timing. */
export const STADIUM_PYRO_KEY='loadout-stadium-pyro-v1';
export type Ending='home'|'football';
/** `stage` is the stage id, so re-ordering the plan does not move a saved job.
 * `lit` picks which three units still burn a little after the show. `hands` is
 * off for anyone who would sooner tap the numbers and watch the crew. */
export type StadiumPyroState={version:1;stage:string;done:string[];cue:number;byHand:number;mistakes:number;lit:number;ending:Ending|null;hands:boolean;/** Pieces put bang on the tape, knocks on the way, and desk calls answered in time. */bang:number;bumps:number;onTime:number};
export const COMPLETE='complete';
export const initialStadiumPyro=(lit=Math.floor(Math.random()*LIT_WAYS)):StadiumPyroState=>({version:1,stage:STAGES[0].id,done:[],cue:0,byHand:0,mistakes:0,lit,ending:null,hands:true,bang:0,bumps:0,onTime:0});
export const stageOf=(s:StadiumPyroState):Stage|undefined=>STAGES.find(x=>x.id===s.stage);
export const tasksNow=(s:StadiumPyroState):readonly Task[]=>{const stage=stageOf(s);return stage?stageTasks(stage,s.lit):[];};
/** Tasks open to pick now: the first unfinished group, in working order. The
 * next group opens as the last piece of this one goes down, not before. */
export function openTasks(s:StadiumPyroState,claimed:readonly string[]=[]):Task[]{
 const left=tasksNow(s).filter(t=>!s.done.includes(t.id));if(!left.length)return [];
 return left.filter(t=>t.group===left[0].group&&t.kit===left[0].kit&&!claimed.includes(t.id));
}
/** Marks to show: while looking for flames that whole third of the line is up,
 * not just the answer. Mats and extinguishers lie close together, so one at a time. */
export function marksShown(s:StadiumPyroState,claimed:readonly string[]=[]):Task[]{
 const open=openTasks(s,claimed),first=open[0];
 return !first?[]:first.pick==='look'?TASKS.spot.filter(t=>t.group===first.group):first.kit==='mat'||first.kit==='extinguisher'?[first]:open;
}
export type MarkPick={ok:true;task:Task}|{ok:false;wanted?:Task;out?:boolean};
export function pickMark(s:StadiumPyroState,id:string,claimed:readonly string[]=[]):MarkPick{
 const open=openTasks(s,claimed),task=open.find(t=>t.id===id);
 if(!task)return marksShown(s,claimed).some(t=>t.id===id)?{ok:false,out:true}:{ok:false};
 return task.pick==='match'&&task!==open[0]?{ok:false,wanted:open[0]}:{ok:true,task};
}
/** Hands-on: the next piece to set off, and whose it is, or nothing while the
 * crew have enough on the go. Strictly in working order, so nobody jumps the queue. */
export function nextOff(s:StadiumPyroState,claimed:readonly string[]=[]):{task:Task;yours:boolean}|null{
 const t=freeTask(s,claimed);return t&&claimed.length<(ON_THE_GO[s.stage]??3)?{task:t,yours:(YOURS[s.stage]??[]).includes(t.id)}:null;
}
/** Hands-on: what the crew still have to do before the player's own next piece, or before the next job when theirs are all done.
 * Nothing while the player has one on the go. */
export function aheadOfYours(s:StadiumPyroState,mine:readonly string[]):Task[]{
 const yours=YOURS[s.stage];if(!yours||mine.length)return [];const left=tasksNow(s).filter(t=>!s.done.includes(t.id)),k=left.findIndex(t=>yours.includes(t.id));
 return k<0?left:left.slice(0,k);
}
/** Where the picture moves on to when the player has stood idle: the crew's pieces before theirs done, or the very same save when their own is already being fetched. Null when there is nothing worth skipping. */
export function skipAhead(s:StadiumPyroState,mine:readonly string[]):StadiumPyroState|null{
 const yours=YOURS[s.stage],rest=aheadOfYours(s,mine);if(!yours||!tasksNow(s).some(t=>yours.includes(t.id)&&!s.done.includes(t.id))&&rest.length<2)return null;
 return rest.reduce((s,t)=>finishTask(s,t.id,false),s);
}
/** First piece nobody has started: the one the player can take over. */
export const freeTask=(s:StadiumPyroState,claimed:readonly string[]=[])=>tasksNow(s).find(t=>!s.done.includes(t.id)&&!claimed.includes(t.id));
const onward=(s:StadiumPyroState):StadiumPyroState=>({...s,stage:STAGES[stageAt(s.stage)+1]?.id??COMPLETE,done:[],cue:0});
export function finishTask(s:StadiumPyroState,id:string,byHand:boolean):StadiumPyroState{
 const list=tasksNow(s);if(!list.some(t=>t.id===id)||s.done.includes(id))return s;
 const next={...s,done:[...s.done,id],byHand:s.byHand+Number(byHand)};return next.done.length===list.length?onward(next):next;
}
/** `which` is the desk button; only the one Jim called moves the show on. The
 * last press of all sends everybody home. */
export function pressCue(s:StadiumPyroState,which=s.cue):StadiumPyroState{
 const n=stageOf(s)?.cues?.length;if(!n)return s;if(which!==s.cue)return {...s,mistakes:s.mistakes+1};if(s.cue+1<n)return {...s,cue:s.cue+1};
 const next=onward(s);return next.stage===COMPLETE?{...next,ending:'home'}:next;
}
/** The other way to finish: only from the very end, with everything on the van. */
export const canSneak=(s:StadiumPyroState)=>s.stage==='home'||s.stage===COMPLETE&&s.ending==='home';
export const sneakIn=(s:StadiumPyroState):StadiumPyroState=>canSneak(s)?{...s,stage:COMPLETE,done:[],cue:0,ending:'football'}:s;
/** Where a piece of kit stands, by the saved job alone. */
export function placeOf(s:StadiumPyroState,t:Task):Place{
 const now=stageAt(s.stage),at=now<0?STAGES.length:now;let place:Place='van';
 STAGES.forEach((x,i)=>{if(x.to&&x.jobs?.includes(t.kit)&&(i<at||i===at&&s.done.includes(t.id)))place=x.to;});return place;
}
/** Has this piece already been out by the pitch and come back? */
export const cameBack=(s:StadiumPyroState)=>s.stage===COMPLETE||stageAt(s.stage)>=stageAt('wheel-out');
export const outCount=(s:StadiumPyroState,kit:Kit)=>TASKS[kit].filter(t=>placeOf(s,t)!=='van').length;
/** Units still showing a little flame: after the last cue, until somebody gets to them. */
export function stillLit(s:StadiumPyroState):number[]{return s.stage==='hold'?litUnits(s.lit):s.stage==='still-alight'?litUnits(s.lit).filter(n=>!s.done.includes(TASKS.spot[n-1].id)):[];}
const whole=(n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>=0;
export function validStadiumPyro(x:unknown):x is StadiumPyroState{
 if(!x||typeof x!=='object')return false;const s=x as StadiumPyroState;
 if(s.version!==1||typeof s.stage!=='string'||!Array.isArray(s.done)||typeof s.hands!=='boolean'||![s.cue,s.byHand,s.mistakes,s.lit,s.bang,s.bumps,s.onTime].every(whole)||s.lit>=LIT_WAYS)return false;
 if(s.stage===COMPLETE)return !s.done.length&&s.cue===0&&(s.ending==='home'||s.ending==='football');
 const stage=stageOf(s);if(!stage||s.ending!==null)return false;
 const ids=tasksNow(s).map(t=>t.id);
 return stage.cues?!s.done.length&&s.cue<stage.cues.length:s.cue===0&&new Set(s.done).size===s.done.length&&s.done.length<ids.length&&s.done.every(id=>ids.includes(id));
}
const finished=(x:unknown)=>validStadiumPyro(x)&&x.stage===COMPLETE;
export function loadStadiumPyro():StadiumPyroState{try{const s=JSON.parse(localStorage.getItem(STADIUM_PYRO_KEY)??'null');return validStadiumPyro(s)?s:initialStadiumPyro();}catch{return initialStadiumPyro();}}
export function saveStadiumPyro(s:StadiumPyroState){try{retainPreviewCompletion(localStorage,STADIUM_PYRO_KEY,s.stage===COMPLETE,finished);localStorage.setItem(STADIUM_PYRO_KEY,JSON.stringify(s));}catch{/* private browsing */}}
export const isStadiumPyroCompleted=(storage?:Pick<Storage,'getItem'>)=>{try{return hasPreviewCompletion(storage??localStorage,STADIUM_PYRO_KEY,finished);}catch{return false;}};
