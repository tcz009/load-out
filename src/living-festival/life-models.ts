import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {LITTER_KINDS,type LitterKind} from './litter';
const loader=new GLTFLoader();
export const lifeModel=(name:string)=>loader.loadAsync(PUBLIC_BASE_URL+'assets/festival-kit/models/'+name+'.glb').then(g=>g.scene);
export function disposeModel(root:T.Object3D){
 const seen=new Set<{dispose():void}>();
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;seen.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){seen.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)seen.add(v);}});
 for(const item of seen)item.dispose();
}
/** All eight litter shapes share one small material. */
export async function litterShapes(){
 const root=await lifeModel('festival-litter'),shapes={} as Record<LitterKind,T.BufferGeometry>;let material:T.Material|undefined;root.updateMatrixWorld(true);
 for(const kind of LITTER_KINDS){const o=root.getObjectByName('litter-'+kind) as T.Mesh;shapes[kind]=o.geometry;material=o.material as T.Material;}
 return {shapes,material:material!,dispose:()=>disposeModel(root)};
}
/** A plain-coloured model as one draw: each part's colour moves onto its corners. */
export function onePiece(root:T.Object3D){
 const parts:T.BufferGeometry[]=[],box=new T.Box3().setFromObject(root),mid=box.getCenter(new T.Vector3());root.updateMatrixWorld(true);
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld).translate(-mid.x,-box.min.y,-mid.z) as T.BufferGeometry,n=g.attributes.position.count,m=o.material as T.MeshStandardMaterial,c=m.color.clone(),own=g.getAttribute('color'),colours=new Float32Array(n*3);
  // A lamp that glows keeps its glow as a bright colour; painted corners keep their paint.
  if(m.emissive)c.add(m.emissive);
  for(let i=0;i<n;i++)colours.set(own?[c.r*own.getX(i),c.g*own.getY(i),c.b*own.getZ(i)]:[c.r,c.g,c.b],i*3);for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name);g.setAttribute('color',new T.BufferAttribute(colours,3));parts.push(g);});
 const geometry=mergeGeometries(parts);for(const p of parts)p.dispose();return geometry;
}
export const loadOnePiece=async(url:string)=>{const root=(await loader.loadAsync(url)).scene,g=onePiece(root);disposeModel(root);return g;};
