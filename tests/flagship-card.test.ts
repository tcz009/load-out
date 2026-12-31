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
import {groupJobs,jobNote,LED_JOBS,WORKSHOP_GROUPS} from '../src/ui/workshop-menu';
import {onSiteToday} from '../src/ui/on-site-today';
describe('Home and Jobs order',()=>{
 it('puts the New Year job on Home for the season only',()=>{
  expect(newYearSeason(new Date(2026,11,31))).toBe(true);expect(newYearSeason(new Date(2027,0,6))).toBe(true);
  for(const d of [new Date(2026,11,19),new Date(2027,0,7),new Date(2027,5,1)])expect(newYearCardHtml(d)).toBe('');
  expect(newYearCardHtml(new Date(2026,11,31))).toContain('data-action="open-nye-riverside"');
 });
 it('shows every job once, each with a line that fits its card',()=>{
  const shown=WORKSHOP_GROUPS.flatMap(groupJobs),every=[...WORKSHOP_GROUPS.flatMap(g=>g.jobs),...LED_JOBS];
  expect(shown.map(j=>j.action).sort()).toEqual(every.map(j=>j.action).sort());expect(new Set(shown.map(j=>j.action)).size).toBe(shown.length);
  for(const j of shown)expect(jobNote(j).length,j.action).toBeLessThanOrEqual(50);
 });
 it('puts three different trades on Home each day, by hand jobs only, and turns over at midnight',()=>{
  const trade=(action:string)=>WORKSHOP_GROUPS.find(g=>g.jobs.some(j=>j.action===action))?.id,seen=new Set<string>();
  for(let d=1;d<=8;d++){
   const today=onSiteToday(new Date(2027,0,d,0,1));expect(onSiteToday(new Date(2027,0,d,23,59))).toEqual(today);expect(onSiteToday(new Date(2027,0,d+1,0,1))).not.toEqual(today);
   expect(new Set(today.map(trade)).size,today.join()).toBe(3);expect(today.every(a=>trade(a))).toBe(true);today.forEach(a=>seen.add(a));
  }
  expect(seen.size).toBe(12);expect(seen.has('open-fizzy-pop-run')).toBe(false);
 });
});
