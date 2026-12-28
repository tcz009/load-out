import {expect,test} from 'vitest';
import {TELE_CHALLENGES} from '../src/telehandler/job';
import {play} from './telehandler-play';
test.each(TELE_CHALLENGES)('$title can be driven from start to finish without a knock',c=>{
 const {s,t,log}=play(c.id,60);const p=s.motion.pose;
 expect(s.phase,JSON.stringify({t,p,guide:s.guide(),note:s.message,log},null,1)).toBe('complete');expect(log.filter(l=>l.includes('bump'))).toEqual([]);expect(s.rough).toBe(false);console.info(c.id,t.toFixed(1),c.par);
});
