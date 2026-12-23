import {describe,it,expect} from 'vitest';
import {initialPontoon,unload,place,start,strike,pack,send,valid,N} from '../src/pontoon/pontoon-state';
const unloaded=()=>unload(unload(unload(initialPontoon())));
const built=()=>{let s=unloaded();for(let i=0;i<N;i++)s=place(s,i);return s;};
describe('Pontoon Crew',()=>{
 it('tracks three batches, every module and fitting, show and exact return',()=>{
  let s=initialPontoon();expect(start(s)).toBe(s);
  for(let i=0;i<3;i++){s=unload(s);expect(valid(s)).toBe(true);}
  expect(s.phase).toBe('platform');for(let i=0;i<N;i++){s=place(s,i);expect(valid(s)).toBe(true);}
  expect(s.phase).toBe('ready');s=strike(start(s));for(let i=N-1;i>=0;i--){s=pack(s,i);expect(valid(s)).toBe(true);}
  expect(s.phase).toBe('dispatch');s=send(s);expect(s.sent).toBe(true);expect(valid(s)).toBe(true);
 });
 it('rejects disconnected placement, out-of-order dressing and early recovery',()=>{
  const s=unloaded();expect(place(s,2).mistakes).toBe(1);expect(place(s,2).stock).toEqual(s.stock);
  let p=s;for(let i=0;i<6;i++)p=place(p,i);expect(place(p,9).mistakes).toBe(1);
  const t=strike(start(built()));expect(pack(t,0).stock).toEqual(t.stock);
  let r=t;for(let i=N-1;i>=6;i--)r=pack(r,i);r=pack(r,0);expect(pack(r,3).mistakes).toBe(1);
 });
 it('rejects invalid saves and premature dispatch',()=>{const s=initialPontoon();expect(send(s)).toBe(s);expect(valid({...s,phase:'complete',sent:true})).toBe(false);expect(valid({...s,stock:['shore']})).toBe(false);expect(valid({...unloaded(),stock:['shore','shore','built',...Array(8).fill('shore')]})).toBe(false);});
});
