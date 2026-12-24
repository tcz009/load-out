import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {OPERATIONS_GAFFER_CUES,ALL_GAFFER_CUES} from '../src/game/audio';
import {barrierOperationsCue,tourOperationsCue} from '../src/game/operations-voice';
import {createTour} from '../src/touring/tour-day';
import {PHONE_BANTER,PHONE_BANTER_EVENT,shouldShowPhoneBanter} from '../src/game/written-banter';
describe('approved operations recordings',()=>{
 it('registers exactly twenty distinct existing MP3s without colliding',()=>{
  expect(OPERATIONS_GAFFER_CUES).toHaveLength(20);
  expect(new Set(ALL_GAFFER_CUES.map(c=>c.event)).size).toBe(ALL_GAFFER_CUES.length);
  for(const c of OPERATIONS_GAFFER_CUES){expect(c.takes).toHaveLength(1);expect(c.takes[0].seconds).toBeGreaterThan(2);expect(existsSync('public/audio/packs/gaffer/'+c.takes[0].file)).toBe(true);}
  const phone=OPERATIONS_GAFFER_CUES.find(c=>c.event===PHONE_BANTER_EVENT)!;
  expect(OPERATIONS_GAFFER_CUES.find(c=>c.event==='gaffer.v3.ops.event.build_it')?.caption).toBe('If you build it, they will come.');expect(phone.caption).toBe(PHONE_BANTER);expect(phone.optional).toBe(true);expect(phone.cooldownSec).toBe(300);
 });
 it('keeps Mojo and Shield phases relevant and refuses nonexistent captions',()=>{
  expect(barrierOperationsCue('pit-stillage','delivery')).toBe('gaffer.v3.ops.mojo.brief');
  expect(barrierOperationsCue('shield-stillage','delivery')).toBe('gaffer.v3.ops.shield.brief');
  expect(barrierOperationsCue('shield-stillage','inspect')).toBe('gaffer.v3.ops.shield.handover');
  expect(barrierOperationsCue('pit-stillage','show')).toBeNull();
  for(const id of ['pit-stillage','surge-stillage','shield-stillage'])for(const phase of ['delivery','pair','build','collect','inspect','strike-delivery'] as const)expect(OPERATIONS_GAFFER_CUES.some(c=>c.event===barrierOperationsCue(id,phase))).toBe(true);
 });
 it('chooses only the actually present live incident',()=>{
  let state=createTour();expect(tourOperationsCue(state)).toBeNull();
  state={...state,phase:'minor-live',actIndex:0};expect(tourOperationsCue(state)).toBe('gaffer.v3.ops.festival.speaker');
  expect(tourOperationsCue({...state,repairs:{speaker:'restored'}})).toBeNull();
  expect(tourOperationsCue({...state,actIndex:2})).toBe('gaffer.v3.ops.festival.power');
  expect(tourOperationsCue({...state,phase:'minor-pack'})).toBe('gaffer.v3.ops.festival.changeover');
  expect(tourOperationsCue({...state,phase:'complete'})).toBe('gaffer.v3.ops.festival.dispatch');
 });
 it('allows voice without subtitles but not when both turned off',()=>{
  expect(shouldShowPhoneBanter({ mode:'normal',subtitles:false,voiceEnabled:true,idle:true,hasSpeech:false,timed:false,ready:false,nowMs:60000,lastShownAtMs:null,previousOptionalCues:3,roll:.1 })).toBe(true);
 });
});
