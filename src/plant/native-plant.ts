import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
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
