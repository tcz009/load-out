import {describe,it,expect} from 'vitest';
import {SCAFFOLD_KIT_IDS,FESTIVAL_BLUEPRINTS,FESTIVAL_MODEL_URLS,FESTIVAL_THUMBNAILS,scaffoldKitItem} from '../src/festival/festival-kit';
import {FIELD_LAYOUT} from '../src/festival/festival-layout';
import {componentsInGroup,requireComponent} from '../src/truss/components';
import {CREATIVE_BY_ID,bill,itemFootprint,itemPartCount,partsFor,type CreativeItem} from '../src/venues/creative-plan';
describe('system scaffold scenic inventory',()=>{
 it('reuses all 10 existing original pieces with matching thumbnails and models, without duplicate IDs',()=>{
  expect(componentsInGroup('scaffold').map(c=>c.id).sort()).toEqual([...SCAFFOLD_KIT_IDS].sort());
  for(const id of SCAFFOLD_KIT_IDS){
   expect(FESTIVAL_BLUEPRINTS.filter(p=>p.id===id)).toHaveLength(1);
   expect(requireComponent(id).cosmetic).toBe(true);
   expect(FESTIVAL_MODEL_URLS[id]).toContain(id+'.glb');
   expect(FESTIVAL_THUMBNAILS[id]).toContain(id+'.webp');
   expect(CREATIVE_BY_ID[id].group).toBe('scaffold');
  }
 });
 it('the independent creative platform uses precisely the existing stage stock and bills every represented part',()=>{
  const orig=FIELD_LAYOUT.stage.slice(0,3).flatMap(t=>t.parts).filter(p=>scaffoldKitItem(p.id));
  const asset=CREATIVE_BY_ID['set-scaffold-platform'];
  const item:CreativeItem={key:1,assetId:asset.id,x:0,z:0,height:0,angle:0};
  expect(orig.length).toBeGreaterThan(100);
  expect(asset.parts.map(p=>p.id)).toEqual(orig.map(p=>p.id));
  expect(itemPartCount(item)).toBe(orig.length);
  expect(bill([item]).count).toBe(orig.length);
  expect(bill([item]).total).toBe(asset.price);
  expect(itemFootprint(item)).toEqual([26,14]);
  expect(partsFor(item)).toHaveLength(orig.length);
 });
});
