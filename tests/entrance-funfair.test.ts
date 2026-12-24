import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import * as T from 'three';
import {ENTRANCE_KIT,ENTRANCE_MODEL_URLS,ENTRANCE_THUMBNAILS,SITE_TRESTLE,FESTIVAL_SITE_GRID,FESTIVAL_SITE_TAG} from '../src/festival/entrance-kit';
import {FIELD_LAYOUT,SECURITY_FIELD_CHECKPOINT,FAIR_FIELD_CHECKPOINT} from '../src/festival/festival-layout';
import {normaliseFieldProgress} from '../src/festival/festival-progress';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {buildBlueprintInspectionModel} from '../src/truss/scene';
import {CREATIVE_BY_ID,bill,itemFootprint,newDraft,placementIssue,type CreativeItem} from '../src/venues/creative-plan';
import {ConstructionEngine} from '../src/truss/engine';
import {createDesign,validateDesign} from '../src/truss/studio';
const item=(key:number,assetId:string,x:number,z:number):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
describe('festival entrance and funfair scenery',()=>{
 it('adds actual entrance lanes, the existing table and two fairground props without changing the 45 checkpoints',()=>{
  const all=Object.values(FIELD_LAYOUT).flat();expect(all).toHaveLength(45);expect(SECURITY_FIELD_CHECKPOINT).toBe(7);expect(FAIR_FIELD_CHECKPOINT).toBe(31);
  expect(all[6].parts.filter(p=>p.id.startsWith('entry-')).map(p=>p.id)).toEqual(['entry-lineup-gate','entry-lineup-gate','entry-turnstile']);
  expect(all[6].parts.filter(p=>p.id===SITE_TRESTLE.id)).toHaveLength(1);
  expect(all[30].parts.filter(p=>p.id.startsWith('fair-')).map(p=>p.id)).toEqual(['fair-ferris-wheel','fair-dodgems']);
  expect(normaliseFieldProgress({step:31},45)).toMatchObject({step:31});
 });
 it('registers native individual hire stock and reuses the actual table model and icon once',()=>{
  for(const [i,m] of ENTRANCE_KIT.entries()){
   expect(COMPONENTS.some(c=>c.id===m.id&&c.paletteGroup==='sitekit')).toBe(true);expect(KIT_COMPONENT_MODELS[m.id]).toBe(m.id);expect(KIT_COMPONENT_THUMBNAILS[m.id]).toBe(ENTRANCE_THUMBNAILS[m.id]);
   expect(existsSync('public/'+ENTRANCE_MODEL_URLS[m.id].replace(/^\.?\//,''))).toBe(true);
   expect(existsSync('public/'+ENTRANCE_THUMBNAILS[m.id].replace(/^\.?\//,''))).toBe(true);
   expect(CREATIVE_BY_ID[m.id].parts).toHaveLength(1);expect(itemFootprint(item(i+1,m.id,0,0))).toEqual([m.dims[0],m.dims[2]]);
  }
  expect(COMPONENTS.filter(c=>c.id===SITE_TRESTLE.id)).toHaveLength(1);
  expect(KIT_COMPONENT_THUMBNAILS[SITE_TRESTLE.id]).toContain('room-trestle-table.svg');
  const table=buildBlueprintInspectionModel(SITE_TRESTLE.id),bounds=new T.Box3().setFromObject(table).getSize(new T.Vector3());
  expect(bounds.x).toBeCloseTo(1.8,1);expect(bounds.z).toBeCloseTo(.75,1);expect(bounds.y).toBeGreaterThan(.7);
  expect(itemFootprint(item(5,SITE_TRESTLE.id,0,0))).toEqual([1.8,.75]);expect(bill([item(5,SITE_TRESTLE.id,0,0)]).count).toBe(1);
  expect(placementIssue(newDraft('field',42),{...item(1,'fair-ferris-wheel',0,0),height:1},100000)).toMatch(/floor/);
 });
 it('supports a bounded outdoor Blueprint with two native-size funfair pieces and separate table',()=>{
  const e=new ConstructionEngine({grid:{...FESTIVAL_SITE_GRID}});
  const wheel={componentId:'fair-ferris-wheel',anchor:[18,0,16] as [number,number,number],orientation:0};
  const dodgems={componentId:'fair-dodgems',anchor:[50,0,16] as [number,number,number],orientation:0};
  const table={componentId:SITE_TRESTLE.id,anchor:[10,0,40] as [number,number,number],orientation:0};
  expect(e.getCandidates(wheel.componentId).some(c=>c.placement.anchor.join(',')==='18,0,16')).toBe(true);
  expect(e.check(wheel).ok).toBe(true);const built=new ConstructionEngine({grid:{...FESTIVAL_SITE_GRID},initialPieces:[wheel]});expect(built.check(dodgems).ok).toBe(true);expect(built.check(table).ok).toBe(true);expect(built.check({...dodgems,anchor:[18,0,16]}).ok).toBe(false);
  const d=createDesign({name:'Outdoor game drawing',theme:'outdoor',tags:[FESTIVAL_SITE_TAG],grid:{...FESTIVAL_SITE_GRID},pieces:[wheel,dodgems,table]});
  expect(validateDesign(d).errors).toEqual([]);expect(validateDesign(d).canPlay).toBe(false);
 });
});
