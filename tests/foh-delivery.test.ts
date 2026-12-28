import {expect,test} from 'vitest';
import {FOH_SCENARIO,TELE_CHALLENGES,readTeleProgress,socket} from '../src/telehandler/job';
import {play} from './telehandler-play';
test('FOH: two separate desk cases go upstairs, and the machine is back in its bay after each',()=>{
 expect(TELE_CHALLENGES).toContain(FOH_SCENARIO);const {s,log}=play(FOH_SCENARIO.id,60),phases=log.filter(l=>l.includes(' phase ')).map(l=>l.split(' ')[2]);
 expect(phases).toEqual(['carry','retract','return','collect','carry','retract','return','complete']);expect(s.delivered).toBe(2);expect(s.parked).toBe(true);
 for(const l of s.loads){expect(l.y).toBe(FOH_SCENARIO.targetTop);expect(l.kept).toBe(true);}
 // Moved off the receiving bay to its own pad, so the second has room.
 expect(s.loads[0].x).toBeCloseTo(-2,1);expect(Math.abs(s.loads[1].x+.16)).toBeLessThan(.4);
});
test('progress saved by earlier versions still reads, and the fork point other jobs use has not moved',()=>{
 const data={TH001:{best:30,completions:2},TH005:{best:110,completions:1},invalid:{best:0,completions:3}};
 expect(readTeleProgress({getItem:()=>JSON.stringify(data)})).toEqual({TH001:data.TH001,TH005:data.TH005});
 const s=socket({z:0,lift:0,extension:0});expect(s.z).toBeCloseTo(3);expect(s.y).toBeCloseTo(.255);expect(socket({z:0,lift:0,extension:1}).z).toBeCloseTo(7.652);
});
