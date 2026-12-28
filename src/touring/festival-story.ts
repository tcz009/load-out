/** Fictional game chapters inspired by Tommy's festival work, not historical
 * manifests, actual festival schedules, crowd plans or operating instructions. */
import {HEADLINER,MINOR_ACTS,activeAct,applyTourMove,canAdvance,counts,createTour,crewBatch,type Move,type TourState} from './tour-day';
export const FESTIVAL_STORY_KEY='loadout.festival-story.v1';
export const STORY_CHAPTERS=[
 {id:'borde-hill',name:'Muddy Bottom',brief:'One AV build day, four live show days, then the full strike.',shows:[
  {act:'act1',label:'Day 1 · Acoustic set'},{act:'act2',label:'Day 2 · Keys programme'},{act:'act3',label:'Day 3 · Live band'},{act:'headliner',label:'Day 4 · Closing show'}]},
 {id:'brockwell',name:'Squirrel Park Live',brief:'Five shows over two weekends. Keep the site built; change artist production and recover everything after the finale.',shows:[
  {act:'act1',label:'Weekend 1 · Show 1',},{act:'act3',label:'Weekend 1 · Show 2'},{act:'act2',label:'Weekend 1 · Show 3'},{act:'act1',label:'Weekend 2 · Show 4'},{act:'headliner',label:'Weekend 2 · Show 5'}]},
] as const;
type StoryPhase='build'|'show'|'handover'|'strike'|'chapter-complete';
export type StoryCommand={kind:'tour';move:Move|'crew'}|{kind:'handover';checked:boolean}|{kind:'next'};
export type DayResult={chapter:number;day:number;kind:'build'|'show'|'strike'|'handover';score:number;returned:number;manual:number};
export type FestivalStory={chapter:number;showIndex:number;phase:StoryPhase;tour:TourState;results:DayResult[];commands:StoryCommand[];handoverPenalty:number};
export type StoryResult={state:FestivalStory;ok:boolean;message:string};
export function createFestivalStory():FestivalStory{
 return {chapter:0,showIndex:0,phase:'build',tour:createTour(0),results:[],commands:[],handoverPenalty:0};
}
export const chapterFor=(s:FestivalStory)=>STORY_CHAPTERS[s.chapter]!;
export const showFor=(s:FestivalStory)=>chapterFor(s).shows[s.showIndex]!;
export const lastShow=(s:FestivalStory)=>s.showIndex===chapterFor(s).shows.length-1;
export const weekendGap=(s:FestivalStory)=>s.chapter===1&&s.showIndex===2&&s.phase==='handover';
export const storyReputation=(s:FestivalStory)=>s.results.reduce((n,r)=>n+(r.score>=90?3:r.score>=65?2:1),0);
export const storyDone=(s:FestivalStory)=>s.chapter===STORY_CHAPTERS.length-1&&s.phase==='chapter-complete';
export const storyMedal=(score:number)=>score>=90?'Gold':score>=65?'Silver':'Bronze';
export const storyLabel=(s:FestivalStory)=>s.phase==='build'?'AV build day':s.phase==='strike'?'Final strike & return':s.phase==='chapter-complete'?'Chapter complete':s.phase==='handover'?(weekendGap(s)?'Between weekends · retained site':'Overnight handover · retained site'):showFor(s).label;
function launchShow(s:FestivalStory,penalty=0):FestivalStory{
 const actor=showFor(s).act;
 // Preserve the actual built rig, while starting a fresh tagged artist manifest.
 // All cases belonging to the preceding programme were already dispatched.
 const tour=createTour(s.chapter);tour.rig=s.tour.rig.slice();
 if(actor===HEADLINER.id){tour.phase='headliner-prep';}
 else {tour.phase='minor-arrival';tour.actIndex=MINOR_ACTS.findIndex(a=>a.id===actor);}
 return {...s,phase:'show',tour,handoverPenalty:penalty};
}
function result(s:FestivalStory,kind:DayResult['kind'],returned=0,penalty=0):DayResult{
 return {chapter:s.chapter,day:s.showIndex,kind,score:Math.max(0,100-s.tour.wrong*8-penalty),returned,manual:s.tour.manual};
}
function fail(state:FestivalStory,message:string):StoryResult{return {state,ok:false,message};}
function accept(s:FestivalStory,command:StoryCommand,message:string,ok=true):StoryResult{
 return {state:{...s,commands:[...s.commands,command]},ok,message};
}
export function storyAdvanceLabel(s:FestivalStory):string|undefined{
 if(s.phase==='build'&&canAdvance(s.tour))return 'Sign off AV build · first show day';
 if(s.phase==='show'&&s.tour.phase==='headliner-prep'&&canAdvance(s.tour))return 'Prepare headline show';
 if(s.phase==='handover')return undefined;
 if(s.phase==='strike'&&s.tour.phase==='tour-dispatch')return 'Send production truck · settle chapter';
 if(s.phase==='chapter-complete')return storyDone(s)?undefined:'Open Squirrel Park Live chapter';
}
export function applyFestivalStory(s:FestivalStory,command:StoryCommand):StoryResult{
 if(command.kind==='next'){
  if(s.phase!=='chapter-complete'||storyDone(s))return fail(s,'Finish this chapter first.');
  return accept({...s,chapter:s.chapter+1,showIndex:0,phase:'build',tour:createTour(s.chapter+1),handoverPenalty:0},command,'Squirrel Park build day. Set the infrastructure once for both weekends.');
 }
 if(command.kind==='handover'){
  if(s.phase!=='handover')return fail(s,'No overnight handover is waiting.');
  // A checked handover keeps the score. Rushing creates a visible service
  // penalty for the next programme; it is a fictional game choice only.
  const next=launchShow({...s,showIndex:s.showIndex+1,results:[...s.results,{chapter:s.chapter,day:s.showIndex,kind:'handover',score:command.checked?100:65,returned:0,manual:0}]},command.checked?0:15);
  return accept(next,command,command.checked?'Retained AV, pit and power checked. Next programme arrives.':'The handover was rushed. Next-show score starts with a 15-point penalty.');
 }
 if(s.phase==='handover'||s.phase==='chapter-complete')return fail(s,'Use the next chapter or handover action.');
 const m=command.move,t=s.tour;
 if(m!=='crew'&&m.kind==='advance'&&canAdvance(t)){
  if(s.phase==='build'&&t.phase==='rig'){
   return accept(launchShow({...s,results:[...s.results,result(s,'build')]}),command,'AV build signed off. Infrastructure remains installed for all show days.');
  }
  // The closing programme uses the original headliner prepare/reveal/pack
  // lifecycle but skips the unrelated smaller artists in the Full Shift.
  if(s.phase==='show'&&t.phase==='headliner-prep'){
   return accept({...s,tour:{...t,phase:'headliner-ready'}},command,'Headline kit prepared in the wing. Call the closing-show cue.');
  }
  if(s.phase==='show'&&(t.phase==='minor-dispatch'||t.phase==='headliner-pack')){
   const actor=activeAct(t),stock=counts(t,actor.id);
   if(stock.returned!==stock.total)return fail(s,'Return all of this artist’s own cases before dispatch.');
   const record=result(s,'show',stock.returned,s.handoverPenalty);
   const completed={...s,results:[...s.results,record]};
   if(lastShow(s)){
    return accept({...completed,phase:'strike',tour:{...createTour(s.chapter),phase:'rig-strike',rig:t.rig.slice()}},command,storyMedal(record.score)+' closing show. All artist kit returned; time for the final production strike.');
   }
   const dispatched={...t,sentArtists:[...t.sentArtists,actor.id]};
   return accept({...completed,phase:'handover',tour:dispatched},command,storyMedal(record.score)+' show. Artist’s complete manifest returned. Infrastructure stays installed.');
  }
  if(s.phase==='strike'&&t.phase==='tour-dispatch'){
   const next=applyTourMove(t,m);if(!next.ok)return fail(s,next.message);
   return accept({...s,phase:'chapter-complete',tour:next.state,results:[...s.results,result(s,'strike')]},command,chapterFor(s).name+' complete. All production accounted for and story reputation saved.');
  }
 }
 const moved=m==='crew'?crewBatch(t):applyTourMove(t,m);
 return accept({...s,tour:moved.state},command,moved.message,moved.ok);
}
const validMove=(v:unknown):v is Move|'crew'=>{
 if(v==='crew')return true;if(!v||typeof v!=='object')return false;
 const m=v as Move;return ['rig','case','advance','diagnose','repair'].includes(m.kind)&&(m.id===undefined||typeof m.id==='string'&&m.id.length<=100)&&(m.manual===undefined||typeof m.manual==='boolean');
};
function validCommand(v:unknown):v is StoryCommand{
 if(!v||typeof v!=='object')return false;
 const c=v as StoryCommand;return c.kind==='next'||c.kind==='handover'&&typeof c.checked==='boolean'||c.kind==='tour'&&validMove(c.move);
}
/** Replay the accepted game actions rather than trusting fabricated partial
 * manifests or reward counts persisted by a stale/edited save. */
