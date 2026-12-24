import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {SECURITY_KIT,SECURITY_CABIN,SECURITY_MODEL_URLS,SECURITY_THUMBNAILS} from '../src/festival/security-kit';
import {FIELD_LAYOUT,SECURITY_FIELD_CHECKPOINT} from '../src/festival/festival-layout';
import {normaliseFieldProgress} from '../src/festival/festival-progress';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {CREATIVE_BY_ID,bill,itemFootprint,newDraft,placementIssue,type CreativeItem} from '../src/venues/creative-plan';
import {ConstructionEngine} from '../src/truss/engine';
const item=(key:number,assetId:string,x:number,z:number):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
describe('fictional event security scenery',()=>{
 it('uses one existing perimeter checkpoint and preserves legacy saves and cabin identity',()=>{
  const all=Object.values(FIELD_LAYOUT).flat();expect(all).toHaveLength(45);expect(SECURITY_FIELD_CHECKPOINT).toBe(7);
  const props=all[SECURITY_FIELD_CHECKPOINT-1].parts.filter(p=>p.id==='crew-security-cabin'||p.id.startsWith('security-'));
  expect(props.map(p=>p.id)).toEqual([SECURITY_CABIN.id,...SECURITY_KIT.map(p=>p.id)]);expect(props.every(p=>p.p[1]===0&&!p.size)).toBe(true);
  expect(normaliseFieldProgress({step:7},45)).toMatchObject({step:7});expect(FIELD_LAYOUT.perimeter).toHaveLength(3);
 });
 it('registers four independent scene items with prices, matching native assets and real footprints',()=>{
  for(const [i,m] of [SECURITY_CABIN,...SECURITY_KIT].entries()){
   expect(COMPONENTS.some(c=>c.id===m.id&&c.paletteGroup==='sitekit')).toBe(true);
   expect(KIT_COMPONENT_MODELS[m.id]).toBe(m.id);
   if(m.id!==SECURITY_CABIN.id){expect(KIT_COMPONENT_THUMBNAILS[m.id]).toBe(SECURITY_THUMBNAILS[m.id]);expect(existsSync('public/'+SECURITY_MODEL_URLS[m.id].replace(/^\.?\//,''))).toBe(true);expect(existsSync('public/'+SECURITY_THUMBNAILS[m.id].replace(/^\.?\//,''))).toBe(true);}
   expect(CREATIVE_BY_ID[m.id].parts).toHaveLength(1);expect(itemFootprint(item(i+1,m.id,i*4,0))).toEqual([m.dims[0],m.dims[2]]);expect(CREATIVE_BY_ID[m.id].price).toBe(m.hireCredits);
  }
  const items=[SECURITY_CABIN,...SECURITY_KIT].map((m,i)=>item(i+1,m.id,4*i,0));expect(bill(items).count).toBe(4);
  const d=newDraft('field',42);d.items=[items[0]];
  expect(placementIssue(d,item(2,'security-checkin-desk',0,0),100000)).toMatch(/clear/);
  expect(placementIssue(d,{...item(2,'security-checkin-desk',4,0),height:1},100000)).toMatch(/floor/);
 });
 it('supports Blueprint ground placement, rotation, and rejects overlapping scenic inventory',()=>{
  const e=new ConstructionEngine({grid:{width:40,depth:32,height:12}});
  const cabin={componentId:SECURITY_CABIN.id,anchor:[12,0,12] as [number,number,number],orientation:1};
  expect(e.getCandidates(SECURITY_CABIN.id).some(c=>c.placement.anchor.join(',')==='12,0,12'&&c.placement.orientation===1)).toBe(true);
  expect(e.check(cabin).ok).toBe(true);
  const used=new ConstructionEngine({grid:{width:40,depth:32,height:12},initialPieces:[cabin]});
  expect(used.check({componentId:'security-crew',anchor:[12,0,12],orientation:0}).ok).toBe(false);
  expect(used.check({componentId:'security-crew',anchor:[22,0,12],orientation:0}).ok).toBe(true);
 });
});
