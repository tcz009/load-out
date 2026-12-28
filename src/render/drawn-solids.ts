import * as T from 'three';
import type {PedestrianSolid} from './pedestrian-nav';
/** The floor plan of what is really drawn, so nobody has to keep a second list
 * of solids by hand and forget the steps. Anything between a person's shin and
 * the top of their head counts; floors, cables, roofs and lights up high do
 * not. Read it once when the scenery is built, not every picture. */
export type DrawnOptions={
 /** Name in front of every solid. */
 id:string;/** Height of the floor people walk on. */
 floor?:number;/** Lowest and highest part of a person that would touch, above that floor. */
 low?:number;high?:number;
 /** Leave this part out: a door that opens, a floor to stand on, a piece crew carry. */
 skip?:(o:T.Object3D)=>boolean;
};
const CELL=.2,PERSON=/^person-/;
const solidPaint=(m:T.Material|undefined)=>!!m&&m.visible&&m.side!==T.BackSide&&m.blending!==T.AdditiveBlending&&!(m.transparent&&(!m.depthWrite||m.opacity<.35));
export function drawnSolids(root:T.Object3D,{id,floor=0,low=.3,high=1.85,skip}:DrawnOptions):PedestrianSolid[]{
 root.updateWorldMatrix(true,true);const y0=floor+low,y1=floor+high,out:PedestrianSolid[]=[],m=new T.Matrix4(),cells=new Set<string>(),p=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 const box=(b:T.Box3,w:T.Matrix4)=>{
  // Turned about the upright only: its own box is its footprint exactly.
  const e=w.elements,c=b.getCenter(new T.Vector3()).applyMatrix4(w),s=b.getSize(new T.Vector3());
  out.push({id:id+'-'+out.length,x:c.x,z:c.z,halfX:s.x*Math.hypot(e[0]!,e[2]!)/2,halfZ:s.z*Math.hypot(e[8]!,e[10]!)/2,yaw:Math.atan2(-e[2]!,e[0]!)});
 };
 const shape=(g:T.BufferGeometry,w:T.Matrix4)=>{
  g.computeBoundingBox();const b=g.boundingBox!;if(b.isEmpty())return;const world=b.clone().applyMatrix4(w);if(world.max.y<=y0||world.min.y>=y1)return;
  const e=w.elements,upright=Math.abs(e[1]!)+Math.abs(e[9]!)+Math.abs(e[4]!)+Math.abs(e[6]!)<1e-4,size=world.getSize(new T.Vector3());
  if(upright&&(g.type==='BoxGeometry'||size.x*size.z<.35)){box(b,w);return;}
  // Anything else is drawn on a floor grid from its own triangles, so the
  // space under a roof or between two legs stays open.
  const at=g.attributes.position!,ix=g.index,n=ix?ix.count:at.count;
  for(let i=0;i<n;i+=3){for(let k=0;k<3;k++)p[k]!.fromBufferAttribute(at as T.BufferAttribute,ix?ix.getX(i+k):i+k).applyMatrix4(w);
   let a=p.map(v=>[v.x,v.y,v.z]);for(const [h,sign] of [[y0,1],[y1,-1]] as const){const r:number[][]=[];a.forEach((q,j)=>{const t=a[(j+1)%a.length]!,d=(q[1]!-h)*sign,f=(t[1]!-h)*sign;if(d>=0)r.push(q);if(d*f<0){const u=d/(d-f);r.push(q.map((v,k)=>v+(t[k]!-v)*u));}});a=r;if(!a.length)break;}
   for(let j=1;j+1<a.length;j++){const [u,v,q]=[a[0]!,a[j]!,a[j+1]!],long=Math.max(Math.hypot(v[0]!-u[0]!,v[2]!-u[2]!),Math.hypot(q[0]!-u[0]!,q[2]!-u[2]!),Math.hypot(q[0]!-v[0]!,q[2]!-v[2]!)),steps=Math.max(1,Math.ceil(long/(CELL*.7)));
    for(let s=0;s<=steps;s++)for(let t=0;t<=steps-s;t++){const x=u[0]!+(v[0]!-u[0]!)*s/steps+(q[0]!-u[0]!)*t/steps,z=u[2]!+(v[2]!-u[2]!)*s/steps+(q[2]!-u[2]!)*t/steps;cells.add(Math.floor(x/CELL)+','+Math.floor(z/CELL));}}}
 };
 const visit=(o:T.Object3D)=>{if(!o.visible||o.userData.guide||skip?.(o))return;
  const mesh=o as T.InstancedMesh;if(mesh.isMesh&&!(o as unknown as T.SkinnedMesh).isSkinnedMesh&&!PERSON.test(mesh.geometry.name)&&solidPaint(Array.isArray(mesh.material)?mesh.material[0]:mesh.material)){
   if(mesh.isInstancedMesh)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);shape(mesh.geometry,m.premultiply(mesh.matrixWorld));}else shape(mesh.geometry,mesh.matrixWorld);}
  for(const c of o.children)visit(c);};
 visit(root);
 // Squares side by side become one long box.
 const left=new Set(cells);for(const key of [...cells].sort((a,b)=>{const [x,z]=a.split(',').map(Number),[u,v]=b.split(',').map(Number);return z!-v!||x!-u!;})){if(!left.has(key))continue;const [x,z]=key.split(',').map(Number) as [number,number];
  let w=1,d=1;while(left.has((x+w)+','+z))w++;const row=(k:number)=>{for(let i=0;i<w;i++)if(!left.has((x+i)+','+k))return false;return true;};while(row(z+d))d++;for(let i=0;i<w;i++)for(let j=0;j<d;j++)left.delete((x+i)+','+(z+j));
  out.push({id:id+'-'+out.length,x:(x+w/2)*CELL,z:(z+d/2)*CELL,halfX:w*CELL/2,halfZ:d*CELL/2});}
 return joinSolids(out);
}
/** Drops every box that lies wholly inside another: fewer to steer round. */
export function joinSolids(solids:readonly PedestrianSolid[]):PedestrianSolid[]{
 const inside=(a:PedestrianSolid,b:PedestrianSolid)=>{const t=(a.yaw??0),c=Math.cos(t),s=Math.sin(t),k=b.yaw??0,bc=Math.cos(k),bs=Math.sin(k);for(const x of [-a.halfX,a.halfX])for(const z of [-a.halfZ,a.halfZ]){const X=a.x+x*c+z*s-b.x,Z=a.z-x*s+z*c-b.z;if(Math.abs(X*bc-Z*bs)>b.halfX+1e-6||Math.abs(X*bs+Z*bc)>b.halfZ+1e-6)return false;}return true;};
 const by=[...solids].sort((a,b)=>b.halfX*b.halfZ-a.halfX*a.halfZ),kept:PedestrianSolid[]=[];for(const a of by)if(!kept.some(b=>inside(a,b)))kept.push(a);return kept;
}
