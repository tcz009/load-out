import {describe,it,expect} from 'vitest';
import {clubStarterPieces,roomPreset,roomCeilingM,clubProfile,roomPlacementError} from '../src/truss/room-blueprint';
import {createDesign,validateDesign,exportDesignJson,importDesignJson} from '../src/truss/studio';

describe("Bagley's period-informed editable rooms",()=>{
 it.each(['bagleys-main-inspired','bagleys-gold-bar-inspired'])('validates the starter, replay import and independent components for %s',id=>{
  const room=roomPreset(['room:'+id])!,pieces=clubStarterPieces(room);
  const design=createDesign({name:room.label,tags:['room:'+id],grid:room.grid,pieces});
  expect(validateDesign(design).ok).toBe(true);
  expect(importDesignJson(exportDesignJson(design))).toMatchObject({ok:true,value:{pieces}});
  expect(room.description).toMatch(/Illustrative game dimensions/);
  expect(pieces.filter(p=>p.componentId==='dj-turntable-1210')).toHaveLength(2);
  expect(pieces.some(p=>p.componentId==='dj-cdj-player'||p.componentId==='festival-led-outdoor')).toBe(false);
  for(let i=0;i<pieces.length;i++)expect(roomPlacementError(pieces[i],pieces.slice(0,i),room.grid,room)).toBeNull();
 });
 it('differentiates upstairs and Gold Bar from each other and Roller Express',()=>{
  const main=roomPreset(['room:bagleys-main-inspired'])!,gold=roomPreset(['room:bagleys-gold-bar-inspired'])!,roller=roomPreset(['room:roller-express-inspired'])!;
  expect(clubProfile(main)).toBe('bagleys-main');expect(clubProfile(gold)).toBe('bagleys-gold');expect(clubProfile(roller)).toBe('retro');
  expect(roomCeilingM(main)).toBeGreaterThan(roomCeilingM(gold)!);
  const a=clubStarterPieces(main),b=clubStarterPieces(gold);
  expect(a.filter(p=>p.componentId==='room-horn-sub')).toHaveLength(6);
  expect(b.filter(p=>p.componentId==='room-horn-sub')).toHaveLength(2);
  expect(b.filter(p=>p.componentId==='festival-bar-counter')).toHaveLength(2);
  expect(a).not.toEqual(clubStarterPieces(roller));
 });
});
