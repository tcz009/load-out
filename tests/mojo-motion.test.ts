import {describe,it,expect} from 'vitest';
import {crewBeat,crowdReleased} from '../src/barrier/mojo-motion';
import {LOGISTICS_JOBS,newLogisticsState,type LogisticsState} from '../src/barrier/logistics-plan';
const job=LOGISTICS_JOBS.find(j=>j.id==='festival-drawing-pit')!;
describe('Mojo game choreography',()=>{
 it('approaches, lifts, carries, sets down and unfolds a section without moving it prematurely',()=>{expect(crewBeat(.1,false,true).travel).toBe(0);expect(crewBeat(.33,false,true).lift).toBeGreaterThan(0);expect(crewBeat(.5,false,true).travel).toBeGreaterThan(0);expect(crewBeat(.5,false,true).open).toBe(0);expect(crewBeat(.8,false,true).open).toBeGreaterThan(0);expect(crewBeat(1,false,true)).toMatchObject({travel:1,lift:0,open:1,retreat:1,grip:false})});
 it('folds first on strike, with gates remaining upright',()=>{expect(crewBeat(.2,true,true).open).toBeLessThan(1);expect(crewBeat(.35,true,true)).toMatchObject({travel:0,open:0});expect(crewBeat(.5,true,false).open).toBe(1)});
 it('never releases public before all pieces and hardware are complete and handover accepted',()=>{const ids=job.slots.map(s=>s.id),complete:LogisticsState={...newLogisticsState(job),phase:'show',crew:true,handover:true,placed:ids,installed:ids,bolts:0};expect(crowdReleased(job,complete,false)).toBe(true);for(const phase of ['survey','delivery','pair','build','inspect','strike'] as const)expect(crowdReleased(job,{...complete,phase},false)).toBe(false);expect(crowdReleased(job,{...complete,installed:ids.slice(1)},false)).toBe(false);expect(crowdReleased(job,{...complete,handover:false},false)).toBe(false);expect(crowdReleased(job,{...complete,bolts:1},false)).toBe(false);expect(crowdReleased(job,complete,true)).toBe(false)});
});
