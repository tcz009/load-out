import {describe,expect,it} from 'vitest';
import {DIESEL,GAS} from '../src/site-service/forklift-pair';
import {plant} from './forklift-driver-model';
// The hand driving checks are in three files only so that they run side by side.
describe('hand driving on a slow picture',()=>{
 for(const k of [GAS,DIESEL] as const)it('Plant Drop keys with the '+k+': down the ramps, fetch, deliver, home, and back up on to the deck, at any pace',async()=>{
  for(const span of [1/60,.06,.14,.2,.3])for(const late of [0,1])for(const way of ['off','work','on'] as const){const r=await plant(k,way,span,late);expect(r.ok,[way,span,late,r.why].join(' ')).toBe(true);}
 },120000);
});
