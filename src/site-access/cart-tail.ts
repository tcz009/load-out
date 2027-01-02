import * as T from 'three';
/** The cart comes as one fused model. This lifts its tail board out, latches and all, as a part that folds down on its bottom edge: whole pieces only, so nothing is cut and the cart looks the same with it up. */
export const TAIL={x:0,y:.835,z:-1.565,/** its top edge, from the hinge */top:.315,/** the middle of its thickness */mid:.035} as const;
const inside=(x:number,y:number,z:number)=>Math.abs(x)<.6&&y>.82&&y<1.16&&z>-1.605&&z<-1.485;
export function tailBoard(root:T.Object3D):T.Group{
 root.updateMatrixWorld(true);const home=root.matrixWorld.clone().invert(),tail=new T.Group(),meshes:T.Mesh[]=[];tail.name='Tail';tail.position.set(TAIL.x,TAIL.y,TAIL.z);root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o);});root.add(tail);
 for(const m of meshes){const g=m.geometry as T.BufferGeometry,p=g.getAttribute('position'),n=g.index?g.index.count:p.count,at=(i:number)=>g.index?g.index.getX(i):i,to=home.clone().multiply(m.matrixWorld),v=new T.Vector3(),ids=new Map<string,number>(),id=new Int32Array(p.count),ok:boolean[]=[];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(to);const k=v.toArray().map(c=>Math.round(c*1e4)).join();let q=ids.get(k);if(q===undefined){q=ids.size;ids.set(k,q);ok.push(inside(v.x,v.y,v.z));}id[i]=q;}
  const up=ok.map((_,i)=>i),top=(a:number)=>{while(up[a]!==a)a=up[a]=up[up[a]];return a;};for(let i=0;i<n;i+=3){const a=top(id[at(i)]);up[top(id[at(i+1)])]=a;up[top(id[at(i+2)])]=top(a);}
  const whole=ok.map(()=>true);ok.forEach((k,i)=>{if(!k)whole[top(i)]=false;});const keep:number[]=[],part:number[]=[];for(let i=0;i<n;i+=3)(whole[top(id[at(i)])]?part:keep).push(at(i),at(i+1),at(i+2));if(!part.length)continue;
  const cut=(list:number[])=>{const q=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))q.setAttribute(k,a);q.setIndex(list);return q;},q=cut(part).toNonIndexed();q.applyMatrix4(new T.Matrix4().makeTranslation(-TAIL.x,-TAIL.y,-TAIL.z).multiply(to));const o=new T.Mesh(q,m.material);o.castShadow=m.castShadow;o.receiveShadow=m.receiveShadow;tail.add(o);m.geometry=cut(keep);}
 if(!tail.children.length)throw Error('The cart has no tail board to let down.');return tail;
}
/** 0 up, 1 hanging down behind. */
export const setTail=(tail:T.Object3D,down:number)=>{tail.rotation.x=-Math.PI*down;tail.updateMatrixWorld(true);};
