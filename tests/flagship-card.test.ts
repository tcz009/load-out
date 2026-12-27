import {describe,expect,it} from 'vitest';
import {flagshipCardHtml} from '../src/ui/flagship-card';
describe('Home featured festival',()=>{
 it('offers the real guided action and valid resume/revisit copy from the same checkpoint values',()=>{
  const initial=flagshipCardHtml(0,45);
  expect(initial).toContain('data-action="open-flagship"');expect(initial).toContain('Start show build');
  const mid=flagshipCardHtml(17,45);expect(mid).toContain('Resume build');expect(mid).toContain('17 of 45');expect(mid).toContain('width:38%');
  expect(flagshipCardHtml(45,45)).toContain('Revisit show');
  expect(flagshipCardHtml(NaN,45)).toContain('Start show build');expect(flagshipCardHtml(1e6,45)).toContain('data-field-step="45"');
 });
});
import {newYearCardHtml,newYearSeason} from '../src/ui/flagship-card';
import {jobSections,WORKSHOP_GROUPS} from '../src/ui/workshop-menu';
describe('Home and Workshop order',()=>{
 it('puts the New Year job on Home for the season only',()=>{
  expect(newYearSeason(new Date(2026,11,31))).toBe(true);expect(newYearSeason(new Date(2027,0,6))).toBe(true);
  for(const d of [new Date(2026,11,19),new Date(2027,0,7),new Date(2027,5,1)])expect(newYearCardHtml(d)).toBe('');
  expect(newYearCardHtml(new Date(2026,11,31))).toContain('data-action="open-nye-riverside"');
 });
 it('shows every job once under its headings',()=>{
  for(const group of WORKSHOP_GROUPS){const shown=jobSections(group).flatMap(s=>s.jobs.map(j=>j.action));expect([...shown].sort()).toEqual(group.jobs.map(j=>j.action).sort());}
 });
});
