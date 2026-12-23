import {describe,it,expect} from 'vitest';
import {Color} from 'three';
import {eyeShowColour} from '../src/nye/nye-finale';
describe('NYE scenic lighting',()=>{
 it('lights all 32 indexed pods with finite, non-black deterministic colours',()=>{
  for(const t of [0,.5,2,5.45,8,11.9,12,60]){
   const colors=Array.from({length:32},(_,i)=>eyeShowColour(t,i/32,new Color()));
   expect(colors.every(c=>[c.r,c.g,c.b].every(Number.isFinite)&&Math.max(c.r,c.g,c.b)>.2)).toBe(true);
   expect(colors.map(c=>c.getHex())).toEqual(Array.from({length:32},(_,i)=>eyeShowColour(t,i/32,new Color()).getHex()));
  }
 });
 it('varies the colour palette after the golden reveal',()=>{
  const start=eyeShowColour(.5,.2,new Color()).getHex(),second=eyeShowColour(5,.2,new Color()).getHex();
  expect(start).not.toBe(second);
  expect(new Set(Array.from({length:32},(_,i)=>eyeShowColour(5,i/32,new Color()).getHex())).size).toBeGreaterThan(12);
 });
});
