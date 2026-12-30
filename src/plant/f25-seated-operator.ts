import * as T from 'three';
import {actorGeometries,type ActorGeometryName} from '../living-festival/actor-geometry';
import type {F25CabControls,GameLever} from './f25-cab-controls';
import type {ForkPose} from './forklift-motion';
import {DriverArm} from './driver-arm';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
/** Radians the back leans on the seat. */const SAT_BACK=-.12;
/** Radians the back goes over to look round a load. */const LEAN_OVER=.4;
/** Genuine seated game operator using the existing crew geometry style. These
 * are animation joints/grips, not a reconstruction of real operating actions. */
export class F25SeatedOperator{
 readonly root=new T.Group();private readonly torso=new T.Group();private readonly head=new T.Group();private readonly legs=new T.Group();
 private readonly geo=actorGeometries();private readonly mats=new Map<number,T.MeshStandardMaterial>();
 private readonly arms:DriverArm[]=[];
 private reach=0;private selected:GameLever|null=null;private leverHand=V();private leverUp=V(0,1,0);private headYaw=0;private headPitch=0;private aside=0;private asideTo=0;
 private readonly pelvis=V(0,1.15,-.15);
 /** `look` dresses them as another crew, bare headed; without it nothing changes. */
 constructor(private controls:Pick<F25CabControls,'active'|'wheelGrip'|'rimAlong'|'wheelUp'|'leverGrip'|'leverUp'|'snapshot'>&{rimRoll?:number},look?:{shirt:number;sleeve:number}){
  this.root.name='F25_seated_game_operator';this.torso.name='F25_operator_torso';this.torso.position.copy(this.pelvis);this.root.add(this.torso,this.legs);this.legs.name='F25_operator_legs';
  const skin=0xc68e65,shirt=look?.shirt??0xe4d03b,sleeve=look?.sleeve??0x34414b,pants=0x283949;
  for(const [name,col] of [['torso',shirt],['hips',pants],['bands',0xd5d8d0],['vestDetail',0x394951],['radio',0x232932]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.torso);m.position.y=-.845;}
  this.head.name='F25_operator_head';this.head.position.set(0,1.405-.845,0);this.torso.add(this.head);
  for(const [name,col] of [['head',skin],['eyeWhites',0xd3d3ca],['eyes',0x272724],['brows',0x33241e],['mouth',0x814d42],look?['hair',0x67573c]:['hardhat',0xf4f3eb]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.head);m.position.y=-1.405;}
  for(const side of [-1,1] as const){const hip=V(side*.083,1.15,-.15),knee=V(side*.135,1.02,.18),ankle=V(side*.135,.89,.34);
   this.span(this.mesh('thigh',pants,this.legs),hip,knee);this.span(this.mesh('shin',pants,this.legs),knee,ankle);const boot=this.mesh('boot',0x222733,this.legs);boot.position.set(ankle.x,.78,ankle.z);
   const arm=new DriverArm(side,sleeve);arm.mesh.name='F25_operator_arm_'+(side===1?'left':'right');this.root.add(arm.mesh);this.arms.push(arm);
  }this.sync({steer:0,speed:0},1/60);
 }
 private mesh(name:ActorGeometryName,color:number,parent:T.Group){let mat=this.mats.get(color);if(!mat){mat=new T.MeshStandardMaterial({color,roughness:.77});this.mats.set(color,mat);}const m=new T.Mesh(this.geo[name],mat);m.castShadow=true;parent.add(m);return m;}
 private span(m:T.Mesh,a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,Math.max(.001,d.length()),1);m.quaternion.setFromUnitVectors(UP,d.normalize());}
 /** On the wheel the hand closes round the rim at ten to two. On a lever the palm comes down on top of the
  * knob, fingers over the front of it. `reach` runs from one to the other. */
 private poseArm(arm:DriverArm,reach:number){
  const m=arm.side,shoulder=V(m*.191,1.30-.845,0).applyQuaternion(this.torso.quaternion).add(this.torso.position);
  arm.pose(shoulder,{at:this.controls.wheelGrip(m),along:this.controls.rimAlong(m),up:this.controls.wheelUp(),roll:this.controls.rimRoll},V(m,-.25-.1*reach+(m>0?.12*this.reach:0),-.05*(1-reach)),{at:this.leverHand,up:this.leverUp},reach);
 }
 /** Over to one side to see past a load: 1 left, -1 right. Both hands stay on the wheel, so it is as far as the arms let them go. */
 leanTo(to:number){this.asideTo=T.MathUtils.clamp(to,-1,1);}
 sync(p:Pick<ForkPose,'steer'|'speed'>,dt:number){
  this.aside+=(this.asideTo-this.aside)*(1-Math.exp(-Math.max(0,Math.min(.3,dt))*5));const over=this.aside*(1-this.reach);
  const a=1-Math.exp(-Math.max(0,Math.min(.3,dt))*9),asked=this.controls.active;
  if(asked){if(!this.selected){this.leverHand.copy(this.controls.leverGrip(asked));this.leverUp.copy(this.controls.leverUp(asked));}this.selected=asked;}this.reach=T.MathUtils.lerp(this.reach,asked?1:0,a);if(this.reach<.002){this.reach=0;if(!asked)this.selected=null;}if(this.reach>.998)this.reach=1;
  // Sat back in the seat with the arms nearly out straight, so that they pass over the
  // near side of the wheel. For a lever the right shoulder goes forward and down to it.
  // A separate head pivot looks along the route.
  // From the seat the eyes stay where they are, so only the arm goes out: leaning
  // the body as well would push the sleeve up in front of the hand.
  const out=this.reach;this.torso.rotation.set(SAT_BACK+.18*out,.28*out,.055*this.reach+.05*out-LEAN_OVER*over);this.headYaw=T.MathUtils.lerp(this.headYaw,(p.speed<-.12?-.66:0)-.32*p.steer-.16*this.reach,a);this.headPitch=T.MathUtils.lerp(this.headPitch,.16+.06*this.reach,a);this.head.rotation.set(this.headPitch,this.headYaw+.12*over,LEAN_OVER*.55*over,'YXZ');
  if(this.selected){this.leverHand.lerp(this.controls.leverGrip(this.selected),a);this.leverUp.lerp(this.controls.leverUp(this.selected),a).normalize();}
  for(const arm of this.arms)this.poseArm(arm,arm.side===1||!this.selected?0:this.reach);
 }
 get bodyVisible(){return this.root.visible&&this.torso.visible;}
 setFirstPerson(on:boolean){this.torso.visible=!on;this.head.visible=!on;this.legs.visible=!on;}
 snapshot(){
  const left=this.arms.find(a=>a.side===1)!,right=this.arms.find(a=>a.side===-1)!,goal=this.selected?this.controls.wheelGrip(-1).lerp(this.controls.leverGrip(this.selected),this.reach):this.controls.wheelGrip(-1);
  return {...this.controls.snapshot(),reach:this.reach,selected:this.selected,leftHand:left.grip.toArray(),rightHand:right.grip.toArray(),leftGripError:left.grip.distanceTo(this.controls.wheelGrip(1)),rightGripError:right.grip.distanceTo(goal),wristBends:this.arms.map(a=>a.bend),armLengths:this.arms.map(a=>[a.shoulder.distanceTo(a.elbow),a.elbow.distanceTo(a.wrist)]),headYaw:this.head.rotation.y,headVisible:this.head.visible,bodyVisible:this.torso.visible,legsVisible:this.legs.visible,seat:this.pelvis.toArray()};
 }
 dispose(){this.root.removeFromParent();for(const a of this.arms)a.dispose();for(const g of Object.values(this.geo))g.dispose();for(const m of this.mats.values())m.dispose();}
}
