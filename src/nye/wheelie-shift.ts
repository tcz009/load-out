import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import {CrewVerbs,V,clamp,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {CARRY,PUSH,RUN,clear,drive,fit,guide,type Body,type Fit,type Gait,type Goal,type HandInput,type Round} from './hand-drive';
import {FAULT_POD,POD_COUNT,advanceNye,destination,diagnoseNye,faultPod,moveNye,nextTruck,podLabel,repairNye,returnNyeSpare,truckOf,truckIds,truckOrder,variantOf,type NyeState} from './nye-state';
import {Passing} from './passing';
import {RiversideMoves,type Block} from './riverside-moves';
import type {Point} from './riverside-plan';
import {BAR,CHOICES,DESK_SPOT,DOOR,FRONT,FURNITURE,GRIP,GROUPS,HOLD_Z,LANES,POD_WALLS,RAILS,SPARES,TRUCK,TRUCKS,UNIT,YELLOW,bayX,bed,besidePod,doorBlock,edgeZ,groundAt,groupHere,groupOf,keepOff,laneOf,order,packOrder,podAt,post,rampBlock,restAt,rowZ,spareSpot,standZ,tidy,truckBlock,truckSpot,truckX,turnFor,unitX,waitSpots,walkX,watch,yourLane,yours} from './wheelie-plan';
/** The whole Big Wheelie shift with nothing drawn: who has hold of which light,
 * where the wheel is, and what the player's stick does. The picture is made from
 * this, and a test can play a shift through it in seconds. */
const PI=Math.PI,near=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export type Verb=''|'TAKE HOLD'|'BRAKE ON'|'PICK UP'|'PLUG IN'|'LIGHT IT UP'|'CHECK IT'|'SEND IT';
/** What is in the player's hands, or under their feet. */
export type Hands={kind:'push'|'feet'|'carry'|'signal';label:string;to:string;body:Body;gait:Gait;size:number;route:Point[];goal:Goal;fit:Fit;/** The first corner is behind you: draw it back out by the bar. */back:boolean;verb:Verb;/** The button would do something now. */ready:boolean;own?:T.Object3D;clock:number;press:number;hold:boolean};
export type ShiftEvent='yours'|'bang'|'down'|'brake'|'knock'|'yellow'|'wrong'|'grab'|'wheel'|'stopped'|'landed'|'phase'|'case'|'wrong-case'|'fixed'|'truck-in'|'truck-out'|'ramp';
export type Wagon={away:number;ramp:number;door:number;here:boolean;busy:boolean};
/** Watches a script, and drops it the moment something changes. True if it was dropped. */
function* unless(s:Script,stop:()=>boolean):Generator<void,boolean,number>{let r=s.next(0);while(!r.done){const dt=yield;if(stop())return true;r=s.next(dt);}return false;}
const MATE=7,DESK_HAND=8,END_HAND=9,HEAVY={go:1.5,stop:2.1,swing:3.4};
export class WheelieShift{
 readonly verbs:CrewVerbs;readonly crew:Actor[];readonly operator:Actor;/** Security, on the platform at the player's end all night. */readonly marshal:Actor;readonly all:Actor[];readonly moves:RiversideMoves;private readonly people:ReturnType<typeof makeMojoCrew>[]=[];
 readonly kit:T.Object3D[]=[];readonly spares:T.Object3D[]=[];readonly loaded=new Set<Actor>();readonly wagons:Wagon[];
 /** How far the wheel has gone round, in pods, and how far open the doors are. */
 turn=0;doors=1;private going:Script|null=null;time=0;
 state:NyeState;you:Hands|null=null;hand:HandInput={throttle:0,steer:0,spray:false};/** The crew have the player's job as well. */auto=false;/** What the player's own person is on now. */move='';
 onEvent?:(e:ShiftEvent,id?:number)=>void;onChange?:()=>void;/** Times somebody had to go straight because no way round was found. */lost=0;
 /** Round each other in the open; between rails, on ramps and in pods everybody keeps to their line. */
 readonly passing:Passing;
 private readonly scripts=new Map<Actor,Script>();private readonly claimed=new Set<number>();private readonly held=new Map<number,{actor:Actor;turn:number}>();private tickets=0;private readonly done=new Set<number>();private readonly rampOf=new Map<string,Actor>();private readonly wagonJobs=new Map<number,Script>();
 private pressed=false;private wasDown=false;private knockAt=-9;private yellowAt=-9;private soft={throttle:0,steer:0};private casesBack=0;private cheerAt=-99;private readonly paused=new Map<Actor,number>();
 constructor(state:NyeState){
  this.state=tidy(state);for(let i=0;i<5;i++)this.people.push(makeMojoCrew('crew',2));this.all=this.people.flatMap(p=>p.actors);this.crew=this.all;this.operator=this.all[DESK_HAND];this.marshal=this.all[END_HAND];
  this.verbs=new CrewVerbs(()=>[],()=>{});this.moves=new RiversideMoves(this.verbs,this.crew,this.loaded,{ground:groundAt,around:c=>[...c]});
  for(let i=0;i<POD_COUNT;i++)this.kit.push(new T.Group());for(let i=0;i<SPARES.length;i++)this.spares.push(new T.Group());
  this.wagons=TRUCKS.map(()=>({away:0,ramp:0,door:1,here:true,busy:false}));this.passing=new Passing(this.all,{busy:a=>this.inOpen(a),loaded:a=>this.loaded.has(a)||!this.inOpen(a),yours:a=>a===this.me&&!!this.you,solid:(x,z)=>this.inSolid(x,z),kit:()=>this.kit.filter(k=>k.visible).map(k=>{const id=this.kit.indexOf(k);return {rolling:this.held.has(id)&&this.moving(id),x:k.position.x,y:k.position.y,z:k.position.z,yaw:k.rotation.y,halfX:UNIT.w/2,halfZ:UNIT.l/2};})});this.reset();
 }
 /** On the flat with nothing in hand, and not squeezed past a light. */
 private inOpen(a:Actor){const p=a.root.position;return this.crew.includes(a)&&p.y<.03&&p.z<edgeZ(p.x)-.3;}
 private inSolid(x:number,z:number){const m=.17;return z>edgeZ(x)-YELLOW||this.solid.some(b=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m);}
 private solid:Block[]=[];
 /** Whoever has hold of this light. */
 holder(id:number):Actor|undefined{return this.held.get(id)?.actor;}
 get me(){return this.crew[0];}
 /** The player's own hands are full: taking hold, letting go, brake on. */
 get busy(){return this.loaded.has(this.me);}
 dispose(){for(const p of this.people)p.dispose();}
 // ---- where everything is for a saved job ------------------------------------
 /** Everything and everybody put where the saved job says. */
 reset(){
  const s=this.state;this.scripts.clear();this.claimed.clear();this.held.clear();this.done.clear();this.early.clear();this.packing.clear();this.loaded.clear();this.rampOf.clear();this.waits.clear();this.wagonJobs.clear();this.going=null;this.you=null;this.move='';this.turn=turnFor(s);this.doors=1;this.soft={throttle:0,steer:0};
  this.kit.forEach((k,id)=>this.put(k,restAt(s,id)));
  this.wagons.forEach((w,t)=>{const left=truckIds(t,variantOf(s)).some(i=>s.stock[i]==='truck'),here=s.phase==='unload'?left:s.phase==='pack'?true:s.phase==='dispatch'?!s.sent.includes(t):false;Object.assign(w,{here,away:0,ramp:here?1:0,door:here?1:0,busy:false});});
  this.kit.forEach((k,id)=>{k.visible=this.wagons[truckOf(id,variantOf(s))].here||!['truck','packed'].includes(s.stock[id]);});
  this.casesBack=s.spare==='returned'?1:0;this.spares.forEach((c,i)=>{const [x,z]=spareSpot(i);c.position.set(x,0,z);c.rotation.set(0,-PI/2,0);c.visible=variantOf(s)==='midnight-recovery';});if(s.spare==='returned')this.spares.forEach((c,i)=>{this.caseOn(c,i);c.visible=c.visible&&this.wagons[truckOf(FAULT_POD,variantOf(s))].here;});
  this.crew.forEach((a,i)=>{const p=this.station(i);a.root.visible=true;this.verbs.place(a,p.x,p.z,p.yaw);this.scripts.set(a,i?this.hand1(a,i):this.mine());});
 }
 /** Where somebody with nothing to do stands. Both ends of the platform are watched: security at the player's end, the desk hand at the other when not pushing. */
 private station(n:number):Goal{
  const p=this.state.phase;if(n===DESK_HAND||n===END_HAND)return (n===END_HAND)===(yourLane(this.state)>1)?{x:DESK_SPOT.x,z:DESK_SPOT.z+1.7,yaw:-PI/2}:{x:-11.2,z:3.6,yaw:PI/2-.5};
  return p==='ready'||p==='show'?watch(n):post(n,p==='unload'&&this.state.stock.includes('truck'));
 }
 private put(k:T.Object3D,p:{x:number;y:number;z:number;yaw:number}){k.rotation.order='YXZ';k.position.set(p.x,p.y,p.z);k.rotation.set(0,p.yaw,0);}
 /** On the bed beside the cab, behind the last lights. */
 private caseOn(c:T.Object3D,i:number){const t=truckOf(FAULT_POD,variantOf(this.state));c.position.set(truckX(t)+(i-1)*.72,TRUCK.deck,TRUCK.tail-.15);c.rotation.set(0,0,0);}
 get spareTruck(){return truckOf(FAULT_POD,variantOf(this.state));}
 // ---- one step ----------------------------------------------------------------
 step(dt:number){
  this.time+=dt;this.verbs.tick(dt);this.solid=this.blocks();const down=this.hand.spray;this.pressed=down&&!this.wasDown;this.wasDown=down;
  for(const [t,s] of [...this.wagonJobs])if(s.next(dt).done)this.wagonJobs.delete(t);
  if(this.going?.next(dt).done)this.going=null;this.wheel();this.wagonsMove();
  for(const a of this.crew)this.scripts.get(a)!.next(dt);this.passing.update(dt);
  this.kit.forEach((k,id)=>{if(this.state.stock[id]!=='pod'||this.held.has(id))return;const p=podAt(id,this.turn);k.position.set(p.x,p.y,standZ(0)-edgeZ(bayX(0))+p.z-1.32);k.rotation.set(0,0,0);});
 }
 private emit(e:ShiftEvent,id?:number){this.onEvent?.(e,id);}
 private get still(){return !this.going&&this.doors>.98;}
 open=(k:number)=>k>=0&&k<LANES&&this.still;
 private inPods(){return this.crew.some(a=>a.root.position.z>edgeZ(a.root.position.x)-.3)||[...this.held].some(([id])=>this.kit[id].position.z>edgeZ(this.kit[id].position.x)-.55);}
 /** The first four that still have something to do at the platform, or -1. */
 private due():number{const s=this.state,i=s.stock.findIndex((p,id)=>s.phase==='pods'?p!=='pod':s.phase==='strike'&&!this.clearOf(id)&&p==='pod');return i<0?-1:groupOf(i);}
 private wheel(){
  if(this.going)return;const s=this.state,here=groupHere(this.turn),to=s.phase==='show'&&s.cue==='diagnosed'?groupOf(FAULT_POD):this.due();
  if(to>=0&&to!==here&&!this.inPods())this.going=this.goRound(this.turn+(to-here+GROUPS)%GROUPS*LANES);
 }
 /** Out of its pod and well back, on its way home. */
 private clearOf(id:number){return this.held.has(id)&&this.kit[id].position.z<edgeZ(this.kit[id].position.x)-1.4;}
 private *goRound(to:number):Script{const from=this.turn,far=to-from;yield* tween(.55,u=>{this.doors=1-u;});this.emit('wheel');yield* tween(CHOICES.stop*Math.sqrt(far/LANES)-1.1,u=>{this.turn=lerp(from,to,u);});this.turn=to;this.emit('stopped');yield* tween(.55,u=>{this.doors=u;});}
 /** Trucks leave when they are empty and come back when there is something to put on them. */
 private wagonsMove(){
  const s=this.state,v=variantOf(s);
  TRUCKS.forEach(t=>{const w=this.wagons[t];if(this.wagonJobs.has(t))return;const ids=truckIds(t,v);
   if(['unload','pods','ready'].includes(s.phase)&&w.here&&ids.every(i=>!['truck'].includes(s.stock[i]))&&!this.onRamp(t))this.wagonJobs.set(t,this.drive(t,false));
   if((s.phase==='pack'||s.phase==='strike'&&s.stock.filter(p=>p==='returned').length>=8+t*4)&&!w.here)this.wagonJobs.set(t,this.drive(t,true));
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
 private land(id:number,byHand:boolean){if(this.state.phase==='strike'&&this.packing.has(id)){this.early.add(id);this.emit('landed',id);return;}this.done.add(id);if(byHand)this.hands.add(id);this.emit('landed',id);for(const i of order(this.state)){if(!this.done.has(i))continue;const s=this.state,next=moveNye(s,i,destination(s,i),!this.hands.has(i));if(next.mistakes!==s.mistakes)continue;this.done.delete(i);this.hands.delete(i);this.to(next);}}
 private readonly hands=new Set<number>();
 /** On a truck already while the last ones are still coming out of the pods. Counted when the job gets to packing. */
 private readonly early=new Set<number>();private readonly packing=new Set<number>();
 private stowed(id:number){return this.state.stock[id]==='packed'||this.early.has(id)||this.state.phase==='pack'&&this.done.has(id);}
 private to(next:NyeState){const was=this.state.phase;this.state=next;if(was!==next.phase){this.claimed.clear();this.emit('phase');}this.onChange?.();if(was!==next.phase&&next.phase==='pack'&&this.early.size){const [first,...rest]=this.early;this.early.clear();for(const i of rest)this.done.add(i);this.land(first,false);}}
 /** The show is over: everybody back to work. */
 endShow(){if(this.state.phase==='show'&&faultPod(this.state)===null)this.to(advanceNye(this.state));}
 lightUp(){if(this.state.phase!=='ready')return;this.cheerAt=this.time;this.to(advanceNye(this.state));}
 // ---- getting about -------------------------------------------------------------
 blocks():Block[]{const out:Block[]=[...RAILS,...FURNITURE,...FRONT];TRUCKS.forEach(t=>{const w=this.wagons[t];if(w.here||this.wagonJobs.has(t)){out.push(truckBlock(t),rampBlock(t));}});if(this.still)out.push(...POD_WALLS);else for(let k=0;k<LANES;k++)out.push(doorBlock(k));return out;}
 private solids():PedestrianSolid[]{
  const out=this.blocks().map((b,i)=>({id:'b'+i,x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,halfX:(b.x1-b.x0)/2,halfZ:(b.z1-b.z0)/2+(RAILS.includes(b)?.38:0),yaw:0}));
  this.kit.forEach((k,id)=>{const h=this.held.get(id);if(!k.visible||k.position.y>.02||h&&this.moving(id))return;out.push({id:'u'+id,x:k.position.x,z:k.position.z,halfX:UNIT.w/2,halfZ:UNIT.l/2,yaw:k.rotation.y});});
  this.spares.forEach((c,i)=>{if(c.visible&&c.position.y<.02)out.push({id:'c'+i,x:c.position.x,z:c.position.z,halfX:.3,halfZ:.3,yaw:0});});
  for(const n of [DESK_HAND,END_HAND]){const o=this.all[n],p=o.root.position,at=this.station(n);if(near([p.x,p.z],[at.x,at.z])>.1)continue;out.push({id:'op'+p.x,x:p.x,z:p.z,halfX:.2,halfZ:.2,yaw:0});}return out;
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
 private *step1(a:Actor,corners:readonly Point[],face:number|null=null,speed=2.3,each?:()=>void):Script{
  const p=a.root.position,to=corners.find(c=>near(c,[p.x,p.z])>.3)??corners.find(c=>near(c,[p.x,p.z])>.12);if(to){const yaw=Math.atan2(to[0]-p.x,to[1]-p.z),off=Math.abs(Math.atan2(Math.sin(yaw-a.root.rotation.y),Math.cos(yaw-a.root.rotation.y)));if(off>.7)yield* this.moves.turn(a,yaw,each??(()=>this.verbs.step(a)));}
  yield* this.moves.walk(a,corners,null,speed,each);if(face!==null)yield* this.moves.turn(a,face,each??(()=>this.verbs.step(a)));
 }
 /** A light rolling across just in front of somebody on foot. */
 private lightAhead(a:Actor){const p=a.root.position,y=a.root.rotation.y,f=[Math.sin(y),Math.cos(y)];for(const [id,h] of this.held){if(h.actor===a||!this.moving(id))continue;const k=this.kit[id].position,x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<(p.z<-14.4?2.2:1.6)&&Math.abs(k.y-p.y)<.3&&x*f[0]+z*f[1]>-.15)return true;}return false;}
 /** Walking on to a light that has stopped since they set off: look again. */
 private lightUnder(a:Actor,to:Point){const p=a.root.position,y=a.root.rotation.y;for(const [id,o] of this.kit.entries()){if(!o.visible||this.held.get(id)?.actor===a)continue;const k=o.position;if(!this.held.has(id)){const dx=p.x+Math.sin(y)*.3-k.x,dz=p.z+Math.cos(y)*.3-k.z,c=Math.cos(o.rotation.y),n=Math.sin(o.rotation.y);if(Math.abs(k.y-p.y)<.3&&near(this.moves.behind(o,BAR),to)>.15&&Math.abs(dx*c-dz*n)<UNIT.w/2&&Math.abs(dx*n+dz*c)<UNIT.l/2)return true;continue;}const x=k.x-p.x,z=k.z-p.z,d=Math.hypot(x,z);if(d<.6&&Math.abs(k.y-p.y)<.3&&x*Math.sin(y)+z*Math.cos(y)>.2)return true;}return false;}
 private *nav(a:Actor,to:Point,face:number|null=null,speed=2.9):Script{
  // Looked at again as they go: what stood in the way may have moved, and something else may stand there now.
  for(let tries=0;tries<400&&near([a.root.position.x,a.root.position.z],to)>.06;tries++){const p=a.root.position,x=p.x,z=p.z;let t=0;while(this.lightAhead(a)&&t<2.5){t+=yield;this.verbs.step(a);}
   const cut=yield* unless(this.step1(a,this.way(a,to),null,speed),()=>Math.hypot(p.x-x,p.z-z)>2.8&&near([p.x,p.z],to)>1.2||t<2.5&&this.lightAhead(a)||Math.hypot(p.x-x,p.z-z)>.1&&this.lightUnder(a,to));if(!cut)break;if(Math.hypot(p.x-x,p.z-z)<.3){let r=.35;while(r>0){r-=yield;this.verbs.step(a);}}}
  if(face!==null)yield* this.moves.turn(a,face);
 }
 private *until(a:Actor,ok:()=>boolean,pose=()=>this.verbs.step(a)):Script{while(!ok()){yield;pose();}}
 /** Something with wheels in front that set off earlier, or somebody on foot just ahead of the nose. */
 private blocked(id:number,a:Actor,backwards=false):boolean{
  const k=this.kit[id].position,mine=this.held.get(id)!.turn,p=a.root.position,way=backwards?-1:1,l=Math.hypot(k.x-p.x,k.z-p.z)||1,dx=(k.x-p.x)/l*way,dz=(k.z-p.z)/l*way,wait=this.paused.get(a)??0;
  for(const [o,h] of this.held){if(o===id||h.turn>mine)continue;const q=this.kit[o].position,x=q.x-k.x,z=q.z-k.z,d=Math.hypot(x,z);if(d<1.75&&!(q.y>.05&&k.y<.02)&&x*dx+z*dz>-.35*d)return true;}
  // Going backwards it is your own back that gets there first.
  const n=backwards?p:k;
  if(wait<5)for(const o of this.all){if(o===a||!o.root.visible)continue;const q=o.root.position,x=q.x-n.x,z=q.z-n.z,f=x*dx+z*dz,side=Math.abs(x*dz-z*dx);if(Math.abs(q.y-p.y)<.3&&f>-.1&&f<(backwards?.85:1.05)&&side<.62){this.paused.set(a,wait+1/40);return true;}}
  this.paused.set(a,Math.max(0,wait-1/80));return false;
 }
 private *hold(a:Actor,id:number):Script{const [x,z]=this.moves.behind(this.kit[id],BAR),p=a.root.position,to=this.kit[id].rotation.y;if(Math.abs(Math.atan2(Math.sin(to-a.root.rotation.y),Math.cos(to-a.root.rotation.y)))>.4)yield* this.moves.turn(a,to);const from=p.clone(),yaw=a.root.rotation.y,y=groundAt(x,z);if(Math.hypot(p.x-x,p.z-z)>.02)yield* tween(.2,u=>{p.set(lerp(from.x,x,u),lerp(from.y,y,u),lerp(from.z,z,u));a.root.rotation.y=spin(yaw,to,u);this.verbs.step(a);});this.loaded.add(a);this.held.set(id,{actor:a,turn:this.tickets++});this.emit('grab',id);yield* this.moves.takeHold(a,this.kit[id],BAR);}
 private *drop(a:Actor,id:number):Script{yield* this.moves.letGo(a,this.kit[id],BAR);this.loaded.delete(a);this.held.delete(id);}
 /** Foot on the brake: hands stay on the bar while one foot goes down on it. */
 private *brake(a:Actor,id:number):Script{const k=this.kit[id];this.emit('brake',id);yield* tween(.4,()=>this.moves.still(a,k,BAR));}
 private roll(a:Actor,id:number,route:readonly Point[],speed:number,backwards=false,stop=true){return this.moves.roll(a,this.kit[id],BAR,route,speed,backwards,stop,()=>this.blocked(id,a,backwards));}
 private swing(a:Actor,id:number,yaw:number){return this.moves.swing(a,this.kit[id],BAR,yaw);}
 // ---- a light, off the truck to the line ------------------------------------------
 private readonly waits=new Map<Actor,Point>();
 private slotFree(id:number){const g=groupOf(id);if(!g)return true;const before=id-LANES;return this.state.stock[before]!=='truck'&&!this.held.has(before)||this.done.has(before)&&!this.held.has(before);}
 private *unload(a:Actor,id:number):Script{
  const s=this.state,t=truckOf(id,variantOf(s)),j=truckIds(t,variantOf(s)).indexOf(id),col=t+':'+j%2,[x,z]=truckSpot(t,j),foot=TRUCK.foot,k=this.kit[id],sx=unitX(laneOf(id)),sz=rowZ(groupOf(id));
  // Not before the one that goes in front of it is on its way: nobody can pull round it.
  const ahead=truckIds(t,variantOf(s))[j-2],clear=()=>!this.rampOf.has(col)&&(ahead===undefined||this.kit[ahead].position.z>foot)&&(groupOf(id)===0||this.slotFree(id)||this.held.has(id-LANES)&&this.kit[id-LANES].position.z>-14.2);
  if(!clear()){const spot=waitSpots(t).find(p=>![...this.waits].some(([o,q])=>o!==a&&near(p,q)<.5))!;this.waits.set(a,spot);yield* this.nav(a,spot,0);yield* this.until(a,clear);this.waits.delete(a);}
  this.rampOf.set(col,a);yield* this.nav(a,[x,foot+.35],null,2.9);yield* this.step1(a,[[x,z+GRIP]],PI,2.5);yield* this.hold(a,id);const mouth='m'+t;yield* this.until(a,()=>!this.rampOf.has(mouth)&&!this.crossing(id,x),()=>this.moves.still(a,k,BAR));this.rampOf.set(mouth,a);
  yield* this.roll(a,id,[[x,foot+.95]],2.3,true);const way:Point[]=[[sx,-14.5],[sx,sz]],b=this.kit[id].position;
  // Nobody gets swung into: whoever is squeezing by goes first.
  let held=0;while(held<3&&(this.all.some(o=>o!==a&&!this.loaded.has(o)&&near([o.root.position.x,o.root.position.z],[b.x,b.z])<1.25)||[...this.held].some(([o,h])=>o!==id&&h.turn<this.held.get(id)!.turn&&near([this.kit[o].position.x,this.kit[o].position.z],[b.x,b.z])<1.45))){held+=yield;this.moves.still(a,k,BAR);}yield* this.swing(a,id,Math.atan2(sx-b.x,-14.5-b.z));
  const go=this.push(a,id,way,0,2.8,'LANE '+(laneOf(id)+1),()=>this.slotFree(id)),free=()=>{if(Math.hypot(k.position.x-x,k.position.z-foot-.95)>1.15)for(const w of [col,mouth])if(this.rampOf.get(w)===a)this.rampOf.delete(w);};
  let r=go.next(0);while(!r.done){const dt=yield;free();r=go.next(dt);}for(const w of [col,mouth])if(this.rampOf.get(w)===a)this.rampOf.delete(w);yield* this.drop(a,id);this.land(id,r.value);
 }
 // ---- the line to its pod ------------------------------------------------------------
 private *reach(a:Actor,id:number):Script{yield* this.onFoot(a,()=>this.moves.behind(this.kit[id],BAR),()=>this.kit[id].rotation.y,'NUMBER '+podLabel(id),'TAKE HOLD');yield* this.hold(a,id);}
 private *load(a:Actor,id:number):Script{
  const k=laneOf(id),g=groupOf(id),x=bayX(k);yield* this.until(a,()=>(g===0||this.gone(id-LANES))&&(a!==this.me||this.atFront(id)));yield* this.reach(a,id);
  const way:Point[]=[[unitX(k),-.6],[x,HOLD_Z],[x,standZ(k)]],byHand=yield* this.push(a,id,way,0,2.35,'POD '+podLabel(id),()=>this.still&&groupHere(this.turn)===g);
  yield* this.brake(a,id);yield* this.drop(a,id);this.land(id,byHand);yield* this.stepOut(a,k,id+LANES<POD_COUNT);
 }
 /** At the front of the line with nobody's hands on it. */
 private atFront(id:number){return Math.abs(this.kit[id].position.z-rowZ(0))<.1&&!this.held.has(id);}
 /** Your mate in your own lane: brings the next one up to the front, and takes the ones you bring back on down the line. */
 private *mate(a:Actor):Script{
  const lane=yourLane(this.state),ids=Array.from({length:GROUPS},(_,g)=>lane+g*LANES),s=this.state;
  if(s.phase==='pods'){const id=ids.find(i=>s.stock[i]==='staged'&&!this.held.has(i)&&!this.done.has(i)&&!this.atFront(i)&&(i<LANES||this.gone(i-LANES)));if(id===undefined)return;
   yield* this.nav(a,this.moves.behind(this.kit[id],BAR),0);yield* this.hold(a,id);yield* this.roll(a,id,[[unitX(lane),rowZ(0)]],2.4);yield* this.swing(a,id,0);yield* this.drop(a,id);yield* this.step1(a,[[unitX(lane),rowZ(0)-GRIP-.35]],null,2);return;}
  const id=ids.find(i=>this.down(i));if(id===undefined)return;const to=rowZ(GROUPS-1-groupOf(id));
  yield* this.until(a,()=>near([this.me.root.position.x,this.me.root.position.z],this.moves.behind(this.kit[id],BAR))>.9);yield* this.nav(a,this.moves.behind(this.kit[id],BAR),PI);yield* this.hold(a,id);yield* this.roll(a,id,[[unitX(lane),to]],2.4);yield* this.swing(a,id,PI);yield* this.drop(a,id);yield* this.step1(a,[[unitX(lane)+.3,to+GRIP+.3],[walkX(lane),to+GRIP+.8]],null,2);
 }
 /** Back in your lane, but not yet down in its own place. */
 private down(id:number){const s=this.state;return laneOf(id)===yourLane(s)&&(s.stock[id]==='returned'||this.done.has(id))&&!this.held.has(id)&&!this.packing.has(id)&&this.kit[id].position.z>rowZ(GROUPS-1-groupOf(id))+.1;}
 private mateNeeded(){const s=this.state,l=yourLane(s);return s.phase==='pods'?s.stock.some((p,i)=>laneOf(i)===l&&p==='staged'&&!this.held.has(i)&&!this.done.has(i)&&!this.atFront(i)&&(i<LANES||this.gone(i-LANES))):s.phase==='strike'||s.phase==='pack'?s.stock.some((_,i)=>this.down(i)):false;}
 /** Has the light in front left the line? */
 private gone(id:number){return this.state.stock[id]==='pod'||this.held.has(id)&&this.kit[id].position.z>-1||this.done.has(id);}
 /** Back out over the sill. The wheel waits for this. */
 private *stepOut(a:Actor,k:number,next:boolean):Script{const x=bayX(k);if(a===this.me&&next)return;yield* this.step1(a,[[x,edgeZ(x)-1.05]],null,2.3);}
 // ---- and back again --------------------------------------------------------------------
 private *strike(a:Actor,id:number):Script{
  const k=laneOf(id),g=groupOf(id),x=bayX(k),sx=unitX(k),sz=rowZ(a===this.me?0:GROUPS-1-g);
  if(a!==this.me||this.auto){/* Next to the player's pod only their neighbour waits on the player's side. */const [px,bz]=besidePod(k),bx=Math.abs(k-yourLane(this.state))===1&&a!==this.neighbour?2*x-px:px;if(a.root.position.z<-.5)yield* this.nav(a,[bx,-.95]);yield* this.nav(a,[bx,bz],0);yield* this.until(a,()=>g===0||this.state.stock[id-LANES]!=='pod'||this.clearOf(id-LANES)||this.done.has(id-LANES));}
  if(a===this.me)yield* this.onFoot(a,()=>this.moves.behind(this.kit[id],BAR),()=>0,'POD '+podLabel(id),'TAKE HOLD',()=>this.still&&groupHere(this.turn)===g,[[x,edgeZ(x)-1.3]]);
  else{yield* this.until(a,()=>this.still&&groupHere(this.turn)===g);yield* this.step1(a,[[x,edgeZ(x)-.9],this.moves.behind(this.kit[id],BAR)],0,2.2);}
  yield* this.hold(a,id);const byHand=yield* this.push(a,id,[[x,2.7],[sx,-.5],[sx,sz]],PI,2.4,'BACK IN LINE',()=>a!==this.me||!this.kit.some((q,i)=>i!==id&&laneOf(i)===k&&q.visible&&q.position.z>-3.2&&q.position.z<-.6),true);yield* this.drop(a,id);this.land(id,byHand);
 }
 // ---- on to the trucks --------------------------------------------------------------------
 private *pack(a:Actor,id:number):Script{
  const v=variantOf(this.state),t=truckOf(id,v),j=truckIds(t,v).indexOf(id),p=bed(id,v),col=t+':'+p%2,[x,z]=truckSpot(t,p),k=laneOf(id),foot=TRUCK.foot,g=groupOf(id);
  yield* this.until(a,()=>(g===0||this.left(id-LANES))&&!this.down(id)&&!this.held.has(id));if(a===this.me)yield* this.reach(a,id);else{yield* this.nav(a,this.moves.behind(this.kit[id],BAR),PI);yield* this.hold(a,id);}
  // Out of the lanes in loading order, so nobody is boxed in at the ramps.
  const all=v==='split-loads'?truckIds(t,v):packOrder(this.state),n=all.indexOf(id);yield* this.until(a,()=>n<1||this.past(all[n-1],unitX(k))&&!this.between(all[n-1],unitX(k),x),()=>this.moves.still(a,this.kit[id],BAR));
  // The way up is only yours once the one before you is off it.
  const q=this.kit[id],up=()=>{if(this.rampOf.get(col)===a)return true;if(this.rampOf.has(col)||this.wagons[t].ramp<1||q.position.z>-14.6||truckIds(t,v).some((i,n)=>n<j&&bed(i,v)%2===p%2&&!this.stowed(i)))return false;this.rampOf.set(col,a);return true;};
  const byHand=yield* this.push(a,id,[[unitX(k),-13.9],[x,-15.2],[x,foot+.55]],PI,2.8,'TRUCK '+(t+1),up);yield* this.roll(a,id,[[x,z]],2.3);yield* this.swing(a,id,PI);yield* this.drop(a,id);this.put(q,{x,y:TRUCK.deck,z,yaw:PI});this.land(id,byHand);
  yield* this.step1(a,[[x,foot+.2]],null,2.7);if(this.rampOf.get(col)===a)this.rampOf.delete(col);yield* this.step1(a,[[truckX(t)+(p%2?1.6:-1.6),foot+.75]],null,2.7);
 }
 /** Somebody else's light is going by at the bottom of this ramp, or will on its way to its lane.
  * One already told to come down counts, so the second waits up in its truck. */
 private crossing(id:number,x:number){return [...this.held].some(([o,h])=>{const q=this.kit[o].position,coming=[...this.rampOf].some(([w,who])=>who===h.actor&&w[0]==='m');if(o===id||q.z>-14||!coming&&(q.y>.03||q.z<-17.2))return false;const to=unitX(laneOf(o));return q.z<-14.8&&Math.abs(q.x-x)<1.6||x>Math.min(q.x,to)-.9&&x<Math.max(q.x,to)+.9;});}
 /** Away out of the lanes, and on past the lane at `x`. */
 private past(id:number,x:number){const v=variantOf(this.state),q=this.kit[id].position,to=truckSpot(truckOf(id,v),bed(id,v))[0];return this.lined(id)||this.held.has(id)&&q.z<-14.1&&(q.x-x)*Math.sign(to-q.x)>1.15;}
 /** Waiting at the bottom of its ramp, in the way of one going from lane `a` to ramp side `b`. */
 private between(id:number,a:number,b:number){const q=this.kit[id].position;return this.held.has(id)&&q.z>TRUCK.foot+.1&&q.x>Math.min(a,b)-.3&&q.x<Math.max(a,b)+.3;}
 /** Square to its own ramp, or up it already. */
 private lined(id:number){if(this.stowed(id))return true;const v=variantOf(this.state),t=truckOf(id,v),q=this.kit[id].position;return this.held.has(id)&&q.z<-14.5&&Math.abs(q.x-truckSpot(t,bed(id,v))[0])<.45;}
 private left(id:number){return this.stowed(id)||this.held.has(id)&&this.kit[id].position.z<rowZ(GROUPS-1-groupOf(id))-1.1;}
 // ---- who does what ---------------------------------------------------------------------------
 private job(a:Actor,id:number):Script{const p=this.state.phase;this.claimed.add(id);if(p==='pack'||this.state.stock[id]==='returned'){this.packing.add(id);return this.pack(a,id);}return p==='unload'?this.unload(a,id):p==='pods'?this.load(a,id):p==='strike'?this.strike(a,id):this.pack(a,id);}
 /** The next light for this person, or -1. */
 private next(n:number):number{
  const s=this.state,p=s.phase,from=({unload:'truck',pods:'staged',strike:'pod',pack:'returned'} as Partial<Record<string,string>>)[p];if(!from)return -1;const free=(id:number)=>s.stock[id]===from&&!this.claimed.has(id)&&!this.done.has(id)&&!this.packing.has(id);
  if(n===END_HAND)return -1;if(n===0)return order(s).find(id=>free(id)&&yours(s,id))??-1;
  if(p==='unload'){const id=order(s).find(id=>free(id)&&!yours(s,id))??-1,t=truckOf(id,variantOf(s));return id>=0&&this.wagons[t].ramp>.98?id:-1;}
  if(p==='pack')return this.toPack(false);
  if(n>=MATE)return p==='strike'&&n>MATE?this.toPack(true):-1;
  // Two to a lane, turn about, each off again as soon as the one in front is away.
  const lanes=Array.from({length:LANES},(_,k)=>k).filter(k=>k!==yourLane(s)),k=lanes[(n-1)%3],due=this.due(),id=order(s).find(id=>laneOf(id)===k&&free(id));if(id===undefined)return p==='strike'?this.toPack(true):-1;
  const mate=this.crew[n>3?n-3:n+3],late=groupOf(id)%2!==Number(n>3)&&this.fresh(mate);return !late&&groupOf(id)<=(due<0?0:due)+1?id:-1;
 }
 /** The next one on to a truck, or -1. `early`: while the last ones are still coming out, the crew make a start. */
 private toPack(early:boolean):number{
  const s=this.state,v=variantOf(s),free=(id:number)=>s.stock[id]==='returned'&&!this.packing.has(id)&&!this.stowed(id),mine=(id:number)=>!early&&yours(s,id);
  const ready=(id:number)=>this.wagons[truckOf(id,v)].ramp>.98&&(id<LANES||this.left(id-LANES))&&!this.down(id)&&!this.held.has(id);
  // Each truck in one lane: two trucks at a time. Otherwise strictly in turn.
  if(v==='split-loads')return truckOrder(s).filter(t=>truckIds(t,v).some(i=>!this.stowed(i))).slice(0,2).map(t=>truckIds(t,v).find(i=>!this.stowed(i)&&!this.packing.has(i)&&!mine(i))??-1).filter(i=>i>=0&&free(i)&&ready(i)).sort((a,b)=>groupOf(a)-groupOf(b))[0]??-1;
  const id=packOrder(s).find(id=>!this.stowed(id)&&!this.packing.has(id)&&!mine(id))??-1;return id>=0&&free(id)&&ready(id)?id:-1;
 }
 /** The one who works the lane next to the player's, so the nearest to the camera of all the pushers. */
 get neighbour():Actor{return this.all[yourLane(this.state)>1?3:4];}
 /** The other one of the pair is free and nearer their turn. */
 private fresh(a:Actor){return !this.loaded.has(a)&&this.resting.has(a);}
 private readonly resting=new Set<Actor>();
 private *hand1(a:Actor,n:number):Script{while(true){if(n===MATE&&this.mateNeeded()){yield* this.mate(a);continue;}const id=this.next(n);if(id>=0){this.resting.delete(a);yield* this.job(a,id);continue;}this.resting.add(a);yield* this.rest(a,n,()=>this.next(n)>=0||n===MATE&&this.mateNeeded());}}
 /** Nothing to do for a minute: out of the way, or along the front to watch. */
 private *rest(a:Actor,n:number,call:()=>boolean):Script{
  const p=this.state.phase,at=this.station(n),was=p,stop=()=>call()||this.state.phase!==was;
  if(yield* unless(this.wander(a,at),stop))return;while(!stop()){yield;const c=this.time-this.cheerAt-n*.13;if(p==='show'&&c>0&&c<4.5){const y=1.72+.08*Math.sin(this.time*8+n);this.verbs.step(a,0,Math.min(1,c*3,(4.5-c)*2),1.4,[V(-.3,y,.08),V(.3,y,.08)]);}else this.verbs.step(a);}
 }
 private *wander(a:Actor,at:Goal):Script{const x=a.root.position.x;for(let k=0;k<LANES;k++)if(a.root.position.z>edgeZ(x)-.4&&Math.abs(x-bayX(k))<1.4)yield* this.step1(a,[[bayX(k),edgeZ(bayX(k))-1.1]],null,2.3);yield* this.nav(a,[at.x,at.z],at.yaw,2.2);}
 /** The player's own person: the same work, with the player's hands on it. */
 private *mine():Script{
  const a=this.me;
  while(true){
   const s=this.state,p=s.phase,id=this.next(0);
   if(p==='ready'){this.move='light';yield* this.onFoot(a,()=>[DESK_SPOT.x,DESK_SPOT.z],()=>DESK_SPOT.yaw,'THE DESK','LIGHT IT UP');yield* this.tap(a);this.lightUp();continue;}
   if(p==='show'&&faultPod(s)!==null){yield* this.recover(a);continue;}
   if(p==='pack'&&s.spare==='used'&&id<0&&!this.pending()){this.move='case';yield* this.casesHome(a);continue;}
   if(p==='dispatch'){const t=nextTruck(s);this.move='send'+t;if(this.wagonJobs.has(t)){yield;this.verbs.step(a);continue;}yield* this.signal(a,t);if(this.state===s)this.to(advanceNye(s));yield* wait(.4);continue;}
   if(id>=0&&(p!=='unload'&&p!=='pack'||this.wagons[truckOf(id,variantOf(s))].ramp>.98&&this.near(id))){this.move=p+id;yield* this.job(a,id);continue;}
   yield* this.rest(a,0,()=>{const i=this.next(0);return i>=0&&(p!=='unload'&&p!=='pack'||this.wagons[truckOf(i,variantOf(this.state))].ramp>.98&&this.near(i))||this.state.phase==='pack'&&this.state.spare==='used'&&i<0&&!this.pending()||this.state.phase==='show'&&faultPod(this.state)!==null&&this.time-this.cheerAt>5;});
  }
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
  const c=this.spares[i],k=laneOf(FAULT_POD),x=bayX(k),spot:Goal={x:x-.75,z:edgeZ(x)+.42,yaw:0};const own=spareSpot(i);if(near([a.root.position.x,a.root.position.z],[own[0]-.62,own[1]])>.05)yield* this.step1(a,[[own[0]-.62,own[1]]],PI/2,1.7);else yield* this.moves.turn(a,PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,.62);this.emit('case');
  const ready=()=>this.still&&groupHere(this.turn)===groupOf(FAULT_POD);
  yield* this.carry(a,c,[[x-.1,edgeZ(x)-1.4],[x-.1,edgeZ(x)+.18]],0,'POD 16',ready);
  yield* this.moves.setDown(a,c,V(spot.x+.55,0,edgeZ(x)+.68),0);yield* this.plug(a,c);const next=repairNye(this.state,FAULT_POD);this.emit('fixed');
  yield* this.moves.pickUp(a,c,.62);this.cheerAt=this.time-1.5;yield* this.step1(a,[[x-.1,edgeZ(x)-1.3]],null,1.9,()=>this.moves.carryStep(a,c,.62));this.to(next);
  const [sx,sz]=spareSpot(i);yield* this.step1(a,this.way(a,[sx-.62,sz]),PI/2,2.2,()=>this.moves.carryStep(a,c,.62));yield* this.moves.setDown(a,c,V(sx,0,sz),-PI/2);this.loaded.delete(a);
 }
 private *plug(a:Actor,c:T.Object3D):Script{
  const p=a.root.position,pose=()=>this.verbs.step(a,.75,1,.5,this.verbs.wrists(a,[c.position.clone().add(V(-.12,.42,-.05)),c.position.clone().add(V(.12,.42,-.05))]));let done=0;yield* tween(.3,()=>pose());
  if(!this.auto){const h=this.hands1('signal','C16','',{x:p.x,z:p.z,yaw:a.root.rotation.y},[]);h.verb='PLUG IN';h.ready=true;h.hold=true;this.you=h;this.emit('yours');while(done<1&&!this.auto){const dt=yield;done=clamp(done+(this.hand.spray?dt/1.1:-dt*.4),0,1);h.press=done;pose();}this.you=null;}
  yield* tween((1-done)*.9+.01,()=>pose());
 }
 /** The three spares go back to the truck they belong to: yours by hand, two mates with the rest. */
 private *casesHome(a:Actor):Script{
  const t=this.spareTruck,foot:Point=[truckX(t),TRUCK.foot+.75],mates=[1,2].map(n=>this.crew[n]);let home=0;
  [0,2].forEach((i,n)=>{const m=mates[n],self=this;this.scripts.set(m,(function*():Script{yield* self.caseHome(m,i,t,n+1);home++;yield* self.hand1(m,n+1);})());});
  yield* this.onFoot(a,()=>{const [x,z]=spareSpot(1);return [x-.62,z];},()=>PI/2,'SPARE C16','PICK UP');const c=this.spares[1];yield* this.moves.turn(a,PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,.62);this.emit('case');
  yield* this.carry(a,c,[[7.2,-3.6],[7.2,-14.2],foot],PI,'TRUCK '+(t+1));yield* this.until(a,()=>!this.rampOf.has('case'),()=>this.moves.carryStep(a,c,.62));this.rampOf.set('case',a);yield* this.stow(a,1,t);this.rampOf.delete('case');yield* this.until(a,()=>home===2);this.to(returnNyeSpare(this.state));
 }
 private *caseHome(a:Actor,i:number,t:number,delay:number):Script{
  const [x,z]=spareSpot(i),c=this.spares[i],hold=()=>this.moves.carryStep(a,c,.62);yield* wait(delay*1.1);yield* this.nav(a,[x-.62,z],PI/2);this.loaded.add(a);yield* this.moves.pickUp(a,c,.62);
  yield* this.step1(a,this.way(a,[truckX(t)+1.7,TRUCK.foot+1+delay*.8]),PI,2.3,hold);yield* this.until(a,()=>!this.rampOf.has('case'),hold);this.rampOf.set('case',a);yield* this.stow(a,i,t);this.rampOf.delete('case');
 }
 private *stow(a:Actor,i:number,t:number):Script{
  const c=this.spares[i],hold=()=>this.moves.carryStep(a,c,.62),x=truckX(t)+(i-1)*.72,z=TRUCK.tail-.15;yield* this.step1(a,[[truckX(t),TRUCK.foot+.3],[truckX(t)+(i-1)*.6,TRUCK.tail+.7]],PI,2.1,hold);yield* this.moves.turn(a,PI,hold);yield* this.step1(a,[[x,z+.42]],PI,1.8,hold);
  yield* this.moves.setDown(a,c,V(x,TRUCK.deck,z),0);this.loaded.delete(a);yield* this.step1(a,[[truckX(t),TRUCK.foot+.4],[truckX(t)-1.7,TRUCK.foot+1.1]],null,2.5);
 }
 /** Stand where the driver can see you, and send them off. */
 private *signal(a:Actor,t:number):Script{
  yield* this.nav(a,[truckX(t)+1.62,TRUCK.foot+.9],PI);if(!this.auto){const h=this.hands1('signal','TRUCK '+(t+1),'',{x:a.root.position.x,z:a.root.position.z,yaw:PI},[]);h.verb='SEND IT';h.ready=true;this.you=h;this.emit('yours');while(!this.auto&&!this.pressed){yield;this.verbs.step(a);}this.you=null;}
  yield* tween(.25,u=>this.verbs.step(a,0,u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));yield* wait(.35);yield* tween(.25,u=>this.verbs.step(a,0,1-u,1.3,[V(-.17,.8,.08),V(.42,1.6,.2)]));
 }
 private *tap(a:Actor):Script{const at=()=>this.verbs.wrists(a,[V(DESK_SPOT.x+.42,.95,DESK_SPOT.z-.12),V(DESK_SPOT.x+.42,.95,DESK_SPOT.z+.14)]);yield* tween(.28,u=>this.verbs.step(a,0,u,.9,at()));yield* tween(.25,u=>this.verbs.step(a,0,1-u,.9,at()));}
 // ---- in the player's hands ---------------------------------------------------------------------------
 private hands1(kind:Hands['kind'],label:string,to:string,g:Goal,route:Point[],own?:T.Object3D):Hands{const a=this.me,b:Body=kind==='push'?{x:own!.position.x,z:own!.position.z,yaw:own!.rotation.y,speed:0}:{x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y,speed:0};this.soft={throttle:0,steer:0};return {kind,label,to,body:b,gait:kind==='push'?PUSH:kind==='carry'?CARRY:RUN,size:kind==='push'?UNIT.r:.27,route,goal:g,fit:fit(b,g),back:false,verb:'',ready:false,own,clock:0,press:0,hold:false};}
 /** What the player can walk or roll into. */
 private rounds(h:Hands):Round[]{
  const out:Round[]=[],b=h.body,by=(p:T.Vector3)=>Math.abs(p.x-b.x)<3&&Math.abs(p.z-b.z)<3&&Math.abs(p.y-groundAt(b.x,b.z))<.4;
  for(const k of this.kit)if(k!==h.own&&k.visible&&by(k.position))for(const s of [-.24,.24])out.push({x:k.position.x+Math.cos(k.rotation.y)*s,z:k.position.z-Math.sin(k.rotation.y)*s,r:.27});
  for(const c of this.spares)if(c!==h.own&&c.visible&&by(c.position))out.push({x:c.position.x,z:c.position.z,r:.27});
  for(const o of this.all)if(o!==this.me&&by(o.root.position))out.push({x:o.root.position.x,z:o.root.position.z,r:.2});return out;
 }
 /** One step under the stick. A light is slow to get going, slow to stop and swings wide. */
 private handle(h:Hands,dt:number){
  let input=this.hand;h.clock+=dt;
  if(h.kind==='push'){const s=this.soft,to=(a:number,b:number,r:number)=>a+clamp(b-a,-r*dt,r*dt),more=Math.abs(input.throttle)>Math.abs(s.throttle);s.throttle=to(s.throttle,input.throttle,more?HEAVY.go:HEAVY.stop);s.steer=to(s.steer,input.steer,HEAVY.swing);input={...input,throttle:s.throttle,steer:s.steer};}
  const slow=h.kind==='push'&&h.fit.off<1?.55:1,moved=drive(h.body,input,{...h.gait,forward:h.gait.forward*slow},dt),eased=h.kind==='feet'||h.route.length>1?moved:guide(moved,h.goal,dt);
  const {body,hit}=clear(eased,this.rounds(h),this.blocks(),h.size,h.kind==='push'?GRIP:0);let out=body;
  if(h.kind==='push'){const k=keepOff(body,bay=>this.open(bay)&&(this.state.phase!=='pods'||bay===this.bay(h)),h.size);if(k.over){const wrong=this.state.phase==='pods'&&Math.abs(body.x-bayX(Math.round(body.x/5.4+1.5)))<DOOR/2&&Math.round(body.x/5.4+1.5)!==this.bay(h)&&this.still;if(this.time-this.yellowAt>2.5&&body.speed>.35){this.yellowAt=this.time;this.emit(wrong?'wrong':'yellow');}out={...k.body,speed:Math.min(body.speed,.5)};this.soft.throttle=Math.min(this.soft.throttle,.25);}}
  else{const k=keepOff(body,this.open,.2);out=k.body;}
  if(hit>.7&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.emit('knock');}
  h.body=out;
  while(h.route.length>1){const [p,q]=h.route,d=(r:Point)=>Math.hypot(r[0]-out.x,r[1]-out.z);if(d(p)<(h.back?.55:h.kind==='push'?.85:.3)||!h.back&&d(q)<near(p,q)*.9&&Math.abs(q[0]-p[0])<.3){h.route.shift();h.back=false;}else break;}
  h.fit=fit(out,h.goal);
 }
 private bay(h:Hands){return Math.round(h.goal.x/5.4+1.5);}
 /** Roll it there. True if the player brought it home; at any moment the crew can finish it, or hand it back. */
 private *push(a:Actor,id:number,route:readonly Point[],yaw:number,speed:number,to:string,ready:()=>boolean=()=>true,back=false):Generator<void,boolean,number>{
  const k=this.kit[id],goal:Goal={x:route.at(-1)![0],z:route.at(-1)![1],yaw};let left:Point[]=[...route];
  while(true){
   if(a===this.me&&!this.auto){
    const h=this.hands1('push',podLabel(id),to,goal,left,k);h.back=back&&left.length===route.length;const pod=this.state.phase==='pods';if(pod)h.verb='BRAKE ON';this.you=h;this.emit('yours');let on=0;
    while(!this.auto){const dt=yield;this.handle(h,dt);const b=h.body;k.position.set(b.x,0,b.z);k.rotation.set(0,b.yaw,0);this.moves.still(a,k,BAR);on=h.fit.on&&Math.abs(b.speed)<(pod?.45:.9)&&ready()?on+dt:0;h.ready=pod&&on>0;if(pod?on>0&&this.pressed:on>.2)break;}
    this.you=null;if(this.auto){left=h.route;back=back&&h.back;continue;}
    const from=h.body;this.emit(h.fit.bang?'bang':'down');yield* tween(.3,u=>{k.position.set(lerp(from.x,goal.x,u),0,lerp(from.z,goal.z,u));k.rotation.set(0,spin(from.yaw,yaw,u),0);this.moves.still(a,k,BAR);});return true;
   }
   const mineBack=()=>a===this.me&&!this.auto,last=left.at(-1)!;
   if(back){if(yield* unless(this.roll(a,id,[left[0]],1.7,true),mineBack))continue;back=false;left=left.slice(1);}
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
 private *onFoot(a:Actor,at:()=>Point,yaw:()=>number,to:string,verb:Verb,ready:()=>boolean=()=>true,via:Point[]=[],here?:()=>boolean):Script{
  while(true){
   const [x,z]=at(),p=a.root.position;
   if(a===this.me&&!this.auto){
    const h=this.hands1('feet','',to,{x,z,yaw:yaw()},[]);h.verb=verb;this.you=h;this.emit('yours');let look=0;
    while(!this.auto){const dt=yield;const [gx,gz]=at();h.goal={x:gx,z:gz,yaw:yaw()};look-=dt;if(look<=0){look=.25;const w=this.way(a,h.goal.z>edgeZ(gx)&&!this.still?[gx,edgeZ(gx)-1.3]:[gx,gz]);h.route=w.length?w:[[gx,gz]];}
     this.handle(h,dt);const far=Math.hypot(h.body.x-p.x,h.body.z-p.z),u=Math.min(1,dt*5/Math.max(far,.001)),nx=lerp(p.x,h.body.x,u),nz=lerp(p.z,h.body.z,u);p.set(nx,groundAt(nx,nz),nz);a.root.rotation.y=h.body.yaw;this.verbs.step(a);h.ready=ready()&&(here?here():h.fit.off<.62);if(h.ready&&this.pressed){this.you=null;if(here)return;break;}}
    this.you=null;if(this.auto)continue;const [gx,gz]=at();if(h.fit.off>.05)yield* this.step1(a,[[gx,gz]],yaw(),1.7);else yield* this.moves.turn(a,yaw());return;
   }
   const back=()=>a===this.me&&!this.auto;let cut=false;
   for(const v of via){cut=yield* unless(this.nav(a,v,null,2.6),back);if(cut)break;}if(cut)continue;
   if(yield* unless(this.until(a,ready),back))continue;const [ix,iz]=at();if(iz>edgeZ(ix)&&p.z<iz?yield* unless(this.step1(a,[[ix,iz]],yaw(),2.3),back):yield* unless(this.nav(a,[ix,iz],yaw(),2.9),back))continue;return;
  }
 }
 /** The same with something in your arms. */
 private *carry(a:Actor,c:T.Object3D,route:readonly Point[],yaw:number,to:string,ready:()=>boolean=()=>true):Script{
  const goal:Goal={x:route.at(-1)![0],z:route.at(-1)![1],yaw},hold=()=>this.moves.carryStep(a,c,.62);let left=[...route];
  while(true){
   if(!this.auto){const h=this.hands1('carry','C16',to,goal,left,c);this.you=h;this.emit('yours');let on=0;
    while(!this.auto){const dt=yield;this.handle(h,dt);a.root.position.set(h.body.x,groundAt(h.body.x,h.body.z),h.body.z);a.root.rotation.y=h.body.yaw;hold();on=h.fit.off<.5&&ready()?on+dt:0;if(on>.15)break;}
    this.you=null;left=h.route;if(this.auto)continue;yield* this.step1(a,[[goal.x,goal.z]],yaw,1.6,hold);yield* this.moves.turn(a,yaw,hold);return;}
   const back=()=>!this.auto;let cut=false;while(left.length>1&&!cut){const w=this.way(a,left[0]);cut=yield* unless(this.step1(a,w,null,2.4,hold),back);if(!cut)left=left.slice(1);}if(cut)continue;
   if(yield* unless(this.until(a,ready,hold),back))continue;if(yield* unless(this.step1(a,[left[0]],null,2.2,hold),back))continue;yield* this.moves.turn(a,yaw,hold);return;
  }
 }
}
