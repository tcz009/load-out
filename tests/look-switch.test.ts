import {describe,expect,it} from 'vitest';
import {LOOK_STEPS,lookSteps} from '../src/render/day-look/look-switch';
describe('the switches for the look',()=>{
 it('is all on unless it is told otherwise',()=>{for(const q of ['','?look=','?look=on','?looks=off'])expect(lookSteps(q)).toEqual([...LOOK_STEPS]);});
 it('can be turned off, or down to just the steps named, always in the same order',()=>{for(const q of ['?look=off','?look=nonsense'])expect(lookSteps(q)).toEqual([]);expect(lookSteps('?a=1&look=grade,sky')).toEqual(['sky','grade']);});
});
