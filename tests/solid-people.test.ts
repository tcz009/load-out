import {expect,it,vi} from 'vitest';
import {play} from './solid/run';
import {JOBS} from './solid/jobs';
vi.mock('three',async load=>({...await load<object>(),WebGLRenderer:class{constructor(o?:object){return new ((globalThis as any).__noRenderer)(o);}},PMREMGenerator:class{constructor(){return new ((globalThis as any).__noReflections)();}}}));
/** Whole shifts played from start to finish. Nobody's drawn body may be inside
 * anything drawn solid, or inside another person, at any look. A job joins this
 * list as soon as it is clean; allowed contact is written beside the job, with why. */
const CLEAN=['main-stage','pit-team','red-can','signal-round','sort-cage','yellow-folding','lamp-focus'];
for(const name of CLEAN)it(name+': nobody walks through anything',async()=>{
 const r=await play(JOBS.find(j=>j.name===name)!);if(r.error)throw r.error;
 expect(r.done,'the shift finishes').toBe(true);expect(r.check.people.size).toBeGreaterThan(0);expect(r.check.lines()).toEqual([]);
},600000);