export function restoreFestivalStory(raw:unknown):FestivalStory{
 if(!raw||typeof raw!=='object')return createFestivalStory();
 const saved=raw as {schema?:number;commands?:unknown[]};
 if(saved.schema!==1||!Array.isArray(saved.commands)||saved.commands.length>4096)return createFestivalStory();
 let state=createFestivalStory();
 for(const c of saved.commands){if(!validCommand(c))return createFestivalStory();const next=applyFestivalStory(state,c);if(next.state===state)return createFestivalStory();state=next.state;}
 return state;
}
export function loadFestivalStory(storage:Pick<Storage,'getItem'>=localStorage){
 try{return restoreFestivalStory(JSON.parse(storage.getItem(FESTIVAL_STORY_KEY)||'null'));}catch{return createFestivalStory();}
}
export function saveFestivalStory(s:FestivalStory,storage:Pick<Storage,'setItem'>=localStorage){
 try{storage.setItem(FESTIVAL_STORY_KEY,JSON.stringify({schema:1,commands:s.commands}));}catch{/* browser saves optional */}
}
export function storyStatus(s:FestivalStory){
 const show=s.results.filter(r=>r.kind==='show'&&r.chapter===s.chapter),chapter=s.results.filter(r=>r.chapter===s.chapter),last=chapter.at(-1);
 return {shows:show.length,showCount:chapterFor(s).shows.length,points:storyReputation(s),last,returned:show.reduce((n,r)=>n+r.returned,0),done:storyDone(s)};
}
