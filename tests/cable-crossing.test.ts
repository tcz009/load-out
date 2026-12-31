import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableJob,freshSave,type JobInput} from '../src/cable/cable-job';
import {ENDS,PIECE,wideWay,type EndId} from '../src/cable/cable-plan';
import {CREW_STEP} from '../src/plant/crew-turn';
/** Two people and four ramps between the pallet and the row. A ramp in the arms
 * is never through the other person or their ramp, whoever has the job. */
type P={x:number;z:number};type Ramp=P&{yaw:number};
const gap=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Half a body, across the shoulders. */
const BODY=.2;
/** From the nearest edge of a ramp to a point. */
const off=(p:Ramp,q:P)=>{const c=Math.cos(p.yaw),n=Math.sin(p.yaw),dx=q.x-p.x,dz=q.z-p.z;return Math.hypot(Math.max(0,Math.abs(dx*c-dz*n)-PIECE.len/2),Math.max(0,Math.abs(dx*n+dz*c)-PIECE.wide/2));};
/** Every edge of one against the whole of the other, 5 cm at a time. */
const edge=(p:Ramp,q:Ramp)=>{let d=9;const c=Math.cos(p.yaw),n=Math.sin(p.yaw);for(let u=-1;u<=1.001;u+=.1)for(const [x,z] of [[u,1],[u,-1],[1,u],[-1,u]]){const a=x*PIECE.len/2,b=z*PIECE.wide/2;d=Math.min(d,off(q,{x:p.x+a*c+b*n,z:p.z-a*n+b*c}));}return d;};
/** The job with the trunk parked at one end and its lid up. */
function parked(start:EndId){const s=freshSave();s.phase='work';s.start=start;s.lid=1;s.trunk={x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6};const j=new CableJob(s),g=j.feed!.ground;j.me.x=g.x+(g.x-s.trunk.x)*.6;j.me.z=g.z+(g.z-s.trunk.z)*.6;for(let i=0;i<60;i++)j.step(1/40);return j;}
/** The cable walked out first, by the wide way. */
function cableOut(j:CableJob){j.press();const list=[...wideWay(j.s.start!,j.s.cx),ENDS[j.far!]];for(let i=0;i<4000&&j.mode==='pull';i++){while(list.length>1&&gap(list[0],j.me)<.7)list.shift();const d=gap(list[0],j.me)||1;if(d<.9&&list.length===1)j.press();j.step(1/40,{want:{x:(list[0].x-j.me.x)/d,z:(list[0].z-j.me.z)/d}});}expect(j.mode).not.toBe('pull');j.events=[];}
/** Measures every moment: how near, how long anybody stands, how fast they go and turn, and whether they go backwards. */
function look(j:CableJob){
 const r={near:9,ramps:9,wait:0,/** the second person only */stood:0,/** the same, with nobody walking into them */alone:0,sback:0,back:0,jump:0,turn:0},still=[0,0,0],back=[0,0],was=[j.me,j.mate.walk].map(p=>({x:p.x,z:p.z,h:p.heading}));
 return {r,at:(dt:number,leant=false)=>{const s=j.s,m=j.mate,mine=j.at>=0&&s.pieces[j.at].at==='hand'?s.pieces[j.at]:null,his=m.piece>=0&&s.pieces[m.piece].at==='mate'?s.pieces[m.piece]:null;
  let d=9;if(his)d=Math.min(d,off(his,j.me)-BODY);if(mine)d=Math.min(d,off(mine,m.walk)-BODY);if(d<r.near)r.near=d;if(mine&&his)r.ramps=Math.min(r.ramps,edge(mine,his),edge(his,mine));
  const busy=[j.mode!=='walk'&&j.mode!=='carry'||j.working||s.cable==='down'&&!j.unlaid,!(m.job==='fetch'||m.job==='carry'&&his)];
  [j.me,m.walk].forEach((p,i)=>{const w=was[i],go=Math.hypot(p.x-w.x,p.z-w.z),turn=Math.abs(Math.atan2(Math.sin(p.heading-w.h),Math.cos(p.heading-w.h))),v=go/dt,face=go>1e-6?((p.x-w.x)*Math.sin(p.heading)+(p.z-w.z)*Math.cos(p.heading))/go:1;
   still[i]=!busy[i]&&v<.05&&turn/dt<.1?still[i]+dt:0;if(still[i]>r.wait)r.wait=still[i];if(i){r.stood=Math.max(r.stood,still[1]);still[2]=leant||!still[1]?0:still[2]+dt;r.alone=Math.max(r.alone,still[2]);}back[i]=v>.25&&face<-.1&&(j.mode==='walk'||j.mode==='carry'||i===1)&&!busy[i]?back[i]+dt:0;r.back=Math.max(r.back,back[i]);if(i)r.sback=Math.max(r.sback,back[i]);r.jump=Math.max(r.jump,v);r.turn=Math.max(r.turn,turn/dt);was[i]={x:p.x,z:p.z,h:p.heading};});}};
}
/** The crew on their own, stepped just as the screen steps them at each speed. */
function crew(j:CableJob,pace:number,l=look(j)){const a=new CableAssist(),frame=1/60;const t0=j.s.time;let lost=false;for(let f=0;f<300*60/pace&&j.s.phase!=='result';f++){let left=frame;while(left>1e-4){const d=Math.min(CREW_STEP,left*pace),o=a.next(d,j);lost||=o.lost;if(o.press)j.press();j.step(d,o.input);l.at(d);j.events=[];left-=d/pace;}}return {...l.r,took:j.s.time-t0,lost,done:j.s.phase==='result'};}
/** On top of that, where the job is half the length: the cable stays where it is at each of the four ramps until both hands have got down to it. */
const HANDS=.8;
/** Seconds the job took before anybody kept clear of anybody: the most it may slow down is a tenth. It was a twentieth while people got down to a ramp and up again in a fifth of a second: at the pace of a person that is a second more for each ramp and each lid. */
const BEFORE:Record<string,number>={stageramps:78.9,stagecable:41,fohramps:95,fohcable:46.7};
describe('Cable Crew: nobody walks through a ramp in somebody\'s arms',()=>{
 for(const from of ['stage','foh'] as const)for(const first of ['ramps','cable'] as const)for(const pace of [1,2,3,4])it('the crew from '+from+', '+first+' first, at '+pace+'x',()=>{const j=parked(from);if(first==='cable')cableOut(j);const r=crew(j,pace);
  expect(r.done).toBe(true);expect(r.lost).toBe(false);expect(r.near,'a ramp to the other person').toBeGreaterThan(.15);expect(r.ramps,'ramp to ramp').toBeGreaterThan(.15);expect(r.wait,'standing about').toBeLessThan(4);expect(r.back,'walking backwards').toBeLessThan(.3);expect(r.took).toBeLessThan(BEFORE[from+first]*1.1+(first==='cable'?4*HANDS:0));},60000);
 const kept:string[]=[];
 // The player goes where they like: straight at the other one, with a ramp and without.
 for(let seed=1;seed<=20;seed++)for(const load of [true,false])it('the player walks straight at the other one, '+(load?'with a ramp':'hands free')+', '+seed,()=>{const j=parked(seed%2?'stage':'foh'),l=look(j),a=new CableAssist(),dt=1/60;let hits=0;
  for(let t=0;t<90;t+=dt){let o:{press:boolean;input:JobInput};const at=t>seed*1.3%23&&(t-seed*1.3%23)%(5+seed%7*3)<3+seed%7*3-(seed%7>3?4:0)&&(load?j.mode==='carry':j.mode==='walk');if(at){const m=j.mate.walk,d=gap(m,j.me)||1;hits++;o={press:false,input:{want:{x:(m.x-j.me.x)/d,z:(m.z-j.me.z)/d}}};}else o=a.next(dt,j);if(o.press)j.press();j.step(dt,o.input);l.at(dt,at);j.events=[];}
  expect(hits).toBeGreaterThan(200);const near={...l.r},r=crew(j,1);expect(near.near).toBeGreaterThan(.15);expect(near.ramps).toBeGreaterThan(.15);expect(near.sback,'the other one going backwards').toBeLessThan(.3);/* Lean on somebody without a break and they can only stand there until there is room. */expect(near.alone,'the other one stuck').toBeLessThan(2.5);if(near.stood>=4)kept.push(seed+(load?' with a ramp ':' hands free ')+near.stood.toFixed(1)+' s');expect(r.done,'finishes once they let go').toBe(true);expect(r.near).toBeGreaterThan(.15);},60000);
 /* Whether they get by while somebody leans on them the whole time is chance: every one of the forty counts, not the first six. Over two hundred it was three before the hands held on and is six since, and that is no more than luck. */
 it('leant on, the other one is hardly ever kept standing',()=>expect(kept.length,kept.join(', ')).toBeLessThan(4));
});
