import {expect,test} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {equipmentDef} from '../src/game/equipment';
import {FORKLIFT_LEVELS,FORKLIFT_LOADS} from '../src/forklift/forklift-data';
import {createKitCatalog} from '../src/showroom/kit-catalog';
import {FESTIVAL_MODEL_URLS,FESTIVAL_THUMBNAILS} from '../src/festival/festival-kit';
import {buildCableRampPalletModel} from '../src/render/equipment-models';
import {buildCargoVisual} from '../src/forklift/forklift-rigs';
import * as T from 'three';
test('loaded carrier links eight existing cargo ramps and one existing timber pallet without changing their weights',()=>{
 const e=equipmentDef('cable-ramp-pallet');
 expect(e.cargoContents).toEqual([{equipmentId:'cable_ramp',count:8},{equipmentId:'pallet',count:1}]);
 expect(e.weightKg).toBe(e.cargoContents!.reduce((n,c)=>n+equipmentDef(c.equipmentId).weightKg*c.count,0));
 expect(e.topLoadKg).toBe(0);expect(e.catalogOnly).toBe(true);
 expect(equipmentDef('cable_ramp').weightKg).toBe(30);expect(equipmentDef('pallet').weightKg).toBe(20);
 const record=createKitCatalog().find(r=>r.key==='cargo:'+e.id)!;
 expect(record.source).toBe('glb');expect(record.cargoContents).toEqual(e.cargoContents);
 expect(record.modelUrl).toBe(FESTIVAL_MODEL_URLS[e.id]);expect(existsSync('public/'+FESTIVAL_THUMBNAILS[e.id].replace(/^\.?\//,''))).toBe(true);
});
test('actual native packed art and fallback have eight original ramp shapes, one pallet, compact GLB and matching dimensions',()=>{
 const id='cable-ramp-pallet',file='public/'+FESTIVAL_MODEL_URLS[id].replace(/^\.?\//,''),bytes=readFileSync(file);
 expect(bytes.length).toBeLessThan(512*1024);expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
 const glb=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString('utf8'));
 expect(glb.nodes.filter((n:{name?:string})=>n.name==='equipment-cable_ramp')).toHaveLength(8);
 expect(glb.nodes.filter((n:{name?:string})=>n.name==='equipment-pallet')).toHaveLength(1);
 expect(glb.meshes).toHaveLength(3);
 const fallback=buildCableRampPalletModel(),bounds=new T.Box3().setFromObject(fallback),size=bounds.getSize(new T.Vector3());
 expect(fallback.children.filter(o=>o.name==='equipment-cable_ramp')).toHaveLength(8);expect(fallback.children.filter(o=>o.name==='equipment-pallet')).toHaveLength(1);
 expect(bounds.min.y).toBeCloseTo(-1);expect(size.x).toBeLessThanOrEqual(3);expect(size.y).toBeLessThanOrEqual(2);expect(size.z).toBeLessThanOrEqual(2);
 const visual=buildCargoVisual(FORKLIFT_LOADS.cable_ramp_pallet);expect(visual.dims).toEqual([3,2,2]);expect(visual.model.children.filter(o=>o.name==='equipment-cable_ramp')).toHaveLength(8);visual.disposeArt();
});
test('Ramp Round-Up is a distinct fifteenth playable manifest with two packed carriers; old fourteen exclude the carrier',()=>{
 const existing=FORKLIFT_LEVELS.slice(0,14),shift=FORKLIFT_LEVELS.at(-1)!;
 expect(existing.some(l=>l.trucks.some(t=>t.cargo.some(c=>c.loadId==='cable_ramp_pallet')))).toBe(false);
 expect(shift.id).toBe('FF015');expect(shift.forkliftId).toBe('rough-terrain');expect(shift.terrain).toBe('trackway');
 expect(shift.trucks[0].cargo.find(c=>c.loadId==='cable_ramp_pallet')?.count).toBe(2);
});
