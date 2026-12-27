import * as T from 'three';
/** Some approved machines come as one fused model. This lifts their road wheels
 * out as parts that can turn: only pieces that lie wholly inside a wheel go, so
 * nothing is cut and the machine looks the same standing still. */
export type WheelSpec={rear:{z:number;r:number;x:readonly number[]};front:{z:number;r:number;x:readonly number[]}};
export function rollingWheels(root:T.Object3D,spec:WheelSpec):T.Group[]{
 root.updateMatrixWorld(true);const home=root.matrixWorld.clone().invert(),hubs=[spec.rear,spec.front].flatMap(w=>[-1,1].map(side=>({x:side*(w.x[0]+w.x[1])/2,half:(w.x[1]-w.x[0])/2+.04,z:w.z,r:w.r,g:new T.Group()})));
 for(const h of hubs){h.g.position.set(h.x,h.r,h.z);h.g.name='Wheel';root.add(h.g);}
 const meshes:T.Mesh[]=[];root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o);});
 for(const m of meshes){
  const g=m.geometry as T.BufferGeometry,p=g.getAttribute('position'),n=g.index?g.index.count:p.count,at=(i:number)=>g.index?g.index.getX(i):i,to=home.clone().multiply(m.matrixWorld),v=new T.Vector3(),ids=new Map<string,number>(),id=new Int32Array(p.count),pos:number[]=[];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(to);const k=v.toArray().map(c=>Math.round(c*1e4)).join();let q=ids.get(k);if(q===undefined){q=ids.size;ids.set(k,q);pos.push(v.x,v.y,v.z);}id[i]=q;}
  const up=Int32Array.from({length:ids.size},(_,i)=>i),top=(a:number)=>{while(up[a]!==a)a=up[a]=up[up[a]];return a;};
  for(let i=0;i<n;i+=3){const a=top(id[at(i)]);up[top(id[at(i+1)])]=a;up[top(id[at(i+2)])]=top(a);}
  // A piece belongs to a wheel when every one of its corners is inside it.
  const inside=hubs.map(h=>{const ok=new Uint8Array(ids.size).fill(1);for(let i=0;i<ids.size;i++)if(Math.abs(pos[i*3]-h.x)>h.half||Math.hypot(pos[i*3+1]-h.r,pos[i*3+2]-h.z)>h.r+.03)ok[top(i)]=0;return ok;});
  const keep:number[]=[],parts:number[][]=hubs.map(()=>[]);for(let i=0;i<n;i+=3){const c=top(id[at(i)]),w=inside.findIndex(ok=>ok[c]===1);(w<0?keep:parts[w]).push(at(i),at(i+1),at(i+2));}
  if(keep.length===n)continue;
  parts.forEach((list,w)=>{if(!list.length)return;const whole=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))whole.setAttribute(k,a);whole.setIndex(list);const q=whole.toNonIndexed();q.applyMatrix4(new T.Matrix4().makeTranslation(-hubs[w].x,-hubs[w].r,-hubs[w].z).multiply(to));const o=new T.Mesh(q,m.material);o.castShadow=m.castShadow;o.receiveShadow=m.receiveShadow;hubs[w].g.add(o);});
  const rest=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))rest.setAttribute(k,a);rest.setIndex(keep);m.geometry=rest;
 }
 return hubs.map(h=>h.g);
}
