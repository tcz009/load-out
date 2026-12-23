import {describe,it,expect} from 'vitest';
import {barrierProgress,readBarrierProgress,recordBarrierProgress,barrierUnlocked,validBarrierPlacement,barrierKey} from '../src/barrier/barrier-progression';
describe('Barrier Crew training ladder',()=>{
 it('records exact family stages, never opens harder jobs early',()=>{
  const data=new Map<string,string>();const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
  expect(recordBarrierProgress('mojo',3,storage)).toEqual([]);
  expect(barrierUnlocked('mojo',2,readBarrierProgress(storage))).toBe(false);
  recordBarrierProgress('mojo',1,storage);recordBarrierProgress('mojo',1,storage);
  expect(readBarrierProgress(storage)).toEqual(['mojo']);
  expect(barrierUnlocked('mojo',2,readBarrierProgress(storage))).toBe(true);
  recordBarrierProgress('mojo',2,storage);recordBarrierProgress('mojo',3,storage);
  expect(readBarrierProgress(storage)).toEqual(['mojo','mojo-2','mojo-3']);
  expect(barrierUnlocked('heras',2,readBarrierProgress(storage))).toBe(false);
  expect(barrierProgress(['invented','mojo-2',42])).toEqual(['mojo-2']);
  expect(barrierKey('ped',1)).toBe('ped');
 });
 it('rejects the access lane and wrong alignment while feet need no rotation',()=>{
  expect(validBarrierPlacement('lane','along',0,'mojo')).toContain('access lane');
  expect(validBarrierPlacement('build','along',Math.PI/2,'mojo')).toContain('Turn');
  expect(validBarrierPlacement('build','cross',Math.PI/2,'mojo')).toBeNull();
  expect(validBarrierPlacement('build','along',Math.PI/2,'foot')).toBeNull();
 });
});
