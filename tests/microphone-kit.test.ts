import { expect,test } from 'vitest';
import { VOCAL_MIC,MIC_CASE,MIC_ART_IDS } from '../src/truss/microphone-kit';
import { COMPONENTS,getComponent } from '../src/truss/components';
import { equipmentDef } from '../src/game/equipment';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS,KIT_CARGO_MODEL_IDS,KIT_COMPONENT_MODELS } from '../src/truss/kit-bench';
test('standalone vocal mic and six-mic flightcase keep existing stand stock unchanged',()=>{
 expect(COMPONENTS.filter(c=>c.id===VOCAL_MIC.id)).toHaveLength(1);
 expect(getComponent(VOCAL_MIC.id)?.paletteGroup).toBe('audio');
 expect(equipmentDef(MIC_CASE.id).blueprintContents).toEqual(MIC_CASE.contents);
 expect(equipmentDef('band-mic-case').blueprintContents).toEqual([{componentId:'boom-mic-stand',count:3}]);
 expect(KIT_COMPONENT_MODELS[VOCAL_MIC.id]).toBe(VOCAL_MIC.id);
 for(const id of MIC_ART_IDS){expect(KIT_MODEL_URLS[id]).toContain(id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[id]).toContain(id+'.webp');}
 expect(KIT_CARGO_MODEL_IDS).toContain(MIC_CASE.id);expect(KIT_CARGO_MODEL_IDS).not.toContain('audio-microphone-case-open');
});
