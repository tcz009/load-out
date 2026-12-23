import {describe,expect,it} from 'vitest';
import {showCue,CrowdSpacing} from '../src/render/show-presentation';
describe('scenic show cue',()=>{
 it('enters late dusk on GO, ramps visibly to night and finishes fully powered',()=>{
  expect(showCue(0).dusk).toBeGreaterThan(.7);
  expect(showCue(.5).power).toBeGreaterThan(.3);
  expect(showCue(3)).toEqual({dusk:1,power:1,beam:1,audience:1,screen:1});
 });
 it('honours reduced motion by using a complete static cue',()=>expect(showCue(0,true)).toEqual(showCue(10,true)));
 it('keeps neighbouring people spaced even across cell boundaries',()=>{
  const c=new CrowdSpacing(.72);c.add(.72,.72);c.add(-2,-3);
  expect(c.near(.68,1.1,.65)).toBe(true);
  expect(c.near(-2.2,-3.1,.35)).toBe(true);
  expect(c.near(7,7,.65)).toBe(false);
 });
});
