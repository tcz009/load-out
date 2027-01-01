import {EndPointer} from '../src/stadium/end-way';
import {nextTask,planDrive,roll} from '../src/stadium/end-assist';
import type {EndJob} from '../src/stadium/end-job';
import {AHEAD,CARGO,LANE_A,LORRY,LOW,PARK,TRAVEL,ROW_Z,SPOT_Z,bedSlot,slotX,spotX,stackSpot} from '../src/stadium/end-plan';
import {LORRY_FRONT} from '../src/stadium/end-routes';
import {axle,forward,wrapAngle,type ForkInput,type Pt} from '../src/plant/forklift-motion';
import {pedestrianClear,pedestrianRoute} from '../src/render/pedestrian-nav';
/** The piece the pointer sends them to, as the shift itself picks it. */
const nextPiece=(j:EndJob)=>{const n=j.nearPiece();return n>=0?n:j.choose(j.my,j.me)?.piece??-1;};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Not the crew's own driving: an ordinary player with a stick, who plans round what they can
 * see, waits for traffic, touches things now and then, backs off and tries again. No traffic
 * plan of theirs is known to the others, who have to cope. Each seed has its own pace. */
export type Does={drive?:ForkInput;want?:Pt;press?:boolean;/** and what was asked for */verb?:string};
type G=Generator<Does,any,void>;/** seconds a picture, as the screen has them */export const pic={dt:1/40};
export function* player(j:EndJob,rnd:()=>number,log:string[],/** stops to look at their phone, and goes for things the crew already have */careless=false,/** on foot, straight at the yellow pointer and nowhere else */pointer:EndPointer|null=null):G{
 const m=j.motion,note=(s:string)=>log.push(j.s.time.toFixed(0)+' '+s+' me '+[m.pose.x,m.pose.z,m.pose.heading].map(v=>v.toFixed(2)).join(',')+' b'+j.s.bumps+' left '+j.left+' out '+j.out);
 function* wait(s:number):G{for(let t=0;t<s;t+=pic.dt)yield {};}
 function* drive(path:Pt[],reverse:boolean,speed:number,most:number):G{speed*=.75+rnd()*.5;
  let i=0,since=0,hold=-9,gave=0;const knocks=j.s.bumps,p=path,seen:number[][]=[];
  for(let t=0;t<most;t+=pic.dt){
   const {x,z,heading:h,speed:v}=m.pose,a={x:x+Math.sin(h)*.78,z:z+Math.cos(h)*.78},off=(k:number)=>Math.hypot(p[k].x-a.x,p[k].z-a.z);while(i<p.length-1&&off(i+1)<=off(i))i++;let left=off(i);for(let k=i;k<p.length-1;k++)left+=Math.hypot(p[k+1].x-p[k].x,p[k+1].z-p[k].z);
   const e=p[p.length-1],b=p[p.length-2]??a,l=Math.hypot(e.x-b.x,e.z-b.z)||1,past=((a.x-e.x)*(e.x-b.x)+(a.z-e.z)*(e.z-b.z))/l;if(i>=p.length-2&&past>-.04){yield {};if(Math.abs(v)<.05)return 'ok';continue;}
   if(t-gave<9){const s=Math.sin(h),c=Math.cos(h),dir=reverse?-1:1,near=j.machines.some((o,k)=>{const {x:mx,z:mz,heading:mh}=o.motion.pose,was=seen[k],fast=was?Math.hypot(mx-was[0],mz-was[1])/pic.dt:0;seen[k]=[mx,mz];if(fast<.25)return false;const go=Math.sign((mx-was[0])*Math.sin(mh)+(mz-was[1])*Math.cos(mh))||1;return [0,.7,1.4].some(q=>{const px=mx+Math.sin(mh)*go*fast*q-a.x,pz=mz+Math.cos(mh)*go*fast*q-a.z,on=(px*s+pz*c)*dir,o2=Math.abs(px*c-pz*s);return on>0&&on<4.6&&o2<2.3;});});if(near)hold=t;if(t-hold<.45){since=0;yield {};continue;}gave=t;}else if(t-gave>12)gave=t;
   const want=1.1;let g=p[p.length-1],run=off(i);for(let k=i;k<p.length;k++){if(k>i)run+=Math.hypot(p[k].x-p[k-1].x,p[k].z-p[k-1].z);if(run>=want){g=p[k];break;}}if(off(p.length-1)<want){const more=want-off(p.length-1);g={x:e.x+(e.x-b.x)/l*more,z:e.z+(e.z-b.z)/l*more};}
   const s=Math.sin(h),c=Math.cos(h),dx=g.x-a.x,dz=g.z-a.z,side=dx*c-dz*s,dist=dx*dx+dz*dz,steer=clamp(-Math.atan(2*side/Math.max(.2,dist)*1.56)/.62,-1,1),top=reverse?1.5:speed,go=clamp(Math.min(top,.35+left*.9)-Math.abs(v),-1,1);
   yield {drive:{throttle:(reverse?-1:1)*(left<.03?0:Math.max(.12,clamp(.35+go,0,1))),steer,lift:0}};
   if(j.s.bumps!==knocks)return 'touched';if(Math.abs(v)<.02){if(++since>270)return 'stuck';}else since=0;
  }return 'late';}
 function* fork(top:number):G{for(let t=0;t<12&&Math.abs(top-m.pose.fork)>.015;t+=pic.dt)yield {drive:{throttle:0,steer:0,lift:clamp((top-m.pose.fork)*6,-1,1)}};}
 function* lift(up:boolean):G{for(let t=0;t<(up?5:9)&&!!j.held!==up;t+=pic.dt)yield {drive:{throttle:0,steer:0,lift:up?.6:-.8}};}
 function* straight(by:number):G{const a=axle(m.pose),f=forward(m.pose.heading);return yield* drive(Array.from({length:9},(_,i)=>({x:a.x+f.x*by*i/8,z:a.z+f.z*by*i/8})),by<0,1,12);}
 function* into(mark:Pt,h:number):G{const a=axle(m.pose),f=forward(h),d=(mark.x-a.x)*f.x+(mark.z-a.z)*f.z;return yield* drive(Array.from({length:13},(_,i)=>({x:mark.x-f.x*d*(1-i/12),z:mark.z-f.z*d*(1-i/12)})),d<0,.8,20);}
 function* go(to:{x:number;z:number;h:number}):G{for(let t=0;t<9;t++){const began=j.s.time,p=m.pose,a=axle(p);if(Math.hypot(a.x-to.x,a.z-to.z)<.42&&Math.abs(wrapAngle(p.heading-to.h))<.17)return true;const all=Object.create(j,{machines:{value:j.machines.map(k=>({...k,drive:null}))}}) as EndJob,way=planDrive(all,to,false,false,30000)??planDrive(j,to,false,true,30000);if(!way){note('no way '+m.bump);yield* wait(.9);/* up against something, and nobody sits there looking at it: back off a bit */if(t%3===2&&m.bump)yield* straight(-1.2);continue;}
  for(const w of way)if(w.kind==='drive'){const r=yield* drive([...w.path],!!w.reverse,2.2,40);if(r!=='ok'){note(r+' '+m.bump);if(r==='touched')yield* straight(w.reverse?2.6:-2.6);else{const out=roll(j);if(out?.kind==='drive')yield* drive([...out.path],!!out.reverse,.8,9);}yield* wait(.6);break;}}/* told it is there already, and it is not lined up: back a bit and come in again, as anybody would */if(j.s.time===began){note('there already, not square');yield* straight(-1.2);yield* wait(.3);}}return false;}
 /** The stick towards the pointer, till the button says so. */
 function* follow(act:string,most:number):G{for(let t=0;t<most;t+=pic.dt){if(j.ready()?.act===act)return true;/* sent somewhere else meanwhile */const n=nextTask(j).do;if(act!=='set'&&(n==='hand'||n==='wait'&&j.left>0?'lift':'up')!==act)return false;const q=pointer!.look(pic.dt,j,nextTask(j).do,j.mode==='walk'?nextPiece(j):-1),w=j.mode==='carry'?j.my.c:j.me;if(!q){yield {};continue;}const dx=q.x-w.x,dz=q.z-w.z,d=Math.hypot(dx,dz)||1,k=clamp(d*1.5+.25,0,1);yield {want:{x:dx/d*k,z:dz/d*k}};}return false;}
 function* walk(find:()=>{p:Pt;face:number}|null,act:string):G{if(pointer)return yield* follow(act,12);for(let n=0;n<5;n++){const q=find();if(!q)return false;const near=j.around(j.me);const way=pedestrianRoute(j.me,q.p,near);if(!way){yield* wait(.5);continue;}let i=1;for(let t=0;t<6;t+=pic.dt){if(j.ready()?.act===act)return true;while(i<way.length-1&&Math.hypot(way[i].x-j.me.x,way[i].z-j.me.z)<.14)i++;const w=way[Math.min(i,way.length-1)],dx=w.x-j.me.x,dz=w.z-j.me.z,d=Math.hypot(dx,dz)||1,k=clamp(d*1.8+.12,0,1);yield {want:{x:dx/d*k,z:dz/d*k}};}}return false;}
 while(j.s.phase==='work'){
  if(careless&&rnd()<.12){note('stands about');yield* wait(8+rnd()*32);}
  const t=nextTask(careless&&rnd()<.3?Object.create(j,{machines:{value:j.machines.map(k=>({...k,target:-1}))}}) as EndJob:j),l=j.s.stillages[t.k],p=m.pose;
  if(!j.s.aboard){
   if(j.mode==='carry'&&pointer){if(yield* follow('set',20))yield {press:true};continue;}
   if(j.mode==='carry'){const c=j.my,path=[...c.path];/* on from where the piece is, not from the first corner again */{const l=j.s.stillages[c.to],all=[...path.slice(0,-1),{x:l.x,z:l.z+stackSpot(l.kind,c.index).z}],off=all.map((q,k)=>{const b=all[k-1]??q,ux=q.x-b.x,uz=q.z-b.z,n=ux*ux+uz*uz,t=n?clamp(((c.c.x-b.x)*ux+(c.c.z-b.z)*uz)/n,0,1):0;return Math.hypot(b.x+ux*t-c.c.x,b.z+uz*t-c.c.z);});path.splice(0,off.indexOf(Math.min(...off)));}for(let s=0;s<12&&j.mode==='carry'&&j.ready()?.act!=='set';s+=pic.dt){const goal=path[0]&&path.length>1?path[0]:{x:j.s.stillages[c.to].x,z:j.s.stillages[c.to].z+stackSpot(j.s.stillages[c.to].kind,c.index).z},dx=goal.x-c.c.x,dz=goal.z-c.c.z,d=Math.hypot(dx,dz)||1;if(path.length>1&&d<.2){path.shift();continue;}const k=clamp(d*1.8+.12,0,1);yield {want:{x:dx/d*k,z:dz/d*k}};}if(j.ready()?.act==='set')yield {press:true};else yield* wait(.5);continue;}
   if(j.mode!=='walk'){yield* wait(.25);continue;}
   if(t.do==='hand'||t.do==='wait'&&j.left>0){const i=pointer?nextPiece(j):[...Array(48).keys()].filter(i=>j.open(i)&&!j.pairs.some(q=>q!==j.my&&q.piece===i)).sort((a,b)=>Math.min(...j.hold2(a).map(q=>Math.hypot(q.x-j.me.x,q.z-j.me.z)))-Math.min(...j.hold2(b).map(q=>Math.hypot(q.x-j.me.x,q.z-j.me.z))))[0];if(i!==undefined&&i>=0&&(yield* walk(()=>{const c=[...j.hold2(i)].filter(q=>pedestrianClear(q,j.around(j.me))).sort((a,b)=>Math.hypot(a.x-j.me.x,a.z-j.me.z)-Math.hypot(b.x-j.me.x,b.z-j.me.z))[0];return c?{p:c,face:0}:null;},'lift')))yield {press:true};else yield* wait(.4);continue;}
   if(t.do==='wait'&&j.inTheWay!=='machine'){yield* wait(.5);continue;}
   if(yield* walk(()=>{const q=j.steps().filter(c=>pedestrianClear(c,j.around(j.me,undefined,0))).sort((a,b)=>Math.hypot(a.x-j.me.x,a.z-j.me.z)-Math.hypot(b.x-j.me.x,b.z-j.me.z))[0];return q?{p:q,face:0}:null;},'up'))yield {press:true};continue;}
  if(t.do==='hand'||t.do==='wait'){if(j.ready()?.act==='down'){yield {press:true};continue;}if(p.fork>.4)yield* fork(.2);if(j.target()&&m.entry(j.target()!).inserted>-.2)yield* straight(-2.2);yield* go({x:PARK.x,z:PARK.z,h:0});yield* wait(.5);continue;}
  if(t.do==='fetch'||t.do==='out'){const h=t.do==='fetch'?wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI):wrapAngle(l.yaw-Math.round(l.yaw/Math.PI)*Math.PI+Math.PI),f=forward(h);if(j.target()&&j.target()!==l&&m.entry(j.target()!).inserted>-.1)yield* straight(-1.8);if(p.fork>.35)yield* fork(LOW);const in_=j.target()===l?m.entry(l):null,home=!!in_&&in_.inserted>1&&Math.abs(in_.across)<.12;if(!home){/* part of the way in: out, and square up again */if(in_&&in_.inserted>-.1&&Math.abs(in_.across)<1)yield* straight(-1.8);if(!(yield* go({x:l.x-f.x*(AHEAD+3.5),z:l.z-f.z*(AHEAD+3.5),h})))continue;yield* fork(LOW);yield* into({x:l.x-f.x*AHEAD,z:l.z-f.z*AHEAD},h);}yield* lift(true);if(j.held){note('got '+t.do);yield* fork(TRAVEL);yield* straight(-1.9);}else {note('missed '+t.do);yield* straight(-1.6);}continue;}
  if(t.do==='row'||t.do==='spot'){const free=j.freeSpot(),row=t.do==='row',x=row?slotX(j.dock):spotX(free),h=row?Math.PI:0,z=row?ROW_Z:SPOT_Z;if((row?j.dock:free)<0){yield* wait(.4);continue;}if(!(yield* go({x,z:row?LANE_A+.2:LANE_A,h})))continue;yield* into({x,z:z+(row?AHEAD:-AHEAD)},h);yield* lift(false);note('down '+t.do+' '+!j.held);yield* straight(-2);continue;}
  if(!j.lorryHere){yield* wait(.6);continue;}const bed=j.freeBed();if(bed<0){yield* wait(.4);continue;}const b=bedSlot(bed),hold=Math.max(0,m.save().hold.z-AHEAD-.78),front=LORRY_FRONT+hold+.25;if(!(yield* go({x:b.x,z:front,h:Math.PI})))continue;yield* fork(LORRY.y+CARGO.slab+.1);yield* into({x:b.x,z:b.z+AHEAD+hold},Math.PI);yield* lift(false);note('lorry '+!j.held);yield* into({x:b.x,z:front},Math.PI);yield* fork(LOW);
 }
}


