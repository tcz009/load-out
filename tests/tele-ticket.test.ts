import {describe,expect,it} from 'vitest';
import {TELE_COURSES,teleParked,teleShift,teleStraight} from '../src/plant/tele-ticket-plan';
import {TeleAssist,teleRect} from '../src/telehandler/tele-assist';
import {STAGES} from '../src/plant/training';
import type {TeleShift} from '../src/telehandler/tele-shift';
const DT=1/40;
/** A step of the ticket, with its help to come in straight, as on the screen. */
const drive=(s:TeleShift,c:typeof TELE_COURSES.practice,i:Parameters<TeleShift['step']>[1])=>{teleStraight(c,s,i,DT);s.step(DT,i);};
function crew(s:TeleShift,c=TELE_COURSES.practice,most=240){
 let brain=new TeleAssist(1e9),time=0,was='';const hits:string[]=[],times:Record<string,number>={};
 while(time<most){
  const o=brain.next(DT,s,{park:c.park,solids:s.solids,eased:true});if(o.lost)return {ok:false,why:'lost '+o.doing,time,hits,times};
  if(s.driving)drive(s,c,o.input);else{s.motion.step(DT,o.input,s);for(const e of s.motion.events)if(e.kind==='bump')hits.push(e.id+' by '+e.by);s.motion.events=[];}
  for(const e of s.events)if(e.kind==='bump')hits.push(e.id+' by '+e.by+' '+e.hit.toFixed(2)+' '+s.phase);s.events=[];time+=DT;times[o.doing]=(times[o.doing]??0)+DT;
  const stage=s.phase+'';if(stage!==was){was=stage;if(s.phase==='complete')brain=new TeleAssist(1e9);}
  if(s.phase==='complete'&&s.motion.pose.lift<4&&teleParked(c,s.motion.pose))return {ok:true,why:'',time,hits,times};
 }
 return {ok:false,why:'out of time in '+s.phase+' '+JSON.stringify(s.motion.pose),time,hits,times};
}
describe('telehandler ticket',()=>{
 for(const stage of STAGES)it(stage+': the load goes back in one sweep and straight up the lane, with one change of direction',()=>{
  // From quick hands to a slow thumb on a slow phone: up to a third of a second behind what they see.
  const c=TELE_COURSES[stage];for(const late of [0,2,4,6,8,10,13]){
   const s=teleShift(c),brain=new TeleAssist(1e9),asked:Parameters<TeleShift['step']>[1][]=[];let way=0,runs=0,from=0,line=0,t=0;
   for(;t<90&&s.phase!=='retract';t+=DT){
    const o=brain.next(DT,s,{park:c.park,solids:s.solids,eased:true});asked.push(o.input);drive(s,c,asked[asked.length-1-late]??{throttle:0,steer:0,lift:0});s.events=[];
    if(s.phase!=='carry')continue;from||=t;const v=s.motion.pose.speed,d=v>.15?1:v<-.15?-1:0;if(d&&d!==way){way=d;runs++;}if(!line&&o.doing==='reach')line=t;
   }
   if(process.env.TELL)process.stderr.write(`${stage} late ${late} runs ${runs} at the line ${(line-from).toFixed(1)} put down ${(t-from).toFixed(1)}\n`);
   expect(runs,'runs, '+late+' late').toBe(2);expect(line-from,'driving, '+late+' late').toBeLessThan(15);
  }
 });
 for(const stage of STAGES){
  it(stage+': nothing stands in anything, and the crew do it cleanly in 60 to 110 seconds',()=>{
   const c=TELE_COURSES[stage],s=teleShift(c);expect(s.motion.parts().every(p=>s.solids.every(q=>(q.y0??0)>=(p.top??9)||(q.y1??9)<=(p.bottom??0)||Math.hypot(q.x-p.rect.x,q.z-p.rect.z)>.2))).toBe(true);expect(teleRect(c.park).hx).toBeGreaterThan(1);
   const r=crew(s,c);expect(r.why).toBe('');expect(r.hits).toEqual([]);if(process.env.TELL)process.stderr.write(stage+' '+r.time.toFixed(0)+' '+JSON.stringify(r.times)+'\n');expect(r.time).toBeLessThan(110);
  });
  it(stage+': the crew finish it from wherever the machine has been left',()=>{
   const c=TELE_COURSES[stage];let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
   for(let n=0;n<8;n++){
    const s=teleShift(c),brain=new TeleAssist(1e9),stop=4+rnd()*70;
    for(let t=0;t<stop;t+=DT){const o=brain.next(DT,s,{park:c.park,solids:s.solids,eased:true});if(s.driving)drive(s,c,o.input);else s.motion.step(DT,o.input,s);}
    // Then somebody who has never driven one has a go for a few seconds.
    for(let k=0;k<3;k++){const i={throttle:rnd()*2-1,steer:rnd()*2-1,lift:rnd()<.3?rnd()*2-1:0,reach:rnd()<.3?rnd()*2-1:0};for(let t=0;t<1.6;t+=DT)if(s.driving)s.step(DT,i);else s.motion.step(DT,i,s);}
    for(let t=0;t<1;t+=DT)if(s.driving)s.step(DT,{throttle:0,steer:0,lift:0});s.events=[];
    const r=crew(s,c);expect(r.why,'try '+n+' from '+stop.toFixed(0)).toBe('');
   }
  });
 }
});
