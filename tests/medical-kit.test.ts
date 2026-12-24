import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {MEDICAL_KIT,MEDICAL_MODEL_URLS,MEDICAL_THUMBNAILS} from '../src/festival/medical-kit';
import {FIELD_LAYOUT,MEDICAL_FIELD_CHECKPOINT} from '../src/festival/festival-layout';
import {normaliseFieldProgress} from '../src/festival/festival-progress';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {CREATIVE_BY_ID,bill,itemFootprint,newDraft,placementIssue,type CreativeItem} from '../src/venues/creative-plan';
import {ConstructionEngine} from '../src/truss/engine';
const p=(key:number,assetId:string,x:number,z:number):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
describe('fictional festival medical welfare scenery',()=>{
 it('keeps legacy 45 checkpoints and places the three distinct native assets in one welfare checkpoint',()=>{
  const all=Object.values(FIELD_LAYOUT).flat();expect(all).toHaveLength(45);
  expect(FIELD_LAYOUT.welfare).toHaveLength(4);
  const medical=all[MEDICAL_FIELD_CHECKPOINT-1].parts.filter(p=>p.id.startsWith('medical-'));
  expect(medical.map(p=>p.id)).toEqual(MEDICAL_KIT.map(p=>p.id));expect(medical.every(p=>p.p[1]===0&&!p.size)).toBe(true);
  expect(normaliseFieldProgress({step:MEDICAL_FIELD_CHECKPOINT},45).step).toBe(MEDICAL_FIELD_CHECKPOINT);
 });
 it('exposes actual individually hireable assets, distinct credit prices and real footprints',()=>{
  const items=MEDICAL_KIT.map((m,i)=>p(i+1,m.id,i*9,-6));
  for(const [i,m] of MEDICAL_KIT.entries()){
   expect(COMPONENTS.some(c=>c.id===m.id&&c.paletteGroup==='sitekit')).toBe(true);
   expect(KIT_COMPONENT_MODELS[m.id]).toBe(m.id);expect(KIT_COMPONENT_THUMBNAILS[m.id]).toBe(MEDICAL_THUMBNAILS[m.id]);
   expect(existsSync('public/'+MEDICAL_MODEL_URLS[m.id].replace(/^\.?\//,''))).toBe(true);
   expect(existsSync('public/'+MEDICAL_THUMBNAILS[m.id].replace(/^\.?\//,''))).toBe(true);
   expect(CREATIVE_BY_ID[m.id].parts).toHaveLength(1);expect(itemFootprint(items[i])).toEqual([m.dims[0],m.dims[2]]);expect(CREATIVE_BY_ID[m.id].price).toBe(m.hireCredits);
  }
  expect(bill(items).counts).toEqual({'medical-tent':1,'medical-crew':1,'medical-ambulance':1});
  const d=newDraft('field',42);d.items=[items[0]];
  expect(placementIssue(d,p(2,'medical-ambulance',0,-6),100000)).toMatch(/clear/);
  expect(placementIssue(d,{...p(2,'medical-ambulance',12,0),height:1},100000)).toMatch(/floor/);
 });
});
it('offers actual Blueprint floor candidates and rejects overhang, elevation and overlapping medical props',()=>{
 const e=new ConstructionEngine({grid:{width:40,depth:32,height:12}});
 const tent={componentId:'medical-tent',anchor:[12,0,12] as [number,number,number],orientation:0};
 expect(e.getCandidates('medical-tent').some(c=>c.placement.anchor.join(',')==='12,0,12')).toBe(true);
 expect(e.check(tent).ok).toBe(true);
 expect(e.check({...tent,anchor:[1,0,1]}).ok).toBe(false);
 expect(e.check({...tent,anchor:[12,2,12]}).ok).toBe(false);
 const used=new ConstructionEngine({grid:{width:40,depth:32,height:12},initialPieces:[tent]});
 expect(used.check({componentId:'medical-crew',anchor:[12,0,12],orientation:0}).ok).toBe(false);
 expect(used.check({componentId:'medical-crew',anchor:[22,0,12],orientation:0}).ok).toBe(true);
});
