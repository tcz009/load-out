import * as T from 'three';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {buildFlatbed} from '../forklift/forklift-rigs';
import {FLATBEDS} from '../forklift/forklift-data';
import {kitModel} from '../truss/kit-models';
import type {AudioEngine} from '../game/audio';
import type {ForkInput} from '../plant/forklift-motion';
import {BATCHES,type Batch,type ExteriorState} from './exterior-plan';
import {StationDrive,STATION,PED_CARGO,stockFor,bayFor,approachFor,stationSouth,type StationVehicle} from './station-drive';

type Loop=ReturnType<AudioEngine['startYardLoop']>;
/** One live rendering layer in the original fictional exterior scene. */
export class StationVisuals {
 readonly root=new T.Group();readonly camera=new T.PerspectiveCamera(60,1,.06,110);
 private yardPads=new Map<Batch,T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>>();
 private bayPads=new Map<Batch,T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>>();private approachStripe:T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>;
 private racks=new Map<Batch,T.Group>();private truck=buildFlatbed(FLATBEDS.dropside35);
 private tailboard:T.Object3D|null=null;private boardRest=new T.Quaternion();private boardDown=new T.Quaternion();
 private owned:T.Object3D[]=[];private sounds:Loop[]=[];private forkRunning=false;private truckRunning=false;
 private view:ForkView='chase';private previous:StationVehicle|null=null;private reverseView=false;private disposed=false;
 private constructor(private audio:AudioEngine,private forklift:ManualForklift){
  this.root.name='station-live-single-delivery';this.root.add(forklift.root,this.truck.root);
  const art=kitModel('pedestrian-barrier-stillage');if(!art)throw new Error('Native PED carrier unavailable');
  for(const b of BATCHES){const carrier=new T.Group(),copy=art.clone(true);const bb=new T.Box3().setFromObject(copy),centre=bb.getCenter(new T.Vector3());copy.position.sub(new T.Vector3(centre.x,bb.min.y,centre.z));carrier.add(copy);this.racks.set(b,carrier);this.root.add(carrier);}
  // Markings on the existing fictional board. A short game lane, no claim of
  // real geography. The same original F25 is visibly behind the native DS35.
  const south=stationSouth,north=16;
  this.addPad(STATION.truckX,(south+north)/2,14.5,north-south,0x66747c,0);
  for(const b of BATCHES){const stock=stockFor(b),bay=bayFor(b);
   this.yardPads.set(b,this.addPad(stock.x,stock.z,2.58,1.18,0x527e96));this.label(stock.x-2.25,stock.z,'YARD TAG '+b);
   this.bayPads.set(b,this.addPad(bay.x,bay.z,3.65,2.55,0x4c997c));this.label(bay.x+(bay.x>STATION.truckX?.95:-.95),bay.z,'ARENA BAY '+b);
  }
  this.approachStripe=this.addPad(STATION.truckX,0,3.5,.22,0xf6ce59,3);this.approachStripe.visible=false;
  this.addPad(STATION.truckX,STATION.yardZ,2.9,5.3,0x51788c);
  this.addPad(STATION.truckX,STATION.endZ,2.9,5.3,0x51788c);
  this.label(STATION.truckX-2.55,STATION.crossZ+5.1,'GAME CROSSING');
  for(let z=Math.ceil(south/3)*3;z<north;z+=3)for(const x of [STATION.truckX-1.9,STATION.truckX+1.9])this.addPad(x,z,.07,.55,0xd9d3aa,2);
 }
 static async create(audio:AudioEngine){
  let f:ManualForklift|null=null,r:StationVisuals|null=null;
  try{
   f=await ManualForklift.create(audio,PED_CARGO.tineAt,PED_CARGO.forkTip,'terry');
   r=new StationVisuals(audio,f);await r.truck.loadFleetModel();
   if(r.truck.fleet.status!=='glb'||r.truck.fleet.code!=='DS35'||!r.truck.fleetModel)throw new Error('Native DS35 unavailable');
   const glb=r.truck.fleetModel,tail=glb.node('Tailboard'),track=glb.animations.find(c=>c.name==='Operate')?.tracks.find(t=>t.name==='Tailboard.quaternion');
   if(!tail||!track||track.values.length<8)throw new Error('Native DS35 rear board articulation unavailable');
   r.tailboard=tail;r.boardRest.fromArray(track.values as unknown as number[],0);r.boardDown.fromArray(track.values as unknown as number[],4);
   void audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.mast_up','machine.reverse_beep','machine.engine_stop','machine.van_horn']);
   return r;
  }catch(e){if(r)r.destroy();else f?.dispose();throw e;}
 }
 private addPad(x:number,z:number,w:number,d:number,color:number,layer=1){const mesh=new T.Mesh(new T.BoxGeometry(w,.018,d),new T.MeshStandardMaterial({color,roughness:.86}));mesh.position.set(x,.011+layer*.019,z);this.root.add(mesh);this.owned.push(mesh);return mesh;}
 private label(x:number,z:number,text:string){
  const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');if(!ctx)return;ctx.fillStyle='#1c3442';ctx.fillRect(0,0,512,96);ctx.font='bold 42px sans-serif';ctx.fillStyle='#f5e7b9';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,48);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(2.8,.52),new T.MeshBasicMaterial({map:tex}));m.rotation.x=-Math.PI/2;m.position.set(x,.066,z);this.root.add(m);this.owned.push(m);
 }
 cycle(v:StationVehicle){const list:ForkView[]=v==='truck'||v==='hold'?['chase','cab','top']:['chase','cab','forks','top'];this.view=list[(list.indexOf(this.view)+1)%list.length];}
 get viewName(){return this.view==='cab'?(this.reverseView?'Rear / deck':'Cab / road'):this.view==='forks'?'Forks':this.view==='top'?'Yard overhead':'Yard / chase';}
 resize(w:number,h:number){this.camera.aspect=w/Math.max(1,h);this.camera.updateProjectionMatrix();}
 private syncSound(d:StationDrive,s:ExteriorState,input:ForkInput,dt:number,ready:boolean){
  const v=d.vehicle(s),road=v==='truck'||v==='hold',forkOn=v!=='done'&&(road||ready||s.banksmanReady),vanOn=road;
  if(forkOn&&!this.forkRunning){this.forklift.start();this.forkRunning=true;}else if(!forkOn&&this.forkRunning){this.forklift.stop(false);this.forkRunning=false;}
  if(vanOn&&!this.truckRunning){void this.audio.playYard('machine.ignition',{volume:.8});this.sounds=[this.audio.startYardLoop('machine.diesel_idle',{volume:.7,rate:.92,fadeIn:.3}),this.audio.startYardLoop('machine.diesel_pull',{volume:.0001,rate:.8,fadeIn:.15})];this.truckRunning=true;}
  else if(!vanOn&&this.truckRunning){for(const l of this.sounds)l.stop(.15);this.sounds=[];this.truckRunning=false;}
  if(forkOn)this.forklift.sound(dt,d.forklift.pose,road?d.followInput:input);
  if(vanOn&&this.sounds.length){const k=Math.min(1,Math.abs(d.truck.speed)/2.35);this.sounds[0].setRate(.85+k*.35);this.sounds[0].setVolume(.75-k*.4);this.sounds[1].setRate(.76+k*.5);this.sounds[1].setVolume(k>.04?.2+k*.65:0);}
 }
 horn(v:StationVehicle){if(v==='yard'||v==='arena')this.forklift.horn();else void this.audio.playYard('machine.van_horn',{volume:.9});}
 stop(){this.forklift.stop(false);this.forkRunning=false;for(const loop of this.sounds)loop.stop(.15);this.sounds=[];this.truckRunning=false;}
 update(d:StationDrive,s:ExteriorState,input:ForkInput,dt:number,look:{yaw:number;pitch:number;zoom:number},canDrive:boolean){
  if(this.disposed)return;const v=d.vehicle(s);if(v!==this.previous){this.previous=v;this.view='chase';}
  const road=v==='truck'||v==='hold';
  const recovery=s.phase==='return';this.reverseView=recovery&&road&&d.loaded;
  this.approachStripe.visible=v==='arena'&&(recovery?d.loaded:d.forklift.carrying);
  this.approachStripe.position.x=recovery?d.truck.x:STATION.truckX;
  this.approachStripe.position.z=recovery?d.truck.z-STATION.followGap-.2:approachFor(d.activeTag).z;
  for(const [tag,pad] of this.bayPads)pad.material.color.setHex(v==='arena'&&d.activeTag===tag?0x7ae7c0:0x4c997c);
  if(recovery)for(const [tag,pad] of this.yardPads)pad.material.color.setHex(v==='yard'&&tag===d.activeTag?0xffcb45:0x527e96);
  this.forklift.seat(true);this.forklift.sync(d.forklift.pose,dt,d.forklift.lie,road?d.followInput:input);
  this.truck.root.position.set(d.truck.x,0,d.truck.z);this.truck.root.rotation.y=d.truck.heading;this.truck.setWheelTravel(d.truck.roll*.38);
  this.tailboard?.quaternion.slerpQuaternions(this.boardRest,this.boardDown,d.board);
  for(const [b,mesh] of this.racks){const p=d.racks[b];mesh.position.set(p.x,p.y,p.z);mesh.rotation.set(p.pitch??0,p.yaw,0,'YXZ');}
  this.syncSound(d,s,input,dt,canDrive);
  if(road&&!(d.returning&&d.truck.z<=STATION.yardZ+.02)){
   const h=d.truck.heading,f=new T.Vector3(Math.sin(h),0,Math.cos(h)),base=new T.Vector3(d.truck.x,0,d.truck.z),right=new T.Vector3(f.z,0,-f.x),eye=base.clone(),target=base.clone().addScaledVector(f,-1.9);
   if(recovery&&d.loaded&&this.view==='cab'){
    eye.addScaledVector(f,2.15).addScaledVector(right,1.9).setY(3.4);
    target.copy(base).addScaledVector(f,-6).setY(.6);
   }else if(this.view==='cab'){eye.addScaledVector(f,4.65).addScaledVector(right,.28).setY(2.65);target.copy(base).addScaledVector(f,18).setY(.95);}
   else if(this.view==='top'){eye.addScaledVector(f,-2).setY(19*look.zoom);target.setY(0);}
   else{eye.addScaledVector(f,-12.2*look.zoom).addScaledVector(right,-5.8*look.zoom).setY(8.1*look.zoom);target.setY(.7);}
   this.camera.fov=this.view==='cab'?66:52;this.camera.position.copy(eye);this.camera.lookAt(target);
  }else{
   const p=d.forklift,cam=this.forklift.view(road?'chase':this.view,p.pose,look,p.carrying?1:0,this.camera.aspect<1?1.15:1);
   this.camera.position.copy(cam.eye);this.camera.lookAt(cam.target);this.camera.fov=cam.fov;
  }
  this.camera.updateProjectionMatrix();
 }
 get geometry(){const b=this.tailboard?new T.Box3().setFromObject(this.tailboard):null;return {tip:this.forklift.measuredTip,board:b?{min:b.min.toArray(),max:b.max.toArray()}:null};}
 get native(){return this.truck.fleet.code+':'+this.truck.fleet.status+' / F25 x1 / native rear board';}
 destroy(){if(this.disposed)return;this.disposed=true;this.stop();this.forklift.dispose();this.truck.dispose();for(const o of this.owned){if(o instanceof T.Mesh){o.geometry.dispose();const m=o.material;if(m instanceof T.MeshBasicMaterial)m.map?.dispose();if(m instanceof T.Material)m.dispose();}}this.root.removeFromParent();}
}
