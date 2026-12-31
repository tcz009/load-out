import * as T from 'three';
import {actorGeometries,type ActorGeometryName} from '../living-festival/actor-geometry';
import {PEDAL_PLATE,articulateF25Controls,unseenControls,type F25CabControls,type GameLever} from './f25-cab-controls';
import {F25,type ForkPose} from './forklift-motion';
import {DriverArm} from './driver-arm';
import {DRIVERS,SeatedDriver,type Cab} from './seated-driver';
import type {CrewSkinId,CrewTemplate} from '../render/crew-skin';
/** The F25's own seat and pedal plate, measured off the model. */export const F25_CAB:Cab={seat:1.095,back:-.265,plate:PEDAL_PLATE};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
/** Radians the back leans on the seat. */const SAT_BACK=-.12;
/** Radians the back goes over to look round a load. */const LEAN_OVER=.4;
/** One hand on the steering knob, the other by the levers: which one it rests on, seconds from one to the next, seconds it stays
 * on one that has stopped, and how high it lifts over the knobs between. */
const RIGHT_HAND={rest:'lift' as GameLever,move:.26,stay:.5,lift:.055};
/** How far the back comes forward, round and over to put the hand on each lever, and how far round with the steering knob. */
const REST_Z=.235,TO_LEVER:Record<GameLever,{on:number;round:number;over:number}>={lift:{on:.02,round:.06,over:0},tilt:{on:.02,round:.08,over:.04},shift:{on:.02,round:.10,over:.12}},WITH_KNOB=.14;
/** Looking back over the right shoulder: the back twists and leans, the neck does the rest. Radians. `wait`: seconds stood still before facing front. */
export const LOOK_BACK={back:-.62,neck:-1.34,on:.19,over:.07,wait:.6} as const;
/** Comes to `to` like a person does: starts gently, no jerk, never past it. */
class Eased{v=0;constructor(public x=0,private quick=8){}
 go(to:number,dt:number){const w=this.quick,d=this.x-to,j=this.v+w*d,e=Math.exp(-w*dt);this.x=to+(d+j*dt)*e;this.v=(this.v-w*j*dt)*e;return this.x;}}
const smooth=(u:number)=>u*u*(3-2*u);
/** Genuine seated game operator using the existing crew geometry style. These
 * are animation joints/grips, not a reconstruction of real operating actions. */
