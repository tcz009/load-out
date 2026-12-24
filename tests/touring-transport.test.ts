import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {TOURING_TRANSPORT_KIT,TOURING_TRANSPORT_MODELS,TOURING_TRANSPORT_THUMBNAILS} from '../src/touring/touring-transport-kit';
import {FIELD_LAYOUT} from '../src/festival/festival-layout';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {CREATIVE_BY_ID,bill,itemFootprint,newDraft,placementIssue,quantityBounds,type CreativeItem} from '../src/venues/creative-plan';
import {ConstructionEngine} from '../src/truss/engine';
import {createDesign,validateDesign} from '../src/truss/studio';
import {FESTIVAL_SITE_GRID,FESTIVAL_SITE_TAG} from '../src/festival/entrance-kit';
const item=(key:number,assetId:string,x:number,z:number):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
describe('artist coaches and equipment bay',()=>{
 it('registers three genuine, separately priced models, footprint and art; no double-deck stage credit',()=>{
  for(const [i,a] of TOURING_TRANSPORT_KIT.entries()){
   expect(COMPONENTS.filter(c=>c.id===a.id)).toHaveLength(1);
   expect(KIT_COMPONENT_MODELS[a.id]).toBe(a.id);expect(KIT_COMPONENT_THUMBNAILS[a.id]).toBe(TOURING_TRANSPORT_THUMBNAILS[a.id]);
   expect(existsSync('public/'+TOURING_TRANSPORT_MODELS[a.id].replace(/^\.?\//,''))).toBe(true);
   expect(existsSync('public/'+TOURING_TRANSPORT_THUMBNAILS[a.id].replace(/^\.?\//,''))).toBe(true);
   expect(CREATIVE_BY_ID[a.id].price).toBe(a.hireCredits);
   expect(CREATIVE_BY_ID[a.id].tags).not.toContain('deck');
   expect(itemFootprint(item(i+1,a.id,0,0))).toEqual([a.dims[0],a.dims[2]]);
   expect(quantityBounds(a.id)).toEqual({min:1,max:1,default:1});
  }
  expect(new Set(TOURING_TRANSPORT_KIT.map(a=>a.hireCredits)).size).toBe(3);
 });
 it('keeps artist parking and equipment pad physically separate without disturbing the 45 festival checkpoints',()=>{
  const all=Object.values(FIELD_LAYOUT).flat();expect(all).toHaveLength(45);
  expect(all.flatMap(t=>t.parts).filter(p=>p.id==='festival-loading-dock')).toHaveLength(2);
  expect(all.flatMap(t=>t.parts).filter(p=>p.id.startsWith('touring-')).map(p=>p.id)).toEqual(TOURING_TRANSPORT_KIT.map(a=>a.id));
  const d=newDraft('field',42),coach=item(1,'touring-sleeper-coach',-13,0),bay=item(2,'touring-loading-bay',0,0),second=item(3,'touring-sleeper-double-deck',13,0);
  d.items.push(coach);expect(placementIssue(d,bay,100000)).toBe('');d.items.push(bay);expect(placementIssue(d,second,100000)).toBe('');
  expect(placementIssue(d,{...second,x:0},100000)).toMatch(/clear/);
  expect(placementIssue(d,{...second,height:1},100000)).toMatch(/floor/);
  expect(placementIssue(newDraft('expo',42),coach,100000)).toMatch(/outdoor/);
  expect(bill([coach,bay,second])).toMatchObject({count:3,total:1290});
 });
 it('places outdoor Blueprint coach and marked bay as separate native-size scenery with save validation',()=>{
  const coach={componentId:'touring-sleeper-coach',anchor:[16,0,28] as [number,number,number],orientation:0};
  const bay={componentId:'touring-loading-bay',anchor:[34,0,28] as [number,number,number],orientation:0};
  const second={componentId:'touring-sleeper-double-deck',anchor:[48,0,28] as [number,number,number],orientation:0};
  const e=new ConstructionEngine({grid:{...FESTIVAL_SITE_GRID},initialPieces:[coach]});
  expect(e.check(bay).ok).toBe(true);expect(e.check({...bay,anchor:coach.anchor}).ok).toBe(false);
  const d=createDesign({name:'Touring yard',theme:'outdoor',tags:[FESTIVAL_SITE_TAG],grid:{...FESTIVAL_SITE_GRID},pieces:[coach,bay,second]});
  expect(validateDesign(d).errors).toEqual([]);
 });
});
