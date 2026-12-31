import {describe,expect,it} from 'vitest';
import {MatAssist} from '../src/flooring/mat-assist';
import {MatJob,freshSave} from '../src/flooring/mat-job';
import {Clash} from './mat-bodies';
/** Rule 2 over the whole job: no mat, arm or body inside anybody else. Before the crew
 * gave way to one another this came to 16.4 seconds, .30 m at the deepest. */
describe('three people laying off one pallet',()=>{
 it('never puts anybody, or a mat, through anybody',()=>{
  const DT=1/40,j=new MatJob({...freshSave(),phase:'work' as const}),crew=new MatAssist(),clash=new Clash();
  while(j.s.phase==='work'&&j.s.time<600){const o=crew.next(DT,j);if(o.press)j.press();j.step(DT,o.input);clash.at(DT,j);}
  expect(j.s.phase,'nobody left waiting for somebody').toBe('result');expect(clash.total,JSON.stringify(clash.secs)).toBeLessThan(.1);
 },60000);
});
