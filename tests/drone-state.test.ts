import {describe,it,expect} from 'vitest';
import {initialDrone,eligible,moveCase,startShow,nextCue,strike,send,validDrone,CASES,CUES,contractFor,bayFor,visualCue,scoreDrone,loadDrone,loadActiveDrone,saveDrone,bestDrone,DRONE_KEY} from '../src/drone/drone-state';
function moveAll(s:ReturnType<typeof initialDrone>){for(const id of eligible(s))s=moveCase(s,id,id);return s;}
describe('Drone Show Crew fictional shift',()=>{
 it('accounts for all six cases, three ordered cues, strike and dispatch',()=>{
  let s=initialDrone();expect(startShow(s)).toBe(s);s=moveAll(s);expect(s.phase).toBe('sort');s=moveAll(s);expect(s.phase).toBe('brief');s=startShow(s);expect(s.phase).toBe('show');expect(strike(s)).toBe(s);
  for(let i=0;i<CUES.length;i++)s=nextCue(s,i);s=strike(s);expect(s.phase).toBe('strike');s=moveAll(s);expect(s.stock).toEqual(CASES.map(()=> 'packed'));s=send(s);expect(s).toMatchObject({phase:'complete',sent:true});expect(validDrone(s)).toBe(true);
 });
 it('rejects wrong bays and out of order cues without losing stock',()=>{let s=moveAll(initialDrone());const wrong=moveCase(s,0,1);expect(wrong.stock).toEqual(s.stock);expect(wrong.mistakes).toBe(1);s=startShow(moveAll(wrong));const early=nextCue(s,2);expect(early.cue).toBe(0);expect(early.mistakes).toBe(2);});
 it('rejects damaged saves and keeps valid in-progress states',()=>{const s=initialDrone();expect(validDrone(s)).toBe(true);expect(validDrone(moveCase(s,0,0))).toBe(true);expect(validDrone({...s,stock:['truck']})).toBe(false);expect(validDrone({...s,phase:'complete',sent:true})).toBe(false);expect(validDrone({...s,cue:6})).toBe(false);expect(validDrone({...s,phase:'bogus'})).toBe(false);});
});

describe('alternate entertainment contracts',()=>{
 for(const variant of ['festival','celebration'] as const)it(variant+' has a distinct allocation and complete cue sheet',()=>{
  let s=initialDrone(variant);s=moveAll(s);
  expect(bayFor(s,0)).not.toBe(0);const wrong=moveCase(s,0,0);expect(wrong.stock).toEqual(s.stock);s=wrong;
  for(const i of eligible(s))s=moveCase(s,i,bayFor(s,i));
  expect(s.phase).toBe('brief');s=startShow(s);const cues=contractFor(s).cues;
  expect(cues.length).toBe(variant==='festival'?4:5);
  s=nextCue(s,(cues[0]+1)%3);expect(s.cue).toBe(0);
  for(const cue of cues){s=nextCue(s,cue);expect(visualCue(s)).toBe(cue);expect(validDrone(s)).toBe(true);}
  expect(strike(s).phase).toBe('strike');s=send(moveAll(strike(s)));
  expect(s.phase).toBe('complete');expect(scoreDrone(s)).toBe(90);expect(validDrone(s)).toBe(true);
 });
 it('keeps original v1 saves and variant states independently',()=>{
  const storage=new Map<string,string>();const store={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)};
  const original=moveCase(initialDrone(),0,0);Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
  try{storage.set(DRONE_KEY,JSON.stringify(original));const festival=moveCase(initialDrone('festival'),2,2);saveDrone(festival);
  expect(loadDrone()).toEqual(original);expect(loadDrone('festival')).toEqual(festival);expect(loadActiveDrone()).toEqual(festival);
  saveDrone(original);expect(loadActiveDrone()).toEqual(original);expect(loadDrone('celebration')).toEqual(initialDrone('celebration'));expect(bestDrone('festival')).toBe(0);
  expect(validDrone({...festival,variant:'invalid'})).toBe(false);}finally{Reflect.deleteProperty(globalThis,'localStorage');}
 });
});
