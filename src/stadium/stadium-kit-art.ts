import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ROLL,SHEET,TILE,goalLocal,items,pallets,type Art} from './stadium-kits';
import type {LiveItem,StadiumSim} from './stadium-sim';
/** Instanced drawing for every changeover piece: existing LOAD OUT models where
 * one exists, plain merged boxes where not. */
export const KIT_MODELS=['seating-grandstand-tier-low','seating-grandstand-tip-up-seat','festival-standard-2m','festival-ledger-2m','festival-deck-2x2','festival-line-array','festival-led-outdoor','flooring-pedestrian-sheet','flooring-pallet-empty'] as const;
export type KitModelId=typeof KIT_MODELS[number];
type Size=[number,number,number];
const MODEL:Partial<Record<Art|'pallet',{id:KitModelId;fit:Size|number;yaw?:number}>>={
 tread:{id:'seating-grandstand-tier-low',fit:[2.81,.1,1.24]},seat:{id:'seating-grandstand-tip-up-seat',fit:1.25},standard:{id:'festival-standard-2m',fit:1.4},ledger:{id:'festival-ledger-2m',fit:1.4},
 deck:{id:'festival-deck-2x2',fit:[2.98,.12,2.98]},speaker:{id:'festival-line-array',fit:1},led:{id:'festival-led-outdoor',fit:[1.25,1.22,.12]},sheet:{id:'flooring-pedestrian-sheet',fit:[SHEET.x-.02,.02,SHEET.z-.02]},pallet:{id:'flooring-pallet-empty',fit:[2.9,.18,2.6]}};
type Box=[x:number,y:number,z:number,w:number,h:number,d:number];
const lattice=(length:number,s:number,along:'x'|'y'):Box[]=>{
 const out:Box[]=[],h=s/2,n=Math.round(length/.55);for(const a of [-h,h])for(const b of [-h,h])out.push(along==='y'?[a,length/2,b,.06,length,.06]:[0,h+a,b,length,.06,.06]);
 for(let i=0;i<=n;i++){const t=i/n*(length-.05);for(const a of [-h,h])if(along==='y')out.push([0,t+.025,a,s,.04,.04],[a,t+.025,0,.04,.04,s]);else out.push([t-length/2+.025,h,a,.04,s,.04],[t-length/2+.025,h+a,0,.04,.04,s]);}return out;};
/** Unit boxes with their foot at the origin; per-piece stretch is in `stretch`. */
const BOXES:Partial<Record<Art,{color:number;boxes:Box[]}[]>>={
 trestle:[{color:0x8b98a2,boxes:[[0,.5,-.52,.07,1,.07],[0,.5,.52,.07,1,.07],[0,.96,0,.08,.08,1.12],[0,.2,0,.05,.05,1.04]]}],
 prop:[{color:0x8b98a2,boxes:[[0,.6,-1.2,.07,1.2,.07],[0,.6,1.2,.07,1.2,.07],[0,1.15,0,.08,.09,2.6],[0,.25,0,.05,.05,2.4]]}],
 tower:[{color:0xb7c3c9,boxes:lattice(2.95,.42,'y')}],truss:[{color:0xb7c3c9,boxes:lattice(2.7,.27,'x')}],
 post:[{color:0xf0f3f2,boxes:[[0,1.03,0,.09,2.06,.09]]}],bar:[{color:0xf0f3f2,boxes:[[0,.045,0,2.16,.09,.09]]}],
 base:[{color:0xf8efe2,boxes:[[0,.05,0,.6,.1,.6]]}],mound:[{color:0xb58c5e,boxes:[[0,.05,0,2,.1,1.6],[0,.13,0,1.2,.06,.9]]},{color:0xf4efe4,boxes:[[0,.18,0,.6,.05,.16]]}],
 bench:[{color:0x7d5a3a,boxes:[[0,.42,0,2.9,.08,.5]]},{color:0x465159,boxes:[[-1.2,.19,0,.08,.38,.46],[1.2,.19,0,.08,.38,.46]]}],
 panel:[{color:0x2f5d52,boxes:[[0,.82,0,2.9,1.64,.1]]}],lid:[{color:0x9ba9ae,boxes:[[0,.05,0,2.95,.1,1.9]]}],
 marker:[{color:0xe1b64c,boxes:[[0,.38,0,.46,.75,.46]]},{color:0x2b3238,boxes:[[0,.42,0,.475,.16,.475]]}]};
