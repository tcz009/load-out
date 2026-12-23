import {describe,it,expect} from 'vitest';
import {TICKET_IDS,STAGES,begin,courseFor,step,stageAllowed,normaliseProgress,readPlantProgress,savePlantProgress,recordPlantProgress,type Action,type Course,type Run,type Progress} from '../src/plant/training';
import {solveGoal} from './plant-course-replay';
describe('Plant game ticket progression',()=>{
 it('all eighteen courses are genuinely playable and earn progress in order',()=>{
  let progress:Progress={};
  for(const id of TICKET_IDS)for(const stage of STAGES){
   expect(stageAllowed(progress,id,stage)).toBe(true);
   const c=courseFor(id,stage);let r=step(c,begin(c),'check');
   for(let count=0;count<c.goals.length;count++){
    for(const a of solveGoal(c,r))r=step(c,r,a);
    expect(r.index).toBe(count+1);
   }
   expect(r.mistakes).toBe(0);expect(r.carrying).toBe(false);
   progress=recordPlantProgress(progress,c,r);expect(progress[id]?.[stage]?.plays).toBe(1);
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
  const c=courseFor('forklift','assessment');let r=step(c,begin(c),'check');
  for(let i=0;i<3;i++)r=step(c,r,'confirm');
  expect(r.mistakes).toBe(3);expect(recordPlantProgress(p,c,r)).toBe(p);
  for(let count=0;count<c.goals.length;count++)for(const a of solveGoal(c,r))r=step(c,r,a);
  expect(r.index).toBe(c.goals.length);expect(recordPlantProgress(p,c,r)).toBe(p);
 });
 it('blocks red cells and elevated relocation, rejects wrong signal',()=>{
  const c=courseFor('scissor','assessment');let r=step(c,begin(c),'check');
  r=step(c,r,'raise');const before=r.pose;const refused=step(c,r,'forward');expect(refused.pose).toEqual(before);expect(refused.mistakes).toBe(1);
  const blocked=step(c,{...r,pose:{x:0,z:1,height:0,reach:0,heading:0}},'forward');
  expect(blocked.pose.z).toBe(1);expect(blocked.message).toMatch(/Red zone/);
  const i=1,at={...r,index:i,pose:c.goals[i].pose};
  const wrong=step(c,at,'confirm');expect(wrong.index).toBe(i);expect(wrong.message).toMatch(/Red hold/);
  expect(step(c,step(c,at,'clear'),'confirm').index).toBe(2);
 });
 it('working-at-height requires a real game-level transition at a marked tower',()=>{
  const c=courseFor('height','assessment');let r=step(c,begin(c),'check');
  const wrong=step(c,r,'raise');expect(wrong.pose.height).toBe(0);expect(wrong.mistakes).toBe(1);
  for(const a of solveGoal(c,r))r=step(c,r,a);
  expect(r.index).toBe(1);expect(c.goals[1].pose.height).toBe(2);
  for(const a of solveGoal(c,r))r=step(c,r,a);
  expect(r.index).toBe(2);expect(r.pose.height).toBe(2);
  const blocked=step(c,r,'right');expect(blocked.pose).toEqual(r.pose);expect(blocked.message).toMatch(/ground/);
 });
 it('save normalisation rejects skipped stages and unqualified access tickets',()=>{
  const pass={bestMistakes:0,plays:1};
  expect(normaliseProgress({height:{assessment:pass},scissor:{practice:pass},crane:{practice:pass,assessment:{bestMistakes:3,plays:1},contract:pass}})).toEqual({crane:{practice:pass}});
 });
});
