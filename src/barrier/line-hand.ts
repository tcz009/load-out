import * as T from 'three';
import {CrewWalk,tween,wrists,type CrewActor,type Script} from './section-carry';
import {turnTowards} from './crew-turn';
import {SITE_WALK} from '../render/pedestrian-actors';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianRoute,pedestrianRouteLength,type PedestrianSolid} from '../render/pedestrian-nav';
import type {AudioEngine} from '../game/audio';
/** What one person does along a finished line: clip the Heras joints, last job
 * of all (rules 18 and 19), and walk every joint to find the loose one. */
export type LinePiece={x:number;z:number;yaw:number;width:number;kind:string};
export type LineJoint={/** middle of the gap */x:number;z:number;/** along the gap, first piece to second */yaw:number;/** the two pieces that meet here; the later one is the one that can be loose */a:number;b:number;/** how far off the loose piece's other end is */far:{x:number;z:number}};
const MEET=.45,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const ends=(p:LinePiece)=>[-1,1].map(s=>({x:p.x+s*Math.cos(p.yaw)*p.width/2,z:p.z-s*Math.sin(p.yaw)*p.width/2}));
/** Every place two standing pieces meet, in the order they were built. */
export function lineJoints(pieces:readonly LinePiece[]):LineJoint[]{
 const out:LineJoint[]=[];
 pieces.forEach((b,j)=>{if(b.kind==='foot')return;pieces.slice(0,j).forEach((a,i)=>{if(a.kind==='foot')return;
  let best:LineJoint|null=null,gap=MEET;for(const p of ends(a))for(const [k,q] of ends(b).entries()){const d=Math.hypot(p.x-q.x,p.z-q.z);if(d<gap){gap=d;best={x:(p.x+q.x)/2,z:(p.z+q.z)/2,yaw:d>.02?Math.atan2(-(q.z-p.z),q.x-p.x):b.yaw,a:i,b:j,far:ends(b)[1-k]};}}
  if(best&&!out.some(o=>Math.hypot(o.x-best!.x,o.z-best!.z)<.3))out.push(best);});});
 return out;
}
export type JointStand={x:number;z:number;facing:number};
/** Somewhere clear to stand and reach a joint: square on to either piece, or on the outside of a corner. */
export function jointStand(j:LineJoint,pieces:readonly LinePiece[],solids:readonly PedestrianSolid[],from:{x:number;z:number}):JointStand|null{
 const yaws=[0,1,-1,2,-2,3,-3,4].map(n=>pieces[j.b].yaw+n*Math.PI/8);let best:JointStand|null=null,cost=Infinity;
 for(const [turn,yaw] of yaws.entries())for(const side of [1,-1])for(const far of [.46,.54,.62,.68,.71]){
  const x=j.x+Math.sin(yaw)*side*far,z=j.z+Math.cos(yaw)*side*far;if(!pedestrianClear({x,z},solids,PEDESTRIAN_RADIUS+.005))continue;
  const route=pedestrianRoute(from,{x,z},solids);if(!route)continue;const c=pedestrianRouteLength(route)*.2+far*4+Math.ceil(turn/2)*.12;if(c<cost){cost=c;best={x,z,facing:Math.atan2(j.x-x,j.z-z)};}
 }
 return best;
}
export type LineDeps={actor:CrewActor;audio:Pick<AudioEngine,'playYard'>;move:(a:CrewActor,to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>boolean;solids:()=>PedestrianSolid[];still:()=>boolean;beat:(stage:string)=>void;/** height the hands go to on a joint */height:number;
 /** Heras only: where each clip goes, its art, the bag they come in and the tool. */
 clips?:{art:readonly T.Group[];bag:T.Group;tool:T.Group|null;y:number}};
/** How far a loose end swings when it is shaken, and how far it hangs out before it is fixed, in metres. */
const SHAKE={loose:.055,tight:.004},HANGS=.05,TURN=6;
export class LineHand{
 readonly joints:LineJoint[];readonly loose:number;at=-1;fixed=false;/** the loose one is being done up now */fixing=false;readonly gait=new CrewWalk();private rest:{p:T.Vector3;yaw:number};private hangs=0;private carrying=false;private taking=false;
 constructor(private d:LineDeps,private pieces:readonly LinePiece[],private groups:readonly T.Group[],pick=Math.random()){
  this.joints=lineJoints(pieces);this.loose=Math.min(this.joints.length-1,Math.floor(pick*this.joints.length));const g=groups[this.joints[this.loose]?.b??0];this.rest={p:g.position.clone(),yaw:g.rotation.y};
 }
 /** Takes one script on by a step; true once it is finished. */
 advance(run:Script,dt:number){const q=dt*(this.d.still()?26:1);this.gait.dt=q;return !!run.next(q).done;}
 /** The loose piece really does hang out of line until it is done up. */
 loosen(){this.fixed=false;this.at=-1;this.swing(HANGS);this.hangs=HANGS;}
 /** Pushes the loose end `out` metres off the line, turning on its far end. */
 private swing(out:number){
  const j=this.joints[this.loose],g=this.groups[j.b],p=this.pieces[j.b],turn=out/p.width,x=this.rest.p.x-j.far.x,z=this.rest.p.z-j.far.z,c=Math.cos(turn),n=Math.sin(turn);
  g.position.set(j.far.x+x*c+z*n,this.rest.p.y,j.far.z-x*n+z*c);g.rotation.y=this.rest.yaw+turn;
 }
 /** Walks there as a person does: looks where they are going, then squares up with both feet down. */
 private *walkTo(x:number,z:number,facing:number|null):Script{
  const a=this.d.actor,to=V(x,0,z);let still=0;
  while(true){const dt=yield;const was=a.root.position.clone(),there=this.d.move(a,to,this.d.solids(),dt*SITE_WALK)&&Math.hypot(a.root.position.x-x,a.root.position.z-z)<.07,m=a.root.position.clone().sub(was);
   // As near as they can get: settle for that rather than walk on the spot.
   still=there||m.length()>dt*.15?0:still+dt;
   if(there){if(facing!==null)a.root.rotation.y=turnTowards(a.root.rotation.y,facing,dt,TURN);}else if(m.lengthSq()>1e-8)a.root.rotation.y=turnTowards(a.root.rotation.y,Math.atan2(m.x,m.z),dt,TURN,Math.min(1,dt*9));
   this.stance();if(there&&(facing===null||Math.abs(Math.sin((facing-a.root.rotation.y)/2))<.03)||still>.8)return;}
 }
 private stance(){if(this.carrying)this.holdBag();else this.gait.pose(this.d.actor);}
 private points(j:LineJoint,h=this.d.height){const f=this.d.actor.root,s=V(Math.cos(f.rotation.y),0,-Math.sin(f.rotation.y)).multiplyScalar(.16);return [V(j.x,h,j.z).sub(s),V(j.x,h,j.z).add(s)];}
 private hands(j:LineJoint,reach:number,move=0){const a=this.d.actor,f=a.root.rotation.y,push=V(Math.sin(f)*move,0,Math.cos(f)*move);this.gait.pose(a,.04,reach,.9,wrists(a,this.points(j).map(p=>p.add(push))),.06*reach);}
 /** On to a joint, hands on it, and a good shake. */
 *walk(k:number):Script{
  const j=this.joints[k],a=this.d.actor;this.d.beat('Walk the line');const s=jointStand(j,this.pieces,this.d.solids(),a.root.position);if(s)yield* this.walkTo(s.x,s.z,s.facing);
  const moves=k===this.loose&&!this.fixed;this.d.beat('Give it a shake');yield* tween(.35,u=>this.hands(j,u));void this.d.audio.playYard(moves?'kit.barrier_1':'kit.barrier_2',{volume:moves?.8:.22});
  yield* tween(1.1,u=>{const w=Math.sin(u*Math.PI*6)*Math.sin(u*Math.PI)*(moves?SHAKE.loose:SHAKE.tight);if(moves)this.swing(HANGS+w);this.hands(j,1,w);},false);
  yield* tween(.3,u=>this.hands(j,1-u));this.at=k;
 }
 /** The loose one pulled in and done up. A section that bolts has its own way: `bolt` is that, after the piece is back in line. */
 *tighten(bolt?:()=>Script):Script{
  const j=this.joints[this.loose];this.fixing=true;this.d.beat('Pull it in tight');yield* tween(.3,u=>this.hands(j,u));yield* tween(.6,u=>{this.swing(HANGS*(1-u));this.hands(j,1,0);});this.settle();void this.d.audio.playYard('kit.truss_pin',{volume:.8});
  if(this.d.clips){yield* tween(.3,u=>this.hands(j,1-u));yield* this.work(j,this.d.clips.art[this.loose]);}
  else{void this.d.audio.playYard('kit.barrier_2',{volume:.5});yield* tween(.35,u=>this.hands(j,1-u));if(bolt)yield* bolt();}
  this.fixed=true;this.fixing=false;
 }
 settle(){const g=this.groups[this.joints[this.loose]?.b??0];g.position.copy(this.rest.p);g.rotation.y=this.rest.yaw;this.hangs=0;}
 /** Bag in both hands in front. */
 private holdBag(low=0,reach=1){
  const a=this.d.actor,b=this.d.clips!.bag,f=a.root.rotation.y,x=a.root.position.x+Math.sin(f)*.44,z=a.root.position.z+Math.cos(f)*.44;b.position.set(x,T.MathUtils.lerp(.55,0,low),z);b.rotation.y=f;
  this.gait.pose(a,low*.9,reach,.8,wrists(a,[-.24,.24].map(s=>V(x+Math.cos(f)*s,b.position.y+.36,z-Math.sin(f)*s))),low*.24);
 }
 private *takeBag():Script{const b=this.d.clips!.bag,p=b.position.clone(),a=this.d.actor;
  // Up to it, stopping short, and down with bent knees.
  const f=Math.atan2(p.x-a.root.position.x,p.z-a.root.position.z);this.taking=true;yield* this.walkTo(p.x-Math.sin(f)*.44,p.z-Math.cos(f)*.44,f);this.taking=false;yield* tween(.4,u=>this.reachBag(u));yield* tween(.55,u=>this.holdBag(1-u));this.carrying=true;}
 private reachBag(u:number){const a=this.d.actor,b=this.d.clips!.bag,f=a.root.rotation.y;this.gait.pose(a,.9*u,u,.4,wrists(a,[-.24,.24].map(s=>V(b.position.x+Math.cos(f)*s,.36,b.position.z-Math.sin(f)*s))),.24*u);}
 private *dropBag():Script{this.carrying=false;yield* tween(.5,u=>this.holdBag(u));yield* tween(.35,u=>this.reachBag(1-u));}
 /** Clip in one hand, tool in the other, till it is tight. `off` is the same with the clip coming away. */
 private *work(j:LineJoint,clip:T.Group,off=false):Script{
  const a=this.d.actor,{tool,y}=this.d.clips!,f=a.root.rotation.y,back=V(-Math.sin(f),0,-Math.cos(f)),side=V(Math.cos(f),0,-Math.sin(f));let turning=false,time=0;this.d.beat(off?'Rattle the clip off':'Rattle the clip up tight');
  const at=(u:number)=>{const shake=turning?Math.sin(time*70)*.005:0;clip.visible=true;clip.position.set(j.x,y,j.z);clip.rotation.set(0,j.yaw,0);clip.scale.set(1,1,1+.6*(off?u:1-u));const t=V(j.x,y,j.z).addScaledVector(back,.24+shake);if(tool){tool.visible=true;tool.position.copy(t).setY(y-.2+shake);tool.rotation.y=f;}
   this.gait.pose(a,0,1,1.3,wrists(a,[t.clone().setY(y-.14),V(j.x,y-.02,j.z).addScaledVector(back,.06).addScaledVector(side,.15)]));};
  yield* tween(.35,u=>{this.gait.pose(a,0,u,1.3,wrists(a,[V(j.x,y-.14,j.z).addScaledVector(back,.24),V(j.x,y-.02,j.z).addScaledVector(back,.06).addScaledVector(side,.15)]));});
  void this.d.audio.playYard('kit.ratchet',{volume:.85});turning=true;let was=0;yield* tween(1.25,u=>{time+=(u-was)*1.25;was=u;at(u);},false);turning=false;clip.scale.set(1,1,1);clip.visible=!off;if(tool)tool.visible=false;yield* tween(.3,u=>{this.gait.pose(a,0,1-u,1.3);});
 }
 /** Bag down beside the joint, one clip on (or off) with the tool, bag up again after. */
 *clip(k:number,off=false):Script{
  const j=this.joints[k],a=this.d.actor;this.d.beat(off?'Undo the clip':'Clip the joint');if(!this.carrying)yield* this.takeBag();
  const solids=this.d.solids(),s=jointStand(j,this.pieces,solids,a.root.position);if(!s)return;
  // The bag goes on the ground at one side, never in the way of the feet.
  const f=s.facing,spot=[1,-1].map(n=>V(s.x+Math.cos(f)*n*.62-Math.sin(f)*.2,0,s.z-Math.sin(f)*n*.62-Math.cos(f)*.2)).find(p=>pedestrianClear(p,solids,.26))??V(s.x-Math.sin(f)*.75,0,s.z-Math.cos(f)*.75);
  const from=Math.atan2(spot.x-a.root.position.x,spot.z-a.root.position.z);yield* this.walkTo(spot.x-Math.sin(from)*.44,spot.z-Math.cos(from)*.44,from);yield* this.dropBag();
  yield* this.walkTo(s.x,s.z,s.facing);yield* this.work(j,this.d.clips!.art[k],off);
 }
 /** Bag back where it came from once the last clip is done. */
 *bagHome(home:T.Vector3):Script{if(!this.carrying)yield* this.takeBag();const p=this.d.actor.root.position,f=Math.atan2(home.x-p.x,home.z-p.z);yield* this.walkTo(home.x-Math.sin(f)*.44,home.z-Math.cos(f)*.44,f);yield* this.dropBag();}
 /** The bag is in the way only while it stands on the ground and nobody is after it. It is set down square on, so turn it with them. */
 bagSolids():PedestrianSolid[]{const b=this.d.clips?.bag;return b&&!this.carrying&&!this.taking?[{id:'clip-bag',x:b.position.x,z:b.position.z,halfX:.24,halfZ:.12,yaw:b.rotation.y}]:[];}
 get hanging(){return this.hangs>0;}
}
