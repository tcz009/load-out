import {pedestrianClear,pedestrianRoute,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {BIG,BODY,LORRY,local,thingSolid,type Point} from './refuse-plan';
import type {Litter,RefuseSim} from './refuse-sim';
/** The rats that turn up when the rubbish is left. No drawing in here.
 *
 * They only ever look at the round. Nothing in it knows they are there: they are not solid, not saved, cost no star
 * and no second, and the same shift with or without them ends the same. */

/** THE size of a rat in the game, against the real animal. One number, for the picture and for the room they need. */
export const RAT_SIZE=1.3;
export const MOST=5;
/** Half the room a rat needs, tail not counted. */
export const RAT_ROOM=.12*RAT_SIZE;
/** Metres a second: nosing about, a dash, and legging it. */
const PACE={creep:.22,dash:1.55,flee:2.35};
/** With reduced motion nobody dashes: they walk, keep out from under everybody's feet, and go in good time. */
const CALM={creep:.22,dash:.5,flee:.95};
const PI=Math.PI,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),far=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
type Life=Generator<void,void,number>;
/** Anything a rat gets out of the way of: a round patch that may be moving. */
export type Scare={x:number;z:number;/** half its width */r:number};
export type Rat={id:number;/** in the picture at all */out:boolean;x:number;z:number;yaw:number;speed:number;sit:boolean;sniff:boolean;/** how much of a chip is left */food:number;fright:number;watch:Point|null;doing:'away'|'peek'|'food'|'eat'|'run'|'home';
 /** seconds before it dares again */rest:number;life:Life|null;route:Point[];tried:number;dodge:Point|null;dodging:number;unseen:number;spot:Point|null};
type Known=Scare&{vx:number;vz:number};

/** How much rubbish is really there to be had: a bin near the brim a bit, one that has spilled a lot, and more the longer it is left; one that is done, nothing. */
export function lyingAbout(sim:Pick<RefuseSim,'litter'|'state'>):number{
 let n=0;for(const l of sim.litter)if(messy(l,sim.state.done))n+=l.spilled?2.5+clamp((l.full-1.14)*13,0,2.5):clamp((l.full-.75)/.4,0,1);return n;
}
const messy=(l:Litter,done:readonly string[])=>!done.includes('bag-'+(l.i+1))&&l.pull===0&&l.line===1&&!l.bag&&(l.spilled||l.full>.75);
export const ratsFor=(lying:number)=>lying<.25?0:lying<2.2?1:Math.min(MOST,Math.floor(lying));

