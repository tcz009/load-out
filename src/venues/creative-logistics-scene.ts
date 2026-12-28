/** Visualise the authoritative work ledger; no separate inventory or time clock. */
import * as T from 'three';
import {buildFlatbed,buildForklift,type FlatbedRig,type ForkliftRig} from '../forklift/forklift-rigs';
import {FLATBEDS,FORKLIFTS} from '../forklift/forklift-data';
import {TOURING_CARRIERS,TOURING_LIGHTS,ACCESS_COMPONENTS,ACCESS_CARRIERS} from '../touring/touring-kit';
import {FESTIVAL_TRANSPORT,FESTIVAL_BLUEPRINTS} from '../festival/festival-kit';
import {partsFor,itemFootprint,type CreativeDraft} from './creative-plan';
import {createDeliveryMotion,crewWorkingPoint} from './creative-delivery-motion';
import type {CreativeModel} from './creative-scene';
import type {LogisticsJob,LogisticsState} from './creative-logistics';
import {seedVenue} from './venue-plan';
import {exhibitionBerth,exhibitionStock,exhibitionTruckRoute} from './exhibition-visuals';
import type {Placement} from '../festival/festival-layout';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
type ModelVisual={holder:T.Group;id:string;token:number;ready:boolean};
type Worker={group:T.Group;left:T.Group;right:T.Group;armL:T.Group;armR:T.Group};
type JobVisual={slot:number;truck:FlatbedRig;group:T.Group;stock:ModelVisual;stockUnits:ModelVisual[];truckUnits:ModelVisual[];carry:ModelVisual[];workers:Worker[];parts:Placement[];carrier:string|null;label:T.Sprite;canvas:HTMLCanvasElement;labelText:string;batchGroup:T.Group;batchUnits:ModelVisual[];sample:Placement;sampleCarrier:string|null;motion?:{key:string;sample:ReturnType<typeof createDeliveryMotion>}};
export class CreativeLogisticsScene{
 readonly group=new T.Group();active=false;
 private lift?:ForkliftRig;private liftKind='';
 private cargo=this.visual();private jobs=new Map<number,JobVisual>();private dead=false;
 private geometries=new Set<T.BufferGeometry>();private materials=new Set<T.Material>();
 private workerMat=new Map<number,T.MeshStandardMaterial>();
 private currentTruckKey:number|null=null;private readonly expoRoutes=new Map<number,T.CatmullRomCurve3>();private venue?:ReturnType<typeof seedVenue>;private venueKey='';
 /** The vehicle and the lift now on screen, so sound can follow their real movement. */
 get moving(){const j=this.currentTruckKey===null?undefined:this.jobs.get(this.currentTruckKey);return {key:this.currentTruckKey,truck:j?.truck.root??null,lift:this.lift?.root.visible?this.lift.root:null,forks:this.lift?.carriage.position.y??0};}
 constructor(private model:(id:string)=>Promise<CreativeModel>){this.group.name='Creative logistics';this.group.add(this.cargo.holder);}
 private visual():ModelVisual{return {holder:new T.Group(),id:'',token:0,ready:false};}
 private setAsset(vis:ModelVisual,id:string,size?:readonly number[]){
 if(vis.id===id){if(size&&vis.ready){const model=vis.holder.children[0];if(model){const actual=model.userData.sourceSize as T.Vector3;vis.holder.scale.set(size[0]/Math.max(.001,actual.x),size[1]/Math.max(.001,actual.y),size[2]/Math.max(.001,actual.z));}}else if(!size)vis.holder.scale.setScalar(1);return;}
 vis.id=id;vis.ready=false;vis.holder.clear();vis.holder.scale.setScalar(1);const token=++vis.token;
 if(!id)return;
 void this.model(id).then(m=>{if(this.dead||vis.token!==token)return;const clone=m.root.clone(true);clone.userData.sourceSize=m.size;vis.holder.add(clone);vis.ready=true;if(size)vis.holder.scale.set(size[0]/Math.max(.001,m.size.x),size[1]/Math.max(.001,m.size.y),size[2]/Math.max(.001,m.size.z));}).catch(()=>{});
 }
 private mesh(geo:T.BufferGeometry,color:number,parent:T.Object3D,x:number,y:number,z:number){this.geometries.add(geo);let mat=this.workerMat.get(color);if(!mat){mat=new T.MeshStandardMaterial({color,roughness:.82});this.workerMat.set(color,mat);this.materials.add(mat);}const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 private worker():Worker{
 const group=new T.Group(),left=new T.Group(),right=new T.Group(),armL=new T.Group(),armR=new T.Group();
 const hi=0xeabf28,navy=0x263745,dark=0x26313a,skin=0xbd8c69;
 this.mesh(new T.CapsuleGeometry(.19,.40,3,6),hi,group,0,1.02,0);
 this.mesh(new T.BoxGeometry(.36,.065,.28),0xdce5e4,group,0,.96,0.015);
 this.mesh(new T.SphereGeometry(.145,8,6),skin,group,0,1.44,0);
 this.mesh(new T.SphereGeometry(.17,8,6,0,Math.PI*2,0,Math.PI/2),0xf1e4b0,group,0,1.51,0);
 this.mesh(new T.CylinderGeometry(.20,.20,.045,10),0xf1e4b0,group,0,1.51,.015);
 for(const [i,leg] of [left,right].entries()){leg.position.set(i? .105:-.105,.72,0);group.add(leg);this.mesh(new T.CapsuleGeometry(.079,.38,2,5),navy,leg,0,-.27,0);this.mesh(new T.BoxGeometry(.15,.13,.24),dark,leg,0,-.62,.04);}
 for(const [i,arm] of [armL,armR].entries()){arm.position.set(i?.25:-.25,1.19,0);group.add(arm);this.mesh(new T.CapsuleGeometry(.067,.28,2,5),hi,arm,0,-.16,0);this.mesh(new T.SphereGeometry(.073,6,5),skin,arm,0,-.36,0);}
 return {group,left,right,armL,armR};
 }
 private carrier(parts:Placement[]){
 const counts=new Map<string,number>();for(const p of parts)counts.set(p.id,(counts.get(p.id)??0)+1);
 // Only use loaded carrier where its recorded contents match the entire order.
 return [...FESTIVAL_TRANSPORT,...TOURING_CARRIERS,...ACCESS_CARRIERS].find(c=>c.contents.length===counts.size&&c.contents.length>0&&c.contents.every(x=>counts.get(x.componentId)===x.count))?.id??null;
 }
 private createJob(j:LogisticsJob):JobVisual{
 const used=new Set([...this.jobs.values()].map(x=>x.slot));let slot=0;while(used.has(slot))slot++;const truck=buildFlatbed(this.venue?.family==='expo'?FLATBEDS.flatbed75:FLATBEDS.rigid18);this.group.add(truck.root);void truck.loadFleetModel();const group=new T.Group(),stock=this.visual(),parts=partsFor(j.item),canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mat=new T.SpriteMaterial({map:texture,depthTest:false,transparent:true});const label=new T.Sprite(mat);label.scale.set(5.3,1,1);
 const batchGroup=new T.Group();group.add(stock.holder,label,batchGroup);this.group.add(group);
 const carrier=this.carrier(parts),stage=/^set-(headline|arena|lounge)$/.test(j.item.assetId),sampleCarrier=carrier??(stage?'festival-stillage':null);
 const sample=this.sampleParts(parts)[0]??parts[0]!;
 return {slot,truck,group,stock,stockUnits:[],truckUnits:[],carry:[],workers:[],parts,carrier,label,canvas,labelText:'',batchGroup,batchUnits:[],sample,sampleCarrier};
 }
 private label(j:JobVisual,text:string,at:T.Vector3){j.label.position.copy(at).add(v(0,2.5,0));if(text===j.labelText)return;j.labelText=text;const c=j.canvas.getContext('2d');if(!c)return;c.clearRect(0,0,512,96);c.fillStyle='rgba(15,26,48,.9)';c.fillRect(2,4,508,88);c.fillStyle='#ffdc59';c.font='bold 25px sans-serif';c.textAlign='center';c.fillText('CREW STOCK',256,32);c.fillStyle='#fff';c.font='23px sans-serif';c.fillText(text,256,67,490);j.label.material.map!.needsUpdate=true;}
 private exactBatch(j:JobVisual){return !j.carrier&&j.parts.length<=24&&j.parts.every(p=>p.id===j.parts[0]?.id);}
 /** Choose actual transportable manifest components, not a tiny first-stage screw jack. */
 private sampleParts(parts:Placement[]):Placement[]{
  const filtered=parts.filter(p=>{const d=p.size??[...FESTIVAL_BLUEPRINTS,...TOURING_LIGHTS,...ACCESS_COMPONENTS].find(x=>x.id===p.id)?.dims;
   return !!d&&!/mic-stand|boom-mic|upright|pole|base-jack|short-deck-leg/.test(p.id)&&d[0]<=2.35&&d[2]<=2.1&&d[1]<=2&&d[0]*d[1]*d[2]>.045;});
  return [...filtered].sort((a,b)=>{
   const ad=a.size??[...FESTIVAL_BLUEPRINTS,...TOURING_LIGHTS,...ACCESS_COMPONENTS].find(x=>x.id===a.id)!.dims,bd=b.size??[...FESTIVAL_BLUEPRINTS,...TOURING_LIGHTS,...ACCESS_COMPONENTS].find(x=>x.id===b.id)!.dims;
   return bd[0]*bd[1]*bd[2]-ad[0]*ad[1]*ad[2];
  });
 }
 private showMixedTruckStock(j:JobVisual,origin:T.Vector3,yaw:number,p:number){
  // Separate actual sample components occupy front and rear deck positions.
  // The central loaded stillage moves on the forklift. These are explicitly
  // labelled sample batches, not a claim the complete order fits one lorry.
  const candidates=this.sampleParts(j.parts).filter(q=>q.id!==j.sample.id||j.sampleCarrier!==null);
  const unique:Placement[]=[];for(const part of candidates){if(!unique.some(x=>x.id===part.id))unique.push(part);if(unique.length>=2)break;}
  while(j.truckUnits.length<unique.length){const u=this.visual();j.group.add(u.holder);j.truckUnits.push(u);}
  for(let i=0;i<j.truckUnits.length;i++){const u=j.truckUnits[i],part=unique[i];u.holder.visible=!!part&&(p<(.72+i*.16));
   if(!part)continue;this.setAsset(u,part.id,part.size);u.holder.position.copy(origin).add(v(0,0,i===0?-1.9:1.9).applyAxisAngle(v(0,1,0),yaw));u.holder.rotation.y=yaw;}
 }
 /** Fill the empty approved stillage with actual short legs/standards from the order.
  * The cage is visual transport equipment only, never extra blueprint stock. */
 private fillStageStillage(j:JobVisual,installed=0){
  const rods=j.parts.slice(installed).filter(p=>{const d=p.size??[...FESTIVAL_BLUEPRINTS,...TOURING_LIGHTS,...ACCESS_COMPONENTS].find(x=>x.id===p.id)?.dims;return !!d&&d[1]>.4&&d[1]<=2.14&&d[0]<=.3&&d[2]<=.3&&/leg|standard/.test(p.id);}).slice(0,12);
  while(j.batchUnits.length<rods.length){const u=this.visual();j.batchGroup.add(u.holder);j.batchUnits.push(u);}
  for(let i=0;i<j.batchUnits.length;i++){const u=j.batchUnits[i],part=rods[i];u.holder.visible=!!part;if(!part)continue;
   const d=part.size??[...FESTIVAL_BLUEPRINTS,...TOURING_LIGHTS,...ACCESS_COMPONENTS].find(x=>x.id===part.id)!.dims;this.setAsset(u,part.id,part.size);
   const x=d[1]<1.05?(i<6?-.5:.5):0;
   u.holder.position.set(x-d[1]/2,.30+Math.floor((i%6)/3)*.22,(i%3-1)*.28);u.holder.rotation.set(0,0,-Math.PI/2);
  }
 }
 private stockBatch(j:JobVisual,units:ModelVisual[],from:number,to:number,parent:T.Object3D,origin:T.Vector3,yaw:number){
 const length=Math.min(j.parts.length,Math.max(0,to-from));while(units.length<length){const visual=this.visual();parent.add(visual.holder);units.push(visual);}
 for(let i=0;i<units.length;i++){const u=units[i],p=j.parts[from+i];u.holder.visible=i<length&&!!p;if(i>=length||!p)continue;this.setAsset(u,p.id,p.size);
 const floor=/flooring|trackway|deck/.test(p.id),barrier=/barrier|fence/.test(p.id),chair=/chair/.test(p.id),nested=barrier||chair;
 // The drawing groups actual pieces, without multiplying the catalogue
 // stock. Panels are stacked; nested barriers/chairs face along the bed.
 const local=v(nested?(i%12-(Math.min(12,length)-1)/2)*.14:floor?0:(i%3-1)*.75,floor?i*.095:0,nested?Math.floor(i/12)*1.7:floor?0:Math.floor(i/3)*.75);
 local.applyAxisAngle(v(0,1,0),yaw);u.holder.position.copy(origin).add(local);u.holder.rotation.set(0,yaw+(barrier?Math.PI/2:0),0);
 }
 }
 private disposeJob(j:JobVisual){j.group.removeFromParent();j.truck.root.removeFromParent();j.truck.dispose();j.label.material.map?.dispose();j.label.material.dispose();for(const vis of [j.stock,...j.stockUnits,...j.truckUnits,...j.carry,...j.batchUnits]){vis.token++;vis.holder.clear();}for(const w of j.workers)w.group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();this.geometries.delete(o.geometry);}});j.group.clear();}
 private ensureLift(outdoor:boolean){
 const kind=outdoor?'rough-terrain':'counterbalance';
 if(!this.lift||this.liftKind!==kind){this.lift?.root.removeFromParent();this.lift?.dispose();this.lift=buildForklift(FORKLIFTS.find(x=>x.id===kind)!);this.liftKind=kind;this.group.add(this.lift.root);void this.lift.loadFleetModel();}
 }
 update(state:LogisticsState,draft:CreativeDraft){
 if(this.dead)return;const key=draft.family+draft.seed;if(this.venueKey!==key){this.venueKey=key;this.venue=seedVenue(draft.seed,draft.family);this.expoRoutes.clear();}
 const venue=this.venue!,jobs=state.jobs.filter(j=>j.phase!=='queued'&&j.phase!=='complete');
 this.active=jobs.length>0;
 for(const [key,visual] of this.jobs)if(!jobs.some(j=>j.key===key)){this.disposeJob(visual);this.jobs.delete(key);}
 const truckJob=jobs.find(j=>['en-route','unloading','departing'].includes(j.phase));this.currentTruckKey=truckJob?.key??null;
 const approach=v(...venue.serviceStart),bay=v(...venue.serviceEnd),dir=bay.clone().sub(approach).setY(0).normalize();
 if(dir.lengthSq()<.1)dir.set(0,0,-1);
 const side=v(-dir.z,0,dir.x);if(side.dot(bay)>0)side.negate();
 const expo=draft.family==='expo';
 const berth=(slot:number)=>expo?exhibitionBerth(venue,slot):bay.clone().addScaledVector(dir,2).addScaledVector(side,slot*9.2);
 const stockFor=(slot:number)=>expo?exhibitionStock(venue,slot):berth(slot).addScaledVector(dir,7).addScaledVector(side,3.5);
 // The common service door is on the positive-Z wall. Approach in its
 // own lane, cross the service apron only after entering, then turn into
 // the reserved berth. Reverse the same continuous route for departure.
 const expoRoute=(slot:number)=>{let route=this.expoRoutes.get(slot);if(!route){route=exhibitionTruckRoute(venue,slot);this.expoRoutes.set(slot,route);}return route;};

 // Create stable berths before the transport pass. Each truck remains
 // parked beside its batch until the authoritative departure starts.
 for(const job of jobs){if(!this.jobs.has(job.key))this.jobs.set(job.key,this.createJob(job));const visual=this.jobs.get(job.key)!;visual.truck.root.visible=true;visual.truck.root.position.copy(berth(visual.slot));visual.truck.root.rotation.y=Math.atan2(dir.x,dir.z);}

 if(truckJob){
 this.ensureLift(draft.family==='park'||draft.family==='field');const visual=this.jobs.get(truckJob.key)!,truck=visual.truck,lift=this.lift!,p=clamp(truckJob.progress),park=berth(visual.slot),entry=park.clone().addScaledVector(dir,-12),stockAt=stockFor(visual.slot);
 truck.root.visible=true;truck.root.rotation.y=Math.atan2(dir.x,dir.z);
 // Metres short of the berth along the road, which is what the wheels turn by.
 let road=0;
 if(expo&&(truckJob.phase==='en-route'||truckJob.phase==='departing')){const route=expoRoute(visual.slot),u=truckJob.phase==='departing'?1-smooth(p):smooth(p),tangent=route.getTangentAt(u);road=route.getLength()*(u-1);truck.root.position.copy(route.getPointAt(u));truck.root.rotation.y=Math.atan2(tangent.x,tangent.z);}
 else if(truckJob.phase==='en-route')truck.root.position.copy(entry).lerp(park,smooth(p));
 else if(truckJob.phase==='departing')truck.root.position.copy(park).lerp(entry.clone().addScaledVector(dir,-10),smooth(p));
 else truck.root.position.copy(park);
 if(!expo)road=truck.root.position.clone().sub(park).dot(dir);
 truck.setWheelTravel(road);
 lift.root.visible=truckJob.phase==='unloading';
 const first=visual.sample;if(first){
 const exact=this.exactBatch(visual);
 this.setAsset(this.cargo,visual.sampleCarrier??first.id,visual.sampleCarrier?undefined:first.size);
 const deck=truck.deckSurfaceY(0,1);const cargoStart=truck.root.position.clone().add(v(0,deck,0));
 this.cargo.holder.visible=!exact&&(truckJob.phase==='unloading'||truckJob.phase==='en-route');
 visual.batchGroup.visible=(exact||visual.sampleCarrier==='festival-stillage')&&(truckJob.phase==='unloading'||truckJob.phase==='en-route');
 if(truckJob.phase==='unloading'){
 // Approach the load, lift it, reverse clear along a continuous curved
 // path, drive forwards to the stock, lower and withdraw. The asset is
 // attached to the actual fork contact socket throughout the trip.
 const spec=FORKLIFTS.find(f=>f.id===this.liftKind)!;
 const fallbackReach=spec.wheelbase/2+.63+spec.forkLength*.45;
 const socket=lift.forkSocket();
 lift.carriage.position.y=.34;lift.syncFleet({steer:0,roll:0,lift:0,tilt:0,shift:0});lift.root.updateMatrixWorld(true);
 const anchor=socket?lift.root.worldToLocal(socket.getWorldPosition(v())):v(0,.3175,fallbackReach);
 const reach=anchor.z>1?anchor.z:fallbackReach,forkBase=Math.max(.12,anchor.y);
 const key=[...cargoStart,...stockAt,...side,reach,forkBase,lift.liftTravel].map(x=>x.toFixed(4)).join(':');
 if(visual.motion?.key!==key)visual.motion={key,sample:createDeliveryMotion(cargoStart,stockAt,side,reach,forkBase,lift.liftTravel)};
 const pose=visual.motion.sample(p);
 lift.root.position.copy(pose.position);lift.root.rotation.y=pose.heading;lift.carriage.position.y=.34+pose.lift*lift.liftTravel;
 const roll=pose.roll/Math.max(.2,lift.wheelRadius);
 for(const wheel of lift.wheels){wheel.spin.rotation.x=roll;if(wheel.rear)wheel.pivot.rotation.y=pose.steer*.52;}
 lift.syncFleet({steer:pose.steer,roll,lift:pose.lift,tilt:0,shift:0});lift.setBeaconGlow(.5+.5*Math.sin(state.time*5));lift.root.updateMatrixWorld(true);
 if(pose.carrying){
  this.cargo.holder.position.copy(socket?socket.getWorldPosition(v()):lift.root.localToWorld(v(0,pose.height,reach)));
  this.cargo.holder.rotation.y=truck.root.rotation.y+pose.heading-pose.initialYaw;
 }else{this.cargo.holder.position.copy(pose.release??cargoStart);this.cargo.holder.rotation.y=truck.root.rotation.y;}
 }else{this.cargo.holder.position.copy(cargoStart);this.cargo.holder.rotation.y=truck.root.rotation.y;}
 if(exact){
  // The exact nested load travels as one group: no extra stock appears at
  // the destination before the actual lift is lowered.
  this.stockBatch(visual,visual.batchUnits,0,truckJob.total,visual.batchGroup,v(),0);
  visual.batchGroup.position.copy(this.cargo.holder.position);visual.batchGroup.rotation.y=this.cargo.holder.rotation.y;
 }else if(!visual.carrier){
  this.showMixedTruckStock(visual,cargoStart,truck.root.rotation.y,truckJob.phase==='en-route'?0:truckJob.phase==='unloading'?p:1);
  if(visual.sampleCarrier==='festival-stillage'){this.fillStageStillage(visual);visual.batchGroup.position.copy(this.cargo.holder.position);visual.batchGroup.rotation.y=this.cargo.holder.rotation.y;}
 }
 }

 }else{if(this.lift)this.lift.root.visible=false;this.cargo.holder.visible=false;}
 for(const j of jobs){
 let visual=this.jobs.get(j.key);if(!visual){visual=this.createJob(j);this.jobs.set(j.key,visual);}
 // Stock remains in a separate service strip, allocated per active job.
 const pos=stockFor(visual.slot);
 const install=j.phase==='installing',remaining=j.delivered-j.installed,next=visual.parts[Math.min(j.installed,visual.parts.length-1)];
 visual.stock.holder.position.copy(pos);visual.stock.holder.rotation.y=0;
 const carrierUnpacked=!!visual.carrier&&j.installed>0&&visual.parts.every(p=>p.id===visual.parts[0]?.id);
 visual.stock.holder.visible=remaining>0&&j.phase!=='unloading'&&!!next&&!this.exactBatch(visual)&&!carrierUnpacked;
 if(j.phase!=='en-route'&&j.phase!=='unloading'){
  visual.batchGroup.visible=visual.sampleCarrier==='festival-stillage'&&remaining>0;for(const u of visual.truckUnits)u.holder.visible=false;
  if(visual.batchGroup.visible){this.fillStageStillage(visual,j.installed);visual.batchGroup.position.copy(pos);visual.batchGroup.rotation.y=0;}
 }
 if(this.exactBatch(visual)||carrierUnpacked){this.stockBatch(visual,visual.stockUnits,j.installed,j.phase==='unloading'?0:j.delivered,visual.group,pos,Math.atan2(dir.x,dir.z));}
 if(next){this.setAsset(visual.stock,visual.sampleCarrier??visual.sample.id,visual.sampleCarrier?undefined:visual.sample.size);}
 // Explicit label: when the carrier does not match, one model stands for
 // the counted delivery batch (never claim all pieces fit on a single vehicle).
 visual.label.visible=j.phase!=='departing'&&(remaining>0||j.phase==='en-route'||j.phase==='unloading');
 const stagedText=(this.exactBatch(visual)?'':visual.carrier?'':'Batch sample · ')+remaining+' remaining';
 const deliveryText=(this.exactBatch(visual)?'':visual.carrier?'':'Batch delivery · ')+(j.phase==='unloading'?Math.floor(j.progress*100)+'% unload · '+j.total+' ordered':j.total+' ordered');
 this.label(visual,j.phase==='en-route'||j.phase==='unloading'?deliveryText:stagedText,j.phase==='en-route'?visual.truck.root.position:j.phase==='unloading'?this.cargo.holder.position:pos);
 const n=install?Math.min(8,state.crew[j.dept]):0;
 while(visual.workers.length<n){const worker=this.worker(),carry=this.visual();visual.group.add(worker.group,carry.holder);visual.workers.push(worker);visual.carry.push(carry);}
 for(let i=0;i<visual.workers.length;i++){
 const w=visual.workers[i],cargo=visual.carry[i],part=visual.parts[j.installed];w.group.visible=i<n&&!!part;cargo.holder.visible=i===0&&i<n&&!!part;if(i>=n||!part)continue;
 const target=v(...part.p),structure=/^set-(headline|arena|lounge|expo|expo-drape|expo-island)$/.test(j.item.assetId),from=pos.clone().addScaledVector(side,(i%4-1.5)*.85);
 const work=structure?crewWorkingPoint(j.item,from,i):v(target.x,0,target.z).addScaledVector(side,.75+(i%4)*.55).addScaledVector(dir,Math.floor(i/4)*.65);
 const outward=work.clone().sub(v(j.item.x,0,j.item.z)).normalize(),start=structure?work.clone().addScaledVector(outward,1.1):from,f=clamp(j.progress*j.total-j.installed),t=smooth(f);
 // Each upcoming piece follows its ledger socket; crew stay on the
 // working surface while tall rigging pieces are lifted into their socket.
 const carryPos=start.clone().lerp(target,t);carryPos.y=target.y*t+.65*Math.sin(Math.PI*t);
 cargo.holder.position.copy(carryPos);cargo.holder.rotation.set(...(part.rotation??[0,0,0]));if(i===0)this.setAsset(cargo,part.id,part.size);
 const heading=work.clone().sub(start);w.group.position.copy(start).lerp(work,t);w.group.rotation.y=Math.atan2(heading.x,heading.z);
 const walk=Math.sin(state.time*9+i)*.35*Math.sin(Math.PI*t);w.left.rotation.x=walk;w.right.rotation.x=-walk;w.armL.rotation.x=-1.15;w.armR.rotation.x=-1.15;
 }
 }
 }
 focus(key:number){const j=this.jobs.get(key);if(!j)return null;if(this.currentTruckKey===key&&this.lift?.root.visible)return this.lift.root.position.clone().lerp(this.cargo.holder.visible||j.batchGroup.visible?this.cargo.holder.position:j.truck.root.position,.4).add(v(0,1.2,0));if(j.carry[0]?.holder.visible)return v(j.parts.reduce((s,p)=>s+p.p[0],0)/Math.max(1,j.parts.length),1.2,j.parts.reduce((s,p)=>s+p.p[2],0)/Math.max(1,j.parts.length));if(this.currentTruckKey===key)return j.truck.root.position.clone().add(v(0,1.3,0));return null;}
 clear(){for(const j of this.jobs.values())this.disposeJob(j);this.jobs.clear();this.active=false;if(this.lift)this.lift.root.visible=false;this.cargo.holder.visible=false;this.cargo.token++;this.cargo.id='';this.cargo.holder.clear();}
 dispose(){this.dead=true;this.clear();this.lift?.dispose();this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.group.removeFromParent();}
}
