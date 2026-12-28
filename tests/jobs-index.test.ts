import {describe,it,expect} from 'vitest';
import {JOBS_INDEX,searchJobs} from '../src/ops-index/jobs-index';
import {WORKSHOP_GROUPS,LED_JOBS} from '../src/ui/workshop-menu';
import {CAREER_LEVELS} from '../src/game/levels/career';
import {DISPATCH_JOBS} from '../src/game/levels/dispatch-jobs';
import {ROOM_PRESETS} from '../src/truss/room-blueprint';
import {TRUSS_MODES} from '../src/truss/modes';
import {CONTRACTS} from '../src/crew-contracts/contracts';
import {CONTRACT_REWARDS,TICKET_REWARDS,MAX_CAREER_AWARD} from '../src/game/career-rewards';
import {SHIFTS} from '../src/empties/empties-state';
import {BARRIER_MISSIONS} from '../src/barrier/barrier-career';
import {LOGISTICS_JOBS} from '../src/barrier/logistics-plan';
import {TICKETS,STAGES} from '../src/plant/training';
import {STADIUM_STAGES} from '../src/stadium/stadium-changeover-state';
import {TOURING_TRANSPORT_KIT} from '../src/touring/touring-transport-kit';
import {CREATIVE_CONTRACTS,EXHIBITION_CONTRACTS} from '../src/venues/creative-contracts';
describe('Operations Manual canonical job data',()=>{
 const ids=new Set(JOBS_INDEX.map(r=>r.id));
 it('covers actual menu actions, unique IDs, related records and source-labelled rewards',()=>{
  expect(ids.size).toBe(JOBS_INDEX.length);
  for(const j of [...WORKSHOP_GROUPS.flatMap(g=>g.jobs),...LED_JOBS])if(j.action!=='open-operations-index')expect(JOBS_INDEX.some(r=>r.action===j.action&&r.id==='workshop:'+j.action)).toBe(true);
  for(const r of JOBS_INDEX){
   expect(r.source,r.id).toMatch(/^src\//);expect(r.credits,r.id).toBeTruthy();
   for(const target of r.related??[])expect(ids.has(target),r.id+' → '+target).toBe(true);
   expect(r.action).not.toMatch(/^open-(mode|level|dispatch)$/);
  }
 });
 it('projects individual jobs directly from actual registries rather than fixed counts',()=>{
  for(const l of CAREER_LEVELS)expect(ids.has('career:'+l.id)).toBe(true);
  for(const j of DISPATCH_JOBS)expect(ids.has('dispatch:'+j.id)).toBe(true);
  for(const r of ROOM_PRESETS)expect(ids.has('room:'+r.id)).toBe(true);
  for(const m of TRUSS_MODES)expect(ids.has('truss-mode:'+m.id)).toBe(true);
  for(const c of CONTRACTS)expect(ids.has('crew-contract:'+c.id)).toBe(true);
  for(const s of SHIFTS)expect(ids.has('empties:'+s.id)).toBe(true);
  for(const s of STADIUM_STAGES)expect(ids.has('stadium:'+s.id)).toBe(true);
  for(const s of TOURING_TRANSPORT_KIT)expect(JOBS_INDEX.find(r=>r.id==='event:transport:'+s.id)?.credits).toContain(String(s.hireCredits));
  for(const j of LOGISTICS_JOBS)expect(ids.has('barrier-logistics:'+j.id)).toBe(true);
  for(const t of TICKETS)for(const stage of STAGES)expect(ids.has('plant:'+t.id+':'+stage)).toBe(true);
  for(const c of [...CREATIVE_CONTRACTS,...EXHIBITION_CONTRACTS])expect(JOBS_INDEX.find(r=>r.id==='event-contract:'+c.id)?.credits).toContain(c.budget.toLocaleString('en-GB'));
 });
 it('projects the exact career prerequisites of every barrier job into the Operations Manual',()=>{
  const ref=(id:string)=>{const m=BARRIER_MISSIONS.find(m=>m.id===id)!;return m.kind==='compact'?'barrier:'+id:m.kind==='logistics'?'barrier-logistics:'+id:m.kind==='artic'?'artic-unload:'+id:'barrier-working-site:'+(id==='working-site'?'main-stage':id);};
  for(const m of BARRIER_MISSIONS)expect(JOBS_INDEX.find(r=>r.id===ref(m.id))?.related).toEqual(['workshop:open-barrier-shift',...m.requires.map(ref)]);
 });
 it('documents actual first-clear incentives without advertising replay payouts',()=>{
  for(const c of CONTRACTS){const credits=JOBS_INDEX.find(r=>r.id==='crew-contract:'+c.id)?.credits;expect(credits).toContain(CONTRACT_REWARDS[c.level]+'cr');expect(credits).toContain('First valid completion');}
  for(const t of TICKETS)for(const stage of STAGES){const credits=JOBS_INDEX.find(r=>r.id==='plant:'+t.id+':'+stage)?.credits;expect(credits).toContain(stage==='practice'?'no career hire bonus':TICKET_REWARDS[stage]+'cr');}
  expect(JOBS_INDEX.find(r=>r.id==='economy:crew-first-clear')?.credits).toContain(MAX_CAREER_AWARD.toLocaleString('en-GB')+'cr');
 });
 it('finds meaningful source data and separates actual payouts from costs, local stars and preview mode',()=>{
  expect(searchJobs('Dusty Biscuit').filter(r=>r.id.startsWith('room:'))).toHaveLength(2);
  expect(searchJobs('Empties').filter(r=>r.id.startsWith('empties:'))).toHaveLength(SHIFTS.length);
  expect(searchJobs('Load of Blocks').find(r=>r.id==='mode:tetris')?.credits).toContain('20 = 3★');
  expect(JOBS_INDEX.find(r=>r.id==='economy:receipt')?.credits).toMatch(/Variable net credits/);
  expect(JOBS_INDEX.find(r=>r.id==='workshop:open-tour-day')?.status).toBe('Preview');
  expect(JOBS_INDEX.find(r=>r.id==='workshop:open-kit-showroom')?.status).toBe('Reference');
  expect(searchJobs('', 'Blueprint Studio','Sandbox').every(r=>r.credits?.includes('No stars'))).toBe(true);
 });
});