export class RefuseRats{
 readonly rats:Rat[]=Array.from({length:MOST},(_,id):Rat=>({id,out:false,x:0,z:0,yaw:0,speed:0,sit:false,sniff:false,food:0,fright:0,watch:null,doing:'away',rest:0,life:null,route:[],tried:0,dodge:null,dodging:0,unseen:0,spot:null}));
 /** Put anything else they should run from in here, a security dog say, and move it about: they see which way it is going. */
 readonly scares:Scare[]=[];
 /** For whoever wants to say something about it: one has come out, or the last one has gone. */
 onEvent?:(e:'out'|'all-gone')=>void;
 private solids:PedestrianSolid[]=[];private known:Known[]=[];private readonly was=new Map<unknown,Point>();private readonly dens:readonly Point[];private readonly cover:readonly PedestrianSolid[];private seed:number;private time=0;private eyes:Point[]=[];private readonly dirty=new Set<number>();private readonly pace:typeof PACE;
 constructor(private readonly sim:RefuseSim,private readonly calm=false,seed=sim.plan.n*1009+17){
  this.seed=seed;this.pace=calm?CALM:PACE;this.cover=sim.plan.things.map(thingSolid).filter(s=>/^(burger|chips|coffee|bar-)/.test(s.id)&&!s.id.startsWith('barrier'));
  // They live round the back of the stalls.
  this.dens=this.cover.flatMap(s=>{const back=s.z<-8?-1:1,z=s.z+back*(s.halfZ+.4);return [-1,0,1].map(k=>({x:s.x+k*(s.halfX-.5),z}));});
  this.rats.forEach((r,i)=>{r.rest=1.5+i*1.1+this.random()*2;});
 }
 private random(){this.seed=this.seed*16807%2147483647;return this.seed/2147483647;}
 private between(a:number,b:number){return a+(b-a)*this.random();}
 get out(){return this.rats.filter(r=>r.out);}
 step(dt:number){
  if(!(dt>0))return;dt=Math.min(dt,.05);this.time+=dt;const sim=this.sim,want=ratsFor(lyingAbout(sim)),out=this.out;
  if(!want&&!out.length){this.was.clear();this.dirty.clear();return;}
  this.solids=sim.solids();this.lookRound(dt);
  // Somebody has got to a bin: whoever was at it, or near it, legs it.
  const now=sim.litter.filter(l=>messy(l,sim.state.done)).map(l=>l.i);for(const i of this.dirty)if(!now.includes(i))for(const r of out)if(r.doing!=='home'&&far(r,sim.litter[i].at)<5)this.leave(r);
  this.dirty.clear();for(const i of now)this.dirty.add(i);
  for(const r of out.filter(r=>r.doing!=='home').slice(want))this.leave(r);
  let count=out.length;
  for(const r of this.rats){
   if(!r.out){r.rest-=dt;if(r.rest<=0&&count<want){if(this.comeOut(r,want))count++;else r.rest=this.between(.6,1.4);}continue;}
   r.fright=Math.max(0,r.fright-dt*.7);if(r.doing!=='home'&&r.doing!=='run'&&this.worried(r))this.bolt(r);
   if(!r.life||r.life.next(dt).done){r.life=null;if(r.out)r.life=want>1?this.feast(r):r.doing==='peek'||r.doing==='home'?this.goHome(r):this.peek(r);}
   if(r.out&&r.doing==='home'){r.unseen=this.seen(r)?0:r.unseen+dt;if(r.unseen>.3)this.gone(r,want>1?this.between(2,6):this.between(7,15));}
  }
  if(!this.out.length&&!want)this.onEvent?.('all-gone');
 }
 // ---- what they know ---------------------------------------------------------------
 private lookRound(dt:number){
  const sim=this.sim,add=(key:unknown,p:Point,r:number)=>{const o=this.was.get(key),j=o?far(o,p):9,k=j<.4?1/dt:0;this.known.push({x:p.x,z:p.z,r,vx:o?(p.x-o.x)*k:0,vz:o?(p.z-o.z)*k:0});this.was.set(key,{x:p.x,z:p.z});};
  this.known=[];for(const s of this.scares)add(s,s,s.r);/* The player gets half a step more room than anybody: a rat is never under their feet. */for(const a of sim.people)if(!a.gone&&a.aboard===null)add(a,a,a===sim.you?.agent?BODY+.35:BODY);for(const b of sim.big)if(b.where==='moving')add(b,b,.75);
  if(sim.lorryHere)for(const k of [-3,0,3])add('lorry'+k,local(sim.lorry.pose,0,k),LORRY.half+.5);
  // Where it is all being watched from: over the player's shoulder, or from the front of the site when the crew have it.
  const y=sim.you;if(y&&(y.mode==='walk'||y.mode==='push')){const b=y.agent.with??y.agent;this.eyes=[local(b,0,-4.5)];}else this.eyes=sim.cleaners.map(a=>({x:a.x+4,z:a.z+11}));
 }
 private seen(p:Point){return this.eyes.some(e=>far(e,p)<27&&pedestrianSegmentClear(e,p,this.cover,0));}
 /** The nearest anybody gets to it, going this way, over the next little while. */
 private room(p:Point,vx:number,vz:number,ahead:number){
  let best=9;for(const s of this.known){const dx=s.x-p.x,dz=s.z-p.z;if(dx*dx+dz*dz>20)continue;const wx=s.vx-vx,wz=s.vz-vz,ww=wx*wx+wz*wz,t=ww<1e-6?0:clamp(-(dx*wx+dz*wz)/ww,0,ahead);best=Math.min(best,Math.hypot(dx+wx*t,dz+wz*t)-s.r);}return best;
 }
 /** The player on the move clears a wider patch: they are off before the boots arrive, not from under them. */
 private worried(r:Rat){const a=this.sim.you?.agent;return !!a&&a.speed>.1&&far(a,r)<(this.calm?3.3:1.75)||this.room(r,0,0,this.calm?2.6:1.25)<(this.calm?1.3:.72);}
 private clear(p:Point){return Math.abs(p.x)<21&&p.z>-17&&p.z<9&&pedestrianClear(p,this.solids,RAT_ROOM+.02);}
 /** Never where the player has to stand, put something down or walk. */
 private inTheWay(p:Point){
  const sim=this.sim,y=sim.you;for(const b of sim.big)if(far(p,local(b,0,BIG.drop))<1)return true;
  for(const l of sim.litter){if(sim.state.done.includes('bag-'+(l.i+1)))continue;if(far(p,local(l.at,0,.72))<.55||far(p,local(l.at,.62,.5))<.34||far(p,local(l.at,-.62,.5))<.34)return true;}
  if(y?.goal){const a=y.agent,g=y.goal;if(far(p,g)<.8)return true;const dx=g.x-a.x,dz=g.z-a.z,l=dx*dx+dz*dz,t=l?clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/l,0,1):0;if(Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z)<.7)return true;}
  return false;
 }
 private good(p:Point,r:Rat){return this.clear(p)&&!this.inTheWay(p)&&this.room(p,0,0,this.calm?2.6:1.25)>(this.calm?1.5:.95)&&(!this.calm||p.z<-11.3||p.z>-3.8)&&this.rats.every(o=>o===r||!o.out||far(o.spot??o,p)>.55&&far(o,p)>.4);}
 private bins(){return this.sim.litter.filter(l=>messy(l,this.sim.state.done));}
 // ---- where to go -----------------------------------------------------------------
 /** How well the player would see it there. The camera hangs back behind them and an upright phone is narrow, so: a few metres ahead and just to one side, never behind their own back. */
 private show(p:Point){
  const y=this.sim.you;if(!y)return 0;const a=y.agent.with??y.agent,s=Math.sin(a.yaw),c=Math.cos(a.yaw),dx=p.x-a.x,dz=p.z-a.z,on=dx*s+dz*c,side=Math.abs(dx*c-dz*s),wide=(on+4.5)*.23;
  return -(on<1.2?(1.2-on)*.8:Math.max(0,on-4)*.2)-Math.max(0,side-wide)*.6-(side<.55?.8:0);
 }
 private best(r:Rat,make:()=>Point,tries:number,extra=(_:Point)=>0){let top:Point|null=null,score=-1e9;for(let i=0;i<tries;i++){const p=make();if(!this.good(p,r))continue;const s=this.show(p)+extra(p)+this.random()*.5;if(s>score){score=s;top=p;}}return top;}
 private byBin(r:Rat){const list=this.bins();if(!list.length)return null;return this.best(r,()=>{const l=list[Math.floor(this.random()*list.length)],a=this.random()*PI*2,d=this.between(.62,1.25);return {x:l.at.x+Math.sin(a)*d,z:l.at.z+Math.cos(a)*d};},26,p=>list.some(l=>l.spilled&&far(l.at,p)<1.4)?.8:0);}
 private byPlayer(r:Rat){const y=this.sim.you;if(!y)return this.byBin(r);const b=y.agent.with??y.agent;return this.best(r,()=>{const on=this.between(1.3,5.5),side=this.between(.5,(on+4.5)*.24)*(this.random()<.5?-1:1);return local(b,side,on);},24,p=>-far(p,r)*.12);}
 private way(from:Point,to:Point){return pedestrianRoute(from,to,this.solids,RAT_ROOM);}
 private comeOut(r:Rat,want:number){
  const to=want>1?(this.random()<.6?this.byBin(r):this.byPlayer(r)):this.behind(r)?.hide;if(!to)return false;
  const den=this.dens.filter(d=>!this.seen(d)&&this.clear(d)&&this.room(d,0,0,1.5)>1.2&&this.rats.every(o=>!o.out||far(o,d)>.5)).sort((a,b)=>far(a,to)-far(b,to))[0];if(!den)return false;const way=this.way(den,to);if(!way)return false;
  Object.assign(r,{out:true,x:den.x,z:den.z,yaw:Math.atan2(way[1].x-den.x,way[1].z-den.z),speed:0,sit:false,sniff:false,food:0,fright:0,watch:null,route:[],dodge:null,dodging:0,unseen:0,spot:to,doing:want>1?'food':'peek'});r.life=want>1?this.feast(r,to):this.peek(r);this.onEvent?.('out');return true;
 }
 private gone(r:Rat,rest:number){Object.assign(r,{out:false,doing:'away',life:null,rest,spot:null,food:0,sit:false,sniff:false,speed:0});}
 // ---- what they do ----------------------------------------------------------------
 /** Round the far side of a bin from whoever is about, and the edge of it to look round. */
 private behind(r:Rat):{hide:Point;peep:Point;face:Point}|null{
  const y=this.sim.you,me:Point=y?(y.agent.with??y.agent):this.sim.cleaners[0];let top:ReturnType<RefuseRats['behind']>=null,score=-1e9;
  for(const l of this.bins()){const d=far(l.at,me),a=Math.atan2(l.at.x-me.x,l.at.z-me.z);if(d<2.4)continue;
   for(const side of [1,-1])for(const at of [0,.35,-.35]){const w=a+at,hide={x:l.at.x+Math.sin(w)*.56,z:l.at.z+Math.cos(w)*.56},p=a+side*1.45,peep={x:l.at.x+Math.sin(p)*.6,z:l.at.z+Math.cos(p)*.6};if(!this.good(hide,r)||!this.clear(peep)||this.inTheWay(peep))continue;const s=this.show(peep)-d*.05+this.random()*.4;if(s>score){score=s;top={hide,peep,face:me};}}}
  return top;
 }
 private *wait(s:number):Life{while(s>0)s-=yield;}
 private *peek(r:Rat):Life{
  r.doing='peek';for(let n=0;n<3;n++){const b=this.behind(r);if(!b)break;r.spot=b.hide;if(!(yield* this.go(r,b.hide,this.pace.dash)))break;yield* this.wait(this.between(.5,1.4));if(!(yield* this.go(r,b.peep,this.pace.creep)))break;
   r.watch=b.face;yield* this.face(r,b.face);yield* this.wait(this.between(.8,1.6));r.sniff=this.random()<.7;yield* this.wait(this.between(.8,2));r.sniff=false;yield* this.wait(.4);r.watch=null;}
  yield* this.goHome(r);
 }
 /** To the rubbish in dashes, nose down, nick a chip, off to one side with it, sit up and eat it. */
 private *feast(r:Rat,first:Point|null=null):Life{
  r.doing='food';r.watch=null;const at=first??this.byBin(r)??this.byPlayer(r);if(!at){r.sniff=true;yield* this.wait(this.between(.5,1));r.sniff=false;return;}r.spot=at;if(!(yield* this.go(r,at,this.pace.dash,true)))return;
  r.sniff=true;yield* this.wait(this.between(.9,1.9));r.sniff=false;r.food=1;yield* this.wait(.25);
  if(this.random()<.7){const to=this.random()<.75?this.byPlayer(r):this.byBin(r);if(to){r.spot=to;if(!(yield* this.go(r,to,this.pace.dash,true)))return;}}
  r.doing='eat';const y=this.sim.you?.agent;if(y)yield* this.face(r,y,.9);r.sit=true;yield* this.wait(.6);const hungry=this.between(2.6,4.6);while(r.food>0){const dt=yield;r.food=Math.max(0,r.food-dt/hungry);}yield* this.wait(1.3);r.sit=false;yield* this.wait(.45);
 }
 private bolt(r:Rat){
  // Off to the side they are not coming from, or right home if there is nowhere.
  r.sit=r.sniff=false;r.watch=null;r.fright=1;r.dodge=null;r.route=[];const to=this.calm?null:this.best(r,()=>{const a=this.random()*PI*2,d=this.between(1.4,4);return {x:r.x+Math.sin(a)*d,z:r.z+Math.cos(a)*d};},22,p=>Math.min(3,this.room(p,0,0,1.5)));
  if(!to||this.random()<.25){this.leave(r);return;}
  r.doing='run';r.spot=to;r.life=function*(this:RefuseRats):Life{yield* this.go(r,to,this.pace.flee);r.doing='food';yield* this.wait(this.between(.3,.9));}.call(this);
 }
 private leave(r:Rat){r.sit=r.sniff=false;r.watch=null;r.fright=1;r.route=[];r.doing='home';r.unseen=0;r.life=this.goHome(r);}
 /** Going home past the player's feet is worth a long way round. */
 private past(from:Point,to:Point){const a=this.sim.you?.agent;if(!a)return 0;const dx=to.x-from.x,dz=to.z-from.z,t=clamp(((a.x-from.x)*dx+(a.z-from.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(from.x+dx*t-a.x,from.z+dz*t-a.z)<1.8&&t>0?12:0;}
 private *goHome(r:Rat):Life{
  r.doing='home';r.sit=r.sniff=false;for(let n=0;;n++){const list=this.dens.filter(d=>this.clear(d)).sort((a,b)=>Number(this.seen(a))-Number(this.seen(b))||far(a,r)+this.past(r,a)-far(b,r)-this.past(r,b)),den=list[n%Math.max(1,Math.min(4,list.length))];if(den){r.spot=den;yield* this.go(r,den,this.pace.flee);}yield* this.wait(.4);}
 }
 // ---- legs ------------------------------------------------------------------------
 private *face(r:Rat,to:Point,most=9):Life{let t=0;while(t<most){const dt=yield;t+=dt;const w=turned(Math.atan2(to.x-r.x,to.z-r.z)-r.yaw);if(Math.abs(w)<.12)return;r.yaw=turned(r.yaw+clamp(w,-4*dt,4*dt));}}
 /** Gets there, in fits and starts if it likes. False if it could not. */
 private *go(r:Rat,to:Point,speed:number,fits=false):Generator<void,boolean,number>{
  let burst=this.between(.5,1.2),t=0,lost=0;r.route=[];r.tried=0;
  while(far(r,to)>.03){
   const dt=yield;t+=dt;r.tried-=dt;if(t>25)return false;
   if(fits&&!this.calm&&(burst-=dt)<0&&far(r,to)>.8&&!this.worried(r)){r.speed=0;yield* this.wait(this.between(.18,.6));burst=this.between(.45,1.2);continue;}
   if(!r.route.length||!pedestrianSegmentClear(r,r.route[0],this.solids,RAT_ROOM-.005)){if(r.tried>0){this.move(r,null,speed,dt);continue;}r.tried=.3;const w=this.way(r,to)??(pedestrianClear(r,this.solids,RAT_ROOM)?null:this.squeeze(r));if(!w){if(++lost>4)return false;this.move(r,null,speed,dt);continue;}r.route=w.slice(1);}
   this.move(r,r.route[0],speed,dt);if(r.route.length&&far(r,r.route[0])<.02)r.route.shift();
  }
  r.speed=0;return true;
 }
 /** Something was put down right beside it: out by the shortest way first. */
 private squeeze(r:Rat){for(let d=.04;d<.5;d+=.04)for(let i=0;i<16;i++){const p={x:r.x+Math.sin(i*PI/8)*d,z:r.z+Math.cos(i*PI/8)*d};if(pedestrianClear(p,this.solids,RAT_ROOM+.01))return [{x:r.x,z:r.z},p];}return null;}
 private move(r:Rat,aim:Point|null,speed:number,dt:number){
  const d=aim?far(r,aim):0,want=aim&&d>1e-6?{x:(aim.x-r.x)/d,z:(aim.z-r.z)/d}:null,v=speed,keep=.36;let dir=want,go=want?v:0;r.dodging-=dt;
  if(this.room(r,want?want.x*v:0,want?want.z*v:0,.75)<keep){
   // Boots in the way: whichever way leaves most room, and stay with it for a moment.
   if(r.dodging<=0||!r.dodge||this.room(r,r.dodge.x*this.pace.flee,r.dodge.z*this.pace.flee,.4)<keep*.7||!this.open(r,r.dodge,.14)){
    let top:Point|null=null,score=this.room(r,0,0,.75)-.05;const base=want?Math.atan2(want.x,want.z):r.yaw;for(let i=0;i<16;i++){const a=base+i*PI/8,q={x:Math.sin(a),z:Math.cos(a)};if(!this.open(r,q,.4))continue;const s=Math.min(1.4,this.room(r,q.x*this.pace.flee,q.z*this.pace.flee,.75))-Math.abs(turned(i*PI/8))*.04-Math.abs(turned(a-r.yaw))*.03;if(s>score){score=s;top=q;}}
    r.dodge=top;r.dodging=.22;}
   dir=r.dodge;go=dir?this.pace.flee:0;r.fright=Math.max(r.fright,.7);if(dir)r.route=[];
  }else if(!want)go=0;
  if(!dir||!go){r.speed=Math.max(0,r.speed-14*dt);return;}
  const w=turned(Math.atan2(dir.x,dir.z)-r.yaw),rate=(go>1?15:7)*dt;r.yaw=turned(r.yaw+clamp(w,-rate,rate));const left=Math.abs(turned(Math.atan2(dir.x,dir.z)-r.yaw));
  r.speed=left>.7?Math.max(0,r.speed-14*dt):Math.min(go*Math.cos(left),r.speed+11*dt);const step=dir===want?Math.min(d,r.speed*dt):r.speed*dt;if(step<=0)return;const to={x:r.x+dir.x*step,z:r.z+dir.z*step};
  if(dir!==want&&!pedestrianSegmentClear(r,to,this.solids,RAT_ROOM)){r.speed=0;r.dodging=0;return;}r.x=to.x;r.z=to.z;
 }
 private open(r:Rat,q:Point,d:number){return pedestrianSegmentClear(r,{x:r.x+q.x*d,z:r.z+q.z*d},this.solids,RAT_ROOM);}
}
