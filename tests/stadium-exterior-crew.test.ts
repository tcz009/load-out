import {describe,expect,it} from 'vitest';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {BATCHES,CHANGES,IN_SEGMENTS,OUT_SEGMENTS,SEGMENTS} from '../src/stadium-exterior/exterior-plan';
import {GUESTS,STATIC_SOLIDS,guestWaypoints,installedSolids,padSlots,panelSolid} from '../src/stadium-exterior/exterior-layout';
import {overlap,resume} from './fixtures/exterior-play';
describe('exterior layout',{timeout:180000},()=>{
 it('keeps every guest lane clear of every barrier on both drawings, including Amber 03',()=>{
  for(const [out,ids] of [[false,IN_SEGMENTS],[true,OUT_SEGMENTS]] as const){const solids=[...STATIC_SOLIDS,...installedSolids(ids.map(p=>p.id))];
   for(let i=0;i<4;i++){const w=guestWaypoints(i,out);w.forEach((p,k)=>{expect(pedestrianClear(p,solids),i+':'+k+JSON.stringify(p)).toBe(true);});}
  }
 });
 it('does not overlap any two barriers or fixed walls in either drawing',()=>{
  const walls=STATIC_SOLIDS;
  for(const set of [IN_SEGMENTS,OUT_SEGMENTS]){const all=set.flatMap(p=>padSlots(p).map((q,i)=>panelSolid(p.id+i,q)));
   all.forEach((a,i)=>{expect(walls.filter(w=>overlap(a,w)).map(w=>a.id+w.id)).toEqual([]);for(const b of all.slice(i+1))expect(overlap(a,b),a.id+' '+b.id).toBe(false);});}
 });
});
describe('exterior crew and guests at normal speed',{timeout:180000},()=>{
 it('fits the arrival drawing by hand, then walks every guest from station door to arena door',()=>{
  const p=resume(s=>s.phase==='arrival-build');for(const q of IN_SEGMENTS)p.act({type:'fit',id:q.id,count:q.count,turn:q.turn});
  p.clean();expect(p.s.phase).toBe('arrival');expect([...p.seen].filter(x=>x.startsWith('guest'))).toHaveLength(GUESTS);expect(p.sim.guestsWalking).toBe(0);
  expect(p.sim.panels.every(q=>q.slot&&!q.rack)).toBe(true);
 });
 it('changes the drawing and walks the whole crowd back out to the station',()=>{
  const p=resume(s=>s.phase==='change');for(const c of CHANGES){p.act({type:'remove',id:c.id});const q=SEGMENTS.find(q=>q.replacement&&q.zone===c.zone)!;p.act({type:'fit',id:q.id,count:q.count,turn:q.turn});}
  p.clean();expect([...p.seen].filter(x=>x.startsWith('guest'))).toHaveLength(GUESTS);expect(p.sim.guestsWalking).toBe(0);
 });
 it('collects every barrier into the stillages and sends the flatbed for them',()=>{
  const p=resume(s=>s.phase==='clear');for(const q of OUT_SEGMENTS)p.act({type:'remove',id:q.id});p.clean();
  for(const b of BATCHES)expect(p.sim.panels.filter(q=>q.rack===b).map(q=>q.bay).sort()).toEqual([0,1,2,3]);
 });
});
