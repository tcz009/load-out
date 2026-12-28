import * as T from 'three';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {soloHandCentre} from './solo-carry';
import {herasCarryGait} from './heras-crew-art';
import {turnTowards,facingTo} from './crew-turn';
import {PED_STACK_DROP,STAGE_PED_SECTIONS,STAGE_PED_Z,stagePedPriority} from './stage-ped-plan';
import type {makeMojoCrew} from './mojo-crew-actor';
/** The Ped pick-up after the show. Each person takes a barrier of their own with
 * the approved solo carry: flat out in front, held at its middle in both hands.
 * They walk round in lanes, so loaded people never meet empty-handed ones.
 * Game movement only, not handling guidance. */
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
export type PedWalk=(actor:Actor,target:T.Vector3,solids:readonly PedestrianSolid[],dt:number,speed:number)=>boolean;
export type PedRecoveryScene={
 installed:number[];time:number;fast:boolean;
 /** Seconds until the public has gone from this section for good; 0 once it has. */
 clearIn:(id:number)=>number;
 /** Machines are allowed on the road, so the crew keep to the stage side of the rack. */
 roadsOpen:boolean;
 solids:readonly PedestrianSolid[];people:readonly PedestrianSolid[];walk:PedWalk;
};
/** A stop on the way. `face` holds one heading, stepping sideways if need be. */
type Stop={x:number;z:number;face?:number;exact?:boolean;loaded?:boolean;hold?:boolean};
type Station={side:'south'|'north';user:number|null;waiting:number;stand:number;row:number;face:number};
type Phase='rest'|'out'|'lift'|'home'|'set'|'leave';
type Worker={phase:Phase;id:number|null;held:boolean;path:Stop[];t:number;step:number;heading:number;station:Station|null;from:T.Matrix4;slot:number};
const SPEED=7,GRIP={height:.65,lift:.22,crouch:.08},REACH=.40,LIFT_SECS=.31,SET_SECS=.34,STAND=.62,HALF_DEPTH=.31;
const RACK=PED_STACK_DROP.cargo,SOUTH=0,NORTH=Math.PI;
/** Backstage left, tight beside the stage: clear of every road and of the way home. */
export const PED_CREW_REST=[0,1,2,3,4].map(i=>({x:i%2?-12.95:-12.1,z:-21.3+i*.55}));
export const PED_STACK_SLOT=(i:number)=>new T.Matrix4().compose(new T.Vector3(0,.08,-.39+i*.022),new T.Quaternion(),new T.Vector3(.79,.92,.22));
/** The forklifts' road past the west end, and how near a machine may be before people wait for it. */
const ROAD={west:-28.9,east:-20,from:-23,to:-10.5};
const LANE_OUT_X=-20.15,LANE_INNER_X=-14.6,LANE_TIGHT_Z=-24.05,FIELD_REACH=.455,LANE_SOUTH_X=-21.7,LANE_NORTH_X=-23.95,LANE_EAST_X=21.45,LANE_BACK_Z=-24.72;
const away=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export class StagePedRecovery{
 private workers:Worker[];
 private stations:Station[]=[
  {side:'south',user:null,waiting:0,stand:RACK.z+1.09,row:-22.6,face:NORTH},
  {side:'north',user:null,waiting:0,stand:RACK.z-1.09,row:-26.05,face:SOUTH},
 ];
 readonly panels:T.Matrix4[];
 constructor(private readonly crew:readonly Actor[],private readonly stackMatrix:()=>T.Matrix4){
  this.workers=crew.map(()=>this.blank());this.panels=crew.map(()=>new T.Matrix4());
 }
 private blank():Worker{return {phase:'rest',id:null,held:false,path:[],t:0,step:0,heading:NORTH,station:null,from:new T.Matrix4(),slot:0};}
 reset(){this.workers=this.crew.map(()=>this.blank());for(const s of this.stations){s.user=null;s.waiting=0;}}
 get held(){return this.workers.flatMap(w=>w.held&&w.id!==null?[w.id]:[]);}
 get idle(){return this.workers.every(w=>w.id===null);}
 holds(i:number){return this.workers[i].held;}
 get diagnostics(){return this.workers.map((w,i)=>w.id===null?null:{id:w.id,reverse:true,gripped:w.held,x:Number(this.crew[i].root.position.x.toFixed(2)),z:Number(this.crew[i].root.position.z.toFixed(2)),doing:w.phase});}
 get focus(){const i=this.workers.findIndex(w=>w.held);return i<0?undefined:this.crew[i].root.position.clone().add(new T.Vector3(0,.6,0));}
 update(s:PedRecoveryScene,dt:number){
  this.workers.forEach((w,i)=>{
   const actor=this.crew[i],at=actor.root.position;
   if(!actor.root.visible){const p=PED_CREW_REST[i];s.walk(actor,new T.Vector3(p.x,0,p.z),this.around(i,s),dt,SPEED);actor.root.visible=true;actor.root.rotation.y=w.heading=NORTH;}
   if(w.phase==='rest'||w.phase==='leave'&&w.path.length<=1&&w.id===null){const id=this.choose(i,s);if(id!==null)this.send(i,id,s);}
   if(w.phase==='lift')this.lift(i,s,dt);
   else if(w.phase==='set')this.set(i,s,dt);
   else this.travel(i,s,dt);
   if(w.station&&!w.held&&w.phase!=='set'&&away(at,{x:RACK.x,z:w.station.stand})>1.25)this.release(w);
  });
 }
 /** Barriers across the vehicle road come out first, then those by the forklift bays, then the far ends. */
 private choose(i:number,s:PedRecoveryScene){
  const at=this.crew[i].root.position,taken=new Set(this.workers.flatMap(w=>w.id===null?[]:[w.id]));
  const options=s.installed.filter(id=>!taken.has(id)).map(id=>{const p=STAGE_PED_SECTIONS[id],far=away(at,p)+(p.x>0?12:3);return {id,far,wait:s.clearIn(id)-far/SPEED,rank:stagePedPriority(p)};});
  if(!options.length)return null;
  const ready=options.filter(o=>o.wait<=.3);
  return (ready.length?ready.sort((a,b)=>a.rank-b.rank||(a.rank<2?a.far-b.far:b.far-a.far)):options.sort((a,b)=>a.wait-b.wait||a.rank-b.rank||a.far-b.far).slice(0,options[0].wait<1.5?1:0))[0]?.id??null;
 }
 private field(id:number){return STAGE_PED_SECTIONS[id].x>28;}
 /** The far-end lift is from the field, kept off the medical tent's front. */
 private reach(id:number){return this.field(id)?FIELD_REACH:REACH;}
 private send(i:number,id:number,s:PedRecoveryScene){
  const w=this.workers[i],at=this.crew[i].root.position,p=STAGE_PED_SECTIONS[id],path:Stop[]=[];w.id=id;w.phase='out';w.t=0;
  // Before the roads open people go out along the back of the run and come home along
  // the front of it; once machines are about, the loaded side moves in off the road.
  const row=s.roadsOpen?-14.65:-16.2;
  if(at.x>-14&&at.z<-17)path.push({x:-13.4,z:-16.6});
  else if(at.z<-17){if(at.x>-19.9)path.push({x:LANE_OUT_X,z:-22.55});path.push({x:LANE_OUT_X,z:row});}
  if(p.x<LANE_OUT_X)path.push({x:p.x,z:row});
  else if(p.x<0)path.push({x:Math.min(p.x,-13),z:-14.7});
  // Behind the medical tent there is no room, so the far end is lifted from the empty field.
  else{path.push({x:-13,z:-14.65},{x:this.field(id)?24:Math.min(p.x,13),z:-14.65});if(this.field(id))path.push({x:24,z:-11.6});}
  path.push({x:p.x,z:p.z+(this.field(id)?STAND:-STAND),face:this.field(id)?NORTH:SOUTH,exact:true});w.path=path;
 }
 /** Fixed things as they stand, plus everyone and every machine near by. Anything that
  * moves gets extra room, eased off only where it has already come that close itself. */
 private around(i:number,s:PedRecoveryScene){
  const at=this.crew[i].root.position,w=this.workers[i],own=w.id===null?'':'stage-ped-'+w.id,out:PedestrianSolid[]=[];
  const person=(q:PedestrianSolid)=>{const gap=Math.max(Math.abs(q.x-at.x),Math.abs(q.z-at.z));if(gap>4)return;const half=Math.min(.24,Math.max(.02,gap-PEDESTRIAN_RADIUS-.02));out.push({...q,halfX:half,halfZ:half});};
  for(const q of s.solids){
   if(q.id===own)continue;
   if(!q.id.startsWith('plant-')){out.push(q);continue;}
   const room=[.35,.2,.1].find(extra=>pedestrianClear(at,[{...q,halfX:q.halfX+extra,halfZ:q.halfZ+extra}]))??0;out.push({...q,halfX:q.halfX+room,halfZ:q.halfZ+room});
  }
  this.crew.forEach((a,j)=>{if(j!==i&&a.root.visible)person({id:'ped-crew-'+j,x:a.root.position.x,z:a.root.position.z,halfX:.24,halfZ:.24});});
  s.people.forEach(person);
  return out;
 }
 private walkTo(i:number,x:number,z:number,s:PedRecoveryScene,dt:number,solids:readonly PedestrianSolid[]){
  const a=this.crew[i],w=this.workers[i],old=a.root.position.clone(),arrived=s.walk(a,new T.Vector3(x,0,z),solids,dt,SPEED),delta=a.root.position.clone().sub(old);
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
   if(away(at,rest)>.15){w.path=at.x<-19.5||at.z<-25?[{x:LANE_OUT_X,z:-22.55},{x:-15.6,z:-22.6},rest]:[rest];return;}
   w.heading=s.fast?NORTH:turnTowards(w.heading,NORTH,dt);this.pose(i,still,0,0,s);return;
  }
  if(stop.hold&&w.station){const mine=w.station;if(mine.user===null){mine.user=i;mine.waiting--;}if(mine.user!==i){w.heading=s.fast?mine.face:turnTowards(w.heading,mine.face,dt);this.pose(i,still,GRIP.lift,.05,s);return;}w.path.shift();return;}
  if(this.mustWait(at,stop,s)){this.pose(i,still,GRIP.lift,.05,s);return;}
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
 /** People stop at the edge of the vehicle road while a machine is near the crossing. */
 private mustWait(at:{x:number;z:number},stop:Stop,s:PedRecoveryScene){
  if(!s.roadsOpen||at.x>ROAD.west&&at.x<ROAD.east-.05)return false;
  if(at.x>=ROAD.east-.05?stop.x>=ROAD.east-.3:stop.x<=ROAD.west)return false;
  if(Math.min(Math.abs(at.x-ROAD.east),Math.abs(at.x-ROAD.west))>.5)return false;
  return s.solids.some(q=>q.id.startsWith('plant-')&&q.x>ROAD.west&&q.x<ROAD.east+.6&&q.z>ROAD.from&&q.z<ROAD.to);
 }
 private lift(i:number,s:PedRecoveryScene,dt:number){
  const w=this.workers[i],a=this.crew[i],p=STAGE_PED_SECTIONS[w.id!],side=this.field(p.id)?1:-1,solids=this.around(i,s),still=new T.Vector3();
  if(!w.held){const {delta}=this.walkTo(i,p.x,p.z+side*this.reach(p.id),s,dt,solids);this.pose(i,delta,0,0,s);if(away(a.root.position,{x:p.x,z:p.z+side*this.reach(p.id)})>.03)return;a.root.position.set(p.x,0,p.z+side*this.reach(p.id));w.held=true;w.t=0;}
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
   load(p.x,p.z-clear,{face:SOUTH});load(p.x,-16.1,{face:SOUTH});load(LANE_INNER_X,-16.1);load(LANE_INNER_X,station.row);load(LANE_INNER_X,station.row,{hold:true});
  }else{
   const row=this.field(p.id)?p.z+clear:p.z-clear,back=s.roadsOpen?LANE_TIGHT_Z:LANE_BACK_Z;
   load(p.x,row,{face:this.field(p.id)?NORTH:SOUTH});load(LANE_EAST_X,row);load(LANE_EAST_X,back);load(-13.4,back,s.roadsOpen?{face:NORTH}:{});load(LANE_INNER_X,station.row,{face:station.face});
   load(LANE_INNER_X,station.row,{hold:true});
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
