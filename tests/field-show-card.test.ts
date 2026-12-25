import {describe,it,expect} from 'vitest';
import {fieldShowCardFacts} from '../src/festival/field-show-card';
import {normaliseFieldRun,recordFieldResult,readFieldResults,readFieldRun,saveFieldRun} from '../src/festival/festival-progress';
describe('Field show photo facts',()=>{
 it('keeps actual manual/crew counts and leaves unknown old date and mode blank',()=>{
  const run=normaliseFieldRun({step:45,mode:'guided',manualSteps:4,crewSteps:21});
  expect(fieldShowCardFacts(run)).toMatchObject({completed:45,manual:4,crew:21,earlier:20,mode:'Saved festival',date:''});
 });
 it('persists the real completion date and mode independently of the resume option',()=>{
  const data=new Map<string,string>(),storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)};
  const date=Date.now()-60000,run=normaliseFieldRun({step:45,mode:'guided',manualSteps:7,crewSteps:38,completedAt:date,completedMode:'guided'});
  saveFieldRun(run,storage);recordFieldResult(run,storage);const resumed=readFieldRun(storage,'manual');
  expect(resumed.mode).toBe('manual');expect(fieldShowCardFacts(resumed)).toMatchObject({completed:45,manual:7,crew:38,earlier:0,mode:'Guided crew'});
  expect(resumed.completedAt).toBe(date);expect(readFieldResults(storage).latest?.completedAt).toBe(date);
  expect(normaliseFieldRun({...run,step:2}).completedAt).toBeUndefined();
 });
});
