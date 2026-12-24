import {test,expect} from 'vitest';
import {ROOM_PRESETS,clubStarterPieces,roomPreset,roomPlacementError,roomPiecePose,clubProfile} from '../src/truss/room-blueprint';
import {createDesign,validateDesign,exportDesignJson,importDesignJson,saveDesigns,loadDesigns} from '../src/truss/studio';
import {isRocketRoom} from '../src/truss/rocket-art';
import {requireComponent} from '../src/truss/components';
test('Rocket hall and second arena are distinct historical inspirations with editable, validated period kit',()=>{
 const rooms=ROOM_PRESETS.filter(r=>isRocketRoom(r.id));
 expect(rooms.map(r=>r.id)).toEqual(['rocket-great-hall-inspired','rocket-classics-inspired']);
 const layouts=rooms.map(room=>{
  expect(clubProfile(room)).toBe('retro');expect(room.description).toMatch(/inspired|imagined/);
  const pieces=clubStarterPieces(room);
  for(const p of pieces)expect(requireComponent(p.componentId)).toBeTruthy();
  expect(pieces.filter(p=>p.componentId==='dj-turntable-1210')).toHaveLength(2);
  expect(pieces.filter(p=>p.componentId==='dj-cdj-player')).toHaveLength(0);
  expect(pieces.filter(p=>p.componentId==='room-horn-sub')).toHaveLength(room.id==='rocket-great-hall-inspired'?4:2);
  expect(pieces.filter(p=>p.componentId==='room-laser-fixture').every(p=>p.anchor[1]===6)).toBe(true);
  expect(pieces.find(p=>p.componentId==='room-dj-console')?.anchor[1]).toBe(1);
  const d=createDesign({name:room.label,tags:['room:'+room.id],grid:room.grid,pieces});
  expect(validateDesign(d)).toMatchObject({ok:true,canPlay:false});
  expect(importDesignJson(exportDesignJson(d))).toMatchObject({ok:true,value:{pieces:d.pieces,tags:d.tags}});
  const moved=roomPiecePose('room-poseur-table',Math.round(room.grid.width/2),20,0,[]);
  expect(roomPlacementError(moved,[],room.grid,room)).toBeNull();
  const store={s:'',getItem(){return this.s},setItem(_k:string,v:string){this.s=v},removeItem(){this.s=''}};
  expect(saveDesigns([d],store)).toBe(true);expect(loadDesigns(store)).toEqual([d]);return JSON.stringify(pieces);
 });
 expect(new Set(layouts).size).toBe(2);
 expect(roomPreset(['room:rocket-great-hall-inspired'])!.grid.height).toBeGreaterThan(roomPreset(['room:rocket-classics-inspired'])!.grid.height);
});
