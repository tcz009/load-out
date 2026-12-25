import {expect,test} from 'vitest';
import {ARTIC_JOBS,newArtic,articStep,readArtic,writeArtic,articDone,type ArticAction} from '../src/barrier/artic-unload-state';
for(const job of ARTIC_JOBS)test(job.title+' paired crew, correct machine, exact delivery and empty return survive resume',()=>{
 const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)};let s=newArtic();
 const ok=(a:ArticAction)=>{const r=articStep(job,s,a);expect(r.issue).toBeUndefined();s=r.state;writeArtic(job,s,store);expect(readArtic(job,store)).toEqual(s);};
 const bad=(a:ArticAction)=>{const r=articStep(job,s,a);expect(r.issue).toBeTruthy();expect(r.state).toEqual({...s,corrections:s.corrections+1});s=r.state;};
 bad({type:'crew',count:1});ok({type:'crew',count:2});const other=job.machine==='counterbalance'?'telehandler':'counterbalance';
 for(let i=0;i<job.count;i++){bad({type:'collect',machine:job.machine});ok({type:'push'});bad({type:'collect',machine:job.machine});ok({type:'clear'});bad({type:'collect',machine:other});ok({type:'collect',machine:job.machine});expect(s.delivered).toBe(i+1);}
 expect(s.phase).toBe('handover');ok({type:'handover'});for(let i=0;i<job.count;i++){bad({type:'return',machine:other});ok({type:'return',machine:job.machine});ok({type:'pack'});expect(s.returned).toBe(i+1);}expect(s.phase).toBe('complete');expect(articDone(job,store)).toBe(true);writeArtic(job,newArtic(),store);expect(articDone(job,store)).toBe(true);
});
test('rejects malformed impossibly completed saves',()=>{const job=ARTIC_JOBS[0];expect(readArtic(job,{getItem:()=>JSON.stringify({phase:'complete',delivered:0,returned:0,corrections:0})})).toEqual(newArtic());});
