import * as T from 'three';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {soloHandCentre} from './solo-carry';
import {herasCarryGait} from './heras-crew-art';
import {turnTowards,facingTo} from './crew-turn';
import {PED_STACK_DROP,STAGE_DRESSING_SOLIDS,STAGE_PED_SECTIONS,STAGE_PED_Z,stagePedPriority} from './stage-ped-plan';
import type {makeMojoCrew} from './mojo-crew-actor';
/** The Ped pick-up after the show. Each person takes a barrier of their own with
 * the approved solo carry: flat out in front, held at its middle in both hands.
 * They walk round in lanes, so loaded people never meet empty-handed ones.
 * Game movement only, not handling guidance. */
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
export type PedWalk=(actor:Actor,target:T.Vector3,solids:readonly PedestrianSolid[],dt:number,speed:number)=>boolean;
export type PedRecoveryScene={
 installed:number[];fast:boolean;
 /** The show has only just closed: the crew is still standing by behind the line. */
 fresh:boolean;
 /** Seconds until the public has gone from this section for good; 0 once it has. */
 clearIn:(id:number)=>number;
 /** Machines that want to go and have stood still a while for somebody. */
 waiting:readonly {x:number;z:number}[];
 /** Bays that machines are on their way to. */
 wanted:readonly {x:number;z:number}[];
 /** Machines are allowed on the road, so the crew keep to the narrower lanes beside it. */
 roadsOpen:boolean;
 solids:readonly PedestrianSolid[];people:readonly PedestrianSolid[];walk:PedWalk;
};
/** A stop on the way. `face` holds one heading, stepping sideways if need be; `hold`
 * is the queue for the rack and `gate` the wait for a clear run round behind it. */
type Stop={x:number;z:number;face?:number;exact?:boolean;loaded?:boolean;hold?:boolean;gate?:boolean};
type Station={side:'south'|'north';user:number|null;waiting:number;stand:number;row:number;face:number};
type Phase='rest'|'out'|'lift'|'home'|'set'|'leave';
type Worker={phase:Phase;id:number|null;held:boolean;path:Stop[];t:number;step:number;heading:number;station:Station|null;from:T.Matrix4;slot:number;/** seconds stood on one spot */still:number;/** stepping clear of a machine that waits: where to, for which one, and for how long already */aside:{x:number;z:number;by:{x:number;z:number};t:number}|null;/** for the machine it last made room for: where that stood, how often, and since when there was no room */gave:{by:{x:number;z:number};times:number;tight:boolean}|null;look:number};
const SPEED=7,STEP_IN=2,GRIP={height:.65,lift:.22,crouch:.08},REACH=.40,LIFT_SECS=.31,SET_SECS=.34,STAND=.62,HALF_DEPTH=.31;
const RACK=PED_STACK_DROP.cargo,SOUTH=0,NORTH=Math.PI;
/** Stand-by behind the line as the last song ends, and backstage left by the rack once it is done. */
const PED_CREW_READY=[0,1,2,3,4].map(i=>({x:-18.9+i*1.3,z:-15.9}));
export const PED_CREW_REST=[0,1,2,3,4].map(i=>({x:i%2?-12.95:-12.1,z:-21.9+i*.55}));
export const PED_STACK_SLOT=(i:number)=>new T.Matrix4().compose(new T.Vector3(0,.08,-.39+i*.022),new T.Quaternion(),new T.Vector3(.79,.92,.22));
/** One-way lanes. Home from the west comes down between the two forklift roads, and
 * home from the east runs behind the stage with the empty-handed going out beside it. */
