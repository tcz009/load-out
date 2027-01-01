import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {ForkInput} from '../plant/forklift-motion';
import {StationVisuals} from './station-visuals';
import {STATION,type StationDrive} from './station-drive';
import {FANS,StationPeople,fanAt} from './station-people';
import {human,pose} from '../barrier/barrier-shift';
import {ProperCrew} from '../render/proper-crew';
import {OLD_FIGURE} from '../render/person-size';
import {kitModel,loadKitModels} from '../truss/kit-models';
import {buildForklift,buildFlatbed} from '../forklift/forklift-rigs';
import {FORKLIFTS,FLATBEDS} from '../forklift/forklift-data';
import {BATCHES,SEGMENTS,panelsAvailable,crossingFor,type ExteriorState,type Batch,type Action} from './exterior-plan';

/** People beside real-size plant, not the drawing board's. */
const LIFE=OLD_FIGURE;
export const preloadExterior=()=>loadKitModels(['review-ped-barrier','pedestrian-barrier-stillage']);
const colours=[0x5bb5f6,0xffba51,0xc6d8e2];
const pads:Record<string,[number,number]>={'a-short':[-3.1,-1.4],'a-long':[.2,-2.0],'a-mid':[-2.6,.1],'a-six':[-4.3,-.6],'b-short':[-1.6,2.8],'b-long':[4.0,1.9],'b-mid':[2.1,.9],'b-six':[-1.1,3.6],'a-out':[.4,-.2],'b-out':[1.15,4.8]};
const bayPos=(b:Batch)=>new T.Vector3(-5.1+(BATCHES.indexOf(b)%2)*.6,0,-.6+Math.floor(BATCHES.indexOf(b)/2)*.8);
const yardPos=(b:Batch)=>new T.Vector3(-8.0+(BATCHES.indexOf(b)%2)*.9,0,.4+Math.floor(BATCHES.indexOf(b)/2)*.85);
const truckPos=(stadium=false)=>new T.Vector3(stadium?-6.15:-7.1,.65,stadium?1.4:-2.5);
const fitUnit=(id:'review-ped-barrier'|'pedestrian-barrier-stillage',width:number)=>{
 const src=kitModel(id);if(!src)throw new Error('Exterior native artwork unavailable: '+id);
 const copy=src.clone(true),bounds=new T.Box3().setFromObject(copy),size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
 const inner=new T.Group();copy.position.sub(new T.Vector3(c.x,bounds.min.y,c.z));inner.add(copy);
 if(size.z>size.x)inner.rotation.y=Math.PI/2;
 const root=new T.Group();root.add(inner);root.scale.setScalar(width/Math.max(size.x,size.z,.01));return root;
};
/** Deliberately fictional diorama with labelled game pads, no real geography. */
export class ExteriorScene{
 readonly root=document.createElement('div');
 private scene=new T.Scene();private camera=new T.OrthographicCamera(-1,1,1,-1,.1,80);
 private renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
 private room=new T.Group();private segmentObjects=new Map<string,T.Group>();private markers=new Map<string,T.Mesh>();
 private racks=new Map<Batch,T.Group>();private fork=buildForklift(FORKLIFTS[0]);private truck=buildFlatbed(FLATBEDS.dropside35);
 private walkers:T.InstancedMesh;private crossing=new T.Group();private bike=new T.Group();private crewPerson=human('#ff9d27','#d8b08a',true);private banksman=this.crewPerson.root;private spotMotion:number|null=null;private ownedGeo=new Set<T.BufferGeometry>();private ownedMat=new Set<T.Material>();
 private manualArt:StationVisuals|null=null;/** One banksman in the yard and one at the arena, while the plant is being driven. */private feet:StationPeople|null=null;private arenaPerson=human('#ff9d27','#8d5f43',true);
 /** Colin in the yard and Rosa at the arena, in the driven part, which is drawn in metres. */
 private readonly proper=new ProperCrew([['colin',this.crewPerson],['lee',this.arenaPerson]]);
 private observer:ResizeObserver;private frame=0;private destroyed=false;private state:ExteriorState|null=null;private travel:{start:number;from:T.Vector3;to:T.Vector3}|null=null;private motion:{from:T.Vector3;to:T.Vector3;start:number;batch:Batch;returning:boolean}|null=null;
 constructor(){
  siteLit(this.renderer,'stadium',{throws:true});
  this.root.className='sx-scene';this.root.dataset.testid='stadium-exterior-scene';
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));this.renderer.setClearColor(0x253e55);this.renderer.outputColorSpace=T.SRGBColorSpace;this.root.append(this.renderer.domElement);
  this.renderer.domElement.setAttribute('aria-label','The stadium and the station');
  this.scene.add(this.room,new T.HemisphereLight(0xf1f5ff,0x526779,2.2));const sun=new T.DirectionalLight(0xffefc8,2.1);sun.position.set(-5,11,6);this.scene.add(sun);
  this.box(0,-.2,0,18,.38,13,0x6c8a77);this.box(-.9,.01,0,12.7,.07,9.2,0x858e96);
  this.box(-6.7,.04,-.5,2.7,.08,9.7,0x5e6773);for(let i=0;i<10;i++)this.box(-6.65,.095,-4.7+i*.86,.08,.02,.43,0xf1d685);this.box(-5.15,.085,.1,2.15,.06,8.8,0xa0a5a4);
  // Abstract arena shell: curved tiers and contrasting roof ring.
  const shell=this.cylinder(4.2,2.35,0x7f91a0);shell.position.set(4.4,1.18,-3.7);shell.scale.set(1,.95,.64);this.room.add(shell);
  const top=this.cylinder(4.32,.17,0xcbd6da);top.position.set(4.4,2.36,-3.7);top.scale.z=.64;this.room.add(top);
  const inset=this.cylinder(3.35,.12,0x31475c);inset.position.set(4.4,2.46,-3.7);inset.scale.z=.64;this.room.add(inset);
  for(let i=0;i<18;i++){const angle=i*Math.PI*2/18;const pillar=this.box(4.4+4.12*Math.cos(angle),1.12,-3.7+2.63*Math.sin(angle),.15,2.15,.15,0xd2d7dd);pillar.rotation.y=-angle;}
  this.box(3.45,.55,-1.08,2.2,1.05,.10,0x203444);this.sign(3.45,1.4,-1.01,2.55,.58,'ARENA',0x284358);
  // Fictional station entrance; original signage, no real location.
  this.box(-3.1,.75,4.3,2.8,1.5,1.2,0x7c6550);this.box(-3.1,1.56,4.3,3.1,.18,1.45,0xd4b795);
  this.box(-3.1,.63,4.94,1.6,1.18,.07,0x313b46);this.sign(-3.1,1.36,4.97,2.88,.45,'STATION',0x344960);
  this.truck.root.scale.setScalar(.64);this.truck.root.position.set(-7.1,0,-2.5);this.scene.add(this.truck.root);
  this.fork.root.scale.setScalar(.58);this.fork.root.position.set(-6.2,0,.2);this.fork.root.rotation.y=.2;this.scene.add(this.fork.root);
  for(const [i,b] of BATCHES.entries()){
   const p=bayPos(b);this.box(p.x,.08,p.z,0.56,.075,.70,colours[i%3]);const rack=fitUnit('pedestrian-barrier-stillage',.95);rack.position.copy(yardPos(b));this.racks.set(b,rack);this.scene.add(rack);
  }
  for(const p of SEGMENTS){
   const [x,z]=pads[p.id],colour=p.zone==='blue'?0x55b6f5:0xf5c054;
   const width=p.count*.52;const base=this.box(x,.065,z,p.turn==='across'?width:.46,.035,p.turn==='across'?.46:width,colour);this.markers.set(p.id,base);
   const g=new T.Group();g.position.set(x,.09,z);g.rotation.y=p.turn==='along'?Math.PI/2:0;
   for(let i=0;i<p.count;i++){const unit=fitUnit('review-ped-barrier',.50);unit.position.x=(i-(p.count-1)/2)*.52;g.add(unit);}
   g.visible=false;this.segmentObjects.set(p.id,g);this.scene.add(g);
  }
  // Moving game tokens, not a simulation of actual human distribution.
  const geo=new T.CapsuleGeometry(.12,.22,3,7),mat=new T.MeshStandardMaterial({color:0xbee7f8,roughness:.8});this.ownedGeo.add(geo);this.ownedMat.add(mat);this.walkers=new T.InstancedMesh(geo,mat,FANS);this.walkers.visible=false;this.scene.add(this.walkers);
  const fanGeo=new T.CapsuleGeometry(.12,.30,4,8),fanMat=new T.MeshStandardMaterial({color:0xffbf57});this.ownedGeo.add(fanGeo);this.ownedMat.add(fanMat);const fan=new T.Mesh(fanGeo,fanMat);fan.position.y=.39;this.crossing.add(fan);
  const wheelGeo=new T.TorusGeometry(.18,.027,5,16),wheelMat=new T.MeshStandardMaterial({color:0x111926});this.ownedGeo.add(wheelGeo);this.ownedMat.add(wheelMat);for(const x of [-.23,.23]){const wheel=new T.Mesh(wheelGeo,wheelMat);wheel.position.set(x,.18,0);this.bike.add(wheel);}const cartGeo=new T.BoxGeometry(.29,.23,.2),cartMat=new T.MeshStandardMaterial({color:0x8ae0b3});this.ownedGeo.add(cartGeo);this.ownedMat.add(cartMat);const cargo=new T.Mesh(cartGeo,cartMat);cargo.position.set(-.17,.47,0);this.bike.add(cargo);this.bike.add(fan.clone());this.crossing.position.set(-6.2,0,.3);this.bike.position.set(-6.2,0,.3);this.scene.add(this.crossing,this.bike);this.crossing.visible=this.bike.visible=false;this.banksman.scale.setScalar(.72);for(const who of [this.banksman,this.arenaPerson.root]){who.traverse(o=>{if(o instanceof T.Mesh){this.ownedGeo.add(o.geometry);if(o.geometry.type!=='BoxGeometry'&&o.material instanceof T.Material)this.ownedMat.add(o.material);}});who.visible=false;this.scene.add(who);}
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.root);
 }
 private box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){const g=new T.BoxGeometry(w,h,d),m=new T.MeshStandardMaterial({color,roughness:.84});this.ownedGeo.add(g);this.ownedMat.add(m);const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);this.room.add(mesh);return mesh;}
 private cylinder(r:number,h:number,color:number){const g=new T.CylinderGeometry(r,r,h,40),m=new T.MeshStandardMaterial({color,roughness:.7});this.ownedGeo.add(g);this.ownedMat.add(m);return new T.Mesh(g,m);}
 private sign(x:number,y:number,z:number,w:number,h:number,label:string,color:number){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');if(!ctx)return;ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,512,128);ctx.fillStyle='#f7f8eb';ctx.font='bold 58px sans-serif';ctx.textAlign='center';ctx.fillText(label,256,85);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const g=new T.PlaneGeometry(w,h),m=new T.MeshBasicMaterial({map});this.ownedGeo.add(g);this.ownedMat.add(m);const sign=new T.Mesh(g,m);sign.position.set(x,y,z);this.room.add(sign);}
 async beginManual(audio:AudioEngine){
  if(this.manualArt)return;
  const art=await StationVisuals.create(audio);if(this.destroyed){art.destroy();return;}
  this.manualArt=art;this.scene.add(art.root);this.room.scale.set(3,1,2.5);this.room.position.y=-.1;
  this.fork.root.visible=this.truck.root.visible=false;this.walkers.visible=false;this.motion=this.travel=null;cancelAnimationFrame(this.frame);this.frame=0;
  for(const [i,b] of BATCHES.entries()){const r=this.racks.get(b)!;r.visible=false;r.scale.setScalar(r.scale.x*2.42);r.position.set(-10.8,0,-9+i*2.05);}
  for(const marker of this.markers.values())marker.visible=false;for(const seg of this.segmentObjects.values())seg.visible=false;
  this.resize();
 }
 get nativeManual(){return this.manualArt?.native??'loading';}
 get manualGeometry(){return this.manualArt?.geometry??null;}
 get manualView(){return this.manualArt?.viewName??'Yard / chase';}
 cycleManual(d:StationDrive,s:ExteriorState){this.manualArt?.cycle(d.vehicle(s));}
 manualHorn(d:StationDrive,s:ExteriorState){this.manualArt?.horn(d.vehicle(s));}
 stopManual(){this.manualArt?.stop();}
 endManual(){
  if(!this.manualArt)return;this.manualArt.destroy();this.manualArt=null;this.feet=null;this.proper.aside();this.arenaPerson.root.visible=false;this.banksman.scale.setScalar(.72);this.banksman.rotation.y=0;pose(this.crewPerson,0);this.room.scale.setScalar(1);this.room.position.y=0;this.fork.root.visible=this.truck.root.visible=true;
  for(const r of this.racks.values())r.scale.divideScalar(2.42);
  this.crossing.position.set(-6.2,0,.3);this.bike.position.set(-6.2,0,.3);
  this.resize();
 }
 manualFrame(d:StationDrive,s:ExteriorState,input:ForkInput,dt:number,look:{yaw:number;pitch:number;zoom:number},canDrive:boolean){
  const art=this.manualArt;if(this.destroyed||!art)return;
  const v=d.vehicle(s);this.state=s;
  // They stay where they are between loads and walk to where they are wanted.
  const feet=this.feet??=new StationPeople(d,s);feet.step(d,s,dt);
  for(const [who,f] of [[this.crewPerson,feet.yard],[this.arenaPerson,feet.arena]] as const){const was=who.root.userData.walked??0;who.root.visible=true;who.root.scale.setScalar(LIFE);who.root.position.set(f.x,0,f.z);who.root.rotation.y=f.yaw;pose(who,f.walked===was?0:f.walked*6.7/LIFE);who.root.userData.walked=f.walked;}
  this.crossing.visible=v==='hold'&&crossingFor(s.active)==='Fan marker';this.bike.visible=v==='hold'&&crossingFor(s.active)==='Delivery bike marker';
  this.crossing.position.set(STATION.truckX-1.65,0,STATION.crossZ+5.5);this.bike.position.copy(this.crossing.position);
  art.update(d,s,input,dt,look,canDrive);this.proper.update(dt,art.camera,this.renderer.domElement.height);this.root.dataset.people3d=String(this.proper.count);this.renderer.render(this.scene,art.camera);
 }
 private resize(){if(this.destroyed)return;const w=Math.max(1,this.root.clientWidth),h=Math.max(1,this.root.clientHeight),aspect=w/h;this.renderer.setSize(w,h,false);if(this.manualArt){this.manualArt.resize(w,h);return;}const transport=this.state?.phase==='delivery'||this.state?.phase==='return';const half=transport?6.8:8.9,cx=transport?-3.4:0;this.camera.left=-half*Math.max(1,aspect);this.camera.right=-this.camera.left;this.camera.top=half/Math.min(1,aspect);this.camera.bottom=-this.camera.top;this.camera.position.set(cx+9,13,21);this.camera.lookAt(cx,0,0);this.camera.updateProjectionMatrix();this.render();}
 update(s:ExteriorState,action?:Action){this.state=s;if(this.manualArt){this.resize();return;}this.banksman.visible=s.banksmanReady||action?.type==='load'||action?.type==='deliver'||action?.type==='return'||action?.type==='assist'||action?.type==='assist-return';if(this.banksman.visible){this.banksman.position.set(-5.65,0,s.transport==='stadium'?1.9:-.2);if(action?.type==='spot'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)this.spotMotion=performance.now();}if(action){this.motion=null;this.travel=null;}
  for(const p of SEGMENTS){this.segmentObjects.get(p.id)!.visible=s.installed.includes(p.id);this.markers.get(p.id)!.visible=(s.phase==='arrival-build'||s.phase==='arrival')?!p.replacement:s.phase==='change'||s.phase==='egress'||s.phase==='clear';}
  for(const b of BATCHES){const r=this.racks.get(b)!;const inYard=!s.delivered.includes(b)||s.returned.includes(b),carried=s.active===b&&s.transport!=='yard';r.position.copy(carried?truckPos(s.transport==='stadium'):inYard?yardPos(b):bayPos(b));r.visible=carried||inYard||s.phase==='delivery'||s.phase==='return'||panelsAvailable(s)>0;}
  if(action&&(action.type==='load'||action.type==='deliver'||action.type==='return')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const from=action.type==='load'?yardPos(action.batch):action.type==='deliver'?truckPos(true):bayPos(action.batch),to=action.type==='deliver'?bayPos(action.batch):action.type==='return'?yardPos(action.batch):truckPos();this.motion={from,to,start:performance.now(),batch:action.batch,returning:action.type==='return'};}
  this.crossing.visible=s.transport==='crossing'&&crossingFor(s.active)==='Fan marker';this.bike.visible=s.transport==='crossing'&&crossingFor(s.active)==='Delivery bike marker';this.truck.root.position.set(s.transport==='stadium'?-6.15:-7.1,0,s.transport==='stadium'?1.4:s.transport==='crossing'?-1:-2.5);if(action?.type==='travel'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){this.travel={start:performance.now(),from:new T.Vector3(-7.1,0,-2.5),to:new T.Vector3(-6.15,0,s.transport==='crossing'?-1:1.4)};}this.walkers.visible=s.phase==='arrival'||s.phase==='egress';
  this.resize();this.animate(performance.now());
 }
 private animate=(now:number)=>{if(this.destroyed||this.manualArt)return;cancelAnimationFrame(this.frame);this.frame=0;let active=false;
  if(this.spotMotion!==null){const t=Math.min(1,(now-this.spotMotion)/450);this.banksman.position.x=-7.0+t*1.35;pose(this.crewPerson,t*14);if(t>=1){this.spotMotion=null;pose(this.crewPerson,0);}else active=true;}
  if(this.travel){const t=Math.min(1,(now-this.travel.start)/1450),p=this.travel.from.clone().lerp(this.travel.to,t);this.truck.root.position.copy(p);if(this.state?.active)this.racks.get(this.state.active)!.position.set(p.x,.65,p.z);this.fork.root.position.set(p.x-.30,0,p.z-1.6);this.fork.root.rotation.y=0;if(t>=1)this.travel=null;else active=true;}
  if(this.motion){const m=this.motion,t=Math.min(1,(now-m.start)/850),f=t*t*(3-2*t),p=m.from.clone().lerp(m.to,f);this.racks.get(m.batch)!.position.copy(p);this.racks.get(m.batch)!.visible=true;
   this.fork.root.position.set(p.x-.55,0,p.z+.65);this.fork.root.rotation.y=Math.atan2(m.to.x-m.from.x,m.to.z-m.from.z);if(t>=1){this.motion=null;this.fork.root.position.set(-6.2,0,.2);if(!this.state?.banksmanReady)this.banksman.visible=false;}else active=true;
  }
  if(this.walkers.visible){const matrix=new T.Matrix4(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;for(let i=0;i<FANS;i++){const p=fanAt(i,still?0:now/1000,this.state?.phase==='egress');matrix.makeTranslation(p.x,.42,p.z);this.walkers.setMatrixAt(i,matrix);}this.walkers.instanceMatrix.needsUpdate=true;active=active||!matchMedia('(prefers-reduced-motion: reduce)').matches;}
  this.render();if(active)this.frame=requestAnimationFrame(this.animate);
 };
 private render(){if(!this.destroyed)this.renderer.render(this.scene,this.camera);}
 destroy(){this.destroyed=true;this.proper.dispose();this.manualArt?.destroy();this.manualArt=null;cancelAnimationFrame(this.frame);this.observer.disconnect();this.fork.dispose();this.truck.dispose();for(const g of this.ownedGeo)g.dispose();for(const m of this.ownedMat){if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();}this.walkers.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
