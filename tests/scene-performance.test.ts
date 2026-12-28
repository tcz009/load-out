import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {batchStaticMeshes,weldStatic} from '../src/render/scene-performance';

describe('static scenic batching',()=>{
 it('combines equal opaque materials and preserves transformed world extents',()=>{
  const group=new T.Group(),mat=new T.MeshStandardMaterial();
  for(const x of [-3,0,3]){const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),mat);mesh.position.set(x,2,5);mesh.castShadow=true;group.add(mesh);}
  const bounds=new T.Box3().setFromObject(group);
  batchStaticMeshes(group);
  expect(group.children.length).toBe(1);
  const mesh=group.children[0] as T.Mesh;expect(mesh.castShadow).toBe(true);
  expect(mesh.geometry.index!.count).toBe(108);
  expect(new T.Box3().setFromObject(group).equals(bounds)).toBe(true);
 });
 it('does not merge interactive named, excluded, translucent or instanced geometry',()=>{
  const group=new T.Group(),mat=new T.MeshStandardMaterial(),geo=()=>new T.BoxGeometry(1,1,1);
  const interactive=new T.Mesh(geo(),mat),excluded=new T.Mesh(geo(),mat),tagged=new T.Mesh(geo(),mat);interactive.name='target';tagged.userData.slot=1;
  const transparent=new T.Mesh(geo(),new T.MeshBasicMaterial({transparent:true})),instanced=new T.InstancedMesh(geo(),mat,2);
  group.add(interactive,excluded,tagged,transparent,instanced,new T.Mesh(geo(),mat),new T.Mesh(geo(),mat));
  batchStaticMeshes(group,new Set([excluded]));
  expect(group.children).toHaveLength(6);
  for(const obj of [interactive,excluded,tagged,transparent,instanced])expect(group.children).toContain(obj);
 });
});
describe('welding still scenery',()=>{
 const box=(m:T.Material,x=0)=>{const b=new T.Mesh(new T.BoxGeometry(1,1,1),m);b.position.x=x;b.castShadow=true;return b;},drawn=(o:T.Object3D)=>{const l:T.Mesh[]=[];o.traverse(x=>{if(x instanceof T.Mesh&&x.layers.mask)l.push(x);});return l;};
 it('draws differently painted copies as one piece, each corner keeping its place, colour and facing',()=>{
  const root=new T.Group(),nested=new T.Group();nested.position.set(2,1,-3);nested.rotation.y=.7;nested.scale.set(-1,2,1);root.position.x=9;
  const red=new T.MeshStandardMaterial({color:'#c03020',roughness:.68}),blue=new T.MeshStandardMaterial({color:'#2040a0',roughness:.68});
  nested.add(box(red),box(blue,2));root.add(nested,box(blue.clone(),-4));root.updateMatrixWorld(true);
  const was=new T.Box3().setFromObject(root),[one,...rest]=weldStatic([nested,root.children[1]],root);expect(rest).toHaveLength(0);expect(drawn(root)).toEqual([one]);
  root.updateMatrixWorld(true);const now=new T.Box3().setFromObject(one);expect(now.min.distanceTo(was.min)).toBeLessThan(1e-5);expect(now.max.distanceTo(was.max)).toBeLessThan(1e-5);
  const g=one.geometry,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,ix=g.index!,v=(a:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>new T.Vector3().fromBufferAttribute(a,i);
  expect([c.getX(0),c.getY(0),c.getZ(0)].map(x=>+x.toFixed(4))).toEqual(red.color.toArray().map(x=>+x.toFixed(4)));expect(c.getZ(24)).toBeCloseTo(blue.color.b,4);
  // Every face still turns outwards, the mirrored ones too.
  for(let i=0;i<ix.count;i+=3){const [a,b,d]=[0,1,2].map(k=>v(p,ix.getX(i+k)));expect(b.sub(a).cross(d.sub(a)).dot(v(n,ix.getX(i)))).toBeGreaterThan(0);}
 });
 it('leaves lamps, clear, hidden, moving and differently finished parts alone',()=>{
  const root=new T.Group(),m=()=>new T.MeshStandardMaterial({color:'#888888'}),lamp=box(m()),clear=box(new T.MeshStandardMaterial({transparent:true})),shiny=box(new T.MeshStandardMaterial({metalness:.9})),crowd=new T.InstancedMesh(new T.BoxGeometry(),m(),3),off=box(m());off.visible=false;
  root.add(lamp,clear,shiny,crowd,off,box(m()),box(m(),3));const [one]=weldStatic([root],root,new Set([lamp]));
  expect(new Set(drawn(root))).toEqual(new Set([lamp,clear,shiny,crowd,off,one]));
 });
});
