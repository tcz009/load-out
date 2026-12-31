import {driveWay,type Berth} from '../plant/drive-plan';
import {comingAt,footprint} from '../plant/banksman';
import {F25,ForkliftAssist,ForkliftMotion,TRAVEL,axle,forward,line,overlaps,wrapAngle,type AssistStep,type ForkInput,type Pt,type Solid,type StillagePose,type Support} from '../plant/forklift-motion';
import {CROSSING,END_ON,HOME,LOW_LIFT,PICKED,PLATE,SITE,START_Z,TRACK,TRUCK_Z,WAIT_AXLE,carryLegs,clearLegs,dropFor,insideGoodsIn,palletYaw,returnLegs,type Leg} from './restock-plan';
import {FIXED,RestockCrew} from './restock-crew';
/** The machine among the people: what it can run into, what it has on, and the
 * crew's own way of driving it. No drawing and no stock counting in here. */
/** Metres from the machine's middle that it, its load and a second of driving all fit in. */
const NEAR=7;
export class RestockYard{
 readonly crew=new RestockCrew();readonly motion=new ForkliftMotion(0,START_Z,Math.PI,END_ON);
 /** The pallet the machine is after, or has on. */cargo:StillagePose|null=null;index=0;
 constructor(){this.tell();}
 /** The one waiting on the lift is now the driver's to pick up. */
 offer(k:number){const p=this.crew.pallets[k];this.index=k;this.cargo={x:p.x,y:p.y,z:p.z,yaw:Math.PI};}
 /** Checked in: it belongs to whoever is on the bar's pallet truck. */
 hand(){const k=this.index,at=this.cargo!;this.cargo=null;this.crew.pallets[k].where='bay';this.crew.put(k,{...at,yaw:palletYaw(at)});}
 private tell(){this.crew.machine={pose:this.motion.pose,cargo:this.cargo,carrying:this.motion.carrying};}
 /** What the machine could touch just now. The rest of the site need not be asked sixty times a second. */
 nearby(all:readonly Solid[]=this.solids()):Solid[]{const p=this.motion.pose;return all.filter(s=>Math.abs(s.x-p.x)<s.hx+s.hz+NEAR&&Math.abs(s.z-p.z)<s.hx+s.hz+NEAR);}
 solids():Solid[]{
  const l=this.crew.lorry,y=l.lift,lorry:Solid[]=l.here||l.offset<.01?[{id:'lorry body',x:0,z:-5.7,hx:1.27,hz:4.15,y1:3.8},{id:'lorry cab',x:0,z:TRUCK_Z-1.05,hx:1.27,hz:1.05,y1:3.4},{id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge)/2,hx:PLATE.hx,hz:(PLATE.edge-PLATE.inner)/2,y0:Math.max(0,y-.14),y1:y}]:[];
  return [...FIXED,...lorry,...this.crew.solids(this.cargo?this.index:-1)];
 }
 supports():Support[]{const l=this.crew.lorry;return l.here?[{id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge)/2,hx:PLATE.hx,hz:(PLATE.edge-PLATE.inner)/2,y:l.lift,label:'tail lift'}]:[];}
 onBay(){return !!this.cargo&&insideGoodsIn({...this.cargo,yaw:palletYaw(this.cargo)},dropFor(this.index));}
 /** Over the bay, whatever height it is at. */
 onBayAbove(){return !!this.cargo&&insideGoodsIn({...this.cargo,y:0,pitch:0,yaw:palletYaw(this.cargo)},dropFor(this.index));}
 /** Drives the machine, then everybody else gets on with it. */
 step(input:ForkInput|null,dt:number){
  let result:ReturnType<ForkliftMotion['step']>|null=null;
  if(input){result=this.motion.step(input,dt,this.nearby(),this.supports(),this.cargo);if(result.stillage&&this.cargo){this.cargo=result.stillage;Object.assign(this.crew.pallets[this.index],{x:this.cargo.x,y:this.cargo.y,z:this.cargo.z,yaw:palletYaw(this.cargo),pitch:this.cargo.pitch??0,where:'machine'});}}
  this.tell();this.crew.step(dt);return result;
 }
 /** Nothing of the machine's is over the lift, so the next one can be fetched. */
 get liftClear(){const p=this.motion.pose,f=forward(p.heading),nose=this.motion.carrying?HOME+END_ON.hz:F25.tip,z=Math.min(p.z,p.z+f.z*nose);return z>PLATE.edge+1.2||p.x<-4;}
 /** The driver's horn, and what whoever is about to cross makes of it. */
 horn(){this.crew.horn();}
}
export type RestockTask='wait'|'pickup'|'carry'|'clear';
const STILL:ForkInput={throttle:0,steer:0,lift:0};
export {WAIT_AXLE};
/** The bare forks, as something to look out for: all of them, from the mast to the tips. With a gap left at the
 * mast, somebody stood in it could never be backed away from. */
