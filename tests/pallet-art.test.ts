import {expect,test,vi,afterEach} from 'vitest';
afterEach(()=>vi.unstubAllGlobals());
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {PALLET_IDS,PALLET_DIMENSIONS,buildPalletArt,supportPalletHeight} from '../src/render/pallet-models';
import {equipmentDef} from '../src/game/equipment';
import {createKitCatalog} from '../src/showroom/kit-catalog';
import {FORKLIFT_LOADS,FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {buildCargoVisual} from '../src/forklift/forklift-rigs';

test.each(PALLET_IDS)('%s has a separate real compact matching asset and open forklift channels',id=>{
 const [w,h,d]=PALLET_DIMENSIONS[id].map(n=>n*2);
 const g=buildPalletArt(id);g.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3());
 expect(size.x).toBeCloseTo(w,3);expect(size.y).toBeCloseTo(h,2);expect(size.z).toBeCloseTo(d,3);
 for(const x of [-.205*w,.205*w]){
  const ray=new T.Raycaster(new T.Vector3(x,0,-d),new T.Vector3(0,0,1));
  expect(ray.intersectObject(g,true)).toHaveLength(0);
 }
 for(const z of [-.20*d,.20*d]){
  const ray=new T.Raycaster(new T.Vector3(-w,0,z),new T.Vector3(1,0,0));
  expect(ray.intersectObject(g,true)).toHaveLength(0);
 }
 const record=createKitCatalog().find(r=>r.key==='cargo:'+id)!;
 expect(record.source).toBe('glb');expect(record.thumbnail).toContain('festival-kit/images/'+id+'.webp');
 const glb=readFileSync('public/assets/festival-kit/models/'+id+'.glb');
 expect(glb.toString('ascii',0,4)).toBe('glTF');expect(glb.length).toBeLessThan(100_000);
 expect(readFileSync('public/assets/festival-kit/images/'+id+'.png').toString('ascii',1,4)).toBe('PNG');
});
test('legacy physics, carrier inventory and fifteen shifts unchanged; support deck open, within envelope',()=>{
 expect(equipmentDef('pallet').dims).toEqual([3,1,2]);expect(equipmentDef('pallet').weightKg).toBe(20);
 expect(equipmentDef('pallet').topLoadKg).toBe(450);
 expect(equipmentDef('pallet-euro').catalogOnly).toBe(true);expect(equipmentDef('pallet-steel').catalogOnly).toBe(true);
 expect(FORKLIFT_LEVELS).toHaveLength(15);
 const regular=buildCargoVisual(FORKLIFT_LOADS.concrete_ballast),support=regular.group.children[0],h=regular.dims[1];
 expect(support.name).toBe('forklift-timber-support');expect(support.visible).toBe(true);
 support.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(support);
 expect(b.min.y).toBeCloseTo(-h*.25,3);expect(b.max.y).toBeCloseTo((-h/2+supportPalletHeight(h))*.5,3);
 const packed=buildCargoVisual(FORKLIFT_LOADS.cable_ramp_pallet);expect(packed.group.children[0].visible).toBe(false);
 expect(packed.model.children.filter(c=>c.name==='equipment-pallet')).toHaveLength(1);
 regular.disposeArt();packed.disposeArt();
});

test('different native pallet styles also appear as visual support in existing forklift jobs',()=>{
 vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});
 const feet=buildCargoVisual(FORKLIFT_LOADS.fence_feet),generator=buildCargoVisual(FORKLIFT_LOADS.generator);
 expect(feet.group.children[0].userData.palletVariant).toBe('pallet-steel');
 expect(generator.group.children[0].userData.palletVariant).toBe('pallet-euro');
 expect(feet.group.children[0].visible).toBe(true);expect(generator.group.children[0].visible).toBe(true);
 feet.disposeArt();generator.disposeArt();
});
