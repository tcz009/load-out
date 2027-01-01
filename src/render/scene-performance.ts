import * as T from 'three';
import {nextPicture} from './hold-pictures';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Let the job header, live brief and cancel affordance paint before creating GL. */
export function afterSceneShell():Promise<void>{
 return new Promise(resolve=>nextPicture(()=>nextPicture(()=>setTimeout(resolve,0))));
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

const PLAIN=['alphaMap','aoMap','bumpMap','displacementMap','emissiveMap','envMap','lightMap','metalnessMap','normalMap','roughnessMap'] as const;
/** What makes two paints look the same. Plain colour is left out: it is carried on the welded piece itself. */
function look(m:T.Material):string|null{
 if(m.transparent||m.alphaTest||!m.depthWrite||!m.colorWrite||m.polygonOffset||m.clippingPlanes?.length)return null;
 const exact=m.type+':'+m.uuid;if(m.type!=='MeshStandardMaterial')return exact;
 const s=m as T.MeshStandardMaterial;if(PLAIN.some(k=>s[k])||s.wireframe||s.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return exact;
 const t=s.map;return ['std',s.roughness.toFixed(3),s.metalness.toFixed(3),s.emissive.getHexString(),s.emissiveIntensity,s.envMapIntensity,s.side,s.flatShading,s.fog,s.toneMapped,t?[t.source.uuid,t.repeat.toArray(),t.offset.toArray(),t.rotation,t.wrapS,t.wrapT,t.colorSpace,t.channel]:''].join('|');
}
/** Weld scenery that never moves into one piece per kind of paint, whatever it
 * was built from. It looks the same; the device draws a handful of pieces, not
 * hundreds. Moving, clear, skinned and instanced parts stay as they were, and
 * so does everything in `keep`. Call it before the first frame. */
export function weldStatic(roots:readonly T.Object3D[],into:T.Object3D,keep:ReadonlySet<T.Object3D>=new Set()):T.Mesh[]{
 const piles=new Map<string,T.Mesh[]>();into.updateWorldMatrix(true,false);const home=into.matrixWorld.clone().invert();
 const visit=(o:T.Object3D)=>{
  if(!o.visible||keep.has(o))return;
  if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh)&&!(o instanceof T.SkinnedMesh)&&!Array.isArray(o.material)&&!Object.keys(o.geometry.morphAttributes).length){
   const like=look(o.material),g=o.geometry;
   if(like&&g.drawRange.count===Infinity&&g.attributes.normal&&!(o.material.map&&!g.attributes.uv)){const key=[like,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join('#'),pile=piles.get(key)??[];pile.push(o);piles.set(key,pile);}
  }
  for(const c of o.children)visit(c);
 };
 for(const r of roots){r.updateWorldMatrix(true,true);visit(r);}
 const welded:T.Mesh[]=[],at=new T.Matrix4(),turn=new T.Matrix3(),v=new T.Vector3(),tint=new T.Color();
 for(const pile of piles.values()){
  if(pile.length<2)continue;
  const first=pile[0],paint=(first.material as T.MeshStandardMaterial).clone(),mapped=!!paint.map,plain=paint.type==='MeshStandardMaterial';
  let count=0,corners=0;for(const m of pile){count+=m.geometry.attributes.position.count;corners+=m.geometry.index?.count??m.geometry.attributes.position.count;}
  const position=new Float32Array(count*3),normal=new Float32Array(count*3),color=new Float32Array(count*3),uv=mapped?new Float32Array(count*2):null,index=new Uint32Array(corners);
  let base=0,put=0;
  for(const m of pile){
   const g=m.geometry,p=g.attributes.position,n=g.attributes.normal,own=m.material as T.MeshStandardMaterial,c=own.vertexColors?g.attributes.color:null,u=g.attributes.uv;
   at.multiplyMatrices(home,m.matrixWorld);turn.getNormalMatrix(at);const mirrored=at.determinant()<0;
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(at).toArray(position,(base+i)*3);
    v.fromBufferAttribute(n,i).applyMatrix3(turn).normalize().toArray(normal,(base+i)*3);
    tint.copy(plain?own.color:WHITE);if(c){tint.r*=c.getX(i);tint.g*=c.getY(i);tint.b*=c.getZ(i);}tint.toArray(color,(base+i)*3);
    if(uv){uv[(base+i)*2]=u.getX(i);uv[(base+i)*2+1]=u.getY(i);}
   }
   const total=g.index?.count??p.count;
   for(let i=0;i<total;i+=3)for(let k=0;k<3;k++){const j=i+(mirrored?2-k:k);index[put++]=base+(g.index?g.index.getX(j):j);}
   base+=p.count;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(position,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setAttribute('color',new T.BufferAttribute(color,3));if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(index,1));
  if(plain)paint.color.set(0xffffff);paint.vertexColors=true;
  const mesh=new T.Mesh(g,paint);mesh.name='Welded scenery';mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;into.add(mesh);welded.push(mesh);
  // The originals stay in place, unseen and undrawn, so a job that owns or counts them still can.
  for(const m of pile){m.layers.disableAll();m.castShadow=false;}
 }
 return welded;
}
/** Weld one still group in place and hand it back, ready to add to a scene. */
export function welded<G extends T.Object3D>(group:G):G{weldStatic([group],group);return group;}
const WHITE=new T.Color(1,1,1);
