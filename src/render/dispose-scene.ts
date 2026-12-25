import * as T from 'three';
export type Owned=T.BufferGeometry|T.Material|T.Texture;
/** Retain resource identity, not model trees. Dispatching Three disposal events
 * at final renderer release frees per-renderer listeners while keeping reusable
 * JS attribute/image data intact; other renderers recreate GPU uploads. */
export function rememberBorrowedResources(root:T.Object3D,resources:Set<Owned>){root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){resources.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)resources.add(v);}}});}
export function releaseBorrowedResources(resources:Set<Owned>){for(const resource of resources)resource.dispose();resources.clear();}
/** Dispose only resources exclusively owned by these trees. Shared templates
 * must be protected or detached by the caller; dedupe GLTF shared primitives. */
export function disposeSceneResources(roots:T.Object3D|readonly T.Object3D[],keep:ReadonlySet<Owned>=new Set(),keepMaterial?:(m:T.Material)=>boolean){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>(),instances=new Set<T.InstancedMesh>();
 for(const root of Array.isArray(roots)?roots:[roots] as T.Object3D[])root.traverse((o:T.Object3D)=>{
  if(o instanceof T.InstancedMesh)instances.add(o);
  if(o instanceof T.Light&&'shadow' in o&&o.shadow instanceof T.LightShadow)o.shadow.dispose();
  if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}
  else if(o instanceof T.Sprite)materials.add(o.material);
 });
 // Never dispose a texture still referenced by a protected shared material.
 const protectedTextures=new Set<T.Texture>();
 for(const m of materials)if(keep.has(m)||keepMaterial?.(m))for(const v of Object.values(m))if(v instanceof T.Texture)protectedTextures.add(v);
 for(const m of materials){if(keep.has(m)||keepMaterial?.(m))continue;for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);m.dispose();}
 for(const t of textures)if(!keep.has(t)&&!protectedTextures.has(t))t.dispose();
 for(const g of geometries)if(!keep.has(g))g.dispose();
 for(const o of instances)o.dispose();
}
