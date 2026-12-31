import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import type {CableJob} from '../src/cable/cable-job';
import {CREW_STEP} from '../src/plant/crew-turn';
import {cableOut,leanOn,look,parked} from './cable-measure';
/** Two people and four ramps between the pallet and the row. A ramp in the arms
 * is never through the other person or their ramp, whoever has the job. */
/** The crew on their own, stepped just as the screen steps them at each speed. */
function crew(j:CableJob,pace:number,l=look(j)){const a=new CableAssist(),frame=1/60;const t0=j.s.time;let lost=false;for(let f=0;f<300*60/pace&&j.s.phase!=='result';f++){let left=frame;while(left>1e-4){const d=Math.min(CREW_STEP,left*pace),o=a.next(d,j);lost||=o.lost;if(o.press)j.press();j.step(d,o.input);l.at(d);j.events=[];left-=d/pace;}}return {...l.r,took:j.s.time-t0,lost,done:j.s.phase==='result'};}
/** On top of that, where the job is half the length: the cable stays where it is at each of the four ramps until both hands have got down to it. */
const HANDS=.8;
/** And with the ramps first from the stage: they reach down for the end of the cable and lay it down again. Until then it jumped to the shoulder by itself, and off it. */
const END=.7;
/** Seconds the job took before anybody kept clear of anybody: the most it may slow down is a tenth. It was a twentieth while people got down to a ramp and up again in a fifth of a second: at the pace of a person that is a second more for each ramp and each lid. */
const BEFORE:Record<string,number>={stageramps:78.9,stagecable:41,fohramps:95,fohcable:46.7};
describe('Cable Crew: nobody walks through a ramp in somebody\'s arms',()=>{
 for(const from of ['stage','foh'] as const)for(const first of ['ramps','cable'] as const)for(const pace of [1,2,3,4])it('the crew from '+from+', '+first+' first, at '+pace+'x',()=>{const j=parked(from);if(first==='cable')cableOut(j);const r=crew(j,pace);
  expect(r.done).toBe(true);expect(r.lost).toBe(false);expect(r.near,'a ramp to the other person').toBeGreaterThan(.15);expect(r.ramps,'ramp to ramp').toBeGreaterThan(.15);expect(r.wait,'standing about').toBeLessThan(4);expect(r.back,'walking backwards').toBeLessThan(.3);expect(r.took).toBeLessThan(BEFORE[from+first]*1.1+(first==='cable'?4*HANDS:from==='stage'?END:0));},60000);
 // The player goes where they like: straight at the other one, with a ramp and without.
 for(let seed=1;seed<=20;seed++)for(const load of [true,false])it('the player walks straight at the other one, '+(load?'with a ramp':'hands free')+', '+seed,()=>{const {j,l,hits}=leanOn(seed,load);
  expect(hits).toBeGreaterThan(200);const near={...l.r},r=crew(j,1);expect(near.near).toBeGreaterThan(.15);expect(near.ramps).toBeGreaterThan(.15);expect(near.sback,'the other one going backwards').toBeLessThan(.3);/* Lean on somebody without a break and they can only stand there until there is room. */expect(near.alone,'the other one stuck').toBeLessThan(2.5);expect(r.done,'finishes once they let go').toBe(true);expect(r.near).toBeGreaterThan(.15);},60000);
});
