/** Holds the job still while something is being read on top of it. Every job draws from requestAnimationFrame and
 * runs on the time since its last picture, and all of them already come back gently when the phone has been in another
 * app, where no pictures come either. So this is the same thing: no pictures, no time, in every job at once. */
type Win=Pick<Window,'requestAnimationFrame'|'cancelAnimationFrame'|'addEventListener'|'dispatchEvent'>;
type Holder={hold():()=>void;next(cb:FrameRequestCallback):number;now():number;later(then:()=>void,ms:number):()=>void};
/** The real clock and alarm, or a test's own. */
type Clock={now():number;wait(then:()=>void,ms:number):unknown;drop(id:never):void};
const REAL:Clock={now:()=>performance.now(),wait:(then,ms)=>setTimeout(then,ms),drop:id=>clearTimeout(id)};
export function pictureHolder(win:Win,clock:Clock=REAL):Holder{
 const ask=win.requestAnimationFrame.bind(win),drop=win.cancelAnimationFrame.bind(win),waiting=new Map<number,FrameRequestCallback>(),/** held ones that have been let go again, by the number the job knows */freed=new Map<number,number>();
 let holders=0,number=0,ready=false,/** how long has been spent reading, and since when this time */read=0,since=0;
 const now=()=>(holders?since:clock.now())-read,alarms=new Set<{stop():void;go():void}>();
 const through=()=>{const all=[...waiting];waiting.clear();for(const [id,cb] of all)freed.set(id,ask(t=>{freed.delete(id);cb(t);}));};
 const install=()=>{
  ready=true;
  win.requestAnimationFrame=cb=>{if(!holders)return ask(cb);const id=--number;waiting.set(id,cb);return id;};
  win.cancelAnimationFrame=id=>{if(id>=0){drop(id);return;}waiting.delete(id);const real=freed.get(id);if(real!==undefined){freed.delete(id);drop(real);}};
  // Turning the phone wipes the picture underneath: one more, at the new size.
  win.addEventListener('resize',()=>{if(holders)through();});
 };
 return {
  next:ask,
  hold(){
   if(!ready)install();
   // A key or a stick that is down is let go, as it is when the page loses the keyboard. Nothing drives on afterwards by itself.
   if(!holders){since=clock.now();for(const a of alarms)a.stop();}
   if(!holders++)win.dispatchEvent(new Event('blur'));
   let held=true;return ()=>{if(!held)return;held=false;if(--holders)return;read+=clock.now()-since;for(const a of alarms)a.go();through();};
  },
  now,
  later(then,ms){
   const due=now()+ms;let id:unknown;
   const alarm={stop(){clock.drop(id as never);},go(){id=clock.wait(()=>{alarms.delete(alarm);then();},Math.max(0,due-now()));}};
   alarms.add(alarm);if(!holders)alarm.go();
   return ()=>{alarm.stop();alarms.delete(alarm);};
  },
 };
}
let holder:Holder|null=null;const mine=()=>holder??=pictureHolder(window);
/** Nothing moves underneath until the answer is called. */
export const holdPictures=():(()=>void)=>mine().hold();
/** The next picture whatever is being read: for loading, which goes on behind it. */
export const nextPicture=(cb:FrameRequestCallback):number=>mine().next(cb);
/** For a job that times something outside its pictures, like a called cue: a clock that stands still while the guide is read... */
export const jobNow=():number=>mine().now();
/** ...and a wait that does too. Call the answer to drop it. */
export const jobLater=(then:()=>void,ms:number):(()=>void)=>mine().later(then,ms);