export class F25SeatedOperator{
 readonly root=new T.Group();private readonly torso=new T.Group();private readonly head=new T.Group();private readonly legs=new T.Group();
 private readonly geo=actorGeometries();private readonly mats=new Map<number,T.MeshStandardMaterial>();
 private arms:DriverArm[]=[];/** The approved 3D person in the seat; the plain figure is only there until, or if, they cannot be had. */private person:SeatedDriver|null=null;private inside=false;private readonly plain:T.Object3D[]=[];
 private reach=0;private selected:GameLever|null=null;private leverHand=V();private leverUp=V(0,1,0);private headYaw=0;private headPitch=0;private aside=0;private asideTo=0;
 private readonly on=new Eased(SAT_BACK,7);private readonly round=new Eased(0,6);private readonly over=new Eased(0,7);private readonly neck=new Eased(0,9.5);/** 0 to 1 while a hand is out on the furthest lever: an upright screen moves the eye over to keep it in the picture. */private readonly far=new Eased(0,8);get reachingOut(){return this.far.x;}private looking=false;private still=0;
 private lever:GameLever=RIGHT_HAND.rest;private moved=1;private idle=9;private readonly from=V();private readonly fromUp=V(0,1,0);
 private readonly pelvis=V(0,1.15,-.15);
 /** `look` dresses them as another crew, bare headed; without it nothing changes. */
 constructor(private controls:Pick<F25CabControls,'active'|'wheelGrip'|'rimAlong'|'wheelUp'|'leverGrip'|'leverUp'|'snapshot'>&{rimRoll?:number;back?:boolean}&Partial<Pick<F25CabControls,'wheelKnob'>>,look?:{shirt:number;sleeve:number}){
  this.root.name='F25_seated_game_operator';this.torso.name='F25_operator_torso';this.torso.position.copy(this.pelvis);this.root.add(this.torso,this.legs);this.legs.name='F25_operator_legs';
  const skin=0xc68e65,shirt=look?.shirt??0xe4d03b,sleeve=look?.sleeve??0x34414b,pants=0x283949;
  for(const [name,col] of [['torso',shirt],['hips',pants],['bands',0xd5d8d0],['vestDetail',0x394951],['radio',0x232932]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.torso);m.position.y=-.845;}
  this.head.name='F25_operator_head';this.head.position.set(0,1.405-.845,0);this.torso.add(this.head);
  for(const [name,col] of [['head',skin],['eyeWhites',0xd3d3ca],['eyes',0x272724],['brows',0x33241e],['mouth',0x814d42],look?['hair',0x67573c]:['hardhat',0xf4f3eb]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.head);m.position.y=-1.405;}
  for(const side of [-1,1] as const){const hip=V(side*.083,1.15,-.15),knee=V(side*.135,1.02,.18),ankle=V(side*.135,.89,.34);
   this.span(this.mesh('thigh',pants,this.legs),hip,knee);this.span(this.mesh('shin',pants,this.legs),knee,ankle);const boot=this.mesh('boot',0x222733,this.legs);boot.position.set(ankle.x,.78,ankle.z);
   const arm=new DriverArm(side,sleeve);arm.mesh.name='F25_operator_arm_'+(side===1?'left':'right');this.root.add(arm.mesh);this.arms.push(arm);
  }if(this.controls.wheelKnob){this.leverHand.copy(this.controls.leverGrip(this.lever));this.leverUp.copy(this.controls.leverUp(this.lever));this.from.copy(this.leverHand);}this.sync({steer:0,speed:0},1/60);
 }
 private mesh(name:ActorGeometryName,color:number,parent:T.Group){let mat=this.mats.get(color);if(!mat){mat=new T.MeshStandardMaterial({color,roughness:.77});this.mats.set(color,mat);}const m=new T.Mesh(this.geo[name],mat);m.castShadow=true;parent.add(m);this.plain.push(m);return m;}
 private span(m:T.Mesh,a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,Math.max(.001,d.length()),1);m.quaternion.setFromUnitVectors(UP,d.normalize());}
 /** On the wheel the hand closes round the rim at ten to two. On a lever the palm comes down on top of the
  * knob, fingers over the front of it. `reach` runs from one to the other. */
 private poseArm(arm:DriverArm,reach:number){
  const m=arm.side,shoulder=V(m*.191,1.30-.845,0).applyQuaternion(this.torso.quaternion).add(this.torso.position);
  arm.pose(shoulder,{at:this.controls.wheelGrip(m),along:this.controls.rimAlong(m),up:this.controls.wheelUp(),roll:this.controls.rimRoll},V(m,-.25-.1*reach+(m>0?.12*this.reach:0),-.05*(1-reach)),{at:this.leverHand,up:this.leverUp},reach);
 }
 private shoulder(m:-1|1){return V(m*.191,1.30-.845,0).applyQuaternion(this.torso.quaternion).add(this.torso.position);}
 /** Over to one side to see past a load: 1 left, -1 right. Both hands stay on the wheel, so it is as far as the arms let them go. */
 leanTo(to:number){this.asideTo=T.MathUtils.clamp(to,-1,1);}
 /** Back over the shoulder from the moment reverse is asked for until they have stopped or go forward. */
 private look(speed:number,dt:number){
  if(this.controls.back||speed<-.12){this.looking=true;this.still=0;}else if(speed>.05)this.looking=false;else if(this.looking&&(this.still+=dt)>LOOK_BACK.wait)this.looking=false;return this.looking;
 }
 /** Steering with the knob. The left hand goes round with it; the right one is by the levers, on the one that is being used. */
 private oneHanded(p:Pick<ForkPose,'steer'|'speed'>,dt:number){
  const asked=this.controls.active,back=this.look(p.speed,dt),step=Math.max(0,Math.min(.3,dt));this.idle=asked?0:this.idle+step;
  const to=asked??(this.idle>RIGHT_HAND.stay?RIGHT_HAND.rest:this.lever);if(to!==this.lever){this.lever=to;this.from.copy(this.leverHand);this.fromUp.copy(this.leverUp);this.moved=0;}
  this.moved=Math.min(1,this.moved+step/RIGHT_HAND.move);if(asked)this.selected=asked;else if(this.idle>RIGHT_HAND.stay&&this.moved===1)this.selected=null;
  const u=smooth(this.moved),busy=this.selected?1:0;this.reach+=T.MathUtils.clamp((this.selected?u:0)-this.reach,-step/RIGHT_HAND.move,step/RIGHT_HAND.move);
  this.leverHand.lerpVectors(this.from,this.controls.leverGrip(this.lever),u);this.leverHand.y+=Math.sin(Math.PI*u)*RIGHT_HAND.lift;this.leverUp.lerpVectors(this.fromUp,this.controls.leverUp(this.lever),u).normalize();
  this.far.go(this.selected==='shift'?1:0,step);const over=this.aside,need=TO_LEVER[this.lever],twist=back?LOOK_BACK.back*(busy?.55:1):0;
  this.torso.rotation.set(this.on.go(need.on+/* From the seat the eyes stay put, so only the arm goes out: a lean would push the sleeve up in front of the hand. */(this.torso.visible?(this.controls.leverGrip(this.lever).z-REST_Z)*1.2:-.05)+(back&&this.torso.visible?LOOK_BACK.on:0),step),this.round.go(back&&this.torso.visible?twist:need.round-WITH_KNOB*p.steer,step),this.over.go(need.over+(back&&this.torso.visible?LOOK_BACK.over:0),step)-LEAN_OVER*over);
  const neck=this.neck.go(back?LOOK_BACK.neck:-(.32-WITH_KNOB)*p.steer-need.round-.10*busy,step);this.headPitch=T.MathUtils.lerp(this.headPitch,.14-this.on.x+.05*busy,1-Math.exp(-step*9));this.head.rotation.set(this.headPitch,neck+.12*over,LEAN_OVER*.55*over,'YXZ');
  const [right,left]=this.arms;left.poseKnob(this.shoulder(1),{...this.controls.wheelKnob!(),tip:.25},V(1,-.5,.1));right.poseKnob(this.shoulder(-1),{at:this.leverHand,up:this.leverUp},V(-1,-.7,-.1));
 }
 sync(p:Pick<ForkPose,'steer'|'speed'>,dt:number){
  this.aside+=(this.asideTo-this.aside)*(1-Math.exp(-Math.max(0,Math.min(.3,dt))*5));if(this.controls.wheelKnob){this.oneHanded(p,dt);this.seat(dt);return;}
  const over=this.aside*(1-this.reach);
  const a=1-Math.exp(-Math.max(0,Math.min(.3,dt))*9),asked=this.controls.active;
  if(asked){if(!this.selected){this.leverHand.copy(this.controls.leverGrip(asked));this.leverUp.copy(this.controls.leverUp(asked));}this.selected=asked;}this.reach=T.MathUtils.lerp(this.reach,asked?1:0,a);if(this.reach<.002){this.reach=0;if(!asked)this.selected=null;}if(this.reach>.998)this.reach=1;
  // Sat back in the seat with the arms nearly out straight, so that they pass over the
  // near side of the wheel. For a lever the right shoulder goes forward and down to it.
  // A separate head pivot looks along the route.
  // From the seat the eyes stay where they are, so only the arm goes out: leaning
  // the body as well would push the sleeve up in front of the hand.
  const out=this.reach;this.torso.rotation.set(SAT_BACK+.18*out,.28*out,.055*this.reach+.05*out-LEAN_OVER*over);this.headYaw=T.MathUtils.lerp(this.headYaw,(p.speed<-.12?-.66:0)-.32*p.steer-.16*this.reach,a);this.headPitch=T.MathUtils.lerp(this.headPitch,.16+.06*this.reach,a);this.head.rotation.set(this.headPitch,this.headYaw+.12*over,LEAN_OVER*.55*over,'YXZ');
  if(this.selected){this.leverHand.lerp(this.controls.leverGrip(this.selected),a);this.leverUp.lerp(this.controls.leverUp(this.selected),a).normalize();}
  for(const arm of this.arms)this.poseArm(arm,arm.side===1||!this.selected?0:this.reach);this.seat(dt);
 }
 /** Puts an approved person in the seat. The arms seen from the seat take that person's own skin and sleeves. */
 wear(who:CrewSkinId,model:CrewTemplate,cab:Cab=F25_CAB){
  this.person?.dispose();const look=DRIVERS[who]!;this.person=new SeatedDriver(who,model,cab);this.root.add(this.person.root);for(const m of this.plain)m.visible=false;
  for(const a of this.arms){a.mesh.removeFromParent();a.dispose();}this.arms=([-1,1] as const).map(side=>{const a=new DriverArm(side,look.sleeve,look.skin,look.watch);a.mesh.name='F25_operator_arm_'+(side===1?'left':'right');this.root.add(a.mesh);return a;});
  this.sync({steer:0,speed:0},0);this.setFirstPerson(this.inside);
 }
 get driver(){return this.person;}
 private seat(dt:number){
  /* From the seat only the arms are seen. */if(!this.person||this.inside)return;const t=this.torso.rotation,h=this.head.rotation,c=this.controls,up=c.wheelUp(),left=c.wheelKnob?.()??{at:c.wheelGrip(1),up};
  this.person.sync({on:t.x,round:t.y,over:t.z,neck:h.y,nod:h.x+t.x,tilt:h.z,left,right:c.wheelKnob?{at:this.leverHand,up:this.leverUp}:{at:c.wheelGrip(-1),up}},dt);
 }
 get handsVisible(){return this.root.visible&&this.inside&&this.arms.every(a=>a.mesh.visible);}
 get bodyVisible(){return this.root.visible&&this.torso.visible;}
 setFirstPerson(on:boolean){const out=this.inside&&!on;this.inside=on;if(this.person){this.person.root.visible=!on;for(const a of this.arms)a.mesh.visible=on;}this.torso.visible=!on;this.head.visible=!on;this.legs.visible=!on;if(out)this.seat(0);}
 snapshot(){
  const left=this.arms.find(a=>a.side===1)!,right=this.arms.find(a=>a.side===-1)!,knob=this.controls.wheelKnob?.(),goal=knob?this.controls.leverGrip(this.lever):this.selected?this.controls.wheelGrip(-1).lerp(this.controls.leverGrip(this.selected),this.reach):this.controls.wheelGrip(-1);
  return {...this.controls.snapshot(),reach:this.reach,selected:this.selected,leftHand:left.grip.toArray(),rightHand:right.grip.toArray(),leftGripError:left.grip.distanceTo(knob?knob.at:this.controls.wheelGrip(1)),rightGripError:right.grip.distanceTo(goal),wristBends:this.arms.map(a=>a.bend),armLengths:this.arms.map(a=>[a.shoulder.distanceTo(a.elbow),a.elbow.distanceTo(a.wrist)]),headYaw:this.head.rotation.y,backYaw:this.torso.rotation.y,lookingBack:this.looking,shoulderSlip:this.arms.map(a=>a.shoulder.distanceTo(this.shoulder(a.side))),headVisible:this.head.visible,bodyVisible:this.torso.visible,legsVisible:this.legs.visible,seat:this.pelvis.toArray()};
 }
 dispose(){this.person?.dispose();this.root.removeFromParent();for(const a of this.arms)a.dispose();for(const g of Object.values(this.geo))g.dispose();for(const m of this.mats.values())m.dispose();}
}
/** An approved person for a truck the crew drive, where the truck itself is one of many copies: put `root` where the truck is and
 * call `update` once a frame. They look back in reverse, work the lever and are the light figure whenever they are small on the screen. */
