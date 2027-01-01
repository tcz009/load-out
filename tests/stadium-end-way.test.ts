import {describe,expect,it} from 'vitest';
import {EndAssist,nextTask} from '../src/stadium/end-assist';
import {EndPointer} from '../src/stadium/end-way';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {pedestrianClear} from '../src/render/pedestrian-nav';
/* Somebody who only ever walks straight at the yellow pointer when they are on
 * foot, through whole shifts: to the stand, down with a piece, back to the cab.
 * They must never stand still for a second, unless somebody is in the way and
 * the job itself is holding them there. */
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/40,SECOND=40,STILL={throttle:0,steer:0,lift:0};
type Leg={key:string;t:number;stuck:string;/** seconds behind another lift that is setting down first */queue:number;/** stops of a second, one straight after another */held?:number;last?:number};
function shift(seed:number,straight:boolean){
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;},j=new EndJob({...freshSave(),phase:'work'}),p=new EndPointer(),legs:Leg[]=[],a=new EndAssist();let been:Pt[]=[],leg:Leg|null=null,t=0,idle=0,way=0,was=j.s.aboard;
 for(;j.s.phase==='work'&&t<2400;t+=DT){
  const task=nextTask(j),near=j.nearPiece(),next=j.mode==='walk'?near>=0?near:j.choose(j.my,j.me)?.piece??-1:-1,lead=p.look(DT,j,task.do,next),on=p.errand;j.events=[];
  if(was!==j.s.aboard||j.mode==='set'){was=j.s.aboard;/* Some have a wander first. */idle=rnd()*2.5;way=rnd()*6.28;}
  if(!lead||!on||j.s.aboard){leg=null;been=[];const n=a.next(DT,j);if(n.press)j.press();j.step(DT,n.input);continue;}
  if(idle>0&&j.mode==='walk'){idle-=DT;j.step(DT,{drive:STILL,want:{x:Math.sin(way),z:Math.cos(way)}});continue;}
  if(on.key==='aside'&&gap(on,j.me)<.2){/* Out of their way, and waiting for them. */been=[];j.step(DT,{drive:STILL,want:{x:0,z:0}});continue;}
  const want=on.key==='cab'?'up':on.key.startsWith('piece')?'lift':'set',who=j.mode==='carry'?j.my.c:j.me;if(!leg||leg.key!==on.key){leg={key:on.key,t:0,stuck:'',queue:0};legs.push(leg);been=[];}
  const e=j.miss;if(j.ready()?.act===want&&(want!=='set'||e&&Math.hypot(e.x,e.z)<.3)){j.press();been=[];j.step(DT,{drive:STILL,want:{x:0,z:0}});continue;}
  const to=straight?on:lead,d=gap(to,who)||1,k=Math.min(1,d*2+.25);leg.t+=DT;been.push({x:who.x,z:who.z});const old=been[been.length-1-SECOND];
  if(old&&gap(old,who)<.08&&(/* Behind another lift, or while two of them carry a piece past: there is nowhere to go until they are by. */j.mode==='carry'&&j.pairs.some(q=>q!==j.my&&[q.c,...q.who].some(w=>Math.abs(w.x-j.my.c.x)<1.9&&Math.abs(w.z-j.my.c.z)<1.1))||on.key==='aside'&&j.pairs.some(q=>q!==j.my&&q.job==='carry'&&gap(q.c,j.me)<2.4))){leg.queue+=DT;been.shift();}
  else if(old&&gap(old,who)<.08&&(leg.held=t-(leg.last??-9)<1.2?leg.held!+1:1,leg.last=t,been=[],leg.held<2)){/* somebody crossing in front: a second, and on */}
  else if(old&&gap(old,who)<.08){leg.stuck=on.key+' '+who.x.toFixed(2)+','+who.z.toFixed(2)+' to '+to.x.toFixed(2)+','+to.z.toFixed(2)+' at '+t.toFixed(0)+' by '+j.around(j.mode==='carry'?null:j.me,j.mode==='carry'?j.my:undefined).filter(s=>Math.hypot(s.x-who.x,s.z-who.z)<2.2).map(s=>s.id).join();been=[];if(legs.filter(l=>l.stuck).length>25)break;if(straight&&j.mode==='walk'){const q=lead;Object.assign(j.me,{x:q.x,z:q.z});}}
  j.step(DT,{drive:STILL,want:{x:(to.x-who.x)/d*k,z:(to.z-who.z)/d*k}});
 }
 return {legs,t,done:j.s.phase!=='work',mine:j.s.mine};
}
const all=(straight:boolean,n:number)=>Array.from({length:n},(_,i)=>shift((i+1)*7919,straight));
describe('The no-crane end: the yellow pointer leads along a way that can be walked',()=>{
 it('to the stand, down with a piece and back to the cab, through whole shifts',()=>{const o=all(false,/* one walk back to the cab a shift: enough shifts for six */7),legs=o.flatMap(s=>s.legs),stuck=legs.filter(l=>l.stuck);console.log('end: '+legs.length+' legs, '+stuck.length+' stopped, longest '+Math.max(...legs.map(l=>l.t)).toFixed(1)+' s, longest wait behind another lift '+Math.max(...legs.map(l=>l.queue)).toFixed(1)+' s, by hand '+o.map(s=>s.mine+(s.done?'':' NOT DONE')).join());expect(stuck.map(l=>l.stuck)).toEqual([]);expect(Math.max(...legs.map(l=>l.queue))).toBeLessThan(30);expect(o.every(s=>s.done)).toBe(true);expect(legs.filter(l=>l.key==='cab').length).toBeGreaterThan(5);},400000);
 /* From the ends of the machine and from beside it, back to the seat. */
 const back=(x:number,z:number,straight:boolean)=>{const j=new EndJob({...freshSave(),phase:'work'}),p=new EndPointer(),f=j.motion.pose,s=Math.sin(f.heading),c=Math.cos(f.heading);j.s.aboard=false;Object.assign(j.me,{x:f.x+c*x+s*z,z:f.z-s*x+c*z});let still=0;for(let t=0;t<20;t+=DT){const l=p.look(DT,j,'drive' as never,-1)!,to=straight?p.errand!:l,d=gap(to,j.me)||1,was={x:j.me.x,z:j.me.z};if(j.ready()?.act==='up')return true;j.step(DT,{drive:STILL,want:{x:(to.x-j.me.x)/d,z:(to.z-j.me.z)/d}});j.events=[];still=gap(was,j.me)<.003?still+DT:0;if(still>1)return false;}return false;};
 const FROM=[[0,4],[.2,3.6],[-.2,3.6],[0,-3],[.15,-3],[-.15,-3]] as const;
 it('from in front of the forks and from behind the machine to its step',()=>{expect(FROM.map(([x,z])=>back(x,z,false))).toEqual(FROM.map(()=>true));});
 it('the old pointer, straight at the machine, does not',()=>{const o=FROM.map(([x,z])=>back(x,z,true));console.log('end, straight at the machine: '+o.filter(v=>!v).length+' of '+o.length+' stopped');expect(o.filter(v=>!v).length).toBeGreaterThan(3);});
 it('leads to the step and not into the side of the cab, from wherever they stand round it',()=>{
  const never:string[]=[];let all=0;for(let dx=-2.4;dx<=2.4;dx+=.6)for(let dz=-2.6;dz<=2.6;dz+=.4){const j=new EndJob({...freshSave(),phase:'work'}),p=Object.assign(j.motion.pose,/* as it was really left */{x:12.49,z:-3.67,heading:.05});j.s.aboard=false;for(const q of j.pairs)q.rest=1e9;Object.assign(j.me,{x:p.x+dx,z:p.z+dz});if(!pedestrianClear(j.me,j.around(j.me)))continue;all++;
   const e=new EndPointer();let up=false;for(let t=0;t<12&&!up;t+=DT){const l=e.look(DT,j,'fetch',-1),d=l?gap(l,j.me)||1:1;j.step(DT,{drive:STILL,want:l?{x:(l.x-j.me.x)/d,z:(l.z-j.me.z)/d}:{x:0,z:0}});up=j.ready()?.act==='up';}if(!up)never.push(dx.toFixed(1)+','+dz.toFixed(1));}
  expect(all).toBeGreaterThan(40);expect(never).toEqual([]);
 },60000);
});
