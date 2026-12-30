import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** Approved models as one piece each, their own colours painted on, so that any
 * number of them cost one draw. */
type Pick=(m:T.Mesh)=>boolean;
const meshes=(root:T.Object3D,stop:ReadonlySet<T.Object3D>=new Set())=>{const out:T.Mesh[]=[],go=(o:T.Object3D)=>{if(o!==root&&stop.has(o))return;if(o instanceof T.Mesh)out.push(o);o.children.forEach(go);};go(root);return out;};
export const colourOf=(m:T.Mesh)=>((Array.isArray(m.material)?m.material[0]:m.material) as T.MeshStandardMaterial).color;
/** Everything `pick` says yes to under `root`, as it stands now, measured from `frame`. `white` leaves the paint off, to be given by each copy. */
export function bake(root:T.Object3D,o:{pick?:Pick;stop?:ReadonlySet<T.Object3D>;frame?:T.Object3D;white?:boolean;extra?:readonly T.BufferGeometry[]}={}):T.BufferGeometry{
 root.updateWorldMatrix(true,true);const back=(o.frame??root).matrixWorld.clone().invert(),parts:T.BufferGeometry[]=[...o.extra??[]];
 for(const m of meshes(root,o.stop)){
  if(o.pick&&!o.pick(m))continue;const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()) as T.BufferGeometry,had=g.getAttribute('color'),base=colourOf(m),n=g.attributes.position.count,c=new Float32Array(n*3);
  for(let i=0;i<n;i++){c[i*3]=o.white?1:base.r*(had?had.getX(i):1);c[i*3+1]=o.white?1:base.g*(had?had.getY(i):1);c[i*3+2]=o.white?1:base.b*(had?had.getZ(i):1);}
  for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);const plain=new T.BufferGeometry();plain.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:n*3},(_,i)=>g.attributes.position.getComponent(Math.floor(i/3),i%3)),3));plain.setAttribute('normal',new T.BufferAttribute(Float32Array.from({length:n*3},(_,i)=>g.attributes.normal.getComponent(Math.floor(i/3),i%3)),3));
  plain.setAttribute('color',new T.BufferAttribute(c,3));plain.applyMatrix4(back.clone().multiply(m.matrixWorld));g.dispose();parts.push(plain);
 }
 if(!parts.length)throw Error('Nothing to draw in '+root.name);const out=mergeGeometries(parts)!;for(const p of parts)if(!o.extra?.includes(p))p.dispose();return out;
}
/** A plain painted box, to go in with the rest. */
export function slab(w:number,h:number,d:number,x:number,y:number,z:number,hex:number):T.BufferGeometry{
 const g=new T.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z),k=new T.Color(hex),c=new Float32Array(g.attributes.position.count*3);for(let i=0;i<c.length;i+=3)k.toArray(c,i);g.setAttribute('color',new T.BufferAttribute(c,3));g.deleteAttribute('uv');return g;
}
/** As many copies of one shape as there are this frame. */
export class Many{
 readonly mesh:T.InstancedMesh;private n=0;
 constructor(into:T.Object3D,geometry:T.BufferGeometry,material:T.Material,private most:number,shadow=true){this.mesh=new T.InstancedMesh(geometry,material,most);this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;into.add(this.mesh);}
 start(){this.n=0;}
 put(m:T.Matrix4,colour?:T.Color){if(this.n>=this.most)return;this.mesh.setMatrixAt(this.n,m);if(colour)this.mesh.setColorAt(this.n,colour);this.n++;}
 done(){this.mesh.count=this.n;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}
 dispose(){this.mesh.geometry.dispose();this.mesh.dispose();}
}