const LANE_OUT_X=-20.15,LANE_SOUTH_X=-21.7,LANE_NORTH_X=-23.95,LANE_WAIT_X=-14.6,ROW_OUT=-14.65,ROW_HOME=-16.1;
const LANE_EAST_X=21.45,LANE_EAST_OUT_X=23.2,WEST=-Math.PI/2,FIELD_REACH=.455;
/** Behind the stage: walking forwards with the kit while the roads are shut, tight to the stage after. */
const BACK={shut:{home:-24.72,out:-26.6},open:{home:-24.1,out:-25.15}};
const BEHIND_STAGE_Z=-24.12;
/** How far ahead of a moving machine people keep clear, and half the width of that strip. */
const MACHINE={ahead:9,behind:0,side:1.8},LORRY={ahead:80,behind:9,side:2.6};
/** Room for a machine to turn on the spot with a carrier on, and how long people stay out of it at most. */
const STEP_CLEAR={room:4.4,near:4.2,still:.6,most:8,/** times for one meeting, and seconds between looks for a spot */times:2,again:.5};
const away=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export class StagePedRecovery{
 /** How often somebody stepped clear of a machine, the most often for one meeting, and how often there was nowhere to go. */
 stepped=0;gave=0;noRoom=0;
 private workers:Worker[];
 private stations:Station[]=[
  {side:'south',user:null,waiting:0,stand:RACK.z+1.09,row:-22.6,face:NORTH},
  {side:'north',user:null,waiting:0,stand:RACK.z-1.09,row:-26.05,face:SOUTH},
 ];
 readonly panels:T.Matrix4[];
 constructor(private readonly crew:readonly Actor[],private readonly stackMatrix:()=>T.Matrix4){
  this.workers=crew.map(()=>this.blank());this.panels=crew.map(()=>new T.Matrix4());
 }
 private blank():Worker{return {phase:'rest',id:null,held:false,path:[],t:0,step:0,heading:NORTH,station:null,from:new T.Matrix4(),slot:0,still:0,aside:null,gave:null,look:0};}
 reset(){this.workers=this.crew.map(()=>this.blank());for(const s of this.stations){s.user=null;s.waiting=0;}}
 get held(){return this.workers.flatMap(w=>w.held&&w.id!==null?[w.id]:[]);}
 get idle(){return this.workers.every(w=>w.id===null);}
 holds(i:number){return this.workers[i].held;}
 get diagnostics(){return this.workers.map((w,i)=>w.id===null?null:{id:w.id,reverse:true,gripped:w.held,x:Number(this.crew[i].root.position.x.toFixed(2)),z:Number(this.crew[i].root.position.z.toFixed(2)),doing:w.phase});}
 /** The crew camera stays with one person rather than jumping between them. */
 get focus(){const lead=this.crew[0].root;return lead.visible?lead.position.clone().add(new T.Vector3(0,.6,0)):undefined;}
 private seen=new Map<string,{x:number;z:number}>();private moving:{x:number;z:number;dx:number;dz:number;lorry:boolean}[]=[];
 update(s:PedRecoveryScene,dt:number){
  this.moving=[];for(const q of s.solids)if(q.id.startsWith('plant-')||q.id==='rigid-body'){const old=this.seen.get(q.id),d=old?away(q,old):0;if(old&&d>.01)this.moving.push({x:q.x,z:q.z,dx:(q.x-old.x)/d,dz:(q.z-old.z)/d,lorry:q.id==='rigid-body'});this.seen.set(q.id,{x:q.x,z:q.z});}
  this.workers.forEach((w,i)=>{
   const actor=this.crew[i],at=actor.root.position;
   if(!actor.root.visible){const p=(s.fresh?PED_CREW_READY:PED_CREW_REST)[i];s.walk(actor,new T.Vector3(p.x,0,p.z),this.around(i,s),dt,SPEED);actor.root.visible=true;actor.root.rotation.y=w.heading=NORTH;}
   if(w.phase==='rest'||w.phase==='leave'&&w.path.length<=1&&w.id===null){const id=this.choose(i,s);if(id!==null)this.send(i,id,s);}
   if(w.phase==='lift')this.lift(i,s,dt);
   else if(w.phase==='set')this.set(i,s,dt);
   else{const x=at.x,z=at.z;if(!this.stepClear(i,s,dt))this.travel(i,s,dt);w.still=Math.hypot(at.x-x,at.z-z)>.003?0:w.still+dt;}
   if(w.station&&!w.held&&w.phase!=='set'&&away(at,{x:RACK.x,z:w.station.stand})>1.25)this.release(w);
  });
 }
 /** Whatever shuts the bay a machine is on its way to comes out first, or it would stand there and wait for it.
  * Then barriers across the vehicle road, then those by the forklift bays, then the far ends. */
 private choose(i:number,s:PedRecoveryScene){
  const at=this.crew[i].root.position,taken=new Set(this.workers.flatMap(w=>w.id===null?[]:[w.id]));
  const options=s.installed.filter(id=>!taken.has(id)).map(id=>{const p=STAGE_PED_SECTIONS[id],far=away(at,p)+(p.x>0?12:3);return {id,far,wait:s.clearIn(id)-far/SPEED,rank:s.wanted.some(q=>away(q,p)<4.5)?-1:stagePedPriority(p)};});
  if(!options.length)return null;
  const ready=options.filter(o=>o.wait<=.3);
  return (ready.length?ready.sort((a,b)=>a.rank-b.rank||(a.rank<2?a.far-b.far:b.far-a.far)):options.sort((a,b)=>a.wait-b.wait||a.rank-b.rank||a.far-b.far).slice(0,options[0].wait<1.5?1:0))[0]?.id??null;
 }
 private field(id:number){return STAGE_PED_SECTIONS[id].x>28;}
 /** The far-end lift is from the field, kept off the medical tent's front. */
 private reach(id:number){return this.field(id)?FIELD_REACH:REACH;}
 private send(i:number,id:number,s:PedRecoveryScene){
  const w=this.workers[i],at=this.crew[i].root.position,p=STAGE_PED_SECTIONS[id],path:Stop[]=[];w.id=id;w.phase='out';w.t=0;
  const front=at.z>-17.3,back=(s.roadsOpen?BACK.open:BACK.shut).out,row=s.roadsOpen?ROW_OUT:-16.2;
  if(p.x<0){
   if(!front){if(at.x>-19.9)path.push({x:LANE_OUT_X,z:at.z<-25?-26.1:-22.55});path.push({x:LANE_OUT_X,z:p.x<LANE_OUT_X?row:ROW_OUT});}
   path.push({x:p.x,z:p.x<LANE_OUT_X?row:ROW_OUT});
  }else{
   if(front)path.push({x:LANE_OUT_X,z:-16.2},{x:LANE_OUT_X,z:-22.55});
   if(!front&&at.x>-16&&at.z>-23)path.push({x:LANE_WAIT_X,z:-22.6},{x:LANE_WAIT_X,z:back});
   else{if(at.z>-25)path.push({x:LANE_OUT_X,z:-22.6},{x:LANE_OUT_X,z:-23.4},{x:LANE_OUT_X,z:-23.4,gate:s.roadsOpen},{x:LANE_OUT_X,z:back});path.push({x:-16.8,z:back});}
   path.push({x:LANE_EAST_OUT_X,z:back},{x:LANE_EAST_OUT_X,z:-16.4});
   // Behind the medical tent there is no room, so the far end is lifted from the empty field.
   path.push(this.field(id)?{x:24,z:-11.6}:{x:p.x,z:p.x>20?ROW_OUT:-16.4});
  }
  path.push({x:p.x,z:p.z+(this.field(id)?STAND:-STAND),face:this.field(id)?NORTH:SOUTH,exact:true});w.path=path;
 }
 /** Fixed things as they stand, plus everyone and every machine near by. Anything that
  * moves gets extra room, eased off only where it has already come that close itself. */
 private around(i:number,s:PedRecoveryScene){
  const at=this.crew[i].root.position,w=this.workers[i],own=w.id===null?'':'stage-ped-'+w.id,out:PedestrianSolid[]=[];
  const person=(q:PedestrianSolid)=>{const gap=Math.max(Math.abs(q.x-at.x),Math.abs(q.z-at.z));if(gap>4)return;const half=Math.min(.24,Math.max(.02,gap-PEDESTRIAN_RADIUS-.02));out.push({...q,halfX:half,halfZ:half});};
  for(const q of STAGE_DRESSING_SOLIDS)out.push(q);
  for(const q of s.solids){
   if(q.id===own)continue;
   if(!q.id.startsWith('plant-')&&!q.id.startsWith('carried-')){out.push(q);continue;}
   const room=[.35,.2,.1].find(extra=>pedestrianClear(at,[{...q,halfX:q.halfX+extra,halfZ:q.halfZ+extra}]))??0;out.push({...q,halfX:q.halfX+room,halfZ:q.halfZ+room});
  }
  this.crew.forEach((a,j)=>{if(j!==i&&a.root.visible)person({id:'ped-crew-'+j,x:a.root.position.x,z:a.root.position.z,halfX:.24,halfZ:.24});});
  s.people.forEach(person);
  return out;
 }
 private walkTo(i:number,x:number,z:number,s:PedRecoveryScene,dt:number,solids:readonly PedestrianSolid[],speed=SPEED){
  const a=this.crew[i],w=this.workers[i],old=a.root.position.clone(),arrived=s.walk(a,new T.Vector3(x,0,z),solids,dt,speed),delta=a.root.position.clone().sub(old);
  w.step+=delta.length()*2.3;return {arrived,delta};
 }
 private pose(i:number,delta:T.Vector3,raised:number,crouch:number,s:PedRecoveryScene){
  const a=this.crew[i],w=this.workers[i],walking=delta.lengthSq()>1e-7&&!s.fast,gait=herasCarryGait(delta,w.heading);
  a.root.rotation.y=w.heading;
  if(!w.held){a.pose(w.step,walking,0,.05,.8,gait?{gait}:undefined);return;}
  a.pose(w.step,walking,crouch,1,GRIP.height+raised,gait?{gait}:undefined);a.root.updateMatrixWorld(true);
  // The posed hands place the barrier; nothing moves it on its own.
  const hands=soloHandCentre(a.hands);this.panels[i].compose(new T.Vector3(hands.x,hands.y-GRIP.height,hands.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),w.heading),new T.Vector3(STAGE_PED_SECTIONS[w.id!].width/2.25,1,1));
 }
 private travel(i:number,s:PedRecoveryScene,dt:number){
  const w=this.workers[i],a=this.crew[i],at=a.root.position,stop=w.path[0],still=new T.Vector3();
  if(!stop){
   if(w.phase==='out'){
    const p=STAGE_PED_SECTIONS[w.id!],face=this.field(p.id)?NORTH:SOUTH;w.heading=s.fast?face:turnTowards(w.heading,face,dt);this.pose(i,still,0,0,s);
    if(!s.installed.includes(p.id)){w.id=null;w.phase='rest';return;}
    if(facingTo(w.heading,face)&&s.clearIn(p.id)<=0){w.phase='lift';w.t=0;}return;
   }
   if(w.phase==='home'){w.phase='set';w.t=0;w.from.copy(this.panels[i]);w.slot=STAGE_PED_SECTIONS.length-s.installed.length+this.workers.filter(q=>q!==w&&q.phase==='set').length;return;}
   if(w.phase==='leave')w.phase='rest';
   const rest=PED_CREW_REST[i];
   if(away(at,rest)>.15){w.path=at.z>-17.3?[{x:LANE_OUT_X,z:-16.2},{x:LANE_OUT_X,z:-22.55},{x:-15.4,z:-22.6},rest]:at.x<-16||at.z<-25?[{x:LANE_OUT_X,z:-22.55},{x:-15.4,z:-22.6},rest]:[rest];return;}
   w.heading=s.fast?NORTH:turnTowards(w.heading,NORTH,dt);this.pose(i,still,0,0,s);return;
  }
  if(stop.hold&&w.station){const mine=w.station;if(mine.user===null){mine.user=i;mine.waiting--;}if(mine.user!==i){w.heading=s.fast?mine.face:turnTowards(w.heading,mine.face,dt);this.pose(i,still,GRIP.lift,.05,s);return;}w.path.shift();return;}
  if(stop.gate){if(this.moving.some(m=>!m.lorry&&m.x>-28&&m.x<-4&&m.z>-30&&m.z<-19)){this.pose(i,still,0,.05,s);return;}w.path.shift();return;}
  if(this.mustWait(at,stop)){this.pose(i,still,GRIP.lift,.05,s);return;}
  if(this.letPast(at,stop,w)){
   const aside=this.walkTo(i,at.x,BEHIND_STAGE_Z,s,dt,this.around(i,s));w.heading=s.fast?NORTH:turnTowards(w.heading,NORTH,dt);this.pose(i,aside.delta,0,.05,s);return;
  }
  const solids=this.around(i,s),reach=away(at,stop);
  // Walk the way they are going when the barrier fits through; otherwise side-step with it.
  let face=stop.face??(reach>.05?Math.atan2(stop.x-at.x,stop.z-at.z):w.heading);
  if(stop.loaded&&stop.face===undefined){
   const ahead=Math.min(1,3/Math.max(.01,reach)),next={x:at.x+(stop.x-at.x)*ahead,z:at.z+(stop.z-at.z)*ahead},wide=STAGE_PED_SECTIONS[w.id!].width/2+.03;
   if(!pedestrianSegmentClear(at,next,s.solids.filter(q=>q.id!=='stage-ped-'+w.id),wide)&&Math.abs(stop.z-at.z)<Math.abs(stop.x-at.x))face=this.field(w.id!)&&at.z>STAGE_PED_Z?NORTH:SOUTH;
  }
  w.heading=s.fast?face:turnTowards(w.heading,face,dt);
  const turned=Math.abs(Math.atan2(Math.sin(face-w.heading),Math.cos(face-w.heading)))<(w.held?.7:2.2);
  const {arrived,delta}=turned?this.walkTo(i,stop.x,stop.z,s,dt,solids):{arrived:false,delta:still};
  this.pose(i,delta,GRIP.lift,.05,s);
  if(arrived&&(!stop.exact||away(at,stop)<.12))w.path.shift();
 }
 /** A machine waits for people on the move. For one that has stood still a while, it is people standing in its way who move. */
 private stepClear(i:number,s:PedRecoveryScene,dt:number){
  const w=this.workers[i],at=this.crew[i].root.position;
  if(!w.aside){
   w.look-=dt;if(w.still<=STEP_CLEAR.still||w.look>0)return false;const by=s.waiting.find(m=>away(m,at)<STEP_CLEAR.near);if(!by)return false;w.look=STEP_CLEAR.again;
   if(!w.gave||away(w.gave.by,by)>.5)w.gave={by:{x:by.x,z:by.z},times:0,tight:false};if(w.gave.times>=STEP_CLEAR.times)return false;
   const spot=this.spotClear(i,s);if(!spot){if(!w.gave.tight)this.noRoom++;w.gave.tight=true;return false;}w.gave.times++;this.gave=Math.max(this.gave,w.gave.times);this.stepped++;w.aside={...spot,by:{x:by.x,z:by.z},t:0};
  }
  const a=w.aside;a.t+=dt;
  // Back to work once it has gone, or if it does not take the turn.
  if(a.t>STEP_CLEAR.most||a.t>.8&&!s.waiting.some(m=>away(m,a.by)<.5)){w.aside=null;w.still=0;return false;}
  const far=away(at,a),face=far>.1&&!w.held?Math.atan2(a.x-at.x,a.z-at.z):w.heading;w.heading=s.fast?face:turnTowards(w.heading,face,dt);
  const delta=far>.05?this.walkTo(i,a.x,a.z,s,dt,this.around(i,s),w.held?SPEED/2:SPEED).delta:new T.Vector3();this.pose(i,delta,w.held?GRIP.lift:0,.05,s);return true;
 }
 /** The nearest free spot out of reach of every waiting machine, straight there and without passing nearer to one. */
 private spotClear(i:number,s:PedRecoveryScene){
  const at=this.crew[i].root.position,w=this.workers[i],solids=this.around(i,s),plant=s.solids.filter(q=>q.id.startsWith('plant-')||q.id==='rigid-body');
  const others=this.workers.flatMap(q=>q!==w&&q.aside?[q.aside]:[]);
  // A barrier in the hands goes with them, held the way it is: neither it nor they may touch anything, nor the barriers of the others.
  const c=Math.cos(w.heading),n=Math.sin(w.heading),half=w.held?STAGE_PED_SECTIONS[w.id!].width/2:0,parts=w.held?[-1,-.5,0,.5,1].map(k=>({x:c*half*k+n*REACH,z:-n*half*k+c*REACH})):[];
  const theirs=this.workers.flatMap((q,j)=>q!==w&&q.held?[{id:'held-'+j,x:this.crew[j].root.position.x+Math.sin(q.heading)*REACH,z:this.crew[j].root.position.z+Math.cos(q.heading)*REACH,halfX:STAGE_PED_SECTIONS[q.id!].width/2,halfZ:.1,yaw:q.heading}]:[]),all=[...solids,...theirs];
  const fits=(p:{x:number;z:number})=>parts.every(q=>pedestrianClear({x:p.x+q.x,z:p.z+q.z},all,.08)),way=(p:{x:number;z:number},r:number)=>{for(let d=.3;d<=r;d+=.15)if(!fits({x:at.x+(p.x-at.x)*d/r,z:at.z+(p.z-at.z)*d/r}))return false;return fits(p);};
  for(let r=.5;r<=6;r+=.5){
   let best:{x:number;z:number}|null=null,least=Infinity;
   for(let k=0;k<24;k++){
    const go=k*Math.PI/12,p={x:at.x+Math.sin(go)*r,z:at.z+Math.cos(go)*r};
    if(s.waiting.some(m=>away(m,p)<STEP_CLEAR.room||(p.x-at.x)*(at.x-m.x)+(p.z-at.z)*(at.z-m.z)<0)||plant.some(m=>away(m,p)<3)||others.some(o=>away(o,p)<1.1)||!pedestrianClear(p,all,PEDESTRIAN_RADIUS+.05)||!pedestrianSegmentClear(at,p,all)||!way(p,r))continue;
    const on=w.path[0]?away(p,w.path[0]):0;if(on<least){least=on;best=p;}
   }
   if(best)return best;
  }
  return null;
 }
 /** Behind the stage, the empty-handed step in against it while a machine goes by. */
 private letPast(at:{x:number;z:number},stop:Stop,w:Worker){
  return !w.held&&stop.z===BACK.open.out&&at.x>-16&&at.z<-23.9&&at.z>-26&&this.moving.some(m=>!m.lorry&&Math.abs(m.z-at.z)<3&&Math.abs(m.dx)>.5&&(at.x-m.x)*m.dx>-2.6&&Math.abs(at.x-m.x)<14);
 }
 /** Nobody steps out in front of a machine that is on the move; anyone already there walks on. */
 private mustWait(at:{x:number;z:number},stop:Stop){
  const far=away(at,stop);if(far<.05)return false;const next=Math.min(1,1.2/far),to={x:at.x+(stop.x-at.x)*next,z:at.z+(stop.z-at.z)*next};
  return this.moving.some(m=>{const inWay=(p:{x:number;z:number})=>{const x=p.x-m.x,z=p.z-m.z,along=x*m.dx+z*m.dz,strip=m.lorry?LORRY:MACHINE;return along>-strip.behind&&along<strip.ahead&&Math.abs(x*m.dz-z*m.dx)<strip.side;};return !inWay(at)&&inWay(to);});
 }
 private lift(i:number,s:PedRecoveryScene,dt:number){
  const w=this.workers[i],a=this.crew[i],p=STAGE_PED_SECTIONS[w.id!],side=this.field(p.id)?1:-1,solids=this.around(i,s),still=new T.Vector3();
  // One easy step in, both feet down, and only then do the hands take hold.
  if(!w.held){
   const near={x:p.x,z:p.z+side*this.reach(p.id)};
   if(away(a.root.position,near)>.03){const {delta}=this.walkTo(i,near.x,near.z,s,dt,solids,STEP_IN);this.pose(i,delta,0,0,s);if(s.fast&&away(a.root.position,near)<.03)a.root.position.set(near.x,0,near.z);return;}
   w.held=true;w.t=0;
  }
  w.t+=dt;const u=Math.min(1,w.t/(s.fast?.04:LIFT_SECS)),e=u*u*(3-2*u);this.pose(i,still,GRIP.lift*e,GRIP.crouch*(1-u),s);
  if(u===1)this.carryHome(i,s);
 }
 private carryHome(i:number,s:PedRecoveryScene){
  const w=this.workers[i],p=STAGE_PED_SECTIONS[w.id!],clear=HALF_DEPTH+p.width/2+.07,path:Stop[]=[],load=(x:number,z:number,extra:Partial<Stop>={})=>path.push({x,z,loaded:true,...extra});
  const west=p.x<0,[south,north]=this.stations,station=west&&!s.roadsOpen&&south.waiting+Number(south.user!==null)>north.waiting+Number(north.user!==null)?north:south;
  w.station=station;station.waiting++;w.phase='home';w.t=0;
  if(west&&!s.roadsOpen){
   const lane=station===north?LANE_NORTH_X:LANE_SOUTH_X;
   load(p.x,p.z-clear,{face:SOUTH});load(lane,p.z-clear);load(lane,station.row);load(lane,station.row,{hold:true});
  }else if(west){
   load(p.x,p.z-clear,{face:SOUTH});load(p.x,ROW_HOME,{face:SOUTH});load(LANE_NORTH_X,ROW_HOME);load(LANE_NORTH_X,station.row,{face:WEST});load(LANE_NORTH_X,station.row,{hold:true});
  }else{
   const row=this.field(p.id)?p.z+clear:p.z-clear,back=(s.roadsOpen?BACK.open:BACK.shut).home;
   load(p.x,row,{face:this.field(p.id)?NORTH:SOUTH});load(LANE_EAST_X,row);load(LANE_EAST_X,back);load(-13.4,back,s.roadsOpen?{face:NORTH}:{});load(LANE_WAIT_X,station.row,{face:station.face});
   load(LANE_WAIT_X,station.row,{hold:true});
  }
  load(RACK.x,station.row,{face:station.face,exact:true});load(RACK.x,station.stand,{face:station.face,exact:true});w.path=path;
 }
 private set(i:number,s:PedRecoveryScene,dt:number){
  const w=this.workers[i],a=this.crew[i];w.t+=dt;const u=Math.min(1,w.t/(s.fast?.04:SET_SECS)),e=u*u*(3-2*u);
  const target=this.stackMatrix().clone().multiply(PED_STACK_SLOT(w.slot)),from=[new T.Vector3(),new T.Quaternion(),new T.Vector3()] as const,to=[new T.Vector3(),new T.Quaternion(),new T.Vector3()] as const;
  w.from.decompose(...from);target.decompose(...to);
  // A barrier is the same either way round, so it never spins on the way in.
  const flip=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);if(Math.abs(from[1].dot(to[1]))<.707)to[1].multiply(flip);
  const pos=from[0].clone().lerp(to[0],e);pos.y=T.MathUtils.lerp(from[0].y,to[0].y,e*e);this.panels[i].compose(pos,from[1].clone().slerp(to[1],e),from[2].clone().lerp(to[2],e));
  a.root.rotation.y=w.heading;a.root.updateMatrixWorld(true);
  const grip=a.root.worldToLocal(pos.clone().add(new T.Vector3(0,GRIP.height,0)));grip.z=Math.min(.60,Math.max(REACH,grip.z));
  a.pose(w.step,false,.05,1,GRIP.height+GRIP.lift,{hands:[new T.Vector3(-.15,grip.y,grip.z),new T.Vector3(.15,grip.y,grip.z)],lean:.16*e});
  if(u<1)return;
  s.installed.splice(s.installed.indexOf(w.id!),1);w.held=false;w.id=null;w.phase='leave';
  w.path=[{x:RACK.x,z:w.station!.row},{x:LANE_OUT_X,z:w.station!.row+(w.station!.side==='south'?.05:.1)}];
 }
 private release(w:Worker){if(w.station){w.station.user=null;w.station=null;}}
}
