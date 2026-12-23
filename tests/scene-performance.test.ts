import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {batchStaticMeshes} from '../src/render/scene-performance';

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
