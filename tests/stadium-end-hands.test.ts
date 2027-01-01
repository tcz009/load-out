import {writeFileSync} from 'node:fs';
import {expect,it} from 'vitest';

import {nextTask,planDrive,roll} from '../src/stadium/end-assist';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {AHEAD,CARGO,GUESS,PIECES,LANE_A,LORRY,LOW,PARK,TRAVEL,ROW_Z,SPOT_Z,bedSlot,slotX,spotX,stackSpot} from '../src/stadium/end-plan';
import {F25,axle,forward,wrapAngle,type Pt} from '../src/plant/forklift-motion';
import {pedestrianClear,pedestrianRoute} from '../src/render/pedestrian-nav';
import {solid} from './stadium-end-solid';
import {Held} from './stadium-end-held';
import {LORRY_FRONT} from '../src/stadium/end-routes';
const DT=1/40,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Not the crew's own driving: an ordinary player with a stick, who plans round what they can
 * see, waits for traffic, touches things now and then, backs off and tries again. No traffic
 * plan of theirs is known to the others, who have to cope. Each seed has its own pace. */
type G=Generator<{drive?:any;want?:Pt;press?:boolean},any,void>;
function* player(j:EndJob,rnd:()=>number,log:string[],/** stops to look at their phone, and goes for things the crew already have */careless=false):G{
 const m=j.motion,note=(s:string)=>log.push(j.s.time.toFixed(0)+' '+s+' me '+[m.pose.x,m.pose.z,m.pose.heading].map(v=>v.toFixed(2)).join(',')+' b'+j.s.bumps+' left '+j.left+' out '+j.out);
 function* wait(s:number):G{for(let t=0;t<s;t+=DT)yield {};}
 function* drive(path:Pt[],reverse:boolean,speed:number,most:number):G{speed*=.75+rnd()*.5;
  let i=0,since=0,hold=-9,gave=0;const knocks=j.s.bumps,p=path,seen:number[][]=[];
  for(let t=0;t<most;t+=DT){
   const {x,z,heading:h,speed:v}=m.pose,a={x:x+Math.sin(h)*.78,z:z+Math.cos(h)*.78},off=(k:number)=>Math.hypot(p[k].x-a.x,p[k].z-a.z);while(i<p.length-1&&off(i+1)<=off(i))i++;let left=off(i);for(let k=i;k<p.length-1;k++)left+=Math.hypot(p[k+1].x-p[k].x,p[k+1].z-p[k].z);
   const e=p[p.length-1],b=p[p.length-2]??a,l=Math.hypot(e.x-b.x,e.z-b.z)||1,past=((a.x-e.x)*(e.x-b.x)+(a.z-e.z)*(e.z-b.z))/l;if(i>=p.length-2&&past>-.04){yield {};if(Math.abs(v)<.05)return 'ok';continue;}
   if(t-gave<9){const s=Math.sin(h),c=Math.cos(h),dir=reverse?-1:1,near=j.machines.some((o,k)=>{const {x:mx,z:mz,heading:mh}=o.motion.pose,was=seen[k],fast=was?Math.hypot(mx-was[0],mz-was[1])/DT:0;seen[k]=[mx,mz];if(fast<.25)return false;const go=Math.sign((mx-was[0])*Math.sin(mh)+(mz-was[1])*Math.cos(mh))||1;return [0,.7,1.4].some(q=>{const px=mx+Math.sin(mh)*go*fast*q-a.x,pz=mz+Math.cos(mh)*go*fast*q-a.z,on=(px*s+pz*c)*dir,o2=Math.abs(px*c-pz*s);return on>0&&on<4.6&&o2<2.3;});});if(near)hold=t;if(t-hold<.45){since=0;yield {};continue;}gave=t;}else if(t-gave>12)gave=t;
   const want=1.1;let g=p[p.length-1],run=off(i);for(let k=i;k<p.length;k++){if(k>i)run+=Math.hypot(p[k].x-p[k-1].x,p[k].z-p[k-1].z);if(run>=want){g=p[k];break;}}if(off(p.length-1)<want){const more=want-off(p.length-1);g={x:e.x+(e.x-b.x)/l*more,z:e.z+(e.z-b.z)/l*more};}
   const s=Math.sin(h),c=Math.cos(h),dx=g.x-a.x,dz=g.z-a.z,side=dx*c-dz*s,dist=dx*dx+dz*dz,steer=clamp(-Math.atan(2*side/Math.max(.2,dist)*1.56)/.62,-1,1),top=reverse?1.5:speed,go=clamp(Math.min(top,.35+left*.9)-Math.abs(v),-1,1);
   yield {drive:{throttle:(reverse?-1:1)*(left<.03?0:Math.max(.12,clamp(.35+go,0,1))),steer,lift:0}};
   if(j.s.bumps!==knocks)return 'touched';if(Math.abs(v)<.02){if(++since>270)return 'stuck';}else since=0;
  }return 'late';}
 function* fork(top:number):G{for(let t=0;t<12&&Math.abs(top-m.pose.fork)>.015;t+=DT)yield {drive:{throttle:0,steer:0,lift:clamp((top-m.pose.fork)*6,-1,1)}};}
 function* lift(up:boolean):G{for(let t=0;t<(up?5:9)&&!!j.held!==up;t+=DT)yield {drive:{throttle:0,steer:0,lift:up?.6:-.8}};}
 function* straight(by:number):G{const a=axle(m.pose),f=forward(m.pose.heading);return yield* drive(Array.from({length:9},(_,i)=>({x:a.x+f.x*by*i/8,z:a.z+f.z*by*i/8})),by<0,1,12);}
 function* into(mark:Pt,h:number):G{const a=axle(m.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z;return yield* drive(Array.from({length:13},(_,i)=>({x:mark.x-f.x*d*(1-i/12),z:mark.z-f.z*d*(1-i/12)})),d<0,.8,20);}
 function* go(to:{x:number;z:number;h:number}):G{for(let t=0;t<9;t++){const p=m.pose,a=axle(p);if(Math.hypot(a.x-to.x,a.z-to.z)<.42&&Math.abs(wrapAngle(p.heading-to.h))<.17)return true;const all=Object.create(j,{machines:{value:j.machines.map(k=>({...k,drive:null}))}}) as EndJob,way=planDrive(all,to,false,false,30000)??planDrive(j,to,false,true,30000);if(!way){note('no way');yield* wait(.9);continue;}
  for(const w of way)if(w.kind==='drive'){const r=yield* drive([...w.path],!!w.reverse,2.2,40);if(r!=='ok'){note(r+' '+m.bump);if(r==='touched')yield* straight(w.reverse?2.6:-2.6);else{const out=roll(j);if(out?.kind==='drive')yield* drive([...out.path],!!out.reverse,.8,9);}yield* wait(.6);break;}}}return false;}
 function* walk(find:()=>{p:Pt;face:number}|null,act:string):G{for(let n=0;n<5;n++){const q=find();if(!q)return false;const way=pedestrianRoute(j.me,q.p,j.around(j.me));if(!way){yield* wait(.5);continue;}let i=1;for(let t=0;t<6;t+=DT){if(j.ready()?.act===act)return true;while(i<way.length-1&&Math.hypot(way[i].x-j.me.x,way[i].z-j.me.z)<.14)i++;const w=way[Math.min(i,way.length-1)],dx=w.x-j.me.x,dz=w.z-j.me.z,d=Math.hypot(dx,dz)||1,k=clamp(d*1.8+.12,0,1);yield {want:{x:dx/d*k,z:dz/d*k}};}}return false;}
 while(j.s.phase==='work'){
  if(careless&&rnd()<.12){note('stands about');yield* wait(8+rnd()*32);}
  const t=nextTask(careless&&rnd()<.3?Object.create(j,{machines:{value:j.machines.map(k=>({...k,target:-1}))}}) as EndJob:j),l=j.s.stillages[t.k],p=m.pose;
  if(!j.s.aboard){
   if(j.mode==='carry'){const c=j.my,path=[...c.path];for(let s=0;s<12&&j.mode==='carry'&&j.ready()?.act!=='set';s+=DT){const goal=path[0]&&path.length>1?path[0]:{x:j.s.stillages[c.to].x,z:j.s.stillages[c.to].z+stackSpot(j.s.stillages[c.to].kind,c.index).z},dx=goal.x-c.c.x,dz=goal.z-c.c.z,d=Math.hypot(dx,dz)||1;if(path.length>1&&d<.2){path.shift();continue;}const k=clamp(d*1.8+.12,0,1);yield {want:{x:dx/d*k,z:dz/d*k}};}if(j.ready()?.act==='set')yield {press:true};else yield* wait(.5);continue;}
   if(j.mode!=='walk'){yield* wait(.25);continue;}
   if(t.do==='hand'||t.do==='wait'&&j.left>0){const i=[...Array(48).keys()].filter(i=>j.open(i)&&!j.pairs.some(q=>q!==j.my&&q.piece===i)).sort((a,b)=>Math.min(...j.hold2(a).map(q=>Math.hypot(q.x-j.me.x,q.z-j.me.z)))-Math.min(...j.hold2(b).map(q=>Math.hypot(q.x-j.me.x,q.z-j.me.z))))[0];if(i!==undefined&&(yield* walk(()=>{const c=[...j.hold2(i)].filter(q=>pedestrianClear(q,j.around(j.me))).sort((a,b)=>Math.hypot(a.x-j.me.x,a.z-j.me.z)-Math.hypot(b.x-j.me.x,b.z-j.me.z))[0];return c?{p:c,face:0}:null;},'lift')))yield {press:true};else yield* wait(.4);continue;}
   if(t.do==='wait'&&j.inTheWay!=='machine'){yield* wait(.5);continue;}
   if(yield* walk(()=>{const q=j.steps().filter(c=>pedestrianClear(c,j.around(j.me,undefined,0))).sort((a,b)=>Math.hypot(a.x-j.me.x,a.z-j.me.z)-Math.hypot(b.x-j.me.x,b.z-j.me.z))[0];return q?{p:q,face:0}:null;},'up'))yield {press:true};continue;}
  if(t.do==='hand'||t.do==='wait'){if(j.ready()?.act==='down'){yield {press:true};continue;}if(p.fork>.4)yield* fork(.2);if(j.target()&&m.entry(j.target()!).inserted>-.2)yield* straight(-2.2);yield* go({x:PARK.x,z:PARK.z,h:0});yield* wait(.5);continue;}
  if(t.do==='fetch'||t.do==='out'){const h=t.do==='fetch'?wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI):wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI+Math.PI),f=forward(h);if(j.target()&&j.target()!==l&&m.entry(j.target()!).inserted>-.1)yield* straight(-1.8);if(p.fork>.35)yield* fork(LOW);const in_=j.target()===l?m.entry(l):null,home=!!in_&&in_.inserted>1&&Math.abs(in_.across)<.12;if(!home){/* part of the way in: out, and square up again */if(in_&&in_.inserted>-.1&&Math.abs(in_.across)<1)yield* straight(-1.8);if(!(yield* go({x:l.x-f.x*(AHEAD+3.5),z:l.z-f.z*(AHEAD+3.5),h})))continue;yield* fork(LOW);yield* into({x:l.x-f.x*AHEAD,z:l.z-f.z*AHEAD},h);}yield* lift(true);if(j.held){note('got '+t.do);yield* fork(TRAVEL);yield* straight(-1.9);}else {note('missed '+t.do);yield* straight(-1.6);}continue;}
  if(t.do==='row'||t.do==='spot'){const free=j.freeSpot(),row=t.do==='row',x=row?slotX(j.dock):spotX(free),h=row?Math.PI:0,z=row?ROW_Z:SPOT_Z;if((row?j.dock:free)<0){yield* wait(.4);continue;}if(!(yield* go({x,z:row?LANE_A+.2:LANE_A,h})))continue;yield* into({x,z:z+(row?AHEAD:-AHEAD)},h);yield* lift(false);note('down '+t.do+' '+!j.held);yield* straight(-2);continue;}
  if(!j.lorryHere){yield* wait(.6);continue;}const bed=j.freeBed();if(bed<0){yield* wait(.4);continue;}const b=bedSlot(bed),hold=Math.max(0,m.save().hold.z-AHEAD-.78),front=LORRY_FRONT+hold+.25;if(!(yield* go({x:b.x,z:front,h:Math.PI})))continue;yield* fork(LORRY.y+CARGO.slab+.1);yield* into({x:b.x,z:b.z+AHEAD+hold},Math.PI);yield* lift(false);note('lorry '+!j.held);yield* into({x:b.x,z:front},Math.PI);yield* fork(LOW);
 }
}
it('is finished by players of every pace, in about nine minutes, and nothing goes through anything',()=>{
 for(let seed=1;seed<=(process.env.WIDE?20:3);seed++){
  let r=seed*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,j=new EndJob({...freshSave(),phase:'work'}),log:string[]=[],g=player(j,rnd,log),seen={near:9},held=new Held();let n=0;
  while(j.s.phase==='work'&&j.s.time<800){const o=g.next();if(o.done)break;if(o.value.press)j.press();j.step(DT,{drive:o.value.drive,want:o.value.want});j.events=[];held.look(DT,j,o.value);if(++n%4===0)solid(j,seen,/* setting down back to back at two stillages side by side */.35);}
  /* a design figure, not a guard: two crew pairs on foot instead of three take longer, in return for nobody ever being stuck and hardly any waiting */expect(j.s.time,'about nine minutes by hand, seed '+seed).toBeLessThan(540);/* so the longer time cannot hide waiting: with a piece or at the wheel 3 s, on foot or with their hands on one 5 s */for(const [kind,most] of [['piece',3],['wheel',3],['foot',5],['lift',5]] as const)expect(held.longest[kind],'seed '+seed+' held '+kind+' at '+held.where[kind]).toBeLessThanOrEqual(most);expect(j.s.bumps,'seed '+seed).toBeLessThan(9);expect(j.s.phase,'seed '+seed+'\n'+log.slice(-12).join('\n')).toBe('result');expect(j.bumpLog,'seed '+seed).toEqual([]);expect(j.s.stillages.reduce((n,l)=>n+l.pieces.length,0)).toBe(PIECES.length);expect(j.s.mine).toBeGreaterThanOrEqual(GUESS.hands);expect(j.s.runs).toBeGreaterThan(2);
 }
},600000);