const ROLL_LOOK:Partial<Record<Art,{color:number;thick:number}>>={terram:{color:0x666b64,thick:.008},clay:{color:0xb98151,thick:.02},turf:{color:0x52804b,thick:.02},roof:{color:0x39424e,thick:.04}};
type Layer={mesh:T.InstancedMesh;base:T.Matrix4;shape:(i:LiveItem,m:T.Matrix4,folded:number)=>T.Matrix4|null};
export class KitBatch{
 readonly group=new T.Group();private layers=new Map<string,Layer[]>();private lists=new Map<Art,number[]>();
 constructor(models:Map<KitModelId,T.Group>){
  items.forEach((i,n)=>{const l=this.lists.get(i.art)??[];this.lists.set(i.art,l);l.push(n);});
  for(const key of [...this.lists.keys(),'pallet' as const]){
   const count=key==='pallet'?pallets.length:this.lists.get(key)!.length,model=MODEL[key],layers:Layer[]=[];this.layers.set(key,layers);
   const add=(geometry:T.BufferGeometry,material:T.Material|T.Material[],base:T.Matrix4,shape:Layer['shape'])=>{const mesh=new T.InstancedMesh(geometry,material,count);mesh.name='kit-'+key;mesh.frustumCulled=false;this.group.add(mesh);layers.push({mesh,base,shape});};
   const plain:Layer['shape']=(i,m,folded)=>stretch(i,m,folded);
   if(model){
    const root=models.get(model.id)!;root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3()),k=typeof model.fit==='number'?[model.fit,model.fit,model.fit]:model.fit.map((v,a)=>v/Math.max(.001,size.getComponent(a)));
    const fit=new T.Matrix4().makeScale(k[0],k[1],k[2]).multiply(new T.Matrix4().makeTranslation(-c.x,-box.min.y,-c.z));
    root.traverse(o=>{if(o instanceof T.Mesh)add(o.geometry,o.material,fit.clone().multiply(o.matrixWorld),plain);});
   }else if(key!=='pallet'&&BOXES[key]){for(const part of BOXES[key]!)add(boxes(part.boxes),paint(part.color),new T.Matrix4(),plain);}
   else if(key!=='pallet'&&ROLL[key]){
    const r=ROLL[key]!,look=ROLL_LOOK[key]!,cyl=new T.CylinderGeometry(1,1,r.width-.06,14).rotateZ(Math.PI/2);
    add(new T.BoxGeometry(r.width+(key==='terram'?.01:-.03),1,1).translate(0,.5,.5),paint(look.color),new T.Matrix4(),(i,m)=>i.k>.002?m.makeScale(1,look.thick,r.length*i.k):null);
    add(cyl,paint(new T.Color(look.color).multiplyScalar(.82).getHex()),new T.Matrix4(),(i,m)=>{if(i.k>=1)return null;const q=Math.max(.03,r.radius*Math.sqrt(1-i.k));return m.makeTranslation(0,q,r.length*i.k).multiply(new T.Matrix4().makeScale(1,q,q));});
   }else{
    // Bulk bags: the fabric empties while the dirt it held spreads or heaps.
    const bag=mergeGeometries([new T.BoxGeometry(.86,.72,.98).translate(0,.36,0),new T.BoxGeometry(.62,.1,.7).translate(0,.76,0)])!;
    add(bag,paint(0xd8d2bf),new T.Matrix4(),(i,m)=>i.k>=1?null:m.makeScale(1,1-i.k*.95,1));
    if(key==='bag')add(new T.BoxGeometry(TILE.x,TILE.h,TILE.z).translate(0,TILE.h/2,0),paint(0x835736),new T.Matrix4(),(i,m)=>i.k>.01?m.makeScale(Math.max(.05,i.k),Math.max(.05,i.k),Math.max(.05,i.k)):null);
    else add(new T.ConeGeometry(4.4,2.1,18).translate(0,1.05,0),paint(0xb08151),new T.Matrix4(),(i,m)=>i.k>.01?m.makeScale(i.k,i.k,i.k):null);
   }
  }
 }
 sync(s:StadiumSim){
  const m=new T.Matrix4(),place=new T.Matrix4(),turn=new T.Matrix4(),shape=new T.Matrix4(),none=new T.Matrix4().makeScale(0,0,0);
  for(const [key,layers] of this.layers){
   if(key==='pallet'){s.pallets.forEach((p,n)=>{place.makeRotationY(p.yaw).setPosition(p.x,p.y,p.z);for(const l of layers)l.mesh.setMatrixAt(n,m.multiplyMatrices(place,l.base));});}
   else this.lists.get(key as Art)!.forEach((index,n)=>{
    const i=s.items[index],folded=i.def.kit==='W1'||i.def.kit==='W2'?s.bank[i.def.kit]:0;place.makeRotationY(i.yaw).setPosition(i.x,i.y,i.z);if(i.roll)place.multiply(turn.makeRotationZ(i.roll*Math.PI/2));
    for(const l of layers){const q=l.shape(i,shape.identity(),folded);l.mesh.setMatrixAt(n,q?m.multiplyMatrices(place,q).multiply(l.base):none);}});
   for(const l of layers)l.mesh.instanceMatrix.needsUpdate=true;
  }
 }
}
const paint=(color:number)=>new T.MeshStandardMaterial({color,roughness:.85});
const boxes=(list:Box[])=>{const parts=list.map(([x,y,z,w,h,d])=>new T.BoxGeometry(w,h,d).translate(x,y,z)),g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());return g;};
/** Row height, short side bars and folded retracted seats. */
function stretch(i:LiveItem,m:T.Matrix4,folded:number){
 const d=i.def;if(d.art==='trestle')return m.makeScale(1,.32+.63*(d.row??0),1-.6*folded);
 if(d.art==='tread')return m.makeScale(1,1,1);if(d.art==='seat')return m.makeScale(1,1-.5*folded,1-.35*folded);
 if(d.art==='bar'&&goalLocal.get(d)?.yaw)return m.makeScale(.55,1,1);return m;
}
