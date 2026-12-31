import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import {CrewVerbs,V,clamp,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {CARRY,PUSH,RUN,clear,drive,fit,guide,type Body,type Fit,type Gait,type HandInput,type Round} from './hand-drive';
import {PER_TRUCK,FAULT_POD,POD_COUNT,count,advanceNye,destination,diagnoseNye,faultPod,moveNye,nextTruck,podLabel,repairNye,returnNyeSpare,truckOf,truckIds,truckOrder,variantOf,type NyeState} from './nye-state';
import {Passing} from './passing';
import {Track,type Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {AISLE,BEHIND,HOLD,CREEP,DESK_SPOT,DOOR,earlyHome,earlyOut,EDGE,FAR,FRONT,FURNITURE,GRIP,GROUPS,LAST_IN,LORRY,OPEN,OURS,PACE,PAIR,PATH,PITCH,PLACES,PLATE,SILL,SPARES,STAND_Z,STIFF,STRAP,TRUCK,TRUCKS,UNIT,WAIT_Z,WALK,YELLOW,beforeOf,caughtUp,doorX,groundAt,groupOf,isOpen,laneOf,lastOff,lateStart,levelAt,nearBay,order,packOrder,placeIn,plateBlock,podAt,post,restAt,rowZ,spareSpot,stillOn,tidy,truckBlock,unitX,watch,type Goal,BENCH,GANGS,LOW,POD,SUPER,laneX,queue,frontZ} from './wheelie-plan';
import {WheelMoves} from './wheelie-moves';
/** The whole Big Wheelie shift with nothing drawn: who has hold of which light,
 * where the wheel is, and what the player's stick does. The picture is made from
 * this, and a test can play a shift through it in seconds. */
const PI=Math.PI,near=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export type Verb='WAVE IN'|'LET IT DOWN'|'TAKE IT UP'|'BRAKE OFF'|'STRAPS OFF'|''|'TAKE HOLD'|'BRAKE ON'|'PICK UP'|'PLUG IN'|'LIGHT IT UP'|'CHECK IT'|'SEND IT';
/** One light over the edge: two push it, and one inside draws it in by the front (rule 84). `stage`: 0 on its way to the edge, 1 there,
 * 2 in the doorway, 3 in its place with the brake on. Without a `lead` the mate has to do it with the one inside. */
type Run={id:number;gang:Gang;fetch:Actor;lead:Actor|null;mate:Actor;stage:0|1|2|3;/** Both have their hands on it. */pair:boolean};
type Gang={crew:readonly [number,number,number];at:number;last:number;runs:Run[]};
/** What is in the player's hands, or under their feet. */
export type Hands={kind:'push'|'feet'|'carry'|'signal';label:string;to:string;body:Body;gait:Gait;size:number;route:Point[];goal:Goal;fit:Fit;/** The first corner is behind you: draw it back out. */back:boolean;verb:Verb;/** The button would do something now. */ready:boolean;own?:T.Object3D;clock:number;press:number;hold:boolean;/** Inside a lorry or on its plate: no further than this. */box?:Block};
export type Touch={on:'light'|'front'|'case'|'plug'|'strap';id:number;/** Bent down to it, and how far to the left of the middle. */low?:number;side?:number}|{on:'desk'|'stop'|'come'}|null;
export type ShiftEvent='yours'|'bang'|'down'|'brake'|'knock'|'yellow'|'wrong'|'grab'|'missed'|'helped'|'stiff'|'set'|'off'|'behind'|'last'|'round'|'landed'|'phase'|'case'|'wrong-case'|'fixed'|'truck-in'|'truck-out'|'ramp'|'ratchet'|'strap';
/** `ramp`: 1 with the tail lift folded out, and `lift` how high its plate is. */
export type Wagon={x:number;tail:number;away:number;ramp:number;door:number;here:boolean;lift:number};
/** Watches a script, and drops it the moment something changes. True if it was dropped. */
function* unless(s:Script,stop:()=>boolean):Generator<void,boolean,number>{let r=s.next(0);while(!r.done){const dt=yield;if(stop())return true;r=s.next(dt);}return false;}
/** Who is who, all night: the player, three more on the lights, two inside the pods, the one in charge at the doorway, security. */
/** No pod changes nearer than this, and none that is in the picture. */const SIGHT=14,TURN=5.5,/** How high the bottom of a spare case is carried. */HELD=.82,SHOVE=3,PUSHERS=3,INSIDE=4,GUIDE=5,LOOKOUT=6,SECURITY=7,NOSE=UNIT.l/2,HEAVY={go:1.5,stop:2.1,swing:3.4},/** Two of them over the edge, and rolling it in: about four seconds from the yellow to inside. */OVER=.85,/** And sideways along the edge. */SIDE=.8,/** Side by side behind it, this far each side of the middle; and how far ahead of its front the one inside stands. */BESIDE=PAIR.side,AHEAD=.5;
/** Which way a light points on its line through a pod. */
const leanX=(z:number)=>Math.atan2(laneX(z+.1)-laneX(z-.1),.2)*.7;
export class WheelieShift{
 readonly verbs:CrewVerbs;readonly crew:Actor[];readonly all:Actor[];readonly moves:WheelMoves;private readonly people:ReturnType<typeof makeMojoCrew>[]=[];
 readonly kit:T.Object3D[]=[];readonly spares:T.Object3D[]=[];readonly loaded=new Set<Actor>();readonly wagons:Wagon[];
 /** How far the wheel has crept, in pods. It never stops. */
 turn=0;time=0;/** Which light is in which pod. */readonly seat:(number|null)[]=Array(POD_COUNT).fill(null);/** Somebody is on their way in or out with a light. */private readonly taken=new Map<number,Actor>();
 /** The pod the player is heading for, and the one their light is in the doorway of. */target=-1;aboardOf=-1;/** The guide last held a hand up. */heldUpAt=-99;/** The pod the player is still in, on foot. */inPod=-1;/** Whose pod is whose: the light that belongs in each. Pods come round in the order of their numbers. */readonly label:number[]=Array.from({length:POD_COUNT},(_,i)=>i);/** The light the player is on, and one that a mate has to run in for them. */private mineNow=-1;/** How many the player has put in, and what has been said about the wait and the last one. */private mineIn=0;private slow=false;private calling=false;
 state:NyeState;you:Hands|null=null;hand:HandInput={throttle:0,steer:0,spray:false};/** The crew have the player's job as well. */auto=false;/** What the player's own person is on now. */move='';
 /** The picture says which pods can be seen just now. */seen?:(p:number)=>boolean;
 onEvent?:(e:ShiftEvent,id?:number)=>void;onChange?:()=>void;/** Times somebody had to go straight because no way round was found. */lost=0;
 /** Round each other in the open; between rails, on ramps and in pods everybody keeps to their line. */
 readonly passing:Passing;
 private readonly scripts=new Map<Actor,Script>();private readonly claimed=new Set<number>();private readonly held=new Map<number,{actor:Actor;turn:number}>();private tickets=0;private readonly done=new Set<number>();private readonly wagonJobs=new Map<number,Script>();
 private pressed=false;private wasDown=false;private knockAt=-9;private yellowAt=-9;private soft={throttle:0,steer:0};private casesBack=0;private cheerAt=-99;private readonly paused=new Map<Actor,number>();
 constructor(state:NyeState){
  this.state=caughtUp(tidy(state));for(let i=0;i<4;i++)this.people.push(makeMojoCrew('crew',2));this.all=this.people.flatMap(p=>p.actors);this.crew=this.all;
  this.verbs=new CrewVerbs(()=>[],()=>{});this.moves=new WheelMoves(this.verbs,this.crew,this.loaded,{ground:(x,z)=>this.ground(x,z),around:c=>[...c]});/* The rigger’s arms are the shortest of the four who push. */this.moves.short.set(this.all[2],.05);this.moves.short.set(this.all[3],.015);this.moves.long.add(this.me);
  for(let i=0;i<POD_COUNT;i++)this.kit.push(new T.Group());for(let i=0;i<SPARES.length;i++)this.spares.push(new T.Group());
  this.wagons=TRUCKS.map(t=>({...nearBay(t),away:0,ramp:0,door:0,here:false,lift:LORRY.low}));this.passing=new Passing(this.all,{busy:a=>this.inOpen(a),loaded:a=>this.loaded.has(a)||!this.inOpen(a),yours:a=>a===this.me&&!!this.you,solid:(x,z)=>this.inSolid(x,z),kit:()=>this.kit.filter(k=>k.visible).map(k=>{const id=this.kit.indexOf(k);return {rolling:this.held.has(id)&&this.moving(id),x:k.position.x,y:k.position.y,z:k.position.z,yaw:k.rotation.y,halfX:UNIT.w/2,halfZ:UNIT.l/2};})});this.reset();
 }
 /** On the flat with nothing in hand, and not squeezed past a light. */
 private inOpen(a:Actor){const p=a.root.position;/* Stepping up to somebody's side to push with them is not getting in their way. */return this.crew.includes(a)&&this.up(a.root)<.03&&p.z<EDGE-.3&&!this.gangs.some(g=>g.runs.slice(-1).some(r=>r.lead===a&&r.stage>=1&&!r.pair&&near([p.x,p.z],this.behindTo(r.id,-BESIDE))<1.4));}
 private inSolid(x:number,z:number){const m=.17;return z>EDGE-YELLOW||this.solid.some(b=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m);}
 private solid:Block[]=[];
 /** Lorries with their tail lift out, and how high the ground is with them there. */
 private out:Wagon[]=[];/** How far off the ground it is: more than nothing on a lorry. */private up(k:T.Object3D){return k.position.y-levelAt(k.position.z);}ground(x:number,z:number){return groundAt(x,z,this.out);}
 /** Which light is on which of the two lorries that come in, the player’s first; how many are aboard each going home; and which have gone already. */
 private offs:number[]=[];private readonly gone=new Set<number>();/** One of the tail lifts is on the move. */lifting=false;
 /** Whoever has hold of this light. */
 holder(id:number):Actor|undefined{return this.held.get(id)?.actor;}
 get me(){return this.crew[0];}
 /** What somebody's hands are on, for the picture to put real hands there. Nothing: they hang, or go where the pose has them. */
 touching(a:Actor):Touch{
  const front=this.fronts.get(a);if(front!==undefined)return {on:'front',id:front};if(this.undoing&&a===this.me)return {on:'strap',...this.undoing};if(a===this.atDesk)return {on:'desk'};const hail=this.hails.get(a);if(hail)return {on:hail};if(!this.loaded.has(a))return null;
  for(const [id,h] of this.held)if(h.actor===a||this.onto.get(a)===id){const s=this.moves.stance.get(a);return {on:'light',id,low:s?.low??0,side:s?.side??0};}
  const p=a.root.position,i=this.spares.map((c,i)=>({i,d:Math.hypot(c.position.x-p.x,c.position.z-p.z)})).sort((q,r)=>q.d-r.d)[0];return i&&i.d<1.1?{on:a===this.plugging?'plug':'case',id:i.i}:null;
 }
 /** Straps still on: they come off at the top of the walkway, and lie in a heap on the board from then on. */readonly tied=new Set<number>();/** The two the player does, and the strap in their hands. */private knots:number[]=[];undoing:{id:number;side:number;low:number}|null=null;
 private readonly fronts=new Map<Actor,number>();private readonly hails=new Map<Actor,'stop'|'come'>();private atDesk:Actor|null=null;private plugging:Actor|null=null;
 /** The player's own hands are full: taking hold, letting go, brake on. */
 get busy(){return this.loaded.has(this.me);}
 dispose(){for(const p of this.people)p.dispose();}
 // ---- where everything is for a saved job ------------------------------------
 /** Everything and everybody put where the saved job says. */
 reset(){
  const s=this.state;this.scripts.clear();this.claimed.clear();this.held.clear();this.done.clear();this.early.clear();this.knots=[];this.undoing=null;this.tied.clear();if(s.phase==='unload'||s.phase==='pods')s.stock.forEach((q,id)=>{if(q!=='pod')this.tied.add(id);});this.packing.clear();this.loaded.clear();this.wagonJobs.clear();this.taken.clear();this.fronts.clear();this.hails.clear();this.going.clear();this.atDesk=this.plugging=null;this.target=this.aboardOf=this.mineNow=this.inPod=-1;this.gangs.forEach(g=>{g.runs=[];});this.round.clear();this.onto.clear();this.moves.stance.clear();this.you=null;this.move='';this.mineIn=0;this.slow=this.calling=false;this.sitDown();this.soft={throttle:0,steer:0};
  this.places();this.kit.forEach((k,id)=>this.put(k,this.rest0(id)));
  this.park();
  this.casesBack=s.spare==='returned'?1:0;this.spares.forEach((c,i)=>{const [x,z]=spareSpot(i);c.position.set(x,0,z);c.rotation.set(0,-PI/2,0);c.visible=variantOf(s)==='midnight-recovery';});if(s.spare==='returned')this.spares.forEach((c,i)=>{this.caseOn(c,i);c.visible=c.visible&&this.wagons[this.spareTruck].here;});
  this.crew.forEach((a,i)=>{const p=this.station(i);a.root.visible=true;this.verbs.place(a,p.x,p.z,p.yaw);this.scripts.set(a,i?this.hand1(a,i):this.mine());});
  // You start up in the lorry with your hands nearly on it, and a mate the same in the one beside.
  this.offs.forEach((id,n)=>{const [x,z]=lastOff(n);this.verbs.place(this.crew[n],x,z-GRIP,0);this.crew[n].root.position.y=levelAt(z)+LORRY.floor;});
 }
 private places(){queue(this.state).forEach((q,id)=>{this.slot[id]=q;});}
 /** Where a light rests, in the place it has in the block. */
 private rest0(id:number){const p=restAt(this.state,id),q=this.state.stock[id];return q==='staged'?{...p,x:unitX(this.lane(id)),z:frontZ(this.row(id))}:p;}
 /** Every lorry and what is in it, for a saved job or a new part of the night. */
 private park(){
  const s=this.state,v=variantOf(s),p=s.phase,home=p==='strike'||p==='pack'||p==='dispatch';this.wagonJobs.clear();this.gone.clear();for(const T of this.trips){for(const who of [T.riders,T.on,T.back,T.off])who.clear();T.wait=[null,null];T.rows=[0,0];T.shut=false;}this.offs=p==='unload'?stillOn(s).reverse():[];
  this.wagons.forEach((w,t)=>{const ids=truckIds(t,v),n=truckOrder(s).slice().reverse().indexOf(t),far=p==='unload'&&n<2;if(p==='pack'&&ids.every(i=>s.stock[i]==='packed'))this.gone.add(t);
   const here=far?this.offs.length>0:home&&!this.gone.has(t)&&!s.sent.includes(t);Object.assign(w,far?FAR[n]:nearBay(t),{here,away:0,ramp:here?1:0,door:here?1:0,lift:far?LORRY.floor:LORRY.low});
   for(const i of ids){const k=this.kit[i];if(s.stock[i]==='packed')this.stand(i,t);k.visible=here||s.stock[i]!=='packed';}});
  this.headStart();this.out=this.wagons.filter(w=>w.here&&w.ramp>=1);
 }
 /** In the next place there is on its lorry. */
 private stand(id:number,t:number){const T=this.trips[t],side=T.rows[0]>T.rows[1]?1:0,[x,z]=placeIn(this.wagons[t],T.rows[side]++*2+side);this.put(this.kit[id],{x,y:levelAt(z)+LORRY.floor,z,yaw:PI});}
 /** The first trucks home were loaded while the sky was still going. The saved job counts those lights as out of their pods; they are counted home with the rest. */
 private headStart(){
  const s=this.state,v=variantOf(s),ids=packOrder(s).slice(0,earlyHome(v)).filter(id=>s.stock[id]==='returned');if(s.phase!=='strike'||count(s,'returned')<earlyOut(v))return;
  for(const id of ids){this.packing.add(id);this.early.add(id);this.stand(id,truckOf(id,v));this.kit[id].visible=true;}
  /* A full one has gone back already. */TRUCKS.forEach(t=>{const all=truckIds(t,v);if(all.every(i=>this.early.has(i))){this.gone.add(t);Object.assign(this.wagons[t],{here:false,ramp:0,door:0});for(const i of all)this.kit[i].visible=false;}});
 }
 /** On a truck, counted yet or not. */
 aboardTruck(id:number){return this.stowed(id);}
 /** Where somebody with nothing to do stands. Both ends of the platform are watched: security at the player's end, the desk hand at the other when not pushing. */
 private station(n:number):Goal{
  const p=this.state.phase;if(n===SECURITY)return {x:DESK_SPOT.x,z:DESK_SPOT.z+1.7,yaw:-PI/2};if(n===LOOKOUT)return p==='pods'||p==='unload'?SUPER:{x:-10,z:EDGE-1.2,yaw:PI/2+.5};
  
  if(p==='pods'){const g=this.gangs.findIndex(g=>g.crew.includes(n));if(g>=0){const k=this.gangs[g].crew.indexOf(n);return k===2?{x:g?5.7:7.2,z:EDGE-1.05,yaw:0}:{x:this.gangs[g].at+(k?1.05:-1.1),z:WAIT_Z-1.35,yaw:0};}}
  return p==='ready'||p==='show'?watch(n):post(n);
 }
 private put(k:T.Object3D,p:{x:number;y:number;z:number;yaw:number}){k.rotation.order='YXZ';k.position.set(p.x,p.y,p.z);k.rotation.set(0,p.yaw,0);}
 /** Just inside the doors, behind the last lights. */
 private caseOn(c:T.Object3D,i:number){const w=this.wagons[this.spareTruck];c.position.set(w.x+(i-1)*.72,levelAt(w.tail)+LORRY.floor,w.tail-.6);c.rotation.set(0,0,0);}
 /** The last lorry to go. */
 get spareTruck(){return truckOrder(this.state).at(-1)!;}
 // ---- one step ----------------------------------------------------------------
 step(dt:number){
  this.time+=dt;this.verbs.tick(dt);this.solid=this.blocks();const down=this.hand.spray;this.pressed=down&&!this.wasDown;this.wasDown=down;this.out=this.wagons.filter(w=>w.here&&w.ramp>=1);const lifts=this.wagons.map(w=>w.lift);
  for(const [t,s] of [...this.wagonJobs])if(s.next(dt).done)this.wagonJobs.delete(t);
  this.turn+=CREEP/PITCH*dt;this.wheel();this.wagonsMove();
  for(const a of this.crew){
   const yaw=a.root.rotation.y;this.scripts.get(a)!.next(dt);if(this.loaded.has(a)||a===this.me&&this.you)continue;
   // Nobody spins round a corner: a quick step round is as fast as it goes.
   const by=Math.atan2(Math.sin(a.root.rotation.y-yaw),Math.cos(a.root.rotation.y-yaw));if(Math.abs(by)>TURN*dt)a.root.rotation.y=yaw+Math.sign(by)*TURN*dt;
  }
  this.passing.update(dt);this.bow(dt);
  this.seated();this.lifting=this.wagons.some((w,t)=>w.here&&w.ramp>=1&&Math.abs(w.lift-lifts[t])>1e-5);
 }
 private emit(e:ShiftEvent,id?:number){this.onEvent?.(e,id);}
 // ---- the wheel ---------------------------------------------------------------
 /** Where a pod's doorway is along the platform now, and the number on the pod. */
 door(p:number){return doorX(p,this.turn);}
 number(p:number){return this.label[p]+1;}
 /** The pod this light belongs in. */
 podOf(id:number){return this.label.indexOf(id);}
 /** The pod with the dead cue. */
 get dark(){return this.podOf(FAULT_POD);}
 private seated(){this.seat.forEach((id,p)=>{if(id===null||this.held.has(id))return;const q=podAt(p,this.turn),k=this.kit[id];k.visible=true;k.position.set(q.x+POD.side,q.y,STAND_Z);k.rotation.set(0,0,0);});}
 /** Lights in their pods for a saved job, and the next pod with something to do just coming along. */
 private sitDown(){
  const s=this.state,ids=this.label.map((_,i)=>i),inside=ids.filter(id=>s.stock[id]==='pod'),out=ids.filter(id=>s.stock[id]!=='pod'),strike=s.phase==='strike';
  (strike?[...out,...inside]:[...inside,...out]).forEach((id,p)=>{this.label[p]=id;this.seat[p]=s.stock[id]==='pod'?id:null;});
  this.turn=(strike?out.length:s.phase==='pods'||s.phase==='unload'?inside.length:0)-(13+/* Time to bring the last two up the path. */(s.phase==='unload'?CREEP*42:0))/PITCH;if(s.phase==='show')this.bringRound();
 }
 /** The dark one is a little way off, and on its way. Only the numbers change, and only while nobody can see them. */
 private bringRound(){let best=0,far=99;for(let p=0;p<POD_COUNT;p++){const d=this.door(p)-(OPEN.from+CREEP*20);if(d>=0&&d<far){far=d;best=p;}}const was=[...this.label],by=this.podOf(FAULT_POD)-best;was.forEach((_,p)=>{this.label[p]=was[(p+by+POD_COUNT)%POD_COUNT];});this.seat.forEach((id,p)=>{if(id!==null)this.seat[p]=this.label[p];});}
 /** One turn of the wheel does them all, in the order of their numbers. A pod that got right by comes along again next,
  * not a whole turn later: it changes places with one out of sight before either comes back into sight. */
 private wheel(){
  const s=this.state;if(s.phase==='show'&&faultPod(s)!==null&&this.time-this.cheerAt>6&&this.door(this.dark)<-3.5&&!this.taken.has(this.dark)){this.bringRound();this.emit('round');}
  if(!['unload','pods','strike'].includes(s.phase))return;const todo=(p:number)=>(this.seat[p]===null)===(s.phase!=='strike');
  if(s.phase==='unload'){/* The first one is on its way, and there is time to bring the last two up the path. */const first=this.seat.flatMap((_,p)=>todo(p)?[p]:[]).sort((a,b)=>this.label[a]-this.label[b])[0];if(first===undefined||this.door(first)>0)return;}
  const round=POD_COUNT*PITCH,pods=this.seat.map((_,p)=>p).filter(p=>Math.abs(this.door(p))>SIGHT&&!this.taken.has(p)&&!this.seen?.(p)).sort((a,b)=>(this.door(a)+round)%round-(this.door(b)+round)%round);
  const next=[...pods.filter(todo).sort((a,b)=>this.label[a]-this.label[b]),...pods.filter(p=>!todo(p))].map(p=>[this.label[p],this.seat[p]] as const);pods.forEach((p,i)=>{[this.label[p],this.seat[p]]=next[i];});
 }
 /** A pod at `x`, or just about to be, that nobody else is on: with its light in, or without. */
 private along(x:number,full:boolean,early=.4):number{return this.seat.findIndex((id,p)=>{const d=this.door(p)-x;return d>-.06&&d<early&&(id!==null)===full&&!this.taken.has(p)&&isOpen(this.door(p));});}
 /** The one the player can still get to in good time. */
 private nextFor(b:{x:number;z:number},full:boolean,was:number):number{
  const ok=(p:number,slack:number)=>{const x=this.door(p);return (this.seat[p]!==null)===full&&(!this.taken.has(p)||this.taken.get(p)===this.me)&&x>OURS-slack&&x<30&&x-CREEP*(Math.hypot(x-b.x,WAIT_Z-b.z)-1)/(full?PACE.walk:PACE.push)>OURS+.4-slack;};
  if(was>=0&&ok(was,.8))return was;return this.seat.map((_,p)=>p).filter(p=>ok(p,0)).sort((a,c)=>this.door(a)-this.door(c))[0]??-1;
 }
 /** Run something while standing in a pod: the pod carries them all along. */
 private *aboard(p:number,s:Script,...riders:{position:T.Vector3}[]):Script{let was=this.door(p),r=s.next(0);while(!r.done){const dt=yield,x=this.door(p);for(const o of riders)o.position.x+=x-was;was=x;r=s.next(dt);}}
 /** Nobody steps out on to somebody waiting at the edge: ride along until the doorway is past them. */
 private *stepOut(p:number,a:Actor,/** Seconds until they are at the edge. */walk=2):Script{
  const clear=()=>{const x=this.door(p)-CREEP*walk;return x<OPEN.to+1.6||!this.all.some(o=>{const q=o.root.position;return o!==a&&q.y<.1&&q.z>EDGE-2&&q.z<EDGE+.2&&Math.abs(q.x-x)<.66;})&&!this.kit.some((k,i)=>this.held.has(i)&&k.position.z>EDGE-2.2&&k.position.z<EDGE+.3&&Math.abs(k.position.x-x)<.78);};
  yield* this.aboard(p,this.until(a,clear),a.root);
 }
 /** On foot over a doorstep, in or out. Points are measured from the middle of the doorway, which is moving. */
 private *through(p:number,a:Actor,points:readonly Point[],yaw:number|null=null,speed:number=PACE.walk,each?:()=>void):Script{
  const q=a.root.position,step=each??(()=>this.verbs.step(a)),off=Math.atan2(points[0][0]-(q.x-this.door(p)),points[0][1]-q.z);if(Math.abs(spin(a.root.rotation.y,off,1)-a.root.rotation.y)>1.2&&near([q.x-this.door(p),q.z],points[0])>.3)yield* this.aboard(p,this.moves.turn(a,off,step),a.root);
  const track=new Track([[q.x-this.door(p),q.z],...points]);let d=0,held=0;
  while(d<track.length){const dt=yield;{/* One at a time through a doorway. */const n=track.at(d+.3),x=this.door(p)+n.x;if(held<4&&this.all.some(o=>o!==a&&o.root.position.z>EDGE-1&&Math.hypot(o.root.position.x-x,o.root.position.z-n.z)<.46)){held+=dt;q.x=this.door(p)+track.at(d).x;step();continue;}}d=Math.min(track.length,d+dt*speed*Math.min(1,.35+(track.length-d)*1.6));const n=track.at(d);q.set(this.door(p)+n.x,0,n.z);a.root.rotation.y=spin(a.root.rotation.y,n.yaw,Math.min(1,dt*9));step();}
  if(yaw!==null)yield* this.aboard(p,this.moves.turn(a,yaw,step),a.root);
 }
 /** The lorries leave when they are empty, and again when they are waved off. */
 private wagonsMove(){
  const s=this.state;TRUCKS.forEach(t=>{const w=this.wagons[t];if(this.wagonJobs.has(t)||!w.here||this.onLift(t))return;
   if(['unload','pods','ready'].includes(s.phase)?!stillOn(s).some(id=>!this.done.has(id)):(s.phase==='dispatch'||s.phase==='complete')&&s.sent.includes(t))this.wagonJobs.set(t,this.drive(t));});
 }
 private onLift(t:number){const w=this.wagons[t],near=(p:T.Vector3)=>Math.abs(p.x-w.x)<1.6&&p.z<w.tail+LORRY.plate+LORRY.lip+.5&&p.z>w.tail-LORRY.body;return this.crew.some(a=>near(a.root.position))||[...this.held.keys()].some(id=>near(this.kit[id].position));}
 /** Plate up, folded, doors shut, and away. */
 private *drive(t:number):Script{
  const w=this.wagons[t],load=[...truckIds(t,variantOf(this.state)).filter(i=>this.state.stock[i]==='packed').map(i=>this.kit[i]),...(this.state.spare==='returned'&&t===this.spareTruck?this.spares:[])],z=load.map(k=>k.position.z),from=w.lift;
  this.emit('ramp',t);yield* tween(Math.abs(LORRY.floor-from)/LORRY.speed*.6+.01,u=>{w.lift=lerp(from,LORRY.floor,u);});yield* tween(.9,u=>{w.door=1-u;});yield* tween(.8,u=>{w.ramp=1-u;});this.emit('truck-out',t);yield* tween(4.6,u=>{w.away=46*u*u;load.forEach((k,i)=>{k.position.z=z[i]-w.away;});},false);w.here=false;for(const k of load)k.visible=false;
 }
 // ---- the saved job moves on ---------------------------------------------------
 /** A light is down where it belongs. It is counted as soon as the job can count it. */
 private land(id:number,byHand:boolean){if(this.state.phase==='strike'&&this.packing.has(id)){this.early.add(id);if(byHand)this.hands.add(id);this.emit('landed',id);return;}this.done.add(id);if(byHand)this.hands.add(id);this.emit('landed',id);for(const i of order(this.state)){if(!this.done.has(i))continue;const s=this.state,next=moveNye(s,i,destination(s,i),!this.hands.has(i));if(next.mistakes!==s.mistakes)continue;this.done.delete(i);this.hands.delete(i);this.to(next);}}
 private readonly hands=new Set<number>();
 /** On a truck already while the last ones are still coming out of the pods. Counted when the job gets to packing. */
 private readonly early=new Set<number>();private readonly packing=new Set<number>();
 private stowed(id:number){return this.state.stock[id]==='packed'||this.early.has(id)||this.state.phase==='pack'&&this.done.has(id);}
 private to(next:NyeState){const was=this.state.phase;this.state=next;if(was!==next.phase){this.claimed.clear();this.emit('phase');}this.onChange?.();/* Nobody waves off a lorry that went before the last lights were out. */if(was!==next.phase&&next.phase==='dispatch')while(this.state.phase==='dispatch'&&this.gone.has(nextTruck(this.state)))this.to(advanceNye(this.state));if(was!==next.phase&&next.phase==='pack'&&this.early.size){const [first,...rest]=this.early;this.early.clear();for(const i of rest)this.done.add(i);this.land(first,false);}}
 /** The show is over: everybody back to work. */
 endShow(){if(this.state.phase!=='show'||faultPod(this.state)!==null)return;this.to(lateStart(advanceNye(this.state)));this.places();this.sitDown();this.kit.forEach((k,id)=>{if(this.state.stock[id]==='returned')this.put(k,restAt(this.state,id));});this.park();}
 lightUp(){if(this.state.phase!=='ready')return;this.cheerAt=this.time;this.bringRound();this.to(advanceNye(this.state));}
 // ---- getting about -------------------------------------------------------------
 blocks():Block[]{const out:Block[]=[...FURNITURE,...FRONT];TRUCKS.forEach(t=>{const w=this.wagons[t];if(w.here)out.push(truckBlock(w),plateBlock(w));});return out;}
 private solids():PedestrianSolid[]{
  const out=this.blocks().map((b,i)=>({id:'b'+i,x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,halfX:(b.x1-b.x0)/2,halfZ:(b.z1-b.z0)/2,yaw:0}));
  this.kit.forEach((k,id)=>{const h=this.held.get(id);if(!k.visible||this.up(k)>.02||h&&this.moving(id))return;out.push({id:'u'+id,x:k.position.x,z:k.position.z,halfX:UNIT.w/2,halfZ:UNIT.l/2,yaw:k.rotation.y});});
  this.spares.forEach((c,i)=>{if(c.visible&&this.up(c)<.02)out.push({id:'c'+i,x:c.position.x,z:c.position.z,halfX:.3,halfZ:.3,yaw:0});});
  for(const n of [LOOKOUT,SECURITY]){const o=this.all[n],p=o.root.position,at=this.station(n);if(near([p.x,p.z],[at.x,at.z])>.1)continue;out.push({id:'op'+p.x,x:p.x,z:p.z,halfX:.2,halfZ:.2,yaw:0});}return out;
 }
 private speeds=new Map<number,{x:number;z:number;at:number}>();
 /** Rolling now, or only being held? */
 private moving(id:number){const k=this.kit[id].position,s=this.speeds.get(id);if(!s||Math.hypot(k.x-s.x,k.z-s.z)>.04){this.speeds.set(id,{x:k.x,z:k.z,at:this.time});return true;}return this.time-s.at<.35;}
 /** On foot, round everything that stands still. */
 private way(a:Actor,to:Point):Point[]{
  // By the walkway: to one side of it, so there is room for a light coming the other way.
  const {x,z}=a.root.position,up=to[1]>WALK.top+.1&&z<WALK.top-.1,down=to[1]<WALK.foot-.1&&z>WALK.foot+.1;if(!up&&!down)return this.path(a,to);
  const side=up?1.3:-1.3,ends:Point[]=[[side,WALK.foot-.45],[side*.92,WALK.top+.6]];if(down)ends.reverse();const on=up?z>WALK.foot-.5:z<WALK.top+.5,first=on?ends[1]:ends[0];return [...this.path(a,first),...(on?[]:[ends[1]]),to];
 }
 private path(a:Actor,to:Point):Point[]{
  const p=a.root.position,from={x:p.x,z:p.z},goal={x:to[0],z:to[1]};if(near([p.x,p.z],to)<.05)return [];const all=this.solids();
  // Too close to something to set off: first a step clear of it.
  const step=(r:number):Point|null=>{let q=from;for(let n=0;n<3;n++){const b=all.find(b=>{const dx=q.x-b.x,dz=q.z-b.z,c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);return Math.abs(dx*c-dz*s)<b.halfX+r&&Math.abs(dx*s+dz*c)<b.halfZ+r;});if(!b)return n?[q.x,q.z]:null;const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0),dx=q.x-b.x,dz=q.z-b.z;let u=dx*c-dz*s,v=dx*s+dz*c;const gu=b.halfX+r+.03-Math.abs(u),gv=b.halfZ+r+.03-Math.abs(v);if(gu<gv)u+=Math.sign(u||1)*gu;else v+=Math.sign(v||1)*gv;q={x:b.x+u*c+v*s,z:b.z-u*s+v*c};}return null;};
  for(const r of [.27,.21]){const out=step(r);if(!out||near(out,[p.x,p.z])>.7)continue;const route=pedestrianRoute({x:out[0],z:out[1]},goal,all,r);if(route)return [out,...route.slice(1).map(q=>[q.x,q.z] as Point)];}
  // In between two lights in the line it is a squeeze: what you stand right up against counts as that much smaller, never as gone.
  const slim=(b:PedestrianSolid,r:number)=>{let {halfX,halfZ}=b;for(const q of [from,goal]){const dx=q.x-b.x,dz=q.z-b.z,c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),u=Math.abs(dx*c-dz*n),v=Math.abs(dx*n+dz*c);if(u<halfX+r&&v<halfZ+r){if(halfX+r-u<halfZ+r-v)halfX=Math.max(.02,u-r-.04);else halfZ=Math.max(.02,v-r-.04);}}return {...b,halfX,halfZ};};
  const hit=(q:{x:number;z:number},b:PedestrianSolid)=>{const dx=q.x-b.x,dz=q.z-b.z,c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0);return Math.abs(dx*c-dz*n)<b.halfX+.12&&Math.abs(dx*n+dz*c)<b.halfZ+.12;};
  for(const [r,how] of [[.27,0],[.21,0],[.12,1],[.12,2]]){const free=how===1?all.map(b=>slim(b,r)):how?all.filter(b=>!hit(from,b)&&!hit(goal,b)):all,route=pedestrianRoute(from,goal,free,r);if(route)return route.slice(1).map(q=>[q.x,q.z] as Point);}
  this.lost++;return [to];
 }
 /** Turn to face the way you are going, then go. */
 private *step1(a:Actor,corners:readonly Point[],face:number|null=null,speed:number=PACE.walk,each?:()=>void):Script{
  const p=a.root.position,to=corners.find(c=>near(c,[p.x,p.z])>.12);if(to){const yaw=Math.atan2(to[0]-p.x,to[1]-p.z),off=Math.abs(Math.atan2(Math.sin(yaw-a.root.rotation.y),Math.cos(yaw-a.root.rotation.y)));if(off>.7)yield* this.moves.turn(a,yaw,each??(()=>this.verbs.step(a)));}
  yield* this.moves.walk(a,corners,null,speed,each);if(face!==null)yield* this.moves.turn(a,face,each??(()=>this.verbs.step(a)));
 }
 /** A light rolling across just in front of somebody on foot. */
 private lightAhead(a:Actor){const p=a.root.position,y=a.root.rotation.y,f=[Math.sin(y),Math.cos(y)];for(const [id,h] of this.held){if(h.actor===a||!this.moving(id))continue;const k=this.kit[id].position,x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<(p.z<AISLE+.1?2.2:1.6)&&Math.abs(k.y-p.y)<.3&&x*f[0]+z*f[1]>-.15)return true;/* And whoever is behind it. */const q=h.actor.root.position,u=q.x-p.x,w=q.z-p.z;if(p.z<WALK.top&&Math.hypot(u,w)<1.25&&Math.abs(q.y-p.y)<.3&&u*f[0]+w*f[1]>.2)return true;}return false;}
 /** Walking on to a light that has stopped since they set off: look again. */
 private lightUnder(a:Actor,to:Point){const p=a.root.position,y=a.root.rotation.y;for(const [id,o] of this.kit.entries()){if(!o.visible||this.held.get(id)?.actor===a)continue;const k=o.position;if(!this.held.has(id)){const dx=p.x+Math.sin(y)*.3-k.x,dz=p.z+Math.cos(y)*.3-k.z,c=Math.cos(o.rotation.y),n=Math.sin(o.rotation.y);if(Math.abs(k.y-p.y)<.3&&near(this.moves.behind(o,HOLD),to)>.15&&Math.abs(dx*c-dz*n)<UNIT.w/2&&Math.abs(dx*n+dz*c)<UNIT.l/2)return true;continue;}const x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<.6&&Math.abs(k.y-p.y)<.3&&x*Math.sin(y)+z*Math.cos(y)>.2)return true;}return false;}
 private *nav(a:Actor,to:Point,face:number|null=null,speed:number=PACE.walk):Script{
  // Looked at again as they go: what stood in the way may have moved, and something else may stand there now.
  for(let tries=0;tries<400&&near([a.root.position.x,a.root.position.z],to)>.06;tries++){const p=a.root.position,x=p.x,z=p.z;let t=0;while(this.lightAhead(a)&&t<2.5){t+=yield;this.verbs.step(a);}
   const cut=yield* unless(this.step1(a,this.way(a,to),null,speed),()=>Math.hypot(p.x-x,p.z-z)>2.8&&near([p.x,p.z],to)>1.2||t<2.5&&this.lightAhead(a)||Math.hypot(p.x-x,p.z-z)>.1&&this.lightUnder(a,to));if(!cut)break;if(Math.hypot(p.x-x,p.z-z)<.3){let r=.35;while(r>0){r-=yield;this.verbs.step(a);}}}
  if(face!==null)yield* this.moves.turn(a,face);
 }
 private *until(a:Actor,ok:()=>boolean,pose=()=>this.verbs.step(a)):Script{while(!ok()){yield;pose();}}
 /** Something with wheels in front that set off earlier, or somebody on foot just ahead of the nose. */
 private blocked(id:number,a:Actor,backwards=false):boolean{
  const k=this.kit[id].position,mine=this.held.get(id)!.turn,p=a.root.position,way=backwards?-1:1,l=Math.hypot(k.x-p.x,k.z-p.z)||1,dx=(k.x-p.x)/l*way,dz=(k.z-p.z)/l*way,wait=this.paused.get(a)??0;
  for(const [o,h] of this.held){if(o===id||h.turn>mine&&(h.actor!==this.me||this.auto))continue;/* Still waiting at the edge for this one to go. */if(this.going.has(id)&&!this.going.has(o)&&this.kit[o].position.z>3.5)continue;const q=this.kit[o].position,x=q.x-k.x,z=q.z-k.z,d=Math.hypot(x,z);if(d<1.75&&!(this.up(this.kit[o])>.05&&this.up(this.kit[id])<.02)&&x*dx+z*dz>-.35*d&&(this.moving(o)||/* Standing still and well to one side: room to go by. */Math.abs(x*dz-z*dx)<.93&&x*dx+z*dz>.45*d))return true;}
  /* Still in the block, and somebody before you has to come across your way to the edge: let them by first. */
  if(!backwards&&k.z<.2&&this.state.phase==='pods'){const at=(i:number)=>this.gangs.find(g=>g.runs.at(-1)?.id===i)?.at,to=at(id);for(const [o,h] of this.held){const q=this.kit[o].position,there=at(o);if(o!==id&&to!==undefined&&there!==undefined&&h.turn<mine&&h.actor!==this.me&&q.z<WAIT_Z-.9&&(q.x-k.x)*(there-to)<-.2)return true;}}
  // Going backwards it is your own back that gets there first.
  const n=backwards?p:k;
  if(wait<5)for(const o of this.all){if(o===a||!o.root.visible)continue;const q=o.root.position,x=q.x-n.x,z=q.z-n.z,f=x*dx+z*dz,side=Math.abs(x*dz-z*dx);if(Math.abs(q.y-p.y)<.3&&f>-.1&&f<(backwards?.85:1.05)&&side<.62){this.paused.set(a,wait+1/40);return true;}}
  this.paused.set(a,Math.max(0,wait-1/80));return false;
 }
 private *hold(a:Actor,id:number):Script{const [x,z]=this.moves.behind(this.kit[id],HOLD),p=a.root.position,to=this.kit[id].rotation.y;if(Math.abs(Math.atan2(Math.sin(to-a.root.rotation.y),Math.cos(to-a.root.rotation.y)))>.4)yield* this.moves.turn(a,to);const from=p.clone(),yaw=a.root.rotation.y,y=this.ground(x,z);if(Math.hypot(p.x-x,p.z-z)>.02)yield* tween(.2,u=>{p.set(lerp(from.x,x,u),lerp(from.y,y,u),lerp(from.z,z,u));a.root.rotation.y=spin(yaw,to,u);this.verbs.step(a);});this.loaded.add(a);this.held.set(id,{actor:a,turn:this.tickets++});this.emit('grab',id);yield* this.moves.takeHold(a,this.kit[id],HOLD);}
 private *drop(a:Actor,id:number):Script{yield* this.moves.letGo(a,this.kit[id],HOLD);this.loaded.delete(a);this.held.delete(id);this.going.delete(id);}
 /** Foot on the brake: hands stay on the bar while one foot goes down on it. */
 private *brake(a:Actor,id:number):Script{const k=this.kit[id];this.emit('brake',id);yield* tween(.4,()=>this.moves.still(a,k,HOLD));}
 private roll(a:Actor,id:number,route:readonly Point[],speed:number,backwards=false,stop=true){return this.moves.roll(a,this.kit[id],HOLD,route,speed,backwards,stop,()=>this.blocked(id,a,backwards));}
 private swing(a:Actor,id:number,yaw:number){return this.moves.swing(a,this.kit[id],HOLD,yaw);}
 // ---- a light, off the truck to the line ------------------------------------------
 private lane(id:number){return laneOf(this.slot[id]);}
 private row(id:number){return groupOf(this.slot[id]);}
 /** The one ahead of it in its line, or -1. */
 private ahead(id:number){const b=beforeOf(this.slot[id]);return b<0?-1:this.slot.indexOf(b);}
 /** Which place in the block is whose. In the order of the pods, unless one got by and comes home late. */
 private readonly slot:number[]=Array.from({length:POD_COUNT},(_,i)=>i);
 /** The one that goes in behind it is not down yet: this one has that place, and that one has this. */
 private place1(id:number){if(this.laneOpen(id))return;const q=this.slot.findIndex((_,i)=>i!==id&&this.state.stock[i]==='pod'&&!this.claimed.has(i)&&!this.done.has(i)&&this.laneOpen(i));if(q>=0)[this.slot[id],this.slot[q]]=[this.slot[q],this.slot[id]];}
 private slotFree(id:number){const g=this.row(id);if(!g)return true;const before=this.ahead(id);return this.state.stock[before]!=='truck'&&!this.held.has(before)||this.done.has(before)&&!this.held.has(before);}
 private *unload(a:Actor,id:number):Script{
  const n=this.offs.indexOf(id),t=truckOrder(this.state).at(-1-n)!,w=this.wagons[t],k=this.kit[id],still=()=>this.moves.still(a,k,HOLD),sx=unitX(this.lane(id)),foot=w.tail+LORRY.plate+LORRY.lip;
  if(a===this.me)yield* this.reach(a,id);else yield* this.hold(a,id);
  yield* this.along1(a,id,t,{x:w.x,z:w.tail+PLATE.out,yaw:0},'THE LIFT','BRAKE ON');yield* this.brake(a,id);
  yield* this.liftTo(a,t,LORRY.low,still,'LET IT DOWN');yield* this.press(a,id,'BRAKE OFF');
  // One behind the other up the path, a few metres apart: the player in front, unless they are not coming.
  if(a!==this.me){let t0=0;const front=()=>{const o=this.offs[0],q=this.kit[o]?.position;return !q||this.state.stock[o]!=='truck'||q.z-k.position.z>BEHIND;};yield* this.until(a,()=>(t0+=1/40)>14||front(),still);}
  const byHand=yield* this.push(a,id,[[w.x,foot+1.4],[0,WALK.foot-.7],[0,WALK.top+.3],[sx,WALK.top+1.3],[sx,frontZ(this.row(id))]],0,PACE.push,'THE BLOCK',()=>this.slotFree(id));yield* this.drop(a,id);this.land(id,byHand);
 }
 /** Rolled along inside a lorry or on its plate. True if the player did it. */
 private *along1(a:Actor,id:number,t:number,at:Goal,to:string,verb:Verb):Generator<void,boolean,number>{
  const k=this.kit[id],w=this.wagons[t],from=k.position.z;
  if(a===this.me&&!this.auto){
   const h=this.hands1('push',podLabel(id),to,at,[[at.x,at.z]],k);h.verb=verb;h.gait={...h.gait,forward:1.05};const side=LORRY.hx-UNIT.w/2-.06;h.box={x0:w.x-side,x1:w.x+side,z0:Math.min(from,at.z)-.06,z1:Math.max(from,at.z)+.06};this.you=h;this.emit('yours');let on=0;
   while(!this.auto){const dt=yield;this.handle(h,dt);const b=h.body;k.position.set(b.x,k.position.y,b.z);k.rotation.y=b.yaw;this.moves.still(a,k,HOLD);h.ready=!!verb&&h.fit.on;on=h.fit.on&&Math.abs(b.speed)<.6?on+dt:0;if(verb?h.ready&&this.pressed:on>.15)break;}
   this.you=null;if(!this.auto){const x=k.position.x,z=k.position.z,yaw=k.rotation.y;yield* tween(.25,u=>{k.position.x=lerp(x,at.x,u);k.position.z=lerp(z,at.z,u);k.rotation.y=spin(yaw,at.yaw,u);this.moves.still(a,k,HOLD);});return true;}
  }
  yield* this.moves.roll(a,k,HOLD,[[at.x,at.z]],PACE.push*.85);yield* this.swing(a,id,at.yaw);return false;
 }
 /** The plate up or down with somebody on it. The player holds the button all the way; let go and it stops. */
 private *liftTo(a:Actor,t:number,to:number,pose:()=>void,verb:Verb=''):Script{
  const w=this.wagons[t],from=w.lift,far=()=>Math.abs(w.lift-to);let v=0;const go=(dt:number,on:boolean)=>{v+=clamp((on?LORRY.speed:0)-v,-dt*2,dt*1.2);const most=Math.min(v,.06+far()*3)*dt;w.lift+=clamp(to-w.lift,-most,most);if(far()<.002)w.lift=to;a.root.position.y=this.ground(a.root.position.x,a.root.position.z);pose();};
  if(verb&&a===this.me&&!this.auto){const h=this.hands1('signal','LIFT','',{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y},[]);h.verb=verb;h.ready=h.hold=true;this.you=h;this.emit('yours');while(!this.auto&&far()>0){const dt=yield;go(dt,this.hand.spray);h.press=1-far()/Math.abs(from-to);}this.you=null;}
  while(far()>0)go(yield,true);
 }
 /** One press, with a light in hand. */
 private *press(a:Actor,id:number,verb:Verb):Script{
  const k=this.kit[id];if(a===this.me&&!this.auto){const h=this.hands1('signal',podLabel(id),'',{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y},[]);h.verb=verb;h.ready=true;this.you=h;this.emit('yours');do{yield;this.moves.still(a,k,HOLD);}while(!this.auto&&!this.pressed);this.you=null;}
  yield* this.brake(a,id);
 }
 // ---- the line to a pod --------------------------------------------------------------
 private *reach(a:Actor,id:number,over?:()=>boolean):Script{yield* this.onFoot(a,()=>this.moves.behind(this.kit[id],HOLD),()=>this.kit[id].rotation.y,'LIGHT '+podLabel(id),'TAKE HOLD',undefined,undefined,undefined,over);if(!over?.())yield* this.hold(a,id);}
 /** On the way out: where this person stands for the next pod. */
 private place(a:Actor):number{const n=this.crew.indexOf(a);return n?PLACES[n-1]:OURS+.4;}
 /** Seconds for somebody to get to this light, take hold and have it at `x` by the edge. */
 private toEdge(a:Actor,id:number,x:number,slower=1):number{const k=this.kit[id].position,p=a.root.position,[bx,bz]=this.moves.behind(this.kit[id],HOLD),held=this.holder(id)===a,far=Math.hypot(k.x-x,k.z-WAIT_Z);return ((held?0:Math.hypot(p.x-bx,p.z-bz)/PACE.walk+.7)+far/PACE.push+(far>1.2?2.6:.8))*slower;}
 // ---- two gangs of three, pod and pod about ----------------------------------------------
 private readonly gangs:[Gang,Gang]=[{crew:[0,1,4],at:GANGS[0],last:LAST_IN[0],runs:[]},{crew:[2,3,5],at:GANGS[1],last:LAST_IN[1],runs:[]}];
 private readonly round=new Map<Actor,number>();/** Hands on a light that somebody else has hold of. */private readonly onto=new Map<Actor,number>();
 /** What this person's gang does next, or null while there is nothing. */
 private runFor(a:Actor):Run|null{
  const n=this.crew.indexOf(a),g=this.gangs.find(g=>g.crew.includes(n));if(!g||this.state.phase!=='pods')return null;const i=this.round.get(a)??0;if(g.runs[i])return g.runs[i];
  const was=g.runs.at(-1);if(was&&was.stage<3)return null;const id=this.pick(g);if(id<0)return null;this.claimed.add(id);
  const lead=this.crew[g.crew[0]],mate=this.crew[g.crew[1]],r:Run={id,gang:g,lead,mate,/* The mate has the next one at the edge by the time the others are out. The very first the player brings up. */fetch:lead===this.me&&!g.runs.length?lead:mate,stage:0,pair:false};g.runs.push(r);if(lead===this.me&&g.runs.length===1)this.plan();return r;
 }
 /** The next light for a gang, in the order the pods come round: one whose own pod can still be met. The last one is the player's. */
 private pick(g:Gang):number{
  const s=this.state,free=s.stock.flatMap((q,id)=>q==='staged'&&!this.claimed.has(id)&&!this.done.has(id)?[id]:[]),[ours,theirs]=this.gangs,a=this.crew[g.crew[1]];
  if(!ours.runs.length&&!theirs.runs.length&&(free.length%2?g===theirs:g===ours))return -1;
  const out=(id:number)=>{const b=this.ahead(id);return b<0||s.stock[b]!=='staged'||this.done.has(b)||this.held.has(b)&&this.kit[b].position.z>frontZ(this.row(b))+1.3;};
  const first=free.filter(id=>{const x=this.door(this.podOf(id));return out(id)&&x-CREEP*this.toEdge(a,id,g.at,1.15)>g.last;}).sort((p,q)=>this.door(this.podOf(p))-this.door(this.podOf(q)));
  if(!first.length)return -1;return g===theirs&&free.length===1&&!this.auto&&ours.runs.length&&ours.runs.at(-1)!.stage>=2?-1:first[0];
 }
 /** Which straps are left for the player, while their first pod is still a good way off: the light next to their own, and then their own. */
 private plan(){const s=this.state,free=s.stock.flatMap((q,id)=>q==='staged'?[id]:[]).sort((p,q)=>this.door(this.podOf(p))-this.door(this.podOf(q))),n=free.indexOf(this.gangs[0].runs[0].id);this.knots=[free[n+1],free[n]].filter(id=>id!==undefined&&this.tied.has(id));}
 /** Nobody is looking: the crew have had the straps off this one. */
 untie(id:number){if(!this.knots.includes(id)&&this.state.stock[id]!=='truck'&&this.kit[id].position.z>WALK.top&&!this.held.has(id))this.tied.delete(id);}
 /** At the front of the block, bent over it: two straps, the button held down for each. Dropped if the pod gets near. */
 private *straps(a:Actor,r:Run):Script{
  const id=this.knots[0],k=this.kit[id],spare=()=>(this.door(this.podOf(r.id))-r.gang.at)/CREEP;if(id===undefined)return;if(this.auto){this.knots=[];return;}/* Their own still has to be pushed up. */const need=id===r.id?14:24;
  const free=()=>this.tied.has(id)&&this.state.stock[id]==='staged'&&!this.held.has(id)&&(this.ahead(id)<0||this.state.stock[this.ahead(id)]!=='staged'||this.held.has(this.ahead(id))),stop=()=>this.auto||!free()||spare()<need-3;this.knots.shift();if(!free()||spare()<need+9)return;
  yield* this.onFoot(a,()=>[k.position.x,k.position.z+UNIT.l/2+STRAP.stand],()=>PI,'THE STRAPS','STRAPS OFF',undefined,[],undefined,stop);if(stop())return;
  this.loaded.add(a);let down=0,side=1;const pose=(pull:number)=>{this.undoing={id,side,low:pull};this.moves.strap(a,k,side,pull,down,down);};pose(0);yield* tween(.45,u=>{down=u;pose(0);});
  for(const next of [1,-1]){
   if(next!==side)yield* tween(.4,u=>{side=lerp(1,-1,u);pose(1-u);});side=next;
   const h=this.hands1('signal','STRAP','',{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y},[]);h.verb='STRAPS OFF';h.ready=h.hold=true;this.you=h;this.emit('yours');let clicks=0;
   while(!stop()&&h.press<1){const dt=yield;if(this.hand.spray)h.press=Math.min(1,h.press+dt/STRAP.each);if(h.press*4>clicks){clicks++;this.emit('ratchet',id);}pose(h.press);}
   this.you=null;if(stop())break;this.emit('strap',id);
  }
  this.tied.delete(id);yield* tween(.4,u=>{down=1-u;pose(1);});this.undoing=null;this.loaded.delete(a);
 }
 private *gangWork(a:Actor,r:Run):Script{this.round.set(a,(this.round.get(a)??0)+1);const n=this.crew.indexOf(a);if(n===r.gang.crew[2])yield* this.drawIn(a,r);else if(a===r.mate)yield* this.alongside(a,r);else yield* this.lead(a,r);}
 /** Bent down or upright, side by side or alone, a little at a time: nobody's back jerks. */
 private bow(dt:number){
  const s=this.moves.stance;for(const g of this.gangs)for(const r of g.runs.slice(-2))for(const a of [r.lead,r.mate]){
   if(!a||!(this.holder(r.id)===a||this.onto.get(a)===r.id))continue;const q=s.get(a)??{side:0,low:0},z=this.kit[r.id].position.z,p=this.podOf(r.id),near=Math.abs(this.door(p)-this.kit[r.id].position.x)<.5,down=r.stage<3&&(z>WAIT_Z+.12||near&&z>WAIT_Z-.3)&&z<SILL+1.25?1:0,side=r.pair?a===r.mate?BESIDE:-BESIDE:a===r.mate&&r.stage>=1&&r.lead?BESIDE:0;
   q.low+=clamp(down-q.low,-dt*1.05,dt*1.05*Math.min(1,1.45-q.low));q.side+=clamp(side-q.side,-dt*.7,dt*.7);s.set(a,q);}
  for(const [a,q] of s)if(!this.loaded.has(a)&&(q.low||q.side))s.delete(a);
 }
 /** The next pod is getting away from the player. With it in hand the crew finish that push for them, just in time. Still in the block: a mate goes for it. */
 private late(id:number):boolean{
  const x=this.door(this.podOf(id)),mine=this.holder(id)===this.me,g=this.gangs[0],to=g.last+.6;if(!mine)return Math.abs(x)<SIGHT&&x-CREEP*(this.toEdge(g.runs.at(-1)!.mate,id,g.at,1.1)+5)<g.last+.4&&x-CREEP*(this.toEdge(this.me,id,g.at)+4)<to;
  /* Or its doorway has gone right past in front of a light that is standing still. */const k=this.kit[id].position;return Math.abs(x)<SIGHT&&this.aboardOf<0&&(x-CREEP*(this.toEdge(this.me,id,clamp(x,to,g.at))-.8)<to||x<k.x-.75&&k.z>WAIT_Z-.8&&(this.you?.body.speed??0)<.15);
 }
 /** Behind it, to one side of the middle. */
 private behindTo(id:number,side:number,a?:Actor):Point{const k=this.kit[id],[x,z]=this.moves.behind(k,HOLD),y=k.rotation.y,near=(a?this.moves.nearer(a):PAIR.closer)*Math.min(1,Math.abs(side)/PAIR.side);return [x+Math.cos(y)*side+Math.sin(y)*near,z-Math.sin(y)*side+Math.cos(y)*near];}
 /** The one whose push it is: up to the edge with it, or on to it there, over into the pod and right through to the far end. */
 private *lead(a:Actor,r:Run):Script{
  const id=r.id,k=this.kit[id],mine=a===this.me;if(mine)this.mineNow=id;
  if(r.fetch===a){if(mine)while(this.knots.length)yield* this.straps(a,r);yield* this.reach(a,id,()=>!this.auto&&this.late(id));if(this.holder(id)!==a){r.lead=null;r.fetch=r.mate;}}
  else{
   // Somebody else has brought it up. Take it over, and they step to one side with it.
   const at=():Point=>r.stage?this.behindTo(id,-BESIDE):[r.gang.at-.95,WAIT_Z-1.5];yield* this.onFoot(a,at,()=>r.stage?k.rotation.y+PAIR.turn:0,'LIGHT '+podLabel(id),'TAKE HOLD',()=>r.stage>=1||!r.lead,r.stage?[]:[at()],undefined,()=>!r.lead);
   if(r.lead){this.moves.stance.set(a,{side:-BESIDE,low:0});this.loaded.add(a);this.onto.set(r.mate,id);this.held.set(id,{actor:a,turn:this.tickets++});r.pair=true;this.emit('grab',id);yield* this.moves.takeHold(a,k,HOLD);}
  }
  if(!r.lead){if(mine){this.target=this.mineNow=-1;this.heldUpAt=this.time;this.emit('missed',id);}return;}
  yield* this.finish(a,r);
 }
 /** In with it, brake on, and out again over the step. */
 private *finish(a:Actor,r:Run):Script{
  const id=r.id,k=this.kit[id],mine=a===this.me;if(!this.calling&&!this.state.stock.some((q,i)=>q==='staged'&&!this.done.has(i)&&!this.held.has(i))){this.calling=true;this.emit('last');}
  const byHand=yield* this.pushIn(a,r),p=this.podWith(a);if(byHand)this.byYou.add(id);this.emit('brake',id);yield* this.aboard(p,tween(.45,()=>this.moves.still(a,k,HOLD)),a.root,k);r.stage=3;yield* this.aboard(p,this.moves.letGo(a,k,HOLD),a.root,k);
  this.loaded.delete(a);this.onto.delete(a);this.held.delete(id);this.seat[p]=id;if(mine)this.mineNow=-1;if(byHand)this.mineIn++;this.land(id,byHand);yield* this.leave(a,p);this.taken.delete(p);
 }
 /** Out before it leaves the platform. GUESS: that they get out and do not ride round. Riding round would go in here, in place of this. */
 private *leave(a:Actor,p:number):Script{if(a===this.me&&!this.auto&&(yield* this.walkOut(a,p)))return;yield* this.stepOut(p,a,3.4);yield* this.through(p,a,[...(a.root.position.z>SILL+2?[[.12,SILL+2.4] as Point]:[]),...(a.root.position.z>SILL+.7?[[0,SILL+.6] as Point]:[]),[0,EDGE-.85]]);}
 /** The player walks out on their own feet. True once they are on the platform; false if somebody has to see them out. */
 private *walkOut(a:Actor,p:number):Generator<void,boolean,number>{
  const h=this.hands1('feet','','THE PLATFORM',{x:this.door(p),z:EDGE-1.05,yaw:PI},[]),push=(b:Body,x0:number,x1:number,z0:number,z1:number)=>{const l=b.x-x0,q=x1-b.x,n=b.z-z0,f=z1-b.z,m=Math.min(l,q,n,f);if(m<=0)return;if(m===l)b.x=x0;else if(m===q)b.x=x1;else if(m===n)b.z=z0;else b.z=z1;};
  this.inPod=p;this.you=h;this.emit('yours');let out=false;
  while(!this.auto&&!out){const dt=yield,x=this.door(p),was=h.body;if(x<OPEN.to+1.7)break;const b={...drive(was,this.hand,h.gait,dt)};h.clock+=dt;if(b.z>EDGE)b.x-=CREEP*dt;
   // Glass, bench, the light, the sides of the doorway, and whoever else is in here.
   const w=.23,s=x+POD.side;if(b.z>SILL-.2){push(b,s-UNIT.w/2-w,s+UNIT.w/2+w,STAND_Z-UNIT.l/2-w,STAND_Z+UNIT.l/2+w);push(b,x+BENCH.x0-w,x+BENCH.x1+w,SILL+BENCH.z0-w,SILL+BENCH.z1+w);}
   for(const o of this.all){if(o===a)continue;const q=o.root.position,dx=b.x-q.x,dz=b.z-q.z,d=Math.hypot(dx,dz);if(d<.42&&d>.001){b.x+=dx/d*(.42-d);b.z+=dz/d*(.42-d);}}
   const side=b.z>SILL+.3?POD.inside-w:b.z>EDGE-YELLOW?DOOR/2-w:9;b.x=clamp(b.x,x-side,x+side);b.z=Math.min(b.z,SILL+POD.back-w);
   h.goal={x,z:EDGE-1.05,yaw:b.yaw};h.route=b.z>SILL+1.5?[[x+.1,SILL+1.1],[x,EDGE-1.05]]:[[x,EDGE-1.05]];h.body=b;h.fit=fit(b,h.goal);a.root.position.set(b.x,this.ground(b.x,b.z),b.z);a.root.rotation.y=b.yaw;this.verbs.step(a);out=b.z<EDGE-YELLOW-.28;}
  this.you=null;this.inPod=-1;return out;
 }
 /** The mate: brings the next one to the edge, pushes alongside, and is off for another as soon as it is in. */
 private *alongside(a:Actor,r:Run):Script{
  const id=r.id,k=this.kit[id],g=r.gang;
  /* Straight, and not just swinging past straight: nobody steps in beside a light that is still being turned. */let swung=this.time;const steady=()=>{if(Math.abs(k.rotation.y)>.2)swung=this.time;return this.time-swung>.8;};
  if(r.fetch!==a){yield* unless(this.nav(a,[g.at+1,WAIT_Z-1.3],0),()=>r.fetch===a);yield* this.until(a,()=>r.fetch===a||this.holder(id)===r.lead&&k.position.z>WAIT_Z-.9&&Math.abs(k.position.x-a.root.position.x)<1.9&&steady()||r.stage>=2);}
  if(r.fetch===a){
   yield* this.nav(a,this.moves.behind(k,HOLD),k.rotation.y,PACE.brisk);yield* this.hold(a,id);const lane=unitX(this.lane(id)),way:Point[]=[[lane,1.7],[g.at,WAIT_Z]];yield* this.face(a,id,way[0]);yield* this.roll(a,id,way,PACE.push);yield* this.swing(a,id,0);r.stage=1;
   yield* this.until(a,()=>this.holder(id)!==a||!r.lead||this.door(this.podOf(id))<g.last+(g===this.gangs[0]?1.9:1.1)&&Math.abs(this.door(this.podOf(id)))<SIGHT,()=>this.moves.still(a,k,HOLD));
   if(this.holder(id)===a){const o=r.lead;r.lead=null;/* The other one was just stepping up: out of the way first. */if(o){const from=this.time;yield* this.until(a,()=>this.time-from>1.2||near([o.root.position.x,o.root.position.z],[a.root.position.x,a.root.position.z])>1.1,()=>this.moves.still(a,k,HOLD));}yield* this.finish(a,r);return;}
  }
  // One each side of the middle, all the way through to the far end.
  this.loaded.add(a);this.onto.set(a,id);const s=this.moves.stance.get(a)??{side:BESIDE,low:0};this.moves.stance.set(a,s);let up=near([a.root.position.x,a.root.position.z],this.behindTo(id,s.side,a))<.06?1:0;
  while(r.stage<3){const dt=yield,/* Not in there till the other has moved over. */room=r.lead?clamp(-(this.moves.stance.get(r.lead)?.side??0)/BESIDE,0,1):1,[x,z]=this.behindTo(id,s.side+(1-room)*.32,a),q=a.root.position,d=Math.hypot(x-q.x,z-q.z),most=(up<.05?2.1:3.2)*dt,m=d>most?most/d:1;q.set(q.x+(x-q.x)*m,0,q.z+(z-q.z)*m);a.root.rotation.y=spin(a.root.rotation.y,k.rotation.y-PAIR.turn*s.side/PAIR.side,Math.min(1,dt*7));up=clamp(up+(d<.12&&room>.6?dt:-dt)*4,0,1);if(d<.12)r.pair=true;this.moves.alongside(a,k,HOLD,up);}
  const p=this.seat.indexOf(id)>=0?this.seat.indexOf(id):this.podOf(id);yield* this.aboard(p,tween(.2,u=>this.moves.alongside(a,k,HOLD,1-u)),a.root);this.loaded.delete(a);this.onto.delete(a);
  yield* this.stepOut(p,a,3.2);yield* this.through(p,a,[[.42,SILL+2.3],[0,SILL+.6],[0,EDGE-.85]]);
 }
 /** In ahead of it, facing out: takes the front of the board low, and walks it backwards to the far end. */
 private *drawIn(a:Actor,r:Run):Script{
  const id=r.id,k=this.kit[id],n=this.crew.indexOf(a),at=this.station(n),q=a.root.position;let p=this.podOf(id);
  const clear=(x:number)=>!this.kit.some((o,i)=>this.held.has(i)&&o.position.z>WAIT_Z-.8&&o.position.z<SILL&&Math.abs(o.position.x-x)<.85),can=()=>{p=this.podOf(id);const x=this.door(p);return x<OPEN.from-.75&&x>r.gang.at+.95&&clear(x);};
  /* From the block: round behind whoever is at the edge. */if(q.z<3&&q.x<at.x-1){/* Clear of the front of the block first, not along its noses. */if(q.z<1.7&&q.x<at.x-4)yield* unless(this.nav(a,[q.x+1.6,2.2]),()=>r.stage>=2);yield* unless(this.nav(a,[at.x-.4,2.1]),()=>r.stage>=2);}else if(q.z>4&&q.x<at.x-2)/* Back from a pod: let one that is just going in go first. */yield* unless(this.until(a,()=>!this.kit.some((o,i)=>this.held.has(i)&&o.position.z>WAIT_Z+.2&&o.position.z<SILL+.4&&o.position.x>q.x-.4&&o.position.x<at.x)),()=>r.stage>=2||can());
  yield* unless(this.nav(a,[at.x,at.z],at.yaw),()=>r.stage>=2||can());yield* this.until(a,()=>r.stage>=2||can());if(r.stage>=2)return;
  /* The light is on its way in already: too late to get in front of it, so the two behind it manage. */if((yield* unless(this.nav(a,[this.door(p)-CREEP*.6,EDGE-.95],0),()=>r.stage>=2&&k.position.z>WAIT_Z+.1))||Math.abs(q.x-this.door(p))/PACE.walk+1.1>(this.door(p)-k.position.x)/CREEP&&r.stage>=1)return;yield* this.through(p,a,[[0,EDGE-.6],[0,SILL+1.1]],PI);
  let down=0,grip=0,x=this.door(p),v=0,left=0;
  while(true){
   const dt=yield,now=this.door(p),nose=k.position.z+NOSE,coming=this.taken.has(p)&&Math.abs(k.position.x-now)<1;if(coming&&down<=0&&nose>q.z+.25)break;/* Too late to get in front of it. */const wants=coming&&r.stage<3&&nose>EDGE-.75&&k.position.z<STAND_Z-.25;q.x+=now-x;x=now;down=clamp(down+(wants?dt:-dt)*1.7,0,1);
   const to=coming&&nose+AHEAD>q.z?nose+AHEAD:q.z,go=clamp((to-q.z)*8,0,1.5);v+=clamp(go-v,-dt*8,dt*8);q.z=Math.max(q.z+v*dt,coming?Math.min(nose+AHEAD-.06,SILL+POD.back-.17):0);if(coming)q.x+=clamp(k.position.x+Math.sin(k.rotation.y)*(NOSE+AHEAD)-q.x,-dt*.8,dt*.8);a.root.rotation.y=spin(a.root.rotation.y,PI+(coming?k.rotation.y:0),Math.min(1,dt*5));
   const reach=coming&&q.z-nose<AHEAD+.14;grip=clamp(grip+(wants&&reach?dt:-dt)*4,0,1);if(grip>.5)this.fronts.set(a,id);else this.fronts.delete(a);const u=down*down*(3-2*down);if(u>0)this.moves.draw(a,k,u,grip);else this.verbs.step(a);
   left=r.stage>=3?left+dt:0;if(r.stage>=3&&down<=0&&left>.5||!coming&&now<r.gang.last-1.7)break;}
  this.fronts.delete(a);const full=q.z>SILL+3.5;yield* this.stepOut(p,a,full?4.4:1.6);yield* this.through(p,a,full?[[-.42,SILL+5.2],[-.42,SILL+4.1],[.05,SILL+2.9],[0,SILL+.6],[0,EDGE-.85]]:[[0,EDGE-.85]]);
  /* It missed that one: in again when its pod comes back. */if(r.stage<2)yield* this.drawIn(a,r);
 }
 /** Green waistcoat, at the doorway: gives the go, steps in behind the player's, and is out again before anybody needs the way. */
 private *inCharge(a:Actor):Script{
  const at=this.station(LOOKOUT),was=this.state.phase,done=new Set<Run>(),late=()=>this.gangs.map(g=>g.runs.at(-1)).filter(r=>r&&r.stage>0&&r.stage<3&&r.gang===this.gangs[1]).map(r=>this.kit[r!.id].position).find(k=>k.z>WAIT_Z-.6&&k.z<SILL),home=()=>unless(this.nav(a,[at.x,at.z],-.75),()=>Math.abs((late()?.x??99)-a.root.position.x)<2.2);let up=0;yield* home();
  while(this.state.phase===was){
   const dt=yield,runs=this.gangs.flatMap(g=>g.runs.slice(-1)),go=runs.find(r=>r.stage<3&&r.stage>0&&this.kit[r.id].position.z>WAIT_Z-.6&&this.kit[r.id].position.z<EDGE&&Math.abs(this.door(this.podOf(r.id))-this.kit[r.id].position.x)<.9),stop=this.time-this.heldUpAt<2.2;
   up=clamp(up+(stop||go?dt:-dt)*3,0,1);if(stop||go)this.hails.set(a,stop?'stop':'come');else this.hails.delete(a);{/* A light coming along the edge late: back out of its way, a step at a time. */const w=late(),to=w?Math.min(at.x,Math.max(1.3,w.x-1.15)):at.x,d=to-a.root.position.x;if(Math.abs(d)>.01)a.root.position.x+=clamp(d,-dt*1.1,dt*1.1);}
   a.root.rotation.y=spin(a.root.rotation.y,-.75,Math.min(1,dt*4));const sway=Math.sin(this.time*5);this.verbs.step(a,0,up,1.3,[V(-.17,.85,.08),stop?V(.2,1.42,.44):V(.3,1.25+.12*sway,.34-.12*sway)]);
   const r=this.gangs[0].runs.at(-1);if(!r||done.has(r)||r.stage!==2||this.kit[r.id].position.z<SILL+1.9||up>0)continue;done.add(r);const p=this.podOf(r.id);if(this.door(p)<-2.3)continue;
   this.hails.delete(a);yield* this.nav(a,[this.door(p)-CREEP*1.4+.55,EDGE-.95],0);if(r.stage<3){yield* this.through(p,a,[[.5,EDGE-.5],[.5,SILL+.12]],0);let t=0;while(t<1.1&&r.stage<3){const d=yield;t+=d;a.root.position.x-=CREEP*d;this.verbs.step(a);}yield* this.stepOut(p,a,1);yield* this.through(p,a,[[.55,EDGE-.85]]);}yield* home();}
  this.hails.delete(a);
 }
 /** The lights the player put in with their own hands. */readonly byYou=new Set<number>();
 private podWith(a:Actor):number{return [...this.taken].find(([,who])=>who===a)?.[0]??-1;}
 /** At the edge: wait for its own pod, and in with it, right to the far end. True if the player rolled it in. */
 private *pushIn(a:Actor,r:Run):Generator<void,boolean,number>{
  const id=r.id,k=this.kit[id],home=r.gang.at,last=r.gang.last;let helped=false;const mineBack=()=>a===this.me&&!this.auto&&!helped,to='POD '+podLabel(id);
  while(true){
   if(mineBack()){
    const h=this.hands1('push',podLabel(id),to,{x:home,z:STAND_Z,yaw:0},[],k);h.verb='BRAKE ON';let on=false,set=k.position.z<WAIT_Z-.6?0:3;const stiff=this.mineIn===STIFF-1;
    /* Sign, arrow and distance, right from the first picture. */const aim=()=>{const b=h.body,p=this.podOf(id),x=this.door(p),far=Math.abs(x)>SIGHT,end=x+POD.side,long=x-home;
     const lined=this.aboardOf>=0||Math.abs(b.x-x)<.42&&b.z>WAIT_Z-.55;h.goal={x:far?home:end,z:STAND_Z,yaw:0};
     /* Straight out of the block, across to the pod, in through the middle of the doorway and round the bench. */const lane=unitX(this.lane(id)),front=frontZ(0)+.9;h.route=lined?b.z<SILL+.5?[[x,SILL+.75],[end,STAND_Z]]:b.z<SILL+1.9?[[end,SILL+2.3],[end,STAND_Z]]:[[end,STAND_Z]]:b.z<front-.9&&Math.abs(b.x-lane)<.6?[[lane,front],[end,STAND_Z]]:[[far?home:clamp(x,last+.4,home),WAIT_Z],[end,STAND_Z]];
     // A long time before its pod: up to the mark, square, brake on, and off again when the doorway is nearly there.
     if(set===0&&long<CREEP*13)set=3;h.to=set?to:'THE EDGE';if(set<2){h.goal={x:home,z:WAIT_Z,yaw:0};if(b.z>WAIT_Z-1.1)h.route=[[home,WAIT_Z]];}return {b,p,x,far,long};};
    aim();h.fit=fit(h.body,h.goal);this.you=h;this.emit('yours',id);
    while(!this.auto){
     const dt=yield;this.target=this.podOf(id);if(this.late(id)){helped=true;this.emit('helped',id);break;}
     const {b,p,x,far,long}=aim();if(set===1&&(this.pressed&&long<CREEP*8||long<CREEP*3.5)){set=3;aim();this.emit('off',id);h.verb='BRAKE ON';h.ready=false;continue;}
     if(set<2){const off=near([b.x,b.z],[home,WAIT_Z]);
      if(set===1){h.clock+=dt;h.body={...b,speed:0};h.fit={...h.fit,on:true};h.ready=long<CREEP*8;this.moves.still(a,k,HOLD);if(r.stage<1)r.stage=1;continue;}
      if(off<.4&&Math.abs(b.yaw)<.25&&Math.abs(b.speed)<.25){h.ready=true;h.fit={...h.fit,on:true};if(this.pressed){set=1;h.verb='BRAKE OFF';h.ready=false;this.emit('set',id);continue;}}else h.ready=false;
     }
     const check=set===0&&h.ready;this.handle(h,dt);const c=h.body;if(this.aboardOf>=0&&r.stage<2)r.stage=2;k.position.set(c.x,0,c.z);k.rotation.set(0,c.yaw,0);this.moves.still(a,k,HOLD);h.ready=check||this.aboardOf>=0&&c.z>STAND_Z-.3;
     if(r.stage<1&&c.z>WAIT_Z-.5)r.stage=1;
     // Somebody else's comes by first: a hand up, and wait.
     const wrong=this.seat.some((_,q)=>q!==p&&Math.abs(this.door(q)-c.x)<1.3);if(!this.slow&&!this.calling&&this.aboardOf<0&&c.z>WAIT_Z+.25&&this.hand.throttle>.3&&wrong&&(far||x-c.x>PITCH*1.3)){this.slow=true;this.heldUpAt=this.time;this.emit('behind',id);}
     // One brake is stiff: that one wants holding down.
     if(stiff&&!check){if(h.ready&&!h.hold)this.emit('stiff',id);h.hold=h.ready;h.press=h.ready?clamp(h.press+(this.hand.spray?dt/.9:-dt*.5),0,1):0;}
     if(!check&&h.ready&&(stiff?h.press>=1:this.pressed)){on=true;break;}
     // Still aboard with the way out about to shut: the one inside puts the brake on.
     if(this.aboardOf>=0&&this.door(this.aboardOf)<OPEN.to+2.9){on=h.ready;break;}}
    this.you=null;if(helped)continue;const p=this.aboardOf;this.aboardOf=-1;if(p<0)continue;yield* this.rideIn(a,id,p);this.target=-1;if(on)this.emit('bang');return on;
   }
   // To its place at the edge, or further along if the pod is that far already.
   const x=this.door(this.podOf(id)),here=Math.abs(k.position.z-WAIT_Z)<.5&&Math.abs(k.rotation.y)<1.7,w=Math.abs(x)>SIGHT?home:here?/* Along the edge with it, ahead of a pod that is getting by. */clamp(Math.min(k.position.x,x<k.position.x?k.position.x-SIDE*(k.position.x-x+.12)/(SIDE-CREEP):home),last-.5,home):clamp(x-CREEP*(Math.hypot(k.position.x-Math.min(x,home),k.position.z-WAIT_Z)/PACE.push+1.4),last-.5,home);if(a===this.me)this.target=this.podOf(id);
   // Standing right in front of it already: straight in.
   const own=this.podOf(id);if(Math.abs(x-k.position.x)<.6&&Math.abs(k.position.z-WAIT_Z)<.8&&Math.abs(k.rotation.y)<.6&&x>last-.7&&!this.taken.has(own)){this.taken.set(own,a);r.stage=2;yield* this.rideIn(a,id,own);if(a===this.me)this.target=-1;return false;}
   const lane=unitX(this.lane(id)),way:Point[]=k.position.z<1?[[lane,1.7],[w,WAIT_Z]]:[[w,WAIT_Z]];
   if(yield* unless(here&&Math.abs(w-k.position.x)<4?this.sidle(a,id,w):this.seq(this.face(a,id,way[0]),this.roll(a,id,way,PACE.push),this.swing(a,id,0)),mineBack))continue;if(r.stage<1)r.stage=1;
   const gap=()=>this.door(this.podOf(id))-w;if(yield* unless(this.until(a,()=>gap()<.4&&gap()>Math.max(last-w-.6,-.3),()=>this.moves.still(a,k,HOLD)),mineBack))continue;
   const p=this.podOf(id);if(gap()<-.35||this.taken.has(p)){yield;this.moves.still(a,k,HOLD);continue;}
   this.taken.set(p,a);r.stage=2;yield* this.rideIn(a,id,p);if(a===this.me)this.target=-1;return false;
  }
 }
 /** Sideways along the edge without turning it: the wheels swivel. */
 private *sidle(a:Actor,id:number,to:number):Script{
  const k=this.kit[id],p=k.position,own=()=>this.door(this.podOf(id));
  while(true){const dt=yield,x=own(),/* Its pod is getting by: keep after it till the doorway is right in front. */after=x>(this.gangs.find(g=>g.runs.at(-1)?.id===id)?.last??0)-.6&&x<p.x-.1&&!this.kit.some((o,i)=>i!==id&&this.held.has(i)&&Math.abs(o.position.z-p.z)<1.3&&p.x-o.position.x>0&&p.x-o.position.x<1.9),d=(after?Math.min(to,x-.1):to)-p.x;p.x+=clamp(d,-SIDE*dt,SIDE*dt)*Math.min(1,.25+Math.abs(d)*3);p.z+=clamp(WAIT_Z-p.z,-.3*dt,.3*dt);k.rotation.y-=clamp(k.rotation.y,-1.3*dt,1.3*dt);this.moves.still(a,k,HOLD);if(Math.abs(k.rotation.y)<.02&&(after?Math.abs(x-p.x)<.35:Math.abs(d)<.005))return;}
 }
 /** Over the doorstep and down the pod. From the moment the nose is in the doorway the pod has them, and they go along with it. */
 private *rideIn(a:Actor,id:number,p:number):Script{
  const k=this.kit[id];let v=k.position.z>SILL?.5:.3,was=this.door(p);
  while(k.position.z<STAND_Z-.002||Math.abs(k.position.x-this.door(p)-POD.side)>.01||Math.abs(k.rotation.y)>.01){
   const dt=yield,x=this.door(p),z=k.position.z,left=STAND_Z-z;v=Math.min(OVER,v+dt*1.6,.2+left*1.2);const nose=clamp((z+NOSE-(EDGE-.75))/.55,0,1);k.position.x+=(x-was)*nose;was=x;
   k.position.z=Math.min(STAND_Z,z+v*dt);const mid=x+laneX(k.position.z),off=mid-k.position.x,most=dt*(.55+Math.abs(leanX(z)))*nose;k.position.x+=clamp(off,-most,most);k.rotation.y=spin(k.rotation.y,leanX(k.position.z),Math.min(1,dt*4));if(left<.01&&Math.abs(k.rotation.y)<.012)k.rotation.y=0;this.moves.still(a,k,HOLD);}
 }
 // ---- and back again --------------------------------------------------------------------
 /** The one that stands behind it is down in its place, so nobody has to squeeze past. */
 private laneOpen(id:number){const b=this.ahead(id);return b<0||!this.held.has(b)&&(this.done.has(b)||this.early.has(b)||this.stowed(b)||this.state.stock[b]!=='pod');}
 private *strike(a:Actor):Script{
  const w=this.place(a),mineBack=()=>a===this.me&&!this.auto;let p=-1;
  while(p<0){
   if(this.state.phase!=='strike'||!this.more())return;
   if(mineBack()){
    let q=this.nextFor({x:a.root.position.x,z:a.root.position.z},true,-1);const at=():Point=>{q=this.nextFor({x:a.root.position.x,z:a.root.position.z},true,q);this.target=q;return [q<0?w:clamp(this.door(q),OURS,5.6),EDGE-.95];};
    let got=false;yield* this.onFoot(a,at,()=>0,'THE NEXT POD','TAKE HOLD',()=>q>=0&&this.door(q)<6.2,[],()=>{const h=this.you;if(h&&q>=0)h.to='POD '+podLabel(this.number(q)-1);return got=q>=0&&!this.taken.has(q)&&Math.abs(this.door(q)-a.root.position.x)<.55&&a.root.position.z>EDGE-1.6;},()=>this.state.phase!=='strike'||!this.more());
    if(!got||this.auto||q<0){yield;continue;}p=q;break;}
   if(yield* unless(this.nav(a,[w,EDGE-1],0),mineBack))continue;yield* unless(this.until(a,()=>{if(a===this.me)this.target=this.nextFor({x:w,z:EDGE-1},true,this.target);return this.state.phase!=='strike'||!this.more()||(p=this.along(w,true))>=0;}),mineBack);if(p<0&&(this.state.phase!=='strike'||!this.more()))return;
  }
  this.taken.set(p,a);if(a===this.me)this.target=p;const id=this.seat[p]!,k=this.kit[id];this.place1(id);this.claimed.add(id);
  yield* this.through(p,a,[[0,SILL+.7],[POD.side,STAND_Z-GRIP-.5],[POD.side,STAND_Z-GRIP]],0);this.loaded.add(a);this.held.set(id,{actor:a,turn:this.tickets++});this.seat[p]=null;this.emit('grab',id);yield* this.aboard(p,this.moves.takeHold(a,k,HOLD),a.root,k);
  const byHand=yield* this.push(a,id,[[0,WAIT_Z-.45],/* Straight back out of the way of the others at the edge, then across. */[clamp(this.door(p)-1.5,-7.5,7.5),1.7],[unitX(this.lane(id)),.3],[unitX(this.lane(id)),rowZ(GROUPS-1-this.row(id))]],PI,PACE.push,'BACK IN LINE',()=>this.laneOpen(id),true,p);if(a===this.me)this.target=-1;yield* this.drop(a,id);this.land(id,byHand);
 }
 /** Another light is on its way over the ground between here and this one's place in line. One at a time there. */
 private readonly going=new Set<number>();
 private across(id:number){
  const k=this.kit[id].position,to=unitX(this.lane(id)),a=Math.min(k.x-.5,to)-1.15,b=Math.max(k.x+.1,to)+1.15;
  return [...this.held].some(([o])=>{if(o===id||this.packing.has(o))return false;const q=this.kit[o].position,at=unitX(this.lane(o));return (q.z<3.5||this.going.has(o))&&q.z>-2.6&&Math.max(q.x,at)>a&&Math.min(q.x,at)<b;});
 }
 /** Lights still up on the wheel that nobody has gone to yet. */
 private more(){return this.seat.some((id,p)=>id!==null&&!this.taken.has(p));}
 /** Drawn back out by the bar: along with the pod until its nose is over the edge. */
 private *drawOut(a:Actor,id:number,p:number):Script{
  const k=this.kit[id],end=WAIT_Z-.45;let v=0,was=this.door(p);
  while(k.position.z>end){const dt=yield,x=this.door(p),z=k.position.z;v=Math.min(PACE.push*.85,v+dt*1.4,.2+(z-end)*1.6);if(z+NOSE>EDGE-.12)k.position.x+=x-was;else this.taken.delete(p);was=x;k.position.z=Math.max(end,z-v*dt);k.position.x+=laneX(k.position.z)-laneX(z);k.rotation.y=spin(k.rotation.y,leanX(k.position.z),Math.min(1,dt*4));this.moves.still(a,k,HOLD);}this.taken.delete(p);
 }
 // ---- the one inside and the one at the doorway -------------------------------------------
 // ---- on to the trucks --------------------------------------------------------------------
 private *pack(a:Actor,id:number):Script{
  const t=truckOf(id,variantOf(this.state)),w=this.wagons[t],T=this.trips[t],foot=w.tail+LORRY.plate+LORRY.lip,x0=unitX(this.lane(id)),q=this.kit[id],still=()=>this.moves.still(a,q,HOLD);
  // Two side by side at the foot of each lift, and nobody sets off without a place there.
  let side=-1,row=0;const place=()=>{if(side<0){const free=[0,1].filter(n=>!T.wait[n]&&T.rows[n]<PER_TRUCK/2).sort((m,n)=>T.rows[m]-T.rows[n]);if(free.length){side=free[0];T.wait[side]=a;/* Its place in there is taken from now on. */row=T.rows[side]++;}}return side>=0;};
  yield* this.until(a,()=>(this.row(id)===0||this.left(this.ahead(id)))&&!this.held.has(id)&&place());if(a===this.me)yield* this.reach(a,id);else{yield* this.nav(a,this.moves.behind(q,HOLD),PI);yield* this.hold(a,id);}
  const col=side*2-1,sx=w.x+col*.56;
  // Two do not cross in the yard: whoever is already on the way goes first.
  if(a!==this.me||this.auto){let t0=0;yield* this.until(a,()=>(t0+=1/40)>14||!this.inTheWay(id),still);}
  const on=()=>{if(T.riders.has(a))return true;if(T.shut||w.ramp<1||w.lift>LORRY.low+.001||q.position.z>foot+3.4)return false;T.riders.add(a);return true;};
  let byHand=yield* this.push(a,id,[[x0,WALK.top+1.15],[0,WALK.top-.4],[Math.sign(sx)*.55,WALK.foot-.7],[sx,foot+1.9]],PI,PACE.push,'LORRY '+(t+1),on);
  byHand=(yield* this.along1(a,id,t,{x:sx,z:w.tail+PLATE.back,yaw:PI},'THE LIFT','BRAKE ON'))||byHand;yield* this.brake(a,id);T.on.add(a);T.wait[side]=null;
  // Room for two: a mate who is nearly there comes up as well.
  let t0=0;yield* this.until(a,()=>T.shut||T.on.size===T.riders.size&&(T.riders.size>1||(t0+=1/40)>5||!this.coming(t,1-side)),still);T.shut=true;
  if(this.drives(a,T))yield* this.liftTo(a,t,LORRY.floor,still,'TAKE IT UP');else yield* this.until(a,()=>w.lift>=LORRY.floor,still);yield* this.press(a,id,'BRAKE OFF');
  const [x,z]=placeIn(w,row*2+side);yield* this.along1(a,id,t,{x,z,yaw:PI},'ITS PLACE','');yield* this.drop(a,id);this.put(q,{x,y:levelAt(z)+LORRY.floor,z,yaw:PI});this.land(id,byHand);
  // Back out on to the plate, down with it, and away to one side.
  const stand=()=>{a.root.position.y=this.ground(a.root.position.x,a.root.position.z);this.verbs.step(a);};yield* this.step1(a,[[w.x+col*.5,w.tail-.75],[w.x+col*.5,w.tail+1]],0);T.back.add(a);yield* this.until(a,()=>T.back.size===T.riders.size,stand);
  if(this.drives(a,T))yield* this.liftTo(a,t,LORRY.low,stand);else yield* this.until(a,()=>w.lift<=LORRY.low,stand);
  yield* this.step1(a,[[w.x+col*.5,foot+.35],[w.x+col*1.65,foot+.45]]);T.off.add(a);if(T.off.size===T.riders.size){for(const who of [T.riders,T.on,T.back,T.off])who.clear();T.shut=false;}
 }
 /** One ride on each tail lift: who is waiting at the foot of it, who is coming along, on the plate, on their way back and off again; and how many stand in each row. */
 private readonly trips=TRUCKS.map(()=>({wait:[null,null] as (Actor|null)[],riders:new Set<Actor>(),on:new Set<Actor>(),back:new Set<Actor>(),off:new Set<Actor>(),shut:false,rows:[0,0]}));
 /** The player has the button when they are on it, or whoever got on first. */
 private drives(a:Actor,T:{riders:Set<Actor>}){return T.riders.has(this.me)?a===this.me:[...T.riders][0]===a;}
 private coming(t:number,side:number){const o=this.trips[t].wait[side],id=o&&[...this.held].find(([,h])=>h.actor===o)?.[0];return id!==undefined&&id!==null&&this.kit[id].position.z<AISLE+1&&Math.abs(this.kit[id].position.x-this.wagons[t].x)<2.5;}
 /** One at a time into the top of the walkway: another is out of its place, or was there first, and is not on its way down yet. */
 private inTheWay(id:number){const mine=this.held.get(id)?.turn??1e9;return [...this.held].some(([o,h])=>{const k=this.kit[o],q=k.position;return o!==id&&this.packing.has(o)&&this.up(k)<.03&&q.z>WALK.top-2.4&&(h.turn<mine||q.z<rowZ(GROUPS-1-this.row(o))-.9);});}
 private left(id:number){return this.stowed(id)||this.held.has(id)&&this.kit[id].position.z<rowZ(GROUPS-1-this.row(id))-1.1;}
 // ---- who does what ---------------------------------------------------------------------------
 private job(a:Actor,id:number):Script{const p=this.state.phase;this.claimed.add(id);if(p==='pack'||this.state.stock[id]==='returned'){this.packing.add(id);return this.pack(a,id);}return this.unload(a,id);}
 /** The next light for this person, or -1. */
 private next(n:number):number{
  const s=this.state,p=s.phase;if(n>=LOOKOUT)return -1;
  if(p==='unload'){const id=this.offs[n]??-1;return id>=0&&s.stock[id]==='truck'&&!this.claimed.has(id)&&!this.done.has(id)?id:-1;}
  if(p==='pods')return -1;
  if(p==='pack')return this.toPack(n);
  /* All out of the pods: no standing about, the player takes the next one to a truck. */return p==='strike'&&(n===GUIDE||n===INSIDE||n===PUSHERS||n===0&&!this.auto&&!this.more())?this.toPack(n):-1;
 }
 /** The next one on to a lorry, or -1: two on each lift, and two more waiting for it. */
 private toPack(n:number):number{
  const s=this.state,v=variantOf(s),all=s.stock.flatMap((q,id)=>q==='returned'&&!this.packing.has(id)&&!this.stowed(id)&&!this.held.has(id)?[id]:[]),busy=(t:number)=>[...this.packing].filter(i=>truckOf(i,v)===t&&!this.stowed(i)).length;
  const can=all.filter(id=>{const t=truckOf(id,v);return this.wagons[t].ramp>=1&&busy(t)<4&&this.trips[t].wait.includes(null)&&(this.row(id)===0||this.left(this.ahead(id)));}),room=(t:number)=>this.trips[t].wait.filter(o=>!o).length;
  // The last light is the player’s, and so is the last place at a lift, unless they have one.
  if(n&&!this.auto&&!this.more()&&all.length<2)return -1;if(n&&!this.auto&&this.seat.filter((id,p)=>id!==null&&!this.taken.has(p)).length<2&&!this.trips.some(T=>T.wait.includes(this.me))&&(can.length<2||[...new Set(can.map(id=>truckOf(id,v)))].reduce((sum,t)=>sum+room(t),0)<2))return -1;
  return can.sort((a,b)=>busy(truckOf(a,v))-busy(truckOf(b,v))||this.row(a)-this.row(b))[0]??-1;
 }
 private *hand1(a:Actor,n:number):Script{
  while(true){
   const p=this.state.phase;if(p==='pods'&&n===LOOKOUT){yield;yield* this.inCharge(a);continue;}if(p==='pods'&&n===SECURITY){yield;if(yield* this.tidyCables(a))continue;}if(p==='pods'&&n<LOOKOUT){const r=this.runFor(a);if(r){yield* this.gangWork(a,r);continue;}}
   const id=this.next(n);if(id>=0){yield* this.job(a,id);continue;}if(p==='strike'&&n<=PUSHERS&&this.more()){yield;yield* this.strike(a);continue;}
   yield* this.rest(a,n,()=>this.next(n)>=0||this.state.phase==='pods'&&n<LOOKOUT&&!!this.runFor(a)||this.state.phase==='strike'&&n<=PUSHERS&&this.more());}
 }
 /** Bent over the cables on one of the last lights in the block, from the open side of it: coils pushed back on to the board. False when they are all done. */
 private *tidyCables(a:Actor):Generator<void,boolean,number>{
  const s=this.state,end=Math.max(...this.slot.map((_,id)=>unitX(this.lane(id)))),id=this.kit.findIndex((k,i)=>s.stock[i]==='staged'&&!this.claimed.has(i)&&!this.held.has(i)&&this.row(i)>0&&unitX(this.lane(i))>end-.1);if(id<0)return false;
  const k=this.kit[id],x=k.position.x+UNIT.w/2+.36,gone=()=>this.state.phase!=='pods'||this.held.has(id)||this.claimed.has(id),point=V(k.position.x+UNIT.w/2-.08,.43,k.position.z-.12);
  if(yield* unless(this.nav(a,[x,point.z],-PI/2),gone))return true;
  while(!gone()){const at=point.z;yield* this.verbs.work(a,()=>V(point.x,point.y,at),3.4,{crouch:.85,spread:.13,turn:.03});yield* tween(1.3,()=>this.verbs.step(a),false);}
  return true;
 }
 /** Nothing to do for a minute: out of the way, or along the front to watch. */
 private *rest(a:Actor,n:number,call:()=>boolean):Script{
  const p=this.state.phase,at=this.station(n),was=p,stop=()=>call()||this.state.phase!==was;
  if(yield* unless(this.wander(a,at),stop))return;while(!stop()){yield;const c=this.time-this.cheerAt-n*.13;if(p==='show'&&c>0&&c<4.5){const y=1.72+.08*Math.sin(this.time*8+n);this.verbs.step(a,0,Math.min(1,c*3,(4.5-c)*2),1.4,[V(-.3,y,.08),V(.3,y,.08)]);}else this.verbs.step(a);}
 }
 private *wander(a:Actor,at:Goal):Script{yield* this.nav(a,[at.x,at.z],at.yaw);}
 /** The player's own person: the same work, with the player's hands on it. */
 private *mine():Script{
  const a=this.me;
  while(true){
   const s=this.state,p=s.phase,id=this.next(0);
   if(p==='ready'){this.move='light';yield* this.onFoot(a,()=>[DESK_SPOT.x,DESK_SPOT.z],()=>DESK_SPOT.yaw,'THE DESK','LIGHT IT UP');yield* this.tap(a);this.lightUp();continue;}
   if(p==='show'&&faultPod(s)!==null){yield* this.recover(a);continue;}
   if(p==='pack'&&s.spare==='used'&&id<0&&!this.pending()){this.move='case';yield* this.casesHome(a);continue;}
   if(p==='dispatch'){const t=nextTruck(s);this.move='send'+t;if(this.wagonJobs.has(t)){yield;this.verbs.step(a);continue;}yield* this.signal(a,t);if(this.state===s)this.to(advanceNye(s));yield* wait(.4);continue;}
   if(p==='strike'&&this.more()){this.move='strike'+count(s,'returned');yield* this.strike(a);continue;}
   if(p==='pods'){const r=this.runFor(a);if(r){this.move=p+r.id;yield* this.gangWork(a,r);continue;}}
   if(id>=0){this.move=p+id;yield* this.job(a,id);continue;}
   /* The rest are still coming up from the lorries: walk round to the first pods yourself. */if(p==='unload'&&!this.auto){this.move='round';yield* this.onFoot(a,()=>[-1.9,2.5],()=>PI*.9,'THE PODS','',()=>false,[],undefined,()=>this.state.phase!=='unload'||this.next(0)>=0);continue;}
   if(p==='pods'&&this.waiting()!==null&&!this.auto){this.move='wave';yield* this.waveIn(a);continue;}
   yield* this.rest(a,0,()=>{const i=this.next(0);return this.state.phase==='strike'&&this.more()||i>=0&&this.state.phase===p||p==='pods'&&!!this.runFor(a)||p==='pods'&&!this.auto&&this.waiting()!==null||this.state.phase==='pack'&&this.state.spare==='used'&&i<0&&!this.pending()||this.state.phase==='show'&&faultPod(this.state)!==null&&this.time-this.cheerAt>5;});
  }
 }
 /** The crew still have a light to put in, and yours are done: how far along the edge the nearest of them is. */
 private waiting():number|null{const x=[...this.held].filter(([id,h])=>h.actor!==this.me&&this.state.stock[id]==='staged').map(([id])=>this.kit[id].position.x);return x.length?Math.max(...x):null;}
 /** GUESS: stand at the edge beside them and wave the last ones in. */
 private *waveIn(a:Actor):Script{
  const over=()=>this.state.phase!=='pods'||this.waiting()===null,at=():Point=>[(this.waiting()??PLACES[0])+1.05,EDGE-2.6];let up=0;
  yield* this.onFoot(a,at,()=>-.7,'THE EDGE','WAVE IN',undefined,undefined,undefined,over);if(over())return;
  for(let t=0;(t<2.4||up>0)&&!over();){const dt=yield;t+=dt;up=clamp(up+(t<2.4?dt:-dt)*3,0,1);if(t<2.4)this.hails.set(a,'come');else this.hails.delete(a);const sway=Math.sin(this.time*5);this.verbs.step(a,0,up,1.3,[V(-.17,.85,.08),V(.3,1.25+.12*sway,.34-.12*sway)]);}
  this.hails.delete(a);
 }
 private pending(){return this.trips.some(T=>T.riders.size>0)||this.state.stock.some((p,i)=>p==='returned'||this.held.has(i));}
 // ---- one pod stays dark ---------------------------------------------------------------------------
 private *recover(a:Actor):Script{
  if(this.time-this.cheerAt<5&&this.state.cue==='pending'){yield;this.verbs.step(a);return;}
  if(this.state.cue==='pending'){this.move='check';yield* this.onFoot(a,()=>[DESK_SPOT.x,DESK_SPOT.z],()=>DESK_SPOT.yaw,'THE DESK','CHECK IT');yield* this.tap(a);this.to(diagnoseNye(this.state));}
  // The tag you are standing at is on the screen. Run a bit past the right one and it is still the one in reach.
  this.move='spare';let i=-1;
  while(i<0){const at=(n:number):Point=>{const [x,z]=spareSpot(n);return [x-.62,z];};let pick=1;yield* this.onFoot(a,()=>at(1),()=>PI/2,'SPARE C16','PICK UP',undefined,undefined,()=>{const p=a.root.position,all=[0,1,2].map(n=>({n,d:near([p.x,p.z],at(n))})).sort((q,r)=>q.d-r.d),n=SPARES[all[0].n]!==FAULT_POD&&all.find(q=>SPARES[q.n]===FAULT_POD&&q.d<.75)||all[0];pick=n.n;const h=this.you,tag=n.d<.75?'C'+podLabel(SPARES[pick]):'';if(h&&h.label!==tag)h.label=tag;return n.d<.75;});
   if(SPARES[pick]===FAULT_POD)i=pick;else{this.state={...repairNye(this.state,SPARES[pick])};this.emit('wrong-case',SPARES[pick]);this.onChange?.();yield* wait(.5);}}
  const c=this.spares[i],own=spareSpot(i),hold=()=>this.moves.carryStep(a,c,HELD);if(near([a.root.position.x,a.root.position.z],[own[0]-.62,own[1]])>.05)yield* this.step1(a,[[own[0]-.62,own[1]]],PI/2);else yield* this.moves.turn(a,PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,HELD);this.emit('case');
  const door=()=>this.door(this.dark),at=():Point=>[clamp(door(),-4,6.4),EDGE-1];
  yield* this.carry(a,c,[at()],0,'POD 16',()=>isOpen(door()+.6)&&door()>OPEN.to+3&&Math.abs(door()-a.root.position.x)<.6,at);
  const p=this.dark;this.taken.set(p,a);yield* this.through(p,a,[[.3,SILL+.1],[.3,SILL+.45]],0,1.3,hold);const down=V(this.door(p)+.3,0,SILL+.95);yield* this.aboard(p,this.moves.setDown(a,c,down,0),a.root,c,{position:down});
  yield* this.aboard(p,this.plug(a,c,()=>this.door(p)<OPEN.to+2.2),a.root,c);const next=repairNye(this.state,FAULT_POD);this.emit('fixed');
  yield* this.aboard(p,this.moves.pickUp(a,c,HELD),a.root,c);this.cheerAt=this.time-1.5;yield* this.through(p,a,[[.3,SILL],[0,EDGE-.8]],null,1.3,hold);this.taken.delete(p);this.to(next);
  const [sx,sz]=own;yield* this.step1(a,this.way(a,[sx-.62,sz]),PI/2,PACE.walk,hold);yield* this.moves.setDown(a,c,V(sx,0,sz),-PI/2);this.loaded.delete(a);
 }
 private *plug(a:Actor,c:T.Object3D,late:()=>boolean):Script{
  const p=a.root.position,pose=()=>this.verbs.step(a,.75,1,.5,this.verbs.wrists(a,[c.position.clone().add(V(-.12,.42,-.05)),c.position.clone().add(V(.12,.42,-.05))]));let done=0;this.plugging=a;yield* tween(.3,()=>pose());
  if(!this.auto){const h=this.hands1('signal','C16','',{x:p.x,z:p.z,yaw:a.root.rotation.y},[]);h.verb='PLUG IN';h.ready=true;h.hold=true;this.you=h;this.emit('yours');while(done<1&&!this.auto&&!late()){const dt=yield;done=clamp(done+(this.hand.spray?dt/1.1:-dt*.4),0,1);h.press=done;pose();}this.you=null;}
  yield* tween((1-done)*.9+.01,()=>pose());this.plugging=null;
 }
 /** The three spares go home on the last lorry: yours in your arms, two mates with the rest, all up on the lift together. */
 private *casesHome(a:Actor):Script{
  const t=this.spareTruck,w=this.wagons[t],aboard=new Set<Actor>(),off=new Set<Actor>();
  [0,2].forEach((i,n)=>{const m=this.crew[n+1],self=this;this.scripts.set(m,(function*():Script{const [x,z]=spareSpot(i),c=self.spares[i];yield* wait((n+1)*1.1);yield* self.nav(m,[x-.62,z],PI/2);self.loaded.add(m);yield* self.moves.pickUp(m,c,HELD);yield* self.step1(m,self.way(m,[w.x+(i-1)*.95,AISLE+1.2]),PI,PACE.walk,()=>self.moves.carryStep(m,c,HELD));yield* self.stow(m,i,t,aboard,off);yield* self.hand1(m,n+1);})());});
  yield* this.onFoot(a,()=>{const [x,z]=spareSpot(1);return [x-.62,z];},()=>PI/2,'SPARE C16','PICK UP');const c=this.spares[1];yield* this.moves.turn(a,PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,HELD);this.emit('case');
  yield* this.carry(a,c,[[8.4,-2.4],[8.4,WALK.top+1],[0,WALK.top-.4],[0,WALK.foot-.5],[w.x,AISLE-.2]],PI,'LORRY '+(t+1));yield* this.until(a,()=>!this.trips[t].riders.size&&w.lift<=LORRY.low+.001,()=>this.moves.carryStep(a,c,HELD));yield* this.stow(a,1,t,aboard,off);this.to(returnNyeSpare(this.state));
 }
 private *stow(a:Actor,i:number,t:number,aboard:Set<Actor>,off:Set<Actor>):Script{
  const c=this.spares[i],w=this.wagons[t],x=w.x+(i-1)*.72,hold=()=>{a.root.position.y=this.ground(a.root.position.x,a.root.position.z);this.moves.carryStep(a,c,HELD);},stand=()=>{a.root.position.y=this.ground(a.root.position.x,a.root.position.z);this.verbs.step(a);},mine=a===this.me;
  if(!mine)yield* this.until(a,()=>aboard.has(this.me),hold);yield* this.step1(a,[[x,w.tail+1]],PI,PACE.walk,hold);aboard.add(a);
  if(mine){yield* this.until(a,()=>aboard.size===3,hold);yield* this.liftTo(a,t,LORRY.floor,hold,'TAKE IT UP');}else yield* this.until(a,()=>w.lift>=LORRY.floor,hold);
  yield* this.step1(a,[[x,w.tail-.18]],PI,1.2,hold);yield* this.moves.setDown(a,c,V(x,levelAt(w.tail)+LORRY.floor,w.tail-.6),0);this.loaded.delete(a);yield* this.moves.turn(a,0);yield* this.step1(a,[[x,w.tail+1]],0);off.add(a);
  if(mine){yield* this.until(a,()=>off.size===3);yield* this.liftTo(a,t,LORRY.low,()=>this.verbs.step(a));}else yield* this.until(a,()=>off.size===3&&w.lift<=LORRY.low,stand);
  yield* this.step1(a,[[x,w.tail+LORRY.plate+LORRY.lip+.5+(i===1?1:0)]]);
 }
 /** Stand where the driver can see you, and send them off. */
 private *signal(a:Actor,t:number):Script{
  yield* this.nav(a,[this.wagons[t].x+1.62,TRUCK.foot+.9],PI);if(!this.auto){const h=this.hands1('signal','LORRY '+(t+1),'',{x:a.root.position.x,z:a.root.position.z,yaw:PI},[]);h.verb='SEND IT';h.ready=true;this.you=h;this.emit('yours');while(!this.auto&&!this.pressed){yield;this.verbs.step(a);}this.you=null;}
  yield* tween(.25,u=>this.verbs.step(a,0,u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));yield* wait(.35);yield* tween(.25,u=>this.verbs.step(a,0,1-u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));
 }
 private *tap(a:Actor):Script{this.atDesk=a;const at=()=>this.verbs.wrists(a,[V(DESK_SPOT.x+.42,.95,DESK_SPOT.z-.12),V(DESK_SPOT.x+.42,.95,DESK_SPOT.z+.14)]);yield* tween(.28,u=>this.verbs.step(a,0,u,.9,at()));yield* wait(.3);this.atDesk=null;yield* tween(.25,u=>this.verbs.step(a,0,1-u,.9,at()));}
 // ---- in the player's hands ---------------------------------------------------------------------------
 private hands1(kind:Hands['kind'],label:string,to:string,g:Goal,route:Point[],own?:T.Object3D):Hands{const a=this.me,b:Body=kind==='push'?{x:own!.position.x,z:own!.position.z,yaw:own!.rotation.y,speed:0}:{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y,speed:0};this.soft={throttle:0,steer:0};return {kind,label,to,body:b,gait:kind==='push'?{...PUSH,forward:1.35,back:1}:kind==='carry'?{...CARRY,forward:1.55,back:.9}:{...RUN,forward:1.9,back:1.1},size:kind==='push'?UNIT.r:.27,route,goal:g,fit:fit(b,g),back:false,verb:'',ready:false,own,clock:0,press:0,hold:false};}
 /** What the player can walk or roll into. */
 private rounds(h:Hands):Round[]{
  const out:Round[]=[],b=h.body,by=(p:T.Vector3)=>Math.abs(p.x-b.x)<3&&Math.abs(p.z-b.z)<3&&Math.abs(p.y-this.ground(b.x,b.z))<.4;
  this.kit.forEach((k,i)=>{if(k===h.own||!k.visible||!by(k.position))return;/* A bit more room round one that is on the move. */const r=this.held.has(i)&&this.up(k)<.03?.42:h.kind==='feet'?.29:.36;for(const s of [-.2,.2])out.push({x:k.position.x+Math.sin(k.rotation.y)*s,z:k.position.z+Math.cos(k.rotation.y)*s,r});});
  for(const c of this.spares)if(c!==h.own&&c.visible&&by(c.position))out.push({x:c.position.x,z:c.position.z,r:.27});
  for(const o of this.all)if(o!==this.me&&!(h.kind==='push'&&this.onto.has(o))&&by(o.root.position))out.push({x:o.root.position.x,z:o.root.position.z,r:.2});return out;
 }
 /** One step under the stick. A light is slow to get going, slow to stop and swings wide. */
 private handle(h:Hands,dt:number){
  let input=this.hand;h.clock+=dt;
  if(h.kind==='push'){const s=this.soft,to=(a:number,b:number,r:number)=>a+clamp(b-a,-r*dt,r*dt),more=Math.abs(input.throttle)>Math.abs(s.throttle);s.throttle=to(s.throttle,input.throttle,more?HEAVY.go:HEAVY.stop);s.steer=to(s.steer,input.steer,HEAVY.swing);input={...input,throttle:s.throttle,steer:s.steer};}
  const over=h.kind==='push'&&!h.box&&this.state.phase==='pods'&&h.body.z>EDGE-1.1,slow=h.kind==='push'&&h.fit.off<1?.55:over?OVER/h.gait.forward:1,moved=drive(h.body,input,{...h.gait,forward:h.gait.forward*slow},dt),eased=h.kind==='feet'||h.route.length>1||this.target>=0&&!h.box?moved:guide(moved,h.goal,dt);
  /* Between the sides of a lorry: they turn it straight again. */if(h.box){const o=h.box,at=h.goal.yaw,by=Math.atan2(Math.sin(eased.yaw-at),Math.cos(eased.yaw-at));h.body={...eased,x:clamp(eased.x,o.x0,o.x1),z:clamp(eased.z,o.z0,o.z1),yaw:h.kind==='push'?at+clamp(by,-.22,.22):eased.yaw};h.fit=fit(h.body,h.goal);return;}
  const {body,hit}=clear(this.lineUp(h,eased,dt),this.aboardOf>=0?[]:this.rounds(h),h.kind==='push'?this.blocks().filter(b=>!FRONT.includes(b)):this.blocks(),h.size,h.kind==='push'?GRIP:0,h.kind==='push'?.18:0);let out=body;
  if(h.kind==='push'){/* Eased out of somebody's way, never in one jump. */const mx=body.x-h.body.x,mz=body.z-h.body.z,far=Math.hypot(mx,mz),most=SHOVE*dt;if(far>most)out={...body,x:h.body.x+mx*most/far,z:h.body.z+mz*most/far};out=this.atEdge(h,out);/* Taken over with its back to the drop: brought in from there at a walk as well. */const ex=out.x-h.body.x,ez=out.z-h.body.z,e=Math.hypot(ex,ez);if(e>most)out={...out,x:h.body.x+ex*most/e,z:h.body.z+ez*most/e};}
  if(hit>.7&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.emit('knock');}
  h.body=out;
  while(h.route.length>1){const [p,q]=h.route,d=(r:Point)=>Math.hypot(r[0]-out.x,r[1]-out.z);if((h.back?out.z<p[1]+.3:d(p)<(h.kind==='push'?.85:.3))||!h.back&&d(q)<near(p,q)*.9&&Math.abs(q[0]-p[0])<.3){h.route.shift();h.back=false;}else break;}
  h.fit=fit(out,h.goal);
 }
 /** A helping hand on the way into a doorway that is moving: square up with it, and go along with it. */
 private lineUp(h:Hands,b:Body,dt:number):Body{
  const p=this.aboardOf>=0?this.aboardOf:this.target;if(h.kind!=='push'||p<0||h.back)return b;const in1=this.aboardOf>=0,x=this.door(p)+(in1?laneX(b.z):0),off=x-b.x;if(!in1&&(b.z<WAIT_Z-.7||Math.abs(off)>.5||Math.abs(b.yaw)>.6||!isOpen(x)))return b;
  /* Over the edge they have it straight for you; further in, past the bench, it is yours to steer. */const k=Math.min(1,dt*(in1?b.z<SILL+1?4:1.1:2));return {...b,x:b.x-CREEP*dt*(in1?1:.8)+off*k,yaw:b.yaw-(b.yaw-(in1?leanX(b.z):0))*k};
 }
 /** Behind the yellow, unless it is square in a doorway that is free. Inside, the walls are glass and go along with you. */
 private atEdge(h:Hands,b:Body):Body{
  const c=Math.cos(b.yaw),stop=EDGE-YELLOW+.12-Math.max(Math.abs(c)*NOSE+Math.abs(Math.sin(b.yaw))*(UNIT.w/2-.1),.2-c*GRIP),p=this.aboardOf;
  if(p>=0){const x=this.door(p);if(b.z<=stop){this.aboardOf=-1;this.taken.delete(p);return b;}const mid=x+laneX(b.z),to=b.z<SILL+.75?.2:.26;return {...b,x:clamp(b.x,mid-to,mid+to),z:Math.min(b.z,STAND_Z),yaw:clamp(b.yaw,-.2,.62)};}
  if(b.z<=stop)return b;const q=this.state.phase==='pods'?this.target:-1,x=q<0?99:this.door(q);
  if(q>=0&&!this.taken.has(q)&&this.seat[q]===null&&x<OPEN.from-.4&&x>OPEN.to+3.4&&Math.abs(x-b.x)<.3&&Math.abs(b.yaw)<.4){this.aboardOf=q;this.taken.set(q,this.me);return b;}
  if(this.time-this.yellowAt>4&&b.speed>.5&&q<0){this.yellowAt=this.time;this.emit('yellow');}this.soft.throttle=Math.min(this.soft.throttle,.25);return {...b,z:stop,speed:Math.min(b.speed,.4)};
 }
 /** Roll it there. True if the player brought it home; at any moment the crew can finish it, or hand it back. */
 private *push(a:Actor,id:number,route:readonly Point[],yaw:number,speed:number,to:string,ready:()=>boolean=()=>true,back=false,pod=-1):Generator<void,boolean,number>{
  const k=this.kit[id],goal:Goal={x:route.at(-1)![0],z:route.at(-1)![1],yaw};let left:Point[]=[...route];
  while(true){
   if(a===this.me&&!this.auto){
    const h=this.hands1('push',podLabel(id),to,goal,left,k);h.back=back&&left.length===route.length;if(h.back)this.aboardOf=pod;this.you=h;this.emit('yours');let on=0;
    while(!this.auto){const dt=yield;if(this.aboardOf>=0){const x=this.door(this.aboardOf);h.body.x+=-CREEP*dt;h.route[0]=[x,WAIT_Z-.45];if(x<OPEN.to+2)break;}const z0=h.body.z;this.handle(h,dt);if(h.back&&this.aboardOf>=0)h.body.x+=laneX(h.body.z)-laneX(z0);const b=h.body;this.moves.lay(k,b.x,b.z,b.yaw);this.moves.still(a,k,HOLD);on=h.fit.on&&Math.abs(b.speed)<.9&&ready()?on+dt:0;if(on>.2)break;}
    this.you=null;if(this.auto||this.aboardOf>=0){left=h.route;if(this.aboardOf>=0){this.aboardOf=-1;yield* this.drawOut(a,id,pod);left=left.slice(left.length>2?1:0);}back=false;continue;}
    const from=h.body;this.emit(h.fit.bang?'bang':'down');yield* tween(.3,u=>{this.moves.lay(k,lerp(from.x,goal.x,u),lerp(from.z,goal.z,u),spin(from.yaw,yaw,u));this.moves.still(a,k,HOLD);});return true;
   }
   const mineBack=()=>a===this.me&&!this.auto,last=left.at(-1)!;
   if(back){yield* this.drawOut(a,id,pod);back=false;left=left.slice(1);/* Not across the front until its place in line is ready. */yield* unless(this.until(a,()=>ready()&&!this.across(id),()=>this.moves.still(a,k,HOLD)),mineBack);this.going.add(id);continue;}
   // Up to the last corner, wait there for the way to be clear, then in.
   if(left.length>1){const lead=left.slice(0,-1),cut=yield* unless(this.seq(this.face(a,id,lead[0]),this.roll(a,id,lead,speed,false,!ready())),mineBack);if(cut){left=this.rest1(k,left);continue;}left=[last];}
   if(yield* unless(this.until(a,ready,()=>this.moves.still(a,k,HOLD)),mineBack))continue;
   if(yield* unless(this.seq(this.face(a,id,last),this.roll(a,id,[last],speed),this.swing(a,id,yaw)),mineBack))continue;return false;
  }
 }
 private *seq(...all:Script[]):Script{for(const s of all)yield* s;}
 private *face(a:Actor,id:number,to:Point):Script{const k=this.kit[id],d=Math.hypot(to[0]-k.position.x,to[1]-k.position.z);if(d<.1)return;const yaw=Math.atan2(to[0]-k.position.x,to[1]-k.position.z),off=Math.abs(Math.atan2(Math.sin(yaw-k.rotation.y),Math.cos(yaw-k.rotation.y)));if(off>.5)yield* this.swing(a,id,yaw);}
 /** What is left of a way from where a light has got to. */
 private rest1(k:T.Object3D,way:Point[]):Point[]{let out=way;while(out.length>1&&(near([k.position.x,k.position.z],out[0])<.9||near([k.position.x,k.position.z],out[1])<near(out[0],out[1])))out=out.slice(1);return out;}
 /** On your own feet to the next thing, and the button when you are there. */
 /** The last step or two to a light: hands go to it straight away, no standing back for a mate who is on the same job. */
 private *stepTo(a:Actor,x:number,z:number,yaw:number):Script{const p=a.root.position,x0=p.x,z0=p.z,y0=a.root.rotation.y;yield* tween(Math.max(.2,near([x0,z0],[x,z])/1.3,Math.abs(Math.atan2(Math.sin(yaw-y0),Math.cos(yaw-y0)))/4.5),u=>{p.x=lerp(x0,x,u);p.z=lerp(z0,z,u);p.y=this.ground(p.x,p.z);a.root.rotation.y=spin(y0,yaw,u);this.verbs.step(a);});}
 private *onFoot(a:Actor,at:()=>Point,yaw:()=>number,to:string,verb:Verb,ready:()=>boolean=()=>true,via:Point[]=[],here?:()=>boolean,over?:()=>boolean):Script{
  while(true){
   const [x,z]=at(),p=a.root.position;
   if(a===this.me&&!this.auto){
    const h=this.hands1('feet','',to,{x,z,yaw:yaw()},[]),up=this.out.find(w=>Math.abs(p.x-w.x)<LORRY.half&&p.z<w.tail&&p.z>w.tail-LORRY.body);h.verb=verb;if(up)h.box={x0:up.x-.9,x1:up.x+.9,z0:up.tail-LORRY.body+.3,z1:up.tail+LORRY.plate-.2};this.you=h;this.emit('yours');let look=0;
    while(!this.auto){const dt=yield;if(over?.()){this.you=null;return;}const [gx,gz]=at();h.goal={x:gx,z:gz,yaw:yaw()};look-=dt;if(look<=0){look=.25;const w=up?[]:this.way(a,[gx,gz]);h.route=w.length?w:[[gx,gz]];}
     this.handle(h,dt);const far=Math.hypot(h.body.x-p.x,h.body.z-p.z),u=Math.min(1,dt*5/Math.max(far,.001)),nx=lerp(p.x,h.body.x,u),nz=lerp(p.z,h.body.z,u);p.set(nx,this.ground(nx,nz),nz);a.root.rotation.y=h.body.yaw;this.verbs.step(a);h.ready=ready()&&(here?here():h.fit.off<.62);if(h.ready&&this.pressed){this.you=null;if(here)return;break;}}
    this.you=null;if(this.auto)continue;const [gx,gz]=at();const off=near([p.x,p.z],[gx,gz]);if(off>.05&&off<.66)yield* this.stepTo(a,gx,gz,yaw());else if(off>.05)yield* this.step1(a,[[gx,gz]],yaw());else yield* this.moves.turn(a,yaw());return;
   }
   const back=()=>a===this.me&&!this.auto;let cut=false;
   for(const v of via){cut=yield* unless(this.nav(a,v),back);if(cut)break;}if(cut)continue;
   if(yield* unless(this.until(a,ready),back))continue;const [ix,iz]=at(),off=near([a.root.position.x,a.root.position.z],[ix,iz]);if(to.startsWith('LIGHT')&&off>.05&&off<1.1){yield* this.stepTo(a,ix,iz,yaw());return;}if(yield* unless(this.nav(a,[ix,iz],yaw()),back))continue;return;
  }
 }
 /** The same with something in your arms. */
 private *carry(a:Actor,c:T.Object3D,route:readonly Point[],yaw:number,to:string,ready:()=>boolean=()=>true,at?:()=>Point):Script{
  let goal:Goal={x:route.at(-1)![0],z:route.at(-1)![1],yaw},hold=()=>this.moves.carryStep(a,c,HELD);let left=[...route];
  while(true){
   if(!this.auto){const h=this.hands1('carry','C16',to,goal,left,c);this.you=h;this.emit('yours');let on=0;
    while(!this.auto){const dt=yield;if(at){const [x,z]=at();h.goal=goal={x,z,yaw};h.route=[[x,z]];}this.handle(h,dt);a.root.position.set(h.body.x,this.ground(h.body.x,h.body.z),h.body.z);a.root.rotation.y=h.body.yaw;hold();on=h.fit.off<(at?.8:.5)&&ready()?on+dt:0;if(on>.15)break;}
    this.you=null;left=h.route;if(this.auto)continue;if(!at)yield* this.step1(a,[[goal.x,goal.z]],yaw,PACE.walk,hold);yield* this.moves.turn(a,yaw,hold);return;}
   const back=()=>!this.auto;let cut=false;while(left.length>1&&!cut){const w=this.way(a,left[0]);cut=yield* unless(this.step1(a,w,null,PACE.walk,hold),back);if(!cut)left=left.slice(1);}if(cut)continue;
   if(at){const [x,z]=[2,at()[1]];if(yield* unless(this.step1(a,this.way(a,[x,z]),yaw,PACE.walk,hold),back))continue;if(yield* unless(this.until(a,ready,hold),back))continue;return;}
   if(yield* unless(this.until(a,ready,hold),back))continue;if(yield* unless(this.step1(a,[left[0]],null,PACE.walk,hold),back))continue;yield* this.moves.turn(a,yaw,hold);return;
  }
 }
}
