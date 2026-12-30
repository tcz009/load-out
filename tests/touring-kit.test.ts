import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {TOURING_LIGHTS,TOURING_CARRIERS,TOURING_REFERENCES,TOURING_MODEL_URLS,TOURING_THUMBNAILS,ACCESS_COMPONENTS,ACCESS_CARRIERS,ACCESS_REFERENCES} from '../src/touring/touring-kit';
import {EQUIPMENT_BY_ID} from '../src/game/equipment';
import {COMPONENTS} from '../src/truss/components';
import {createKitCatalog} from '../src/showroom/kit-catalog';
import {CREATIVE_BY_ID} from '../src/venues/creative-plan';
import {KIT_CARGO_MODEL_IDS,KIT_COMPONENT_MODELS} from '../src/truss/kit-bench';
import {SHIFT_GAFFER_CUES} from '../src/game/audio';
import {createTour,shiftCue,shiftForecast,normaliseTour} from '../src/touring/tour-day';
describe('touring kit and shift voice additions',()=>{
 it('registers exactly four fixtures and eight carriers without adding the open state to stock',()=>{
  expect(TOURING_LIGHTS).toHaveLength(4);expect(TOURING_CARRIERS).toHaveLength(8);expect(TOURING_REFERENCES).toHaveLength(2);expect(ACCESS_COMPONENTS).toHaveLength(5);expect(ACCESS_CARRIERS).toHaveLength(1);expect(ACCESS_REFERENCES).toHaveLength(2);
  const c=new Set(COMPONENTS.map(x=>x.id)),catalog=createKitCatalog();
  for(const row of [...TOURING_LIGHTS,...ACCESS_COMPONENTS]){
   expect(c.has(row.id),row.id).toBe(true);expect(CREATIVE_BY_ID[row.id]).toBeDefined();expect(KIT_COMPONENT_MODELS[row.id]).toBe(row.id);
  }
  for(const row of [...TOURING_CARRIERS,...ACCESS_CARRIERS]){
   const e=EQUIPMENT_BY_ID[row.id];expect(e.catalogOnly).toBe(true);expect(e.blueprintContents).toEqual(row.contents);expect(e.topLoadKg).toBe(0);
   expect(KIT_CARGO_MODEL_IDS).toContain(row.id);for(const part of row.contents)expect(c.has(part.componentId),part.componentId).toBe(true);
  }
  for(const row of TOURING_REFERENCES){expect(c.has(row.id)).toBe(false);expect(EQUIPMENT_BY_ID[row.id]).toBeUndefined();expect(catalog.find(x=>x.key==='reference:'+row.id)?.modelUrl).toBe(TOURING_MODEL_URLS[row.id]);expect(catalog.find(x=>x.key==='cargo:'+row.stockParent)?.approvedUrl).toBe(TOURING_MODEL_URLS[row.id]);}
  for(const row of ACCESS_REFERENCES){expect(c.has(row.id)).toBe(false);expect(EQUIPMENT_BY_ID[row.id]).toBeUndefined();expect(catalog.find(x=>x.key==='reference:'+row.id)?.modelUrl).toBe(TOURING_MODEL_URLS[row.id]);}
  expect(new Set(catalog.map(i=>i.key)).size).toBe(catalog.length);
 });
 it('all twenty-two actual image/model pairs exist; GLBs embed all geometry',()=>{
  for(const row of [...TOURING_LIGHTS,...TOURING_CARRIERS,...TOURING_REFERENCES,...ACCESS_COMPONENTS,...ACCESS_CARRIERS,...ACCESS_REFERENCES]){
   const file='public/assets/festival-kit/models/'+row.id+'.glb';const b=readFileSync(file);expect(b.readUInt32LE(0)).toBe(0x46546c67);expect(b.readUInt32LE(8)).toBe(b.length);
   const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());expect(j.meshes.length).toBeGreaterThan(0);expect((j.buffers??[]).every((x:any)=>!x.uri||x.uri.startsWith('data:'))).toBe(true);
   const png=readFileSync('public/assets/festival-kit/images/'+row.id+'.png');expect(png.readUInt32BE(16)).toBe(160);expect(png.readUInt32BE(20)).toBe(160);expect(TOURING_THUMBNAILS[row.id]).toContain(row.id+'.webp');
  }
 });
 it('four exact current Jim takes and forecast states; no repeat within same venue',()=>{
  expect(SHIFT_GAFFER_CUES.filter(cue=>cue.event.startsWith('gaffer.v3.shift.'))).toHaveLength(4);for(const cue of SHIFT_GAFFER_CUES){expect(cue.takes).toHaveLength(1);expect(existsSync('public/audio/packs/gaffer/'+cue.takes[0].file)).toBe(true);}
  const early={...createTour(),phase:'headliner-ready' as const,rig:[1,1,1,1],cases:createTour().cases.map(c=>({...c,place:'protected' as const}))};
  expect(shiftForecast(early)).toBeLessThan(-15);expect(shiftCue(early)).toBe('early');expect(shiftCue({...early,scheduleCues:['early']})).toBeNull();
  const late={...createTour(),phase:'headliner-pack' as const,wrong:2};expect(shiftCue(late)).toBe('staying_back');expect(shiftCue({...late,wrong:4})).toBe('overtime');expect(shiftCue({...late,wrong:7})).toBe('extra_hour');expect(shiftCue({...late,phase:'minor-live',wrong:10})).toBeNull();
  expect(normaliseTour({...createTour(),scheduleCues:['early','early','not-real']}).scheduleCues).toEqual(['early']);
 });
});
