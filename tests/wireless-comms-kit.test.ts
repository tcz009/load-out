import { expect,test } from 'vitest';
import { WIRELESS_PARTS,WIRELESS_CASES,WIRELESS_ART_IDS,SOUNDCHECK_STEPS } from '../src/truss/wireless-comms-kit';
import { getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_MODEL_URLS } from '../src/truss/kit-bench';
test('wireless and comms cases link individual stock and the soundcheck plan uses all twelve devices',()=>{
 expect(WIRELESS_PARTS).toHaveLength(12);expect(WIRELESS_CASES).toHaveLength(5);expect(WIRELESS_ART_IDS).toHaveLength(22);
 expect(new Set(SOUNDCHECK_STEPS.map(s=>s.id))).toEqual(new Set(WIRELESS_PARTS.map(p=>p.id)));
 for(const p of WIRELESS_PARTS){expect(getComponent(p.id)?.paletteGroup).toBe('wireless');expect(KIT_COMPONENT_MODELS[p.id]).toBe(p.id);}
 for(const c of WIRELESS_CASES){expect(equipmentDef(c.id).blueprintContents).toEqual(c.contents);expect(KIT_CARGO_MODEL_IDS).toContain(c.id);expect(KIT_CARGO_MODEL_IDS).not.toContain(c.id+'-open');}
 for(const id of WIRELESS_ART_IDS){expect((KIT_MODEL_URLS as Record<string,string>)[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
 expect(equipmentDef('audio-microphone-case').blueprintContents).toEqual([{componentId:'audio-handheld-mic',count:6}]);
});
