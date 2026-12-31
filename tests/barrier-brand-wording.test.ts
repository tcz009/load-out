import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BARRIER_MISSIONS,BARRIER_TIERS} from '../src/barrier/barrier-career';
import {JOBS_INDEX} from '../src/ops-index/jobs-index';
const hash=(o:unknown)=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
describe('Generic stage-barrier wording',()=>{
 it('retains exact mission graph and Operations Manual IDs, actions, metadata and edges',()=>{
  expect(BARRIER_MISSIONS).toHaveLength(31);
  expect(hash(BARRIER_MISSIONS)).toBe('5e0f22360bad73bde69a113d19bbe9fe5bba3ae941ebd798483fa14c8644c00b');
  expect(hash(JOBS_INDEX.map(({title,description,...row})=>row))).toBe('fb817be4e208a25332d9c54e0cbccdfa1e96f7431e54bb02b0285817b5296002');
 });
 it('labels the final career stage and the manual correctly without changing identifiers',()=>{
  const tier=BARRIER_TIERS.find(t=>t.id===4)!;
  expect(tier.title).toBe('4 · Festival Stage Barriers');
  expect(tier.description).toContain('front-of-stage barrier');
  const ids=['barrier-working-site:main-stage','barrier-working-site:full-festival','barrier:mojo-2','barrier:mojo-3'];
  for(const id of ids){const row=JOBS_INDEX.find(r=>r.id===id)!;expect(row).toBeDefined();expect(row.title+' '+row.description).not.toMatch(/\bmojo\b/i);expect(row.description).toMatch(/stage barrier|front-of-stage barrier/);}
 });
 it('uses generic labels in the existing Home, Barrier Crew and working-site templates',()=>{
  const text=(p:string)=>readFileSync(p,'utf8');
  const menu=text('src/barrier/barrier-shift.ts'),work=text('src/barrier/working-site-shift.ts'),home=text('src/ui/app.ts');
  expect(menu).toContain('FINAL STAGE BARRIER SHIFT');
  expect(menu).toContain('final stage barrier challenge');
  expect(work).toContain('Main Stage · Final Stage Barrier Shift');
  expect(work).toContain('93 stage barrier sections returned');
  expect(work).toContain('Final front-of-stage barrier build');
  expect(home).toContain('Main Stage Full Barrier Build');expect(home).toContain('93 barriers and two forklifts');
  expect(menu+work+home).not.toMatch(/FINAL MOJO|Final Mojo|final Mojo|93 Mojo sections/);
 });
});
