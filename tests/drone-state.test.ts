import {describe,it,expect} from 'vitest';
import {initialDrone,eligible,moveCase,startShow,nextCue,strike,send,validDrone,CASES,CUES} from '../src/drone/drone-state';
function moveAll(s:ReturnType<typeof initialDrone>){for(const id of eligible(s))s=moveCase(s,id,id);return s;}
describe('Drone Show Crew fictional shift',()=>{
 it('accounts for all six cases, three ordered cues, strike and dispatch',()=>{
  let s=initialDrone();expect(startShow(s)).toBe(s);s=moveAll(s);expect(s.phase).toBe('sort');s=moveAll(s);expect(s.phase).toBe('brief');s=startShow(s);expect(s.phase).toBe('show');expect(strike(s)).toBe(s);
  for(let i=0;i<CUES.length;i++)s=nextCue(s,i);s=strike(s);expect(s.phase).toBe('strike');s=moveAll(s);expect(s.stock).toEqual(CASES.map(()=> 'packed'));s=send(s);expect(s).toMatchObject({phase:'complete',sent:true});expect(validDrone(s)).toBe(true);
 });
 it('rejects wrong bays and out of order cues without losing stock',()=>{let s=moveAll(initialDrone());const wrong=moveCase(s,0,1);expect(wrong.stock).toEqual(s.stock);expect(wrong.mistakes).toBe(1);s=startShow(moveAll(wrong));const early=nextCue(s,2);expect(early.cue).toBe(0);expect(early.mistakes).toBe(2);});
 it('rejects damaged saves and keeps valid in-progress states',()=>{const s=initialDrone();expect(validDrone(s)).toBe(true);expect(validDrone(moveCase(s,0,0))).toBe(true);expect(validDrone({...s,stock:['truck']})).toBe(false);expect(validDrone({...s,phase:'complete',sent:true})).toBe(false);expect(validDrone({...s,cue:6})).toBe(false);expect(validDrone({...s,phase:'bogus'})).toBe(false);});
});
