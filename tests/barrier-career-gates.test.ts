import {describe,expect,it} from 'vitest';
import {BARRIER_MISSIONS,barrierCareerStatus,resumableBarrierTransport,finalMojoCareerComplete} from '../src/barrier/barrier-career';
import {BARRIER_FAMILIES,barrierKey} from '../src/barrier/barrier-progression';
import {LOGISTICS_JOBS,logisticsStep,newLogisticsState,writeLogistics} from '../src/barrier/logistics-plan';
import {ARTIC_JOBS,articStep,newArtic,writeArtic} from '../src/barrier/artic-unload-state';

const status=(ids:readonly string[]=[],resume:readonly string[]=[])=>barrierCareerStatus(
 ids.filter(id=>BARRIER_MISSIONS.some(m=>m.id===id&&m.kind==='compact')),
 ids.filter(id=>LOGISTICS_JOBS.some(j=>j.id===id)),
 ids.filter(id=>ARTIC_JOBS.some(j=>j.id===id)),
 ids.includes('working-site'),ids.includes('full-festival'),resume);
const mission=(id:string)=>BARRIER_MISSIONS.find(m=>m.id===id)!;
const store=()=>{const values=new Map<string,string>();return{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};};

describe('Barrier Crew explicit career gates',()=>{
 it('keeps all 31 cards, five compact ladders, two local transport starters and no fresh advanced access',()=>{
  expect(BARRIER_MISSIONS).toHaveLength(31);
  expect(status().available.sort()).toEqual([...BARRIER_FAMILIES,'pit-stillage','reception-queue'].sort());
  for(const family of BARRIER_FAMILIES){
   expect(mission(barrierKey(family,1)).requires).toEqual([]);
   expect(mission(barrierKey(family,2)).requires).toEqual([barrierKey(family,1)]);
   expect(mission(barrierKey(family,3)).requires).toEqual([barrierKey(family,2)]);
  }
 });
 it.each(BARRIER_MISSIONS)('$id requires every explicit prerequisite, grants replay only for recorded completion',m=>{
  const s=status(m.requires);expect(s.available).toContain(m.id);expect(s.missing[m.id]).toEqual([]);
  for(const req of m.requires){
   const missing=status(m.requires.filter(id=>id!==req));
   expect(missing.available).not.toContain(m.id);expect(missing.missing[m.id]).toContain(req);
  }
  expect(status([m.id]).available).toContain(m.id);
  expect(status([m.id]).completed).toBe(1);
 });
 it('all dependencies reference real cards at current/earlier venue scale and full legitimate graph is acyclic/reachable',()=>{
  const done=new Set<string>(),order:string[]=[];
  for(const m of BARRIER_MISSIONS){
   expect(new Set(m.requires).size).toBe(m.requires.length);
   for(const req of m.requires){expect(mission(req)).toBeDefined();expect(mission(req).tier).toBeLessThanOrEqual(m.tier);expect(req).not.toBe(m.id);}
  }
  while(done.size<BARRIER_MISSIONS.length){
   const ready=BARRIER_MISSIONS.filter(m=>!done.has(m.id)&&status([...done]).available.includes(m.id));
   expect(ready.length).toBeGreaterThan(0);
   const id=ready[0].id;order.push(id);done.add(id);
  }
  expect(order.slice(-2)).toEqual(['working-site','full-festival']);
  expect(status([...done]).completed).toBe(31);
 });
 it('the actual festival stage requires all earlier stage/transport work, not unrelated enclosure skills; the Big Job requires all thirty',()=>{
  expect(mission('working-site').requires).toContain('festival-drawing-pit');
  expect(mission('working-site').requires).toContain('artic-field');
  expect(mission('working-site').requires).toContain('mojo-3');
  expect(mission('working-site').requires).toContain('arena-vario-flex');
  expect(mission('working-site').requires).not.toContain('shield-stillage');
  expect(mission('working-site').requires).not.toContain('reception-queue');
  expect(mission('full-festival').requires).toHaveLength(30);
  expect(status(mission('working-site').requires).available).toContain('working-site');
  expect(status(mission('working-site').requires).available).not.toContain('full-festival');
 });
 it('only legacy fully returned saves or real final departure markers make the final Mojo complete',()=>{
  const transit={mode:'closing' as const,batch:0,elapsed:0,z:2,gate:.5};
  expect(finalMojoCareerComplete(false,{phase:'complete',transit})).toBe(false);
  expect(finalMojoCareerComplete(false,{phase:'complete'})).toBe(true);
  expect(finalMojoCareerComplete(true,{phase:'load-in'})).toBe(true); // earned replay
  expect(finalMojoCareerComplete(false,{phase:'strike'})).toBe(false);
 });
 it('valid existing in-progress transport resumes unchanged, malformed/empty records are not credited, resume is not completion',()=>{
  const storage=store(),arena=LOGISTICS_JOBS.find(j=>j.id==='arena-dolly')!,survey=LOGISTICS_JOBS.find(j=>j.survey)!;
  writeLogistics(arena,newLogisticsState(arena),storage);
  expect(resumableBarrierTransport(storage)).toEqual([]);
  writeLogistics(arena,logisticsStep(arena,newLogisticsState(arena),{type:'delivery',truck:arena.truck}).state,storage);
  writeLogistics(survey,logisticsStep(survey,newLogisticsState(survey),{type:'count',kind:survey.slots[0].kind,delta:1}).state,storage);
  const artic=ARTIC_JOBS[1];writeArtic(artic,articStep(artic,newArtic(),{type:'crew',count:2}).state,storage);
  storage.setItem('loadout.barrier-logistics.v1.arena-corner','{"phase":"show"}');
  const resume=resumableBarrierTransport(storage);expect(resume.sort()).toEqual(['arena-dolly','artic-field','festival-drawing-pit'].sort());
  const s=status([],resume);expect(s.available).toEqual(expect.arrayContaining(resume));expect(s.available).not.toContain('arena-corner');expect(s.available).not.toContain('working-site');expect(s.completed).toBe(0);
  expect(status([],['working-site']).available).toContain('working-site');
  expect(status([],['working-site']).unlocked).toBe(false);
 });
});
