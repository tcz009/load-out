import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ALL_FIELD_PARTS, FIELD_LAYOUT, LOUNGE_SEATS, MAIN, PIT_Z, FIELD_BOUNDS, FIELD_ENTRY_X,FIELD_SERVICE_GATE_X, FIELD_HARDWARE_STEP, STAGE_HARDWARE_TIN } from '../src/festival/festival-layout';
import { FESTIVAL_MODEL_URLS } from '../src/festival/festival-kit';
import { KIT_MODEL_URLS } from '../src/truss/kit-bench';
import {PIT_VARIANT_BY_ID,type PitVariantId} from '../src/barrier/pit-variant-kit';
import {normaliseFieldProgress} from '../src/festival/festival-progress';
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
      if(['heras_fence','fence_foot','room-trestle-table'].includes(id))continue;
      const url=FESTIVAL_MODEL_URLS[id]??(KIT_MODEL_URLS as Record<string,string>)[id]??'/assets/festival-kit/models/'+id+'.glb';
      expect(existsSync('public/'+url.replace(/^\.?(\/)?/,'').replace(/\?.*$/,'')),id).toBe(true);
    }
  });
  it('four original pit checkpoints contain 20 native 1m modules plus both capped ends, with touching visual connectors',()=>{
    const pieces=FIELD_LAYOUT.mojo.flatMap(t=>t.parts);
    expect(FIELD_LAYOUT.mojo.map(t=>t.parts.length)).toEqual([6,5,5,6]);
    expect(pieces.filter(p=>p.id==='pit-straight-1m')).toHaveLength(18);
    expect(pieces.filter(p=>p.id==='pit-gate-1m')).toHaveLength(2);
    expect(pieces[0].id).toBe('pit-end-left');expect(pieces.at(-1)?.id).toBe('pit-end-right');
    expect(pieces.every(p=>!p.size&&p.p[2]===PIT_Z)).toBe(true);
    for(let i=1;i<pieces.length;i++){
      const a=pieces[i-1],b=pieces[i],ca=PIT_VARIANT_BY_ID[a.id as PitVariantId].connectors!.at(-1)!,cb=PIT_VARIANT_BY_ID[b.id as PitVariantId].connectors![0];
      expect(a.p[0]+ca.x).toBeCloseTo(b.p[0]+cb.x,5);
    }
    expect(PIT_Z-(MAIN.z+6)).toBeGreaterThan(3);
  });
  it('solid green native-length SteelShield surrounds the site with separately modelled gates',()=>{
    const [north,sides,south]=FIELD_LAYOUT.perimeter;
    expect(north.parts).toHaveLength(37);expect(sides.parts).toHaveLength(60);
    const panels=south.parts.filter(p=>p.id.startsWith('steelshield-'));
    expect(panels).toHaveLength(37);
    const all=[...north.parts,...sides.parts,...panels];expect(all.every(p=>p.id.startsWith('steelshield-')&&!p.size)).toBe(true);
    expect(north.parts[0].p[0]-1.2).toBeCloseTo(FIELD_BOUNDS.west);
    expect(north.parts.at(-1)!.p[0]+1.2).toBeCloseTo(FIELD_BOUNDS.east);
    const person=panels.find(p=>p.id==='steelshield-pedestrian-gate'),vehicle=panels.find(p=>p.id==='steelshield-vehicle-gate');
    expect(person?.p[0]).toBeCloseTo(FIELD_ENTRY_X);expect(vehicle?.p[0]).toBeCloseTo(FIELD_SERVICE_GATE_X);
    const width=(id:string)=>id.endsWith('pedestrian-gate')?1.2:id.endsWith('vehicle-gate')?3.6:2.4;
    let edge:number=FIELD_BOUNDS.west;
    for(const piece of panels){expect(piece.p[0]-width(piece.id)/2).toBeCloseTo(edge);edge=piece.p[0]+width(piece.id)/2;}
    expect(edge).toBeCloseTo(FIELD_BOUNDS.east);
  });
  it('keeps one stage hardware tin and normalises old saves without advancing a checkpoint',()=>{
    expect(Object.values(FIELD_LAYOUT).flat()[FIELD_HARDWARE_STEP].parts.filter(p=>p.id==='stage-hardware-tin')).toEqual([{id:'stage-hardware-tin',p:STAGE_HARDWARE_TIN,size:undefined,rotation:undefined}]);
    expect(normaliseFieldProgress({step:8},45)).toEqual({step:8,hardwareChecked:false});
    expect(normaliseFieldProgress({step:8,hardwareChecked:true},45)).toEqual({step:8,hardwareChecked:true});
    expect(normaliseFieldProgress({step:9},45)).toEqual({step:9,hardwareChecked:true});
    expect(normaliseFieldProgress({step:45},45)).toEqual({step:45,hardwareChecked:true});
    expect(normaliseFieldProgress({step:3,hardwareChecked:true},45)).toEqual({step:3,hardwareChecked:false});
    expect(normaliseFieldProgress({step:Infinity},45)).toEqual({step:0,hardwareChecked:false});
  });
  it('retains individual outdoor LED cabinets and 2 power feed tasks',()=>{
    expect(FIELD_LAYOUT.production[0].parts.filter(p=>p.screen)).toHaveLength(40);
    expect(FIELD_LAYOUT.power).toHaveLength(2);
    expect(FIELD_LAYOUT.show).toHaveLength(1);
    expect(FIELD_LAYOUT.show[0].parts).toHaveLength(0);
  });
});

import {FIELD_LAYOUT as feedbackLayout,MEDICAL_FIELD_CHECKPOINT as medicalStep} from '../src/festival/festival-layout';
it('has all six cable ramp sections and the individual medical point at their preserved steps',()=>{expect(medicalStep).toBe(35);expect(feedbackLayout.power[1].parts.filter(p=>p.id==='power-cable-cover-closed')).toHaveLength(6);expect(feedbackLayout.welfare[3].parts.map(p=>p.id)).toEqual(expect.arrayContaining(['medical-tent','medical-crew','medical-ambulance']));});
