import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ALL_FIELD_PARTS, FIELD_LAYOUT, LOUNGE_SEATS, MAIN, PIT_Z } from '../src/festival/festival-layout';
import { FESTIVAL_MODEL_URLS } from '../src/festival/festival-kit';
import { KIT_MODEL_URLS } from '../src/truss/kit-bench';
describe('Field to Festival approved 3D layout',()=>{
  it('preserves 45 checkpoints with individually placed modular models',()=>{
    expect(Object.values(FIELD_LAYOUT).flat()).toHaveLength(45);
    expect(ALL_FIELD_PARTS.length).toBeGreaterThan(1000);
    expect(FIELD_LAYOUT.stage).toHaveLength(5);
    expect(FIELD_LAYOUT.stage[0].parts.filter(p=>p.id==='festival-base-jack')).toHaveLength(77);
    expect(FIELD_LAYOUT.stage[2].parts.filter(p=>p.id==='festival-deck-2x2')).toHaveLength(60);
    expect(FIELD_LAYOUT.stage[4].parts.filter(p=>p.id==='festival-roof-panel')).toHaveLength(20);
    expect(LOUNGE_SEATS).toHaveLength(24);
  });
  it('uses only existing registered or approved scene-reference files',()=>{
    for(const id of new Set(ALL_FIELD_PARTS.map(p=>p.id))){
      if(['heras_fence','fence_foot'].includes(id))continue;
      const url=FESTIVAL_MODEL_URLS[id]??(KIT_MODEL_URLS as Record<string,string>)[id]??'/assets/festival-kit/models/'+id+'.glb';
      expect(existsSync('public/'+url.replace(/^\.?(\/)?/,'')),id).toBe(true);
    }
  });
  it('four separately placed pit barrier sections meet, with a clear pit',()=>{
    const pieces=FIELD_LAYOUT.mojo.flatMap(t=>t.parts);
    expect(pieces).toHaveLength(4);
    expect(pieces.every(p=>p.id==='mojo-front-barrier'&&p.p[2]===PIT_Z)).toBe(true);
    for(let i=1;i<pieces.length;i++)expect(pieces[i].p[0]-pieces[i-1].p[0]).toBeCloseTo(4.9);
    expect(PIT_Z-(MAIN.z+6)).toBeGreaterThan(3);
  });
  it('retains individual outdoor LED cabinets and 2 power feed tasks',()=>{
    expect(FIELD_LAYOUT.production[0].parts.filter(p=>p.screen)).toHaveLength(40);
    expect(FIELD_LAYOUT.power).toHaveLength(2);
    expect(FIELD_LAYOUT.show).toHaveLength(1);
    expect(FIELD_LAYOUT.show[0].parts).toHaveLength(0);
  });
});
