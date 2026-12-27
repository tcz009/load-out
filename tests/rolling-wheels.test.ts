import {readFileSync} from 'node:fs';
import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {MACHINES} from '../src/site-service/plant-drop-data';
import {rollingWheels} from '../src/site-service/rolling-wheels';
/** The approved scissor lift with its real surfaces, read straight from the file. */
function lift(){
 const b=readFileSync('public/assets/blueprint-kit/models/site-scissor-lift.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n),root=new T.Group();
 const read=(i:number)=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],k=a.type==='VEC3'?3:1,w=a.componentType===5123?2:4,s=v.byteStride??k*w,o=(v.byteOffset??0)+(a.byteOffset??0),out:number[]=[];for(let q=0;q<a.count;q++)for(let c=0;c<k;c++){const p=o+q*s+c*w;out.push(a.componentType===5126?bin.readFloatLE(p):w===2?bin.readUInt16LE(p):bin.readUInt32LE(p));}return out;};
 for(const m of j.meshes)for(const p of m.primitives){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(read(p.attributes.POSITION),3));if(p.indices!==undefined)g.setIndex(read(p.indices));root.add(new T.Mesh(g,new T.MeshBasicMaterial()));}
 return root;
}
const corners=(root:T.Object3D)=>{const out:T.Vector3[]=[];root.updateMatrixWorld(true);root.traverse(o=>{if(o instanceof T.Mesh){const p=o.geometry.getAttribute('position'),x=o.geometry.index;for(let i=0;i<(x?.count??p.count);i++)out.push(new T.Vector3().fromBufferAttribute(p,x?x.getX(i):i).applyMatrix4(o.matrixWorld));}});return out;};
const sum=(v:T.Vector3[])=>v.map(p=>[p.x,p.y,p.z].map(c=>c.toFixed(3)).join()).sort().join('|');
describe('Wheels lifted out of a fused machine',()=>{
 it('leaves the scissor lift exactly as it was, with four whole wheels that turn on the ground',()=>{
  const root=lift(),was=corners(root),spec=MACHINES['site-scissor-lift'],w=rollingWheels(root,spec),now=corners(root);
  expect(now.length).toBe(was.length);expect(sum(now)).toBe(sum(was));expect(w).toHaveLength(4);
  const counts=w.map(g=>corners(g).length);expect(Math.min(...counts)).toBeGreaterThan(3000);expect(new Set(counts).size).toBe(1);
  for(const g of w){g.rotation.x=1.1;for(const p of corners(g)){const c=g.getWorldPosition(new T.Vector3());expect(Math.hypot(p.y-c.y,p.z-c.z)).toBeLessThan(spec.rear.r+.031);}}
  // The body keeps its own pieces: nothing but wheels sits this low and this far out.
  for(const g of w)g.removeFromParent();expect(corners(root).filter(p=>p.y<.05)).toEqual([]);
 });
});
