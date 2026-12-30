import {describe,expect,it} from 'vitest';
import {TrussAssist} from '../src/hoists/truss-assist';
import {STILL,TrussJob,type JobInput} from '../src/hoists/truss-job';
import {SHIFTS,beginShift,freshSave,type TrussSave} from '../src/hoists/truss-plan';
import {Pusher} from './e2e/truss-hoists-player';
type Pose={x:number;z:number;heading:number};
const job=(step:number,pose?:Pose)=>{const j=new TrussJob({...beginShift({...freshSave(),stars:[3,3,3]},2),phase:'work',step} as TrussSave);if(pose)Object.assign(j.push!.pose,pose);return j;};
/** Where the browser player was found after a quarter of an hour, by the wall (runs 52726663725 and 52732336900), and where
 * it stopped to think and crept back from (52738290633). The number is the step of the job. */
const STUCK:[string,number,Pose][]=[['by the wall, second length',4,{x:19.114,z:6.883,heading:-2.248}],['by the wall, first length',3,{x:18.115,z:7.891,heading:-2.059}],['stopped to think',3,{x:13.805,z:4.559,heading:-2.227}],['stopped to think, second length',4,{x:15.906,z:4.333,heading:-2.298}]];
const at=(j:TrussJob)=>{const p=j.push?.pose;return p?[p.x,p.z,p.heading].map(n=>n.toFixed(2)).join():'';};
/** The browser player's trolley driver against the real job: a look every `span` seconds, felt `delay` later. */
function driven(step:number,pose:Pose|undefined,span:number,delay:number,uneven:number,/** the page is this slow, in seconds, to feel the finger at all when it is first put down */late=0){
 const j=job(step,pose),p=new Pusher(SHIFTS[1],step),due:{t:number;i:JobInput}[]=[];
 let clock=0,r=7,now:JobInput={...STILL};const chance=()=>(r=r*16807%2147483647)/2147483647;
 while(clock<240&&j.save.step===step){
  const look=span*(1+uneven*(chance()-.5)),q=j.push?.pose;if(j.setting>0||!q){j.update(.05,{...STILL});clock+=.05;continue;}
  due.push({t:Math.max(late,clock+delay),i:{...p.next({at:'',clock,n:0,felt:0,data:{push:[q.x,q.z,q.heading,q.speed].map(v=>v.toFixed(3)).join(),crew:''}},span,delay)}});
  const n=Math.max(1,Math.ceil(look/.05));for(let k=0;k<n;k++){clock+=look/n;while(due.length&&due[0].t<=clock)now=due.shift()!.i;j.update(look/n,{...STILL,throttle:now.throttle,steer:now.steer});}
 }
 return {done:j.save.step>step,clock,where:at(j)};
}
describe('the trolley by the hall wall in shift 2',()=>{
 it('is never a trap: one push forward and it is on its way, whichever way it is steered',()=>{
  for(const [name,step,pose] of STUCK)for(const steer of [-1,0,1]){const j=job(step,pose),p=j.push!;let far=0;for(let t=0;t<2;t+=1/60){p.step(1/60,{throttle:1,steer},j.solids);far=Math.max(far,Math.hypot(p.pose.x-pose.x,p.pose.z-pose.z));}expect(far,name+' steer '+steer).toBeGreaterThan(.6);}
 });
 it('is brought in from there by the crew',()=>{
  for(const [name,step,pose] of STUCK){const j=job(step,pose),a=new TrussAssist();let t=0;for(;t<90&&j.save.step===step;t+=1/40)j.update(1/40,a.next(1/40,j));expect(j.save.step,name+' '+at(j)).toBe(step+1);}
 });
 it('is brought in from there by the browser player too, on a quick computer and a slow one',()=>{
  const bad:string[]=[];for(const [name,step,pose] of [...STUCK,['from the start',3,undefined],['from the start, second length',4,undefined]] as [string,number,Pose|undefined][])for(const [span,delay] of [[.03,.02],[.12,0],[.36,.24],[1,.5]])for(const late of [0,1.2])for(const uneven of [0,.8]){const o=driven(step,pose,span,delay,uneven,late),row=[name,span,delay,late,uneven,o.clock.toFixed(0),o.done?'':'LOST '+o.where].join(' ');if(!o.done)bad.push(row);}
  expect(bad).toEqual([]);
 },240000);
});
