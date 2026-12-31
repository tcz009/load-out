import * as T from 'three';
import {assetUrl} from '../assets';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {F25SeatedOperator} from '../plant/f25-seated-operator';
import {STEER_KNOB,handOnWheel,steeringKnob,visualLever,type GameLever} from '../plant/f25-cab-controls';
import type {Cab,DriverId} from '../plant/seated-driver';
import {loadCrewSkin} from '../render/crew-skin';
import type {ForkView} from '../plant/manual-forklift';
import {MAST,mastPoint,type ForkInput} from '../plant/forklift-motion';
import {TMF,type MachinePose} from './steelshield-moves';
const AXLE=.78;
const PARTS=['Body','Beacon','SteeringWheel','WheelFrontLeft','WheelFrontRight','SteerRear','WheelRear','MastReach','MastInner','Carriage','Forks','ForkSocket'] as const;
type Part=typeof PARTS[number];
/** Its wheel stands tipped towards the driver, and turns about its own column. */
const TIP=-.607,COLUMN={rim:.1425,tip:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),TIP),up:new T.Vector3(0,Math.cos(TIP),Math.sin(TIP))};
/** Where its driver sits: everything the driver holds is measured from here. */const SEAT=new T.Vector3(.40,-.09,-1.53);
/** Seat and floor, measured off the model, from the same point. The floor is flat. */export const LORRY_CAB:Cab={seat:1.10,back:-.35,plate:{y:.785,z:.02,slope:0},boots:{L:[.19,.06],R:[.005,.05]},aside:.02};
/** Three levers side by side on the box right of the wheel, lift nearest the wheel as in the other forklift. */
const LEVERS:Record<GameLever,number>={lift:.217,tilt:.139,shift:.061},FOOT={y:1.06,z:-1.24},LONG=.24,TILTED=.2;
/** The knob on its wheel, from the middle of the wheel. */const KNOB_OUT=.138;
/** GUESS: orange. Nobody has said what colour theirs is.
 * The forklift that lives on the back of the lorry, and the fittings that hold
 * it there. Drawn for the game; no maker's shape, name or livery. */