export class CrewForkDriver{
 private readonly controls:F25CabControls;private readonly operator:F25SeatedOperator;readonly root:T.Group;
 /** `body`: the F25's own node when it is a real model and not one of many copies. They sit in it, and its own wheel and levers move. */
 /* No `model`: their 3D body could not be had, and the plain driver of the same size sits there instead. */
 constructor(readonly who:CrewSkinId,model:CrewTemplate|null,body?:T.Object3D|null){this.controls=(body&&articulateF25Controls(body))??unseenControls();this.operator=new F25SeatedOperator(this.controls);this.root=this.operator.root;if(model)this.operator.wear(who,model);body?.add(this.root);}
 /** Where the wheel and the lift lever are, for whoever draws them. */get joints(){return this.controls.joints;}
 update(p:{steer:number;speed:number;/** 1 going up, -1 coming down */lift?:number},dt:number){this.controls.sync(p,{throttle:p.speed<-.05?-1:0,steer:p.steer,lift:p.lift??0},dt);this.operator.sync(p,dt);}
 private was:{x:number;z:number;heading:number;fork:number;speed:number;steer:number}|null=null;
 /** The same, for a truck that is only moved from place to place: how fast it goes, how hard it turns and whether the forks move are read off where it has got to. */
 follow(at:{x:number;z:number;heading:number;fork:number},dt:number){
  if(!(dt>0))return;const w=this.was??={...at,speed:0,steer:0},dx=at.x-w.x,dz=at.z-w.z,on=dx*Math.sin(at.heading)+dz*Math.cos(at.heading),turn=Math.atan2(Math.sin(at.heading-w.heading),Math.cos(at.heading-w.heading)),up=at.fork-w.fork,put=Math.hypot(dx,dz)>1,k=1-Math.exp(-dt*8);
  const speed=put?0:on/dt,steer=put||Math.abs(on)<1e-4?0:Math.max(-1,Math.min(1,-Math.atan(turn*F25.wheelbase/on)/F25.maxSteer));w.speed+=(speed-w.speed)*k;w.steer+=(steer-w.steer)*k;Object.assign(w,at);
  this.update({steer:w.steer,speed:Math.abs(w.speed)<.02?0:w.speed,lift:put||Math.abs(up)<dt*.02?0:Math.sign(up)},dt);
 }
 /** True while the light figure is the one drawn. */get distant(){return this.operator.driver?.distant??false;}
 dispose(){this.operator.dispose();}
}
