import * as T from 'three';
import {actorGeometries,type ActorGeometryName} from '../living-festival/actor-geometry';
import type {F25CabControls,GameLever} from './f25-cab-controls';
import type {ForkPose} from './forklift-motion';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const UPPER=.29,FORE=.27;/** Radians the back goes over to look round a load. */const LEAN_OVER=.4;
/** Genuine seated game operator using the existing crew geometry style. These
 * are animation joints/grips, not a reconstruction of real operating actions. */
export class F25SeatedOperator{
 readonly root=new T.Group();private readonly torso=new T.Group();private readonly head=new T.Group();private readonly legs=new T.Group();
 private readonly geo=actorGeometries();private readonly mats=new Map<number,T.MeshStandardMaterial>();
 private readonly arms:{side:-1|1;upper:T.Mesh;fore:T.Mesh;hand:T.Mesh;shoulder:T.Vector3;elbow:T.Vector3}[]=[];
 private reach=0;private selected:GameLever|null=null;private right=V();private leverHand=V();private headYaw=0;private headPitch=0;private aside=0;private asideTo=0;
 private readonly pelvis=V(0,1.15,-.15);
 /** `look` dresses them as another crew, bare headed; without it nothing changes. */
 constructor(private controls:Pick<F25CabControls,'active'|'wheelGrip'|'leverGrip'|'snapshot'>,look?:{shirt:number;sleeve:number}){
  this.root.name='F25_seated_game_operator';this.torso.name='F25_operator_torso';this.torso.position.copy(this.pelvis);this.root.add(this.torso,this.legs);this.legs.name='F25_operator_legs';
  const skin=0xc68e65,shirt=look?.shirt??0xe4d03b,sleeve=look?.sleeve??0x34414b,pants=0x283949;
  for(const [name,col] of [['torso',shirt],['hips',pants],['bands',0xd5d8d0],['vestDetail',0x394951],['radio',0x232932]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.torso);m.position.y=-.845;}
  this.head.name='F25_operator_head';this.head.position.set(0,1.405-.845,0);this.torso.add(this.head);
  for(const [name,col] of [['head',skin],['eyeWhites',0xd3d3ca],['eyes',0x272724],['brows',0x33241e],['mouth',0x814d42],look?['hair',0x67573c]:['hardhat',0xf4f3eb]] as [ActorGeometryName,number][]){const m=this.mesh(name,col,this.head);m.position.y=-1.405;}
  for(const side of [-1,1] as const){const hip=V(side*.083,1.15,-.15),knee=V(side*.135,1.02,.18),ankle=V(side*.135,.89,.34);
   this.span(this.mesh('thigh',pants,this.legs),hip,knee);this.span(this.mesh('shin',pants,this.legs),knee,ankle);const boot=this.mesh('boot',0x222733,this.legs);boot.position.set(ankle.x,.78,ankle.z);
   const arm={side,upper:this.mesh('upperArm',sleeve,this.root),fore:this.mesh('forearm',sleeve,this.root),hand:this.mesh('wrist',skin,this.root),shoulder:V(),elbow:V()};arm.hand.name='F25_operator_hand_'+(side===1?'left':'right');this.arms.push(arm);
  }this.sync({steer:0,speed:0},1/60);
 }
 private mesh(name:ActorGeometryName,color:number,parent:T.Group){let mat=this.mats.get(color);if(!mat){mat=new T.MeshStandardMaterial({color,roughness:.77});this.mats.set(color,mat);}const m=new T.Mesh(this.geo[name],mat);m.castShadow=true;parent.add(m);return m;}
 private span(m:T.Mesh,a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,Math.max(.001,d.length()),1);m.quaternion.setFromUnitVectors(UP,d.normalize());}
 private poseArm(arm:typeof this.arms[number],hand:T.Vector3){
  const shoulder=arm.shoulder.set(arm.side*.191,1.30-.845,0).applyQuaternion(this.torso.quaternion).add(this.torso.position),dir=hand.clone().sub(shoulder),d=dir.length();dir.normalize();
  // Keep elbow below and slightly outside the shoulder-hand line. Fixed bone
  // lengths use the actual reached control centre, rather than free-floating wrists.
  const dist=T.MathUtils.clamp(d,.027,UPPER+FORE-.001),along=(UPPER*UPPER-FORE*FORE+dist*dist)/(2*dist),bend=Math.sqrt(Math.max(0,UPPER*UPPER-along*along));
  const out=V(arm.side*.32,-1,-.16);out.addScaledVector(dir,-out.dot(dir)).normalize();arm.elbow.copy(shoulder).addScaledVector(dir,along).addScaledVector(out,bend);
  this.span(arm.upper,shoulder,arm.elbow);this.span(arm.fore,arm.elbow,hand);arm.hand.position.copy(hand);arm.hand.quaternion.copy(arm.fore.quaternion);
 }
 /** Over to one side to see past a load: 1 left, -1 right. Both hands stay on the wheel, so it is as far as the arms let them go. */
 leanTo(to:number){this.asideTo=T.MathUtils.clamp(to,-1,1);}
 sync(p:Pick<ForkPose,'steer'|'speed'>,dt:number){
  this.aside+=(this.asideTo-this.aside)*(1-Math.exp(-Math.max(0,Math.min(.3,dt))*5));const over=this.aside*(1-this.reach);
  const a=1-Math.exp(-Math.max(0,Math.min(.3,dt))*9),asked=this.controls.active;
  if(asked){if(!this.selected)this.leverHand.copy(this.controls.leverGrip(asked));this.selected=asked;}this.reach=T.MathUtils.lerp(this.reach,asked?1:0,a);if(this.reach<.002){this.reach=0;if(!asked)this.selected=null;}if(this.reach>.998)this.reach=1;
  // Natural small forward/right lean while reaching dashboard controls; back
  // and hips stay on the seat. A separate head pivot looks along the route.
  this.torso.rotation.set(.04+.32*this.reach,0,.055*this.reach-LEAN_OVER*over);this.headYaw=T.MathUtils.lerp(this.headYaw,(p.speed<-.12?-.66:0)-.32*p.steer-.16*this.reach,a);this.headPitch=T.MathUtils.lerp(this.headPitch,.04+.12*this.reach,a);this.head.rotation.set(this.headPitch,this.headYaw+.12*over,LEAN_OVER*.55*over,'YXZ');
  const wheelRight=this.controls.wheelGrip(-1);if(this.selected)this.leverHand.lerp(this.controls.leverGrip(this.selected),a);
  const goal=this.selected?wheelRight.clone().lerp(this.leverHand,this.reach):wheelRight;this.right.copy(goal);
  for(const arm of this.arms)this.poseArm(arm,arm.side===1?this.controls.wheelGrip(1):this.right);
 }
 get bodyVisible(){return this.root.visible&&this.torso.visible;}
 setFirstPerson(on:boolean){this.torso.visible=!on;this.head.visible=!on;this.legs.visible=!on;}
 snapshot(){
  const left=this.arms.find(a=>a.side===1)!,right=this.arms.find(a=>a.side===-1)!,goal=this.selected?this.controls.wheelGrip(-1).lerp(this.controls.leverGrip(this.selected),this.reach):this.controls.wheelGrip(-1);
  return {...this.controls.snapshot(),reach:this.reach,selected:this.selected,leftHand:left.hand.position.toArray(),rightHand:right.hand.position.toArray(),leftGripError:left.hand.position.distanceTo(this.controls.wheelGrip(1)),rightGripError:right.hand.position.distanceTo(goal),armLengths:this.arms.map(a=>[a.shoulder.distanceTo(a.elbow),a.elbow.distanceTo(a.hand.position)]),headYaw:this.head.rotation.y,headVisible:this.head.visible,bodyVisible:this.torso.visible,legsVisible:this.legs.visible,seat:this.pelvis.toArray()};
 }
 dispose(){this.root.removeFromParent();for(const g of Object.values(this.geo))g.dispose();for(const m of this.mats.values())m.dispose();}
}
