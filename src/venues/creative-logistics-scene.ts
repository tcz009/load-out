/** Visualise the authoritative work ledger; no separate inventory or time clock. */
import * as T from 'three';
import {buildFlatbed,buildForklift,type FlatbedRig,type ForkliftRig} from '../forklift/forklift-rigs';
import {FLATBEDS,FORKLIFTS} from '../forklift/forklift-data';
import {FESTIVAL_TRANSPORT} from '../festival/festival-kit';
import {partsFor,type CreativeDraft} from './creative-plan';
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
type JobVisual={slot:number;truck:FlatbedRig;group:T.Group;stock:ModelVisual;stockUnits:ModelVisual[];truckUnits:ModelVisual[];carry:ModelVisual[];workers:Worker[];parts:Placement[];carrier:string|null;label:T.Sprite;canvas:HTMLCanvasElement;labelText:string};
export class CreativeLogisticsScene{
 readonly group=new T.Group();active=false;
 private lift?:ForkliftRig;private liftKind='';
 private cargo=this.visual();private jobs=new Map<number,JobVisual>();private dead=false;
 private geometries=new Set<T.BufferGeometry>();private materials=new Set<T.Material>();
 private workerMat=new Map<number,T.MeshStandardMaterial>();
 private currentTruckKey:number|null=null;private readonly expoRoutes=new Map<number,T.CatmullRomCurve3>();private venue?:ReturnType<typeof seedVenue>;private venueKey='';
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
 return FESTIVAL_TRANSPORT.find(c=>c.contents.length===counts.size&&c.contents.length>0&&c.contents.every(x=>counts.get(x.componentId)===x.count))?.id??null;
 }
 private createJob(j:LogisticsJob):JobVisual{
 const used=new Set([...this.jobs.values()].map(x=>x.slot));let slot=0;while(used.has(slot))slot++;const truck=buildFlatbed(this.venue?.family==='expo'?FLATBEDS.flatbed75:FLATBEDS.rigid18);this.group.add(truck.root);void truck.loadFleetModel();const group=new T.Group(),stock=this.visual(),parts=partsFor(j.item),canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mat=new T.SpriteMaterial({map:texture,depthTest:false,transparent:true});const label=new T.Sprite(mat);label.scale.set(5.3,1,1);group.add(stock.holder,label);this.group.add(group);
 return {slot,truck,group,stock,stockUnits:[],truckUnits:[],carry:[],workers:[],parts,carrier:this.carrier(parts),label,canvas,labelText:''};
 }
 private label(j:JobVisual,text:string,at:T.Vector3){j.label.position.copy(at).add(v(0,2.5,0));if(text===j.labelText)return;j.labelText=text;const c=j.canvas.getContext('2d');if(!c)return;c.clearRect(0,0,512,96);c.fillStyle='rgba(15,26,48,.9)';c.fillRect(2,4,508,88);c.fillStyle='#ffdc59';c.font='bold 25px sans-serif';c.textAlign='center';c.fillText('CREW STOCK',256,32);c.fillStyle='#fff';c.font='23px sans-serif';c.fillText(text,256,67,490);j.label.material.map!.needsUpdate=true;}
 private exactBatch(j:JobVisual){return j.parts.length<=24&&j.parts.every(p=>p.id===j.parts[0]?.id);}
 private stockBatch(j:JobVisual,units:ModelVisual[],from:number,to:number,parent:T.Object3D,origin:T.Vector3,yaw:number){
 const length=Math.min(j.parts.length,Math.max(0,to-from));while(units.length<length){const visual=this.visual();parent.add(visual.holder);units.push(visual);}
 for(let i=0;i<units.length;i++){const u=units[i],p=j.parts[from+i];u.holder.visible=i<length&&!!p;if(i>=length||!p)continue;this.setAsset(u,p.id,p.size);
 const floor=/flooring|trackway|deck/.test(p.id),barrier=/barrier|fence/.test(p.id),chair=/chair/.test(p.id),nested=barrier||chair;
 // The drawing groups actual pieces, without multiplying the catalogue
 // stock. Panels are stacked; nested barriers/chairs face along the bed.
 const local=v(nested?(i%12-5.5)*.14:floor?0:(i%3-1)*.75,floor?i*.095:0,nested?Math.floor(i/12)*1.7:floor?0:Math.floor(i/3)*.75);
 local.applyAxisAngle(v(0,1,0),yaw);u.holder.position.copy(origin).add(local);u.holder.rotation.set(0,yaw+(barrier?Math.PI/2:0),0);
 }
 }
 private disposeJob(j:JobVisual){j.group.removeFromParent();j.truck.root.removeFromParent();j.truck.dispose();j.label.material.map?.dispose();j.label.material.dispose();for(const vis of [j.stock,...j.stockUnits,...j.truckUnits,...j.carry]){vis.token++;vis.holder.clear();}for(const w of j.workers)w.group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();this.geometries.delete(o.geometry);}});j.group.clear();}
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
 const berth=(slot:number)=>expo?exhibitionBerth(venue,slot):bay.clone().addScaledVector(dir,2).addScaledVector(side,slot*5.3);
 const stockFor=(slot:number)=>expo?exhibitionStock(venue,slot):berth(slot).addScaledVector(dir,6).addScaledVector(side,2);
 // The common service door is on the positive-Z wall. Approach in its
 // own lane, cross the service apron only after entering, then turn into
 // the reserved berth. Reverse the same continuous route for departure.
 const expoRoute=(slot:number)=>{let route=this.expoRoutes.get(slot);if(!route){route=exhibitionTruckRoute(venue,slot);this.expoRoutes.set(slot,route);}return route;};

 // Create stable berths before the transport pass. Each truck remains
 // parked beside its batch until the authoritative departure starts.
 for(const job of jobs){if(!this.jobs.has(job.key))this.jobs.set(job.key,this.createJob(job));const visual=this.jobs.get(job.key)!;visual.truck.root.visible=true;visual.truck.root.position.copy(berth(visual.slot));visual.truck.root.rotation.y=Math.atan2(dir.x,dir.z);}

 if(truckJob){
 this.ensureLift(draft.family==='park'||draft.family==='field');const visual=this.jobs.get(truckJob.key)!,truck=visual.truck,lift=this.lift!,p=clamp(truckJob.progress),park=berth(visual.slot),entry=park.clone().addScaledVector(dir,-12),pickup=park.clone().addScaledVector(side,3),stockAt=stockFor(visual.slot);
 truck.root.visible=true;truck.root.rotation.y=Math.atan2(dir.x,dir.z);
 if(expo&&(truckJob.phase==='en-route'||truckJob.phase==='departing')){const route=expoRoute(visual.slot),u=truckJob.phase==='departing'?1-smooth(p):smooth(p),tangent=route.getTangentAt(u);truck.root.position.copy(route.getPointAt(u));truck.root.rotation.y=Math.atan2(tangent.x,tangent.z);}
 else if(truckJob.phase==='en-route')truck.root.position.copy(entry).lerp(park,smooth(p));
 else if(truckJob.phase==='departing')truck.root.position.copy(park).lerp(entry.clone().addScaledVector(dir,-10),smooth(p));
 else truck.root.position.copy(park);
 truck.setWheelRoll((truckJob.phase==='unloading'?0:truckJob.phase==='departing'?-p:p)*22);
 lift.root.visible=truckJob.phase==='unloading';
 const first=visual.parts[0];if(first){
 this.setAsset(this.cargo,this.exactBatch(visual)?first.id:(visual.carrier??first.id),!this.exactBatch(visual)&&visual.carrier?undefined:first.size);
 const deck=truck.deckSurfaceY(0,1);const cargoStart=truck.root.position.clone().add(v(0,deck,0));
 this.cargo.holder.visible=truckJob.phase==='unloading'||(!this.exactBatch(visual)&&truckJob.phase==='en-route');
 if(truckJob.phase==='unloading'){
 // Drive to the loading side, pick, reverse clear, travel to the stock
 // drop and lower. The single visible lift is a labelled batch summary.
 const face=side.clone().negate(),at=pickup.clone().addScaledVector(side,2*(1-smooth(p/.22)));
 const carrying=p>=.29,pickPos=cargoStart.clone().lerp(stockAt.clone().add(v(0,.32,0)),smooth((p-.29)/.55));
 if(carrying){at.copy(pickPos).addScaledVector(side,3);at.y=0;}
 const liftHeight=carrying?Math.max(.0,pickPos.y-.34):deck-.34;
 const liftAmount=clamp(liftHeight/lift.liftTravel);lift.root.position.copy(at);lift.root.rotation.y=Math.atan2(face.x,face.z);lift.carriage.position.y=.34+liftAmount*lift.liftTravel;
 lift.syncFleet({steer:0,roll:p*18,lift:liftAmount,tilt:0,shift:0});lift.setBeaconGlow(.5+.5*Math.sin(state.time*5));
 this.cargo.holder.position.copy(carrying?pickPos:cargoStart);this.cargo.holder.rotation.y=truck.root.rotation.y;
 }else{this.cargo.holder.position.copy(cargoStart);this.cargo.holder.rotation.y=truck.root.rotation.y;}
 if(this.exactBatch(visual)){const remaining=truckJob.phase==='departing'?0:truckJob.total-truckJob.delivered;const inTransit=truckJob.phase==='unloading'&&p>.29&&p<.87&&remaining>0;this.stockBatch(visual,visual.truckUnits,truckJob.delivered+(inTransit?1:0),truckJob.delivered+remaining,visual.group,cargoStart,truck.root.rotation.y);this.cargo.holder.visible=inTransit;}
 }

 }else{if(this.lift)this.lift.root.visible=false;this.cargo.holder.visible=false;}
 for(const j of jobs){
 let visual=this.jobs.get(j.key);if(!visual){visual=this.createJob(j);this.jobs.set(j.key,visual);}
 // Stock remains in a separate service strip, allocated per active job.
 const pos=stockFor(visual.slot);
 const install=j.phase==='installing',remaining=j.delivered-j.installed,next=visual.parts[Math.min(j.installed,visual.parts.length-1)];
 visual.stock.holder.position.copy(pos);visual.stock.holder.rotation.y=0;
 visual.stock.holder.visible=remaining>0&&j.phase!=='unloading'&&!!next&&!this.exactBatch(visual);
 if(this.exactBatch(visual)){this.stockBatch(visual,visual.stockUnits,j.installed,j.delivered,visual.group,pos,Math.atan2(dir.x,dir.z));if(j.phase!=='en-route'&&j.phase!=='unloading')for(const u of visual.truckUnits)u.holder.visible=false;}
 if(next){this.setAsset(visual.stock,visual.carrier&&j.installed===0?visual.carrier:next.id,visual.carrier&&j.installed===0?undefined:next.size);}
 // Explicit label: when the carrier does not match, one model stands for
 // the counted delivery batch (never claim all pieces fit on a single vehicle).
 visual.label.visible=j.phase!=='departing'&&(remaining>0||j.phase==='en-route'||j.phase==='unloading');
 const stagedText=(this.exactBatch(visual)?'':visual.carrier?'':'Batch sample · ')+remaining+' remaining';
 const deliveryText=(this.exactBatch(visual)?'':visual.carrier?'':'Batch delivery · ')+j.delivered+'/'+j.total+' delivered';
 this.label(visual,j.phase==='en-route'||j.phase==='unloading'?deliveryText:stagedText,j.phase==='en-route'?visual.truck.root.position:pos);
 const n=install?Math.min(8,state.crew[j.dept]):0;
 while(visual.workers.length<n){const worker=this.worker(),carry=this.visual();visual.group.add(worker.group,carry.holder);visual.workers.push(worker);visual.carry.push(carry);}
 for(let i=0;i<visual.workers.length;i++){
 const w=visual.workers[i],cargo=visual.carry[i],part=visual.parts[j.installed];w.group.visible=i<n&&!!part;cargo.holder.visible=i===0&&i<n&&!!part;if(i>=n||!part)continue;
 const target=v(...part.p),start=pos.clone().addScaledVector(side,(i%4-1.5)*.85),f=clamp(j.progress*j.total-j.installed),t=smooth(f);
 // Each upcoming piece follows its ledger socket; crew stay on the
 // working surface while tall rigging pieces are lifted into their socket.
 const carryPos=start.clone().lerp(target,t);carryPos.y=target.y*t+.65*Math.sin(Math.PI*t);
 cargo.holder.position.copy(carryPos);cargo.holder.rotation.set(...(part.rotation??[0,0,0]));if(i===0)this.setAsset(cargo,part.id,part.size);
 const heading=target.clone().sub(start);w.group.position.copy(start).lerp(v(target.x,0,target.z),t).addScaledVector(side,.75+(i%4)*.55).addScaledVector(dir,Math.floor(i/4)*.65);w.group.rotation.y=Math.atan2(heading.x,heading.z);
 const walk=Math.sin(state.time*9+i)*.35*Math.sin(Math.PI*t);w.left.rotation.x=walk;w.right.rotation.x=-walk;w.armL.rotation.x=-1.15;w.armR.rotation.x=-1.15;
 }
 }
 }
 focus(key:number){const j=this.jobs.get(key);if(!j)return null;if(this.currentTruckKey===key&&this.lift?.root.visible)return this.lift.root.position.clone().lerp(this.cargo.holder.visible?this.cargo.holder.position:j.truck.root.position,.4).add(v(0,1.2,0));if(j.carry[0]?.holder.visible)return j.carry[0].holder.position.clone().lerp(j.workers[0].group.position,.4).add(v(0,.8,0));if(this.currentTruckKey===key)return j.truck.root.position.clone().add(v(0,1.3,0));return null;}
 clear(){for(const j of this.jobs.values())this.disposeJob(j);this.jobs.clear();this.active=false;if(this.lift)this.lift.root.visible=false;this.cargo.holder.visible=false;this.cargo.token++;this.cargo.id='';this.cargo.holder.clear();}
 dispose(){this.dead=true;this.clear();this.lift?.dispose();this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.group.removeFromParent();}
}
