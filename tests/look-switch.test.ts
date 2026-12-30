import {describe,expect,it} from 'vitest';
import {LOOK_STEPS,lookSteps} from '../src/render/day-look/look-switch';
describe('the light trial switches',()=>{
 it('is off unless it is asked for',()=>{for(const q of ['','?look=','?look=off','?looks=on','?look=nonsense'])expect(lookSteps(q)).toEqual([]);});
 it('turns on the lot, or just the steps named, always in the same order',()=>{expect(lookSteps('?look=on')).toEqual([...LOOK_STEPS]);expect(lookSteps('?a=1&look=grade,sky')).toEqual(['sky','grade']);});
});
