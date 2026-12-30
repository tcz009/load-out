import * as T from 'three';
import {StageWalk} from '../changeover/stage-walk';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {GuardDog} from '../render/guard-dog';
import type {DogHeard} from './gate-sounds';
type Spot={x:number;z:number};
/** What the dog can see: cars about, the guard, anybody else on foot, and whether somebody is at the gate or it is all done. */
export interface DogWorld{cars:readonly Spot[];guard:Spot;people:readonly Spot[];/** cars on their way in, and people who are not crew: what it barks at */coming?:readonly Spot[];strangers?:readonly Spot[];atGate:boolean;/** where to be when the work is done */home:Spot|null;solids:readonly PedestrianSolid[]}
/** Beside the arm on the guard's side, clear of the road and of the way to the lever, looking up the road the cars come down. */
export const DOG_POST={x:-4.9,z:-.1,heading:.85} as const;
const NEAR=2.1,SEES=16,CAR_IN=9,TOO_CLOSE=3.5,far=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
/** The dog on the gate. It sits and watches, gets up when a car is being let in or out, is pleased to see the crew, and comes over with the guard at the end. */
export class GateDog{
 readonly dog:GuardDog;readonly walk=new StageWalk(DOG_POST);private readonly eye=new T.Vector3();private tries=0;private off=false;private puffed=0;private car=false;private stranger=false;private waiting=false;
 constructor(scene:T.Object3D,model:T.Object3D){this.dog=new GuardDog(model,2);this.walk.heading=DOG_POST.heading;this.dog.place(DOG_POST.x,DOG_POST.z,DOG_POST.heading);this.dog.settle(true);scene.add(this.dog.root);}
 /** Nobody walks or drives through the dog. The tail does not count. */
 get solid():PedestrianSolid{return {id:'the guard dog',x:this.walk.x,z:this.walk.z,halfX:.2,halfZ:.46,yaw:this.walk.heading};}
 update(dt:number,w:DogWorld){
  const s=this.walk,d=this.dog;if(w.home&&!this.off&&(this.tries-=dt)<=0){this.tries=.5;this.off=s.goTo(w.home,w.guard,w.solids);}
  if(this.off){s.step(dt,{x:0,z:0},w.solids,.8);if(!s.busy&&!s.arrived)this.off=false;}
  // Two seconds of puffing for every metre walked, spent sitting down.
  this.puffed=Math.min(14,this.puffed+Math.hypot(s.x-d.root.position.x,s.z-d.root.position.z)*2);
  d.root.position.set(s.x,0,s.z);d.root.rotation.y=s.heading;
  const pal=[w.guard,...w.people].filter(p=>far(p,s)<NEAR).sort((a,b)=>far(a,s)-far(b,s))[0],car=w.cars.filter(c=>far(c,s)<SEES).sort((a,b)=>far(a,s)-far(b,s))[0],look=w.atGate&&car?car:pal??car??w.guard;
  d.watch=this.eye.set(look.x,look===car?.9:1.6,look.z);d.sit=!w.atGate&&!(this.off&&s.busy);d.glad=w.home?1:pal&&!w.atGate?.75:w.atGate?.3:.08;
  const puffing=d.sitting===1&&this.puffed>0;if(puffing)this.puffed=Math.max(0,this.puffed-dt);d.pant=puffing?1:0;
  this.car=!!w.coming?.some(c=>far(c,s)<CAR_IN);this.stranger=!w.home&&!!w.strangers?.some(p=>far(p,s)<TOO_CLOSE);this.waiting=!w.home&&!w.atGate&&d.sitting===1;d.update(dt);
 }
 /** What there is to hear of it. */
 get heard():DogHeard{return {at:{x:this.walk.x,y:.6,z:this.walk.z},car:this.car,stranger:this.stranger,waiting:this.waiting,puffed:this.dog.sitting===1?this.puffed:0};}
 dispose(){this.dog.dispose();}
}
