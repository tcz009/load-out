import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import {CrewVerbs,V,clamp,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {CARRY,PUSH,RUN,clear,drive,fit,guide,type Body,type Fit,type Gait,type HandInput,type Round} from './hand-drive';
import {FAULT_POD,POD_COUNT,count,advanceNye,destination,diagnoseNye,faultPod,moveNye,nextTruck,podLabel,repairNye,returnNyeSpare,truckOf,truckIds,truckOrder,variantOf,type NyeState} from './nye-state';
import {Passing} from './passing';
import {RiversideMoves,Track,type Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {AISLE,BAR,BEHIND,CREEP,DESK_SPOT,DOOR,EARLY_HOME,EARLY_OUT,EDGE,FRONT,FURNITURE,GRIP,GROUPS,OPEN,PACE,PITCH,PLACES,SILL,SPARES,STAND_Z,STIFF,TRUCK,TRUCKS,UNIT,WAIT_Z,YELLOW,YOURS,bed,beforeOf,doorX,groundAt,groupOf,isOpen,laneOf,lateStart,order,packOrder,podAt,post,rampBlock,restAt,rowZ,spareSpot,tidy,truckBlock,truckSpot,truckX,unitX,waitSpots,watch,yours,type Goal} from './wheelie-plan';
/** The whole Big Wheelie shift with nothing drawn: who has hold of which light,
 * where the wheel is, and what the player's stick does. The picture is made from
 * this, and a test can play a shift through it in seconds. */
const PI=Math.PI,near=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export type Verb='WAVE IN'|''|'TAKE HOLD'|'BRAKE ON'|'PICK UP'|'PLUG IN'|'LIGHT IT UP'|'CHECK IT'|'SEND IT';
/** What is in the player's hands, or under their feet. */
export type Hands={kind:'push'|'feet'|'carry'|'signal';label:string;to:string;body:Body;gait:Gait;size:number;route:Point[];goal:Goal;fit:Fit;/** The first corner is behind you: draw it back out by the bar. */back:boolean;verb:Verb;/** The button would do something now. */ready:boolean;own?:T.Object3D;clock:number;press:number;hold:boolean};
export type Touch={on:'bar'|'front'|'case'|'plug';id:number}|{on:'desk'|'stop'|'come'}|null;
export type ShiftEvent='yours'|'bang'|'down'|'brake'|'knock'|'yellow'|'wrong'|'grab'|'missed'|'stiff'|'behind'|'last'|'round'|'landed'|'phase'|'case'|'wrong-case'|'fixed'|'truck-in'|'truck-out'|'ramp';
export type Wagon={away:number;ramp:number;door:number;here:boolean;busy:boolean};
/** Watches a script, and drops it the moment something changes. True if it was dropped. */
function* unless(s:Script,stop:()=>boolean):Generator<void,boolean,number>{let r=s.next(0);while(!r.done){const dt=yield;if(stop())return true;r=s.next(dt);}return false;}
/** Who is who, all night: the player, three on the lights, one inside the pods, one at the doorway, one watching the edge, security. */
/** No pod changes nearer than this, and none that is in the picture. */const SIGHT=14,TURN=5.5,/** How high the bottom of a spare case is carried. */HELD=.82,SHOVE=3,PUSHERS=3,INSIDE=4,GUIDE=5,LOOKOUT=6,SECURITY=7,NOSE=UNIT.l/2,HEAVY={go:1.5,stop:2.1,swing:3.4};
export class WheelieShift{
 readonly verbs:CrewVerbs;readonly crew:Actor[];readonly all:Actor[];readonly moves:RiversideMoves;private readonly people:ReturnType<typeof makeMojoCrew>[]=[];
 readonly kit:T.Object3D[]=[];readonly spares:T.Object3D[]=[];readonly loaded=new Set<Actor>();readonly wagons:Wagon[];
 /** How far the wheel has crept, in pods. It never stops. */
 turn=0;time=0;/** Which light is in which pod. */readonly seat:(number|null)[]=Array(POD_COUNT).fill(null);/** Somebody is on their way in or out with a light. */private readonly taken=new Map<number,Actor>();
 /** The pod the player is heading for, and the one their light is in the doorway of. */target=-1;aboardOf=-1;/** The pod with somebody inside, ready for the player's light. */private host=-1;/** The guide last held a hand up. */heldUpAt=-99;private first=11;/** How many the player has put in, and what has been said about the wait and the last one. */private mineIn=0;private slow=false;private calling=false;
 state:NyeState;you:Hands|null=null;hand:HandInput={throttle:0,steer:0,spray:false};/** The crew have the player's job as well. */auto=false;/** What the player's own person is on now. */move='';
 /** The picture says which pods can be seen just now. */seen?:(p:number)=>boolean;
 onEvent?:(e:ShiftEvent,id?:number)=>void;onChange?:()=>void;/** Times somebody had to go straight because no way round was found. */lost=0;
 /** Round each other in the open; between rails, on ramps and in pods everybody keeps to their line. */
 readonly passing:Passing;
 private readonly scripts=new Map<Actor,Script>();private readonly claimed=new Set<number>();private readonly held=new Map<number,{actor:Actor;turn:number}>();private tickets=0;private readonly done=new Set<number>();private readonly rampOf=new Map<string,Actor>();private readonly wagonJobs=new Map<number,Script>();
 private pressed=false;private wasDown=false;private knockAt=-9;private yellowAt=-9;private soft={throttle:0,steer:0};private casesBack=0;private cheerAt=-99;private readonly paused=new Map<Actor,number>();
 constructor(state:NyeState){
  this.state=tidy(state);for(let i=0;i<4;i++)this.people.push(makeMojoCrew('crew',2));this.all=this.people.flatMap(p=>p.actors);this.crew=this.all;
  this.verbs=new CrewVerbs(()=>[],()=>{});this.moves=new RiversideMoves(this.verbs,this.crew,this.loaded,{ground:groundAt,around:c=>[...c]});
  for(let i=0;i<POD_COUNT;i++)this.kit.push(new T.Group());for(let i=0;i<SPARES.length;i++)this.spares.push(new T.Group());
  this.wagons=TRUCKS.map(()=>({away:0,ramp:0,door:1,here:true,busy:false}));this.passing=new Passing(this.all,{busy:a=>this.inOpen(a),loaded:a=>this.loaded.has(a)||!this.inOpen(a),yours:a=>a===this.me&&!!this.you,solid:(x,z)=>this.inSolid(x,z),kit:()=>this.kit.filter(k=>k.visible).map(k=>{const id=this.kit.indexOf(k);return {rolling:this.held.has(id)&&this.moving(id),x:k.position.x,y:k.position.y,z:k.position.z,yaw:k.rotation.y,halfX:UNIT.w/2,halfZ:UNIT.l/2};})});this.reset();
 }
 /** On the flat with nothing in hand, and not squeezed past a light. */
 private inOpen(a:Actor){const p=a.root.position;return this.crew.includes(a)&&p.y<.03&&p.z<EDGE-.3;}
 private inSolid(x:number,z:number){const m=.17;return z>EDGE-YELLOW||this.solid.some(b=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m);}
 private solid:Block[]=[];
 /** Whoever has hold of this light. */
 holder(id:number):Actor|undefined{return this.held.get(id)?.actor;}
 get me(){return this.crew[0];}
 /** What somebody's hands are on, for the picture to put real hands there. Nothing: they hang, or go where the pose has them. */
 touching(a:Actor):Touch{
  const front=this.fronts.get(a);if(front!==undefined)return {on:'front',id:front};if(a===this.atDesk)return {on:'desk'};const hail=this.hails.get(a);if(hail)return {on:hail};if(!this.loaded.has(a))return null;
  for(const [id,h] of this.held)if(h.actor===a)return {on:'bar',id};
  const p=a.root.position,i=this.spares.map((c,i)=>({i,d:Math.hypot(c.position.x-p.x,c.position.z-p.z)})).sort((q,r)=>q.d-r.d)[0];return i&&i.d<1.1?{on:a===this.plugging?'plug':'case',id:i.i}:null;
 }
 private readonly fronts=new Map<Actor,number>();private readonly hails=new Map<Actor,'stop'|'come'>();private atDesk:Actor|null=null;private plugging:Actor|null=null;
 /** The player's own hands are full: taking hold, letting go, brake on. */
 get busy(){return this.loaded.has(this.me);}
 dispose(){for(const p of this.people)p.dispose();}
 // ---- where everything is for a saved job ------------------------------------
 /** Everything and everybody put where the saved job says. */
 reset(){
  const s=this.state;this.scripts.clear();this.claimed.clear();this.held.clear();this.done.clear();this.early.clear();this.packing.clear();this.loaded.clear();this.rampOf.clear();this.waits.clear();this.wagonJobs.clear();this.taken.clear();this.fronts.clear();this.hails.clear();this.going.clear();this.atDesk=this.plugging=null;this.target=this.aboardOf=this.host=-1;this.you=null;this.move='';this.mineIn=0;this.slow=this.calling=false;this.sitDown();this.soft={throttle:0,steer:0};
  this.kit.forEach((k,id)=>this.put(k,restAt(s,id)));
  this.wagons.forEach((w,t)=>{const left=truckIds(t,variantOf(s)).some(i=>s.stock[i]==='truck'),here=s.phase==='unload'?left:s.phase==='pack'?true:s.phase==='dispatch'?!s.sent.includes(t):false;Object.assign(w,{here,away:0,ramp:here?1:0,door:here?1:0,busy:false});});
  this.kit.forEach((k,id)=>{k.visible=this.wagons[truckOf(id,variantOf(s))].here||!['truck','packed'].includes(s.stock[id]);});
  this.headStart();
  this.casesBack=s.spare==='returned'?1:0;this.spares.forEach((c,i)=>{const [x,z]=spareSpot(i);c.position.set(x,0,z);c.rotation.set(0,-PI/2,0);c.visible=variantOf(s)==='midnight-recovery';});if(s.spare==='returned')this.spares.forEach((c,i)=>{this.caseOn(c,i);c.visible=c.visible&&this.wagons[truckOf(FAULT_POD,variantOf(s))].here;});
  this.crew.forEach((a,i)=>{const p=this.station(i);a.root.visible=true;this.verbs.place(a,p.x,p.z,p.yaw);this.scripts.set(a,i?this.hand1(a,i):this.mine());});this.halfUp();
 }
 /** Only the last two still on a truck, and one is yours: you start on your way up for it. */
 private halfUp(){
  const s=this.state,v=variantOf(s),last=order(s).filter(i=>s.stock[i]==='truck'),id=s.phase==='unload'&&last.length<3?last.find(i=>yours(s,i)):undefined;if(id===undefined||this.auto)return;
  const x=truckSpot(truckOf(id,v),bed(id,v))[0];this.verbs.place(this.me,x,-13,PI);this.me.root.position.y=groundAt(x,-13);
 }
 /** The first trucks home were loaded while the sky was still going. The saved job counts those lights as out of their pods; they are counted home with the rest. */
 private headStart(){
  const s=this.state,v=variantOf(s),ids=packOrder(s).slice(0,EARLY_HOME);if(s.phase!=='strike'||count(s,'returned')<EARLY_OUT||ids.some(id=>s.stock[id]!=='returned'))return;
  for(const id of ids){this.packing.add(id);this.early.add(id);this.put(this.kit[id],restAt(s,id,'packed'));this.kit[id].visible=true;Object.assign(this.wagons[truckOf(id,v)],{here:true,away:0,ramp:1,door:1});}
 }
 /** On a truck, counted yet or not. */
 aboardTruck(id:number){return this.stowed(id);}
 /** The truck still being unloaded, or -1. */
 private unloading(){const id=order(this.state).find(i=>this.state.stock[i]==='truck');return id===undefined?-1:truckOf(id,variantOf(this.state));}
 /** Where somebody with nothing to do stands. Both ends of the platform are watched: security at the player's end, the desk hand at the other when not pushing. */
 private station(n:number):Goal{
  const p=this.state.phase;if(n===SECURITY)return {x:DESK_SPOT.x,z:DESK_SPOT.z+1.7,yaw:-PI/2};if(n===LOOKOUT)return {x:-10,z:EDGE-1.2,yaw:PI/2+.5};
  if(p==='pods'){if(n===INSIDE)return {x:6.9,z:EDGE-.95,yaw:0};if(n===GUIDE)return {x:.05,z:EDGE-.66,yaw:PI/2-.35};}
  return p==='ready'||p==='show'?watch(n):post(n,p==='unload'?this.unloading():-1);
 }
 private put(k:T.Object3D,p:{x:number;y:number;z:number;yaw:number}){k.rotation.order='YXZ';k.position.set(p.x,p.y,p.z);k.rotation.set(0,p.yaw,0);}
 /** On the bed beside the cab, behind the last lights. */
 private caseOn(c:T.Object3D,i:number){const t=truckOf(FAULT_POD,variantOf(this.state));c.position.set(truckX(t)+(i-1)*.72,TRUCK.deck,TRUCK.tail-.15);c.rotation.set(0,0,0);}
 get spareTruck(){return truckOf(FAULT_POD,variantOf(this.state));}
 // ---- one step ----------------------------------------------------------------
 step(dt:number){
  this.time+=dt;this.verbs.tick(dt);this.solid=this.blocks();const down=this.hand.spray;this.pressed=down&&!this.wasDown;this.wasDown=down;
  for(const [t,s] of [...this.wagonJobs])if(s.next(dt).done)this.wagonJobs.delete(t);
  this.turn+=CREEP/PITCH*dt;this.wheel();this.wagonsMove();
  for(const a of this.crew){
   const yaw=a.root.rotation.y;this.scripts.get(a)!.next(dt);if(this.loaded.has(a)||a===this.me&&this.you)continue;
   // Nobody spins round a corner: a quick step round is as fast as it goes.
   const by=Math.atan2(Math.sin(a.root.rotation.y-yaw),Math.cos(a.root.rotation.y-yaw));if(Math.abs(by)>TURN*dt)a.root.rotation.y=yaw+Math.sign(by)*TURN*dt;
  }
  this.passing.update(dt);
  this.seated();
 }
 private emit(e:ShiftEvent,id?:number){this.onEvent?.(e,id);}
 // ---- the wheel ---------------------------------------------------------------
 /** Where a pod's doorway is along the platform now, and the number on the pod. */
 door(p:number){return doorX(p,this.turn);}
 number(p:number){return (p+this.first)%POD_COUNT+1;}
 /** The pod with the dead cue. */
 get dark(){return (FAULT_POD-this.first+POD_COUNT)%POD_COUNT;}
 private seated(){this.seat.forEach((id,p)=>{if(id===null||this.held.has(id))return;const q=podAt(p,this.turn),k=this.kit[id];k.visible=true;k.position.set(q.x,q.y,STAND_Z);k.rotation.set(0,0,0);});}
 /** Lights in their pods for a saved job, and the next pod with something to do just coming along. */
 private sitDown(){
  const s=this.state,inside=order(s).filter(id=>s.stock[id]==='pod').sort((a,b)=>s.phase==='strike'?this.row(a)-this.row(b):0),out=s.phase==='strike'?POD_COUNT-inside.length:0;this.seat.fill(null);inside.forEach((id,i)=>{this.seat[out+i]=id;});
  this.first=11;this.turn=(s.phase==='pods'||s.phase==='unload'?inside.length:out)-9/PITCH;if(s.phase==='show')this.bringRound();
 }
 /** The dark one is a little way off, and on its way. Only the numbers change, and only while nobody can see them. */
 private bringRound(){let best=0,far=99;for(let p=0;p<POD_COUNT;p++){const d=this.door(p)-(OPEN.from+CREEP*20);if(d>=0&&d<far){far=d;best=p;}}this.first=(FAULT_POD-best+POD_COUNT)%POD_COUNT;}
 /** One turn of the wheel does them all. A pod that got by comes along again next, not a whole turn later: which of
  * the pods out of sight has its light in is changed before any of them comes back into sight. */
 private wheel(){
  const s=this.state;if(s.phase==='show'&&faultPod(s)!==null&&this.time-this.cheerAt>6&&this.door(this.dark)<-3.5&&!this.taken.has(this.dark)){this.bringRound();this.emit('round');}
  if(!['unload','pods','strike'].includes(s.phase))return;const hidden=(p:number)=>Math.abs(this.door(p))>SIGHT&&!this.taken.has(p)&&!this.seen?.(p),pods=this.seat.map((_,p)=>p).filter(hidden),next=pods.filter(p=>this.door(p)>0).sort((a,b)=>this.door(a)-this.door(b))[0];if(next===undefined||this.door(next)>25)return;
  const swap=(q:number|undefined)=>{if(q===undefined||q===next)return;[this.seat[next],this.seat[q]]=[this.seat[q],this.seat[next]];};
  if(s.phase!=='strike'){
   // Once a night a full one comes in between, and the player's is a bit behind.
   const empty=pods.filter(p=>this.seat[p]===null).length,want=empty!==BEHIND||this.seat[(next+POD_COUNT-1)%POD_COUNT]!==null;if((this.seat[next]===null)!==want)swap(pods.find(p=>(this.seat[p]===null)===want));}
  else swap(pods.filter(p=>this.seat[p]!==null).sort((a,b)=>this.seat[a]!-this.seat[b]!)[0]);
 }
 /** A pod at `x`, or just about to be, that nobody else is on: with its light in, or without. */
 private along(x:number,full:boolean,early=.4):number{return this.seat.findIndex((id,p)=>{const d=this.door(p)-x;return d>-.06&&d<early&&(id!==null)===full&&!this.taken.has(p)&&isOpen(this.door(p));});}
 /** The one the player can still get to in good time. */
 private nextFor(b:{x:number;z:number},full:boolean,was:number):number{
  const ok=(p:number,slack:number)=>{const x=this.door(p);return (this.seat[p]!==null)===full&&(!this.taken.has(p)||this.taken.get(p)===this.me)&&x>YOURS.to-slack&&x<30&&x-CREEP*(Math.hypot(x-b.x,WAIT_Z-b.z)-1)/(full?PACE.walk:PACE.push)>YOURS.to+.4-slack;};
  // The one with somebody waiting inside to take the front, unless you are already lining up for another.
  if(this.host>=0&&ok(this.host,.8)&&(was<0||Math.abs(b.z-(full?EDGE-1:WAIT_Z))>1.6))return this.host;if(was>=0&&ok(was,.8))return was;return this.seat.map((_,p)=>p).filter(p=>ok(p,0)).sort((a,c)=>this.door(a)-this.door(c))[0]??-1;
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
  const track=new Track([[q.x-this.door(p),q.z],...points]);let d=0;
  while(d<track.length){const dt=yield;d=Math.min(track.length,d+dt*speed*Math.min(1,.35+(track.length-d)*1.6));const n=track.at(d);q.set(this.door(p)+n.x,0,n.z);a.root.rotation.y=spin(a.root.rotation.y,n.yaw,Math.min(1,dt*9));step();}
  if(yaw!==null)yield* this.aboard(p,this.moves.turn(a,yaw,step),a.root);
 }
 /** Trucks leave when they are empty and come back when there is something to put on them. */
 private wagonsMove(){
  const s=this.state,v=variantOf(s);
  TRUCKS.forEach(t=>{const w=this.wagons[t];if(this.wagonJobs.has(t))return;const ids=truckIds(t,v);
   if(['unload','pods','ready'].includes(s.phase)&&w.here&&ids.every(i=>!['truck'].includes(s.stock[i]))&&!this.onRamp(t))this.wagonJobs.set(t,this.drive(t,false));
   if((s.phase==='pack'||s.phase==='strike'&&count(s,'returned')>=8+truckOrder(s).indexOf(t)*6)&&!w.here)this.wagonJobs.set(t,this.drive(t,true));
   if((s.phase==='dispatch'||s.phase==='complete')&&w.here&&s.sent.includes(t))this.wagonJobs.set(t,this.drive(t,false));});
 }
 private onRamp(t:number){return this.crew.some(a=>Math.abs(a.root.position.x-truckX(t))<1.5&&a.root.position.z<TRUCK.foot+.3)||[...this.held.keys()].some(id=>Math.abs(this.kit[id].position.x-truckX(t))<1.6&&this.kit[id].position.z<TRUCK.foot+.8);}
 private *drive(t:number,back:boolean):Script{
  const w=this.wagons[t],v=variantOf(this.state),cargo=()=>back?[]:[...truckIds(t,v).filter(i=>this.state.stock[i]==='packed').map(i=>this.kit[i]),...(this.state.spare==='returned'&&t===this.spareTruck?this.spares:[])],load=cargo(),z=load.map(k=>k.position.z);
  if(back){Object.assign(w,{here:true,away:46,ramp:0,door:0});this.emit('truck-in',t);yield* tween(5.5,u=>{w.away=46*(1-u)**2;},false);w.away=0;yield* tween(.8,u=>{w.door=u;});this.emit('ramp',t);yield* tween(.8,u=>{w.ramp=u;});return;}
  while(this.onRamp(t))yield;this.emit('ramp',t);yield* tween(.8,u=>{w.ramp=1-u;});yield* tween(.8,u=>{w.door=1-u;});this.emit('truck-out',t);yield* tween(4.6,u=>{w.away=46*u*u;load.forEach((k,i)=>{k.position.z=z[i]-w.away;});},false);w.here=false;for(const k of load)k.visible=false;
 }
 // ---- the saved job moves on ---------------------------------------------------
 /** A light is down where it belongs. It is counted as soon as the job can count it. */
 private land(id:number,byHand:boolean){if(this.state.phase==='strike'&&this.packing.has(id)){this.early.add(id);if(byHand)this.hands.add(id);this.emit('landed',id);return;}this.done.add(id);if(byHand)this.hands.add(id);this.emit('landed',id);for(const i of order(this.state)){if(!this.done.has(i))continue;const s=this.state,next=moveNye(s,i,destination(s,i),!this.hands.has(i));if(next.mistakes!==s.mistakes)continue;this.done.delete(i);this.hands.delete(i);this.to(next);}}
 private readonly hands=new Set<number>();
 /** On a truck already while the last ones are still coming out of the pods. Counted when the job gets to packing. */
 private readonly early=new Set<number>();private readonly packing=new Set<number>();
 private stowed(id:number){return this.state.stock[id]==='packed'||this.early.has(id)||this.state.phase==='pack'&&this.done.has(id);}
 private to(next:NyeState){const was=this.state.phase;this.state=next;if(was!==next.phase){this.claimed.clear();this.emit('phase');}this.onChange?.();if(was!==next.phase&&next.phase==='pack'&&this.early.size){const [first,...rest]=this.early;this.early.clear();for(const i of rest)this.done.add(i);this.land(first,false);}}
 /** The show is over: everybody back to work. */
 endShow(){if(this.state.phase!=='show'||faultPod(this.state)!==null)return;this.to(lateStart(advanceNye(this.state)));this.sitDown();this.kit.forEach((k,id)=>{if(this.state.stock[id]==='returned')this.put(k,restAt(this.state,id));});this.headStart();}
 lightUp(){if(this.state.phase!=='ready')return;this.cheerAt=this.time;this.bringRound();this.to(advanceNye(this.state));}
 // ---- getting about -------------------------------------------------------------
 blocks():Block[]{const out:Block[]=[...FURNITURE,...FRONT];TRUCKS.forEach(t=>{const w=this.wagons[t];if(w.here||this.wagonJobs.has(t)){out.push(truckBlock(t),rampBlock(t));}});return out;}
 private solids():PedestrianSolid[]{
  const out=this.blocks().map((b,i)=>({id:'b'+i,x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,halfX:(b.x1-b.x0)/2,halfZ:(b.z1-b.z0)/2,yaw:0}));
  this.kit.forEach((k,id)=>{const h=this.held.get(id);if(!k.visible||k.position.y>.02||h&&this.moving(id))return;out.push({id:'u'+id,x:k.position.x,z:k.position.z,halfX:UNIT.w/2,halfZ:UNIT.l/2,yaw:k.rotation.y});});
  this.spares.forEach((c,i)=>{if(c.visible&&c.position.y<.02)out.push({id:'c'+i,x:c.position.x,z:c.position.z,halfX:.3,halfZ:.3,yaw:0});});
  for(const n of [GUIDE,LOOKOUT,SECURITY]){const o=this.all[n],p=o.root.position,at=this.station(n);if(near([p.x,p.z],[at.x,at.z])>.1)continue;out.push({id:'op'+p.x,x:p.x,z:p.z,halfX:.2,halfZ:.2,yaw:0});}return out;
 }
 private speeds=new Map<number,{x:number;z:number;at:number}>();
 /** Rolling now, or only being held? */
 private moving(id:number){const k=this.kit[id].position,s=this.speeds.get(id);if(!s||Math.hypot(k.x-s.x,k.z-s.z)>.04){this.speeds.set(id,{x:k.x,z:k.z,at:this.time});return true;}return this.time-s.at<.35;}
 /** On foot, round everything that stands still. */
 private way(a:Actor,to:Point):Point[]{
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
 private lightAhead(a:Actor){const p=a.root.position,y=a.root.rotation.y,f=[Math.sin(y),Math.cos(y)];for(const [id,h] of this.held){if(h.actor===a||!this.moving(id))continue;const k=this.kit[id].position,x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<(p.z<AISLE+.1?2.2:1.6)&&Math.abs(k.y-p.y)<.3&&x*f[0]+z*f[1]>-.15)return true;}return false;}
 /** Walking on to a light that has stopped since they set off: look again. */
 private lightUnder(a:Actor,to:Point){const p=a.root.position,y=a.root.rotation.y;for(const [id,o] of this.kit.entries()){if(!o.visible||this.held.get(id)?.actor===a)continue;const k=o.position;if(!this.held.has(id)){const dx=p.x+Math.sin(y)*.3-k.x,dz=p.z+Math.cos(y)*.3-k.z,c=Math.cos(o.rotation.y),n=Math.sin(o.rotation.y);if(Math.abs(k.y-p.y)<.3&&near(this.moves.behind(o,BAR),to)>.15&&Math.abs(dx*c-dz*n)<UNIT.w/2&&Math.abs(dx*n+dz*c)<UNIT.l/2)return true;continue;}const x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<.6&&Math.abs(k.y-p.y)<.3&&x*Math.sin(y)+z*Math.cos(y)>.2)return true;}return false;}
 private *nav(a:Actor,to:Point,face:number|null=null,speed:number=PACE.walk):Script{
  // Looked at again as they go: what stood in the way may have moved, and something else may stand there now.
  for(let tries=0;tries<400&&near([a.root.position.x,a.root.position.z],to)>.06;tries++){const p=a.root.position,x=p.x,z=p.z;let t=0;while(this.lightAhead(a)&&t<2.5){t+=yield;this.verbs.step(a);}
   const cut=yield* unless(this.step1(a,this.way(a,to),null,speed),()=>Math.hypot(p.x-x,p.z-z)>2.8&&near([p.x,p.z],to)>1.2||t<2.5&&this.lightAhead(a)||Math.hypot(p.x-x,p.z-z)>.1&&this.lightUnder(a,to));if(!cut)break;if(Math.hypot(p.x-x,p.z-z)<.3){let r=.35;while(r>0){r-=yield;this.verbs.step(a);}}}
  if(face!==null)yield* this.moves.turn(a,face);
 }
 private *until(a:Actor,ok:()=>boolean,pose=()=>this.verbs.step(a)):Script{while(!ok()){yield;pose();}}
 /** Something with wheels in front that set off earlier, or somebody on foot just ahead of the nose. */
 private blocked(id:number,a:Actor,backwards=false):boolean{
  const k=this.kit[id].position,mine=this.held.get(id)!.turn,p=a.root.position,way=backwards?-1:1,l=Math.hypot(k.x-p.x,k.z-p.z)||1,dx=(k.x-p.x)/l*way,dz=(k.z-p.z)/l*way,wait=this.paused.get(a)??0,turn=this.state.phase==='unload'&&this.rampOf.get('m'+truckOf(id,variantOf(this.state)))===a;
  for(const [o,h] of this.held){if(o===id||h.turn>mine&&(h.actor!==this.me||this.auto))continue;/* It is your turn down this ramp: the one still up there is waiting for you. */if(turn&&this.kit[o].position.y>.3)continue;/* Still waiting at the edge for this one to go. */if(this.going.has(id)&&!this.going.has(o)&&this.kit[o].position.z>3.5)continue;const q=this.kit[o].position,x=q.x-k.x,z=q.z-k.z,d=Math.hypot(x,z);if(d<1.75&&!(q.y>.05&&k.y<.02)&&x*dx+z*dz>-.35*d)return true;}
  // Going backwards it is your own back that gets there first.
  const n=backwards?p:k;
  if(wait<5)for(const o of this.all){if(o===a||!o.root.visible)continue;const q=o.root.position,x=q.x-n.x,z=q.z-n.z,f=x*dx+z*dz,side=Math.abs(x*dz-z*dx);if(Math.abs(q.y-p.y)<.3&&f>-.1&&f<(backwards?.85:1.05)&&side<.62){this.paused.set(a,wait+1/40);return true;}}
  this.paused.set(a,Math.max(0,wait-1/80));return false;
 }
 private *hold(a:Actor,id:number):Script{const [x,z]=this.moves.behind(this.kit[id],BAR),p=a.root.position,to=this.kit[id].rotation.y;if(Math.abs(Math.atan2(Math.sin(to-a.root.rotation.y),Math.cos(to-a.root.rotation.y)))>.4)yield* this.moves.turn(a,to);const from=p.clone(),yaw=a.root.rotation.y,y=groundAt(x,z);if(Math.hypot(p.x-x,p.z-z)>.02)yield* tween(.2,u=>{p.set(lerp(from.x,x,u),lerp(from.y,y,u),lerp(from.z,z,u));a.root.rotation.y=spin(yaw,to,u);this.verbs.step(a);});this.loaded.add(a);this.held.set(id,{actor:a,turn:this.tickets++});this.emit('grab',id);yield* this.moves.takeHold(a,this.kit[id],BAR);}
 private *drop(a:Actor,id:number):Script{yield* this.moves.letGo(a,this.kit[id],BAR);this.loaded.delete(a);this.held.delete(id);this.going.delete(id);}
 /** Foot on the brake: hands stay on the bar while one foot goes down on it. */
 private *brake(a:Actor,id:number):Script{const k=this.kit[id];this.emit('brake',id);yield* tween(.4,()=>this.moves.still(a,k,BAR));}
 private roll(a:Actor,id:number,route:readonly Point[],speed:number,backwards=false,stop=true){return this.moves.roll(a,this.kit[id],BAR,route,speed,backwards,stop,()=>this.blocked(id,a,backwards));}
 private swing(a:Actor,id:number,yaw:number){return this.moves.swing(a,this.kit[id],BAR,yaw);}
 // ---- a light, off the truck to the line ------------------------------------------
 private readonly waits=new Map<Actor,Point>();
 private lane(id:number){return laneOf(id,variantOf(this.state));}
 private row(id:number){return groupOf(id,variantOf(this.state));}
 /** The one ahead of it in its line, or -1. */
 private ahead(id:number){return beforeOf(id,variantOf(this.state));}
 private slotFree(id:number){const g=this.row(id);if(!g)return true;const before=this.ahead(id);return this.state.stock[before]!=='truck'&&!this.held.has(before)||this.done.has(before)&&!this.held.has(before);}
 private *unload(a:Actor,id:number):Script{
  const s=this.state,t=truckOf(id,variantOf(s)),j=truckIds(t,variantOf(s)).indexOf(id),col=t+':'+j%2,[x,z]=truckSpot(t,j),foot=TRUCK.foot,k=this.kit[id],sx=unitX(this.lane(id)),sz=rowZ(this.row(id));
  // Not before the one that goes in front of it is on its way: nobody can pull round it.
  const ahead=truckIds(t,variantOf(s))[j-2],clear=()=>!this.rampOf.has(col)&&(ahead===undefined||this.kit[ahead].position.z>foot)&&(this.row(id)===0||this.slotFree(id)||this.held.has(this.ahead(id))&&this.kit[this.ahead(id)].position.z>AISLE+.3);
  if(!clear()){const spot=waitSpots(t).find(p=>![...this.waits].some(([o,q])=>o!==a&&near(p,q)<.5))!;this.waits.set(a,spot);yield* this.nav(a,spot,0);yield* this.until(a,clear);this.waits.delete(a);}
  this.rampOf.set(col,a);const on=a.root.position;if(on.z>foot||Math.abs(on.x-x)>.2)yield* this.nav(a,[x,foot+.35]);yield* this.step1(a,[[x,z+GRIP]],PI);yield* this.hold(a,id);const mouth='m'+t;yield* this.until(a,()=>!this.rampOf.has(mouth)&&!this.crossing(id,x),()=>this.moves.still(a,k,BAR));this.rampOf.set(mouth,a);
  yield* this.roll(a,id,[[x,foot+.95]],PACE.push,true);const way:Point[]=[[sx,AISLE],[sx,sz]],b=this.kit[id].position;
  // Nobody gets swung into: whoever is squeezing by goes first.
  let held=0;while(held<3&&(this.all.some(o=>o!==a&&!this.loaded.has(o)&&near([o.root.position.x,o.root.position.z],[b.x,b.z])<1.25)||[...this.held].some(([o,h])=>o!==id&&h.turn<this.held.get(id)!.turn&&near([this.kit[o].position.x,this.kit[o].position.z],[b.x,b.z])<1.45))){held+=yield;this.moves.still(a,k,BAR);}yield* this.swing(a,id,Math.atan2(sx-b.x,AISLE-b.z));
  const go=this.push(a,id,way,0,PACE.push,'LINE '+(this.lane(id)+1),()=>this.slotFree(id)),free=()=>{if(Math.hypot(k.position.x-x,k.position.z-foot-.95)>1.15)for(const w of [col,mouth])if(this.rampOf.get(w)===a)this.rampOf.delete(w);};
  let r=go.next(0);while(!r.done){const dt=yield;free();r=go.next(dt);}for(const w of [col,mouth])if(this.rampOf.get(w)===a)this.rampOf.delete(w);yield* this.drop(a,id);this.land(id,r.value);
 }
 // ---- the line to a pod --------------------------------------------------------------
 private *reach(a:Actor,id:number):Script{yield* this.onFoot(a,()=>this.moves.behind(this.kit[id],BAR),()=>this.kit[id].rotation.y,'YOUR LIGHT','TAKE HOLD');yield* this.hold(a,id);}
 /** Where this person waits for a pod: the player's end for the player, a place each for the crew. */
 private place(a:Actor):number{return a===this.me?YOURS.at:PLACES[this.crew.indexOf(a)-1];}
 /** The nearest light with a clear way out of its line, front rows first. */
 private pick(x:number,mine:boolean):number{
  const s=this.state,free=s.stock.flatMap((q,id)=>q==='staged'&&!this.claimed.has(id)&&!this.done.has(id)?[id]:[]);if(!free.length)return -1;/* The last one is the player's. */if(!mine&&!this.auto&&free.length===1)return -1;const clear=(id:number)=>{for(let i=this.ahead(id);i>=0;i=this.ahead(i))if((s.stock[i]==='staged'&&!this.done.has(i))&&!(this.held.has(i)&&this.kit[i].position.z>.4))return false;return true;};
  const row=Math.min(...free.map(i=>this.row(i)));return free.filter(id=>this.row(id)<=row+1&&clear(id)).sort((a,b)=>this.row(a)-this.row(b)||Math.abs(unitX(this.lane(a))-x)-Math.abs(unitX(this.lane(b))-x))[0]??-1;
 }
 private *load(a:Actor,id:number):Script{
  if(a===this.me)yield* this.reach(a,id);else{yield* this.nav(a,this.moves.behind(this.kit[id],BAR),0);yield* this.hold(a,id);}
  const byHand=yield* this.pushIn(a,id),p=this.seat.length?this.podWith(a):-1,k=this.kit[id];
  this.emit('brake',id);yield* this.aboard(p,tween(.45,()=>this.moves.still(a,k,BAR)),a.root,k);yield* this.aboard(p,this.moves.letGo(a,k,BAR),a.root,k);
  this.loaded.delete(a);this.held.delete(id);this.seat[p]=id;if(byHand)this.mineIn++;this.land(id,byHand);yield* this.stepOut(p,a);yield* this.through(p,a,[[0,SILL-.1],[0,EDGE-.72]]);this.taken.delete(p);
 }
 private podWith(a:Actor):number{return [...this.taken].find(([,who])=>who===a)?.[0]??-1;}
 /** Up to the edge, wait for an empty pod, and in with it. True if the player rolled it in. They stay aboard. */
 private *pushIn(a:Actor,id:number):Generator<void,boolean,number>{
  const k=this.kit[id],w=this.place(a),mineBack=()=>a===this.me&&!this.auto;
  while(true){
   if(mineBack()){
    const h=this.hands1('push',podLabel(id),'',{x:w,z:STAND_Z,yaw:0},[],k);h.verb='BRAKE ON';this.you=h;this.emit('yours');let on=false,near0=-1;const stiff=this.mineIn===STIFF-1;if(!this.calling&&!this.state.stock.some((q,i)=>q==='staged'&&!this.done.has(i)&&!this.held.has(i))){this.calling=true;this.emit('last');}
    while(!this.auto){
     const dt=yield,b=h.body,p=this.aboardOf>=0?this.aboardOf:this.nextFor(b,false,this.target);this.target=p;
     // It crept past before the light was lined up. No harm done: the crew have that one, and the next is on its way.
     if(near0>=0&&p!==near0&&this.aboardOf<0&&b.z>WAIT_Z-.8){this.heldUpAt=this.time;this.emit('missed');}near0=p>=0&&this.door(p)<b.x+1.2?p:-1;
     const x=p<0?w:this.door(p),lined=this.aboardOf>=0||p>=0&&Math.abs(b.x-x)<.42&&b.z>WAIT_Z-.55;h.to=p<0?'NEXT POD':'POD '+podLabel(this.number(p)-1);h.goal={x,z:STAND_Z,yaw:0};h.route=lined?[[x,STAND_Z]]:[[clamp(x,YOURS.to+.6,5),WAIT_Z],[x,STAND_Z]];
     this.handle(h,dt);const c=h.body;k.position.set(c.x,0,c.z);k.rotation.set(0,c.yaw,0);this.moves.still(a,k,BAR);h.ready=this.aboardOf>=0&&c.z>STAND_Z-.3;
     // Full ones going by, and yours is behind them: a hand up, and wait.
     if(!this.slow&&!this.calling&&this.aboardOf<0&&p>=0&&c.z>WAIT_Z-.9&&this.door(p)-c.x>PITCH*1.1){this.slow=true;this.heldUpAt=this.time;this.emit('behind');}
     // One brake is stiff: that one wants holding down.
     if(stiff){if(h.ready&&!h.hold)this.emit('stiff',id);h.hold=h.ready;h.press=h.ready?clamp(h.press+(this.hand.spray?dt/.9:-dt*.5),0,1):0;}
     if(h.ready&&(stiff?h.press>=1:this.pressed)){on=true;break;}
     // Still aboard with the way out about to shut: the one inside puts the brake on.
     if(this.aboardOf>=0&&this.door(this.aboardOf)<OPEN.to+2.4){on=h.ready;break;}}
    this.you=null;const p=this.aboardOf;this.aboardOf=-1;if(p<0){this.target=-1;continue;}yield* this.rideIn(a,id,p);this.target=-1;if(on)this.emit('bang');return on;
   }
   const lane=unitX(this.lane(id)),way:Point[]=k.position.z<0?[[lane,.3],[w,WAIT_Z]]:[[w,WAIT_Z]];
   if(yield* unless(this.seq(this.face(a,id,way[0]),this.roll(a,id,way,PACE.push),this.swing(a,id,0)),mineBack))continue;
   let p=-1;if(yield* unless(this.until(a,()=>{if(a===this.me)this.target=this.nextFor({x:w,z:WAIT_Z},false,this.target);p=this.along(w,false);if(a===this.me&&p!==this.host&&this.host>=0&&this.door(this.host)>w)p=-1;return p>=0;},()=>this.moves.still(a,k,BAR)),mineBack))continue;
   this.taken.set(p,a);yield* this.rideIn(a,id,p);if(a===this.me)this.target=-1;return false;
  }
 }
 /** Over the doorstep. From the moment the nose is in the doorway the pod has them, and they go along with it. */
 private *rideIn(a:Actor,id:number,p:number):Script{
  const k=this.kit[id];let v=k.position.z>SILL?.5:.3,was=this.door(p);
  while(k.position.z<STAND_Z-.002||Math.abs(k.position.x-this.door(p))>.01||Math.abs(k.rotation.y)>.01){
   const dt=yield,x=this.door(p),z=k.position.z,left=STAND_Z-z;v=Math.min(PACE.push,v+dt*1.6,.25+left*1.5);const nose=clamp((z+NOSE-(EDGE-.75))/.55,0,1);k.position.x+=(x-was)*nose;was=x;
   const off=x-k.position.x;k.position.x+=clamp(off,-dt*.55*nose,dt*.55*nose);k.position.z=Math.min(STAND_Z,z+v*dt);k.rotation.y=spin(k.rotation.y,0,Math.min(1,dt*4));if(Math.abs(k.rotation.y)<.012)k.rotation.y=0;this.moves.still(a,k,BAR);}
 }
 // ---- and back again --------------------------------------------------------------------
 /** The one that stands behind it is down in its place, so nobody has to squeeze past. */
 private laneOpen(id:number){const b=this.ahead(id);return b<0||!this.held.has(b)&&(this.done.has(b)||this.early.has(b)||this.stowed(b)||this.state.stock[b]!=='pod');}
 /** The lights are all alike, so any of them will do for the next place in line: for the first two trucks to go first. The back rows fill first. */
 private swapFor(id:number,x:number):number{
  const s=this.state,v=variantOf(s),filled=(i:number)=>i<0||s.stock[i]!=='pod'||this.done.has(i)||this.claimed.has(i),all=s.stock.map((_,i)=>i).filter(i=>!filled(i)&&filled(this.ahead(i))),turn=truckOrder(s),other=(i:number)=>Math.floor(turn.indexOf(truckOf(i,v))/2);const to=all.sort((a,b)=>Number(!this.laneOpen(a))-Number(!this.laneOpen(b))||other(a)-other(b)||this.row(a)-this.row(b)||Math.abs(unitX(this.lane(a))-x)-Math.abs(unitX(this.lane(b))-x))[0];
  if(to===undefined||to===id)return id;const p=this.seat.indexOf(id),q=this.seat.indexOf(to);if(q<0)return id;[this.kit[id],this.kit[to]]=[this.kit[to],this.kit[id]];this.seat[p]=to;this.seat[q]=id;return to;
 }
 private *strike(a:Actor):Script{
  const w=this.place(a),mineBack=()=>a===this.me&&!this.auto;let p=-1;
  while(p<0){
   if(this.state.phase!=='strike'||!this.more())return;
   if(mineBack()){
    let q=this.nextFor({x:a.root.position.x,z:a.root.position.z},true,-1);const at=():Point=>{q=this.nextFor({x:a.root.position.x,z:a.root.position.z},true,q);this.target=q;return [q<0?w:clamp(this.door(q),YOURS.to,5.6),EDGE-.95];};
    let got=false;yield* this.onFoot(a,at,()=>0,'THE NEXT POD','TAKE HOLD',()=>q>=0&&this.door(q)<6.2,[],()=>{const h=this.you;if(h&&q>=0)h.to='POD '+podLabel(this.number(q)-1);return got=q>=0&&!this.taken.has(q)&&Math.abs(this.door(q)-a.root.position.x)<.55&&a.root.position.z>EDGE-1.6;},()=>this.state.phase!=='strike'||!this.more());
    if(!got||this.auto||q<0){yield;continue;}p=q;break;}
   if(yield* unless(this.nav(a,[w,EDGE-1],0),mineBack))continue;yield* unless(this.until(a,()=>{if(a===this.me)this.target=this.nextFor({x:w,z:EDGE-1},true,this.target);return this.state.phase!=='strike'||!this.more()||(p=this.along(w,true))>=0;}),mineBack);if(p<0&&(this.state.phase!=='strike'||!this.more()))return;
  }
  this.taken.set(p,a);if(a===this.me)this.target=p;const id=this.swapFor(this.seat[p]!,this.door(p)),k=this.kit[id];this.claimed.add(id);
  yield* this.through(p,a,[[0,STAND_Z-GRIP]],0);this.loaded.add(a);this.held.set(id,{actor:a,turn:this.tickets++});this.seat[p]=null;this.emit('grab',id);yield* this.aboard(p,this.moves.takeHold(a,k,BAR),a.root,k);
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
  while(k.position.z>end){const dt=yield,x=this.door(p),z=k.position.z;v=Math.min(PACE.push*.85,v+dt*1.4,.2+(z-end)*1.6);if(z+NOSE>EDGE-.12)k.position.x+=x-was;else this.taken.delete(p);was=x;k.position.z=Math.max(end,z-v*dt);k.rotation.y=spin(k.rotation.y,0,Math.min(1,dt*4));this.moves.still(a,k,BAR);}this.taken.delete(p);
 }
 // ---- the one inside and the one at the doorway -------------------------------------------
 /** In ahead of the light at the player's end, there to take the front of it, and out again after. */
 private *inside(a:Actor):Script{
  const home=this.station(INSIDE),far=SILL+3.12,was=this.state.phase,full=was==='strike',here=()=>this.state.phase===was;
  if(near([a.root.position.x,a.root.position.z],[home.x,home.z])>.15&&(yield* unless(this.nav(a,[home.x,home.z],0),()=>!here())))return;
  // She goes in as soon as the player has a light in hand, or is on the way for one: the pod has to be caught where it first opens.
  let p=-1;const wanted=()=>full?!this.loaded.has(this.me)&&this.aboardOf<0:[...this.held.values()].some(h=>h.actor===this.me)&&this.aboardOf<0&&this.podWith(this.me)<0;
  const good=()=>{p=wanted()?this.seat.findIndex((id,q)=>(id!==null)===full&&!this.taken.has(q)&&this.door(q)<OPEN.from-.35&&this.door(q)>5.3):-1;return p>=0;};
  yield* this.until(a,()=>!here()||good());if(!here())return;this.host=p;const k=()=>{const id=[...this.held].find(([,h])=>h.actor===this.taken.get(p))?.[0]??this.seat[p];return id===null?null:this.kit[id];};
  const side=.67,past:Point[]=full?[[0,EDGE-.6],[0,SILL+.2],[side,SILL+1.05],[side,SILL+2.55],[0,far]]:[[0,EDGE-.6],[0,far]];yield* this.through(p,a,past,PI);
  // Hands on the front of the light: taking it as it comes in, or pushing it out.
  let grip=0,met=full,wave=0;const reachFor=(dt:number)=>{const l=k(),z=l?l.position.z+NOSE:99,x=this.door(p),close=!!l&&z>SILL-.2&&z<SILL+3&&a.root.position.z-z<.95;met=met||close;grip+=clamp((close?1:0)-grip,-dt*4,dt*4);const id=l?this.kit.indexOf(l):-1;if(grip>.4&&close)this.fronts.set(a,id);else this.fronts.delete(a);if(l&&grip>0)this.verbs.step(a,.45*grip,grip,.55,this.verbs.wrists(a,[V(x-.2,.5,Math.max(z,a.root.position.z-.62)),V(x+.2,.5,Math.max(z,a.root.position.z-.62))]));else{/* The last one: come on, bring it in. */const call=this.calling&&!full&&!met&&!this.auto;wave=clamp(wave+(call?dt:-dt)*3,0,1);if(call)this.hails.set(a,'come');else this.hails.delete(a);const sway=Math.sin(this.time*5);if(wave>0)this.verbs.step(a,0,wave,1.3,[V(-.17,.85,.08),V(.3,1.25+.12*sway,.34-.12*sway)]);else this.verbs.step(a);}if(grip>0)this.hails.delete(a);};
  let x=this.door(p),settled=0;
  while(true){const dt=yield,n=this.door(p);a.root.position.x+=n-x;x=n;
   if(full){const l=k(),out=this.seat[p]===null;if(out&&l&&l.position.z<STAND_Z-.03&&this.taken.has(p))a.root.position.z=Math.max(SILL+.75,a.root.position.z-Math.min(dt*1.3,Math.max(0,a.root.position.z-l.position.z-NOSE-.62)));reachFor(dt);if(out&&!this.taken.has(p)||n<OPEN.to+1.6||!out&&!this.taken.has(p)&&n<YOURS.to-1)break;}
   else{reachFor(dt);if(this.seat[p]!==null)settled+=dt;if(settled>1.5&&!this.taken.has(p)||n<OPEN.to+1.6||!met&&n<YOURS.to-2.2&&!this.taken.has(p))break;}}
  this.fronts.delete(a);this.hails.delete(a);this.host=-1;yield* this.stepOut(p,a,3);const light=this.seat[p]!==null;yield* this.through(p,a,light?[[side,SILL+2.55],[side,SILL+1.05],[0,SILL+.15],[0,EDGE-.75]]:[[0,EDGE-.75]]);
 }
 /** Waves the player on when a pod is coming, and puts a hand up when it is not to be. */
 private *beckon(a:Actor):Script{
  const at=this.station(GUIDE),was=this.state.phase;let up=0;if(near([a.root.position.x,a.root.position.z],[at.x,at.z])>.1)yield* this.nav(a,[at.x,at.z],at.yaw);
  while(this.state.phase===was){const dt=yield,stop=this.time-this.heldUpAt<2.2,come=!stop&&this.target>=0&&this.aboardOf<0&&this.door(this.target)<6.4&&this.busy;up+=clamp((stop||come?1:0)-up,-dt*3,dt*3);if(stop||come)this.hails.set(a,stop?'stop':'come');else this.hails.delete(a);const sway=Math.sin(this.time*5);this.verbs.step(a,0,up,1.3,[V(-.17,.85,.08),stop?V(.2,1.42,.44):V(.3,1.25+.12*sway,.34-.12*sway)]);}
  this.hails.delete(a);
 }
 // ---- on to the trucks --------------------------------------------------------------------
 private *pack(a:Actor,id:number):Script{
  const v=variantOf(this.state),t=truckOf(id,v),j=truckIds(t,v).indexOf(id),p=bed(id,v),col=t+':'+p%2,[x,z]=truckSpot(t,p),k=this.lane(id),foot=TRUCK.foot,g=this.row(id);
  // The player's one goes before this: leave them the way in to it, and take hold after they have.
  const first=truckIds(t,v)[j-1],theirs=()=>a!==this.me&&!this.auto&&first!==undefined&&yours(this.state,first)&&!this.held.has(first)&&!this.stowed(first);
  yield* this.until(a,()=>(g===0||this.left(this.ahead(id)))&&!this.held.has(id)&&!theirs());if(a===this.me)yield* this.reach(a,id);else{yield* this.nav(a,this.moves.behind(this.kit[id],BAR),PI);yield* this.hold(a,id);}
  // Out of the lanes in loading order, so nobody is boxed in at the ramps.
  const all=truckIds(t,v),n=all.indexOf(id);yield* this.until(a,()=>n<1||this.past(all[n-1],unitX(k))&&!this.between(all[n-1],unitX(k),x),()=>this.moves.still(a,this.kit[id],BAR));
  // The way up is only yours once the one before you is off it.
  const q=this.kit[id],up=()=>{if(this.rampOf.get(col)===a)return true;if(this.rampOf.has(col)||this.wagons[t].ramp<1||q.position.z>AISLE-.1||truckIds(t,v).some((i,n)=>n<j&&bed(i,v)%2===p%2&&!this.stowed(i)))return false;this.rampOf.set(col,a);return true;};
  const byHand=yield* this.push(a,id,[[unitX(k),AISLE+.6],[x,AISLE-.7],[x,foot+.55]],PI,PACE.push,'TRUCK '+(t+1),up);yield* this.roll(a,id,[[x,z]],PACE.push);yield* this.swing(a,id,PI);yield* this.drop(a,id);this.put(q,{x,y:TRUCK.deck,z,yaw:PI});this.land(id,byHand);
  yield* this.step1(a,[[x,foot+.2]]);if(this.rampOf.get(col)===a)this.rampOf.delete(col);yield* this.step1(a,[[truckX(t)+(p%2?1.6:-1.6),foot+.75]]);
 }
 /** Somebody else's light is going by at the bottom of this ramp, or will on its way to its lane.
  * One already told to come down counts, so the second waits up in its truck. */
 private crossing(id:number,x:number){return [...this.held].some(([o,h])=>{const q=this.kit[o].position,coming=[...this.rampOf].some(([w,who])=>who===h.actor&&w[0]==='m');if(o===id||q.z>AISLE+.5||!coming&&(q.y>.03||q.z<TRUCK.foot+.2))return false;const to=unitX(this.lane(o));return q.z<AISLE-.3&&Math.abs(q.x-x)<1.6||x>Math.min(q.x,to)-.9&&x<Math.max(q.x,to)+.9;});}
 /** Away out of the lanes, and on past the lane at `x`. */
 private past(id:number,x:number){const v=variantOf(this.state),q=this.kit[id].position,to=truckSpot(truckOf(id,v),bed(id,v))[0];return this.lined(id)||this.held.has(id)&&q.z<AISLE+.4&&(q.x-x)*Math.sign(to-q.x)>1.15;}
 /** Waiting at the bottom of its ramp, in the way of one going from lane `a` to ramp side `b`. */
 private between(id:number,a:number,b:number){const q=this.kit[id].position;return this.held.has(id)&&q.z>TRUCK.foot+.1&&q.x>Math.min(a,b)-.3&&q.x<Math.max(a,b)+.3;}
 /** Square to its own ramp, or up it already. */
 private lined(id:number){if(this.stowed(id))return true;const v=variantOf(this.state),t=truckOf(id,v),q=this.kit[id].position;return this.held.has(id)&&q.z<AISLE&&Math.abs(q.x-truckSpot(t,bed(id,v))[0])<.45;}
 private left(id:number){return this.stowed(id)||this.held.has(id)&&this.kit[id].position.z<rowZ(GROUPS-1-this.row(id))-1.1;}
 // ---- who does what ---------------------------------------------------------------------------
 private job(a:Actor,id:number):Script{const p=this.state.phase;this.claimed.add(id);if(p==='pack'||this.state.stock[id]==='returned'){this.packing.add(id);return this.pack(a,id);}return p==='unload'?this.unload(a,id):this.load(a,id);}
 /** The next light for this person, or -1. */
 private next(n:number):number{
  const s=this.state,p=s.phase;if(n>=LOOKOUT)return -1;
  if(p==='unload'){const id=order(s).find(id=>s.stock[id]==='truck'&&!this.claimed.has(id)&&!this.done.has(id)&&yours(s,id)===(n===0))??-1;return id>=0&&(n===0||this.wagons[truckOf(id,variantOf(s))].ramp>.98)?id:-1;}
  if(p==='pods')return n<=PUSHERS?this.pick(n?PLACES[n-1]:YOURS.at+1,n===0):-1;
  if(p==='pack')return n===0?packOrder(s).find(id=>s.stock[id]==='returned'&&!this.packing.has(id)&&!this.done.has(id)&&yours(s,id))??-1:this.toPack(false);
  /* All out of the pods: no standing about, the player takes the next one to a truck. */return p==='strike'&&(n===GUIDE||n===INSIDE||n===0&&!this.auto&&!this.more())?this.toPack(true):-1;
 }
 /** The next one on to a truck, or -1. `early`: while the last ones are still coming out, the crew make a start. */
 private toPack(early:boolean):number{
  const s=this.state,v=variantOf(s),free=(id:number)=>s.stock[id]==='returned'&&!this.packing.has(id)&&!this.stowed(id),mine=(id:number)=>!early&&yours(s,id);
  const ready=(id:number)=>this.wagons[truckOf(id,v)].ramp>.98&&(this.ahead(id)<0||this.left(this.ahead(id)))&&!this.held.has(id);
  // Two trucks at a time: the first in turn, and the one after.
  return truckOrder(s).filter(t=>truckIds(t,v).some(i=>!this.stowed(i))).slice(0,2).map(t=>truckIds(t,v).find(i=>!this.stowed(i)&&!this.packing.has(i)&&!mine(i))??-1).filter(i=>i>=0&&free(i)&&ready(i)).sort((a,b)=>this.row(a)-this.row(b))[0]??-1;
 }
 private *hand1(a:Actor,n:number):Script{
  while(true){
   const p=this.state.phase;if(p==='pods'&&n===INSIDE){yield;yield* this.inside(a);continue;}if(p==='pods'&&n===GUIDE){yield;yield* this.beckon(a);continue;}
   const id=this.next(n);if(id>=0){yield* this.job(a,id);continue;}if(p==='strike'&&n<=PUSHERS&&this.more()){yield;yield* this.strike(a);continue;}
   yield* this.rest(a,n,()=>this.next(n)>=0||this.state.phase==='strike'&&n<=PUSHERS&&this.more());}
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
   if(id>=0&&(p!=='unload'&&p!=='pack'||this.wagons[truckOf(id,variantOf(s))].ramp>.98&&this.near(id))){this.move=p+id;yield* this.job(a,id);continue;}
   if(p==='pods'&&this.waiting()!==null&&!this.auto){this.move='wave';yield* this.waveIn(a);continue;}
   yield* this.rest(a,0,()=>{const i=this.next(0);return this.state.phase==='strike'&&this.more()||i>=0&&this.state.phase===p&&(p!=='unload'&&p!=='pack'||this.wagons[truckOf(i,variantOf(this.state))].ramp>.98&&this.near(i))||p==='pods'&&!this.auto&&this.waiting()!==null||this.state.phase==='pack'&&this.state.spare==='used'&&i<0&&!this.pending()||this.state.phase==='show'&&faultPod(this.state)!==null&&this.time-this.cheerAt>5;});
  }
 }
 /** The crew still have a light to put in, and yours are done: how far along the edge the nearest of them is. */
 private waiting():number|null{const x=[...this.held].filter(([id,h])=>h.actor!==this.me&&this.state.stock[id]==='staged').map(([,h])=>this.place(h.actor));return x.length?Math.max(...x):null;}
 /** GUESS: stand at the edge beside them and wave the last ones in. */
 private *waveIn(a:Actor):Script{
  const over=()=>this.state.phase!=='pods'||this.waiting()===null,at=():Point=>[(this.waiting()??PLACES[0])+1.05,EDGE-2.6];let up=0;
  yield* this.onFoot(a,at,()=>-.7,'THE EDGE','WAVE IN',undefined,undefined,undefined,over);if(over())return;
  for(let t=0;(t<2.4||up>0)&&!over();){const dt=yield;t+=dt;up=clamp(up+(t<2.4?dt:-dt)*3,0,1);if(t<2.4)this.hails.set(a,'come');else this.hails.delete(a);const sway=Math.sin(this.time*5);this.verbs.step(a,0,up,1.3,[V(-.17,.85,.08),V(.3,1.25+.12*sway,.34-.12*sway)]);}
  this.hails.delete(a);
 }
 private pending(){return this.state.stock.some((p,i)=>p==='returned'||this.held.has(i));}
 /** Your turn on this truck is coming up: only the two in front of you are still to go. */
 private near(id:number){const s=this.state,o=order(s);return o.slice(0,o.indexOf(id)).filter(i=>!this.claimed.has(i)&&!this.packing.has(i)&&s.stock[i]===(s.phase==='unload'?'truck':'returned')).length<=1;}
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
 /** The three spares go back to the truck they belong to: yours by hand, two mates with the rest. */
 private *casesHome(a:Actor):Script{
  const t=this.spareTruck,foot:Point=[truckX(t),TRUCK.foot+.75],mates=[1,2].map(n=>this.crew[n]);let home=0;
  [0,2].forEach((i,n)=>{const m=mates[n],self=this;this.scripts.set(m,(function*():Script{yield* self.caseHome(m,i,t,n+1);home++;yield* self.hand1(m,n+1);})());});
  yield* this.onFoot(a,()=>{const [x,z]=spareSpot(1);return [x-.62,z];},()=>PI/2,'SPARE C16','PICK UP');const c=this.spares[1];yield* this.moves.turn(a,PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,HELD);this.emit('case');
  yield* this.carry(a,c,[[8.4,-2.4],[8.4,AISLE+.3],foot],PI,'TRUCK '+(t+1));yield* this.until(a,()=>!this.rampOf.has('case'),()=>this.moves.carryStep(a,c,HELD));this.rampOf.set('case',a);yield* this.stow(a,1,t);this.rampOf.delete('case');yield* this.until(a,()=>home===2);this.to(returnNyeSpare(this.state));
 }
 private *caseHome(a:Actor,i:number,t:number,delay:number):Script{
  const [x,z]=spareSpot(i),c=this.spares[i],hold=()=>this.moves.carryStep(a,c,HELD);yield* wait(delay*1.1);yield* this.nav(a,[x-.62,z],PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,HELD);
  yield* this.step1(a,this.way(a,[truckX(t)+1.7,TRUCK.foot+1+delay*.8]),PI,PACE.walk,hold);yield* this.until(a,()=>!this.rampOf.has('case'),hold);this.rampOf.set('case',a);yield* this.stow(a,i,t);this.rampOf.delete('case');
 }
 private *stow(a:Actor,i:number,t:number):Script{
  const c=this.spares[i],hold=()=>this.moves.carryStep(a,c,HELD),x=truckX(t)+(i-1)*.72,z=TRUCK.tail-.15;yield* this.step1(a,[[truckX(t),TRUCK.foot+.3],[truckX(t)+(i-1)*.6,TRUCK.tail+.7]],PI,PACE.walk,hold);yield* this.moves.turn(a,PI,hold);yield* this.step1(a,[[x,z+.42]],PI,1.4,hold);
  yield* this.moves.setDown(a,c,V(x,TRUCK.deck,z),0);this.loaded.delete(a);yield* this.step1(a,[[truckX(t),TRUCK.foot+.4],[truckX(t)-1.7,TRUCK.foot+1.1]]);
 }
 /** Stand where the driver can see you, and send them off. */
 private *signal(a:Actor,t:number):Script{
  yield* this.nav(a,[truckX(t)+1.62,TRUCK.foot+.9],PI);if(!this.auto){const h=this.hands1('signal','TRUCK '+(t+1),'',{x:a.root.position.x,z:a.root.position.z,yaw:PI},[]);h.verb='SEND IT';h.ready=true;this.you=h;this.emit('yours');while(!this.auto&&!this.pressed){yield;this.verbs.step(a);}this.you=null;}
  yield* tween(.25,u=>this.verbs.step(a,0,u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));yield* wait(.35);yield* tween(.25,u=>this.verbs.step(a,0,1-u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));
 }
 private *tap(a:Actor):Script{this.atDesk=a;const at=()=>this.verbs.wrists(a,[V(DESK_SPOT.x+.42,.95,DESK_SPOT.z-.12),V(DESK_SPOT.x+.42,.95,DESK_SPOT.z+.14)]);yield* tween(.28,u=>this.verbs.step(a,0,u,.9,at()));yield* wait(.3);this.atDesk=null;yield* tween(.25,u=>this.verbs.step(a,0,1-u,.9,at()));}
 // ---- in the player's hands ---------------------------------------------------------------------------
 private hands1(kind:Hands['kind'],label:string,to:string,g:Goal,route:Point[],own?:T.Object3D):Hands{const a=this.me,b:Body=kind==='push'?{x:own!.position.x,z:own!.position.z,yaw:own!.rotation.y,speed:0}:{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y,speed:0};this.soft={throttle:0,steer:0};return {kind,label,to,body:b,gait:kind==='push'?{...PUSH,forward:1.35,back:1}:kind==='carry'?{...CARRY,forward:1.55,back:.9}:{...RUN,forward:1.9,back:1.1},size:kind==='push'?UNIT.r:.27,route,goal:g,fit:fit(b,g),back:false,verb:'',ready:false,own,clock:0,press:0,hold:false};}
 /** What the player can walk or roll into. */
 private rounds(h:Hands):Round[]{
  const out:Round[]=[],b=h.body,by=(p:T.Vector3)=>Math.abs(p.x-b.x)<3&&Math.abs(p.z-b.z)<3&&Math.abs(p.y-groundAt(b.x,b.z))<.4;
  this.kit.forEach((k,i)=>{if(k===h.own||!k.visible||!by(k.position))return;/* A bit more room round one that is on the move. */const r=this.held.has(i)&&k.position.y<.03?.37:.27;for(const s of [-.24,.24])out.push({x:k.position.x+Math.cos(k.rotation.y)*s,z:k.position.z-Math.sin(k.rotation.y)*s,r});});
  for(const c of this.spares)if(c!==h.own&&c.visible&&by(c.position))out.push({x:c.position.x,z:c.position.z,r:.27});
  for(const o of this.all)if(o!==this.me&&by(o.root.position))out.push({x:o.root.position.x,z:o.root.position.z,r:.2});return out;
 }
 /** One step under the stick. A light is slow to get going, slow to stop and swings wide. */
 private handle(h:Hands,dt:number){
  let input=this.hand;h.clock+=dt;
  if(h.kind==='push'){const s=this.soft,to=(a:number,b:number,r:number)=>a+clamp(b-a,-r*dt,r*dt),more=Math.abs(input.throttle)>Math.abs(s.throttle);s.throttle=to(s.throttle,input.throttle,more?HEAVY.go:HEAVY.stop);s.steer=to(s.steer,input.steer,HEAVY.swing);input={...input,throttle:s.throttle,steer:s.steer};}
  const slow=h.kind==='push'&&h.fit.off<1?.55:1,moved=drive(h.body,input,{...h.gait,forward:h.gait.forward*slow},dt),eased=h.kind==='feet'||h.route.length>1||this.target>=0?moved:guide(moved,h.goal,dt);
  const {body,hit}=clear(this.lineUp(h,eased,dt),this.aboardOf>=0?[]:this.rounds(h),h.kind==='push'?this.blocks().filter(b=>!FRONT.includes(b)):this.blocks(),h.size,h.kind==='push'?GRIP:0);let out=body;
  if(h.kind==='push'){/* Eased out of somebody's way, never in one jump. */const mx=body.x-h.body.x,mz=body.z-h.body.z,far=Math.hypot(mx,mz),most=SHOVE*dt;if(far>most)out={...body,x:h.body.x+mx*most/far,z:h.body.z+mz*most/far};out=this.atEdge(h,out);}
  if(hit>.7&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.emit('knock');}
  h.body=out;
  while(h.route.length>1){const [p,q]=h.route,d=(r:Point)=>Math.hypot(r[0]-out.x,r[1]-out.z);if((h.back?out.z<p[1]+.3:d(p)<(h.kind==='push'?.85:.3))||!h.back&&d(q)<near(p,q)*.9&&Math.abs(q[0]-p[0])<.3){h.route.shift();h.back=false;}else break;}
  h.fit=fit(out,h.goal);
 }
 /** A helping hand on the way into a doorway that is moving: square up with it, and go along with it. */
 private lineUp(h:Hands,b:Body,dt:number):Body{
  const p=this.aboardOf>=0?this.aboardOf:this.target;if(h.kind!=='push'||p<0||h.back)return b;const x=this.door(p),in1=this.aboardOf>=0,off=x-b.x;if(!in1&&(b.z<WAIT_Z-.7||Math.abs(off)>.5||Math.abs(b.yaw)>.6||!isOpen(x)))return b;
  const k=Math.min(1,dt*(in1?4:2));return {...b,x:b.x-(in1?0:CREEP*dt*.8)+off*k,yaw:b.yaw-b.yaw*k};
 }
 /** Behind the yellow, unless it is square in a doorway that is free. Inside, the walls are glass and go along with you. */
 private atEdge(h:Hands,b:Body):Body{
  const c=Math.cos(b.yaw),stop=EDGE-YELLOW+.12-Math.max(Math.abs(c)*NOSE+Math.abs(Math.sin(b.yaw))*(UNIT.w/2-.1),.2-c*GRIP),p=this.aboardOf;
  if(p>=0){const x=this.door(p);if(b.z<=stop){this.aboardOf=-1;this.taken.delete(p);return b;}return {...b,x:clamp(b.x,x-.24,x+.24),z:Math.min(b.z,STAND_Z),yaw:clamp(b.yaw,-.25,.25)};}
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
    while(!this.auto){const dt=yield;if(this.aboardOf>=0){const x=this.door(this.aboardOf);h.body.x+=-CREEP*dt;h.route[0]=[x,WAIT_Z-.45];if(x<OPEN.to+2)break;}this.handle(h,dt);const b=h.body;k.position.set(b.x,0,b.z);k.rotation.set(0,b.yaw,0);this.moves.still(a,k,BAR);on=h.fit.on&&Math.abs(b.speed)<.9&&ready()?on+dt:0;if(on>.2)break;}
    this.you=null;if(this.auto||this.aboardOf>=0){left=h.route;if(this.aboardOf>=0){this.aboardOf=-1;yield* this.drawOut(a,id,pod);left=left.slice(left.length>2?1:0);}back=false;continue;}
    const from=h.body;this.emit(h.fit.bang?'bang':'down');yield* tween(.3,u=>{k.position.set(lerp(from.x,goal.x,u),0,lerp(from.z,goal.z,u));k.rotation.set(0,spin(from.yaw,yaw,u),0);this.moves.still(a,k,BAR);});return true;
   }
   const mineBack=()=>a===this.me&&!this.auto,last=left.at(-1)!;
   if(back){yield* this.drawOut(a,id,pod);back=false;left=left.slice(1);/* Not across the front until its place in line is ready. */yield* unless(this.until(a,()=>ready()&&!this.across(id),()=>this.moves.still(a,k,BAR)),mineBack);this.going.add(id);continue;}
   // Up to the last corner, wait there for the way to be clear, then in.
   if(left.length>1){const lead=left.slice(0,-1),cut=yield* unless(this.seq(this.face(a,id,lead[0]),this.roll(a,id,lead,speed,false,!ready())),mineBack);if(cut){left=this.rest1(k,left);continue;}left=[last];}
   if(yield* unless(this.until(a,ready,()=>this.moves.still(a,k,BAR)),mineBack))continue;
   if(yield* unless(this.seq(this.face(a,id,last),this.roll(a,id,[last],speed),this.swing(a,id,yaw)),mineBack))continue;return false;
  }
 }
 private *seq(...all:Script[]):Script{for(const s of all)yield* s;}
 private *face(a:Actor,id:number,to:Point):Script{const k=this.kit[id],d=Math.hypot(to[0]-k.position.x,to[1]-k.position.z);if(d<.1)return;const yaw=Math.atan2(to[0]-k.position.x,to[1]-k.position.z),off=Math.abs(Math.atan2(Math.sin(yaw-k.rotation.y),Math.cos(yaw-k.rotation.y)));if(off>.5)yield* this.swing(a,id,yaw);}
 /** What is left of a way from where a light has got to. */
 private rest1(k:T.Object3D,way:Point[]):Point[]{let out=way;while(out.length>1&&(near([k.position.x,k.position.z],out[0])<.9||near([k.position.x,k.position.z],out[1])<near(out[0],out[1])))out=out.slice(1);return out;}
 /** On your own feet to the next thing, and the button when you are there. */
 private *onFoot(a:Actor,at:()=>Point,yaw:()=>number,to:string,verb:Verb,ready:()=>boolean=()=>true,via:Point[]=[],here?:()=>boolean,over?:()=>boolean):Script{
  while(true){
   const [x,z]=at(),p=a.root.position;
   if(a===this.me&&!this.auto){
    const h=this.hands1('feet','',to,{x,z,yaw:yaw()},[]);h.verb=verb;this.you=h;this.emit('yours');let look=0;
    while(!this.auto){const dt=yield;if(over?.()){this.you=null;return;}const [gx,gz]=at();h.goal={x:gx,z:gz,yaw:yaw()};look-=dt;if(look<=0){look=.25;const w=this.way(a,[gx,gz]);h.route=w.length?w:[[gx,gz]];}
     this.handle(h,dt);const far=Math.hypot(h.body.x-p.x,h.body.z-p.z),u=Math.min(1,dt*5/Math.max(far,.001)),nx=lerp(p.x,h.body.x,u),nz=lerp(p.z,h.body.z,u);p.set(nx,groundAt(nx,nz),nz);a.root.rotation.y=h.body.yaw;this.verbs.step(a);h.ready=ready()&&(here?here():h.fit.off<.62);if(h.ready&&this.pressed){this.you=null;if(here)return;break;}}
    this.you=null;if(this.auto)continue;const [gx,gz]=at();if(h.fit.off>.05)yield* this.step1(a,[[gx,gz]],yaw());else yield* this.moves.turn(a,yaw());return;
   }
   const back=()=>a===this.me&&!this.auto;let cut=false;
   for(const v of via){cut=yield* unless(this.nav(a,v),back);if(cut)break;}if(cut)continue;
   if(yield* unless(this.until(a,ready),back))continue;const [ix,iz]=at();if(yield* unless(this.nav(a,[ix,iz],yaw()),back))continue;return;
  }
 }
 /** The same with something in your arms. */
 private *carry(a:Actor,c:T.Object3D,route:readonly Point[],yaw:number,to:string,ready:()=>boolean=()=>true,at?:()=>Point):Script{
  let goal:Goal={x:route.at(-1)![0],z:route.at(-1)![1],yaw},hold=()=>this.moves.carryStep(a,c,HELD);let left=[...route];
  while(true){
   if(!this.auto){const h=this.hands1('carry','C16',to,goal,left,c);this.you=h;this.emit('yours');let on=0;
    while(!this.auto){const dt=yield;if(at){const [x,z]=at();h.goal=goal={x,z,yaw};h.route=[[x,z]];}this.handle(h,dt);a.root.position.set(h.body.x,groundAt(h.body.x,h.body.z),h.body.z);a.root.rotation.y=h.body.yaw;hold();on=h.fit.off<(at?.8:.5)&&ready()?on+dt:0;if(on>.15)break;}
    this.you=null;left=h.route;if(this.auto)continue;if(!at)yield* this.step1(a,[[goal.x,goal.z]],yaw,PACE.walk,hold);yield* this.moves.turn(a,yaw,hold);return;}
   const back=()=>!this.auto;let cut=false;while(left.length>1&&!cut){const w=this.way(a,left[0]);cut=yield* unless(this.step1(a,w,null,PACE.walk,hold),back);if(!cut)left=left.slice(1);}if(cut)continue;
   if(at){const [x,z]=[2,at()[1]];if(yield* unless(this.step1(a,this.way(a,[x,z]),yaw,PACE.walk,hold),back))continue;if(yield* unless(this.until(a,ready,hold),back))continue;return;}
   if(yield* unless(this.until(a,ready,hold),back))continue;if(yield* unless(this.step1(a,[left[0]],null,PACE.walk,hold),back))continue;yield* this.moves.turn(a,yaw,hold);return;
  }
 }
}
