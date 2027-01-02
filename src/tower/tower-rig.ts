import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {compactPlantProp,loadPlantArt,PLANT_NATIVE_ASSETS} from '../plant/native-plant';
import {CASTORS,RUNGS,TOWER,type TowerMotion} from './tower-motion';
/** The mobile tower as drawn: its own model, wound out a little taller for the
 * lamp, one end open to walk in by, rungs at the other, a hatch in its deck and
 * a brake on each castor that can be seen to be on. */
const RAW={deckLow:2.24,castors:.215} as const,HATCH={x:.35,z0:.16,z1:.86} as const,BAR=.022;
/** The separate tubes of one welded-up mesh: which triangles belong to each, and how big it is. */
function tubes(g:T.BufferGeometry){
 const p=g.getAttribute('position'),n=g.index,count=n?.count??p.count,ids=new Map<string,number>(),root:number[]=[],own:number[]=[];const find=(i:number):number=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;};
 for(let i=0;i<count;i++){const v=n?n.getX(i):i,k=[p.getX(v),p.getY(v),p.getZ(v)].map(a=>Math.round(a*2e3)).join();let id=ids.get(k);if(id===undefined){id=root.length;ids.set(k,id);root.push(id);}own.push(id);}
 for(let i=0;i<count;i+=3){const a=find(own[i]);root[find(own[i+1])]=a;root[find(own[i+2])]=a;}
 const out=new Map<number,{tris:number[];box:T.Box3}>(),q=new T.Vector3();for(let i=0;i<count;i+=3){const r=find(own[i]);let o=out.get(r);if(!o){o={tris:[],box:new T.Box3()};out.set(r,o);}for(let k=0;k<3;k++){const v=n?n.getX(i+k):i+k;o.tris.push(v);o.box.expandByPoint(q.fromBufferAttribute(p,v));}}
 return [...out.values()];
}
export class TowerRig{
 readonly root=new T.Group();readonly hatch=new T.Group();private readonly brakes:{pedal:T.Group;paint:T.MeshStandardMaterial}[]=[];private readonly down=[0,0,0,0];
 static async create(){return new TowerRig(await loadPlantArt(PLANT_NATIVE_ASSETS.height));}
 private constructor(model:T.Group){
  model.updateMatrixWorld(true);const meshes:T.Mesh[]=[];model.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o);});let frame:T.Material|null=null,deck:T.Material|null=null;/** all that never moves on it: drawn in one go for each colour */const fixed=new T.Group();this.root.add(fixed);
  for(const m of meshes){
   const g=m.geometry.clone().applyMatrix4(m.matrixWorld);g.computeBoundingBox();const b=g.boundingBox!;
   if(b.max.y>RAW.castors){
    // The deck is made again in strips, so that there is a hole in it to come up through.
    if(b.min.y>RAW.deckLow-.02&&b.max.y<2.34){deck=m.material as T.Material;continue;}
    if(b.max.y>3){frame=m.material as T.Material;const keep:number[]=[];for(const t of tubes(g)){const s=t.box.getSize(new T.Vector3()),end=t.box.min.z>.83?1:t.box.max.z<-.83?-1:0,low=t.box.max.y<2.34;
      /* nothing across the end they walk in by, and no brace in front of the rungs at the other */if(end&&low&&s.x>.3&&(end<0||s.y>.3))continue;keep.push(...t.tris);}g.setIndex(keep);}
    g.translate(0,-TOWER.foot,0).scale(1,TOWER.tall,1).translate(0,TOWER.foot,0);g.computeVertexNormals();
   }
   fixed.add(new T.Mesh(g,m.material));
  }
  if(!frame||!deck)throw Error('The tower model has no frame or deck');
  const plank=(to:T.Group,x0:number,x1:number,z0:number,z1:number)=>{const m=new T.Mesh(new T.BoxGeometry(x1-x0,.06,z1-z0),deck!);m.position.set((x0+x1)/2,-.03,(z0+z1)/2);to.add(m);return m;},floor=new T.Group();floor.position.y=TOWER.deck;
  plank(floor,-.62,.62,-.88,HATCH.z0);plank(floor,-.62,-HATCH.x,HATCH.z0,.88);plank(floor,HATCH.x,.62,HATCH.z0,.88);fixed.add(floor);
  this.hatch.position.set(-HATCH.x,TOWER.deck,0);plank(this.hatch,.006,HATCH.x*2-.006,HATCH.z0+.006,HATCH.z1);const ring=addBox(this.hatch,[.12,.012,.03],[HATCH.x*2-.1,.008,(HATCH.z0+HATCH.z1)/2],'#20252b');ring.castShadow=false;this.root.add(this.hatch);
  // The lowest rung is ours: the model's first one is a big step up.
  const rung=new T.Mesh(new T.CylinderGeometry(BAR,BAR,1.28,10).rotateZ(Math.PI/2),frame);rung.position.set(0,RUNGS[1]-BAR,.9);fixed.add(rung);compactPlantProp(fixed,true);
  for(const c of CASTORS){const pedal=new T.Group(),paint=new T.MeshStandardMaterial({color:0xc23a2b,roughness:.6}),out=Math.sign(c.x);pedal.position.set(c.x+out*.035,.15,c.z);const m=new T.Mesh(new T.BoxGeometry(.13,.02,.075),paint);m.position.x=out*.06;pedal.add(m);this.root.add(pedal);this.brakes.push({pedal,paint});}
  this.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 }
 pose(m:TowerMotion,dt:number){
  const p=m.pose;this.root.position.set(p.x,0,p.z);this.root.rotation.y=p.heading;const u=m.hatch;this.hatch.rotation.z=u*u*(3-2*u)*1.75;
  this.brakes.forEach((b,i)=>{const to=m.brakes[i]?1:0;this.down[i]+=Math.max(-dt*9,Math.min(dt*9,to-this.down[i]));b.pedal.rotation.z=Math.sign(CASTORS[i].x)*(.32-.62*this.down[i]);b.paint.color.set(m.brakes[i]?0x3ddc7f:0xc23a2b);});this.root.updateMatrixWorld(true);
 }
 dispose(){const g=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();this.root.traverse(o=>{if(o instanceof T.Mesh){g.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});for(const x of g)x.dispose();for(const m of ms){for(const v of Object.values(m))if(v instanceof T.Texture)v.dispose();m.dispose();}this.root.removeFromParent();}
}