export class TruckForklift{
 readonly root=new T.Group();/** stays on the lorry; same origin as the machine when hung */readonly mount:T.Object3D;
 private parts=new Map<Part,T.Object3D>();private rest=new Map<Part,T.Vector3>();private chains:T.Object3D;
 readonly driver:F25SeatedOperator;private readonly knob:T.Object3D;private readonly levers={} as Record<GameLever,T.Group>;private steer=0;private rolled=0;private fork=0;
 private constructor(private art:T.Group){
  for(const n of PARTS){const o=art.getObjectByName(n);if(!o)throw new Error('Truck forklift part unavailable: '+n);this.parts.set(n,o);this.rest.set(n,o.position.clone());}
  const machine=art.getObjectByName('TruckForklift'),mount=art.getObjectByName('LorryMount'),chains=art.getObjectByName('LorryChains');if(!machine||!mount||!chains)throw new Error('Truck forklift fittings unavailable');
  this.mount=mount;this.chains=chains;art.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.root.name='truck-forklift';this.root.add(machine);
  const wheel=this.parts.get('SteeringWheel')!,seat=SEAT;this.knob=this.fitKnob(wheel);this.fitLevers(machine);
  const grip=(side:-1|1)=>handOnWheel(side,this.steer*.6,COLUMN.rim).at.setY(.005).applyQuaternion(COLUMN.tip).add(wheel.position).sub(seat);
  const lever=(k:GameLever)=>new T.Vector3(0,LONG,0).applyQuaternion(this.levers[k].quaternion).add(this.levers[k].position).sub(seat),up=()=>COLUMN.up.clone();
  this.held={active:null as GameLever|null,back:false,wheelGrip:grip,rimAlong:(side:-1|1)=>handOnWheel(side,this.steer*.6,COLUMN.rim).along.applyQuaternion(COLUMN.tip),wheelUp:up,rimRoll:.85,leverGrip:lever,leverUp:(k:GameLever)=>new T.Vector3(0,1,0).applyQuaternion(this.levers[k].quaternion),
   wheelKnob:()=>({at:new T.Vector3(0,STEER_KNOB.high,0).applyQuaternion(this.knob.quaternion).add(this.knob.position).applyQuaternion(wheel.quaternion).add(wheel.position).sub(seat),up:up()}),
   snapshot:()=>({wheel:this.steer,levers:{lift:this.levers.lift.rotation.x,tilt:this.levers.tilt.rotation.x,shift:this.levers.shift.rotation.x},active:this.held.active,movedTriangles:0})};
  this.driver=new F25SeatedOperator(this.held,{shirt:0xdfe33a,sleeve:0x1c2747});
  this.driver.root.position.copy(seat);this.driver.root.visible=false;this.root.add(this.driver.root);
 }
 private held!:ConstructorParameters<typeof F25SeatedOperator>[0]&{active:GameLever|null;back:boolean};
 /** `driver` seats that approved person; the plain figure stays if they cannot be fetched. */
 static async create(driver?:DriverId){const [art,model]=await Promise.all([loadPlantArt(assetUrl('model.vehicle.truck-forklift' as never)),driver?loadCrewSkin(driver):null]),fork=new TruckForklift(art);if(driver&&model)fork.driver.wear(driver,model,LORRY_CAB);return fork;}
 private fitKnob(wheel:T.Object3D){const k=steeringKnob(new T.MeshStandardMaterial({color:0x17191c,roughness:.36}));k.position.set(Math.cos(STEER_KNOB.at)*KNOB_OUT,.005,Math.sin(STEER_KNOB.at)*KNOB_OUT).applyQuaternion(COLUMN.tip);k.quaternion.copy(COLUMN.tip).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-STEER_KNOB.at));wheel.add(k);return k;}
 /** The drawn levers are fixed, thin and a finger's width apart. Three that move, with room for a hand on each, take their place. */
 private fitLevers(machine:T.Object3D){
  this.part('Body').traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.getAttribute('position'),n=o.geometry.getAttribute('normal'),v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(v.x>.08&&v.x<.215&&v.y>1.075&&v.y<1.32&&v.z>-1.268&&v.z<-1.20)p.setXYZ(i,.145,1,-1.24);
   // Armrests folded up beside the seat back, out of the driver's way.
   if(Math.abs(Math.abs(v.x-.40)-.25)<.0255&&Math.abs(v.y-1.11)<.0255&&Math.abs(v.z+1.74)<.1505){p.setXYZ(i,v.x,1.13+v.z+1.89,-1.93-(v.y-1.11));n.setXYZ(i,n.getX(i),n.getZ(i),-n.getY(i));}}p.needsUpdate=n.needsUpdate=true;});
  const steel=new T.MeshStandardMaterial({color:0x9aa0a6,roughness:.34,metalness:.75}),black=new T.MeshStandardMaterial({color:0x17191c,roughness:.5});
  for(const k of ['lift','tilt','shift'] as const){const g=new T.Group();g.position.set(LEVERS[k],FOOT.y,FOOT.z);const rod=new T.Mesh(new T.CylinderGeometry(.008,.009,LONG,10),steel),ball=new T.Mesh(new T.CylinderGeometry(.021,.018,.05,14),black);rod.position.y=LONG/2;ball.position.y=LONG;rod.castShadow=ball.castShadow=true;g.add(rod,ball);machine.add(g);this.levers[k]=g;}
 }
 private part(n:Part){return this.parts.get(n)!;}
 /** `trim` is the tilt and side-shift, when somebody is at those levers. */
 pose(p:MachinePose,dt:number,chains:number,trim={tilt:0,shift:0},input?:ForkInput){
  const part=(n:Part)=>this.parts.get(n)!,rest=(n:Part)=>this.rest.get(n)!;this.root.position.set(p.x,p.y,p.z);this.root.rotation.y=p.heading;
  // The mast leans about its foot, wherever along the legs it stands.
  const foot=MAST.z-AXLE-TMF.reach+p.reach,lean=mastPoint(trim.tilt,rest('MastReach').y,rest('MastReach').z+p.reach-foot+MAST.z);part('MastReach').position.set(rest('MastReach').x,lean.y,lean.z-MAST.z+foot);part('MastReach').rotation.x=-trim.tilt;part('Carriage').position.x=rest('Carriage').x+trim.shift;
  const up=p.fork-TMF.rest;part('MastInner').position.y=rest('MastInner').y+Math.max(0,up)/2;part('Carriage').position.y=rest('Carriage').y+up-Math.max(0,up)/2;
  // It steers at the back, so the tail wheel turns away from the bend.
  this.steer=p.steer;part('SteerRear').rotation.y=-p.steer;part('SteeringWheel').quaternion.setFromAxisAngle(COLUMN.up,p.steer*.6);
  for(const n of ['WheelFrontLeft','WheelFrontRight'] as const)part(n).rotation.x=p.rolled/TMF.wheel;part('WheelRear').rotation.x=p.rolled/Math.cos(p.steer)/TMF.rearWheel;
  this.chains.visible=chains>.02;const back=p.rolled<this.rolled-1e-4;
  // With nobody's input to go by, as in the film of the crew, the lift lever goes with the forks.
  const by=p.fork-this.fork,moving=dt>0&&Math.abs(by)>dt*.02&&Math.abs(by)<dt*2;this.fork=p.fork;const work:ForkInput=input??{throttle:0,steer:0,lift:moving?Math.sign(by):0};this.held.active=visualLever(work);this.held.back=work.throttle<-.05;
  for(const k of ['lift','tilt','shift'] as const){const g=this.levers[k],to=k===this.held.active?T.MathUtils.clamp(work[k]??0,-1,1)*TILTED:0;g.rotation.x+=(to-g.rotation.x)*(1-Math.exp(-Math.min(.3,dt)*12));}
  this.rolled=p.rolled;this.driver.sync({steer:-p.steer/* its angle is above 0 to the left, a driver's steer to the right */,speed:back?-1:0},dt);
 }
 /** The four views of the shared drive controls, from this machine's own seat,
  * which is low and on the left. The frame is ForkliftMotion's. `carry` eases 0
  * to 1 once there is a load on; `far` is above 1 on an upright screen. */
 view(view:ForkView,p:{x:number;z:number;heading:number;fork:number;shift:number;tilt:number},look:{yaw:number;pitch:number;zoom:number},carry=0,far=1){
  const f=new T.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)),side=new T.Vector3(f.z,0,-f.x),up=new T.Vector3(0,1,0),base=new T.Vector3(p.x,0,p.z),at=(ahead:number,left:number,y:number)=>base.clone().addScaledVector(f,ahead).addScaledVector(side,left).setY(y);
  this.driver.setFirstPerson(view==='cab');
  if(view==='cab'){
   // A load this wide fills the windscreen, so the driver leans right out to the left to see past it.
   // From this far back and looking this low, both hands on the knob and the levers are in the picture, above the pads upright and between them on its side.
   const tall=far>1,eye=at(-1.0,.36,1.93).lerp(at(-.35,1.75,2.05+Math.max(0,p.fork-.4)*.9),carry),target=at(3,.30,(tall?.05:.10)-look.pitch*2+Math.max(0,p.fork-.4)*.55).lerp(at(4.2,1.35,.55-look.pitch*2+Math.max(0,p.fork-.4)*.9),carry);
   return {eye,target:target.sub(eye).applyAxisAngle(up,look.yaw).add(eye),fov:70+(tall?10:6)*(1-carry)};
  }
  if(view==='forks'){const a=mastPoint(p.tilt,p.fork+1.35,.5),b=mastPoint(p.tilt,p.fork+.04,2.6),rise=p.fork-.31;return {eye:at(a.z,-1.95+p.shift,a.y).lerp(at(-.9,-3.6+p.shift,2.0+rise),carry),target:at(b.z,(far>1?.15:-.05)+p.shift,b.y).lerp(at(3.2,-.7+p.shift,.5+rise),carry),fov:62};}
  if(view==='top')return {eye:base.clone().addScaledVector(f,-1.2).setY(15*look.zoom),target:base.clone().addScaledVector(f,1.8),fov:46};
  const back=f.clone().multiplyScalar((-6.6-1.1*carry)*look.zoom*far).applyAxisAngle(up,look.yaw-.44);
  return {eye:base.clone().add(back).setY((4.3+.5*carry+look.pitch*4)*look.zoom*far),target:base.clone().addScaledVector(f,1.9*Math.cos(look.yaw)).addScaledVector(side,far>1?0:.35).setY((far>1?.7:1.15)+p.fork*.45),fov:50};
 }
 dispose(){this.driver.dispose();disposePlantTree(this.root);disposePlantTree(this.mount);disposePlantTree(this.art);this.root.removeFromParent();this.mount.removeFromParent();}
}
