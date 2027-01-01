import * as T from 'three';
import {CrewWalk,tween,type CrewActor,type Script} from './section-carry';
import {attachSoloKit} from './solo-carry';
import {herasTurnYaw} from './heras-crew-art';
import {turnTowards} from './crew-turn';
import {PED_ENTRY_DRAWING,type EntryPiece} from './ped-entry-plan';
import type {PedestrianSolid} from '../render/pedestrian-nav';
/** How one person takes the entry-lane kit to its marks and home again. A Ped is
 * carried flat out in front, as in the pit: clear of the stack, round the near end
 * of the lanes, down the side nothing stands on yet, and in. A line-up gate is on
 * small castors beyond the arch and is pushed straight to its lane, from behind
 * whichever way it goes. Game movement only, not handling guidance. */
const V=(x:number,z:number,y=0)=>new T.Vector3(x,y,z),E=Math.PI/2;
export const ENTRY_RACK=V(-4.75,1.8),ENTRY_AISLE_Z=5.9,ENTRY_WALK=2.1,GATE_STOCK_Z=-9.35;
const GRIP=.65,LIFT=.22,REACH=.4,PITCH=.255,SIDE=1.36,PUSH=1.56,BAR=1.02,TURN=6,SKID=.13;
/** First one needed is the nearest one on the stack. */
export const entryStock=(p:EntryPiece)=>p.kind==='gate'?V(p.x,GATE_STOCK_Z):V(ENTRY_RACK.x,ENTRY_RACK.z+1.02-PED_ENTRY_DRAWING.indexOf(p)*PITCH,SKID);
const held=(a:T.Vector3,facing:number)=>V(a.x-Math.sin(facing)*REACH,a.z-Math.cos(facing)*REACH);
export type EntryBeat={kind:'walk'|'turn';to:T.Vector3;facing:number};
/** Where the person goes with a Ped in their hands; `from` and `to` are where they stand to lift it and to put it down. */
export function entryPedRoute(p:EntryPiece,home:boolean):{from:T.Vector3;facing:number;beats:EntryBeat[]}{
 const stock=entryStock(p),rack=held(stock,Math.PI),mark=held(V(p.x,p.z),-E),clear=V(rack.x,rack.z+.85),beside=V(p.x+SIDE,p.z),south=V(ENTRY_RACK.x,ENTRY_AISLE_Z),corner=V(p.x+SIDE,ENTRY_AISLE_Z);
 const beats:EntryBeat[]=[],walk=(to:T.Vector3,facing:number)=>beats.push({kind:'walk',to,facing}),turn=(to:T.Vector3,facing:number)=>beats.push({kind:'turn',to,facing});
 if(!home){walk(clear,Math.PI);turn(clear,0);walk(south,0);turn(south,E);walk(corner,E);turn(corner,Math.PI);walk(beside,Math.PI);turn(beside,-E+2*Math.PI);walk(mark,-E+2*Math.PI);return {from:rack,facing:Math.PI,beats};}
 walk(beside,-E);turn(beside,0);walk(corner,0);turn(corner,-E);walk(south,-E);turn(south,-Math.PI);walk(clear,-Math.PI);walk(rack,-Math.PI);return {from:mark,facing:-E,beats};
}
export type EntryCarryDeps={actor:CrewActor;model:T.Group;piece:EntryPiece;home:boolean;gait:CrewWalk;
 /** everything solid but this piece and the person */solids:PedestrianSolid[];
 move:(to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>boolean;};
export function* entryWalk(d:Pick<EntryCarryDeps,'actor'|'gait'|'move'>,to:T.Vector3,facing:number,solids:readonly PedestrianSolid[]):Script{
 const a=d.actor;while(true){const dt=yield,was=a.root.position.clone(),near=d.move(to,solids,dt*ENTRY_WALK)&&a.root.position.distanceTo(to)<.1,m=a.root.position.clone().sub(was);
  if(near)a.root.position.lerp(to,Math.min(1,dt*12));
  if(near)a.root.rotation.y=turnTowards(a.root.rotation.y,facing,dt,TURN);else if(m.lengthSq()>1e-8)a.root.rotation.y=turnTowards(a.root.rotation.y,Math.atan2(m.x,m.z),dt,TURN,Math.min(1,dt*9));
  d.gait.pose(a);if(near&&a.root.position.distanceTo(to)<.004&&Math.abs(Math.sin((facing-a.root.rotation.y)/2))<.002)return;}
}
/** Straight along, at walking pace, easing off over the last of it. */
function* along(a:CrewActor,to:T.Vector3,speed:number,each:()=>void):Script{
 const from=a.root.position.clone(),far=Math.hypot(to.x-from.x,to.z-from.z);if(far<.001)return;
 yield* tween(far/speed+.25,u=>{a.root.position.lerpVectors(from,to,u);each();},false);
}
export function* entryCarry(d:EntryCarryDeps):Script{
 const {actor:a,model:g,piece:p,home,gait}=d,end=home?entryStock(p):V(p.x,p.z);
 if(p.kind==='gate'){
  // Behind it, whichever way it goes: from beyond the arch going in, from the lane going home.
  const way=home?-1:1,facing=home?Math.PI:0,z=(at:number)=>at-way*PUSH,start=g.position.clone();
  yield* entryWalk(d,V(p.x,z(start.z)),facing,d.solids);
  a.root.rotation.y=facing;const hands=[-1,1].map(s=>V(s*.25,PUSH-1.14,BAR)),push=()=>{g.position.set(p.x,0,a.root.position.z+way*PUSH);gait.pose(a,.03,1,BAR,hands);};
  yield* tween(.35,u=>gait.pose(a,.03*u,u,BAR,hands));
  yield* along(a,V(p.x,z(end.z)),1.25,push);g.position.copy(end);yield* tween(.3,u=>gait.pose(a,.03*(1-u),1-u,BAR,hands));
 }else{
  const r=entryPedRoute(p,home),yaw0=g.rotation.y;yield* entryWalk(d,r.from,r.facing,d.solids);a.root.position.copy(r.from);
  const keep=yaw0-r.facing,base=g.position.y;let floor=base;a.root.rotation.y=r.facing;
  const hold=(up:number,crouch:number)=>{gait.pose(a,crouch,1,GRIP+floor+up);a.root.updateMatrixWorld(true);attachSoloKit(g,a.hands,a.root.rotation.y+keep,GRIP);};
  yield* tween(.35,u=>gait.pose(a,.08*u,u,GRIP+base));yield* tween(.45,u=>hold(LIFT*u,.08*(1-u)));
  for(const [i,b] of r.beats.entries()){
   if(b.kind==='walk')yield* along(a,b.to,i===0?1.1:ENTRY_WALK,()=>hold(LIFT,.05));
   else{const from=a.root.rotation.y;yield* tween(Math.max(.3,Math.abs(b.facing-from)/2.6),u=>{a.root.rotation.y=herasTurnYaw(from,b.facing,u);hold(LIFT,.05);});}
   a.root.rotation.y=b.facing;
  }
  yield* tween(.45,u=>{floor=T.MathUtils.lerp(base,end.y,u);hold(LIFT*(1-u),.08*u);});g.position.copy(end);
  yield* tween(.3,u=>gait.pose(a,.08*(1-u),1-u,GRIP+end.y));
 }
 // A step back facing it before they turn and go.
 const f=a.root.rotation.y,from=a.root.position.clone(),back=from.clone().add(V(-Math.sin(f)*.45,-Math.cos(f)*.45));yield* tween(.5,u=>{a.root.position.lerpVectors(from,back,u);gait.pose(a);},false);
}
