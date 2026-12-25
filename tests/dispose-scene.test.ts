import * as T from 'three';
import {expect,test,vi} from 'vitest';
import {disposeSceneResources,rememberBorrowedResources,releaseBorrowedResources,type Owned} from '../src/render/dispose-scene';
test('deduplicates owned mesh, material, texture, instance buffers and line resources while preserving shared art',()=>{
 const geo=new T.BoxGeometry(),tex=new T.Texture(),mat=new T.MeshBasicMaterial({map:tex}),sharedTex=new T.Texture(),sharedMat=new T.MeshStandardMaterial({map:sharedTex}),sharedGeo=new T.SphereGeometry();
 const lineGeo=new T.BufferGeometry(),lineMat=new T.LineBasicMaterial(),line=new T.LineSegments(lineGeo,lineMat);
 const a=new T.Group(),b=new T.Group(),batch=new T.InstancedMesh(geo,mat,4);
 a.add(new T.Mesh(geo,[mat,sharedMat]),batch,new T.Mesh(sharedGeo,sharedMat),line);b.add(new T.Mesh(geo,mat));
 const owned=[geo,tex,mat,batch,lineGeo,lineMat],protectedResources=[sharedTex,sharedMat,sharedGeo];
 const ownedSpies=owned.map(o=>vi.spyOn(o,'dispose')),protectedSpies=protectedResources.map(o=>vi.spyOn(o,'dispose'));
 disposeSceneResources([a,b],new Set([sharedGeo]),m=>m===sharedMat);
 for(const s of ownedSpies)expect(s).toHaveBeenCalledTimes(1);for(const s of protectedSpies)expect(s).not.toHaveBeenCalled();
});

test('borrowed GPU release removes registered callbacks without losing reusable geometry/texture source data',()=>{
 const geometry=new T.BoxGeometry(),texture=new T.Texture(),material=new T.MeshBasicMaterial({map:texture}),mesh=new T.Mesh(geometry,material),cache=new Set<Owned>();
 rememberBorrowedResources(mesh,cache);expect(cache.size).toBe(3);rememberBorrowedResources(mesh,cache);expect(cache.size).toBe(3);
 const position=geometry.getAttribute('position'),source=texture.source;
 const disposed=vi.fn();material.addEventListener('dispose',disposed);geometry.addEventListener('dispose',disposed);texture.addEventListener('dispose',disposed);
 releaseBorrowedResources(cache);expect(disposed).toHaveBeenCalledTimes(3);expect(cache.size).toBe(0);expect(geometry.getAttribute('position')).toBe(position);expect(material.map).toBe(texture);expect(texture.source).toBe(source);
});
