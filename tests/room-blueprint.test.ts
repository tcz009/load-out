import {describe,it,expect} from 'vitest';
import {roomPreset,roomPlacementError,roomPiecePose,CLUB_KIT,ROOM_KIT,ROOM_PRESETS,clubStarterPieces,hasClubStarter,roomTargetHeights,historicalPrintworks,roomCeilingM} from '../src/truss/room-blueprint';
import {createDesign,validateDesign,loadDesigns,saveDesigns,importDesignJson,exportDesignJson} from '../src/truss/studio';
import {requireComponent} from '../src/truss/components';
import type {PlacedPiece} from '../src/truss/types';
const piece=(componentId:string,x:number,z:number,orientation=0):PlacedPiece=>({componentId,anchor:[x,0,z],orientation});
describe('corporate room blueprint',()=>{
 it('offers unique room grids with unique IDs and all real catalogue entries',()=>{
  expect(new Set(ROOM_PRESETS.map(p=>p.id)).size).toBe(14);[...ROOM_KIT,...CLUB_KIT].forEach(id=>expect(requireComponent(id)).toBeTruthy());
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

describe('venue-inspired editable club examples',()=>{
 it('validates every complete example and keeps the layouts different',()=>{
  const rooms=ROOM_PRESETS.filter(hasClubStarter);
  expect(rooms).toHaveLength(9);
  const layouts=new Set<string>();
  for(const r of rooms){
   const pieces=clubStarterPieces(r);
   const d=createDesign({name:r.label,tags:['room:'+r.id],grid:r.grid,pieces});
   expect(validateDesign(d),r.id).toMatchObject({ok:true,canPlay:false});
   expect(pieces.find(p=>p.componentId==='room-dj-console')?.anchor[1]).toBe(1);
   expect(pieces.filter(p=>p.componentId==='room-laser-fixture').every(p=>p.anchor[1]===6)).toBe(true);
   layouts.add(JSON.stringify(pieces));
  }
  expect(layouts.size).toBe(9);
 });
 it('adds the raised console and its DJ devices without changing legacy floor positions',()=>{
  const r=ROOM_PRESETS[9],g=r.grid,stage=piece('room-stage-riser',20,8);
  const booth=roomPiecePose('room-dj-console',20,8,0,[stage]);
  const mixer=roomPiecePose('dj-mixer',20,8,0,[stage,booth]);
  expect(booth.anchor[1]).toBe(1);expect(mixer.anchor[1]).toBe(3);
  expect(roomTargetHeights('dj-mixer',[booth])).toContain(1.5);
  expect(roomPlacementError(booth,[stage],g,r)).toBeNull();
  expect(roomPlacementError(mixer,[stage,booth],g,r)).toBeNull();
  expect(roomPlacementError(booth,[],g,r)).toMatch(/missing/);
  expect(roomPiecePose('room-dj-console',20,8,0,[]).anchor[1]).toBe(0);
 });
 it('keeps separately elevated effects on a matching game stand',()=>{
  const r=ROOM_PRESETS[9],stand=piece('room-laser-stand',10,8);
  const laser=roomPiecePose('room-laser-fixture',10,8,0,[stand]);
  expect(laser.anchor[1]).toBe(6);
  expect(roomPlacementError(laser,[stand],r.grid,r)).toBeNull();
  expect(roomPlacementError(laser,[],r.grid,r)).toMatch(/missing/);
 });
});

describe('pre-closure Printworks layouts',()=>{
 it('uses the documented 2022 music-season dimensions, keeping the legacy room unchanged',()=>{
  const press=roomPreset(['room:printworks-press-2022'])!,live=roomPreset(['room:printworks-live-2022'])!,ink=roomPreset(['room:printworks-inkwells-2022'])!;
  expect(press.grid).toEqual({width:26,depth:160,height:34});
  expect(live.grid).toEqual({width:26,depth:130,height:34});
  expect(ink.grid).toEqual({width:17,depth:236,height:6});
  expect(roomCeilingM(press)).toBe(16.8);expect(roomCeilingM(ink)).toBe(2.7);
  expect(roomPreset(['room:printworks-inspired'])?.grid).toEqual({width:28,depth:48,height:20});
 });
 it('saves and imports a full-length basement, without widening the generic truss editor limits',()=>{
  const ink=roomPreset(['room:printworks-inkwells-2022'])!;
  const d=createDesign({name:ink.label,grid:ink.grid,tags:['room:'+ink.id],pieces:[...clubStarterPieces(ink),piece('room-poseur-table',6,228)]});
  expect(validateDesign(d).ok).toBe(true);
  expect(importDesignJson(exportDesignJson(d))).toMatchObject({ok:true,value:{pieces:d.pieces}});
  const store={s:'',getItem(){return this.s},setItem(_k:string,v:string){this.s=v},removeItem(){this.s=''}};
  expect(saveDesigns([d],store)).toBe(true);expect(loadDesigns(store)).toEqual([d]);
  expect(validateDesign({...d,tags:[]}).ok).toBe(false);
  expect(importDesignJson(exportDesignJson({...d,tags:[]})).ok).toBe(false);
  expect(roomPlacementError(piece('room-laser-stand',8,16),[],ink.grid,ink)).toMatch(/ceiling/);
  expect(ROOM_PRESETS.filter(historicalPrintworks)).toHaveLength(3);
 });
});
