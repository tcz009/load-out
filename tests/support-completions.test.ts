import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {SUPPORT_COMPLETIONS_KEY as KEY,SUPPORT_JOB_IDS,SupportCompletionRun,isSupportJob,readSupportCompletions,recordSupportCompletion,type SupportJobId} from '../src/site-service/support-completions';
function storage(initial:Record<string,string>={}){
 const data=new Map(Object.entries(initial));
 return {data,getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);},removeItem:(key:string)=>{data.delete(key);}};
}
describe('durable support shift history, separate from career and training',()=>{
 it('starts with no retroactive completion and preserves the three actual job IDs',()=>{
  const s=storage({'loadout.save.v1':'existing career','loadout.event-results.v1':'existing credits','loadout.event-builder.training.v1':'existing training'});
  expect(readSupportCompletions(s)).toEqual({});expect(s.getItem(KEY)).toBeNull();
  for(const id of ['open-car-park','open-fizzy-pop-run','open-water-round'] as const){expect(isSupportJob(id)).toBe(true);expect(recordSupportCompletion(id,s)).toBe(true);}
  expect(JSON.parse(s.getItem(KEY)!)).toEqual({version:1,completedRuns:{'open-car-park':1,'open-fizzy-pop-run':1,'open-water-round':1}});
  expect([...s.data.entries()].filter(([k])=>k!==KEY)).toEqual([['loadout.save.v1','existing career'],['loadout.event-results.v1','existing credits'],['loadout.event-builder.training.v1','existing training']]);
  expect(isSupportJob('open-plant-drop')).toBe(false);expect(recordSupportCompletion('open-plant-drop' as SupportJobId,s)).toBe(false);
 });
 it('extends the version 1 ledger with three valid actual Workshop IDs without dropping old entries or granting a retroactive clear',()=>{
  const old={'open-car-park':2,'open-fizzy-pop-run':3,'open-water-round':1},s=storage({[KEY]:JSON.stringify({version:1,completedRuns:old})});
  expect(readSupportCompletions(s)).toEqual(old);
  for(const id of ['open-red-can-round','open-yellow-folding','open-sort-cage-round'] as const){expect(isSupportJob(id)).toBe(true);expect(readSupportCompletions(s)[id]).toBeUndefined();expect(recordSupportCompletion(id,s)).toBe(true);}
  expect(readSupportCompletions(s)).toEqual({...old,'open-red-can-round':1,'open-yellow-folding':1,'open-sort-cage-round':1});
  expect(Object.keys(JSON.parse(s.getItem(KEY)!).completedRuns)).toHaveLength(6);
 });
 it('takes a first Signal Check clear into a history that already holds the other six',()=>{
  const old={'open-car-park':1,'open-fizzy-pop-run':2,'open-water-round':1,'open-red-can-round':2,'open-yellow-folding':1,'open-sort-cage-round':1},s=storage({[KEY]:JSON.stringify({version:1,completedRuns:old})});
  expect(readSupportCompletions(s)).toEqual(old);expect(recordSupportCompletion('open-signal-round',s)).toBe(true);expect(readSupportCompletions(s)).toEqual({...old,'open-signal-round':1});
 });
 it('has the game record a finish for every support job on the list',()=>{
  const app=readFileSync('src/ui/app.ts','utf8');for(const id of SUPPORT_JOB_IDS)expect(app,id).toContain("recordSupportCompletion('"+id+"',this.storage)");
 });
 it.each(['open-red-can-round','open-yellow-folding','open-sort-cage-round','open-signal-round'] as const)('records a real terminal run once and a fresh genuine completion once for %s',id=>{
  const s=storage(),run=new SupportCompletionRun(),record=vi.fn(()=>{recordSupportCompletion(id,s);});
  run.reset();expect(readSupportCompletions(s)).toEqual({});run.finish(record);run.finish(record);expect(readSupportCompletions(s)).toEqual({[id]:1});run.reset();expect(readSupportCompletions(s)).toEqual({[id]:1});run.finish(record);run.finish(record);expect(readSupportCompletions(s)).toEqual({[id]:2});expect(record).toHaveBeenCalledTimes(2);
 });
 it('counts actual first clear once, allows a genuine new replay, never counts early exit or reset',()=>{
  const s=storage(),run=new SupportCompletionRun(),record=vi.fn(()=>{recordSupportCompletion('open-water-round',s);});
  run.reset();expect(readSupportCompletions(s)).toEqual({});expect(record).not.toHaveBeenCalled();
  run.finish(record);run.finish(record);expect(record).toHaveBeenCalledTimes(1);expect(readSupportCompletions(s)).toEqual({'open-water-round':1});
  run.reset();expect(record).toHaveBeenCalledTimes(1);expect(readSupportCompletions(s)).toEqual({'open-water-round':1});
  run.finish(record);run.finish(record);expect(record).toHaveBeenCalledTimes(2);
  const reloaded=storage(Object.fromEntries(s.data));expect(readSupportCompletions(reloaded)).toEqual({'open-water-round':2});
  const aborted=new SupportCompletionRun();aborted.reset();expect(readSupportCompletions(reloaded)).toEqual({'open-water-round':2});
 });
 it.each(['not json','null','[]','{"version":2,"completedRuns":{"open-car-park":3}}','{"version":1,"completedRuns":{"open-car-park":0}}','{"version":1,"completedRuns":{"open-car-park":1.5}}','{"version":1,"completedRuns":{"other":1}}','{"version":1,"completedRuns":{"open-car-park":-5}}'])('fails closed, preserving malformed or future data %s',raw=>{
  const s=storage({[KEY]:raw});expect(readSupportCompletions(s)).toEqual({});expect(recordSupportCompletion('open-car-park',s)).toBe(false);expect(s.getItem(KEY)).toBe(raw);
 });
 it('an unavailable or quota-limited store cannot award a false badge or throw',()=>{
  expect(readSupportCompletions(null)).toEqual({});expect(recordSupportCompletion('open-car-park',null)).toBe(false);
  const s=storage();const denied={...s,getItem:()=>{throw new Error('denied');}};expect(readSupportCompletions(denied)).toEqual({});expect(recordSupportCompletion('open-car-park',denied)).toBe(false);
  const quota={...s,setItem:()=>{throw new Error('quota');}};expect(recordSupportCompletion('open-car-park',quota)).toBe(false);expect(readSupportCompletions(s)).toEqual({});
 });
});
