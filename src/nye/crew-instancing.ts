import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Actor} from '../site-service/crew-verbs';
/** Many people for the price of one. The shared crew person is over twenty
 * separate pieces; fifteen of them, or two football teams, would cost a phone
 * hundreds of draws. Each person still walks and holds things exactly as before,
 * but the pieces are drawn together: one instanced draw for each body part. */
type Slot={mesh:T.InstancedMesh;targets:T.Object3D[];owner:number[]};
const NOWHERE=new T.Matrix4().makeScale(0,0,0);
const colourOf=(m:T.Mesh)=>(m.material as T.MeshStandardMaterial).color;
const meshes=(root:T.Object3D)=>{const out:T.Mesh[]=[];root.traverse(o=>{if(o instanceof T.Mesh)out.push(o);});return out;};
function plain(m:T.Mesh,matrix:T.Matrix4,colour?:T.Color){
 const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);g.applyMatrix4(matrix);g.name=m.geometry.name;
 if(colour){const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)colour.toArray(c,i*3);g.setAttribute('color',new T.BufferAttribute(c,3));}return g;
}
export class Squad{
 readonly group=new T.Group();private readonly slots:Slot[]=[];
 /** Everybody must be built the same way; only colours may differ. */
 constructor(readonly actors:readonly Actor[],shadows=true){
  const bodies=actors.map(a=>a.root.children[0]),parts=bodies.map(meshes),same:T.BufferGeometry[]=[],limbs=new Map<T.BufferGeometry,{at:T.Mesh[];owner:number[]}>();
  const add=(geometry:T.BufferGeometry,material:T.Material,targets:T.Object3D[],owner:number[],colours?:T.Color[])=>{
   const mesh=new T.InstancedMesh(geometry,material,targets.length);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=shadows;mesh.receiveShadow=true;colours?.forEach((c,i)=>mesh.setColorAt(i,c));this.group.add(mesh);this.slots.push({mesh,targets,owner});};
  const cloth=()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.77}),all=actors.map((_,i)=>i);
  actors.forEach(a=>a.root.updateMatrixWorld(true));const back=bodies[0].matrixWorld.clone().invert();
  // Head and body: whatever is the same colour on everybody becomes one piece.
  parts[0].forEach((m,k)=>{const colours=parts.map(p=>colourOf(p[k])),at=back.clone().multiply(m.matrixWorld);if(colours.every(c=>c.equals(colours[0])))same.push(plain(m,at,colours[0]));else add(plain(m,at),cloth(),[...bodies],all,colours);});
  if(same.length){const m=cloth(),one=mergeGeometries(same)!;one.name=same.some(g=>g.name==='person-torso')?'person-torso':'person-parts';m.vertexColors=true;add(one,m,[...bodies],all);for(const g of same)g.dispose();}
  // Arms and legs move on their own: every left and right of one shape together.
  const firsts=meshes(actors[0].root).filter(m=>!parts[0].includes(m));
  actors.forEach((a,i)=>meshes(a.root).filter(m=>!parts[i].includes(m)).forEach((m,k)=>{const key=firsts[k].geometry,e=limbs.get(key)??{at:[],owner:[]};e.at.push(m);e.owner.push(i);limbs.set(key,e);}));
  for(const [g,{at,owner}] of limbs)add(plain(new T.Mesh(g),new T.Matrix4()),cloth(),at,owner,at.map(colourOf));
 }
 /** Copy where everybody is now. Call once a frame, after they have moved. */
 update(){
  if(!this.group.visible)return;for(const a of this.actors)if(a.root.visible)a.root.updateMatrixWorld(true);
  for(const {mesh,targets,owner} of this.slots){targets.forEach((t,i)=>mesh.setMatrixAt(i,this.actors[owner[i]].root.visible?t.matrixWorld:NOWHERE));mesh.instanceMatrix.needsUpdate=true;}
 }
}
/** The same for loose kit: one model, drawn wherever each of these stands. */
export class Copies{
 readonly group=new T.Group();private readonly parts:T.InstancedMesh[]=[];
 constructor(model:T.Object3D,readonly roots:readonly T.Object3D[]){
  model.updateMatrixWorld(true);for(const m of meshes(model)){const i=new T.InstancedMesh(m.geometry.clone().applyMatrix4(m.matrixWorld),m.material as T.Material,roots.length);i.instanceMatrix.setUsage(T.DynamicDrawUsage);i.frustumCulled=false;i.castShadow=m.castShadow;i.receiveShadow=true;this.parts.push(i);this.group.add(i);}
 }
 update(){for(const r of this.roots)r.updateMatrixWorld(true);for(const p of this.parts){this.roots.forEach((r,i)=>p.setMatrixAt(i,r.visible?r.matrixWorld:NOWHERE));p.instanceMatrix.needsUpdate=true;}}
}
