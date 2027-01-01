import * as T from 'three';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {articulateF25Controls,type F25CabControls} from './f25-cab-controls';
import {F25SeatedOperator} from './f25-seated-operator';
import type {DriverId} from './seated-driver';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import type {AudioEngine} from '../game/audio';
import {MachineSound} from '../game/job-sound';
import {F25,mastPoint,type ForkInput,type ForkPose,type Lie} from './forklift-motion';
import {SEAT_EYE} from './seat-eye';
export type Out={lean:number;half:number;glance:number};
const RIGHT:Out={lean:-1,half:.5625,glance:0};
export type ForkView='chase'|'cab'|'forks'|'top';
/** Approved F25 counterbalance driven directly from ForkliftMotion, with the
 * same machine recordings as Forklift Frenzy. Shared by any manual job. */
export class ManualForklift{
 readonly root=new T.Group();
 /** Actual fitted native tine geometry in its own machine coordinate frame. */
 readonly measuredTip:number;
 private operator:ReturnType<typeof makeMojoCrew>|null=null;private seatedActor:F25SeatedOperator|null=null;private controls:F25CabControls|null=null;private beacon=0;private spread:T.BufferGeometry[]=[];
 private readonly engine:MachineSound;private dir=0;private last=0;private lie:Lie={y:0,pitch:0,roll:0};private trim={tilt:0,shift:0};
 private constructor(private glb:FleetGlb,audio:AudioEngine,tineAt:number,private forkTip:number){
  this.engine=new MachineSound(audio);this.engine.duck=false;
  for(const n of ['MastTilt','SlideRails','Carriage','SideShift','ForkSocket'])if(!glb.node(n))throw new Error('Forklift part unavailable: '+n);
  glb.setShadows(true,true);this.root.add(glb.root);this.spreadForks(tineAt-.29,tineAt);this.measuredTip=new T.Box3().setFromObject(glb.node('Tines')!).max.z;
  const body=glb.node('F25');this.controls=body?articulateF25Controls(body):null;
  if(this.controls){this.seatedActor=new F25SeatedOperator(this.controls);this.root.add(this.seatedActor.root);}
  else {this.operator=makeMojoCrew('crew',1);const a=this.operator.actors[0];a.root.position.set(0,.18,-.2);a.pose(0,false,1,.9,1.02);this.root.add(a.root);}
 }
 /** `driver` seats that approved person. Without one, or if they cannot be fetched, the plain figure drives. */
 static async create(audio:AudioEngine,tineAt=F25.tineAt as number,forkTip=F25.tip as number,driver?:DriverId){const [glb,model]=await Promise.all([loadFleetGlb('F25'),driver?loadCrewSkin(driver):null]),fork=new ManualForklift(glb,audio,tineAt,forkTip);if(driver&&model)fork.wear(driver,model);return fork;}
 /** Puts an approved person in the seat, at any time. */
 wear(who:DriverId,model:CrewTemplate){this.seatedActor?.wear(who,model);}
 /** Who is in the seat, once they are there. */
 get driver(){return this.seatedActor?.driver?.who??null;}
 /** Nobody sits in a machine that is being carried or left parked. */
 seated=true;
 seat(on:boolean){this.seated=on;this.setOperatorVisible(on);}
 /** Bolts an approved fitting on at the machine's own origin. */
 fit(part:T.Object3D){this.glb.root.add(part);}
 /** Slides the two real tines out along the carriage, as a fork positioner
  * does, so they line up with the carrier's channels at their true width. */
 private spreadForks(d:number,tineAt:number){
  const node=this.glb.node('Tines');if(!node)throw new Error('Forklift tines unavailable');this.glb.root.updateMatrixWorld(true);const v=new T.Vector3(),seen=new Set<T.BufferGeometry>();
  node.traverse(o=>{if(!(o instanceof T.Mesh)||seen.has(o.geometry))return;const g=o.geometry.clone(),src=g.getAttribute('position'),out=new Float32Array(src.count*3),inv=o.matrixWorld.clone().invert();
   for(let i=0;i<src.count;i++){v.fromBufferAttribute(src,i).applyMatrix4(o.matrixWorld);v.x=Math.sign(v.x)*(tineAt+(Math.abs(v.x)+d-tineAt)*F25.tineHalf/.06);if(this.forkTip!==F25.tip&&v.z>F25.face)v.z=F25.face+(v.z-F25.face)*(this.forkTip-F25.face)/(F25.tip-F25.face);v.applyMatrix4(inv);v.toArray(out,i*3);}
   g.setAttribute('position',new T.BufferAttribute(out,3));g.computeBoundingSphere();g.computeBoundingBox();o.geometry=g;seen.add(g);this.spread.push(g);});
 }
 /** `lie` seats it on a ramp or a deck; without it the ground is flat. */
 sync(p:ForkPose,dt=0,lie:Lie={y:0,pitch:0,roll:0},input:ForkInput={throttle:0,steer:0,lift:0}){
  this.lie=lie;this.root.position.set(p.x,lie.y,p.z);this.root.rotation.set(-lie.pitch,p.heading,lie.roll,'YXZ');
  const off=p.fork-F25.restTop,rail=Math.max(0,off)/2;
  this.glb.translate('SlideRails','y',rail);this.glb.translate('Carriage','y',off-rail);this.glb.translate('SideShift','x',p.shift);this.glb.rotate('MastTilt','x',-p.tilt);
  for(const w of this.glb.wheels){if(w.steer)this.glb.rotate(w.steer.name,'y',w.rear?p.steer*F25.maxSteer:0);this.glb.rotate(w.wheel.name,'x',p.roll*(w.rear?1.11:1));}
  this.controls?.sync(p,input,dt);this.seatedActor?.sync(p,dt);
  this.beacon+=dt;const b=this.glb.node('Beacon9');if(b)b.rotation.y=this.beacon*6;
 }
 /** Custom external cameras also restore the actual seated operator. */
 setOperatorVisible(visible:boolean){if(this.seatedActor){this.seatedActor.root.visible=this.seated&&visible;if(visible)this.seatedActor.setFirstPerson(false);}else if(this.operator)this.operator.actors[0].root.visible=this.seated&&visible;}
 /** The player sees their own hands on the knob and the levers. */
 get handsVisible(){return !!this.seatedActor?.handsVisible;}
 get operatorVisible(){return this.seatedActor?.bodyVisible??this.operator?.actors[0].root.visible??false;}
 /** `carry` eases 0 to 1 after a pickup, so no view ever jumps while driving. */
 /** The driver leans to one side to see past the load: 1 left, -1 right, 0 sat back. */
 leanDriver(to:number){this.seatedActor?.leanTo(to);}
 view(view:ForkView,p:ForkPose,look:{yaw:number;pitch:number;zoom:number},carry=0,far=1,/** 0 looking forwards, 1 looking back over the tail; see ReverseView */back=0,/** which side of a tall load the head is out of, how wide that load is, and a look to one side */out:Out=RIGHT){
  const v=this.flatView(view,p,look,carry,far,back,out),l=this.lie??{y:0,pitch:0,roll:0};if(!l.y&&!l.pitch&&!l.roll)return v;
  // Seated or bolted to the carriage: the view leans with the machine. From
  // outside only the height follows, so the lean itself can be seen.
  const place=new T.Vector3(p.x,l.y,p.z);
  if(view==='cab'||view==='forks'){const turn=new T.Quaternion().setFromEuler(new T.Euler(-l.pitch,p.heading,l.roll,'YXZ')).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,-p.heading,0)));for(const q of [v.eye,v.target]){q.x-=p.x;q.z-=p.z;q.applyQuaternion(turn).add(place);}}
  else for(const q of [v.eye,v.target])q.y+=l.y;
  return v;
 }
 private flatView(view:ForkView,p:ForkPose,look:{yaw:number;pitch:number;zoom:number},load:number,far:number,behind:number,out:Out){
  // Changing sides they come in behind the wheel first, then go out again.
  const carry=view==='cab'?load*Math.abs(out.lean):load,across=out.lean>0?-1:1,wider=Math.max(0,out.half-RIGHT.half);
  const f=new T.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)),side=new T.Vector3(f.z,0,-f.x),base=new T.Vector3(p.x,0,p.z),up=new T.Vector3(0,1,0);
  if(this.seatedActor){this.seatedActor.root.visible=this.seated;this.seatedActor.setFirstPerson(view==='cab'&&(carry<.4||behind>.35));}
  else if(this.operator)this.operator.actors[0].root.visible=this.seated&&view!=='cab';
  // side + is the machine's left, so - is its right.
  const at=(ahead:number,left:number,y:number)=>base.clone().addScaledVector(f,ahead).addScaledVector(side,left).setY(y);
  if(view==='cab'){
   // Empty: in the seat, at every fork height. Only the look goes up with the
   // forks, so the tips stay in the picture; the head never follows them.
   // Loaded: leaning out to the right beside the mast, so its steel drops out of
   // the picture: the whole load on one side, the way ahead on the other. An
   // upright screen is narrow, so there it sits further back. The load going up
   // does not take the driver up with it: past a tall one they reverse, or have a banksman.
   const turn=(v:T.Vector3,more=0)=>v.sub(base).applyAxisAngle(up,look.yaw+more).add(base),reach=this.seated&&this.seatedActor&&far>1?this.seatedActor.reachingOut:0,rise=Math.min(.5,Math.max(0,p.fork-.4)*.5),follow=Math.max(0,p.fork-.25)*.6;
   const eye=at(SEAT_EYE.ahead,far>1?-.045-.13*reach:0,SEAT_EYE.y),target=at(3,0,.7+rise-look.pitch*2);
   const [ea,el,ey,ta,tl,ty,fov]=far>1?[.35,-1.6,1.85,3.2,-.86,.62,76]:[1,-1.8,1.8,3.2,-.9,.6,65];
   const baseFov=74+11*reach;
   const seen={eye:eye.lerp(at(ea,(el-wider)*across,ey),carry),target:turn(target.lerp(at(ta,(tl+follow*.05-wider)*across,ty+follow-look.pitch*2),carry),out.glance),fov:baseFov+(fov-baseFov)*carry};if(!behind)return seen;
   // Going backwards: round in the seat and out past the counterweight. The head
   // comes in first, then turns by the clear side, so the view never cuts through a post.
   const seat=at(-.5,-.1,1.93),turnBy=Math.PI*behind,way=seen.target.clone().sub(seen.eye),flat=Math.hypot(way.x,way.z),yaw0=Math.atan2(way.x,way.z)-p.heading-look.yaw,yaw=p.heading+look.yaw+Math.atan2(Math.sin(yaw0),Math.cos(yaw0))*(1-behind)-turnBy,dip=way.y/Math.max(.2,flat)*(1-behind)+(-.23-look.pitch*.5)*behind;
   seen.eye.lerp(seat,Math.min(1,behind*1.6));seen.target.set(seen.eye.x+Math.sin(yaw)*4,seen.eye.y+dip*4,seen.eye.z+Math.cos(yaw)*4);seen.fov+=(74-seen.fov)*behind;return seen;
  }
  if(view==='forks'){
   // A camera fixed to the right of the carriage: tines, channels and the way
   // ahead stay in one frame. It never moves on its own. Once the tines are home
   // they are hidden inside the channels, so it stands lower and further out:
   // carriage hard against the channel mouths, the whole load and the way ahead.
   // An upright screen is narrow, so there it stands further back with a wider lens.
   const a=mastPoint(p.tilt,p.fork+1.3,.78),b=mastPoint(p.tilt,p.fork+.04,(this.forkTip??F25.tip)-.01);
   const up=p.fork-.31,[ea,el,ey,ta,tl,ty]=far>1?[-.9,-2.7,1.4,3.1,-.48,.45]:[.35,-2.95,1.25,2.9,-.5,.62];
   return {eye:at(a.z,-1.66+p.shift,a.y).lerp(at(ea,el+p.shift,ey+up),carry),target:at(b.z,(far>1?-.55:-.05)+p.shift,b.y).lerp(at(ta,tl+p.shift,ty+up),carry),fov:far>1?62+12*carry:62};
  }
  if(view==='top')return {eye:base.clone().addScaledVector(f,-1.2).setY(13*look.zoom),target:base.clone().addScaledVector(f,1.6),fov:46};
  // A shoulder offset keeps the forks and the load in sight past the cab.
  // Going backwards it swings round by the machine's left to look out over the
  // load and the roof, high enough to see the ground the tail is coming to.
  const back=f.clone().multiplyScalar(-(6+.9*behind)*look.zoom*far).applyAxisAngle(up,look.yaw-.42-(Math.PI-.62)*behind);
  return {eye:base.clone().add(back).setY((3.9+1.5*behind+look.pitch*4)*look.zoom*far),target:base.clone().addScaledVector(f,(1.7-4.6*behind)*Math.cos(look.yaw)).setY((.75+p.fork*.45)*(1-behind*.5)),fov:50};
 }
 /** Pitch of the engine recording, so two machines working together can be told apart. */
 get note(){return this.engine.note;}
 set note(n:number){this.engine.note=n;}
 start(){this.engine.start();}
 sound(dt:number,p:ForkPose,input:ForkInput){
  if(!this.engine.running)return;this.engine.drive(dt,p.speed,F25.forward,input.lift>0);
  // Follows the forks, not the lever: silent when they are at either stop.
  const rate=dt>0?(p.fork-this.last)/dt:0,trimming=!!(input.tilt||input.shift)&&(p.tilt!==this.trim.tilt||p.shift!==this.trim.shift),dir=input.lift&&Math.abs(rate)>.012?Math.sign(rate):trimming?2:0;this.last=p.fork;this.trim={tilt:p.tilt,shift:p.shift};
  this.engine.hydraulics(dir?dir===2?.84:dir>0?1:.8:null,this.dir<0&&p.fork<=F25.minTop+.01?'machine.lift_stop':'machine.hydraulic_release');this.dir=dir;
 }
 horn(){this.engine.horn();}
 stop(sound=true){this.engine.stop(sound);this.dir=0;}
 operatorState(){return this.seatedActor?.snapshot()??null;}
 dispose(){this.stop(false);this.operator?.dispose();this.seatedActor?.dispose();for(const g of this.spread)g.dispose();this.glb.dispose();this.root.removeFromParent();}
}
