import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {human,pose} from '../barrier/barrier-shift';
import type {Pose,TicketId} from './training';
export const YARD_CELL=2.05;
export const YARD_LEVEL=1.15;
const bp=(id:string)=>PUBLIC_BASE_URL+'assets/blueprint-kit/models/'+id+'.glb';
export const PLANT_NATIVE_ASSETS={height:bp('site-mobile-tower'),forklift:'F25',telehandler:'T9',scissor:bp('site-scissor-lift'),cherry:TOURING_MODEL_URLS['v3-boom-lift'],crane:TOURING_MODEL_URLS['v3-heavy-mobile-crane']} as const;
export function disposePlantTree(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)ts.add(v);}}});for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();root.removeFromParent();}
/** Merge only the stationary hierarchy passed in; articulated pivot children
 * are never flattened into the carrier. Native vertex/material art preserved. */
export function compactPlantProp(root:T.Group|T.Object3D,disposeOriginal=false){
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert();
 const by=new Map<T.Material,T.BufferGeometry[]>(),originals=new Set<T.BufferGeometry>();
 root.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(inv.clone().multiply(o.matrixWorld));const list=by.get(o.material)??[];list.push(g);by.set(o.material,list);originals.add(o.geometry);});
 const meshes:T.Mesh[]=[];for(const [m,gs] of by){const g=mergeGeometries(gs,false);if(!g){for(const parts of by.values())for(const piece of parts)piece.dispose();for(const mesh of meshes)mesh.geometry.dispose();return false;}gs.forEach(piece=>piece.dispose());const welded=mergeVertices(g,.00005);g.dispose();welded.computeBoundingBox();welded.computeBoundingSphere();meshes.push(new T.Mesh(welded,m));}
 root.clear();root.add(...meshes);if(disposeOriginal)for(const g of originals)g.dispose();return true;
}
export async function loadPlantArt(url:string){return (await new GLTFLoader().loadAsync(url)).scene;}
/** Geometry articulation is a fictional visualization of the existing game
 * coordinates, not a machinery physics model or an operating procedure. */
