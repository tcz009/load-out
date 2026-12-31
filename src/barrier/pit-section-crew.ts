import * as T from 'three';
import {turnTowards} from './crew-turn';
import {addBox} from '../forklift/forklift-rigs';
import {kitModel} from '../truss/kit-models';
import type {KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {buildMojoFoldMotion} from './pit-variant-art';
import {stackY} from './pit-team-plan';
import {tidyTin} from './hardware-tin';
import {CrewWalk,DRAWN,around,handsRound,holdCrouch,inTurn,leafHold,lowCrouch,FLOOR_ROUND_BRISK,floorRound,floorStance,type Grip,sectionEdge,sectionFaces,sectionPlaces,sectionRail,BOLT_STAND,boltGrip,railGrip,TOP_RAIL,tween,wrists,type CrewActor,type Script} from './section-carry';

/** Front of Stage, by hand: folded sections come off the wheeled dolly between
 * two people, open on their mark and bolt to the section beside them out of the
 * hardware tin. The strike is the same work backwards. The carry, the hinge, the
 * dolly, the bolts and the tin are The Pit Team's. */
export const PIT_CREW_KIT:readonly KitModelId[]=['pit-dolly-empty','stage-hardware-tin','truss-spigot-pin'];
/** The dolly stands across the pit, its open end towards the middle. */
export const PIT_DOLLY={x:-3.75,z:3,yaw:-Math.PI/2,halfX:.76,halfZ:.66} as const;
/** Where the tin stands while the crew bolt up: beside the dolly, off every carry. */
export const PIT_TIN={x:-2.75,z:4.45} as const;
export type PitSlot={x:number;z:number;yaw:number};
const PIN_Y=.62,LEVEL=.72,TIN_ON_STACK=-.3,PACE=1.7,/** How far the shoulders come forward for work at the floor. */BEND=.28,/** Nobody is flung round with a barrier in their hands: metres a second the outer person goes while they turn it, how far out they stand, and real seconds for the two to change ends, one after the other. */TURN_PACE=1.65,OUT=.83,SWAP=2.2;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp;
const spin=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
/** Which end of a section, -1 or 1 in its own frame, meets one that is already
 * up; 0 when it stands alone and there is nothing to bolt it to yet. */
export function jointEnd(slots:readonly PitSlot[],index:number):-1|0|1{
 const s=slots[index];
 for(const end of [-1,1] as const){const e=around(V(s.x,0,s.z),s.yaw,end*.5,0);
  if(slots.slice(0,index).some(o=>Math.abs(Math.sin(o.yaw-s.yaw))<.01&&[-.5,.5].some(k=>e.distanceTo(around(V(o.x,0,o.z),o.yaw,k,0))<.06)))return end;}
 return 0;
}
export const boltCount=(slots:readonly PitSlot[])=>slots.filter((_,i)=>jointEnd(slots,i)).length;
/** The carry from the open end of the dolly to a mark: along the middle of the
 * pit with one person each side, then in from the crowd side. */
export function pitRoute(slot:PitSlot){
 const front=Math.abs(Math.sin(slot.yaw))<.5,out=V(PIT_DOLLY.x+2.05,LEVEL,PIT_DOLLY.z);
 const crowd=around(V(slot.x,0,slot.z),slot.yaw,0,front?slot.z*-1+PIT_DOLLY.z:2.05).setY(LEVEL);
 const turn=front?crowd:V(crowd.x,LEVEL,PIT_DOLLY.z);
 return {out,turn,crowd,above:V(slot.x,LEVEL,slot.z)};
}
const clone=(id:KitModelId)=>{const m=kitModel(id);if(!m)throw new Error('Approved kit art unavailable: '+id);const root=new T.Group();root.add(m.clone(true));root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});return root;};
export type PitCrewDeps={scene:T.Scene;audio:AudioEngine;actors:readonly CrewActor[];move:(a:CrewActor,to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>boolean;solids:(skip?:T.Group)=>PedestrianSolid[];beat:(stage:string,travel:number)=>void;still:()=>boolean};
/** One part of the way from the stack to the mark: `even` ones time their own start and stop, going back as well as out. */
interface Beat{t:number;at:(u:number,back?:boolean)=>void;even?:boolean}
export class PitSectionCrew{
 readonly sections:T.Group[]=[];private folds=new Map<T.Group,ReturnType<typeof buildMojoFoldMotion>>();
 private dolly=clone('pit-dolly-empty');private tin=clone('stage-hardware-tin');private tinArt=tidyTin(this.tin);private tool=new T.Group();private pins:T.Group[]=[];
 private gait=new CrewWalk();private tinOut=false;private up:boolean[];private toolArt:T.Mesh[]=[];
 bolts:number;
 constructor(private d:PitCrewDeps,private slots:readonly PitSlot[]){
  this.up=slots.map(()=>false);this.bolts=boltCount(slots);
  this.dolly.position.set(PIT_DOLLY.x,0,PIT_DOLLY.z);this.dolly.rotation.y=PIT_DOLLY.yaw;
  // The supplied model's push bars stop short of the posts; this rail joins them.
  for(const x of [-.563,.563])this.toolArt.push(addBox(this.dolly,[.05,.05,1.3],[x,1.4,0],'#22272b',{metal:.34,rough:.51}));
  d.scene.add(this.dolly,this.tin,this.tool);
  for(let i=0;i<slots.length;i++){
   const fold=buildMojoFoldMotion(true);this.sections.push(fold.root);this.folds.set(fold.root,fold);d.scene.add(fold.root);
   const end=jointEnd(slots,i),pin=clone('truss-spigot-pin');pin.scale.setScalar(2);const at=around(V(slots[i].x,0,slots[i].z),slots[i].yaw,end*.5,.03,PIN_Y);pin.position.copy(at);pin.rotation.y=slots[i].yaw+Math.PI/2;pin.visible=false;d.scene.add(pin);this.pins.push(pin);
  }
  this.toolArt.push(addBox(this.tool,[.024,.024,.24],[0,0,.1],'#c3ccd1',{metal:.7,rough:.3}),addBox(this.tool,[.05,.05,.05],[0,0,-.02],'#7c878d',{metal:.7,rough:.35}),addBox(this.tool,[.036,.036,.15],[0,0,.23],'#c8352b',{rough:.6}));
  this.reset();
 }
 /** Slot 0 is the top section, so the stack goes down as the line goes up. */
 private seat(index:number){return V(PIT_DOLLY.x,stackY(this.slots.length-1-index),PIT_DOLLY.z);}
 private tinRest(){return around(V(PIT_DOLLY.x,0,PIT_DOLLY.z),PIT_DOLLY.yaw,0,TIN_ON_STACK,stackY(this.slots.length-1)+.115);}
 reset(){
  this.tinOut=false;this.tool.visible=false;this.bolts=boltCount(this.slots);this.pins.forEach(p=>p.visible=false);this.up.fill(false);
  this.sections.forEach((g,i)=>{g.position.copy(this.seat(i));g.rotation.set(0,PIT_DOLLY.yaw,0);this.folds.get(g)!.setOpen(0);});
  this.tin.position.copy(this.tinRest());this.tin.rotation.set(0,PIT_DOLLY.yaw,0);
 }
 get tinOnDolly(){return !this.tinOut;}
 /** Beside the open end, one each side of the way out. */
 rest(i:number){return V(PIT_DOLLY.x+1.35,0,PIT_DOLLY.z+(i?.85:-.85));}
 solids():PedestrianSolid[]{return [{id:'pit-dolly',x:PIT_DOLLY.x,z:PIT_DOLLY.z,halfX:PIT_DOLLY.halfX,halfZ:PIT_DOLLY.halfZ},...this.tinOut?[{id:'hardware-tin',x:PIT_TIN.x,z:PIT_TIN.z,halfX:.24,halfZ:.17}]:[],
  // Solid from the moment it stands, bolted or not, with its braces and step behind it.
  ...this.slots.flatMap((q,i)=>{if(!this.up[i])return [];const p=around(V(q.x,0,q.z),q.yaw,0,-.21);return [{id:'standing-'+i,x:p.x,z:p.z,halfX:.5,halfZ:.29,yaw:q.yaw}];})];}
 /** Feet stand on the plate of a section that is up, not through it. */
 private ground(p:T.Vector3){return this.slots.some((s,i)=>{if(!this.up[i])return false;const dx=p.x-s.x,dz=p.z-s.z,x=dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw),z=dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw);return Math.abs(x)<.52&&z>-.57&&z<.66;})?.065:0;}
 /** One step of the job. Everything runs at the pair's working pace. */
 advance(run:Script,dt:number){const q=dt*(this.d.still()?26:PACE);this.gait.dt=dt;return !!run.next(q).done;}
 private *walkTo(goals:readonly (T.Vector3|null)[],face:readonly number[],hands?:()=>void):Script{
  let waited=0;
  while(true){const dt=yield;let done=true;const solids=this.d.solids();waited+=dt;
   this.d.actors.forEach((a,i)=>{const g=goals[i];if(!g)return;const b=a.root.position.clone();b.y=0;a.root.position.y=0;const there=this.d.move(a,g,solids,dt*1.55)&&Math.hypot(a.root.position.x-g.x,a.root.position.z-g.z)<.3,m=a.root.position.clone().sub(b);m.y=0;
    if(there)a.root.rotation.y=turnTowards(a.root.rotation.y,face[i],dt,6);
    else if(m.lengthSq()>1e-7)a.root.rotation.y=turnTowards(a.root.rotation.y,Math.atan2(m.x,m.z),dt,6,Math.min(1,dt*9));
    if(!there||Math.abs(Math.sin((face[i]-a.root.rotation.y)/2))>.03)done=false;
    this.gait.pose(a);a.root.position.y=this.ground(a.root.position);});
   hands?.();if(done||waited>12)return;}
 }
 /** The section and both people are one carry: hands stay on its edges. */
 private hold(g:T.Group,at:T.Vector3,yaw:number,end:Grip,hands:Grip=1,back=1){
  g.position.copy(at);g.rotation.y=yaw;const p=sectionPlaces(at,yaw,end,back),f=sectionFaces(yaw,end,floorStance(at.y,back));
  this.d.actors.forEach((a,i)=>{const reach=typeof hands==='number'?hands:hands[i],low=holdCrouch(at.y,end,i)*reach;a.root.position.copy(p[i]);a.root.position.y=this.ground(p[i]);a.root.rotation.y=f[i];this.gait.pose(a,low,reach,.8,wrists(a,[sectionEdge(i,end,-1,at,yaw,back),sectionEdge(i,end,1,at,yaw,back)]),low*BEND,sectionRail(a,i,end,at,yaw,back));});
 }
 private leaf(g:T.Group,slot:PitSlot,open:number,reach=1){
  const h=leafHold(slot,open);this.folds.get(g)!.setOpen(open);g.position.set(slot.x,0,slot.z);g.rotation.y=slot.yaw;
  this.d.actors.forEach((a,i)=>{const p=h.people[i];a.root.position.copy(p.at);a.root.rotation.y=p.yaw;this.gait.pose(a,lowCrouch(h.y),reach,.8,wrists(a,p.hands),lowCrouch(h.y)*BEND,h.rail(a,i));});
 }
 private play(id:Parameters<AudioEngine['playYard']>[0],volume:number){void this.d.audio.playYard(id,{volume});}
 /** Stack to mark, as one list of beats, so the strike can run it backwards. */
 private beats(g:T.Group,index:number,slot:PitSlot){
  const seat=this.seat(index),high=Math.max(LEVEL,seat.y+.06),r=pitRoute(slot),out=r.out.clone().setY(high),drawn=V(seat.x+DRAWN,seat.y+.01,seat.z),up=drawn.clone().setY(high),y0=PIT_DOLLY.yaw,front=Math.abs(Math.sin(slot.yaw))<.5,down=V(slot.x,0,slot.z);
  const go=(from:T.Vector3,to:T.Vector3,yaw:number,speed=1.35,back=1,then=1)=>({t:from.distanceTo(to)/speed+.2,at:(u:number)=>this.hold(g,from.clone().lerp(to,u),yaw,0,1,lerp(back,then,u))});
  const turn=(at:T.Vector3,a:number,b:number)=>({t:Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))*1.5*OUT/TURN_PACE*PACE,at:(u:number)=>this.hold(g,at,spin(a,b,u),0)});
  // Drawn half off the stack by its end, taken by its sides while the far edge still lies there, and only then lifted.
  const list:Beat[]=[{t:1.1,at:(u:number)=>this.hold(g,seat.clone().lerp(drawn,u),y0,-1)},{t:SWAP*PACE,even:true,at:(u:number)=>this.hold(g,drawn,y0,inTurn(-1,0,u),handsRound(u),0)},{t:.8,at:(u:number)=>this.hold(g,drawn.clone().lerp(up,u),y0,0,1,0)},go(up,out,y0,1.05,0,0),go(out,r.turn,y0,1.35,0)];
  let yaw:number=y0;
  if(!front||Math.abs(slot.yaw-y0)>.01){list.push(turn(r.turn,yaw,0));yaw=0;}
  if(!front){list.push(go(r.turn,r.crowd,0),turn(r.crowd,0,slot.yaw));yaw=slot.yaw;}
  // Still one each side to the mark and down to the floor; then round to the crowd edge to open it.
  list.push(go(r.crowd,r.above,yaw,1.1),{t:1.85,at:(u:number)=>this.hold(g,r.above.clone().lerp(down,u),yaw,0)},{/* real seconds: the rest of their script runs PACE times quicker */t:FLOOR_ROUND_BRISK*PACE,even:true,at:(u:number,back?:boolean)=>{const {way,hands}=floorRound((back?1-u:u)*FLOOR_ROUND_BRISK,FLOOR_ROUND_BRISK);this.hold(g,down,yaw,back?1-way:way,hands);}});
  return list;
 }
 private *run(list:Beat[],back:boolean):Script{
  const total=list.reduce((n,b)=>n+b.t,0);let gone=0;
  for(const b of back?[...list].reverse():list){yield* tween(b.t,u=>{this.d.beat('Carry together',(gone+b.t*u)/total);b.at(back?1-u:u,back);},!b.even);gone+=b.t;}
 }
 /** Off the dolly, open, and bolted to the section beside it. */
 *build(index:number):Script{
  const g=this.sections[index],slot=this.slots[index],seat=this.seat(index),yaw=PIT_DOLLY.yaw;
  if(!this.tinOut){this.d.beat('Hardware tin to the pit',0);yield* this.moveTin(false);}
  this.d.beat('Approach',0);yield* this.walkTo(sectionPlaces(seat,yaw,-1),sectionFaces(yaw,-1));
  this.d.beat('Take hold',0);yield* tween(.4,u=>this.hold(g,seat,yaw,-1,u));this.play('kit.barrier_1',.6);
  yield* this.run(this.beats(g,index,slot),false);this.play('kit.steeldeck_2',.5);
  this.d.beat('Unfold section',1);yield* tween(2.1,u=>this.leaf(g,slot,u));this.play('kit.barrier_2',.9);this.up[index]=true;yield* tween(.3,u=>this.leaf(g,slot,1,1-u));
  if(jointEnd(this.slots,index))yield* this.ratchet(index,true);
 }
 /** Unbolted, folded, and back on the stack in the place it came from. `pack`
  * sends the tin back with the last one. */
 *strike(index:number,pack:boolean):Script{
  const g=this.sections[index],slot=this.slots[index],seat=this.seat(index),yaw=PIT_DOLLY.yaw;
  if(jointEnd(this.slots,index))yield* this.ratchet(index,false);
  const open=leafHold(slot,1);this.d.beat('Approach',0);yield* this.walkTo(open.people.map(p=>p.at.clone().setY(0)),open.people.map(p=>p.yaw));
  yield* tween(.3,u=>this.leaf(g,slot,1,u));this.up[index]=false;this.play('kit.barrier_1',.7);
  this.d.beat('Fold down',0);yield* tween(2.1,u=>this.leaf(g,slot,1-u));this.play('kit.barrier_2',.6);
  yield* this.run(this.beats(g,index,slot),true);this.play('kit.barrier_2',.8);yield* tween(.35,u=>this.hold(g,seat,yaw,-1,1-u));
  if(pack&&index===0){this.d.beat('Hardware tin back on the dolly',1);yield* this.moveTin(true);}
 }
 /** One bolt that was not done up right, found on the walk down the line. */
 *tighten(index:number):Script{if(jointEnd(this.slots,index)){this.pins[index].visible=true;this.bolts++;yield* this.ratchet(index,true);}}
 private *ratchet(index:number,fit:boolean):Script{
  const [a,b]=this.d.actors,slot=this.slots[index],end=jointEnd(this.slots,index),c=V(slot.x,0,slot.z),at=(x:number,z:number,y=0)=>around(c,slot.yaw,x,z,y),spot=end*(.5+BOLT_STAND.x),pin=at(end*.5,-.05,PIN_Y),rail=at(spot,0,TOP_RAIL);
  this.d.beat(fit?'Bolt to the line':'Unbolt from the line',fit?1:0);
  // The bolt is done from the stage side; the second person holds the top rail from the crowd side.
  yield* this.walkTo([at(spot,BOLT_STAND.clear),at(-end*.38,.44)],[slot.yaw,slot.yaw+Math.PI]);
  const plate=(u:number)=>{a.root.position.copy(at(spot,BOLT_STAND.clear+(BOLT_STAND.z-BOLT_STAND.clear)*u,BOLT_STAND.plate*Math.min(1,u*2)));this.gait.pose(a);b.pose(0,false,0,0);};
  yield* tween(.4,plate);
  // One hand works the ratchet on the bolt, the other steadies the top rail.
  const work=(u:number,turn:number)=>{const grip=at(end*.48,-.05-BOLT_STAND.out,PIN_Y+Math.sin(turn)*.09);a.pose(0,false,.15*u,u,.7,{hands:wrists(a,[grip,rail]),lean:.35*u,rail:boltGrip(a,grip,pin,rail)});b.pose(0,false,0,u,1.08,{hands:wrists(b,[at(-end*.24,.03,1.16),at(-end*.46,.03,1.16)]),rail:railGrip(b,[at(-end*.24,0,TOP_RAIL),at(-end*.46,0,TOP_RAIL)])});this.tool.visible=u>=1&&turn>3;/* never before the hand has got there */this.tool.position.copy(pin);this.tool.lookAt(grip);};
  yield* tween(.4,u=>work(u,0));this.play('kit.ratchet',.95);yield* tween(1.5,u=>work(1,u*25),false);
  this.pins[index].visible=fit;this.bolts+=fit?-1:1;this.play('kit.truss_pin',.8);yield* tween(.35,u=>work(1-u,0));this.tool.visible=false;yield* tween(.35,u=>plate(1-u));
 }
 /** In both hands all the way, over the open end of the dolly and never its rails. */
 private *moveTin(home:boolean):Script{
  const a=this.d.actors[1],rest=this.tinRest(),floor=V(PIT_TIN.x,0,PIT_TIN.z),dollySide=V(PIT_DOLLY.x+PIT_DOLLY.halfX+.29,0,PIT_DOLLY.z),floorSide=V(PIT_TIN.x-.62,0,PIT_TIN.z);
  const from=home?floor:rest,to=home?rest:floor,A=home?floorSide:dollySide,B=home?dollySide:floorSide,fA=home?Math.PI/2:-Math.PI/2,fB=-fA;
  const inHand=()=>{const r=a.root;return V(r.position.x+Math.sin(r.rotation.y)*.42,.9,r.position.z+Math.cos(r.rotation.y)*.42);},put=(p:T.Vector3)=>{this.tin.position.copy(p);},hold=(crouch:number,reach:number)=>{const p=this.tin.position,x=a.root.rotation.y;a.pose(0,false,crouch,reach,.9,{hands:wrists(a,[-.2,.2].map(s=>V(p.x+Math.cos(x)*s,p.y+.2,p.z-Math.sin(x)*s))),lean:.28*Math.min(1,Math.max(crouch,Math.hypot(p.x-a.root.position.x,p.z-a.root.position.z)-.42))});};
  const low=(p:T.Vector3)=>T.MathUtils.clamp((.95-p.y)/.8,0,1);
  yield* this.walkTo([null,A],[0,fA]);yield* tween(.35,u=>hold(low(from)*u,u));this.play('kit.butterfly_latch',.7);
  yield* tween(.55,u=>{put(from.clone().lerp(inHand(),u));hold(low(from)*(1-u),1);});this.tinOut=false;
  const carry=()=>{put(inHand());this.tin.rotation.y=a.root.rotation.y;const p=a.root.position,y=a.root.rotation.y;this.gait.pose(a,0,1,.9,wrists(a,[-.2,.2].map(s=>V(p.x+Math.sin(y)*.42+Math.cos(y)*s,1.1,p.z+Math.cos(y)*.42-Math.sin(y)*s))));};
  yield* this.walkTo([null,B],[0,fB],carry);const p0=this.tin.position.clone(),r0=this.tin.rotation.y;
  yield* tween(.6,u=>{put(p0.clone().lerp(to,u));this.tin.rotation.y=spin(r0,PIT_DOLLY.yaw,u);hold(low(to)*u,1);});this.play('kit.flight_case_1',.6);yield* tween(.3,u=>hold(low(to)*(1-u),1-u));this.tinOut=!home;
 }
 dispose(){for(const f of this.folds.values())f.dispose();for(const g of this.tinArt)g.dispose();for(const m of this.toolArt){m.geometry.dispose();(m.material as T.Material).dispose();}for(const o of [this.dolly,this.tin,this.tool,...this.pins])o.removeFromParent();}
}
