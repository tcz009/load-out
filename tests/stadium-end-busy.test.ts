import {describe,expect,it} from 'vitest';
import {EndAssist} from '../src/stadium/end-assist';
import {EndJob,TIME,freshSave} from '../src/stadium/end-job';
import {solid} from './stadium-end-solid';
/** What was wrong on the phone: people stood about, and people in each other. Watched every step of a whole shift, with
 * the player doing nothing at all and with the automatic help on. */
const DT=1/40,still=(w:{x:number;z:number;heading:number},q:{x:number;z:number;h:number})=>Math.hypot(w.x-q.x,w.z-q.z)<.1*DT&&Math.abs(Math.atan2(Math.sin(w.heading-q.h),Math.cos(w.heading-q.h)))<.3*DT;
function watch(help:boolean){
 const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist(),all=j.people(),was=all.map(w=>({x:w.x,z:w.z,h:w.heading})),stood=all.map(()=>0),now=all.map(()=>0),most=all.map(()=>0),seen={near:9};let after=0,down=false;
 for(let i=0;j.s.phase==='work'&&j.s.time<900;i++){
  if(help){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}else j.step(DT,{});j.events=[];if(i%4===0)solid(j,seen);
  /* what they waited before the last piece came off is counted above */if(!j.left&&!down){down=true;now.fill(0);}
  all.forEach((w,k)=>{const p=j.pairs.find(p=>p.who.includes(w)),/* lifted, and stood letting somebody by, is a wait as well */idle=still(w,was[k])&&!(p&&['take','put','strap'].includes(p.job)&&!(p.job==='take'&&p.held&&p.t<TIME.take*.36));was[k]={x:w.x,z:w.z,h:w.heading};
   if(k<2)return;/* the player's own pair: the player stands or sits as they please, and the mate waits by the forklift for it */
   if(!idle){now[k]=0;return;}now[k]+=DT;if(j.left||p&&p.job!=='idle'){stood[k]+=DT;most[k]=Math.max(most[k],now[k]);}else if(w.z>-20)after=Math.max(after,now[k]);});
 }
 return {j,stood:Math.max(...stood),most:Math.max(...most),after,near:seen.near};
}
describe('Stadium, the end with no crane: everybody on it is working',()=>{
 for(const help of [false,true])it(help?'with the automatic help':'with the player stood still all shift',()=>{
  const r=watch(help);expect(r.j.s.phase,'the crew get it done').toBe('result');expect(r.j.s.time).toBeLessThan(640);expect(r.j.bumpLog).toEqual([]);expect(r.j.s.bumps).toBe(0);
  /* a wait for the pair in front is real; a minute of it in six, and never more than a quarter of a minute at once */
  expect(r.stood,'the one who stood most, in all').toBeLessThan(75);expect(r.most,'the longest anybody stood').toBeLessThan(18);
  expect(r.after,'stood about on the floor once the stand is down').toBeLessThan(6);expect(r.near,'two people, middle to middle').toBeGreaterThan(.55);
 });
 it('has nobody in it whose only job is to stand there',()=>{const j=new EndJob(freshSave());expect(j.people().length).toBe(j.pairs.length*2);});
});
