import * as T from 'three';
import {paintedGeometry} from '../plant/fuse';
import {MOTOR_UP} from './truss-ground';
import {TRUSS} from './truss-plan';
/** The chain motor and what goes with it, made once from the supplied models: for the hall, and for a bar once it hangs on a stage. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** Motor body middle above the top of the truss, links of chain, and how much larger than life the hand kit is drawn. */
export const MOTOR={up:MOTOR_UP,link:.052,links:150,scale:1.12,bagZ:.3} as const;
/** The motor with its chain coming out of the top and its own hook holding the truss below. */
export function motorParts(art:T.Group){
 const g=art.clone(true),keep=new T.Group();g.updateMatrixWorld(true);let badge:T.Mesh|null=null;const middle=.32;
 g.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,src=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()) as T.BufferGeometry;src.applyMatrix4(o.matrixWorld);src.computeBoundingBox();const b=src.boundingBox!,p=src.getAttribute('position');
  if(m.map&&b.max.z-b.min.z<.01){src.translate(.077,middle,0);badge=new T.Mesh(src,m);return;}if(b.max.y<-.42)return;// the model's own bag and loose chain
  const red=m.color.r>.2&&m.color.g<.1&&m.color.b<.1,list:number[]=[];for(let i=0;i<p.count;i+=3){const y=[0,1,2].map(k=>p.getY(i+k));if(red?Math.max(...y)<-.6:Math.min(...y)>-.5&&Math.max(...y)<-.13)list.push(i,i+1,i+2);}
  if(!list.length)return;src.setIndex(list);const part=src.toNonIndexed();src.dispose();const q=new T.MeshStandardMaterial({color:m.color.clone()});if(q.color.r+q.color.g+q.color.b<.4&&!red)q.color.multiplyScalar(1.7);part.translate(.077,red?middle+.265:middle,0);keep.add(new T.Mesh(part,q));});
 if(!badge)throw Error('Chain motor art has changed');const plate=badge as T.Mesh;return {body:paintedGeometry(keep),badge:plate.geometry,badgeMat:plate.material as T.Material};
}
/** The tall black bag at the motor's side, its mouth at the origin. */
export function bagGeometry(art:T.Group){const g=art.clone(true),out=new T.Group();g.children.slice();g.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.getAttribute('position').count<5000){const m=o.clone();o.updateWorldMatrix(true,false);m.matrixAutoUpdate=false;m.matrix.copy(o.matrixWorld);out.add(m);}});out.updateMatrixWorld(true);const b=new T.Box3().setFromObject(out),s=b.getSize(V(0,0,0)),wrap=new T.Group();out.position.set(-(b.min.x+b.max.x)/2,-b.max.y,-(b.min.z+b.max.z)/2);const fit=new T.Group();fit.add(out);fit.scale.set(.25/s.x,.74/s.y,.25/s.z);wrap.add(fit);return paintedGeometry(wrap);}
/** Two slings from the motor's hook round the top of the truss. GUESS: how it is fixed on. */
export function slingGeometry(up:number=MOTOR.up,chord:number=TRUSS.chord,tube=.036,from=.21){const g=new T.Group(),mat=new T.MeshStandardMaterial({color:0x16191d});for(const z of [-1,1])for(const x of [-.05,.05]){const a=V(0,-from,0),b=V(x*2.2,-up-.02,z*chord),d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(.013,.013,d.length(),6),mat);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(m);}for(const z of [-1,1]){const r=new T.Mesh(new T.TorusGeometry(tube,.012,6,14),mat);r.rotation.y=Math.PI/2;r.position.set(0,-up-.034,z*chord);r.scale.z=9;g.add(r);}return paintedGeometry(g);}
/** One chain link, a little larger than life so it reads on a phone. */
export function linkGeometry(){const g=new T.TorusGeometry(.017,.0058,5,10);g.scale(1,2.05,1);return g;}