export class NativePlantRig{
 readonly root=new T.Group();readonly id:TicketId;readonly art:string;
 private model?:T.Group;private fleet?:FleetGlb;
 private parts=new Map<string,T.Object3D>();private platform:T.Mesh[]=[];private links:{shaft:T.Mesh;pin?:T.Mesh;x:number;stage:number;cross:number}[]=[];
 private crew?:ReturnType<typeof human>;private line?:T.Line;
 private scale=1;private last?:Pose;private wheelAngle=0;
 private constructor(id:TicketId){this.id=id;const shadow=new T.Mesh(new T.CircleGeometry(id==='crane'?2.0:id==='height'?.26:.82,32),new T.MeshBasicMaterial({color:0x1b2229,transparent:true,opacity:.28,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.019;shadow.scale.y=id==='crane'?1.6:1.35;this.root.add(shadow);this.art=id==='forklift'?'F25':id==='telehandler'?'T9':id==='height'?'site-mobile-tower + crew':id==='scissor'?'site-scissor-lift':id==='cherry'?'v3-boom-lift':'v3-heavy-mobile-crane';}
 static async create(id:TicketId){
  const rig=new NativePlantRig(id);
  try{if(id==='height'){rig.crew=human('#ed9d30','#b77e55',true,/* the tower is drawn small: he is right for it */1);rig.root.add(rig.crew.root);return rig;}
  if(id==='forklift'||id==='telehandler'){
   rig.fleet=await loadFleetGlb(id==='forklift'?'F25':'T9');rig.root.add(rig.fleet.root);rig.scale=id==='forklift'?.70:.53;rig.fleet.root.scale.setScalar(rig.scale);
   if(!rig.fleet.node('ForkSocket'))throw Error('Native fork articulation unavailable');
   return rig;
  }
  rig.model=await loadPlantArt(PLANT_NATIVE_ASSETS[id]);rig.root.add(rig.model);rig.model.traverse(o=>{if(o.name)rig.parts.set(o.name,o);});
  if(id==='scissor'){
   rig.scale=.83;rig.model.scale.setScalar(rig.scale);
   // Source GLB batches the folded arms into wheel/metal materials.
   // Keep the native chassis, wheels and rail platform untouched. Remove only
   // the folded link triangles from those two material batches, then rebuild
   // the source's original thin pivot bars as separately moving rigid props.
   let linkMat:T.Material|undefined,pinMat:T.Material|undefined;
   rig.model.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox!;if(b.min.y>1.14){rig.platform.push(o);return;}if(b.max.y>.60&&b.min.y<.60){const attr=o.geometry.getAttribute('position'),idx=o.geometry.index,indices:number[]=[];for(let i=0;i<(idx?.count??attr.count);i+=3){const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;const y=(attr.getY(a)+attr.getY(b)+attr.getY(c))/3;if(y<.55)indices.push(a,b,c);}if(b.max.y>1.15)pinMat=o.material;else linkMat=o.material;o.geometry.setIndex(indices);o.geometry.computeBoundingSphere();}});
   if(rig.platform.length!==2||!linkMat)throw Error('Scissor native platform geometry unavailable');
   const shaftGeo=new T.CylinderGeometry(.055,.055,1,12),pinGeo=new T.CylinderGeometry(.08,.08,.12,12);
   for(const x of [-.32,.32])for(let stage=0;stage<3;stage++)for(const cross of [-1,1]){
    const shaft=new T.Mesh(shaftGeo,linkMat);rig.model.add(shaft);let pin:T.Mesh|undefined;
    if(cross===1){pin=new T.Mesh(pinGeo,pinMat??linkMat);pin.rotation.z=Math.PI/2;rig.model.add(pin);}
    rig.links.push({shaft,pin,x,stage,cross});
   }
  }
  if(id==='cherry'){
   for(const n of ['boom-turret','boom-lower','boom-upper','boom-jib','operator-basket'])if(!rig.parts.has(n))throw Error('Native basket joints unavailable');
   rig.scale=.53;rig.model.scale.setScalar(rig.scale);rig.model.position.z=.48;
  }
  if(id==='crane'){
   for(const n of ['heavy-crane-carrier','heavy-crane-slew','heavy-boom-pivot','heavy-boom-telescope','heavy-crane-hook'])if(!rig.parts.has(n))throw Error('Native crane joints unavailable');
   compactPlantProp(rig.parts.get('heavy-crane-carrier')!,true);
   rig.scale=.36;rig.model.scale.setScalar(rig.scale);rig.model.updateMatrixWorld(true);
   const b=new T.Box3().setFromObject(rig.parts.get('heavy-crane-carrier')!);const c=b.getCenter(new T.Vector3());rig.model.position.sub(new T.Vector3(c.x,b.min.y,c.z));
   const hook=rig.parts.get('heavy-crane-hook')!;
   for(const child of hook.parent!.children)if(child instanceof T.Mesh){const b=new T.Box3().setFromObject(child),d=b.getSize(new T.Vector3());if(d.x<.10&&d.z<.10&&d.y>.5)child.visible=false;}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));rig.line=new T.Line(geo,new T.LineBasicMaterial({color:0x232831}));rig.root.add(rig.line);
  }
  return rig;}catch(err){rig.dispose();throw err;}
 }
 private part(n:string){return this.parts.get(n)!;}
 /** Sample native contact point from the exact visible asset. A goal preview
  * can call with animate=false; its coordinates are not real measurements. */
 sync(p:Pose,animate=true):T.Vector3{
  this.root.position.set(p.x*YARD_CELL,0,p.z*YARD_CELL);const heading=-p.heading*Math.PI/2;
  if(animate&&this.last){const d=Math.hypot(p.x-this.last.x,p.z-this.last.z)*YARD_CELL;this.wheelAngle+=d*2.2;}
  if(animate)this.last={...p};
  if(this.id==='height'){
   this.crew!.root.position.y=p.height?(.50+p.height*YARD_LEVEL):0;pose(this.crew!,animate?this.wheelAngle*1.6:0);this.root.updateMatrixWorld(true);return this.crew!.root.getWorldPosition(new T.Vector3());
  }
  if(this.fleet){
   const f=this.fleet;f.root.rotation.y=Math.PI+heading;
   if(this.id==='forklift'){const lift=p.height*YARD_LEVEL/this.scale;f.translate('SlideRails','y',lift*.5);f.translate('Carriage','y',lift*.5);}
   else {const elevation=(.06+p.height*.30);f.rotate('BoomElevation','x',-elevation);for(let i=0;i<2;i++)f.translate('Extension_'+i,'z',p.reach*1.60);f.rotate('AttachmentTilt','x',elevation);}
   if(animate)for(const w of f.wheels)f.rotate(w.wheel.name,'x',this.wheelAngle);
   this.root.updateMatrixWorld(true);return f.node('ForkSocket')!.getWorldPosition(new T.Vector3());
  }
  if(this.id==='scissor'){
   const ext=p.height*YARD_LEVEL/this.scale;
   for(const m of this.platform)m.position.y=ext;
   const rise=(.57+ext)/3,span=.68-Math.min(.38,p.height*.12);
   for(const {shaft,pin,x,stage,cross} of this.links){const y=.58+stage*rise,a=new T.Vector3(x,y,-span*cross),b=new T.Vector3(x,y+rise,span*cross),dir=b.clone().sub(a);shaft.position.copy(a).lerp(b,.5);shaft.scale.y=dir.length();shaft.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());if(pin)pin.position.set(x,y+rise*.5,0);}
   this.root.updateMatrixWorld(true);return this.root.localToWorld(new T.Vector3(0,(1.19+ext)*this.scale,0));
  }
  if(this.id==='cherry'){
   const turret=this.part('boom-turret'),lo=this.part('boom-lower'),up=this.part('boom-upper'),jib=this.part('boom-jib'),basket=this.part('operator-basket');
   turret.rotation.y=Math.PI+heading;lo.rotation.x=.28-p.height*.11;up.rotation.x=.53-p.height*.22-p.reach*.20;jib.rotation.x=-.20+p.reach*.18;basket.rotation.x=-(lo.rotation.x+up.rotation.x+jib.rotation.x);
   this.root.updateMatrixWorld(true);return basket.getWorldPosition(new T.Vector3());
  }
  const slew=this.part('heavy-crane-slew'),pivot=this.part('heavy-boom-pivot'),telescope=this.part('heavy-boom-telescope'),hook=this.part('heavy-crane-hook');
  slew.rotation.y=Math.PI+heading;pivot.rotation.x=.84+p.height*.07-p.reach*.11;telescope.scale.z=.46+p.reach*.20;
  this.root.updateMatrixWorld(true);
  const tip=telescope.localToWorld(new T.Vector3(0,0,-16.1));
  const hookWorld=new T.Vector3(tip.x,Math.max(.48,.48+p.height*YARD_LEVEL),tip.z);hook.position.copy(hook.parent!.worldToLocal(hookWorld.clone()));hook.updateMatrixWorld(true);
  const a=this.line!.geometry.getAttribute('position'),lo=this.root.worldToLocal(hookWorld.clone()),hi=this.root.worldToLocal(tip.clone());
  a.setXYZ(0,lo.x,lo.y+.14,lo.z);a.setXYZ(1,hi.x,hi.y,hi.z);a.needsUpdate=true;this.line!.geometry.computeBoundingSphere();
  return hookWorld;
 }
 dispose(){if(this.fleet){this.fleet.dispose();this.fleet=undefined;}disposePlantTree(this.root);}
}
