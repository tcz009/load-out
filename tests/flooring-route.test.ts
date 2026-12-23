import { describe, expect, it } from 'vitest';
import { ROUTE_CONTRACTS, appendTile, validRoute, readFlooringProgress, recordFlooringProgress } from '../src/flooring/route-plan';
const wet=ROUTE_CONTRACTS[0],night=ROUTE_CONTRACTS[1];
const solutionWet=[24,18,12,6,0,1,2,3,4,5],solutionNight=[24,25,26,27,28,22,16,15,14,13,7,1,2,3,4,5];
describe('advanced flooring contracts',()=>{
 it('rejects disconnected, off-grid, fenced, repeated and wrong-order tiles',()=>{
  expect(appendTile(wet,[24],-1).issue).toContain('outside');
  expect(appendTile(wet,[24],19).issue).toContain('fenced');
  expect(appendTile(wet,[24],5).issue).toContain('touch');
  expect(appendTile(wet,[24,18],24).issue).toContain('already');
  expect(appendTile(night,[24,18,12,6,0,1],7).issue).toContain('order');
 });
 it('accepts only connected in-budget routes including checkpoints',()=>{
  expect(validRoute(wet,solutionWet)).toBe(true);
  expect(validRoute(night,solutionNight)).toBe(true);
  expect(validRoute(wet,[24,25,26,27,21,15,9,3,4,5])).toBe(false);
  expect(validRoute(wet,[24,18,12,6,0,1,2,3,4,5,11])).toBe(false);
  expect(validRoute({...wet,stock:9},solutionWet)).toBe(false);
  expect(validRoute(wet,[24,18,12,6,0,1,2,3,4])).toBe(false);
 });
 it('stores the best result per completed shift and ignores malformed data',()=>{
  const map=new Map<string,string>();
  const store={getItem:(k:string)=>map.get(k)||null,setItem:(k:string,v:string)=>void map.set(k,v)};
  expect(readFlooringProgress(store)).toEqual({});
  recordFlooringProgress(wet.id,12,store);recordFlooringProgress(wet.id,10,store);recordFlooringProgress(wet.id,11,store);
  recordFlooringProgress('road',7,store);recordFlooringProgress('unknown',3,store);
  expect(readFlooringProgress(store)).toEqual({[wet.id]:10,road:7});
 });
});
