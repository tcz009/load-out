import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {PROLIGHT_KIT} from '../src/truss/prolight-kit';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {requireComponent} from '../src/truss/components';
import {roomHasLighting,roomKitFor,roomPreset} from '../src/truss/room-blueprint';
import {CREATIVE_BY_ID} from '../src/venues/creative-plan';
describe('original Lighting & Effects kit',()=>{
 it('places all twelve independently in club or corporate rooms and Own Your Event',()=>{
  expect(PROLIGHT_KIT).toHaveLength(12);
  const gala=roomPreset(['room:gala']);const club=roomPreset(['room:printworks-press-2022']);
  for(const v of PROLIGHT_KIT){
   expect(requireComponent(v.id).name).toBe(v.name);
   expect(roomKitFor(gala)).toContain(v.id);expect(roomKitFor(club)).toContain(v.id);
   expect(CREATIVE_BY_ID[v.id].footprint).toEqual([v.dims[0],v.dims[2]]);
   expect(roomHasLighting([{componentId:v.id,anchor:[2,0,2],orientation:0}])).toBe(true);
   expect(KIT_COMPONENT_MODELS[v.id]).toBe(v.id);expect(KIT_MODEL_URLS[v.id]).toContain('/models/'+v.id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[v.id]).toContain('/images/'+v.id+'.webp');
  }
  for(const id of ['prolight-mirror-ball','prolight-confetti-unit','prolight-co2-plume'])expect(CREATIVE_BY_ID[id].tags).not.toContain('lighting');
 });
 for(const v of PROLIGHT_KIT)it(v.id+' ships an original compact GLB and transparent matching render',()=>{
  const b=readFileSync(new URL('../public/assets/prolight-kit/models/'+v.id+'.glb',import.meta.url));
  expect(b.toString('ascii',0,4)).toBe('glTF');expect(b.readUInt32LE(4)).toBe(2);expect(b.readUInt32LE(8)).toBe(b.length);expect(b.length).toBeLessThanOrEqual(524288);
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)).trim());expect(g.meshes.length).toBeGreaterThan(0);expect(g.buffers.every((x:any)=>!x.uri)).toBe(true);
  if(v.id==='prolight-mirror-ball')expect(g.nodes.some((x:any)=>x.name==='mirror-ball-rotor')).toBe(true);
  const p=readFileSync(new URL('../public/assets/prolight-kit/images/'+v.id+'.png',import.meta.url));expect(p.readUInt32BE(16)).toBe(512);expect(p.readUInt32BE(20)).toBe(512);expect(p[25]).toBe(6);
 });
});