/** How long the player has wanted to get on and could not, because of anybody: on foot, with a piece, or at the wheel. */
export class Held{
 longest={foot:0,piece:0,wheel:0,lift:0};where={foot:'',piece:'',wheel:'',lift:''};now=0;kind:'foot'|'piece'|'wheel'|'lift'='foot';private at:Pt={x:0,z:0};
 look(dt:number,j:EndJob,o:Does){
  const aboard=j.s.aboard,kind=aboard?'wheel' as const:j.mode==='carry'?'piece' as const:j.mode==='lift'?'lift' as const:'foot' as const,at=aboard?j.motion.pose:kind==='piece'?j.my.c:j.me;
  if(kind!==this.kind||Math.hypot(at.x-this.at.x,at.z-this.at.z)>(aboard?1.2:.1)){this.kind=kind;this.at={x:at.x,z:at.z};this.now=0;}
  const b=j.motion.bump,wants=kind==='wheel'?Math.abs(o.drive?.throttle??0)>.1&&Math.abs(j.motion.pose.speed)<.05&&(b==='the other forklift'||b==='somebody'||b==='the crew'||(o.drive?.throttle??0)<0&&(b==='stillage'||b==='stillage-channel')):kind==='lift'?j.my.job==='fetch'&&j.my.who.every(w=>w.arrived):Math.hypot(o.want?.x??0,o.want?.z??0)>.2&&j.ready()?.act!=='set';
  if(wants)this.now+=dt;if(this.now>this.longest[kind]){this.longest[kind]=this.now;this.where[kind]=j.s.time.toFixed(1)+' s '+state(j);}
 }
}
export const state=(j:EndJob)=>'me '+j.me.x.toFixed(2)+','+j.me.z.toFixed(2)+' cab '+[j.motion.pose.x,j.motion.pose.z,j.motion.pose.heading].map(v=>v.toFixed(2)).join()+' | '+j.pairs.map(p=>p.job+':'+p.piece+':'+p.to+':'+p.index+'@'+p.c.x.toFixed(3)+','+p.c.z.toFixed(3)+'@'+p.who.map(w=>w.x.toFixed(2)+','+w.z.toFixed(2)).join('/')+'~'+p.stuck.toFixed(1)+' p'+p.path.length+' l'+p.last.length+(p.give?' gives '+p.give.at.x.toFixed(2)+','+p.give.at.z.toFixed(2):'')).join(' ')+' | '+j.machines.slice(0,1).map(m=>m.job+'@'+m.motion.pose.x.toFixed(2)+','+m.motion.pose.z.toFixed(2)+','+m.motion.pose.heading.toFixed(2)+' '+(m.drive?.by??'')+(m.drive?.held.toFixed(0)??'')).join();
