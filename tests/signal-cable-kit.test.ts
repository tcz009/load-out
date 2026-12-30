import { expect,test } from 'vitest';
import { SIGNAL_LEADS,SIGNAL_CASES,SIGNAL_ART_IDS,PATCH_PLAN } from '../src/truss/signal-cable-kit';
import { getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_MODEL_URLS } from '../src/truss/kit-bench';
test('eleven cable types, three linked trunks and the simulated patch plan use canonical distinct stock',()=>{
 expect(SIGNAL_LEADS).toHaveLength(11);expect(SIGNAL_CASES).toHaveLength(3);expect(SIGNAL_ART_IDS).toHaveLength(17);
 expect(new Set(PATCH_PLAN.map(p=>p.id))).toEqual(new Set(SIGNAL_LEADS.map(p=>p.id)));
 for(const p of SIGNAL_LEADS){expect(getComponent(p.id)?.paletteGroup).toBe('signal');expect(KIT_COMPONENT_MODELS[p.id]).toBe(p.id);}
 for(const c of SIGNAL_CASES){expect(equipmentDef(c.id).blueprintContents).toEqual(c.contents);expect(KIT_CARGO_MODEL_IDS).toContain(c.id);expect(KIT_CARGO_MODEL_IDS).not.toContain(c.id+'-open');}
 for(const id of SIGNAL_ART_IDS){expect((KIT_MODEL_URLS as Record<string,string>)[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
 expect(equipmentDef('cable_trunk').blueprintContents).toBeUndefined();
});
