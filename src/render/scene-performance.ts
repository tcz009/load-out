import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Let the job header, live brief and cancel affordance paint before creating GL. */
export function afterSceneShell():Promise<void>{
 return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(resolve,0))));
}

export function sceneLoading(host:HTMLElement){
 const label=document.createElement('div');
 label.textContent='Preparing the 3D scene…';label.setAttribute('role','status');label.dataset.sceneLoading='true';
 Object.assign(label.style,{position:'absolute',inset:'0',display:'grid',placeItems:'center',padding:'1rem',color:'#dbe9f7',fontWeight:'700',pointerEvents:'none',zIndex:'1'});
 host.append(label);return label;
}

/**
 * Bake only direct, unnamed, unanimated opaque meshes from a caller-owned static group.
 * The group can still move as a unit. GLTF, skinned, tagged and transparent geometry is
 * deliberately not touched; callers must exclude interactive objects and shared geometry.
 */
export function batchStaticMeshes(parent:T.Object3D,exclude:ReadonlySet<T.Object3D>=new Set()){
 const buckets=new Map<string,T.Mesh[]>(),owned:T.BufferGeometry[]=[];
 for(const o of parent.children){
  if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o instanceof T.SkinnedMesh||o.name||!o.visible||exclude.has(o)||Array.isArray(o.material)||o.material.transparent||Object.keys(o.userData).length||o.children.length)continue;
  const g=o.geometry,key=[o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,!!g.index,Object.keys(g.attributes).sort().join('/')].join(':');
  const list=buckets.get(key)??[];list.push(o);buckets.set(key,list);
 }
 for(const list of buckets.values()){
  if(list.length<2)continue;
  const copies=list.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
  const merged=mergeGeometries(copies,false);copies.forEach(g=>g.dispose());if(!merged)continue;
  const first=list[0],mesh=new T.Mesh(merged,first.material);mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;
  parent.add(mesh);owned.push(merged);for(const m of list){parent.remove(m);m.geometry.dispose();}
 }
 return owned;
}
