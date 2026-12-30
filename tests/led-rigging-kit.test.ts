import { expect,test } from 'vitest';
import { LED_RIG_PARTS,LED_RIG_CARGO,LED_GROUND_STEPS,LED_FLOWN_STEPS,rigCabinetOrder } from '../src/led/led-rigging-kit';
import { getComponent } from '../src/truss/components';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS,KIT_COMPONENT_MODELS,KIT_CARGO_MODEL_IDS } from '../src/truss/kit-bench';
import { equipmentDef } from '../src/game/equipment';
test('each LED hardware model and carrier has a distinct art/stock registration',()=>{
 const ids=[...LED_RIG_PARTS,...LED_RIG_CARGO].map(p=>p.id);
 expect(new Set(ids).size).toBe(16);
 for(const p of LED_RIG_PARTS){
  expect(getComponent(p.id)?.paletteGroup).toBe('ledrig');expect(KIT_COMPONENT_MODELS[p.id]).toBe(p.id);
  expect(KIT_MODEL_URLS[p.id]).toContain(p.id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[p.id]).toContain(p.id+'.webp');
 }
 for(const p of LED_RIG_CARGO){expect(KIT_CARGO_MODEL_IDS).toContain(p.id);expect(equipmentDef(p.id).blueprintContents).toEqual(p.contents);expect(equipmentDef(p.id).catalogOnly).toBe(true);}
 expect(getComponent('rig-chain-motor')).toBeDefined();
});
test('ground and flown plans use individual supported parts and different cabinet order',()=>{
 expect(LED_GROUND_STEPS).toHaveLength(18);expect(LED_FLOWN_STEPS).toHaveLength(6);
 for(const item of LED_RIG_CARGO[0].contents)expect(LED_GROUND_STEPS.filter(s=>s.id===item.componentId)).toHaveLength(item.count);
 expect(rigCabinetOrder('flown')).toEqual([0,1,2,3,4,5,6,7]);
 expect(rigCabinetOrder('ground')).toEqual([4,5,6,7,0,1,2,3]);
});
