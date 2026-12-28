import {TELE_CHALLENGES} from '../src/telehandler/job';
import {TeleShift} from '../src/telehandler/tele-shift';
import {TeleDriver} from './tele-driver';
/** Plays a whole shift through the levers. The page feeds the job whole frames, cut
 * into short steps, so this does the same for whatever a phone manages. */
export function play(id:string,fps:number,limit=170){
 const s=new TeleShift(TELE_CHALLENGES.find(c=>c.id===id)!),d=new TeleDriver(),log:string[]=[];let t=0,waiting=0,away=0;
 while(t<limit&&s.phase!=='complete'){
  const input=d.next(s),frame=1/fps;let left=frame;while(left>1e-6){const dt=Math.min(1/40,left);s.step(dt,input);left-=dt;}t+=frame;
  if(s.delivered&&s.phase!=='retract'&&away<1){away=Math.min(1,away+frame*.7);if(s.loads.length>1)s.store(0,away);}
  if(s.delivered===1&&s.clearOfPickup&&waiting<1){waiting=Math.min(1,waiting+frame*.7);s.bring(waiting);}
  for(const e of s.events)log.push(t.toFixed(1)+' '+e.kind+' '+(e.kind==='phase'?e.phase:e.kind==='bump'?e.id+'/'+e.by:''));s.events=[];
  if(s.phase==='handover')s.confirm();
 }
 return {s,t,log};
}
