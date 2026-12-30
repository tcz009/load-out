import { expect,test } from 'vitest';
import { CONTROL_RACKS,CONTROL_UNITS,CONTROL_ART_IDS,CONTROL_U,CONTROL_RACK_BASE,controlSlots } from '../src/truss/show-control-kit';
import { getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_MODEL_URLS } from '../src/truss/kit-bench';
test('show control racks fit exact virtual slots and consume thirteen distinct individual modules',()=>{
 const all=CONTROL_RACKS.flatMap(r=>r.units);expect(new Set(all).size).toBe(13);
 expect(CONTROL_UNITS).toHaveLength(13);expect(CONTROL_ART_IDS).toHaveLength(19);
 for(const rack of CONTROL_RACKS){
  const slots=controlSlots(rack);expect(slots.at(-1)?.row).toBe(rack.capacity);
  expect(slots[0].at).toBe(CONTROL_RACK_BASE);
  for(let i=1;i<slots.length;i++)expect(slots[i].at).toBeCloseTo(slots[i-1].at+slots[i-1].unit.u*CONTROL_U,10);
  expect(equipmentDef(rack.id).blueprintContents).toEqual(rack.units.map(componentId=>({componentId,count:1})));
  expect(KIT_CARGO_MODEL_IDS).toContain(rack.id);expect(KIT_CARGO_MODEL_IDS).not.toContain(rack.id+'-open');
 }
 for(const u of CONTROL_UNITS){expect(getComponent(u.id)?.paletteGroup).toBe('control');expect(KIT_COMPONENT_MODELS[u.id]).toBe(u.id);}
 for(const id of CONTROL_ART_IDS){expect((KIT_MODEL_URLS as Record<string,string>)[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
});