const BARE={...END_ON,hx:.42,hz:(F25.tip-F25.face)/2+.03},BARE_AT=(F25.tip+F25.face)/2-F25.frontAxle;
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
// ---- the way there ---------------------------------------------------------------
/** Every way of doing this drive, best first. Driving back is from wherever the last pallet went. */
export function legsFor(t:RestockTask,k:number):Leg[]{return t==='carry'?carryLegs(k):t==='clear'?clearLegs(k):t==='wait'&&k?[...returnLegs(k-1),...returnLegs(k-1===1||k-1===2?0:1)]:[];}
type On={leg:number;seg:number;i:number};
/** The way the machine faces at a point of a stretch. */
const facing=(l:Leg,seg:number,i:number)=>{const {path,reverse}=l[seg],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];return Math.atan2(b.x-a.x,b.z-a.z)+(reverse?Math.PI:0);};
/** Keeps its place along the real way round the bends, for the arrow on the
 * ground. It never cuts a corner: the arrow is always a point of the way itself. */
export class Guide{
 private key='';private on:On|null=null;private legs:Leg[]=[];
 /** Metres of the way still to go. */
 private left(leg:number,seg:number,i:number){let m=0;this.legs[leg].forEach((q,n)=>{if(n>=seg)for(let j=n===seg?i:0;j<q.path.length-1;j++)m+=gap(q.path[j],q.path[j+1]);});return m;}
 /** Where the arrow lies, a few metres on, and which way it points. Round a bend that spot can be out of the
  * picture: then it is the furthest one along the way that is `seen`, pointing on round. `more` puts it further off. */
 at(y:RestockYard,t:RestockTask,seen?:(x:number,z:number)=>boolean,more=0):{x:number;z:number;yaw:number;reverse:boolean;off:number;left:number}|null{
  const key=t+y.index+(y.motion.carrying?'+':'-'),p=y.motion.pose,a=axle(p);if(key!==this.key){this.key=key;this.legs=legsFor(t,t==='wait'?y.crew.due:y.index);this.on=null;}
  if(!this.legs.length)return null;
  const cost=(o:On)=>{const q=this.legs[o.leg][o.seg].path[o.i];return gap(a,q)+Math.abs(wrapAngle(facing(this.legs[o.leg],o.seg,o.i)-p.heading))*2.2;};
  // Anywhere at all, when it has lost its place; from there on, only a little either side of it.
  const lost=!this.on||cost(this.on)>5;let best:On|null=null,least=Infinity;
  if(lost)this.legs.forEach((l,leg)=>l.forEach((s,seg)=>s.path.forEach((_,i)=>{const o={leg,seg,i},c=cost(o)+leg*.4+seg*.05;if(c<least){least=c;best=o;}})));
  else{const {leg,seg,i}=this.on!,s=this.legs[leg][seg];for(let j=Math.max(0,i-12);j<=Math.min(s.path.length-1,i+12);j++){const o={leg,seg,i:j},c=cost(o);if(c<least-1e-6){least=c;best=o;}}
   if(this.legs[leg][seg+1]&&best!.i>=s.path.length-2)best={leg,seg:seg+1,i:0};}
  this.on=best;const {leg,seg}=best!;let {i}=best!;const s=this.legs[leg][seg],far=(s.reverse?5:3.5)+more;let d=0;while(i<s.path.length-1&&d<far){d+=gap(s.path[i],s.path[i+1]);i++;}
  if(seen&&!seen(s.path[i].x,s.path[i].z)){
   // Nearer first, but never under the machine; then further on.
   let j=i,e=d,found=-1;while(j>best!.i&&e>2.3){if(seen(s.path[j].x,s.path[j].z)){found=j;break;}e-=gap(s.path[j],s.path[j-1]);j--;}
   for(j=i,e=d;found<0&&j<s.path.length-1&&e<9;j++){e+=gap(s.path[j],s.path[j+1]);if(seen(s.path[j+1].x,s.path[j+1].z))found=j+1;}
   if(found>=0)i=found;
   else if(d>2.3){// In the middle of a bend: on the ground in front of them, pointing the way to turn.
    const h=p.heading+(s.reverse?Math.PI:0),to=s.path[i];for(let q=2.8;q<8;q+=.4){const x=a.x+Math.sin(h)*q,z=a.z+Math.cos(h)*q;if(seen(x,z))return {x,z,yaw:Math.atan2(to.x-a.x,to.z-a.z),reverse:s.reverse,off:gap(a,s.path[best!.i]),left:this.left(leg,seg,best!.i)};}
   }
  }
  const left=this.left(leg,seg,best!.i);
  let w=i;for(let e=0;w<s.path.length-1&&e<1.2;w++)e+=gap(s.path[w],s.path[w+1]);const v=s.path[Math.max(1,w)],u=s.path[Math.max(0,Math.min(i,w-1))];return {x:s.path[i].x,z:s.path[i].z,yaw:Math.atan2(v.x-u.x,v.z-u.z),reverse:s.reverse,off:gap(a,s.path[best!.i]),left};
 }
}
/** Places with room to turn round, out by the lorry and on the site. */
const OPEN:readonly Berth[]=[{x:0,z:11.5,h:Math.PI},{x:0,z:14,h:Math.PI},{x:-1,z:13,h:Math.PI/2},{x:0,z:12,h:-Math.PI/2},{x:0,z:11,h:0},{x:3,z:9,h:-Math.PI/2},{x:-15.5,z:9,h:Math.PI/2},{x:-15.5,z:9,h:-Math.PI/2},{x:-17,z:11,h:Math.PI},{x:-20,z:7,h:0}];
/** How far back it lines up before the forks go in. */
const RUN_UP=2.8;
/** Seconds: long enough for any one move, all the way to a bar as well. Still driving after this, it is not getting there. */
const LONG=140;
export class RestockAssist{
 private key='';private queue:(()=>AssistStep[]|null)[]=[];private run:ForkliftAssist|null=null;private rest=0;private tries=0;private jam=0;private held=0;private stuck=0;private went=0;private idled=0;private last='';private been=new Set<Berth>();lost=false;/** who or what it has stopped for */waitsFor='';
 private look(y:RestockYard,there:Berth,tries=60000):AssistStep[]|null{const m=y.motion,a=axle(m.pose);return driveWay({x:a.x,z:a.z,h:m.pose.heading},there,{solids:y.solids().filter(s=>(s.y0??0)<2),hx:m.carrying?END_ON.hx:.42,front:m.carrying?HOME+END_ON.hz:F25.tip,ok:(_,b)=>b.x<SITE.east&&b.x>SITE.west&&b.z<SITE.south,tries});}
 private way(y:RestockYard,to:Berth):AssistStep[]|null{
  const m=y.motion,p=m.pose,a=axle(p),h=p.heading;if(gap(a,to)<.12&&Math.abs(wrapAngle(h-to.h))<.03)return [];
  // Straight up or down, when that is all it is.
  const f=forward(to.h),dx=to.x-a.x,dz=to.z-a.z,along=dx*f.x+dz*f.z,across=dx*f.z-dz*f.x;if(Math.abs(wrapAngle(h-to.h))<.06&&Math.abs(across)<.12&&Math.abs(along)<9)return [{kind:'drive',path:line(a,to,.2),reverse:along<0,speed:along<0?1.6:2}];
  const straight=this.look(y,to);if(straight)return straight;
  // Turned right round, or tight in somewhere: by way of open ground, and on from there.
  for(const by of [...OPEN].sort((u,v)=>gap(a,u)-gap(a,v)).filter(b=>!this.been.has(b)).slice(0,5)){this.been.add(by);const steps=this.look(y,by);if(steps?.length){this.queue.unshift(()=>this.way(y,to));return steps;}}
  return null;
 }
 /** On to the known way, from its start or from wherever it was left, and along it to the end. */
 private follow(y:RestockYard,legs:readonly Leg[]):AssistStep[]|null{
  const a=axle(y.motion.pose),h=y.motion.pose.heading;let best:{on:On;off:number;turn:number;cost:number}|null=null;const all:{on:On;off:number;turn:number;cost:number}[]=[];
  legs.forEach((l,leg)=>l.forEach((s,seg)=>s.path.forEach((q,i)=>{const off=gap(a,q),turn=Math.abs(wrapAngle(facing(l,seg,i)-h)),o={on:{leg,seg,i},off,turn,cost:off+turn*2.4+leg*.6};if(off<.4&&turn<.2&&(!best||off+turn<best.off+best.turn-.02))best=o;if(off>2.2&&off<12&&i<s.path.length-1)all.push(o);})));
  if(best){const {leg,seg,i}=(best as {on:On}).on;return legs[leg].slice(seg).map((s,n)=>({kind:'drive' as const,path:n?s.path:[{x:a.x,z:a.z},...s.path.slice(i+1)],reverse:s.reverse,speed:s.reverse?1.9:2.8})).filter(s=>s.path.length>1);}
  // Off it somewhere: the nearest few places on it that it can get to, then along from there.
  const tried:Pt[]=[];for(const o of all.sort((u,v)=>u.cost-v.cost)){const {leg,seg,i}=o.on,q=legs[leg][seg].path[i];if(tried.some(t=>gap(t,q)<1.8))continue;tried.push(q);const steps=this.look(y,{x:q.x,z:q.z,h:facing(legs[leg],seg,i)},9000);if(steps?.length){this.queue.unshift(()=>this.follow(y,legs));return steps;}if(tried.length>5)break;}
  for(const by of [...OPEN].sort((u,v)=>gap(a,u)-gap(a,v)).filter(b=>!this.been.has(b)).slice(0,4)){this.been.add(by);if(gap(a,by)<1)continue;const steps=this.look(y,by,20000);if(steps?.length){this.queue.unshift(()=>this.follow(y,legs));return steps;}}
  return null;
 }
 private build(y:RestockYard,t:RestockTask){
  this.been.clear();
  const m=y.motion,low=TRAVEL.empty,q=this.queue=[] as (()=>AssistStep[]|null)[];this.run=null;
  const out=(d:number)=>():AssistStep[]=>{const a=axle(m.pose),f=forward(m.pose.heading);return [{kind:'drive',path:line(a,{x:a.x-f.x*d,z:a.z-f.z*d},.2),reverse:true,speed:1.2}];};
  if(t==='wait'){q.push(()=>Math.abs(m.pose.fork-low)<.03?[]:[{kind:'fork',top:low}]);const k=y.crew.due;if(k&&m.pose.x<-3)q.push(()=>this.follow(y,legsFor('wait',k)));q.push(()=>this.way(y,{x:0,z:WAIT_AXLE,h:Math.PI}));}
  if(t==='pickup'){
   const s=y.cargo!,lift=Math.abs(s.x)<1&&s.z<3,near=Math.abs(wrapAngle(s.yaw-m.pose.heading))<Math.PI/2?s.yaw:s.yaw+Math.PI,spot=(h:number,back:number)=>{const f=forward(h);return {x:s.x-f.x*(PICKED+back),z:s.z-f.z*(PICKED+back),h};};
   // The end it faces already, if a machine can stand there at all. On the lorry's lift there is only the one side to come at it from.
   const solids=y.solids().filter(o=>(o.y0??0)<2),room=(h:number)=>!footprint(spot(h,RUN_UP),h,BARE,BARE_AT,.01).some(b=>solids.some(o=>overlaps(b,{x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0}))),h=lift?Math.PI:room(near)||!room(near+Math.PI)?near:near+Math.PI,on=spot(h,0),from=spot(h,RUN_UP);
   if(gap(axle(m.pose),on)<RUN_UP-.2)q.push(out(RUN_UP));
   // Still on its way back from the bars: along the track first.
   if(y.index&&s.x>-3&&(m.pose.x<-3||Math.abs(wrapAngle(m.pose.heading-Math.PI))>.12))q.push(()=>this.follow(y,legsFor('wait',y.index)));
   q.push(()=>[{kind:'fork',top:s.y+END_ON.slab-.004}],()=>this.way(y,from),()=>[{kind:'drive',path:line({x:from.x,z:from.z},on,.15),speed:.8},{kind:'pick'}]);
  }
  if(t==='carry')q.push(()=>{const g=y.cargo!;return [{kind:'fork',top:(Math.abs(g.x)<2&&g.z<2?LOW_LIFT:0)+END_ON.slab+TRAVEL.load}];},()=>this.follow(y,legsFor('carry',y.index)),()=>y.onBayAbove()?[{kind:'drop'}]:null);
  if(t==='clear')q.push(()=>this.follow(y,legsFor('clear',y.index)),()=>{const g=y.cargo,p=m.pose;return g&&gap(p,g)<3.6?out(3.7-gap(p,g))():[];});
 }
 /** Moves off along the way it points, then looks for a way again. */
 private backOff(y:RestockYard,t:RestockTask,by:number):ForkInput{
  // The other way next time, and further, if that was no good.
  const n=this.stuck++;by*=(n%2?-1:1)*(1+.25*Math.min(4,n>>1));this.jam=this.held=0;this.lost||=n>11;this.build(y,t);this.queue.unshift(()=>{const p=y.motion.pose,a=axle(p),f=forward(p.heading);return [{kind:'drive',path:line(a,{x:a.x+f.x*by,z:a.z+f.z*by},.2),reverse:by<0,speed:.8}];});return STILL;
 }
 /** Everything on the list is done. Waiting in the right place is fine; anywhere else, or with the job not done, it starts again. */
 private idle(dt:number,y:RestockYard,t:RestockTask):ForkInput{
  const a=axle(y.motion.pose),there=t==='wait'&&gap(a,{x:0,z:WAIT_AXLE})<.3;if(there||(this.idled+=dt)<1)return STILL;
  this.idled=0;this.lost||=++this.stuck>11;this.build(y,t);return STILL;
 }
 /** People go first at the crossing: it stops at the line for anybody on it or about to step out. */
 private giveWay(y:RestockYard,dir:number):boolean{
  const c=y.crew,p=y.motion.pose,f=forward(p.heading),x=f.x*dir;if(Math.abs(p.z-TRACK.z)>2.2||Math.abs(x)<.7||!c.crossing.some(w=>w!=='away'))return false;
  const lead=dir>0?(y.motion.carrying?HOME+END_ON.hz:F25.tip):-F25.rear,front=p.x+x*lead,left=(CROSSING.x-Math.sign(x)*CROSSING.line-front)*Math.sign(x),stop=p.speed*p.speed/(2*1.5)+.25;
  // Over the line already: carry on across, unless somebody is on it.
  return left>-.5&&left<stop;
 }
 next(dt:number,y:RestockYard,t:RestockTask):ForkInput{
  const key=t+y.index;if(key!==this.key){this.key=key;this.held=this.stuck=this.tries=this.went=this.idled=0;this.lost=false;this.build(y,t);}
  if((this.rest-=dt)>0)return STILL;
  while(!this.run||this.run.done){const make=this.queue[0];if(!make){this.run=null;return this.idle(dt,y,t);}this.queue.shift();const steps=make();if(!steps){this.rest=.6;this.queue.unshift(make);this.lost||=++this.tries>12;/* no way from here: a little way on there may be */return this.tries%3?STILL:this.backOff(y,t,1.5);}this.run=new ForkliftAssist(steps);}
  const m=y.motion,p=m.pose,i=this.run.input(m,y.cargo,dt);if((i.throttle||i.lift)&&(this.went+=dt)>LONG)this.lost=true;
  // Anybody or anything of theirs in front of it, or about to be: it waits.
  if(Math.abs(i.throttle)>.03){
   const dir=Math.sign(i.throttle);if(this.giveWay(y,dir)){this.held=0;return {...STILL,steer:i.steer};}
   const soon={...p,speed:dir*Math.max(.8,Math.abs(p.speed)),steer:i.steer},on=m.carrying?END_ON:BARE,far=m.carrying?PICKED:BARE_AT,theirs=y.nearby(y.crew.solids(y.cargo?y.index:-1)).filter(s=>(s.y0??0)<1.5&&!y.crew.pallets.some((g,k)=>g.where!=='cart'&&s.id==='pallet '+(k+1)));
   const by=theirs.find(s=>{const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0);return [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]].some(([u,v])=>{const q={x:s.x+u*s.hx*c+v*s.hz*n,z:s.z-u*s.hx*n+v*s.hz*c};if(!comingAt({...p,speed:0},on,far,q,0,.26))return comingAt(soon,on,far,q,1.1,.26);
     // Beside it already: it may go, as long as that is not any nearer.
     const f=forward(p.heading),d=dir*.25,to={x:p.x+f.x*d,z:p.z+f.z*d},room=(o:Pt)=>[.2,.15,.1,.05,0].find(r=>!comingAt({...p,...o,speed:0},on,far,q,0,r))??-1,was=room(p),is=room(to);return is<was||is<0&&gap(to,q)<gap(p,q);});});this.waitsFor=by?.id??'';
   if(by)
    // They get a while to move. Somebody who is not going to is gone round, from a bit further off.
    return (this.held+=dt)>5?this.backOff(y,t,i.throttle>0?-1.6:1.2):{...STILL,steer:i.steer};
   this.held=Math.max(0,this.held-dt*.25);
  }
  const now=[p.x,p.z,p.heading,p.fork].map(v=>v.toFixed(3)).join();this.jam=now===this.last&&(i.throttle||i.lift)?this.jam+dt:0;this.last=now;if(this.jam>2)return this.backOff(y,t,-1);
  return i;
 }
}
