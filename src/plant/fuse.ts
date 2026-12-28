import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** Turns a plainly coloured kit model into one mesh with its colours painted on
 * the corners, so a phone draws it once and not once for every colour. Shapes
 * and colours stay as supplied. Textured or see-through parts are refused. */
export function paintedGeometry(root:T.Object3D,at?:T.Matrix4):T.BufferGeometry{
 root.updateWorldMatrix(true,true);const back=root.matrixWorld.clone().invert(),parts:T.BufferGeometry[]=[];if(at)back.premultiply(at);
 root.traverse(o=>{
  if(!(o instanceof T.Mesh)||!o.visible)return;const list=Array.isArray(o.material)?o.material:[o.material],src=o.geometry as T.BufferGeometry;
  for(const m of list as T.MeshStandardMaterial[])if(m.map||m.transparent)throw Error('Only plainly coloured parts can be fused: '+(o.name||m.name));
  const g=src.index?src.toNonIndexed():src.clone(),n=g.getAttribute('position').count,c=new Float32Array(n*3),old=src.getAttribute('color')&&list[0].vertexColors?g.getAttribute('color'):null;
  const paint=(from:number,to:number,m:T.MeshStandardMaterial)=>{for(let i=from;i<to;i++){c[i*3]=m.color.r*(old?old.getX(i):1);c[i*3+1]=m.color.g*(old?old.getY(i):1);c[i*3+2]=m.color.b*(old?old.getZ(i):1);}};
  if(list.length>1)for(const k of src.groups)paint(k.start,k.start+k.count,list[k.materialIndex??0] as T.MeshStandardMaterial);else paint(0,n,list[0] as T.MeshStandardMaterial);
  if(!g.getAttribute('normal'))g.computeVertexNormals();for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);g.morphAttributes={};
  g.setAttribute('color',new T.BufferAttribute(c,3));g.applyMatrix4(back.clone().multiply(o.matrixWorld));if(back.clone().multiply(o.matrixWorld).determinant()<0)flip(g);parts.push(g);
 });
 if(!parts.length)throw Error('Nothing to fuse');const out=mergeGeometries(parts,false)!;for(const p of parts)p.dispose();out.computeBoundingSphere();return out;
}
/** A mirrored copy has its faces inside out until every triangle is turned round. */
function flip(g:T.BufferGeometry){for(const a of Object.values(g.attributes) as T.BufferAttribute[])for(let i=0;i<a.count;i+=3)for(let k=0;k<a.itemSize;k++){const v=a.getComponent(i+1,k);a.setComponent(i+1,k,a.getComponent(i+2,k));a.setComponent(i+2,k,v);}}
export const paintedMaterial=(rough=.62,metal=.12)=>new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:rough,metalness:metal});
/** Swaps everything under `root` for one painted mesh. The old shapes are let go. */
export function fuse(root:T.Object3D,material:T.Material):T.Mesh{
 const g=paintedGeometry(root),old=new Set<T.BufferGeometry>();root.traverse(o=>{if(o instanceof T.Mesh)old.add(o.geometry);});root.clear();for(const o of old)o.dispose();const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;root.add(m);return m;
}
