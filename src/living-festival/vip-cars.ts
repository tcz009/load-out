import * as T from 'three';
import {RIDES,rideState,type RideKind,type RidePlan} from './vip-rides';
import {disposeModel,lifeModel} from './life-models';
type Car={plan:RidePlan;root:T.Group;wheels:T.Object3D[];door?:T.Object3D;hinge:T.Vector3};
/** The cars on screen. Each model is fetched only shortly before its own arrival
 * and a car that has driven away is not drawn at all. */
export class VipCars{
 readonly group=new T.Group();
 private readonly cars=new Map<RidePlan,Car>();private readonly asked=new Set<RidePlan>();private disposed=false;
 constructor(private readonly plans:readonly RidePlan[],private readonly floor:(x:number,z:number)=>number=()=>0){this.group.name='vip-cars';}
 private async fetch(plan:RidePlan){
  this.asked.add(plan);
  try{
   const root=await lifeModel(RIDES[plan.kind].model);if(this.disposed){disposeModel(root);return;}
   const door=root.getObjectByName('DoorPassenger')??root.getObjectByName('DoorSlide');
   root.name='vip-'+plan.kind;root.visible=false;this.group.add(root);
   this.cars.set(plan,{plan,root,door,hinge:door?.position.clone()??new T.Vector3(),wheels:['FL','FR','BL','BR'].map(n=>root.getObjectByName('Wheel_'+n)!)});
  }catch{/* No car art, no car: the festival itself never waits for it. */}
 }
 update(now:number){
  for(const plan of this.plans){
   const s=rideState(plan,now),gone=s.phase==='gone';
   if(!this.asked.has(plan)&&!gone&&now>plan.at-8)void this.fetch(plan);
   const car=this.cars.get(plan);if(!car)continue;
   if(gone){disposeModel(car.root);car.root.removeFromParent();this.cars.delete(plan);continue;}
   car.root.visible=!gone&&s.phase!=='away';if(!car.root.visible)continue;
   car.root.position.set(s.x,this.floor(s.x,s.z),s.z);car.root.rotation.y=s.heading;
   const spin=s.travelled/RIDES[plan.kind].tyre;
   car.wheels.forEach((w,i)=>w.rotation.set(spin,i<2?s.steer:0,0,'YXZ'));
   if(car.door){if(plan.kind==='minibus')car.door.position.set(car.hinge.x+Math.min(1,s.door*5)*.075,car.hinge.y,car.hinge.z-s.door*1.02);else car.door.rotation.y=-s.door*1.12;}
  }
 }
 shown():RideKind[]{return [...this.cars.values()].filter(c=>c.root.visible).map(c=>c.plan.kind);}
 dispose(){this.disposed=true;for(const c of this.cars.values())disposeModel(c.root);this.cars.clear();this.group.clear();this.group.removeFromParent();}
}
