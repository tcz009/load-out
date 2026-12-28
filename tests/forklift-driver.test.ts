import {describe,expect,it} from 'vitest';
import {type Leg} from '../src/barrier/pit-team-plan';
import {leg} from './forklift-driver-model';
// The hand driving checks are in three files only so that they run side by side.
describe('hand driving on a slow picture',()=>{
 // Every pace between: a driver that is fine at 60, 10 and 3 pictures a second once
 // stuck fast on GitHub at seven, with the forks 4 cm short of travel height.
 for(const keys of [false,true])for(const [name,frames] of [['quick',[1/60,.07]],['middling',[.11,.135,.17]],['slow',[.2,.29]]] as const)it('Pit Team legs with the '+(keys?'keys':'stick')+' at every '+name+' pace, inputs felt at once or a picture late',async()=>{
  for(const span of frames)for(const late of [0,1])for(const l of ['unload','collect','bring','load'] as Leg[]){const r=await leg(l,keys,span,late);expect(r.ok,[l,span,late,r.why].join(' ')).toBe(true);expect(r.backed.length,[l,span,late,...r.backed].join(' ')).toBeLessThan(keys?2:1);}
 },120000);
});
