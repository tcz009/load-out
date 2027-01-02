import {entranceArticulates,entrancePivot,CLOSED_ENTRANCE,type EntrancePivot,type EntrancePoseEntry} from '../festival/entrance-motion';
import {pitInstalled,pitVariant} from '../barrier/pit-placement';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import * as T from 'three';
import {VenueEffectKit} from '../render/venue-effect-kit';
import {audienceMesh,easeReveal,seenWhole} from '../render/event-scenery';
import {showCue,SHOW_COLORS,makeBeamTexture,makeGlowTexture,makeLightPool,showBeamMaterial,CrowdSpacing} from '../render/show-presentation';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KIT_COMPONENT_MODELS,KIT_MODEL_URLS} from '../truss/kit-bench';
import {kitModel,loadKitModels} from '../truss/kit-models';
import type {RigPart} from './blueprint-rigs';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {buildBlueprintInspectionModel} from '../truss/scene';
import {equipmentSnapshotGroup} from '../render/equipment-models';
import {BarArt,HungBar} from './hung-bar';
import {performers,type OnStage} from './performers';
import {FRONT,onSite,stageLamp,standing as inPools} from './rig-slots';
import {slotOf,partsFor,CREATIVE_BY_ID,isExpoStand,itemFootprint,type CreativeDraft,type CreativeItem} from './creative-plan';
import {COLOURS} from '../truss/flown-bar';
import {seedVenue,expoBays} from './venue-plan';
import {exhibitionTV,boothWash,boothWashTexture} from './exhibition-visuals';
import {CreativeLogisticsScene} from './creative-logistics-scene';
import type {LogisticsState} from './creative-logistics';
import type {Placement} from '../festival/festival-layout';
export type CreativeModel={shared:boolean;root:T.Group;size:T.Vector3;meshes:{geometry:T.BufferGeometry;material:T.Material|T.Material[];matrix:T.Matrix4;gatePivot?:{kind:EntrancePivot;point:T.Vector3}}[]};
type Model=CreativeModel;
type GateBatch={ids:string[];transforms:T.Matrix4[];moving:{mesh:T.InstancedMesh;matrix:T.Matrix4;kind:EntrancePivot;point:T.Vector3}[];last:string[]};
type CreativeBatch={indices:number[];meshes:T.InstancedMesh[];gates?:GateBatch};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export class CreativeScene{
 readonly group=new T.Group();private items=new Map<number,{group:T.Group; batches:CreativeBatch[];partCount:number;visible:number;/** a bar in a roof slot: its lights, motors and chains */hung?:HungBar}>();private barArt?:Promise<BarArt>;private desired=new Map<number,number>();private revisions=new Map<number,number>();private revisionSerial=0;private logistics=new CreativeLogisticsScene(id=>this.model(id));private models=new Map<string,Promise<Model>>();private dead=false;private readonly loader=new GLTFLoader();private effects=new T.Group();private venueFx=new VenueEffectKit();private beams:{mesh:T.Mesh;source:T.Vector3;target:T.Vector3;phase:number}[]=[];private logo?:T.Texture;private showStart:number|null=null;private revealPanels:T.Mesh[]=[];private audience?:ReturnType<typeof audienceMesh>;private showLights:T.PointLight[]=[];private expoWashes:T.Mesh[]=[];private expoWashMap?:T.Texture;private expoShow=false;private operationMode:"normal"|"fault"|"changeover"="normal";private operationDirty=false;private haze:T.Mesh[]=[];private pools:T.Mesh[]=[];private glows:T.Sprite[]=[];private showTextures:T.Texture[]=[];private reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 constructor(){this.group.add(this.effects,this.logistics.group,this.venueFx.group);}
 async model(id:string){let pending=this.models.get(id);if(pending)return pending;pending=(async()=>{const modelId=KIT_COMPONENT_MODELS[id]??id,url=FESTIVAL_MODEL_URLS[id]??(KIT_MODEL_URLS as Record<string,string>)[modelId];let root:T.Group;
 if(['heras_fence','fence_foot','cable_ramp'].includes(id))root=equipmentSnapshotGroup(id);else if(url){try{root=(await this.loader.loadAsync(url)).scene;}catch{root=buildBlueprintInspectionModel(id);}}else root=buildBlueprintInspectionModel(id);
 const box=new T.Box3().setFromObject(root),size=box.getSize(vec());root.position.sub(pitVariant(id)?vec(0,box.min.y,0):vec((box.min.x+box.max.x)/2,box.min.y,(box.min.z+box.max.z)/2));root.updateMatrixWorld(true);
 const meshes:Model['meshes']=[];root.traverse(o=>{if(o instanceof T.Mesh){const pivot=entranceArticulates(id)?entrancePivot(o):undefined;meshes.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone(),...(pivot?{gatePivot:{kind:pivot.kind,point:pivot.node.getWorldPosition(vec())}}:{})});}});const m={root,size,meshes,shared:['heras_fence','fence_foot','cable_ramp'].includes(id)};return m;})();this.models.set(id,pending);pending.catch(()=>this.models.delete(id));return pending;}
 /** Blueprint kit hung on its own joints, exactly as the Studio draws it; the
  * loose kit above is centred on the ground instead. */
 private rigModel(id:string):Promise<Model>{const key='rig:'+id;let pending=this.models.get(key);if(pending)return pending;pending=(async()=>{
  const modelId=KIT_COMPONENT_MODELS[id];if(modelId)await loadKitModels([modelId]);const fitted=modelId?kitModel(modelId):undefined,root=fitted?fitted.clone(true):buildBlueprintInspectionModel(id);root.updateMatrixWorld(true);
  const meshes:Model['meshes']=[];root.traverse(o=>{if(o instanceof T.Mesh)meshes.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()});});
  return {root,size:new T.Box3().setFromObject(root).getSize(vec()),meshes,shared:!!fitted};})();this.models.set(key,pending);pending.catch(()=>this.models.delete(key));return pending;}
 async build(item:CreativeItem,visibleCount=Infinity){
 const revision=++this.revisionSerial;this.revisions.set(item.key,revision);this.desired.set(item.key,visibleCount);
 const parts=partsFor(item),by=new Map<string,{part:RigPart;ordinal:number}[]>();
 parts.forEach((part,ordinal)=>{
  if(part.lamp)return;/* drawn with its own colour and aim, below */
  // Legacy 4.9m virtual hire banks retain original billing/stock and save IDs;
  // render five individual near-1m units instead of one stretched barrier.
  if(part.id==='mojo-front-barrier'&&part.size&&part.size[0]>4){
   const width=part.size[0]/5,angle=part.rotation?.[1]??0,c=Math.cos(angle),s=Math.sin(angle);
   const list=by.get('pit-straight-1m')??[];
   for(let k=0;k<5;k++){const offset=(k-2)*width;list.push({part:{...part,id:'pit-straight-1m',p:[part.p[0]+offset*c,part.p[1],part.p[2]-offset*s],size:undefined},ordinal});}
   by.set('pit-straight-1m',list);return;
  }
  const list=by.get(part.id)??[];list.push({part,ordinal});by.set(part.id,list);
 });
 const g=new T.Group(),batches:CreativeBatch[]=[];g.name=String(item.key);
 const ids=[...by.keys()];const current=()=>!this.dead&&this.revisions.get(item.key)===revision;
 for(let i=0;i<ids.length;i+=6){
 await Promise.all(ids.slice(i,i+6).map(async id=>{
 const list=by.get(id)!,template=await(list[0].part.turn?this.rigModel(id):this.model(id));if(!current())return;
 const dummy=new T.Object3D(),batch:CreativeBatch={indices:list.map(p=>p.ordinal),meshes:[]};if(entranceArticulates(id)&&!list[0].part.turn)batch.gates={ids:list.map(p=>item.key+':'+p.ordinal),transforms:[],moving:[],last:[]};
 for(const mesh of template.meshes){
 const im=new T.InstancedMesh(mesh.geometry,mesh.material,list.length);im.frustumCulled=false;
 list.forEach(({part:p},i)=>{dummy.position.set(...p.p);if(p.turn)dummy.quaternion.set(...p.turn);else dummy.quaternion.setFromEuler(new T.Euler(...(p.rotation??[0,0,0])));if(p.size)dummy.scale.set(p.size[0]/Math.max(.001,template.size.x),p.size[1]/Math.max(.001,template.size.y),p.size[2]/Math.max(.001,template.size.z));else dummy.scale.setScalar(1);dummy.updateMatrix();if(batch.gates&&!batch.gates.transforms[i])batch.gates.transforms[i]=dummy.matrix.clone();im.setMatrixAt(i,dummy.matrix.clone().multiply(mesh.matrix));});
 im.instanceMatrix.needsUpdate=true;im.count=0;g.add(im);batch.meshes.push(im);if(batch.gates&&mesh.gatePivot)batch.gates.moving.push({mesh:im,matrix:mesh.matrix,kind:mesh.gatePivot.kind,point:mesh.gatePivot.point});
 }batches.push(batch);}));
 if(!current())break;
 }
 if(!current()){this.disposeInstances(g);return;}
 const lamps=parts.flatMap(p=>p.lamp?[p.lamp]:[]);let hung:HungBar|undefined;
 if(lamps.length){const art=await(this.barArt??=BarArt.load().catch(e=>{this.barArt=undefined;throw e;}));if(!current()){this.disposeInstances(g);return;}hung=new HungBar(art,lamps);hung.root.position.set(item.x,item.height,item.z);hung.root.rotation.y=item.angle*Math.PI/180;hung.root.visible=false;g.add(hung.root);}
 this.drop(item.key);
 this.items.set(item.key,{group:g,batches,partCount:parts.length,visible:-1,hung});this.group.add(g);this.setInstalled(item.key,this.desired.get(item.key)??visibleCount);
 }
 setInstalled(key:number,count:number){
 this.desired.set(key,count);const entry=this.items.get(key);if(!entry)return;
 const next=Math.max(0,Math.min(entry.partCount,Math.floor(count)));if(entry.visible===next)return;entry.visible=next;if(entry.hung)entry.hung.root.visible=next>=entry.partCount;
 for(const batch of entry.batches){let lo=0,hi=batch.indices.length;while(lo<hi){const mid=(lo+hi)>>>1;if(batch.indices[mid]<next)lo=mid+1;else hi=mid;}for(const mesh of batch.meshes)mesh.count=lo;}
 }
 bounds(key:number){const entry=this.items.get(key);if(!entry||entry.visible===0)return undefined;const box=new T.Box3();const matrix=new T.Matrix4();for(const b of entry.batches)for(const m of b.meshes){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();if(!m.geometry.boundingBox)continue;for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);box.union(m.geometry.boundingBox.clone().applyMatrix4(matrix));}}return box.isEmpty()?undefined:box;}
 setVisible(key:number,visible:boolean){const entry=this.items.get(key);if(entry)entry.group.visible=visible;}
 transformPreview(key:number,item:CreativeItem){const entry=this.items.get(key);if(!entry)return;entry.group.position.set(item.x,item.height,item.z);entry.group.rotation.y=item.angle*Math.PI/180;}
 /** Update only moving mesh instances. Static lane housings stay batched. */
 setEntrancePoses(poses:readonly EntrancePoseEntry[]){
  const byId=new Map(poses.map(p=>[p.id,p]));
  for(const item of this.items.values())for(const batch of item.batches){const gates=batch.gates;if(!gates)continue;
   gates.ids.forEach((id,i)=>{const p=byId.get(id)??CLOSED_ENTRANCE,sig=[p.front,p.rear,p.rotor].map(a=>a.toFixed(4)).join(':');if(gates.last[i]===sig)return;gates.last[i]=sig;
    for(const m of gates.moving){const point=m.point,delta=new T.Matrix4().makeTranslation(point.x,point.y,point.z).multiply(new T.Matrix4().makeRotationY(p[m.kind])).multiply(new T.Matrix4().makeTranslation(-point.x,-point.y,-point.z));m.mesh.setMatrixAt(i,gates.transforms[i].clone().multiply(delta).multiply(m.matrix));m.mesh.instanceMatrix.needsUpdate=true;}
   });
  }
 }
 logisticsFocus(key:number){return this.logistics.focus(key);}
 logisticsMoving(){return this.logistics.moving;}
 updateLogistics(state:LogisticsState,draft:CreativeDraft){for(const j of state.jobs)this.setInstalled(j.key,j.installed);this.logistics.update(state,draft);}
 private disposeInstances(g:T.Group){g.traverse(m=>{if(m instanceof T.InstancedMesh)m.dispose();});g.removeFromParent();g.clear();}
 private drop(key:number){const o=this.items.get(key);if(o){o.hung?.dispose();this.disposeInstances(o.group);this.items.delete(key);}}
 remove(key:number){this.revisions.delete(key);this.desired.delete(key);this.drop(key);}
 clear(){for(const k of [...this.revisions.keys()])this.remove(k);this.logistics.clear();}
 private disposeModel(m:Model){if(m.shared)return;const mats=new Set<T.Material>(),geo=new Set<T.BufferGeometry>(),tex=new Set<T.Texture>();for(const o of m.meshes){geo.add(o.geometry);for(const mat of Array.isArray(o.material)?o.material:[o.material]){mats.add(mat);for(const t of Object.values(mat))if(t instanceof T.Texture)tex.add(t);}}geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());tex.forEach(t=>t.dispose());}
 operationLook(mode:"normal"|"fault"|"changeover"){this.operationDirty=this.operationMode!==mode;this.operationMode=mode;}
 setScenicAudienceVisible(visible:boolean){if(this.audience)this.audience.group.visible=visible;}
 stopShow(){this.barsLit=false;for(const o of this.items.values())o.hung?.light(0);this.venueFx.stop();this.operationMode="normal";this.operationDirty=false;if(this.audience){this.audience.group.removeFromParent();this.audience.owned.forEach(o=>o.dispose());this.audience=undefined;}for(const m of this.effects.children){m.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.userData.logoTexture instanceof T.Texture)o.userData.logoTexture.dispose();for(const mat of Array.isArray(o.material)?o.material:[o.material])mat.dispose();}else if(o instanceof T.Sprite)o.material.dispose();});}this.effects.clear();this.beams=[];this.revealPanels=[];this.showLights=[];this.expoWashes=[];this.expoWashMap?.dispose();this.expoWashMap=undefined;this.expoShow=false;this.haze=[];this.pools=[];this.glows=[];for(const t of this.showTextures)t.dispose();this.showTextures=[];this.showStart=null;this.logo?.dispose();this.logo=undefined;}
 private barsLit=false;
 show(d:CreativeDraft){this.stopShow();this.barsLit=true;/* a player's own bar: which stage it is over, and where its beams come down */const bars=d.items.flatMap(bar=>{const at=slotOf(d.items,bar);return at?[{stage:at.stage,lamps:partsFor(bar).flatMap(p=>p.lamp?[p.lamp]:[])}]:[];}),barOver=(s:CreativeItem)=>bars.find(b=>b.stage===s);this.logo=new T.TextureLoader().load(PUBLIC_BASE_URL+'assets/blueprint-kit/images/cockney-entertainment-led-wall.png');this.logo.colorSpace=T.SRGBColorSpace;
 const parts=d.items.flatMap(partsFor),stages=d.items.filter(i=>CREATIVE_BY_ID[i.assetId].tags.includes('stage')),colors=SHOW_COLORS;
 const fixtureVenue=seedVenue(d.seed,d.family);
 const installed=d.items.flatMap(item=>partsFor(item).slice(0,Math.max(0,this.items.get(item.key)?.visible??0)));
 this.venueFx.start(installed.map(p=>({id:p.id,position:p.p,yaw:p.rotation?.[1]??0})),
   {minX:-fixtureVenue.width/2,maxX:fixtureVenue.width/2,minY:0,maxY:d.family==='arena'?14:d.family==='expo'?8:25,minZ:-fixtureVenue.length/2,maxZ:fixtureVenue.length/2},
   {mobile:typeof matchMedia!=='undefined'&&matchMedia('(max-width:760px)').matches,reducedMotion:this.reduced,openAir:d.family!=='arena'&&d.family!=='expo'});
 if(d.family==='expo'){this.showExhibition(d,parts);return;}
 const beamMap=makeBeamTexture(),glowMap=makeGlowTexture();this.showTextures.push(beamMap,glowMap);
 const most=Math.max(0,18-bars.reduce((n,b)=>n+b.lamps.length,0)),candidates=parts.filter(p=>!p.lamp&&!p.id.startsWith('prolight-')&&p.id.includes('light')&&!/desk|case|cable|stillage|stand/.test(p.id)),buckets=stages.map(()=>[] as Placement[]);
 for(const p of candidates){if(!stages.length)break;let nearest=0,dist=Infinity;stages.forEach((s,i)=>{const d=Math.hypot(s.x-p.p[0],s.z-p.p[2]);if(d<dist){dist=d;nearest=i;}});buckets[nearest].push(p);}
 // Interleave fixtures by stage so the secondary stage is not left dark.
 const lights:Placement[]=[];if(stages.length){for(let r=0;lights.length<most&&buckets.some(b=>b.length>r);r++){for(const b of buckets)if(b[r]&&lights.length<most)lights.push(b[r]);}}else lights.push(...candidates.slice(0,most));
 for(const [i,p] of lights.entries()){
 const source=vec(...p.p).add(vec(0,.25,0)),stage=[...stages].sort((a,b)=>Math.hypot(a.x-p.p[0],a.z-p.p[2])-Math.hypot(b.x-p.p[0],b.z-p.p[2]))[0],yaw=(stage?.angle??0)*Math.PI/180,target=source.clone().add(vec(Math.sin(yaw)*5,-Math.max(.4,p.p[1]),Math.cos(yaw)*5));
 const mesh=new T.Mesh(new T.ConeGeometry(1,1,12,1,true),showBeamMaterial(beamMap,colors[i%4]));this.effects.add(mesh);this.beams.push({mesh,source,target,phase:i*.9});
 const gm=new T.SpriteMaterial({map:glowMap,color:colors[i%4],transparent:true,opacity:0,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});const glow=new T.Sprite(gm);glow.position.copy(source);glow.scale.set(.78,.78,1);this.effects.add(glow);this.glows.push(glow);
 }
 // Bounded local fills per stage. These are scenic illumination only and are
 // never added to the kit manifest, wages or construction checks.
 for(const [i,stage] of stages.slice(0,4).entries()){
  const own=barOver(stage);
  if(own){
   // The same two real lights as any stage, brought down to the player's own beams and colours, and small enough not to wash over the others.
   for(const l of own.lamps.length>2?[own.lamps[0],own.lamps[own.lamps.length-1]]:own.lamps){const s=stageLamp(l),p=onSite(s.pool,stage),k=new T.PointLight(COLOURS[l.colour].hex,0,5.5,1.5);k.position.set(p.x,stage.height+FRONT.deck+2.7,p.z);this.effects.add(k);this.showLights.push(k);}
   continue;
  }
  if(!buckets[stages.indexOf(stage)]?.length)continue;
  const yaw=stage.angle*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),small=stage.assetId==='set-lounge',deck=small?1.05:1.95;
  for(const side of [-1,1]){const x=side*(small?2.2:5),z=small?2.5:4.5,color=side===-1?colors[i%4]:0xffc477;
    const world=(x:number,y:number,z:number)=>vec(stage.x+x*c+z*s,stage.height+y,stage.z-x*s+z*c);
    const p=world(x,deck+(small?2.2:4),z),l=new T.PointLight(color,0,small?13:21,1.5);l.position.copy(p);this.effects.add(l);this.showLights.push(l);
    const deckP=world(x,deck+.19,1);const pool=makeLightPool(glowMap,color,deckP.x,deckP.y,deckP.z,small?5:7,small?4.3:7,yaw);this.effects.add(pool);this.pools.push(pool);
  }
 }
 const panels=parts.filter(p=>p.screen||p.id.startsWith('screen-tv-')||p.id==='led-cabinet-500'||p.id==='led-cabinet-1000');for(const p of panels){const size=p.size??[1,.62,.14],t=this.logo.clone();t.needsUpdate=true;if(p.screen){t.repeat.set(1/p.screen.cols,1/p.screen.rows);t.offset.set((p.screen.panel%p.screen.cols)/p.screen.cols,Math.floor(p.screen.panel/p.screen.cols)/p.screen.rows);}const mesh=new T.Mesh(new T.PlaneGeometry(size[0]*.96,size[1]*.93),new T.MeshBasicMaterial({map:t,side:T.DoubleSide,transparent:true,opacity:0,toneMapped:false}));mesh.userData.logoTexture=t;const r=p.rotation?.[1]??0;mesh.position.set(p.p[0]+Math.sin(r)*(size[2]/2+.04),p.p[1]+size[1]/2,p.p[2]+Math.cos(r)*(size[2]/2+.04));mesh.rotation.y=r;this.effects.add(mesh);this.revealPanels.push(mesh);}
 // Distinct audiences: standing behind the nearest local section of
 // front-of-stage protection, and seated at the actual chairs (not a
 // duplicated standing audience). Keep the pit clear in rotated venues.
 const seats=parts.filter(p=>p.id.includes('chair')&&!p.id.includes('trolley')),people:{position:T.Vector3;seated:boolean;yaw?:number}[]=[],venue=seedVenue(d.seed,d.family);
 const spacing=new CrowdSpacing(.72),seatSpacing=new CrowdSpacing(.72),barriers=parts.filter(p=>p.id==='mojo-front-barrier'||pitInstalled(p.id));
 for(const q of seats){seatSpacing.add(q.p[0],q.p[2]);people.push({position:vec(...q.p),seated:true,yaw:q.rotation?.[1]??Math.PI});}
 const solidItems=d.items.filter(i=>!CREATIVE_BY_ID[i.assetId].overlay&&!pitInstalled(i.assetId)&&!/flooring|trackway|cable|seat|chair|barrier|set-pit|base-plate/.test(i.assetId));
 const occupied=(i:CreativeItem,x:number,z:number)=>{const r=i.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r),dx=x-i.x,dz=z-i.z,[w,l]=itemFootprint(i);return Math.abs(dx*c-dz*s)<w/2+.34&&Math.abs(dx*s+dz*c)<l/2+.34;};
 // Distribute the limited crowd budget across stages, not just the first one:
 // a full seated bank remains seated; standing people follow the venue yaw.
 const standingBudget=Math.max(0,Math.floor((900-people.length)/Math.max(1,stages.length)));let standing=0;
 for(const p of stages){
 const r=p.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r),isLounge=p.assetId==='set-lounge';
 const local=(x:number,z:number)=>[(x-p.x)*c-(z-p.z)*s,(x-p.x)*s+(z-p.z)*c];
 const hasLocalSeats=seats.some(q=>{const [x,z]=local(q.p[0],q.p[2]);return Math.abs(x)<10&&z>2&&z<20;});
 if(isLounge&&hasLocalSeats)continue;
 const distances=barriers.map(q=>local(q.p[0],q.p[2])).filter(([x,z])=>Math.abs(x)<14&&z>4&&z<24).map(([,z])=>z);
 const start=Math.max(isLounge?6.2:8,...distances)+1.4,rows=isLounge?6:21,cols=isLounge?15:29;let staged=0;
 for(let row=0;row<rows&&standing<900&&staged<standingBudget;row++)for(let col=0;col<cols&&standing<900&&staged<standingBudget;col++){
 const x=(col-(cols-1)/2)*.68+(row%2?.12:-.12)+Math.sin(col*31+row*13+p.key)*.077,z=start+row*.74+Math.cos(row*17+col*11+p.key)*.09,px=p.x+x*c+z*s,pz=p.z-x*s+z*c;
 if(Math.abs(x)<.42&&row>2||Math.abs(px)>=venue.width/2-1||Math.abs(pz)>=venue.length/2-1)continue;
 if(seatSpacing.near(px,pz,.65)||spacing.near(px,pz,.53)||solidItems.some(i=>occupied(i,px,pz)))continue;
 // Prevent overlap with other stages' scenic zones/pits in rotated layouts.
 if(stages.some(q=>{if(q===p)return false;const rr=q.angle*Math.PI/180,dx=px-q.x,dz=pz-q.z,side=dx*Math.cos(rr)-dz*Math.sin(rr),front=dx*Math.sin(rr)+dz*Math.cos(rr);return Math.abs(side)<12&&front>-8&&front<10;}))continue;
 spacing.add(px,pz);people.push({position:vec(px,0,pz),seated:false,yaw:r+Math.PI});staged++;standing++;}
 }
 // A soft, low fog texture at each powered stage helps the light shafts
 // read in the night reveal; no solid fog volumes or hard-edged puffs.
 if(stages.length&&typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');if(ctx){const grad=ctx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(185,205,255,.7)');grad.addColorStop(.5,'rgba(185,205,255,.25)');grad.addColorStop(1,'rgba(185,205,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);for(const stage of stages.filter((q,i)=>buckets[i]?.length||barOver(q)).slice(0,4)){const t=new T.CanvasTexture(canvas),m=new T.Mesh(new T.PlaneGeometry(stage.assetId==='set-lounge'?11:22,7),new T.MeshBasicMaterial({map:t,color:0x8dbffc,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));m.userData.logoTexture=t;m.rotation.x=-Math.PI/2;m.rotation.z=stage.angle*Math.PI/180;m.position.set(stage.x,stage.height+(stage.assetId==='set-lounge'?1.1:2.16),stage.z);m.userData.baseY=m.position.y;this.effects.add(m);this.haze.push(m);}}}
 const on:OnStage[]=[];for(const stage of stages.slice(0,4)){const own=barOver(stage);if(own){for(const t of inPools(own.lamps.map(l=>l.target))){const p=onSite(t,stage);on.push({position:vec(p.x,stage.height+FRONT.deck,p.z),yaw:stage.angle*Math.PI/180});}continue;}const a=stage.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),deck=stage.assetId==='set-lounge'?1.05:1.95,z=stage.assetId==='set-lounge'?1.85:3.4;
 for(const x of stage.assetId==='set-lounge'?[0]:[-3.1,0,3.1])on.push({position:vec(stage.x+x*c+z*s,stage.height+deck+.16,stage.z-x*s+z*c),yaw:a});}
 people.push(...performers(on));
 this.audience=seenWhole(audienceMesh(people,d.seed));this.effects.add(this.audience.group);

 }
 private showExhibition(d:CreativeDraft,parts:Placement[]){
 this.expoShow=true;const venue=seedVenue(d.seed,'expo'),bays=expoBays(d.seed),seats=parts.filter(p=>p.id.includes('chair')&&!p.id.includes('trolley')),visitors:{position:T.Vector3;seated:boolean;yaw:number}[]=[];
 // Numbered builds use their actual stand centre; legacy free builds
 // still use their placed stand and never gain uninstalled booth stock.
 const booths=d.items.filter(i=>isExpoStand(i.assetId)||CREATIVE_BY_ID[i.assetId].tags.includes('expo')).map(i=>({x:i.x,z:i.z,yaw:i.angle*Math.PI/180,key:i.key}));
 if(!booths.length){for(const b of bays)if(parts.some(p=>/expo-shell-panel|pipe-drape-black|expo-fascia/.test(p.id)&&Math.hypot(p.p[0]-b.x,p.p[2]-b.z)<3.1))booths.push({x:b.x,z:b.z,yaw:0,key:b.id});}
 for(const p of parts){const tv=exhibitionTV(p,this.logo!);if(tv){this.effects.add(tv);this.revealPanels.push(tv);}}
 this.expoWashMap=boothWashTexture();
 for(const [i,booth] of booths.entries()){
 const c=Math.cos(booth.yaw),s=Math.sin(booth.yaw),inside=(p:Placement)=>Math.hypot(p.p[0]-booth.x,p.p[2]-booth.z)<3.3;
 const fixtures=parts.filter(p=>!p.id.startsWith('prolight-')&&inside(p)&&(/expo-rail-spot|light-|uplight/.test(p.id))&&!/case|stand|desk/.test(p.id));
 if(fixtures.length){const wash=boothWash(booth.x,booth.z,this.expoWashMap);this.effects.add(wash);this.expoWashes.push(wash);if(i<5){const l=new T.PointLight(0xffefd5,0,9,1.45);l.position.set(booth.x,3.1,booth.z);this.effects.add(l);this.showLights.push(l);}}
 for(let k=0;k<7;k++){
 const x=(k%4-1.5)*.62+Math.sin(k*12+booth.key)*.17,z=2.9+Math.floor(k/4)*1.0+Math.cos(k*21+booth.key)*.14,px=booth.x+x*c+z*s,pz=booth.z-x*s+z*c;
 if(Math.abs(px)>venue.width/2-6||Math.abs(pz)>venue.length/2-8)continue;
 if(booths.some(b=>b!==booth&&Math.abs(px-b.x)<2.4&&Math.abs(pz-b.z)<2.4)||visitors.some(v=>Math.hypot(v.position.x-px,v.position.z-pz)<.6)||seats.some(q=>Math.hypot(q.p[0]-px,q.p[2]-pz)<.7))continue;
 visitors.push({position:vec(px,0,pz),seated:false,yaw:booth.yaw+Math.PI+(k%3-1)*.24});}
 }
 for(const p of seats)visitors.push({position:vec(...p.p),seated:true,yaw:p.rotation?.[1]??Math.PI});
 this.audience=seenWhole(audienceMesh(visitors,d.seed));this.effects.add(this.audience.group);
 }
 tick(t:number){
 if(this.reduced&&this.showStart!==null&&!this.operationDirty)return this.logistics.active;this.operationDirty=false;if((this.effects.children.length||this.venueFx.active)&&this.showStart===null)this.showStart=t;const elapsed=this.showStart===null?0:Math.max(0,t-this.showStart),cue=showCue(elapsed,this.reduced),power=cue.power*(this.operationMode==='changeover'?.42:1),sweep=cue.beam*(this.operationMode==='changeover'?.18:1),motion=this.reduced?0:t;
 const venueFxChanged=this.venueFx.tick(elapsed,power);
 this.revealPanels.forEach((m,i)=>{(m.material as T.MeshBasicMaterial).opacity=(this.reduced?1:this.expoShow?easeReveal((elapsed-.25-Math.min(.5,i*.012))/.8):cue.screen)*(this.operationMode==='fault'?.12:this.operationMode==='changeover'?.45:1);});
 this.audience?.reveal(cue.audience);
 this.showLights.forEach(l=>l.intensity=power*(this.expoShow?15:l.distance<=13?54:84));this.expoWashes.forEach(m=>(m.material as T.MeshBasicMaterial).opacity=.48*power);
 this.pools.forEach(m=>{m.visible=power>0;(m.material as T.MeshBasicMaterial).opacity=power*.56;});
 if(this.barsLit)for(const o of this.items.values())o.hung?.light(sweep);
 this.glows.forEach((m,i)=>m.material.opacity=power*(.73+.10*Math.cos(motion*1.2+i)));
 for(const m of this.haze){(m.material as T.MeshBasicMaterial).opacity=sweep*.33;m.position.y=(Number(m.userData.baseY)||.4)+Math.sin(motion*.8)*.08;}
 for(const b of this.beams){const end=b.target.clone().add(vec(Math.sin(motion*.68+b.phase)*2.0,0,Math.cos(motion*.51+b.phase)*.85)),v=b.source.clone().sub(end);b.mesh.position.copy(b.source).lerp(end,.5);b.mesh.quaternion.setFromUnitVectors(vec(0,1,0),v.clone().normalize());b.mesh.scale.set(1.08,v.length(),1.08);(b.mesh.material as T.MeshBasicMaterial).opacity=sweep*(.16+.026*Math.sin(motion*.8+b.phase));}
 return venueFxChanged||this.effects.children.length>0||this.logistics.active;
 }

 dispose(){if(this.dead)return;this.dead=true;this.clear();this.logistics.dispose();this.stopShow();void this.barArt?.then(a=>a.dispose()).catch(()=>{});this.venueFx.dispose();for(const pending of this.models.values())void pending.then(m=>this.disposeModel(m)).catch(()=>{});this.models.clear();this.group.removeFromParent();}
}
