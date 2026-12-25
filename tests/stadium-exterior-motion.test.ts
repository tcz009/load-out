import {describe,expect,it} from 'vitest';
import {BATCHES,CHANGES,IN_SEGMENTS,exteriorStep,type Action} from '../src/stadium-exterior/exterior-plan';
import {CROSSING_HALF,CROSSING_X} from '../src/stadium-exterior/exterior-layout';
import {ExteriorSim} from '../src/stadium-exterior/exterior-sim';
import {Play,assistIn,resume} from './fixtures/exterior-play';
describe('exterior normal-speed motion',{timeout:180000},()=>{
 it.each([[0,5],[5,10]])('delivers manual runs %i-%i continuously with nothing passing through anything',(from,to)=>{
  const p=resume(s=>s.delivered.length===from&&s.transport==='yard'&&!s.banksmanReady);
  for(const b of BATCHES.slice(from,to)){p.deliver(b);expect(p.sim.racks.get(b)!.at).toBe('bay');expect(p.sim.banksman.visible).toBe(false);}
  p.clean();if(from===0){expect(p.seen.has('fan')).toBe(true);expect(p.seen.has('courier')).toBe(true);}
 });
 it('holds the flatbed short of the crossing until the marker is clear',()=>{
  const p=resume(s=>s.transport==='flatbed');p.act({type:'travel',batch:'01',bay:'01'});
  const nose=()=>p.sim.truck.x+4.87;expect(nose()).toBeLessThan(CROSSING_X-CROSSING_HALF);expect(p.sim.fan.visible).toBe(true);
  const r=exteriorStep(p.s,{type:'hold'});p.s=r.state;p.sim.apply({type:'hold'},p.s);
  while(p.sim.busy){p.sim.tick();if(nose()>CROSSING_X-CROSSING_HALF)expect(p.sim.fan.z).toBeGreaterThan(-6);}
 });
 it.each([[0,5],[5,10]])('returns stillages %i-%i to the yard in any order',(from,to)=>{
  const p=resume(s=>s.phase==='return');const order=[...BATCHES].reverse();
  for(const [i,b] of order.entries()){if(i<from){let r=exteriorStep(p.s,{type:'spot'});r=exteriorStep(r.state,{type:'return',batch:b,bay:b});p.s=r.state;if(i===from-1)p.sim.settle(p.s);}else if(i<to){p.act({type:'spot'});p.act({type:'return',batch:b,bay:b});expect(p.sim.racks.get(b)!.at).toBe('yard');}}
  p.clean();expect(p.s.phase).toBe(to===10?'complete':'return');
 });
 it('crew assist plays the same physical runs',()=>{const p=new Play();assistIn(p);p.clean();expect([...p.sim.racks.values()].every(r=>r.at==='bay')).toBe(true);});
 it('resumes every save point with the same resting stock as playing through',()=>{
  const live=new Play();const rest=(sim:ExteriorSim)=>({truck:sim.truck.s.toFixed(3),racks:[...sim.racks].map(([k,r])=>k+r.at+r.x.toFixed(2)+r.z.toFixed(2)),panels:sim.panels.map(p=>p.slot??p.rack+':'+p.bay).sort(),out:sim.banksman.visible});
  const step=(a:Action)=>{live.s=exteriorStep(live.s,a).state;live.sim.apply(a,live.s);live.sim.finish();const again=new ExteriorSim(live.s);expect(rest(again)).toEqual(rest(live.sim));};
  for(const b of ['01','02'] as const){step({type:'spot'});step({type:'load',batch:b,bay:b});step({type:'travel',batch:b,bay:b});step({type:'hold'});step({type:'spot'});step({type:'deliver',batch:b,bay:b});}
  for(let i=0;i<4;i++)step({type:'assist'});for(const q of IN_SEGMENTS)step({type:'fit',id:q.id,count:q.count,turn:q.turn});step({type:'advance'});
  for(const c of CHANGES)step({type:'remove',id:c.id});
 });
});
