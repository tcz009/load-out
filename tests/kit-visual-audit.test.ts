import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createKitCatalog, KIT_INVENTORY_COUNTS, kitSearch } from '../src/showroom/kit-catalog';
import { COMPONENTS } from '../src/truss/components';
import { EQUIPMENT } from '../src/game/equipment';
import { FLEET_MODELS } from '../src/render/fleet-glb';
import { assetUrl } from '../src/assets';

function localPath(url:string):string{
  const p=decodeURIComponent(url.replace(/\?.*$/,'')).replace(/^\.?(\/)?/,'');
  return p.startsWith('src/')?p:'public/'+p;
}
function walk(dir:string):string[]{return readdirSync(dir).flatMap(n=>{const p=join(dir,n);return statSync(p).isDirectory()?walk(p):[p]})}
function readGlb(path:string){
 const b=readFileSync(path);expect(b.readUInt32LE(0),path).toBe(0x46546c67);expect(b.readUInt32LE(4),path).toBe(2);expect(b.readUInt32LE(8),path).toBe(b.length);expect(b.readUInt32LE(16),path).toBe(0x4e4f534a);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));expect(j.meshes?.length,path).toBeGreaterThan(0);
 expect(j.scenes?.length,path).toBeGreaterThan(0);
 for(const a of j.accessors??[])expect(a.count,path).toBeGreaterThan(0);
 for(const x of [...(j.buffers??[]),...(j.images??[])])if(x.uri)expect(x.uri,path).toMatch(/^data:/);
 return j;
}
describe('LOAD OUT 3D catalogue integrity',()=>{
 const items=createKitCatalog();
 it('contains every original inventory/Blueprint ID without duplicate keys',()=>{
   expect(items.filter(i=>i.kind==='cargo')).toHaveLength(EQUIPMENT.length);
   expect(items.filter(i=>i.kind==='blueprint')).toHaveLength(COMPONENTS.length);
   expect(new Set(items.map(i=>i.key)).size).toBe(items.length);
   expect(KIT_INVENTORY_COUNTS.references).toBe(20);
   const blueprintIds=new Set(COMPONENTS.map(c=>c.id));
   for(const i of items)for(const c of i.contents??[]){expect(blueprintIds.has(c.componentId),i.id+' → '+c.componentId).toBe(true);expect(c.count).toBeGreaterThan(0);}
   const cargoIds=new Set(EQUIPMENT.map(e=>e.id));
   for(const i of items)for(const c of i.cargoContents??[]){expect(cargoIds.has(c.equipmentId),i.id+' → '+c.equipmentId).toBe(true);expect(c.count).toBeGreaterThan(0);}
   expect(kitSearch(items,'reference','drumkit').some(i=>i.id==='band-drumkit')).toBe(true);
   expect(kitSearch(items,'blueprint','drumkit').some(i=>i.id==='band-drumkit')).toBe(false);
   expect(kitSearch(items,'blueprint','line-up gate').some(i=>i.id==='entry-lineup-gate')).toBe(true);
   expect(kitSearch(items,'blueprint','line up gate').some(i=>i.id==='entry-lineup-gate')).toBe(true);
 });
 it('validates every model URL, thumbnail URL and registered fleet path',()=>{
   for(const i of items){for(const url of [i.modelUrl,i.approvedUrl,i.thumbnail])if(url)expect(existsSync(localPath(url)),i.key+' '+url).toBe(true);}
   for(const m of Object.values(FLEET_MODELS))expect(existsSync(localPath(assetUrl(m.assetId))),m.code).toBe(true);
   const missing=items.filter(i=>!i.thumbnail);console.log('Kit counts',KIT_INVENTORY_COUNTS,'source',Object.fromEntries(['glb','procedural','reference'].map(k=>[k,items.filter(i=>i.source===k).length])));
   expect(missing.map(i=>i.key)).toEqual([]);
   console.log('Approved GLB vs procedural runtime',items.filter(i=>i.approvedUrl).map(i=>i.key).join(', '));
 });
 it('uses the real recovered motor and six fixture assets rather than placeholder shapes',()=>{
   for(const id of ['rig-chain-motor','light-par','light-beam','light-moving-wash','light-moving-profile','light-led-batten','light-audience-blinder','short-deck-leg']){
     const i=items.find(x=>x.key==='blueprint:'+id);
     expect(i?.source,id).toBe('glb');
     expect(i?.modelUrl,id).toContain(id+'.glb');
     expect(i?.approvedUrl,id).toBeUndefined();
   }
 });
 it('links the authored screen cabinets and all five individual PA parts to gameplay',()=>{
   for(const id of ['led-cabinet-500','led-cabinet-1000','pa-flying-frame','pa-flown-array-box','pa-ground-sub','pa-front-fill','pa-stack-adapter']){
     const i=items.find(x=>x.key==='blueprint:'+id);
     expect(i?.source,id).toBe('glb');
     expect(i?.modelUrl,id).toContain(id+'.glb');
   }
 });
 it('decodes the entire shipped GLB directory and checks embedded geometry',()=>{
   const models=walk('public/assets').filter(x=>x.endsWith('.glb'));console.log('GLB files inspected',models.length);
   for(const path of models)readGlb(path);
 });
});
