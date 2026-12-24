import {describe, expect, it} from 'vitest';
import {PHONE_BANTER, PHONE_BANTER_COOLDOWN_MS, shouldShowPhoneBanter, type WrittenBanterContext} from '../src/game/written-banter';

const base: WrittenBanterContext = {mode:'normal', subtitles:true, idle:true, hasSpeech:false, timed:false, ready:false, nowMs:60_000,lastShownAtMs:null,previousOptionalCues:3,roll:.1};
describe('Jim written phone joke',()=>{
  it('uses a rare optional slot',()=>{
    expect(PHONE_BANTER).toContain('Don’t let me catch you with your phone out!');
    expect(shouldShowPhoneBanter(base)).toBe(true);
    expect(shouldShowPhoneBanter({...base,roll:.2})).toBe(false);
    expect(shouldShowPhoneBanter({...base,mode:'chatty',roll:.2})).toBe(true);
  });
  it('never interrupts speech, active movement, urgent work or other guidance',()=>{
    for(const patch of [{mode:'off'},{mode:'quiet'},{subtitles:false},{idle:false},{hasSpeech:true},{timed:true},{ready:true},{previousOptionalCues:2}] as Partial<WrittenBanterContext>[])
      expect(shouldShowPhoneBanter({...base,...patch})).toBe(false);
  });
  it('cannot repeat for five minutes even across shifts',()=>{
    expect(shouldShowPhoneBanter({...base,lastShownAtMs:base.nowMs-1})).toBe(false);
    expect(shouldShowPhoneBanter({...base,nowMs:base.nowMs+PHONE_BANTER_COOLDOWN_MS,lastShownAtMs:base.nowMs})).toBe(true);
  });
});
