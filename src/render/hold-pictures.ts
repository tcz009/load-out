/** Holds the job still while something is being read on top of it. Every job draws from requestAnimationFrame and
 * runs on the time since its last picture, and all of them already come back gently when the phone has been in another
 * app, where no pictures come either. So this is the same thing: no pictures, no time, in every job at once. */
type Win=Pick<Window,'requestAnimationFrame'|'cancelAnimationFrame'|'addEventListener'|'dispatchEvent'>;
type Holder={hold():()=>void;next(cb:FrameRequestCallback):number};
export function pictureHolder(win:Win):Holder{
 const ask=win.requestAnimationFrame.bind(win),drop=win.cancelAnimationFrame.bind(win),waiting=new Map<number,FrameRequestCallback>(),/** held ones that have been let go again, by the number the job knows */freed=new Map<number,number>();
 let holders=0,number=0,ready=false;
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
   if(!holders++)win.dispatchEvent(new Event('blur'));
   let held=true;return ()=>{if(!held)return;held=false;if(!--holders)through();};
  },
 };
}
let holder:Holder|null=null;const mine=()=>holder??=pictureHolder(window);
/** Nothing moves underneath until the answer is called. */
export const holdPictures=():(()=>void)=>mine().hold();
/** The next picture whatever is being read: for loading, which goes on behind it. */
export const nextPicture=(cb:FrameRequestCallback):number=>mine().next(cb);
