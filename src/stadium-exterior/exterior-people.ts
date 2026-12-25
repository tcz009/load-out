import * as T from 'three';
import {human,pose} from '../barrier/barrier-shift';
import type {Actor} from '../stadium/site-motion';
const SKIN=['#d8b08a','#8d5a3b','#f0c9a4','#6b4229','#c08a62'],TOPS=['#4f8fd0','#d9604c','#f0c24e','#57a77a','#8a6fc2','#e8e4da','#3f5566','#e08bb0'];
/** One instanced draw per body part of the shared LOAD OUT character. */
export class PeopleBatch{
 readonly group=new T.Group();private person;private parts:{source:T.Mesh;batch:T.InstancedMesh}[]=[];private zero=new T.Matrix4().makeScale(0,0,0);
 constructor(private count:number,crew:boolean){
  this.person=human('#ff9d27','#d8b08a',crew);const top=new T.Color('#ff9d27').getHex(),skin=new T.Color('#d8b08a').getHex(),c=new T.Color();
  this.person.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const base=(o.material as T.MeshStandardMaterial).color,hex=base.getHex(),material=new T.MeshStandardMaterial({roughness:.75});
   const batch=new T.InstancedMesh(o.geometry.clone(),material,count);batch.frustumCulled=false;
   for(let i=0;i<count;i++)batch.setColorAt(i,hex===skin?c.set(SKIN[i%5]):!crew&&hex===top?c.set(TOPS[(i*3)%8]):c.copy(base));
   this.parts.push({source:o,batch});this.group.add(batch);});
 }
 sync(actors:readonly Actor[]){
  const {root,arms}=this.person;
  for(let i=0;i<this.count;i++){const a=actors[i];
   if(!a?.visible){for(const p of this.parts)p.batch.setMatrixAt(i,this.zero);continue;}
   pose(this.person,a.moving?a.gait:0,a.carry);
   if(a.overhead)arms[0].rotation.x=arms[1].rotation.x=-2.95;
   if(a.signal>0){arms[0].rotation.x=-2.7*a.signal;arms[1].rotation.x=-1.45*a.signal;}
   root.position.set(a.x,a.y,a.z);root.rotation.y=a.yaw;root.updateMatrixWorld(true);
   for(const p of this.parts)p.batch.setMatrixAt(i,p.source.matrixWorld);
  }
  for(const p of this.parts)p.batch.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const p of this.parts){p.batch.geometry.dispose();(p.batch.material as T.Material).dispose();p.batch.dispose();}this.person.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.type!=='BoxGeometry'){o.geometry.dispose();(o.material as T.Material).dispose();}});}
}
