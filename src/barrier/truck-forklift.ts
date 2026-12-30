import * as T from 'three';
import {assetUrl} from '../assets';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {F25SeatedOperator} from '../plant/f25-seated-operator';
import {handOnWheel} from '../plant/f25-cab-controls';
import type {ForkView} from '../plant/manual-forklift';
import {MAST,mastPoint} from '../plant/forklift-motion';
import {TMF,type MachinePose} from './steelshield-moves';
const AXLE=.78;
const PARTS=['Body','Beacon','SteeringWheel','WheelFrontLeft','WheelFrontRight','SteerRear','WheelRear','MastReach','MastInner','Carriage','Forks','ForkSocket'] as const;
type Part=typeof PARTS[number];
/** Its wheel stands tipped towards the driver, and turns about its own column. */
const TIP=-.607,COLUMN={rim:.1425,tip:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),TIP),up:new T.Vector3(0,Math.cos(TIP),Math.sin(TIP))};
/** GUESS: orange. Nobody has said what colour theirs is.
 * The forklift that lives on the back of the lorry, and the fittings that hold
 * it there. Drawn for the game; no maker's shape, name or livery. */
export class TruckForklift{
 readonly root=new T.Group();/** stays on the lorry; same origin as the machine when hung */readonly mount:T.Object3D;
 private parts=new Map<Part,T.Object3D>();private rest=new Map<Part,T.Vector3>();private chains:T.Object3D;
 readonly driver:F25SeatedOperator;private steer=0;private rolled=0;
 private constructor(private art:T.Group){
  for(const n of PARTS){const o=art.getObjectByName(n);if(!o)throw new Error('Truck forklift part unavailable: '+n);this.parts.set(n,o);this.rest.set(n,o.position.clone());}
  const machine=art.getObjectByName('TruckForklift'),mount=art.getObjectByName('LorryMount'),chains=art.getObjectByName('LorryChains');if(!machine||!mount||!chains)throw new Error('Truck forklift fittings unavailable');
  this.mount=mount;this.chains=chains;art.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.root.name='truck-forklift';this.root.add(machine);
  const wheel=this.parts.get('SteeringWheel')!,seat=new T.Vector3(.40,-.09,-1.53);
  const grip=(side:-1|1)=>handOnWheel(side,this.steer*.6,COLUMN.rim).at.setY(.005).applyQuaternion(COLUMN.tip).add(wheel.position).sub(seat);
  this.driver=new F25SeatedOperator({active:null,wheelGrip:grip,rimAlong:side=>handOnWheel(side,this.steer*.6,COLUMN.rim).along.applyQuaternion(COLUMN.tip),wheelUp:()=>COLUMN.up.clone(),rimRoll:.85,leverGrip:()=>grip(-1),leverUp:()=>new T.Vector3(0,1,0),snapshot:()=>({wheel:this.steer,levers:{lift:0,tilt:0,shift:0},active:null,movedTriangles:0})},{shirt:0xdfe33a,sleeve:0x1c2747});
  this.driver.root.position.copy(seat);this.driver.root.visible=false;this.root.add(this.driver.root);
 }
 static async create(){return new TruckForklift(await loadPlantArt(assetUrl('model.vehicle.truck-forklift' as never)));}
 /** `trim` is the tilt and side-shift, when somebody is at those levers. */
 pose(p:MachinePose,dt:number,chains:number,trim={tilt:0,shift:0}){
  const part=(n:Part)=>this.parts.get(n)!,rest=(n:Part)=>this.rest.get(n)!;this.root.position.set(p.x,p.y,p.z);this.root.rotation.y=p.heading;
  // The mast leans about its foot, wherever along the legs it stands.
  const foot=MAST.z-AXLE-TMF.reach+p.reach,lean=mastPoint(trim.tilt,rest('MastReach').y,rest('MastReach').z+p.reach-foot+MAST.z);part('MastReach').position.set(rest('MastReach').x,lean.y,lean.z-MAST.z+foot);part('MastReach').rotation.x=-trim.tilt;part('Carriage').position.x=rest('Carriage').x+trim.shift;
  const up=p.fork-TMF.rest;part('MastInner').position.y=rest('MastInner').y+Math.max(0,up)/2;part('Carriage').position.y=rest('Carriage').y+up-Math.max(0,up)/2;
  // It steers at the back, so the tail wheel turns away from the bend.
  this.steer=p.steer;part('SteerRear').rotation.y=-p.steer;part('SteeringWheel').quaternion.setFromAxisAngle(COLUMN.up,p.steer*.6);
  for(const n of ['WheelFrontLeft','WheelFrontRight'] as const)part(n).rotation.x=p.rolled/TMF.wheel;part('WheelRear').rotation.x=p.rolled/Math.cos(p.steer)/TMF.rearWheel;
  this.chains.visible=chains>.02;const back=p.rolled<this.rolled-1e-4;this.rolled=p.rolled;this.driver.sync({steer:p.steer,speed:back?-1:0},dt);
 }
 /** The four views of the shared drive controls, from this machine's own seat,
  * which is low and on the left. The frame is ForkliftMotion's. `carry` eases 0
  * to 1 once there is a load on; `far` is above 1 on an upright screen. */
 view(view:ForkView,p:{x:number;z:number;heading:number;fork:number;shift:number;tilt:number},look:{yaw:number;pitch:number;zoom:number},carry=0,far=1){
  const f=new T.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)),side=new T.Vector3(f.z,0,-f.x),up=new T.Vector3(0,1,0),base=new T.Vector3(p.x,0,p.z),at=(ahead:number,left:number,y:number)=>base.clone().addScaledVector(f,ahead).addScaledVector(side,left).setY(y);
  this.driver.setFirstPerson(view==='cab');
  if(view==='cab'){
   // A load this wide fills the windscreen, so the driver leans right out to the left to see past it.
   const eye=at(-.80,.42,1.86).lerp(at(-.35,1.75,2.05+Math.max(0,p.fork-.4)*.9),carry),target=at(3,.30,.75-look.pitch*2+Math.max(0,p.fork-.4)*.55).lerp(at(4.2,1.35,.55-look.pitch*2+Math.max(0,p.fork-.4)*.9),carry);
   return {eye,target:target.sub(eye).applyAxisAngle(up,look.yaw).add(eye),fov:70};
  }
  if(view==='forks'){const a=mastPoint(p.tilt,p.fork+1.35,.5),b=mastPoint(p.tilt,p.fork+.04,2.6),rise=p.fork-.31;return {eye:at(a.z,-1.95+p.shift,a.y).lerp(at(-.9,-3.6+p.shift,2.0+rise),carry),target:at(b.z,(far>1?.15:-.05)+p.shift,b.y).lerp(at(3.2,-.7+p.shift,.5+rise),carry),fov:62};}
  if(view==='top')return {eye:base.clone().addScaledVector(f,-1.2).setY(15*look.zoom),target:base.clone().addScaledVector(f,1.8),fov:46};
  const back=f.clone().multiplyScalar((-6.6-1.1*carry)*look.zoom*far).applyAxisAngle(up,look.yaw-.44);
  return {eye:base.clone().add(back).setY((4.3+.5*carry+look.pitch*4)*look.zoom*far),target:base.clone().addScaledVector(f,1.9*Math.cos(look.yaw)).setY(.7+p.fork*.45),fov:50};
 }
 dispose(){this.driver.dispose();disposePlantTree(this.root);disposePlantTree(this.mount);disposePlantTree(this.art);this.root.removeFromParent();this.mount.removeFromParent();}
}
