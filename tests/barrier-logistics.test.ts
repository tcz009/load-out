import {describe,it,expect} from 'vitest';
import {LOGISTICS_JOBS,newLogisticsState,logisticsStep,readLogistics,writeLogistics,logisticsDone,logisticsUnlocked,type LogisticsState,type LogisticsAction} from '../src/barrier/logistics-plan';
const storage=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),m};};
describe('Barrier Logistics game-only plan and stock',()=>{
 for(const job of LOGISTICS_JOBS.filter(j=>!j.mode)) it(job.title+' uses exact stock; rejects invalid actions; completes and saves the full shift',()=>{
  let s=newLogisticsState();const data=storage();
  const ok=(a:LogisticsAction)=>{const r=logisticsStep(job,s,a);expect(r.issue).toBeUndefined();s=r.state;writeLogistics(job,s,data);expect(readLogistics(job,data)).toEqual(s);};
  const bad=(a:LogisticsAction)=>{const before=s;const r=logisticsStep(job,s,a);expect(r.issue).toBeTruthy();expect(r.state).toEqual({...before,mistakes:before.mistakes+1});s=r.state;};
  bad({type:'delivery',truck:job.truck==='Rigid'?'Artic':'Rigid'});ok({type:'delivery',truck:job.truck});
  bad({type:'pair',members:1});ok({type:'pair',members:2});
  bad({type:'collect'});bad({type:'dispatch'});
  for(const slot of [...job.slots].reverse()){
   ok({type:'select',kind:slot.kind});bad({type:'fit',slot:'lane'});
   if(slot.turn){bad({type:'fit',slot:slot.id});ok({type:'rotate'});}
   ok({type:'fit',slot:slot.id});bad({type:'fit',slot:slot.id});ok({type:'bolt'});
  }
  expect(s.installed).toHaveLength(job.slots.length);expect(s.bolts).toBe(0);
  ok({type:'collect'});bad({type:'inspect',matches:false});ok({type:'inspect',matches:true});ok({type:'close'});ok({type:'return-rack'});
  bad({type:'unbolt',slot:s.installed[0]});
  while(s.installed.length){ok({type:'unbolt',slot:s.installed.at(-1)!});ok({type:'return'});}
  ok({type:'dispatch'});expect(s.phase).toBe('complete');expect(s.bolts).toBe(job.slots.length);expect(s.placed).toEqual([]);
  expect(logisticsDone(data)).toContain(job.id);
  writeLogistics(job,newLogisticsState(),data);expect(logisticsDone(data)).toContain(job.id);
 });
 it('surge shift unlocks only after completed pit crew and malformed states cannot skip work',()=>{
  const data=storage(),job=LOGISTICS_JOBS[0],surge=LOGISTICS_JOBS[1];
  expect(logisticsUnlocked(surge,data)).toBe(false);
  const fake={...newLogisticsState(),phase:'show',handover:true,crew:true,bolts:job.slots.length} as LogisticsState;
  writeLogistics(job,fake,data);expect(readLogistics(job,data).phase).toBe('delivery');
 });
});
