import * as T from 'three';
import {createNestedPedBundle,flattenPedSource,layoutPedBundle,directPedForkAttachment,GROUND_Y,INVERT_Y,type PedBundleView} from './ped-bundle-layout.mjs';
import type {FleetGlb} from '../render/fleet-glb';
import {makeMojoCrew} from './mojo-crew-actor';
import {CrewForkDriver} from '../plant/f25-seated-operator';
import type {CrewTemplate} from '../render/crew-skin';
import type {AudioEngine} from '../game/audio';
import type {PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';

const READY_Z=4.35,FORK_PARK_Z=-3.85;
/** Where the pack lands. The queue jobs need the room beside it for their second line. */
export const pedBay=(level:number)=>new T.Vector3(level>1?-4.05:-3.4,0,2.8);
const CENTRE=(INVERT_Y-GROUND_Y)/2,UP=new T.Vector3(0,1,0);
const eased=(n:number)=>n*n*(3-2*n);
export type DirectPedPhase='delivery-ready'|'delivery-approach'|'delivery-lower'|'delivery-withdraw'|'release-ready'|'release'|'work'|'extract'|'repack'|'strap-ready'|'strap'|'collect-ready'|'collect-spotter'|'collect-approach'|'collect-lift'|'collect-withdraw'|'complete';
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
type Micro={index:number,reverse:boolean,leg:number,t:number,fromYaw:number};
const fast=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Small fictional game delivery/staging loop. One F25 and one solo PED worker
 * acting as the delivery spotter before carrying. Existing vehicle/stock art
 * and original exact counted panel identities; no real-site instructions. */
export class PedDirectStockScene{
 readonly panels:T.Group[]=[];readonly ids:string[];
 readonly pack:PedBundleView;/** The rigger is at the wheel: Terry is the one on foot. The plain figure is only there when the rigger's 3D body could not be had. */private readonly driver:CrewForkDriver|null;private readonly plain:ReturnType<typeof makeMojoCrew>|null;
 readonly bank=new T.Vector3(-1.63,0,.83);
 readonly crewRest:T.Vector3;
 private readonly D:number;private readonly attachOffset:readonly [number,number,number];private readonly dropZ:number;private readonly dropLift:number;
 /** True once the get-out has begun: only then is a full stack strapped up again. */
 closing=false;
 phase:DirectPedPhase='delivery-ready';
 readonly onRack=new Set<number>();
 private micro:Micro|null=null;private t=0;private movement=0;
 private source:ReturnType<typeof flattenPedSource>;
 private loop:ReturnType<AudioEngine['startYardLoop']>|null=null;
 private strapRoll:T.Group;
 private oldGripError=0;private pathSteps=0;private reparentError=0;private maxVehicleStep=0;
 private readonly layout:ReturnType<typeof layoutPedBundle>;
 private readonly socket:T.Object3D;
 constructor(private scene:T.Scene,canonical:T.Object3D,private fork:FleetGlb,private audio:AudioEngine,count=4,readonly bay=pedBay(1),rigger:CrewTemplate|null=null){
  const D=this.D=count;this.layout=layoutPedBundle(D);this.attachOffset=directPedForkAttachment(D).offset as [number,number,number];this.dropZ=bay.z-(2.072+this.attachOffset[2]);this.dropLift=-.175-this.attachOffset[1];this.crewRest=new T.Vector3(bay.x,0,5.03);
  this.ids=Array.from({length:D},(_,i)=>'ped-slot-'+(D-i)); // stack order: outermost is first game drawing slot
  this.source=flattenPedSource(canonical);
  this.pack=createNestedPedBundle(canonical,this.ids,{strapped:true});
  for(let i=0;i<D;i++){
   const p=new T.Group(),m=new T.Mesh(this.source.geometry,this.source.material);m.position.y=-GROUND_Y;m.castShadow=true;m.receiveShadow=true;p.add(m);p.name=this.ids[i];p.userData.stockId=this.ids[i];this.panels.push(p);scene.add(p);
  }
  this.socket=fork.node('ForkSocket')??(()=>{throw new Error('Canonical F25 has no ForkSocket')})();
  fork.setShadows(true,true);scene.add(fork.root);
  // The truck itself stays the canonical one; its own wheel and levers move.
  this.driver=rigger?new CrewForkDriver('rigger',rigger,fork.node('F25')):null;this.plain=this.driver?null:makeMojoCrew('crew',1);const d=this.plain?.actors[0];if(d){d.root.scale.setScalar(.70);d.root.position.set(0,.64,-.44);d.pose(0,false,1,.85,.96);fork.root.add(d.root);}
  const strap=new T.Group();strap.name='Released orange stock strap';const orange=new T.MeshStandardMaterial({color:0xf78a19,roughness:.8});
  const ring=new T.Mesh(new T.TorusGeometry(.082,.012,8,24),orange);ring.rotation.x=Math.PI/2;ring.position.y=.023;strap.add(ring);
  const zinc=new T.Mesh(new T.BoxGeometry(.048,.021,.035),new T.MeshStandardMaterial({color:0x656c70,metalness:.5,roughness:.45}));zinc.position.set(.062,.025,0);strap.add(zinc);strap.position.set(bay.x+1.33,.03,bay.z+.12);scene.add(strap);this.strapRoll=strap;
  this.reset();
 }
 get activePanel(){return this.micro?this.panels[this.micro.index]:undefined;}
 get busy(){return !['delivery-ready','release-ready','work','strap-ready','collect-ready','complete'].includes(this.phase);}
 /** Whoever is at the wheel, every frame, moving or not. */
 drives(dt:number){const p=this.fork.root,n=this.fork.node('Carriage')!;this.driver?.follow({x:p.position.x,z:p.position.z,heading:p.rotation.y,fork:n.position.y},dt);}
 get driverName(){return this.driver?.who??'plain';}
 get remaining(){return this.onRack.size;}
 get strapped(){return this.pack.strapped;}
 get location(){return this.pack.root.getWorldPosition(new T.Vector3());}
 get forkLocation(){return this.fork.root.position;}
 get gripError(){return this.oldGripError;}
 get steps(){return this.pathSteps;}
 get attachError(){return this.reparentError;}
 get vehicleStep(){return this.maxVehicleStep;}
 get visibleInstances(){return this.pack.mesh.visible?this.pack.mesh.count:0;}
 get visibleIndividuals(){return this.panels.filter(p=>p.visible).length;}
 getFocus(){if(this.phase.startsWith('delivery')||this.phase.startsWith('collect'))return this.fork.root.position.clone().lerp(this.location,.55);if(this.micro)return this.panels[this.micro.index].position.clone();return this.bay.clone();}
 packedPose(i:number){const p=this.layout[i];return {x:this.bay.x+p.position[0],z:this.bay.z+p.position[2],y:i%2?INVERT_Y-GROUND_Y:0,a:i%2?Math.PI:0};}
 readyPosition(i:number){return new T.Vector3(this.packedPose(i).x,0,READY_Z);}
 private posePacked(i:number){const p=this.panels[i],k=this.packedPose(i);p.position.set(k.x,k.y,k.z);p.rotation.set(k.a,0,0);}
 private attachPack(){this.socket.add(this.pack.root);this.pack.root.position.set(...this.attachOffset);this.pack.root.rotation.set(0,0,0);}
 private exactReparent(to:T.Object3D){const world=this.pack.root.getWorldPosition(new T.Vector3());to.attach(this.pack.root);const next=this.pack.root.getWorldPosition(new T.Vector3());this.reparentError=Math.max(this.reparentError,world.distanceTo(next));}
 reset(){
  this.stopLoop();this.phase='delivery-ready';this.closing=false;this.t=0;this.movement=0;this.micro=null;this.pathSteps=0;this.oldGripError=0;this.reparentError=0;this.maxVehicleStep=0;
  this.onRack.clear();for(let i=0;i<this.D;i++){this.onRack.add(i);this.posePacked(i);this.panels[i].visible=false;}
  this.pack.setStrapped(false);this.pack.setStock(this.ids);this.pack.setStrapped(true);this.pack.root.visible=true;this.strapRoll.visible=false;
  this.fork.root.position.set(this.bay.x,0,FORK_PARK_Z);this.fork.root.rotation.y=0;this.fork.translate('Carriage','y',.24);this.attachPack();
 }
 private motor(reverse=false){this.stopLoop();this.loop=this.audio.startYardLoop('machine.diesel_pull',{volume:.30,fadeIn:.12});if(reverse)void this.audio.playYard('machine.reverse_beep',{volume:.2});}
 private stopLoop(){this.loop?.stop(.12);this.loop=null;}
 startDelivery(){if(this.phase!=='delivery-ready')return false;this.phase='delivery-approach';this.motor();return true;}
 startRelease(){if(this.phase!=='release-ready')return false;this.phase='release';this.t=0;return true;}
 startStrap(){if(this.phase!=='strap-ready'||this.onRack.size!==this.D)return false;this.phase='strap';this.t=0;return true;}
 startCollect(){if(this.phase!=='collect-ready'||!this.pack.strapped)return false;this.phase='collect-spotter';return true;}
 /** One existing stock identity moves continuously out of the nested pack. */
 startExtract(i:number){if(this.phase!=='work'||this.pack.strapped||!this.onRack.has(i)||i!==Math.max(...this.onRack))return false;this.phase='extract';this.micro={index:i,reverse:false,leg:0,t:0,fromYaw:0};return true;}
 startRepack(i:number){if(this.phase!=='work'||this.onRack.has(i)||i!==(this.onRack.size?Math.max(...this.onRack)+1:0))return false;this.phase='repack';this.micro={index:i,reverse:true,leg:0,t:0,fromYaw:this.panels[i].rotation.y};return true;}
 /** Player selection remains separate from the physical handover. No replacement
  * IDs or resetting the positions of remaining nested panels. */
 markInPlay(i:number){this.onRack.delete(i);}
 private drive(to:number,dt:number){
  const old=this.fork.root.position.z,rate=fast()?80:1.7,d=Math.sign(to-old)*Math.min(Math.abs(to-old),rate*dt);this.fork.root.position.z+=d;this.maxVehicleStep=Math.max(this.maxVehicleStep,Math.abs(d));this.movement+=d/.34;
  for(const w of this.fork.wheels)this.fork.rotate(w.wheel.name,'x',this.movement);
  this.plain?.actors[0].pose(this.movement,false,1,.85,.96);this.pathSteps++;return Math.abs(this.fork.root.position.z-to)<1e-6;
 }
 private lift(to:number,dt:number){const n=this.fork.node('Carriage')!,base=this.fork.restPositions.get('Carriage')!.y,old=n.position.y-base;const next=old+T.MathUtils.clamp(to-old,-dt*(fast()?25:.44),dt*(fast()?25:.44));this.fork.translate('Carriage','y',next);return Math.abs(to-next)<1e-6;}
 /** Before the assisted collector approaches, the same solo worker returns
  * to the previously used game banking point via shared pedestrian navigation. */
 updateCollectSpotter(actor:Actor,people:PedestrianActors,solids:readonly PedestrianSolid[],dt:number){
  if(this.phase!=='collect-spotter')return false;
  if(this.crewMove(actor,this.bank,people,solids,dt,Math.PI)){this.phase='collect-approach';this.motor();}
  return true;
 }
 updateVehicle(dt:number):boolean{
  if(this.phase==='delivery-approach'){if(this.drive(this.dropZ,dt)){this.stopLoop();this.phase='delivery-lower';void this.audio.playYard('machine.mast_up',{volume:.3});}return true;}
  if(this.phase==='delivery-lower'){if(this.lift(this.dropLift,dt)){this.exactReparent(this.scene);this.phase='delivery-withdraw';this.motor(true);void this.audio.playYard('machine.forks_out',{volume:.55});}return true;}
  if(this.phase==='delivery-withdraw'){if(this.lift(0,dt)&&this.drive(FORK_PARK_Z,dt)){this.stopLoop();this.phase='release-ready';}return true;}
  if(this.phase==='collect-approach'){if(this.drive(this.dropZ,dt)){this.stopLoop();this.phase='collect-lift';this.t=0;}return true;}
  if(this.phase==='collect-lift'){
   if(this.t===0&&this.lift(this.dropLift,dt)){const pre=this.pack.root.getWorldPosition(new T.Vector3());this.exactReparent(this.socket);this.reparentError=Math.max(this.reparentError,pre.distanceTo(this.pack.root.getWorldPosition(new T.Vector3())));this.t=1;void this.audio.playYard('machine.forks_in',{volume:.55});}
   if(this.t===1&&this.lift(.24,dt)){this.phase='collect-withdraw';this.motor(true);}return true;
  }
  if(this.phase==='collect-withdraw'){if(this.drive(FORK_PARK_Z,dt)){this.stopLoop();this.phase='complete';}return true;}
  return false;
 }
 /** Current actual stock frame footprints; the tagged stillage path is not used. */
 stockSolids(skip?:T.Group):PedestrianSolid[]{
  const out:PedestrianSolid[]=[];
  for(const i of this.onRack){const panel=this.panels[i];if(panel===skip)continue;const k=this.packedPose(i);out.push({id:'ped-stock-'+i,x:k.x,z:k.z,halfX:1.143,halfZ:.038});for(const side of [-1,1])out.push({id:'ped-stock-foot-'+i+'-'+side,x:k.x+side*.80,z:k.z,halfX:.052,halfZ:.235});}
  // A stationary machine remains a hard object, never an invisible blocker at the bay.
  out.push({id:'direct-ped-f25',x:this.fork.root.position.x,z:this.fork.root.position.z+.32,halfX:.72,halfZ:1.50});
  return out;
 }
 private crewMove(actor:Actor,goal:T.Vector3,people:PedestrianActors,solids:readonly PedestrianSolid[],dt:number,facing:number,grip?:T.Vector3,gripAxis?:T.Vector3){
  const old=actor.root.position.clone(),ok=people.move(actor.root,goal,solids,dt*(fast()?160:4.8));actor.root.rotation.y=facing;
  if(grip){actor.root.updateMatrixWorld(true);const a=actor.root.worldToLocal(grip.clone().addScaledVector(gripAxis??new T.Vector3(1,0,0),-.14)),b=actor.root.worldToLocal(grip.clone().addScaledVector(gripAxis??new T.Vector3(1,0,0),.14));actor.pose(this.pathSteps*.4,old.distanceToSquared(actor.root.position)>.00001&&!fast(),.08,1,.65,{hands:[b,a]});actor.root.updateMatrixWorld(true);const measured=actor.hands[0].getWorldPosition(new T.Vector3()).add(actor.hands[1].getWorldPosition(new T.Vector3())).multiplyScalar(.5);this.oldGripError=Math.max(this.oldGripError,measured.distanceTo(grip));}
  else actor.pose(this.pathSteps*.4,old.distanceToSquared(actor.root.position)>.00001&&!fast(),0,0);
  this.pathSteps++;return ok&&actor.root.position.distanceTo(goal)<.08;
 }
 updateStrap(actor:Actor,people:PedestrianActors,solids:readonly PedestrianSolid[],dt:number){
  if(this.phase!=='release'&&this.phase!=='strap')return false;
  const release=this.pack.root.getObjectByName('Anchor_StrapRelease');const hand=release?.getWorldPosition(new T.Vector3())??new T.Vector3(this.bay.x+.075,.71,this.bay.z+.165);const goal=new T.Vector3(hand.x,0,hand.z+.53);
  if(this.t===0){if(!this.crewMove(actor,goal,people,solids,dt,Math.PI,undefined))return true;this.t=.0001;}
  this.t+=dt;this.crewMove(actor,goal,people,solids,dt,Math.PI,hand);
  const mesh=this.pack.root.getObjectByName('Ratchet_WindingGrip');if(mesh)mesh.rotation.x=eased(Math.min(1,this.t/(fast()?.03:.38)))*.45;
  if(this.t>=(fast()?.06:.68)){
   if(this.phase==='release'){
    this.pack.setStrapped(false);this.pack.mesh.visible=false;for(let i=0;i<this.D;i++){this.posePacked(i);this.panels[i].visible=true;}this.strapRoll.visible=true;this.phase='work';
   }else{
    this.pack.setStrapped(true);this.pack.mesh.visible=true;for(const p of this.panels)p.visible=false;this.strapRoll.visible=false;this.phase='collect-ready';
   }
   this.t=0;void this.audio.playYard('kit.ratchet',{volume:.55});
  }
  return true;
 }
 private poseAroundCentre(i:number,z:number,a:number,extraY:number,yaw=0){
  const p=this.panels[i],x=this.packedPose(i).x;p.rotation.set(a,yaw,0,'YXZ');p.position.set(x,CENTRE+extraY,z);const centre=new T.Vector3(0,CENTRE,0).applyEuler(p.rotation);p.position.sub(centre);
 }
 private holdForPanel(panel:T.Group,centreZ:number,angle:number){
  // Middle original frame is accessible from the near face; keep avatar's
  // disc behind its swept centre-plane while the panel turns.
  const reachZ=.46+Math.abs(Math.sin(angle))*.42;
  const yaw=panel.rotation.y,forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),axis=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const goal=new T.Vector3(panel.position.x,0,centreZ).addScaledVector(forward,reachZ);
  const gripLocal=new T.Vector3(0,CENTRE+.27*Math.sin(angle),.02);
  const grip=panel.localToWorld(gripLocal);return {goal,grip,facing:yaw+Math.PI,axis};
 }
 /** Native panel slides outward between its adjacent feet; only then rotates
  * at the clear handover point. Reverse follows exact same staged path.
  * The original world pose is preserved when switching from instance to mesh. */
 updateMicro(actor:Actor,people:PedestrianActors,solids:readonly PedestrianSolid[],dt:number):'extracted'|'repacked'|null{
  const m=this.micro;if(!m)return null;
  const k=this.packedPose(m.index),p=this.panels[m.index],fixed=m.index%2?Math.PI:0,ready=READY_Z;
  const speed=fast()?20:1,step=(seconds:number)=>Math.min(1,m.t+dt*speed/seconds);
  let z=m.reverse?ready:k.z,a=m.reverse?0:fixed,up=0,yaw=m.reverse?m.fromYaw:0,complete=false;
  if(m.leg===0){
   const hold=this.holdForPanel(p,m.reverse?ready:k.z,m.reverse?0:fixed);
   if(this.crewMove(actor,hold.goal,people,solids,dt,hold.facing)) {m.leg=1;m.t=0;}return null;
  }
  const q=step(m.leg===1?1.05:m.leg===3?.75:.48),u=eased(q);
  if(!m.reverse){
   if(m.leg===1){z=T.MathUtils.lerp(k.z,ready,u);a=fixed;}
   else if(m.leg===2){z=ready;a=fixed;up=.18*u;}
   else if(m.leg===3){z=ready;a=fixed*(1-u);up=.18;}
   else if(m.leg===4){z=ready;a=0;up=.18*(1-u);}
  }else{
   if(m.leg===1){z=ready;a=0;yaw=m.fromYaw*(1-u);}
   else if(m.leg===2){z=ready;a=0;yaw=0;up=.18*u;}
   else if(m.leg===3){z=ready;a=fixed*u;yaw=0;up=.18;}
   else if(m.leg===4){z=ready;a=fixed;yaw=0;up=.18*(1-u);}
   else if(m.leg===5){z=T.MathUtils.lerp(ready,k.z,u);a=fixed;yaw=0;}
  }
  // Crew and stock advance together at game speed. If the shared pedestrian
  // route is obstructed, hold the last physical pose rather than teleport.
  const oldPos=p.position.clone(),oldRot=p.rotation.clone();this.poseAroundCentre(m.index,z,a,up,yaw);p.updateWorldMatrix(true,true);const hold=this.holdForPanel(p,z,a);
  const arrived=this.crewMove(actor,hold.goal,people,solids,dt,hold.facing,hold.grip,hold.axis);const gap=actor.root.position.distanceTo(hold.goal);
  if(!arrived&&gap>.12){p.position.copy(oldPos);p.rotation.copy(oldRot);return null;}
  m.t=q;
  if(q===1){m.leg++;m.t=0;complete=m.reverse?m.leg>5:m.leg>4;}
  if(!complete)return null;
  this.micro=null;this.phase='work';
  if(m.reverse){this.posePacked(m.index);this.onRack.add(m.index);if(this.closing&&this.onRack.size===this.D)this.phase='strap-ready';return 'repacked';}
  p.position.copy(this.readyPosition(m.index));p.rotation.set(0,0,0);this.onRack.delete(m.index);return 'extracted';
 }
 dispose(){this.stopLoop();this.scene.remove(this.strapRoll);this.strapRoll.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});this.pack.dispose();this.pack.root.removeFromParent();for(const p of this.panels)this.scene.remove(p);this.source.geometry.dispose();this.source.material.dispose();this.driver?.dispose();this.plain?.dispose();this.fork.dispose();}
}
