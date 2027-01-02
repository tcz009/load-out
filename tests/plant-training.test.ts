import {describe,it,expect} from 'vitest';
import {TICKET_IDS,STAGES,courseFor,stageAllowed,normaliseProgress,readPlantProgress,savePlantProgress,recordPlantProgress,type Progress} from '../src/plant/training';
describe('Plant game ticket progression',()=>{
 it('all eighteen courses earn progress in order, and it is still there afterwards',()=>{
  let progress:Progress={};
  for(const id of TICKET_IDS)for(const stage of STAGES){
   expect(stageAllowed(progress,id,stage)).toBe(true);const c=courseFor(id,stage);expect(c.title).toBeTruthy();expect(c.limit).toBe(stage==='practice'?Infinity:2);
   progress=recordPlantProgress(progress,c,{done:true,mistakes:0});expect(progress[id]?.[stage]).toEqual({bestMistakes:0,plays:1});
  }
  const storage=new Map<string,string>();expect(savePlantProgress(progress,{setItem:(k,v)=>{storage.set(k,v);}})).toBe(true);
  expect(readPlantProgress({getItem:k=>storage.get(k)??null})).toEqual(progress);
 });
 it('height assessment gates access platforms, not crane or forklift',()=>{
  expect(stageAllowed({},'cherry','practice')).toBe(false);
  expect(stageAllowed({},'scissor','practice')).toBe(false);
  expect(stageAllowed({},'crane','practice')).toBe(true);
  expect(stageAllowed({},'forklift','practice')).toBe(true);
 });
 it('no tickets for incomplete runs or excessive errors',()=>{
  const pass={bestMistakes:0,plays:1},p={forklift:{practice:pass}};
  const c=courseFor('forklift','assessment');
  expect(recordPlantProgress(p,c,{done:false,mistakes:0})).toBe(p);expect(recordPlantProgress(p,c,{done:true,mistakes:3})).toBe(p);expect(recordPlantProgress(p,c,{done:true,mistakes:2})).not.toBe(p);
  expect(recordPlantProgress(p,courseFor('forklift','contract'),{done:true,mistakes:0})).toBe(p);
 });
 it('save normalisation rejects skipped stages and unqualified access tickets',()=>{
  const pass={bestMistakes:0,plays:1};
  expect(normaliseProgress({height:{assessment:pass},scissor:{practice:pass},crane:{practice:pass,assessment:{bestMistakes:3,plays:1},contract:pass}})).toEqual({crane:{practice:pass}});
 });
});
