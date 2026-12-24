import {afterEach,describe,expect,test,vi} from 'vitest';
import * as N from '../src/nye/nye-state';
import * as P from '../src/pontoon/pontoon-state';
afterEach(()=>vi.unstubAllGlobals());
describe('London Eye variants',()=>{
 test('split manifest accounts for all 32 numbered units under non-contiguous truck allocation',()=>{
  let s=N.initialNye('split-loads');
  expect(N.eligible(s).slice(0,3)).toEqual([2,6,10]);
  expect(N.moveNye(s,2,0).mistakes).toBe(1);
  for(let i=0;i<200&&s.phase!=='complete';i++){
   expect(N.validNye(JSON.parse(JSON.stringify(s)))).toBe(true);
   const ids=N.eligible(s);s=ids.length?N.moveNye(s,ids[0],N.destination(s,ids[0])):N.advanceNye(s);
  }
  expect(s.sent).toEqual([2,0,3,1]);expect(N.count(s,'packed')).toBe(32);expect(s.manual).toBe(128);
  expect(N.validNye({...s,sent:[0,1,2,3]})).toBe(false);
 });
 test('game cue cannot be skipped; repair correct tagged spare, return it before dispatch',()=>{
  let s=N.initialNye('midnight-recovery');
  while(s.phase==='unload'||s.phase==='pods')s=N.crewNye(s);
  s=N.advanceNye(s);expect(N.faultPod(s)).toBe(N.FAULT_POD);expect(s.spare).toBe('staged');expect(N.advanceNye(s)).toBe(s);
  expect(N.repairNye(s,15)).toBe(s);s=N.diagnoseNye(s);
  expect(N.repairNye(s,7).mistakes).toBe(1);s=N.repairNye(s,N.FAULT_POD);expect(N.faultPod(s)).toBeNull();expect(s.spare).toBe('used');
  expect(N.validNye(s)).toBe(true);s=N.advanceNye(s);
  while(N.eligible(s).length)s=N.crewNye(s);
  expect(s.phase).toBe('pack');expect(N.count(s,'packed')).toBe(32);expect(N.advanceNye(s)).toBe(s);
  expect(N.validNye(s)).toBe(true);s=N.returnNyeSpare(s);expect(s.phase).toBe('dispatch');
  while(s.phase==='dispatch')s=N.advanceNye(s);
  expect(s.phase).toBe('complete');expect(N.validNye(s)).toBe(true);expect(N.validNye({...s,spare:'used'})).toBe(false);
 });
});
describe('Pontoon variants',()=>{
 for(const variant of ['single-quay','night-turnaround'] as const)test(variant+' unload, connected layout, exact return and independent manifests',()=>{
  let s=P.initialPontoon(variant);expect(P.unload(s,1).mistakes).toBe(1);
  for(let i=0;i<P.batchesFor(variant).length;i++){s=P.unload(s,i);expect(P.valid(s)).toBe(true);}
  const order=variant==='night-turnaround'?[1,3,5,0,2,4]:[0,1,2,3,4,5];
  expect(P.place(s,variant==='night-turnaround'?0:3).mistakes).toBe(1);
  for(const n of order){s=P.place(s,n);expect(P.valid(s)).toBe(true);}
  for(const n of [6,7,8])s=P.place(s,n);
  if(variant==='night-turnaround'){expect(P.place(s,9).mistakes).toBe(1);s=P.place(P.place(s,10),9);}else s=P.place(P.place(s,9),10);
  expect(s.phase).toBe('ready');s=P.strike(P.start(s));expect(P.pack(s,order[0]).mistakes).toBe(1);
  const kit=variant==='night-turnaround'?[9,10,8,7,6]:[10,9,8,7,6];
  for(const n of [...kit,...order.slice().reverse()]){s=P.pack(s,n);expect(P.valid(s)).toBe(true);}
  expect(s.phase).toBe('dispatch');expect(P.send(s,0).mistakes).toBe(1);
  while(s.phase==='dispatch'){s=P.send(s,P.nextReturnBatch(s));expect(P.valid(s)).toBe(true);}
  expect(s.stock.every(p=>p==='packed')).toBe(true);expect(s.sent).toBe(true);
 });
});
test('switching shifts does not overwrite original local saves',()=>{
 const store=new Map<string,string>();
 vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)});
 const originalN=N.crewNye(N.initialNye());N.saveNye(originalN);N.saveNye(N.crewNye(N.initialNye('split-loads')));
 expect(N.loadNye('classic')).toEqual(originalN);expect(N.loadNye().variant).toBe('split-loads');
 const originalP=P.unload(P.initialPontoon());P.save(originalP);P.save(P.unload(P.initialPontoon('night-turnaround'),0));
 expect(P.load('classic')).toEqual(originalP);expect(P.load().variant).toBe('night-turnaround');
});
