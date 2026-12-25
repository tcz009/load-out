import {describe,expect,test,vi} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {cargoArtSpec,cargoArtUrl,fitCargoArt} from '../src/forklift/cargo-art';
import {FORKLIFT_LOADS} from '../src/forklift/forklift-data';
import {buildCargoVisual,CELL} from '../src/forklift/forklift-rigs';
import {equipmentDef} from '../src/game/equipment';

const cases=[
 ['heras_stillage','heras_fence','heras-stillage',false,1],
 ['mojo_barrier','pedestrian_barrier','mojo-front-barrier',true,1],
 ['trackway_panel','cable_ramp','flooring-heavy-trackway-mat',true,1],
 ['concrete_ballast','pallet','festival-ballast',true,2],
 ['fence_feet','fence_foot','fence_foot',true,4],
] as const;
const sizes:Record<string,readonly[number,number,number]>={
 'heras-stillage':[3.6,2.5,1.5],
 'mojo-front-barrier':[1.5,1.18,.93],
 'flooring-heavy-trackway-mat':[3.22,.1155,1.54],
 'festival-ballast':[1.12,.903,.794],
 'fence_foot':[2,.4,1],
};
function part(id:string){
 const template=new T.Group();const [w,h,d]=sizes[id];
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial());mesh.position.set(.17,h/2,-.2);template.add(mesh);return template;
}
function assertBounds(g:T.Object3D,dims:readonly[number,number,number],keep:boolean,scale=1){
 g.updateWorldMatrix(true,true);const m=new T.Box3().setFromObject(g),[w,h,d]=dims.map(n=>n*scale);
 expect(m.min.x).toBeGreaterThanOrEqual(-w/2-1e-6);expect(m.max.x).toBeLessThanOrEqual(w/2+1e-6);
 expect(m.min.z).toBeGreaterThanOrEqual(-d/2-1e-6);expect(m.max.z).toBeLessThanOrEqual(d/2+1e-6);
 expect(m.max.y).toBeLessThanOrEqual(h/2+1e-6);
 expect(m.min.y).toBeCloseTo(-h/2+(keep?Math.min(.30,dims[1]*.30)*scale:0),5);
}

describe('Forklift cargo visual-only aliases',()=>{
 test.each(cases)('%s uses %s physics with %s art', (id,type,assetId,keepPallet,count)=>{
   const load=FORKLIFT_LOADS[id],spec=cargoArtSpec(id)!;
   expect(load.equipmentType).toBe(type);
   expect(spec.assetId).toBe(assetId);expect(spec.keepPallet).toBe(keepPallet);
   expect(spec.columns*spec.rows).toBe(count);
   if(!spec.procedural){
     const url=cargoArtUrl(assetId);expect(url).toBeTruthy();
     const path='public'+url;
     expect(existsSync(path)).toBe(true);
     expect(readFileSync(path).toString('ascii',0,4)).toBe('glTF');
   }
   const dims=equipmentDef(type).dims;
   const model=fitCargoArt(part(assetId),dims,spec);
   expect(model.children).toHaveLength(count);assertBounds(model,dims,keepPallet);
 });
 test.each(cases)('%s loads correct GLB or real procedural feet, preserving dimensions',async(id,type,assetId,keepPallet,count)=>{
   const template=part(assetId),spy=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockResolvedValue({scene:template} as Awaited<ReturnType<GLTFLoader['loadAsync']>>);
   try{
     const load=FORKLIFT_LOADS[id],dims=equipmentDef(type).dims,v=buildCargoVisual(load);
     expect(v.dims).toEqual(dims);
     assertBounds(v.model,dims,keepPallet,CELL);
     await v.loadArt();
     if(cargoArtSpec(id)!.procedural){expect(spy).not.toHaveBeenCalled();expect(v.artState).toBe('procedural');expect(v.model.children).toHaveLength(count);}
     else{expect(spy).toHaveBeenCalledWith(cargoArtUrl(assetId));expect(v.artState).toBe('glb');expect(v.model.visible).toBe(false);const built=v.group.children.at(-1)!;expect(built.children).toHaveLength(count);assertBounds(built,dims,keepPallet,CELL);}
     expect(v.group.children[0].visible).toBe(keepPallet);
     v.disposeArt();
   }finally{spy.mockRestore();}
 });
 test('a failed native load retains the correct procedural stock fallback',async()=>{
   const spy=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockRejectedValue(Error('offline'));
   try{
    const v=buildCargoVisual(FORKLIFT_LOADS.concrete_ballast);await v.loadArt();
    expect(v.artState).toBe('fallback');expect(v.model.visible).toBe(true);expect(v.model.children).toHaveLength(2);
    v.disposeArt();
   }finally{spy.mockRestore();}
 });
});
