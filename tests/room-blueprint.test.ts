import {describe,it,expect} from 'vitest';
import {roomPreset,roomPlacementError,roomPiecePose,CLUB_KIT,ROOM_KIT,ROOM_PRESETS} from '../src/truss/room-blueprint';
import {createDesign,validateDesign,loadDesigns,saveDesigns} from '../src/truss/studio';
import {requireComponent} from '../src/truss/components';
import type {PlacedPiece} from '../src/truss/types';
const piece=(componentId:string,x:number,z:number,orientation=0):PlacedPiece=>({componentId,anchor:[x,0,z],orientation});
describe('corporate room blueprint',()=>{
 it('offers three actual room grids with unique IDs and all real catalogue entries',()=>{
  expect(new Set(ROOM_PRESETS.map(p=>p.id)).size).toBe(5);[...ROOM_KIT,...CLUB_KIT].forEach(id=>expect(requireComponent(id)).toBeTruthy());
  expect(roomPreset(['room:gala'])?.grid.width).toBe(40);
 });
 it('rejects overlapping tables, door and central conference aisle but allows aligned tiles',()=>{
  const r=ROOM_PRESETS[0],g=r.grid;
  expect(roomPlacementError(piece('room-banquet-table',6,9),[],g,r)).toBeNull();
  expect(roomPlacementError(piece('seating-folding-chair',6,9),[piece('room-banquet-table',6,9)],g,r)).toMatch(/overlap/);
  expect(roomPlacementError(piece('seating-folding-chair',16,12),[],g,r)).toMatch(/aisle/);
  expect(roomPlacementError(piece('seating-folding-chair',8,23),[],g,r)).toMatch(/entrance/);
  expect(roomPlacementError(piece('room-dancefloor-panel',8,8),[piece('room-dancefloor-panel',6,8)],g,r)).toBeNull();
 });
 it('requires individual DJ-console and horn stack bases',()=>{
  const r=ROOM_PRESETS[3],g=r.grid,base=piece('room-horn-sub',10,8),booth=piece('room-dj-console',20,8);
  const top=roomPiecePose('room-horn-top',10,8,0,[base]);
  expect(top.anchor[1]).toBe(3);expect(roomPlacementError(top,[base],g,r)).toBeNull();
  expect(roomPlacementError(top,[],g,r)).toMatch(/missing/);
  const deck=roomPiecePose('dj-turntable-1210',19,8,0,[booth]);
  expect(deck.anchor[1]).toBe(2);expect(roomPlacementError(deck,[booth],g,r)).toBeNull();
 });
 it('validates and saves a room without requiring a truss; legacy design stays unchanged',()=>{
  const g=ROOM_PRESETS[1].grid;
  const d=createDesign({name:'Gala',tags:['room:gala'],grid:g,pieces:[piece('room-banquet-table',10,10),piece('seating-vip-padded-chair',14,10)]});
  expect(validateDesign(d)).toMatchObject({ok:true,canPlay:false});
  const legacy=createDesign({name:'Old',pieces:[piece('room-banquet-table',10,10)]});
  expect(validateDesign(legacy).ok).toBe(false);
  const storage={s:'',getItem(){return this.s},setItem(_k:string,v:string){this.s=v},removeItem(){this.s=''}};
  expect(saveDesigns([d,legacy],storage)).toBe(true);
  expect(loadDesigns(storage)).toEqual([d,legacy]);
 });
});
