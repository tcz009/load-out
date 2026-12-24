import {describe,it,expect} from 'vitest';
import {drawingDistance,drawingPlacement,drawingRect} from '../src/truss/drawing-school';
import {ConstructionEngine} from '../src/truss/engine';
import {createDesign} from '../src/truss/studio';
import {ROOM_PRESETS} from '../src/truss/room-blueprint';
describe('drawing to real construction',()=>{
 it('measures half-metre cells',()=>expect(drawingDistance([0,0],[6,8])).toBe(5));
 it('places at exact anchor and rejects out-of-range or wrong elevation',()=>{
  const d=createDesign({name:'Drawing test'}),e=new ConstructionEngine({grid:d.grid});
  const p=drawingPlacement(e,d,'base-plate',4,4,0,0);
  expect(p.piece?.anchor).toEqual([4,0,4]);expect(e.place(p.piece!).ok).toBe(true);
  expect(drawingPlacement(e,d,'base-plate',4,4,0,0).piece).toBeUndefined();
  expect(drawingPlacement(e,d,'base-plate',5,5,1,0).piece).toBeUndefined();
  expect(drawingPlacement(e,d,'base-plate',-1,2,0,0).piece).toBeUndefined();
 });
 it('uses actual room dimensions and rejects the protected entrance and overlapping kit',()=>{
  const room=ROOM_PRESETS.find(r=>r.id==='gala')!,d=createDesign({name:'Gala',grid:room.grid,tags:['room:gala']}),e=new ConstructionEngine({grid:d.grid});
  const p=drawingPlacement(e,d,'room-banquet-table',10,10,0,0);expect(p.piece).toBeDefined();expect(e.place(p.piece!).ok).toBe(true);
  expect(drawingRect(p.piece!).w).toBeCloseTo(3.6);
  expect(drawingPlacement(e,d,'seating-vip-padded-chair',10,10,0,0).error).toMatch(/overlap/);
  expect(drawingPlacement(e,d,'seating-vip-padded-chair',10,31,0,0).error).toBeTruthy();
 });
});
