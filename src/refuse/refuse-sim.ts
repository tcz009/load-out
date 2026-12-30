import {drive,fit,guide,type Body,type Fit,type Gait,type HandInput} from '../nye/hand-drive';
import type {Solid} from '../plant/forklift-motion';
import {SITE_WALK} from '../render/pedestrian-actors';
import {PedestrianWalker,pedestrianClear,pedestrianOutside,pedestrianRoute,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {LorryMotion,comesFrom,fitOf,follow,gateOf,leverFor,lineOut,newLift,startOf,stepLift,type LiftState} from './lorry-drive';
import {banksmanSpot,comeAgain,signalFor,type Signal} from './refuse-banksman';
import {BIG,BODY,CONCOURSE,HOOKS_BINS,LORRY,TURNING,bigFor,isYours,local,standOf,tasksOf,thingSolid,type Point,type Shift,type Spot,type Task} from './refuse-plan';
import {AT_DOOR} from './cab-door';
import {liftAt} from './refuse-rig';
import {bagCount,isDone,isPast,lorryAt,planOf,putLorry,tasksNow,type RefuseState} from './refuse-state';
/** The whole round, with no drawing in it: who is where, what they have hold of,
 * and what is solid this very moment. The picture only copies this, and a test
 * can play it from the first bag to the gate. */
export type Script=Generator<void,void,number>;
/** What their hands are doing, for whoever draws them. `at` is a world point. */
export type Act={kind:'none'|'roll'|'bag'|'push'|'tie'|'line'|'drop'|'hook'|'lever'|'signal'|'door'|'climb';u:number;at?:{x:number;y:number;z:number};signal?:Signal};
export type Agent={id:string;role:'cleaner'|'lorry'|'public';x:number;z:number;yaw:number;speed:number;act:Act;gone:boolean;/** up in the cab, or on the way: how high their feet are */aboard:number|null;script:Script|null;walker:PedestrianWalker;stuck:number;/** giving way to somebody with a bin until then */back:number;/** what they are pushing */with:Big|null;seed:number};
export type Litter={i:number;at:Spot;full:number;spilled:boolean;/** the old bag coming up out of it */pull:number;/** the new bag going in */line:number;/** old bag stood beside it */bag:Point|null;/** the old bag's neck, while somebody has hold of it */neck:{x:number;y:number;z:number}|null};
export type Big={i:number;home:Spot;x:number;z:number;yaw:number;lid:number;bags:number;where:'ground'|'moving'|'lift';user:string|null;rolled:number};
export type You={mode:'walk'|'push'|'drive'|'lever';label:string;verb:string;agent:Agent;goal:Spot|null;fit:Fit;/** 0 to 1 while the button is held, once in place */press:number|null};
export type SimEvent='yours'|'hold'|'there'|'tied'|'bag-in'|'knock'|'spill'|'crowd-gone'|'lorry-in'|'back-up'|'stopped'|'bang'|'hooked'|'thud'|'shook'|'slid'|'empty'|'down'|'pack'|'leaving'|'mind-crew';
export type Input=HandInput&{lift:number;creep?:boolean};
export const IDLE:Input={throttle:0,steer:0,spray:false,lift:0};
export const WHEEL:Gait={forward:1.35,back:.8,turn:1.15};
/** A site walk, slower with a full bag over the shoulder and slower again behind a loaded bin. The player goes no faster than anybody else. */
export const PACE={walk:SITE_WALK,bag:1.35,bin:1.3,turn:3.2} as const;
export const FEET:Gait={forward:PACE.walk,back:.9,turn:2.3},BAGGED:Gait={forward:PACE.bag,back:.8,turn:2};
const PI=Math.PI,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,far=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const ease=(u:number)=>{const k=clamp(u,0,1);return k*k*(3-2*k);};
/** Where a bag's neck is held when it is slung over somebody's right shoulder. */
export const SLUNG={x:-.13,y:1.37,z:-.08} as const;
export const shoulder=(a:Spot)=>({...local(a,SLUNG.x,SLUNG.z),y:SLUNG.y as number});
const NONE:Act={kind:'none',u:0},NOFIT:Fit={off:9,turn:0,on:false,bang:false};
/** Two people never closer than this, middle to middle. */
export const APART=.56;
/** A pushed bin and its pusher as circles: to its left, ahead, radius. */
export const PUSHED:readonly (readonly [number,number,number])[]=[[.36,.27,.36],[-.36,.27,.36],[.36,-.29,.36],[-.36,-.29,.36],[0,-BIG.push,BODY]];
const RISE=1/260;
export class RefuseSim{
 readonly plan:Shift;readonly people:Agent[]=[];readonly cleaners:Agent[];readonly crew:Agent[];readonly public:Agent[];readonly litter:Litter[];readonly big:Big[];
 readonly lorry:LorryMotion;lorryHere=false;lift:LiftState=newLift();/** 0 to 1 through one stroke of the packer, null at rest */packing:number|null=null;/** bags in the lorry */load=0;
 time=0;input:Input=IDLE;you:You|null=null;state:RefuseState;signal:{signal:Signal;text:string}|null=null;crewDriving=false;
 onEvent?:(e:SimEvent)=>void;/** a piece of work is finished; the job answers through `sync` */onDone?:(id:string,byHand:boolean)=>void;onLorry?:(p:Spot,bang:boolean)=>void;
 private readonly fixed:PedestrianSolid[];private readonly working=new Set<string>();private readonly mine=new Set<string>();private runner:Script|null=null;private over=false;private easy=false;private zone=false;private knockAt=-9;private told=false;private readonly path:Point[];private readonly out:Point[];/** 0 shut to 1 wide open */door=0;private regain=0;private stuckFor=0;private other=0;private away:((a:Agent)=>Script)[]=[];
 constructor(state:RefuseState){
  this.state=state;const p=this.plan=planOf(state);
  this.fixed=[...p.things.map(thingSolid),...p.litter.map((l,i)=>({id:'bin-'+i,x:l.x,z:l.z,halfX:.31,halfZ:.31}))];
  this.litter=p.litter.map((l,i)=>({i,at:l,full:l.full,spilled:false,pull:0,line:1,bag:null,neck:null}));
  this.big=p.big.map((home,i)=>({i,home,x:home.x,z:home.z,yaw:home.yaw,lid:0,bags:0,where:'ground',user:null,rolled:0}));
  const add=(role:Agent['role'],n:number,at:(i:number)=>Spot)=>Array.from({length:n},(_,i):Agent=>{const s=at(i),a:Agent={id:role+'-'+i,role,...s,speed:0,act:NONE,gone:false,aboard:null,script:null,walker:new PedestrianWalker(),stuck:0,back:0,with:null,seed:i*7919+p.n*31+5};this.people.push(a);return a;});
  this.cleaners=add('cleaner',p.cleaners,i=>({x:p.idle.x-i*.95,z:p.idle.z,yaw:PI}));
  this.crew=add('lorry',2,i=>this.waitSpot(i));
  const spots=this.fixed;this.public=add('public',p.public,i=>{let q:Point={x:0,z:0};for(let k=0;k<60;k++){q={x:lerp(-15,15,this.random(i*61+k*7+p.n)),z:lerp(CONCOURSE.z0+.6,CONCOURSE.z1-.6,this.random(i*17+k*13+3))};if(pedestrianClear(q,spots,.45)&&this.people.every(o=>far(o,q)>.9))break;}return {...q,yaw:this.random(i+9)*6};});
  this.path=lineOut(p,p.run).reverse();this.out=lineOut(p,p.run+24);
  this.lorry=new LorryMotion(comesFrom(p));this.sync(state,true);
 }
 private random(n:number){n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return ((n^n>>>16)>>>0)/4294967296;}
 private waitSpot(i:number):Spot{return banksmanSpot(this.plan,i);}
 private get me(){return this.cleaners[0];}
 /** Take in the saved job. `fresh` puts everything where the save says it is. */
 sync(s:RefuseState,fresh=false){
  this.state=s;const n=bagCount(s);this.big.forEach((b,i)=>{b.bags=n.inBig[i];});this.load=n.lorry+n.gone;
  if(!fresh)return;
  for(const t of tasksOf(this.plan,'bags'))if(isDone(s,t))this.litter[t.i].full=.04;
  if(isPast(s,'bags')){for(const a of this.public)a.gone=true;this.over=true;this.told=true;}
  if(isPast(s,'reverse')){this.lorryHere=true;const p=lorryAt(s)??this.plan.stop;Object.assign(this.lorry.pose,p);const a=this.crew[0],q=this.leverSpot;Object.assign(a,q);}
 }
 private get leverSpot():Spot{const p=this.lorry.pose,q=local(p,LORRY.lever.x+.32,LORRY.lever.z-.05);return {...q,yaw:turned(p.yaw-PI/2-.35)};}
 // ---- what is solid --------------------------------------------------------------
 private lorrySolid(rear:number=LORRY.rear):PedestrianSolid{const p=this.lorry.pose;return {id:'lorry',...local(p,0,(LORRY.front-rear)/2),halfX:LORRY.half,halfZ:(LORRY.front+rear)/2,yaw:p.yaw};}
 /** Everything a person may not be inside of, but for one bin they have hold of. */
 private trail:readonly Point[]=[];private trailAt=-1;private trailTo:Spot|null=null;
 /** The next clear spot to head for, round whatever is in the way: what the arrow on the ground points at. Never through anything. */
 nextStep():Point|null{
  const y=this.you,g=y?.goal;if(!y||!g||y.press!==null)return null;const bin=y.agent.with,at:Point=bin??y.agent,r=bin?TURNING:BODY,to=bin&&y.fit.off>1.9?local(g,0,-1.8):g;
  const solids=[...this.solids(bin),...this.others(y.agent).filter(o=>o.speed<.1).map(o=>({id:o.id,x:o.x,z:o.z,halfX:.2,halfZ:.2}))];
  if(this.time-this.trailAt>.3||this.time<this.trailAt||this.trailTo!==g){this.trailAt=this.time;this.trailTo=g;this.trail=[to];for(const wide of [r+.14,r]){const a=pedestrianOutside(at,solids,wide),b=pedestrianOutside(to,solids,wide),way=a&&b&&pedestrianRoute(a,b,solids,wide);if(way){this.trail=[...way,to];break;}}}
  for(let i=this.trail.length-1;i>0;i--)if(far(at,this.trail[i])>.12&&pedestrianSegmentClear(at,this.trail[i],solids,r-.03))return this.trail[i];
  return this.trail.find(p=>far(at,p)>.3)??to;
 }
 solids(skip:Big|null=null,rear?:number):PedestrianSolid[]{
  const out=[...this.fixed];for(const b of this.big)if(b!==skip&&b.where!=='lift')out.push({id:'big-'+b.i,...local(b,0,-.02),halfX:BIG.hx,halfZ:.645,yaw:b.yaw});
  for(const l of this.litter)if(l.bag)out.push({id:'bag-'+l.i,x:l.bag.x,z:l.bag.z,halfX:.2,halfZ:.2});
  if(this.lorryHere)out.push(this.lorrySolid(rear));if(this.zone){const s=standOf(this.lorry.pose);out.push({id:'under the lift',x:s.x,z:s.z,halfX:.85,halfZ:.72,yaw:s.yaw});}return out;
 }
 private drivable():Solid[]{
  const s=this.plan,box=(id:string,x:number,z:number,hx:number,hz:number):Solid=>({id,x,z,hx,hz}),out:Solid[]=[...this.fixed.map(f=>({id:f.id.split('-')[0],x:f.x,z:f.z,hx:f.halfX,hz:f.halfZ,yaw:f.yaw}))].map((f,i)=>({...f,id:f.id+'-'+i}));
  for(const b of this.big)if(b.where!=='lift')out.push({id:'big bin-'+b.i,x:b.x,z:b.z,hx:BIG.hx,hz:.645,yaw:b.yaw});
  for(const a of this.people)if(!a.gone)out.push({id:'crew-'+a.id,x:a.x,z:a.z,hx:BODY,hz:BODY});
  out.push(box('the hedge',0,s.road+6.4,60,.5));return out;
 }
 private others(a:Agent){return this.people.filter(o=>o!==a&&!o.gone);}
 // ---- walking ----------------------------------------------------------------------
 /** One step towards a point, round what is solid and round each other. True once there. */
 private advance(a:Agent,to:Point,speed:number,dt:number,near=.07):boolean{
  const bin=a.with,r=bin?TURNING:BODY,at:Point=bin?{x:bin.x,z:bin.z}:{x:a.x,z:a.z},solids=this.solids(bin),goal=pedestrianOutside(to,solids,r);speed=Math.min(speed,bin?PACE.bin:a.act.kind==='bag'?PACE.bag:PACE.walk);if(!goal){a.speed=0;return false;}
  const left=far(at,goal);if(left<near){a.speed=0;return true;}
  a.speed=Math.min(speed,a.speed+2.6*dt,Math.sqrt(4*left)+.12);
  const rest=this.others(a),free=(q:Point)=>rest.every(o=>{const d=far(q,o),gap=r+BODY+.02;return d>=gap||d>far(at,o)+1e-9;}),step=a.speed*dt,direct=pedestrianSegmentClear(at,goal,solids,r);
  if(!bin){
   // Nose to nose: whoever has a bin goes first, then whoever is first on the list. The other steps right back and lets them by.
   const near=rest.filter(o=>o.with?far(a,o)<1.35||far(a,o.with)<1.9:o.script&&o.role!=='public'&&a.role!=='public'&&far(a,o)<.95&&o.id<a.id).sort((p,q)=>far(a,p)-far(a,q))[0];if(near&&a.stuck>1){a.back=this.time+1.6;a.stuck=0;}
   if(near&&this.time<a.back){const b=near.with,m=b?{x:(near.x+b.x)/2,z:(near.z+b.z)/2}:near,w=Math.atan2(a.x-m.x,a.z-m.z),room=TURNING+BODY+.02;for(const off of [0,.6,-.6,1.2,-1.2]){const n={x:a.x+Math.sin(w+off)*1.1*dt,z:a.z+Math.cos(w+off)*1.1*dt};if(rest.every(o=>far(n,o)>=APART||far(n,o)>far(a,o))&&(!b||far(n,b)>=room||far(n,b)>far(a,b))&&pedestrianSegmentClear(at,n,solids,r)){this.shift(a,n.x-a.x,n.z-a.z,dt,true);break;}}return false;}
  }
  // A corner of the way round is not ticked off until they face it and really go: or two ways round take turns and nobody moves.
  const facing=bin?bin.yaw:a.yaw;let seen:Point|null=null,held=false;const q=a.walker.step(at,goal,solids,step,{direct,allowStep:(_,c)=>{seen=c;const w=Math.abs(turned(Math.atan2(c.x-at.x,c.z-at.z)-facing));held=w>(bin?.35:1.45);return !held;}}),aim:Point=seen??q;let dx=aim.x-at.x,dz=aim.z-at.z;const d=Math.hypot(dx,dz);
  if(d<1e-7){if(!pedestrianClear(at,solids,r)){const o=pedestrianOutside(at,solids,r);if(o){const l=far(at,o)||1,k=Math.min(1,step/l);this.shift(a,(o.x-at.x)*k,(o.z-at.z)*k,dt,false);}}a.stuck+=dt;return false;}
  // Look first, then go: nobody slides off sideways.
  const want=Math.atan2(dx,dz),yaw=facing,rate=bin?1.35:PACE.turn,turn=turned(want-yaw),now=turned(yaw+clamp(turn,-rate*dt,rate*dt)),pace=held?0:bin?1:Math.max(0,Math.cos(turn));if(!this.face(a,now))a.stuck+=dt;if(pace<=0)return false;dx*=pace;dz*=pace;
  if(free({x:at.x+dx,z:at.z+dz})){this.shift(a,dx,dz,dt,true);a.stuck=Math.max(0,a.stuck-dt*2);return false;}
  // Somebody there: step round them, to the right first, so two people meeting both give way the same side.
  a.stuck+=dt;const len=Math.min(step,1.1*dt)*pace;
  for(const off of a.role==='public'&&a.stuck>1.5?[-1.2,1.2,-2.2,2.2]:[-.6,-1.1,-1.55,.6,1.1,1.55]){const w=want+off,n={x:at.x+Math.sin(w)*len,z:at.z+Math.cos(w)*len};if(free(n)&&pedestrianSegmentClear(at,n,solids,r)&&this.allowed(a,n)){this.shift(a,n.x-at.x,n.z-at.z,dt,true);return false;}}
  a.speed=0;return false;
 }
 private allowed(a:Agent,q:Point){return a.role!=='public'||q.z<CONCOURSE.z1&&q.z>CONCOURSE.z0;}
 private face(a:Agent,yaw:number){const b=a.with;if(!b){a.yaw=yaw;return true;}const p=local({x:b.x,z:b.z,yaw},0,-BIG.push);
  // Turning a bin swings whoever is pushing it: not into somebody else.
  if(this.others(a).some(o=>far(p,o)<APART&&far(p,o)<far(a,o)-1e-9))return false;b.yaw=yaw;a.yaw=yaw;a.x=p.x;a.z=p.z;return true;}
 private shift(a:Agent,dx:number,dz:number,_dt:number,_walk:boolean){const b=a.with;if(b){b.x+=dx;b.z+=dz;b.rolled+=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw);}a.x+=dx;a.z+=dz;}
 private *go(a:Agent,to:Point,yaw:number|null,speed=1.6,near=.07):Script{while(!this.advance(a,to,speed,yield,near));if(yaw!==null)yield* this.turnTo(a,yaw,a.with?1.3:PACE.turn);a.speed=0;}
 private *turnTo(a:Agent,yaw:number,rate:number):Script{let left=turned(yaw-(a.with?.yaw??a.yaw));while(Math.abs(left)>.01){const dt=yield,k=clamp(left,-rate*dt,rate*dt);this.face(a,turned((a.with?.yaw??a.yaw)+k));left=turned(yaw-(a.with?.yaw??a.yaw));}}
 private *wait(s:number):Script{while(s>0)s-=yield;}
 private *tween(s:number,f:(u:number)=>void):Script{let t=0;while(t<s){t+=yield;f(Math.min(1,t/s));}}
 // ---- in the player's hands -----------------------------------------------------------
 private touching(a:Agent,b:Spot,solids:readonly PedestrianSolid[],slack:number){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),rest=this.others(a);return (a.with?PUSHED:[[0,0,BODY]] as const).some(([side,ahead,r])=>{const p={x:b.x+s*ahead+c*side,z:b.z+c*ahead-s*side};return !pedestrianClear(p,solids,r-slack)||rest.some(o=>far(p,o)<r+BODY-slack);});}
 /** Push the player, and whatever they have hold of, back out of anything they touch. */
 private clear(a:Agent,b:Body,rear?:number):Body{
  const bin=a.with,points=bin?PUSHED:[[0,0,BODY]] as const,solids=this.solids(bin,rear),rest=this.others(a);let {x,z}=b,hit=0;const s=Math.sin(b.yaw),c=Math.cos(b.yaw);
  const push=(dx:number,dz:number)=>{x+=dx;z+=dz;const l=Math.hypot(dx,dz)||1;hit=Math.max(hit,-(s*dx+c*dz)/l*b.speed);};
  for(let turn=0;turn<3;turn++)for(const [side,ahead,r] of points){
   const px=()=>x+s*ahead+c*side,pz=()=>z+c*ahead-s*side;
   for(const o of rest){const dx=px()-o.x,dz=pz()-o.z,d=Math.hypot(dx,dz)||.001,gap=r+BODY+.02-d;if(gap>0)push(dx/d*gap,dz/d*gap);}
   for(const o of solids){const k=Math.cos(o.yaw??0),n=Math.sin(o.yaw??0),ox=px()-o.x,oz=pz()-o.z,lx=ox*k-oz*n,lz=ox*n+oz*k,ix=o.halfX+r-Math.abs(lx),iz=o.halfZ+r-Math.abs(lz);if(ix<=0||iz<=0)continue;
    // Round the corner of a box, square off its sides.
    const cx=Math.abs(lx)-o.halfX,cz=Math.abs(lz)-o.halfZ;let mx=0,mz=0;if(cx>0&&cz>0){const d=Math.hypot(cx,cz);if(d>=r)continue;mx=cx/d*(r-d)*Math.sign(lx);mz=cz/d*(r-d)*Math.sign(lz);}else if(ix<iz)mx=ix*(Math.sign(lx)||1);else mz=iz*(Math.sign(lz)||1);
    push(mx*k+mz*n,-mx*n+mz*k);}
  }
  if(hit>.9&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.onEvent?.('knock');}
  // Wedged between two things: stay put sooner than end up inside one.
  if(this.touching(a,{x,z,yaw:b.yaw},solids,.012)){const was=bin?{x:bin.x,z:bin.z,yaw:bin.yaw}:{x:a.x,z:a.z,yaw:a.yaw};
   // Turning with something at their heels: a shuffle to whichever side is free, so the turn still comes.
   if(Math.abs(turned(b.yaw-was.yaw))>1e-4)for(let i=0;i<8;i++){const w=b.yaw+(i%2?-1:1)*Math.ceil(i/2)*PI/4,q={x:was.x+Math.sin(w)*.02,z:was.z+Math.cos(w)*.02,yaw:b.yaw};if(!this.touching(a,q,solids,.012))return {...q,speed:0};}
   return {...was,speed:0};}
  return {...b,x:clamp(x,-24,24),z:clamp(z,-12,this.plan.road+5.4),speed:hit>.2?b.speed*.35:b.speed};
 }
 /** Theirs until it sits on its mark. False when the crew are told to finish it. */
 private *steer(a:Agent,o:{mode:'walk'|'push';label:string;verb:string;goal:Spot;gait:Gait;each?:()=>void}):Generator<void,boolean,number>{
  if(!this.state.hands)return false;const bin=a.with,read=():Body=>bin?{x:bin.x,z:bin.z,yaw:bin.yaw,speed:a.speed}:{x:a.x,z:a.z,yaw:a.yaw,speed:a.speed};let b=read(),on=0;b.speed=0;const y:You=this.you={mode:o.mode,label:o.label,verb:o.verb,agent:a,goal:o.goal,fit:fit(b,o.goal),press:null};this.easy=false;this.onEvent?.('yours');
  while(!this.easy){
   const dt=yield,slow=y.fit.off<1?.55:1,next=guide(drive(b,this.input,{...o.gait,forward:o.gait.forward*slow},dt),o.goal,dt),far1=Math.hypot(next.x-b.x,next.z-b.z),k=Math.min(1,o.gait.forward*dt/(far1||1)),moved=this.clear(a,{...next,x:b.x+(next.x-b.x)*k,z:b.z+(next.z-b.z)*k},bin?4.34:undefined);
   this.put(a,b,moved);b=moved;a.speed=b.speed;y.fit=fit(b,o.goal);o.each?.();on=y.fit.on&&Math.abs(b.speed)<.9?on+dt:0;if(on>.18)break;
  }
  if(this.easy){this.easy=false;this.you=null;a.speed=0;return false;}
  this.onEvent?.(y.fit.bang?'bang':'there');const from=b,g=o.goal;yield* this.tween(.3,u=>{const q={x:lerp(from.x,g.x,u),z:lerp(from.z,g.z,u),yaw:turned(from.yaw+turned(g.yaw-from.yaw)*u),speed:0};if(this.touching(a,q,this.solids(bin,bin?4.34:undefined),.012))return;this.put(a,b,q);b=q;});a.speed=0;
  if(o.verb){y.press=0;this.onEvent?.('hold');}else this.you=null;return true;
 }
 private put(a:Agent,was:Body,b:Body){const bin=a.with;if(bin){bin.rolled+=(b.x-was.x)*Math.sin(b.yaw)+(b.z-was.z)*Math.cos(b.yaw);bin.x=b.x;bin.z=b.z;bin.yaw=b.yaw;this.face(a,b.yaw);}else{a.x=b.x;a.z=b.z;a.yaw=b.yaw;}}
 /** Hold the button to do it; the crew finish it if asked. */
 private *hold(hands:boolean,verb:string,seconds:number,pose:(u:number)=>void):Script{
  const y=this.you;if(!hands||!y){yield* this.tween(seconds*1.1,pose);return;}if(y.verb!==verb){y.verb=verb;this.onEvent?.('hold');}y.press=0;let u=0,wait=0;while(u<1){const dt=yield,on=this.easy||!this.state.hands||this.input.spray;if(on)u=Math.min(1,u+dt/seconds);else wait+=dt;y.press=u;pose(u);}
 }
 private letGo(){this.you=null;this.easy=false;}
 letCrew(){if(this.you?.mode==='drive'){this.crewDrive();return;}this.easy=true;}
 // ---- bags ------------------------------------------------------------------------------
 private *bag(t:Task,a:Agent,hands:boolean):Script{
  const l=this.litter[t.i],b=this.big[bigFor(this.plan,t.i)],stand:Spot={...local(l.at,0,.72),yaw:turned(l.at.yaw+PI)},name='BIN '+(t.i+1),sides=[local(l.at,.62,.5),local(l.at,-.62,.5)],top={x:l.at.x,y:1,z:l.at.z};a.act={kind:'roll',u:1};
  let mine=hands&&(yield* this.steer(a,{mode:'walk',label:name,verb:'TIE IT',goal:stand,gait:FEET}));if(!mine)yield* this.go(a,stand,stand.yaw,1.75);
  const spilled=l.spilled;yield* this.hold(mine,'TIE IT',1.35,u=>{l.pull=u;l.neck={...top,y:.95+.35*Math.min(1,u*1.6)};a.act={kind:'tie',u,at:l.neck};});
  // It goes down beside the bin, whichever side nobody is standing on.
  const room=(q:Point)=>this.others(a).every(o=>far(o,q)>.58);let side=sides.find(room);while(!side){yield;side=sides.find(room);}l.bag=side;const put=side;
  this.onEvent?.('tied');l.full=0;l.line=0;// Straight up and out over the rim, then down.
  yield* this.tween(.8,u=>{const up=ease(u/.45),over=ease((u-.4)/.6);l.neck={x:lerp(top.x,put.x,over),y:lerp(lerp(1.3,1.86,up),.73,ease((u-.5)/.5)),z:lerp(top.z,put.z,over)};a.act={kind:'tie',u:1,at:l.neck};});l.pull=0;l.neck=null;
  yield* this.hold(mine,spilled?'CLEAR UP':'NEW BAG',spilled?1.7:.95,u=>{l.line=u;if(u>.5)l.spilled=false;a.act={kind:'line',u,at:{...top,y:1.06}};});l.line=1;if(mine)this.letGo();
  {const at=shoulder(a);yield* this.tween(.6,u=>{const k=ease(u);l.neck={x:lerp(put.x,at.x,k),y:lerp(.73,at.y,k)+.22*Math.sin(PI*k),z:lerp(put.z,at.z,k)};a.act={kind:'tie',u:1,at:l.neck};});}l.bag=null;l.neck=null;a.act={kind:'bag',u:1};
  const drop:Spot={...local(b,0,BIG.drop),yaw:turned(b.yaw+PI)},claim=()=>{if(!b.user&&far(a,drop)<4)b.user=a.id;};
  mine=hands&&(yield* this.steer(a,{mode:'walk',label:'TO THE BIG BIN',verb:'DROP IT IN',goal:drop,gait:BAGGED,each:claim}));
  if(!mine){const back=local(b,(a.seed%2?1:-1)*1.3,2.5);
   // One at a time at a bin. Whoever is standing at it has it; the next one waits back out of the way.
   while(true){while(b.user&&b.user!==a.id)this.advance(a,back,1.75,yield,.3);b.user=a.id;let there=false;while(b.user===a.id&&!there)there=this.advance(a,drop,1.7,yield);if(there&&b.user===a.id)break;}
   yield* this.turnTo(a,drop.yaw,PACE.turn);a.speed=0;}
  while(b.user!==a.id){const o=this.people.find(p=>p.id===b.user);if(!o||far(o,drop)>.5)b.user=a.id;else yield;}
  const from=shoulder(a);let toss=from;yield* this.hold(mine,'DROP IT IN',1.25,u=>{b.lid=clamp(u/.3,0,1)*clamp((1-u)/.18,0,1);const k=clamp((u-.3)/.42,0,1);toss={x:lerp(from.x,b.x,k),y:lerp(from.y,1,k)+Math.sin(k*PI)*.9,z:lerp(from.z,b.z,k)};a.act=u<.72?{kind:'drop',u:k,at:toss}:NONE;});
  b.lid=0;a.act=NONE;if(mine)this.letGo();this.onEvent?.('bag-in');b.user=null;this.finish(t,mine);
  if(!this.nextBag(a)){const h=this.idle(a);yield* this.go(a,h,h.yaw,1.6,.25);}
 }
 private idle(a:Agent):Spot{const i=this.cleaners.indexOf(a);return {x:this.plan.idle.x-i*.95,z:this.plan.idle.z,yaw:0};}
 private nextBag(a:Agent):Task|undefined{
  const open=tasksNow(this.state).filter(t=>t.stage==='bags'&&!this.state.done.includes(t.id)&&!this.working.has(t.id)).sort((p,q)=>this.litter[q.i].full-this.litter[p.i].full);if(!this.state.hands)return open[0];
  const yours=open.filter(isYours),rest=open.filter(t=>!isYours(t));if(a===this.me)return yours[0]??rest[0];return rest[0]??(yours.length>1?yours[yours.length-1]:undefined);
 }
 private finish(t:Task,byHand:boolean){this.working.delete(t.id);this.mine.delete(t.id);this.onDone?.(t.id,byHand);}
 // ---- the public -------------------------------------------------------------------------
 private *stroll(a:Agent):Script{
  let k=0;while(true){k++;const n=a.seed+k*97,to={x:lerp(-15.5,15.5,this.random(n)),z:lerp(CONCOURSE.z0+.5,CONCOURSE.z1-.4,this.random(n+7))};let t=0;while(t<16){const dt=yield;t+=dt;if(this.advance(a,to,1+this.random(a.seed)*.35,dt,.35)||a.stuck>1.8)break;}a.speed=0;a.stuck=0;yield* this.wait(1+this.random(n+3)*4);}
 }
 private *leave(a:Agent,i:number):Script{yield* this.wait(this.random(i+3)*1.2);const x=(a.x<0?-1:1)*(CONCOURSE.x+2.5);let t=0;while(Math.abs(a.x)<CONCOURSE.x+1&&t<40){const dt=yield;t+=dt;this.advance(a,{x,z:clamp(a.z,CONCOURSE.z0+.7,CONCOURSE.z1-.7)},1.45,dt,.3);}a.gone=true;a.script=null;}
 // ---- the lorry ----------------------------------------------------------------------------
 private *comeIn():Script{
  while(this.public.some(a=>!a.gone))yield;if(!this.told){this.told=true;this.onEvent?.('crowd-gone');}
  // On past the bins first, then back to them.
  this.lorryHere=true;Object.assign(this.lorry.pose,comesFrom(this.plan),{speed:3,steer:0});yield* this.atWheel('DRIVE PAST THE BINS');this.onEvent?.('lorry-in');const line=this.wayIn,s=startOf(this.plan);
  while((s.x-this.lorry.pose.x)*this.plan.out>1.2)this.wheel(yield,line,false);if(this.you)this.you.label='BACK IT IN';this.onEvent?.('back-up');
  let on=0,again:number|null=null,held=0,way=0;this.tries=0;while(true){
   const dt=yield,p=this.lorry.pose,asked=this.crewDriving?0:this.input.throttle;const was=again;again=held>.5&&way>0?null:comeAgain(p,this.plan,again,held>.5);/* nose up against something: never told to go forward into it, only back */if(was===null&&again!==null)this.tries++;this.signal=signalFor(p,this.plan,this.path,again!==null,this.signal?.signal);this.wheel(dt,this.path,true);held=Math.abs(asked)>.3&&Math.abs(p.speed)<.02?(Math.sign(asked)===way?held:0)+dt:0;way=Math.sign(asked);const f=fitOf(p,this.plan.stop);on=f.on&&Math.abs(p.speed)<.06?on+dt:0;
   if(on>.35){const byHand=!this.crewDriving;this.letGo();this.signal=null;this.onLorry?.(p,f.bang&&byHand);this.onEvent?.(f.bang&&byHand?'bang':'stopped');this.finish({id:'reverse-1',stage:'reverse',i:0},byHand);return;}
  }
 }
 /** Along the road to where it starts backing from. */
 get wayIn():Point[]{const s=startOf(this.plan),a=local(s,0,LORRY.axle),line:Point[]=[];for(let d=-30;d<=0;d+=.25)line.push({x:a.x+this.plan.out*d,z:a.z});return line;}
 /** Coming in forwards still, not backing yet. */
 get comingIn(){return this.you?.label==='DRIVE PAST THE BINS';}
 private *atWheel(label:string):Script{this.crewDriving=!this.state.hands;this.you={mode:'drive',label,verb:'',agent:this.crew[0],goal:null,fit:NOFIT,press:null};this.onEvent?.('yours');}
 /** How often the banksman has sent them forward to come again, this time in. */
 private tries=0;
 private wheel(dt:number,path:readonly Point[],back:boolean){
  const p=this.lorry.pose,auto=this.crewDriving||!this.state.hands?this.driver(p,path,back,dt):null,near=back?fitOf(p,this.plan.stop):null,i=auto??this.input;let steer=i.steer;
  // The last few metres: a light hand on the wheel, only while they are nearly there themselves.
  if(near&&!auto&&p.speed<-.1&&near.along<3.4&&Math.abs(near.across)<.9&&Math.abs(near.turn)<.3)steer=lerp(steer,follow(p,path,true).steer,.55);
  // And the last two metres go at a crawl however hard they push, as any driver would on "steady": time to see "hold it" and stop.
  const throttle=near&&!auto&&i.throttle<0&&near.along<2.4?Math.max(i.throttle,-clamp(near.along/2.4,.16,1)):i.throttle;
  // Sent forward to come again: the wheel is a little lighter in their hands each time, so nobody goes to and fro for ever.
  if(near&&!auto&&i.throttle<0&&this.tries)steer=lerp(steer,follow(p,path,true).steer,Math.min(.9,this.tries*.45));
  this.lorry.step(dt,{throttle,steer,creep:!auto&&this.input.creep},this.drivable());for(const b of this.lorry.bumps.splice(0))if(b.hit>.15&&!auto)this.onEvent?.(b.id.startsWith('crew')?'mind-crew':'knock');
 }
 /** The crew's driver. Off line, or up against something, they do what a driver does: pull forward on to the line and come back again. Nothing is ever put back by hand. */
 private driver(p:LorryMotion['pose'],path:readonly Point[],back:boolean,dt:number){
  const w=follow(p,path,back,back),l=this.lineBy(path,back),wrong=Math.abs(turned(p.yaw-l.yaw));
  if(this.other>0){this.other-=dt;return {...follow(p,back?this.out:path,!back,false),throttle:back?.6:-.6,steer:0};}
  if(back&&!this.regain&&(l.aside>.7||wrong>.5))this.regain=1;
  const ask=this.regain?follow(p,this.out,false,false):w;if(this.regain&&l.aside<.12&&wrong<.07)this.regain=0;
  this.stuckFor=Math.abs(ask.throttle)>.25&&Math.abs(p.speed)<.03?this.stuckFor+dt:0;if(this.stuckFor>.7){this.stuckFor=0;this.other=1.6;this.regain=0;if(!back)return {...ask,throttle:-.6,steer:0};}
  return ask;
 }
 /** They take it from wherever it is. */
 crewDrive(){if(this.you?.mode!=='drive'||this.crewDriving)return;this.regain=this.stuckFor=this.other=0;this.crewDriving=true;}
 /** The line beside the back wheels: which way a lorry on it faces, and how far to one side of it this one is. */
 private lineBy(path:readonly Point[],back:boolean){const a=local(this.lorry.pose,0,LORRY.axle);let k=0,best=9e9;path.forEach((q,i)=>{const d=far(q,a);if(d<best){best=d;k=i;}});const p=path[Math.max(0,k-1)],q=path[Math.min(path.length-1,k+1)],yaw=back?Math.atan2(p.x-q.x,p.z-q.z):Math.atan2(q.x-p.x,q.z-p.z);return {yaw,aside:Math.abs((a.x-path[k].x)*Math.cos(yaw)-(a.z-path[k].z)*Math.sin(yaw))};}
 takeOver(){if(this.you?.mode==='drive'&&this.crewDriving&&this.state.hands)this.crewDriving=false;}
 // ---- big bins --------------------------------------------------------------------------------
 private freeCleaner(){return this.cleaners.slice(this.state.hands?1:0).find(a=>!a.script&&a!==this.busy)??this.cleaners.find(a=>!a.script&&a!==this.busy);}
 private grab(a:Agent,b:Big){a.with=b;b.where='moving';a.act={kind:'push',u:1};a.walker=new PedestrianWalker(TURNING);this.face(a,b.yaw);}
 private release(a:Agent){const b=a.with;if(b)b.where='ground';a.with=null;a.act=NONE;a.speed=0;a.walker=new PedestrianWalker();}
 private *take(a:Agent,b:Big):Script{const p=local(b,0,-BIG.push-.02);yield* this.go(a,p,b.yaw,1.8);this.grab(a,b);}
 /** Straight in or out along the way the bin faces, for the last bit against the lorry. */
 private *slide(a:Agent,to:Point,speed:number):Script{const b=a.with!;while(true){const dt=yield,l=far(b,to);if(l<.01)break;const k=Math.min(1,speed*dt/l),dx=(to.x-b.x)*k,dz=(to.z-b.z)*k,p={x:a.x+dx,z:a.z+dz};const q={x:b.x+dx,z:b.z+dz};if(this.others(a).some(o=>far(p,o)<APART&&far(p,o)<far(a,o)||far(q,o)<1.15&&far(q,o)<far(b,o)))continue;this.shift(a,dx,dz,dt,true);}}
 private *toHooks(a:Agent,b:Big):Script{const s=standOf(this.lorry.pose),lead=local(s,0,-1.75);if(far(b,s)>1.6||Math.abs(turned(b.yaw-s.yaw))>.3){while(this.big.some(o=>o!==b&&o.where!=='lift'&&far(o,lead)<2.7))yield;yield* this.go(a,lead,s.yaw,1.5);}else yield* this.turnTo(a,s.yaw,1.3);yield* this.slide(a,s,.85);}
 private *bringUp(b:Big,a:Agent):Script{yield* this.take(a,b);yield* this.go(a,this.plan.queue,null,1.45,.12);this.release(a);const h=this.idle(a);yield* this.go(a,h,h.yaw,1.6,.25);}
 private *takeBack(b:Big,a:Agent):Script{
  yield* this.take(a,b);yield* this.slide(a,local(b,0,-1.75),.8);while(this.big.some(o=>o!==b&&far(o,b.home)<2.6&&o.where==='moving'))yield;yield* this.go(a,b.home,b.home.yaw,1.45,.05);this.release(a);const h=this.idle(a);yield* this.go(a,h,h.yaw,1.6,.25);
 }
 private emptied:Big|null=null;/** whoever is wheeling the bin to the hooks: nobody else may send them anywhere */private busy:Agent|null=null;
 private *tip(t:Task):Script{
  const b=this.big[t.i],stand=()=>standOf(this.lorry.pose),lever=this.leverSpot,hands=this.state.hands,me=this.me,[op,hook]=HOOKS_BINS==='lorry-crew'?this.crew:[this.crew[0],this.cleaners[this.cleaners.length-1]],next=this.big.find(o=>o.i>b.i&&!isDone(this.state,{id:'big-'+(o.i+1),stage:'bins',i:o.i}));
  if(!op.script&&far(op,lever)>.3)op.script=this.go(op,lever,lever.yaw,1.7);
  // The last one, empty now, comes away first: two bins never meet nose to nose at the hooks.
  while(this.emptied&&this.emptied!==b&&far(this.emptied,stand())<2.8)yield;while(b.where==='moving')yield;const a=hands?me:this.freeCleaner()??me;while(a.script)yield;this.busy=a;let mine=false;
  if(hands){yield* this.take(a,b);mine=yield* this.steer(a,{mode:'push',label:'BIG BIN '+(t.i+1),verb:'',goal:stand(),gait:WHEEL});}else yield* this.take(a,b);
  yield* this.toHooks(a,b);const s=stand();Object.assign(b,{x:s.x,z:s.z,yaw:s.yaw});this.face(a,s.yaw);this.release(a);this.busy=null;
  // Its pusher steps right back; the lorry's own crew hook it on.
  a.script=function*(this:RefuseSim):Script{const h=this.idle(a);yield* this.go(a,local(s,-this.plan.side*1.1,-2.6),null,1.7,.3);yield* this.go(a,h,h.yaw,1.7,.25);}.call(this);
  while(hook.script)yield;const at=local(s,this.plan.side*1.04,.12),face=turned(s.yaw-this.plan.side*PI/2);yield* this.go(hook,at,face,1.7);const lip=local(s,this.plan.side*.6,.5);yield* this.tween(.85,u=>{hook.act={kind:'hook',u,at:{x:lip.x,y:1.12+.05*Math.sin(u*9),z:lip.z}};});hook.act=NONE;
  const w={...local(this.lorry.pose,this.plan.side*3.1,-.6),yaw:turned(this.lorry.pose.yaw+PI-this.plan.side*.5)};hook.script=this.go(hook,w,w.yaw,1.8);while(far(hook,s)<1.75||far(a,s)<1.75||op.script)yield;
  // Up, tip, shake, down.
  this.zone=true;b.where='lift';this.lift=newLift();const l=this.lift,start=b.bags;if(next){const c=this.freeCleaner();if(c&&c!==me)c.script=this.bringUp(next,c);}
  if(this.state.hands){this.you={mode:'lever',label:'BIG BIN '+(t.i+1),verb:'',agent:op,goal:null,fit:NOFIT,press:null};this.easy=false;this.onEvent?.('yours');}
  let used=false,hooked=false,slams=0,lastDrop=0;
  while(!l.done){
   const dt=yield,auto=this.easy||!this.state.hands||!this.you,pull=auto?leverFor(l,this.time):clamp(this.input.lift||this.input.throttle,-1,1);if(!auto&&pull)used=true;const r=stepLift(l,pull,dt),p=liftAt(l.u);b.lid=clamp(p.lid/1.85,0,1);
   op.act={kind:'lever',u:clamp(l.v*4,-1,1)};if(r.hooked&&!hooked){hooked=true;this.onEvent?.('hooked');}if(r.thud)this.onEvent?.(l.slams>slams&&!auto?'down':'thud');slams=l.slams;if(r.shook)this.onEvent?.('shook');if(r.dropped>0&&this.time-lastDrop>.9){lastDrop=this.time;this.onEvent?.('slid');}if(l.left<=0&&b.bags){b.bags=0;this.load+=start;this.onEvent?.('empty');}
  }
  if(!used)l.slams=0;op.act=NONE;this.letGo();this.zone=false;b.where='ground';b.lid=0;this.packing=0;this.onEvent?.('pack');
  this.emptied=b;this.away.push(a=>this.takeBack(b,a));this.finish(t,used||mine);
 }
 private *driveOut():Script{
  while(this.packing!==null||this.big.some(b=>b.where!=='ground')||this.cleaners.some(a=>a.with)||this.away.length||this.emptied&&far(this.emptied,standOf(this.lorry.pose))<2.8)yield;
  // The two of them climb up in the cab, door side. The last one in pulls it to.
  const at=(q:Point)=>local(this.lorry.pose,q.x,q.z),face=turned(this.lorry.pose.yaw-PI/2);yield* this.wait(.1);
  this.crew.forEach((a,i)=>{a.script=function*(this:RefuseSim):Script{
   if(i){yield* this.go(a,at({x:3.2,z:2.3}),face,PACE.walk,.12);while(this.crew[0].aboard!==AT_DOOR.floor)yield;}
   yield* this.go(a,at(AT_DOOR.open),face,PACE.walk,.05);if(!i)yield* this.tween(1.1,u=>{this.door=ease((u-.2)/.8);a.act={kind:'door',u};});a.act=NONE;
   const q=()=>({x:a.x,z:a.z}),slide=function*(this:RefuseSim,to:Point,s:number,up:(u:number)=>void):Script{const b=q();yield* this.tween(s,u=>{const k=ease(u);a.x=lerp(b.x,to.x,k);a.z=lerp(b.z,to.z,k);up(k);});}.bind(this);
   a.aboard=0;yield* slide(at(AT_DOOR.step),.7,()=>{});yield* slide(at(AT_DOOR.in[i]),1.9,u=>{a.aboard=.34*ease(u/.35)+(AT_DOOR.floor-.34)*ease((u-.45)/.4);a.act={kind:'climb',u};});a.aboard=AT_DOOR.floor;a.act=NONE;
   if(i){yield* this.tween(.8,u=>{this.door=1-ease(u);});for(const o of this.crew)o.gone=true;}else yield* this.turnTo(a,this.lorry.pose.yaw,PACE.turn);
  }.call(this);});
  while(this.crew.some(a=>!a.gone))yield;yield* this.atWheel('OUT OF THE GATE');this.onEvent?.('leaving');const g=gateOf(this.plan);
  while(true){const dt=yield;this.wheel(dt,this.out,false);if((this.lorry.pose.x-g.x)*this.plan.out>0){const byHand=!this.crewDriving;this.letGo();this.finish({id:'away-1',stage:'away',i:0},byHand);return;}}
 }
 // ---- every tick --------------------------------------------------------------------------------
 private schedule(){
  const s=this.state;
  if(s.stage==='bags'){for(const a of this.cleaners){if(a.script)continue;const t=this.nextBag(a);if(!t)continue;const hands=s.hands&&a===this.me;this.working.add(t.id);if(hands)this.mine.add(t.id);a.script=this.bag(t,a,hands);}
   if(!this.over&&tasksNow(s).every(t=>s.done.includes(t.id)||this.working.has(t.id))&&s.done.length>=tasksNow(s).length-2)this.home();}
  if(this.runner)return;
  if(s.stage==='reverse'){this.home();this.runner=this.comeIn();}
  else if(s.stage==='bins'){const t=tasksNow(s).find(t=>!s.done.includes(t.id));if(t)this.runner=this.tip(t);}
  else if(s.stage==='away')this.runner=this.driveOut();
 }
 /** Nobody stands about in the way of a bin on the move. */
 private makeWay(){for(const p of this.people){const b=p.with;if(!b)continue;for(const a of this.cleaners){if(a.script||a===p||a===this.busy||far(a,b)>2.3)continue;const w=Math.atan2(a.x-b.x,a.z-b.z);let best:Point|null=null,score=-9;for(let k=0;k<8;k++){const q={x:a.x+Math.sin(w+k*PI/4)*1.6,z:a.z+Math.cos(w+k*PI/4)*1.6};if(!pedestrianClear(q,this.solids(),BODY+.1)||this.others(a).some(o=>far(o,q)<.8))continue;const v=far(q,b)+Math.abs(Math.sin(turned(Math.atan2(q.x-b.x,q.z-b.z)-b.yaw)));if(v>score){score=v;best=q;}}if(best&&score>far(a,b))a.script=this.go(a,best,null,1.8,.15);}}}
 /** Last song's finished: the public make their way out at both ends. */
 private home(){if(this.over)return;this.over=true;this.public.forEach((a,i)=>{if(!a.gone)a.script=this.leave(a,i);});}
 /** The show is on, and the public are still in. */
 get showOn(){return !this.over;}
 step(dt:number){
  if(!(dt>0))return;dt=Math.min(dt,.05);this.time+=dt;this.schedule();
  if(this.state.stage==='bags')for(const l of this.litter)if(!l.pull&&l.line===1&&!this.state.done.includes('bag-'+(l.i+1))&&!l.bag){l.full+=dt*RISE;if(l.full>1.14&&!l.spilled){l.spilled=true;this.onEvent?.('spill');}}
  if(this.runner){const r=this.runner;if(r.next(dt).done&&this.runner===r)this.runner=null;}
  for(const a of this.people){if(a.gone)continue;if(a.role==='public'&&!a.script)a.script=this.over?null:this.stroll(a);const g=a.script;if(g&&g.next(dt).done&&a.script===g)a.script=null;}
  for(const g of [...this.away]){const c=this.freeCleaner();if(c){this.away.splice(this.away.indexOf(g),1);c.script=g(c);}}
  this.makeWay();if(this.packing!==null){this.packing+=dt/4.6;if(this.packing>=1)this.packing=null;}
  const b=this.crew[1];if(this.signal&&!b.script)b.act={kind:'signal',u:1,signal:this.signal.signal};else if(b.act.kind==='signal')b.act=NONE;
 }
 /** Kept by the job with each save. */
 parked(s:RefuseState){return putLorry(s,this.lorry.pose);}
}
