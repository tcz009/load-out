import {LookBack} from '../plant/look-back';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {wrists,type CrewActor} from '../barrier/section-carry';
import {STRIDE,walkPhase} from '../barrier/mojo-motion';
import {PLANT_NATIVE_ASSETS,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {PlatformSounds} from '../plant/platform-sounds';
import {rollingWheels} from '../site-service/rolling-wheels';
import {takeHold,type Hold} from '../hoists/truss-cast';
import type {CrewSkin} from '../render/crew-skin';
import {LIFT,WORKER,type LiftInput,type LiftPose} from './scissor-motion';
/** The supplied scissor lift, able to move: the wheels roll and steer, the arms
 * keep one length and fold on their pins, and the platform rides on top. */
const WHEELS={rear:{z:-.73,r:.21,x:[.405,.575]},front:{z:.73,r:.21,x:[.405,.575]}} as const;
const STAGES=4,ARM=1.86,BACK=-.93,BASE=.6,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
/** Where the driver stands to reach the control box on the front rail. GUESS: they ride on the platform. */
const DRIVER={x:.3,z:.44},BOX=V(.35,.93,.78);
/** The levers for real hands, as in Truss and Hoists; and how fast somebody crosses the platform. */
const LEVERS=V(.35,1.05,.80),STICK={r:.013,low:.985,long:.12} as const,push=LEVERS.y-STICK.low,STROLL=.8,BESIDE=.6;
export class ScissorRig{
 readonly root=new T.Group();/** everything that goes up */readonly platform=new T.Group();
 /** the two levers on the box: steer and drive */private sticks:T.Mesh[]=[];private wheels:T.Group[]=[];private arms:T.InstancedMesh;private pins:T.InstancedMesh;private shadow:T.Mesh;private feet=V(DRIVER.x,0,DRIVER.z);private readonly stand={x:DRIVER.x as number,z:DRIVER.z as number,yaw:0};private still=9;private back=new LookBack();private step=0;private work=0;private grip=0;
 /** The approved 3D person on the platform, when the job has one; and where they stand on it at the lamp with their hands on it, right one first, in the world. */
 skin:CrewSkin|null=null;lampWork:{x:number;z:number;yaw:number;lean:number;holds:[Hold,Hold]}|null=null;
 private noise=new PlatformSounds(LIFT);private sway=0;
 private constructor(private model:T.Group,/** null when the job puts its own person on the platform */readonly person:CrewActor|null){
  this.root.add(model,this.platform);const up:T.Mesh[]=[];const bars:{dark?:T.Material;metal?:T.Material}={};model.updateMatrixWorld(true);
  model.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;o.castShadow=o.receiveShadow=true;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox!;if(b.min.y>1.14){up.push(o);return;}
   if(b.max.y>.6&&b.min.y<.6){const p=o.geometry.getAttribute('position'),n=o.geometry.index,keep:number[]=[];for(let i=0;i<(n?.count??p.count);i+=3){const t=[0,1,2].map(k=>n?n.getX(i+k):i+k);if(t.reduce((s,k)=>s+p.getY(k),0)/3<.55)keep.push(...t);}if(b.max.y>1.15)bars.dark=o.material;else bars.metal=o.material;o.geometry.setIndex(keep);o.geometry.computeBoundingSphere();}});
  const {dark,metal}=bars;if(up.length!==2||!dark||!metal)throw Error('Scissor lift platform or arms not found in the approved model');
  for(const m of up){m.removeFromParent();m.position.y=-LIFT.down;this.platform.add(m);}
  this.wheels=rollingWheels(model,WHEELS);for(const w of this.wheels)w.rotation.order='YXZ';
  this.arms=new T.InstancedMesh(new T.BoxGeometry(.05,.1,1),dark,STAGES*4);this.pins=new T.InstancedMesh(new T.CylinderGeometry(.032,.032,.8,10).rotateZ(Math.PI/2),metal,STAGES*3+2);
  for(const m of [this.arms,this.pins]){m.castShadow=true;m.frustumCulled=false;this.root.add(m);}
  this.shadow=new T.Mesh(new T.PlaneGeometry(1.5,2.5),new T.MeshBasicMaterial({color:0x0b0f14,transparent:true,opacity:.34,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=.012;this.root.add(this.shadow);
  for(const m of [-1,1]){const s=new T.Mesh(new T.CapsuleGeometry(STICK.r,STICK.long,3,10).translate(0,STICK.long/2,0),dark);s.position.set(LEVERS.x+m*.085,STICK.low,LEVERS.z);s.castShadow=true;this.sticks.push(s);this.platform.add(s);}
  if(person)this.platform.add(person.root);
 }
 static async create(person:CrewActor|null){return new ScissorRig(await loadPlantArt(PLANT_NATIVE_ASSETS.scissor),person);}
 private fold(floor:number){
  const h=(floor-.05-BASE)/STAGES,run=Math.sqrt(ARM*ARM-h*h),tip=BACK+run,a=Math.atan2(h,run),m=new T.Matrix4(),q=new T.Quaternion(),s=V(1,1,ARM),x=V(1,0,0);let i=0,k=0;
  for(let n=0;n<STAGES;n++){const y=BASE+h*(n+.5),z=(BACK+tip)/2;for(const side of [-1,1])for(const lean of [-1,1]){q.setFromAxisAngle(x,lean*a);m.compose(V(side*(lean>0?.36:.3),y,z),q,s);this.arms.setMatrixAt(i++,m);}q.identity();m.compose(V(0,y,z),q,V(1,1,1));this.pins.setMatrixAt(k++,m);}
  for(let n=0;n<=STAGES;n++)for(const z of [BACK,tip]){m.compose(V(0,BASE+h*n,z),q,V(.92,1,1));this.pins.setMatrixAt(k++,m);}
  this.arms.instanceMatrix.needsUpdate=this.pins.instanceMatrix.needsUpdate=true;
 }
 /** `lamp` is the back of the lamp in the world while hands are on it, `hold` how firmly. */
 sync(dt:number,p:LiftPose,input:LiftInput,lamp:{at:T.Vector3;yaw:number}|null,time:number,reduced:boolean){
  const r=this.root;r.position.set(p.x,0,p.z);r.rotation.y=p.heading;this.fold(p.floor);
  const spin=p.roll/WHEELS.front.r,back=spin*.8;this.wheels.forEach((w,i)=>{w.rotation.set(i<2?back:spin,i<2?0:-p.steer*.55,0,'YXZ');});
  const high=(p.floor-LIFT.down)/(LIFT.top-LIFT.down);this.sway+=((reduced?0:high*(.35+Math.min(1,Math.abs(p.rise)*2)))-this.sway)*Math.min(1,dt*3);
  this.platform.position.set(Math.sin(time*1.3)*.008*this.sway,p.floor,Math.sin(time*.9+1)*.01*this.sway);
  this.sticks[0].rotation.set(0,0,Math.atan2(input.steer*.02,push));this.sticks[1].rotation.set(Math.atan2(input.throttle*.02,push),0,0);
  // Feet move across the platform in small steps; hands go to the levers or to the lamp.
  const up=p.floor>LIFT.down+.12;this.work+=((up?1:0)-this.work)*Math.min(1,dt*3.2);const w=smooth(this.work),x=DRIVER.x+(WORKER.x-DRIVER.x)*w,z=DRIVER.z+(WORKER.z-DRIVER.z)*w,go=Math.hypot(x-this.feet.x,z-this.feet.z);this.step+=walkPhase(go);this.feet.set(x,0,z);
  const a=this.person;if(!a)return;a.root.position.copy(this.feet);this.grip+=((lamp?1:0)-this.grip)*Math.min(1,dt*5);const moving=go>dt*.08;
  const levers=[V(BOX.x+.09,BOX.y+.02,BOX.z+input.throttle*.02),V(BOX.x-.09+input.steer*-.02,BOX.y+.02,BOX.z)];
  let hands=levers,yaw=0,reach=1-w;
  if(this.grip>.02&&lamp){r.updateMatrixWorld(true);const c=this.platform.worldToLocal(lamp.at.clone()),turn=lamp.yaw-p.heading,side=V(Math.cos(turn),0,-Math.sin(turn)).multiplyScalar(.15);hands=[c.clone().add(side),c.clone().sub(side)];yaw=turn*.55;reach=Math.max(reach,this.grip);}
  else if(up)hands=[V(BOX.x+.09,BOX.y,BOX.z),V(BOX.x-.09,BOX.y,BOX.z)];
  a.root.rotation.y+=(yaw-a.root.rotation.y)*Math.min(1,dt*6);
  if(this.skin){this.real(this.skin,a,dt,p,input);return;}
  a.pose(this.step,moving,0,smooth(reach),.95,{gait:{x:0,z:STRIDE*.4},hands:wrists(a,hands)});
 }
 /** At the control box, or over at the lamp. They walk between the two, and a hand only takes hold once the feet are there. */
 private real(s:CrewSkin,a:CrewActor,dt:number,p:LiftPose,input:LiftInput){
  const w=this.lampWork;this.back.step(dt,p.speed,input.throttle,!w);const to=w??{...DRIVER,yaw:this.back.yaw},f=this.stand;s.watch=this.back.from(a.root.position,p.heading+f.yaw);
  // Round the control box, not through it: across the platform behind it, then up to the rail.
  const round=Math.max(f.z,to.z)>BESIDE+.001&&Math.abs(to.x-f.x)>.03,via=round?f.z>BESIDE+.001?{x:f.x,z:DRIVER.z}:{x:to.x,z:Math.min(to.z,BESIDE)}:to,dx=via.x-f.x,dz=via.z-f.z,far=Math.hypot(dx,dz),go=Math.min(far,dt*STROLL),near=!round&&far-go<.03;if(far>1e-6){f.x+=dx/far*go;f.z+=dz/far*go;}
  let by=to.yaw-f.yaw;by=Math.atan2(Math.sin(by),Math.cos(by));f.yaw+=Math.max(-dt*2.6,Math.min(dt*2.6,by));this.step+=walkPhase(go);
  // A real body plants its own feet in the world, so it stands beside the lift in the scene and is carried from here.
  if(this.root.parent&&a.root.parent!==this.root.parent)this.root.parent.add(a.root);this.root.updateMatrixWorld(true);this.platform.localToWorld(a.root.position.set(f.x,0,f.z));a.root.rotation.y=p.heading+f.yaw;a.root.updateWorldMatrix(true,false);
  this.still=go>dt*.08?0:this.still+dt;
  const lever=(m:number,x:number,z:number):Hold=>({pose:'Grip_Handle',hold:'lever',at:this.platform.localToWorld(V(LEVERS.x+m*.085+x,LEVERS.y,LEVERS.z+z)),/* the fist leans with it */thumb:V(x,push,z).transformDirection(this.platform.matrixWorld),from:V(0,.15,-1).transformDirection(this.platform.matrixWorld)});
  const on:readonly [Hold,Hold]|null=!near?null:w?w.holds:[lever(-1,-input.steer*.02,0),lever(1,0,input.throttle*.02)];/* a last step brings the boots together before the machine carries them */s.riding=Math.abs(p.speed)>.02||this.still>.6;takeHold(s,on,dt);
  a.pose(this.step,go>dt*.08,0,on?1:0,1,{gait:{x:0,z:STRIDE*.4},lean:w?w.lean:.04,...on?{hands:(['R','L'] as const).map(k=>{const h=s.grips[k];return h.at.clone().addScaledVector(h.fingers??V(0,0,0),-.11);})}:{}});
 }
 sound(audio:AudioEngine,dt:number,p:LiftPose){this.noise.sync(audio,dt,p);}
 quiet(){this.noise.quiet();}
 dispose(){this.quiet();this.person?.root.removeFromParent();this.arms.dispose();this.pins.dispose();disposePlantTree(this.root);disposePlantTree(this.model);}
}