it('never stands still for good, however careless the player is',()=>{
 const first=Number(process.env.SEED??1),stuck:string[]=[];let slowest=0;
 /* each of these stood still for good once */for(const seed of process.env.WIDE?Array.from({length:Number(process.env.MANY??30)},(_,i)=>first+i):[3,14,25,39,40,41,43,45]){
  let r=seed*15485;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,j=new EndJob({...freshSave(),phase:'work'}),log:string[]=[],g=player(j,rnd,log,true),seen={near:9};let n=0,last='',since=0,worst=0,fault='',knocks=0,moved=0;const state=()=>JSON.stringify({aboard:j.s.aboard,me:[j.me.x,j.me.z],pairs:j.pairs.map(p=>[p.job,p.piece,p.to,p.c,p.stuck,...p.who.map(w=>[w.x,w.z,w.busy])]),machines:j.machines.map(k=>[k.job,k.target,k.load,axle(k.motion.pose),k.motion.pose.heading,k.drive?.by,k.drive?.held,k.job,!!k.off,!!k.kept,k.stay,k.motion.pose.speed,k.drive?.step?.kind==='drive'&&!!k.drive.step.reverse]),fork:{...j.motion.pose,load:j.motion.carrying}});
  while(j.s.phase==='work'&&j.s.time<2400){const o=g.next();if(o.done)break;if(o.value.press)j.press();j.step(DT,{drive:o.value.drive,want:o.value.want});j.events=[];if(Math.abs(j.motion.pose.speed)>.05)moved=j.s.time;if(++n%4===0)try{solid(j,seen,.35);}catch(e){const m=String((e as Error).message);/* driven hard into somebody who is standing: the few centimetres before it stops */if(!(j.motion.bump&&/^(ours|theirs) \d in you|^you in /.test(m))){fault=m.slice(0,200);break;}}/* they may reverse into somebody; nobody may drive into them */if(j.bumpLog.length>knocks){knocks=j.bumpLog.length;if(!/ you /.test(j.bumpLog[knocks-1])||j.s.time-moved>.5){fault='stood still, touched '+j.bumpLog[knocks-1];break;}}
   const now=[j.left,j.out,j.s.mine,j.s.runs,j.s.stillages.map(l=>l.at+l.pieces.length+l.sorted)].join();if(now!==last){last=now;since=j.s.time;}worst=Math.max(worst,j.s.time-since);if(worst>240)break;}
  if(process.env.LOOK)writeFileSync(process.env.LOOK+'-'+seed+'.json',JSON.stringify({seed,time:j.s.time,phase:j.s.phase,fault,bumps:j.s.bumps,save:j.save(),log:log.slice(-12),state:state()}));
  slowest=Math.max(slowest,j.s.time);if(j.s.phase!=='result')stuck.push('seed '+seed+' '+fault+' at '+j.s.time.toFixed(0)+'\n'+log.slice(-8).join('\n')+'\n'+state());
 }
 if(process.env.WIDE)console.log(stuck.join('\n\n')+'\nseeds '+first+' on, '+stuck.length+' stuck, '+'slowest '+slowest.toFixed(0)+' s');expect(stuck.join('\n\n')).toBe('');
},3000000);
