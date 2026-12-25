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
