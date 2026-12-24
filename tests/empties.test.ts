import {describe,it,expect} from 'vitest';
import {SHIFTS,initial,add,candidate,undo,removeTop,finished,medal,floorUsed,normalise,cellHeight,unlocked,total} from '../src/empties/empties-state';
import {EMPTIES_SOLUTIONS} from './fixtures/empties-solutions';
describe('backstage storage puzzle',()=>{
 it.each(SHIFTS)('has a distinct solvable gold manifest: $id',s=>{
  let r=initial(s);for(const m of EMPTIES_SOLUTIONS[s.id]){const next=add(s,r,...m);expect(next.issue).toBe('');r=next.run;}
  expect(finished(s,r)).toBe(true);expect(medal(s,r)).toBe(3);expect(floorUsed(r)).toBeLessThanOrEqual(s.goldFloor);
  expect(r.moves).toBe(total(s));expect(normalise(JSON.parse(JSON.stringify(r)))).toEqual(r);
  for(const [x,z] of s.corridor)expect(cellHeight(r,x,z)).toBe(0);
 });
 it('blocks doorway, overlap and unsupported surfaces, with actual rotation',()=>{
  const s=SHIFTS[0];let r=initial(s);expect(candidate(s,r,'medium',1,0,0).issue).toMatch(/access/);
  r=add(s,r,'medium',1,0,1).run;expect(cellHeight(r,1,1)).toBe(1);
  expect(candidate(s,r,'medium',0,0,0).issue).toMatch(/single full/);
  expect(candidate(s,r,'lighting',0,0,0).issue).toMatch(/single full/);
  expect(candidate(s,r,'small',1,0,0).item.y).toBe(1);
  r=add(s,r,'small',1,0,0).run;
  expect(candidate(s,r,'small',1,0,0).issue).toMatch(/Too tall/);
  expect(removeTop(r,1,1)).toEqual(r);expect(removeTop(r,1,0).placed).toHaveLength(1);
  expect(undo(r).placed).toHaveLength(1);
 });
 it('enforces low shelf, priority on ground beside access and first-out top clear',()=>{
  const s=SHIFTS[1];let r=initial(s);
  expect(candidate(s,r,'large',0,0,0).issue).toMatch(/Too tall/);
  expect(candidate(s,r,'small',5,0,0).issue).toMatch(/pillar/);
  expect(candidate(s,r,'screen',5,1,1).issue).toMatch(/touch/);
  r=add(s,r,'screen',3,0,1).run;expect(candidate(s,r,'small',3,0,0).issue).toMatch(/must stay clear/);
 });
 it('rejects forged unsupported saves and safely validates removals',()=>{
  const s=SHIFTS[0];expect(normalise({id:s.id,moves:1,placed:[{kind:'small',x:0,z:0,y:2,rot:0}]})).toBeNull();
  expect(normalise({id:s.id,moves:1,placed:[{kind:'small',x:2,z:0,y:0,rot:0}]})).toBeNull();
  expect(normalise({id:s.id,moves:1,placed:[{kind:'bogus',x:0,z:0,y:0,rot:0}]})).toBeNull();
  expect(unlocked(SHIFTS[1],{})).toBe(false);expect(unlocked(SHIFTS[1],{backroom:{stars:1,bestFloor:12,bestMoves:12,plays:1}})).toBe(true);
 });
});
