import {describe,it,expect} from 'vitest';
import {guestPosition,departingGuest,FESTIVAL_GUESTS,CROWD_CLEAR_SECS} from '../src/barrier/working-site-visuals';
describe('festival crowd visual choreography',()=>{
 it('keeps audience invisible before show time and fills the whole planned visual audience gradually',()=>{
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,0).visible).every(v=>!v)).toBe(true);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,2).visible).filter(Boolean).length).toBeLessThan(FESTIVAL_GUESTS);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,25).visible).every(Boolean)).toBe(true);
 });
 it('settles each actor into a distinct, bounded standing location',()=>{
  const positions=Array.from({length:FESTIVAL_GUESTS},(_,i)=>guestPosition(i,25));
  for(const p of positions){expect(p.x).toBeGreaterThan(-10);expect(p.x).toBeLessThan(10);expect(p.z).toBeGreaterThan(-12);expect(p.z).toBeLessThan(5);expect(p.walking).toBe(false);}
  for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)expect(Math.hypot(positions[i].x-positions[j].x,positions[i].z-positions[j].z)).toBeGreaterThan(.75);
 });
 it('holds the departing audience briefly then clears every admitted guest',()=>{
  expect(departingGuest(0,25,0).visible).toBe(true);
  expect(Array.from({length:FESTIVAL_GUESTS},(_,i)=>departingGuest(i,25,CROWD_CLEAR_SECS).visible).every(v=>!v)).toBe(true);
  expect(departingGuest(179,1,0).visible).toBe(false);
 });
 it('supports reduced motion without jumping the admission policy',()=>{
  expect(guestPosition(179,1,true).visible).toBe(false);
  expect(guestPosition(0,2,true).walking).toBe(false);
  expect(guestPosition(0,2,true).y).toBe(0);
 });
});
