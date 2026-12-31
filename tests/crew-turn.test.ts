import {beforeEach,expect,it,vi} from 'vitest';
import {CREW_STEP,CrewTurn,crewPad} from '../src/plant/crew-turn';
import {LOGISTICS_JOBS,crewMove,crewNext,logisticsStep,newLogisticsState} from '../src/barrier/logistics-plan';
beforeEach(()=>{const m=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v)});});
const ran=(t:CrewTurn,seconds:number)=>{const steps:number[]=[];t.run(seconds,d=>{steps.push(d);});return {total:steps.reduce((a,b)=>a+b,0),most:Math.max(...steps)};};
it('counts the speed only while the crew have it, and never in a longer step',()=>{
 const t=new CrewTurn();t.press('crew-speed');t.press('crew-speed');expect(ran(t,.3).total).toBeCloseTo(.3,6);
 t.press('crew-whole');const quick=ran(t,.3);expect(quick.total).toBeCloseTo(.9,6);expect(quick.most).toBeLessThanOrEqual(CREW_STEP);
 t.off();expect(ran(t,.3).total).toBeCloseTo(.3,6);
});
it('drops back to normal speed in the very step the crew let go',()=>{
 const t=new CrewTurn();t.press('crew-speed');t.press('crew-speed');t.press('crew-whole');let done=0;t.run(.3,d=>{done+=d;if(done>=.3-1e-9)t.off();});
 expect(done).toBeCloseTo(.3+.2,6);
});
it('tells how much of the job went by, so bodies can keep up with it',()=>{
 const t=new CrewTurn();expect(t.run(.1,()=>{})).toBeCloseTo(.1,6);for(let i=0;i<3;i++)t.press('crew-speed');t.press('crew-whole');expect(t.run(.1,()=>{})).toBeCloseTo(.4,6);
});
it('hands one move back before the next one starts, and carries on for the whole job',()=>{
 const t=new CrewTurn();expect(t.press('crew-next')).toBe(true);expect(t.over('drive')).toBe(false);expect(t.over('drive')).toBe(false);expect(t.over('up')).toBe(true);expect(t.on).toBe(false);
 t.press('crew-next');expect(t.over('up')).toBe(false);expect(t.press('crew-next')).toBe(false);/* asking for the rest while they are on one move */expect(t.press('crew-whole')).toBe(false);expect(t.over('lamp')).toBe(false);expect(t.whole).toBe(true);
 expect(t.press('assist')).toBe(true);expect(t.on).toBe(false);expect(t.press('horn')).toBeNull();
});
it('takes the old single button off the pad',()=>expect(crewPad()).not.toContain('data-pt="assist"'));
it('takes every barrier carrier job from first to last with no mistake, one move at a time',()=>{
 for(const job of LOGISTICS_JOBS){let s=newLogisticsState(job),moves=1,was=crewMove(s);for(let i=0;i<900&&s.phase!=='complete';i++){const a=crewNext(job,s);expect(a,job.id+' in '+s.phase).toBeTruthy();const r=logisticsStep(job,s,a!);expect(r.issue,job.id+' '+a!.type).toBeUndefined();s=r.state;if(crewMove(s)!==was){was=crewMove(s);moves++;}}
  expect(s.phase,job.id).toBe('complete');expect(s.mistakes).toBe(0);/* carry and fix each piece, and the same coming down */expect(moves).toBeGreaterThanOrEqual(job.slots.length*4);}
});
it('goes round 1, 2, 3 and 4 times, and still never takes a longer step',()=>{
 const t=new CrewTurn();for(let i=0;i<3;i++)t.press('crew-speed');t.press('crew-whole');const four=ran(t,.3);expect(four.total).toBeCloseTo(1.2,6);expect(four.most).toBeLessThanOrEqual(CREW_STEP);
 t.press('crew-speed');expect(ran(t,.3).total).toBeCloseTo(.3,6);
});
