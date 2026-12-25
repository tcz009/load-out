import {describe,expect,it} from 'vitest';
import {FIELD_LAYOUT,FIELD_HARDWARE_STEP} from '../src/festival/festival-layout';
import {FIELD_HARDWARE_CHECKPOINT,FIELD_TASK_COUNT,FIELD_SIGNATURE_STEPS,fieldGuidedBatch,normaliseFieldRun,readFieldRun,saveFieldRun,readFieldResults,recordFieldResult} from '../src/festival/festival-progress';
describe('Field to Festival guided batches',()=>{
 it('has every legacy checkpoint exactly once, with seven signature stops and the same hardware token',()=>{
  expect(FIELD_HARDWARE_CHECKPOINT).toBe(FIELD_HARDWARE_STEP);
  expect(Object.values(FIELD_LAYOUT).flat()).toHaveLength(FIELD_TASK_COUNT);
  const manual:number[]=[],crew:number[]=[];
  for(let step=0;step<FIELD_TASK_COUNT;step++){
   const batch=fieldGuidedBatch(step);if(batch){expect(batch.start).toBeLessThanOrEqual(step);expect(batch.end).toBeGreaterThan(step);crew.push(step);}
   else manual.push(step);
  }
  expect(manual).toEqual([...FIELD_SIGNATURE_STEPS]);
  expect(crew).toHaveLength(38);
  expect(fieldGuidedBatch(8)?.end).toBe(25);
  expect(fieldGuidedBatch(25)?.end).toBe(34);
  expect(fieldGuidedBatch(35)?.end).toBe(38);
  for(const n of [34,38,39])expect(fieldGuidedBatch(n)).toBeUndefined();
  expect(fieldGuidedBatch(41)?.end).toBe(44);
 });
 it('resumes old and mixed-mode saves without fabricated placement counts',()=>{
  const old=normaliseFieldRun({step:12});
  expect(old).toMatchObject({step:12,hardwareChecked:true,mode:'manual',manualSteps:0,crewSteps:0,untrackedSteps:12});
  expect(normaliseFieldRun({...old,step:18,manualSteps:1,crewSteps:5},45,'guided')).toMatchObject({step:18,hardwareChecked:true,mode:'guided',manualSteps:1,crewSteps:5,untrackedSteps:12});
  expect(normaliseFieldRun({step:8,manualSteps:100,crewSteps:99,mode:'guided'})).toMatchObject({hardwareChecked:false,manualSteps:8,crewSteps:0});
 });
 it('saves current checkpoint and truthful result independently, retains history across replay',()=>{
  const data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value)};
  const run=normaliseFieldRun({step:45,mode:'guided',manualSteps:4,crewSteps:41});
  saveFieldRun(run,storage);recordFieldResult(run,storage);
  expect(readFieldRun(storage)).toEqual(run);
  expect(readFieldResults(storage)).toMatchObject({completions:1,latest:{mode:'guided',manualSteps:4,crewSteps:41,untrackedSteps:0}});
  saveFieldRun(normaliseFieldRun(null),storage);
  expect(readFieldRun(storage).step).toBe(0);expect(readFieldResults(storage).completions).toBe(1);
  recordFieldResult(readFieldRun(storage),storage);expect(readFieldResults(storage).completions).toBe(1);
 });
});
