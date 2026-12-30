import { expect,test } from 'vitest';
import { LIFTING_PARTS,LIFTING_CASES,LIFTING_ART_IDS,RIG_PREP_PLAN,liftingCaseSlots } from '../src/truss/lifting-kit';
import { getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_MODEL_URLS } from '../src/truss/kit-bench';
test('rigging prep packs every canonical item in all three cases exactly once per stock count',()=>{
 expect(LIFTING_PARTS).toHaveLength(11);expect(LIFTING_CASES).toHaveLength(3);expect(LIFTING_ART_IDS).toHaveLength(17);
 expect(RIG_PREP_PLAN).toHaveLength(25);expect(new Set(RIG_PREP_PLAN.map(p=>p.id))).toEqual(new Set(LIFTING_PARTS.map(p=>p.id)));
 for(const p of LIFTING_PARTS){expect(getComponent(p.id)?.paletteGroup).toBe('rigging');expect(KIT_COMPONENT_MODELS[p.id]).toBe(p.id);}
 for(const c of LIFTING_CASES){
  expect(equipmentDef(c.id).blueprintContents).toEqual(c.contents);expect(KIT_CARGO_MODEL_IDS).toContain(c.id);expect(KIT_CARGO_MODEL_IDS).not.toContain(c.id+'-open');
  const slots=liftingCaseSlots(c.id);expect(slots.map(s=>s.key)).toEqual(RIG_PREP_PLAN.filter(p=>p.caseId===c.id).map(p=>p.id));
  for(const s of slots){expect(s.height).toBeGreaterThan(0);expect(s.cw).toBeGreaterThan(0);expect(s.cd).toBeGreaterThan(0);}
 }
 for(const id of LIFTING_ART_IDS){expect((KIT_MODEL_URLS as Record<string,string>)[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
});
