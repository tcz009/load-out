import {expect,test} from 'vitest';
import {TELE_CHALLENGES} from '../src/telehandler/job';
import {play} from './telehandler-play';
const show=(r:ReturnType<typeof play>)=>JSON.stringify({t:r.t,p:r.s.motion.pose,loads:r.s.loads,guide:r.s.guide(),note:r.s.message,log:r.log});
test.each(TELE_CHALLENGES)('$title can be driven from start to finish without a knock',c=>{
 const r=play(c.id,60);expect(r.s.phase,show(r)).toBe('complete');expect(r.log.filter(l=>l.includes('bump'))).toEqual([]);expect(r.s.rough).toBe(false);console.info(c.id,r.t.toFixed(1),'par',c.par);
});
test.each([['a slow phone, with keys',12,1,true],['a very slow picture, with keys',5,1,true],['slow reactions, with keys',20,8,true],['slower reactions, on the levers',20,12,false]] as const)('every shift can still be finished on %s',(_,fps,lag,keys)=>{
 for(const c of TELE_CHALLENGES){const r=play(c.id,fps,{keys,lag,limit:300});expect(r.s.phase,c.id+' '+show(r)).toBe('complete');}
});
test.each(TELE_CHALLENGES)('$title: stopping short of the yellow line is never a dead end',c=>{
 for(let early=0;early<=1.2;early+=.05){const r=play(c.id,30,{early,limit:300}),at=early.toFixed(2)+' '+show(r);expect(r.s.phase,at).toBe('complete');expect(r.stuck,at).toBeLessThan(.2);}
});
