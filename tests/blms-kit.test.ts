import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {BLMS_KIT,BLMS_MODEL_URLS,BLMS_THUMBNAILS} from '../src/festival/blms-kit';
import {SECURITY_KIT,siteSceneryKitItem} from '../src/festival/security-kit';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {ConstructionEngine} from '../src/truss/engine';
import {CREATIVE_BY_ID,itemFootprint,newDraft,placementIssue,type CreativeItem} from '../src/venues/creative-plan';
import {createKitCatalog,kitSearch} from '../src/showroom/kit-catalog';
import {monitoringStatus} from '../src/living-festival/monitoring';
const item=(key:number,assetId:string,x=0,z=0):CreativeItem=>({key,assetId,x,z,angle:0,height:0});
const local=(url:string)=>'public/'+url.replace(/^\.?\//,'');
describe('fictional BLMS inventory, non-engineered decorative art',()=>{
 it('retains legacy security stock and registers independent searchable Blueprint and hire props',()=>{
  expect(SECURITY_KIT.map(p=>p.id)).toEqual(['security-crew','security-checkin-desk','security-radio-case']);
  const catalogue=createKitCatalog();expect(kitSearch(catalogue,'blueprint','blms').map(x=>x.id).sort()).toEqual(BLMS_KIT.map(p=>p.id).sort());
  for(const [i,p] of BLMS_KIT.entries()){
   expect(siteSceneryKitItem(p.id)).toBe(p);
   expect(COMPONENTS.find(c=>c.id===p.id)).toMatchObject({paletteGroup:'sitekit',cosmetic:true});
   expect(KIT_COMPONENT_MODELS[p.id]).toBe(p.id);expect(KIT_COMPONENT_THUMBNAILS[p.id]).toBe(BLMS_THUMBNAILS[p.id]);
   expect(catalogue.find(c=>c.key==='blueprint:'+p.id)).toMatchObject({source:'glb',modelUrl:BLMS_MODEL_URLS[p.id],catalogOnly:true});
   expect(CREATIVE_BY_ID[p.id].parts).toHaveLength(1); expect(CREATIVE_BY_ID[p.id].price).toBe(p.hireCredits);expect(itemFootprint(item(i+1,p.id))).toEqual([p.dims[0],p.dims[2]]);
  }
  expect(CREATIVE_BY_ID['blms-sensor-barrier'].tags).not.toContain('barrier');
 });
 it('has actual compact embedded GLBs with measured ground envelopes and transparent PNGs',()=>{
  const manifest=JSON.parse(readFileSync('public/assets/asset-manifest.json','utf8'));
  for(const p of BLMS_KIT){
   const b=readFileSync(local(BLMS_MODEL_URLS[p.id]));expect(b.readUInt32LE(0)).toBe(0x46546c67);expect(b.readUInt32LE(4)).toBe(2);expect(b.length).toBeLessThan(524288);expect(b.readUInt32LE(8)).toBe(b.length);
   const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));const prim=j.meshes.flatMap((m:any)=>m.primitives);expect(prim.length).toBeLessThanOrEqual(12);
   const pos=prim.map((q:any)=>j.accessors[q.attributes.POSITION]);
   for(let k=0;k<3;k++)expect(Math.max(...pos.map((a:any)=>a.max[k]))-Math.min(...pos.map((a:any)=>a.min[k]))).toBeCloseTo(p.dims[k],3);
   expect(Math.min(...pos.map((a:any)=>a.min[1]))).toBeCloseTo(0,3);
   const t=readFileSync(local(BLMS_THUMBNAILS[p.id].replace(/\.webp/,'.png')));expect(t.toString('hex',0,8)).toBe('89504e470d0a1a0a');expect(t.readUInt32BE(16)).toBe(360);expect(t.readUInt32BE(20)).toBe(320);expect(t[25]).toBe(6);
   expect(manifest.assets.find((x:any)=>x.id==='model.equipment.'+p.id)).toBeTruthy();expect(manifest.assets.find((x:any)=>x.id==='equipment.thumb.'+p.id)).toBeTruthy();
  }
 });
 it('permits individual ground placement but rejects overlap and floating kit',()=>{
  const d=newDraft('field',20);const a=item(1,'blms-sensor-barrier',0,0);d.items=[a];
  expect(placementIssue(d,item(2,'blms-junction',0,0),100000)).toMatch(/clear/);
  expect(placementIssue(d,{...item(2,'blms-junction',4,0),height:1},100000)).toMatch(/floor/);
  const engine=new ConstructionEngine({grid:{width:40,depth:32,height:12}});
  for(const p of BLMS_KIT)expect(engine.check({componentId:p.id,anchor:[15,0,15],orientation:1}).ok).toBe(true);
 });
 it('exposes only abstract game link prompts, no pressure estimates, and a complete prop inventory',()=>{
  expect(monitoringStatus([],0).status).toBe('inactive');expect(monitoringStatus([{assetId:'blms-flightcase'}],0).visible).toBe(false);
  const sensor={assetId:'blms-sensor-barrier',quantity:2};
  expect(monitoringStatus([sensor],0)).toMatchObject({visible:true,ready:false,status:'missing-kit'});
  const props=[sensor,{assetId:'blms-junction'},{assetId:'blms-controller'}];
  expect(monitoringStatus(props,0)).toMatchObject({visible:true,ready:true,status:'linked',inventory:{sensors:2,junctions:1,controllers:1}});
  const x=monitoringStatus(props,96);expect(x.status).toBe('review');expect(monitoringStatus(props,96)).toEqual(x);expect(x.links.map(l=>l.state)).toContain('review');
 });
});
