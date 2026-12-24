import {describe,it,expect} from 'vitest';
import {BATCHES,TOTAL,IN_SEGMENTS,OUT_SEGMENTS,CHANGES,initialExterior,exteriorStep,panelsInstalled,panelsAvailable,normalExterior,scoreExterior,type ExteriorState,type Action} from '../src/stadium-exterior/exterior-plan';
describe('fictional station-to-arena exterior job',()=>{
 const apply=(s:ExteriorState,a:Action)=>{const r=exteriorStep(s,a);expect(r.issue).toBeUndefined();expect(panelsAvailable(r.state)+panelsInstalled(r.state)+r.state.returned.length*4).toBe(r.state.delivered.length*4);return r.state;};
 const deliver=(s:ExteriorState)=>{for(const b of BATCHES.slice(0,2)){s=apply(s,{type:'spot'});s=apply(s,{type:'load',batch:b,bay:b});s=apply(s,{type:'travel',batch:b,bay:b});if(s.transport==='crossing')s=apply(s,{type:'hold'});s=apply(s,{type:'spot'});s=apply(s,{type:'deliver',batch:b,bay:b});}while(s.phase==='delivery')s=apply(s,{type:'assist'});return s;};
 it('runs ten tagged loads, two distinct drawings and all forty returned panels, with resume',()=>{
  let s=deliver(initialExterior());expect(s.delivered).toHaveLength(10);expect(panelsAvailable(s)).toBe(TOTAL);
  for(const p of IN_SEGMENTS)s=apply(s,{type:'fit',id:p.id,count:p.count,turn:p.turn});expect(s.phase).toBe('arrival');expect(panelsInstalled(s)).toBe(TOTAL);
  s=apply(s,{type:'advance'});for(const p of CHANGES){s=apply(s,{type:'remove',id:p.id});const q=OUT_SEGMENTS.find(q=>q.replacement&&q.zone===p.zone)!;s=apply(s,{type:'fit',id:q.id,count:q.count,turn:q.turn});}
  expect(s.phase).toBe('egress');expect(normalExterior(JSON.parse(JSON.stringify(s)))).toEqual(s);
  s=apply(s,{type:'advance'});for(const p of OUT_SEGMENTS)s=apply(s,{type:'remove',id:p.id});expect(s.phase).toBe('return');
  for(const b of BATCHES.slice(0,2)){s=apply(s,{type:'spot'});s=apply(s,{type:'return',batch:b,bay:b});}while(s.phase==='return')s=apply(s,{type:'assist-return'});
  expect(s.phase).toBe('complete');expect(s.returned).toHaveLength(10);expect(scoreExterior(s)).toBe(100);expect(normalExterior(s)).toEqual(s);
 });
 it('rejects wrong batch, skipped dispatch, early assist and wrong drawing without losing inventory',()=>{
  let s=initialExterior();expect(exteriorStep(s,{type:'assist'}).issue).toMatch(/two manual/);
  expect(exteriorStep(s,{type:'deliver',batch:'01',bay:'01'}).issue).toBeTruthy();let crossing=apply(apply(apply(initialExterior(),{type:'spot'}),{type:'load',batch:'01',bay:'01'}),{type:'travel',batch:'01',bay:'01'});expect(crossing.transport).toBe('crossing');const blocked=exteriorStep(crossing,{type:'rush'});expect(blocked.state.transport).toBe('crossing');expect(blocked.state.mistakes).toBe(1);expect(apply(crossing,{type:'hold'}).transport).toBe('stadium');expect(exteriorStep(s,{type:'load',batch:'02',bay:'02'}).issue).toBeTruthy();
  s=deliver(s);const result=exteriorStep(s,{type:'fit',id:IN_SEGMENTS[0].id,count:8,turn:'across'});expect(result.issue).toMatch(/count and arrow/);expect(panelsAvailable(result.state)).toBe(TOTAL);expect(result.state.mistakes).toBe(1);
  expect(normalExterior({history:[{type:'deliver',batch:'01',bay:'01'}],mistakes:0})).toEqual(initialExterior());
 });
 it('supports ten manual runs as an alternative to assistance',()=>{
  let s=initialExterior();for(const b of BATCHES){s=apply(s,{type:'spot'});s=apply(s,{type:'load',batch:b,bay:b});s=apply(s,{type:'travel',batch:b,bay:b});if(s.transport==='crossing')s=apply(s,{type:'hold'});s=apply(s,{type:'spot'});s=apply(s,{type:'deliver',batch:b,bay:b});}
  expect(s.phase).toBe('arrival-build');expect(s.history).toHaveLength(56);
 });
});
