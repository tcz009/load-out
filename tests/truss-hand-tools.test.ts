import { expect,test } from 'vitest';
import { TRUSS_HAND_TOOLS,TRUSS_TOOL_CASE,TRUSS_TOOL_ART_IDS } from '../src/truss/rigging-hand-tools';
import { COMPONENTS,getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_COMPONENT_MODELS } from '../src/truss/kit-bench';
test('truss flightcase has separate pins, existing R clips and hammer, without duplicate stock',()=>{
  expect(equipmentDef(TRUSS_TOOL_CASE.id).blueprintContents).toEqual(TRUSS_TOOL_CASE.contents);
  expect(equipmentDef(TRUSS_TOOL_CASE.id).catalogOnly).toBe(true);
  expect(COMPONENTS.filter(c=>c.id==='safety-clip')).toHaveLength(1);
  expect(getComponent('safety-clip')?.occupancy.kind).toBe('nodeAux');
  for(const tool of TRUSS_HAND_TOOLS){expect(getComponent(tool.id)?.paletteGroup).toBe('rigging');expect(KIT_COMPONENT_MODELS[tool.id]).toBe(tool.id);}
  for(const id of TRUSS_TOOL_ART_IDS){expect(KIT_MODEL_URLS[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
  expect(KIT_CARGO_MODEL_IDS).toContain(TRUSS_TOOL_CASE.id);expect(KIT_CARGO_MODEL_IDS).not.toContain('rig-truss-hardware-case-open');
});
