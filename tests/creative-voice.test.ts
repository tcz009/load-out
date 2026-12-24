import {describe,expect,it,vi} from 'vitest';
import {CREATIVE_VOICE_PLAN,resolveCreativeVoice,requestCreativeVoice} from '../src/game/creative-voice';
describe('Creative Jim voice plan',()=>{
 it('only requests existing exact recordings; new scripts never receive alternate audio',()=>{
  const requestVoice=vi.fn().mockReturnValue({event:'tutorial.select',caption:'Tap the bit of kit you want, mate.'});
  const audio={hasVoiceCue:()=>true,requestVoice};
  const accepted=new Set<string>();
  const base={gate:'project:select',accepted,filmActive:false};
  const result=requestCreativeVoice(audio,{...base,hook:'gaffer.v3.blueprint.select'});
  expect(result.delivery?.event).toBe('tutorial.select');expect(accepted.has(base.gate)).toBe(true);
  expect(requestCreativeVoice(audio,{...base,hook:'gaffer.v3.blueprint.select'}).attempted).toBe(false);
  const missing=requestCreativeVoice(audio,{...base,gate:'project:drag',hook:'gaffer.v3.event.redo'});
  expect(missing.delivery).toBeNull();expect(missing.brief).toBe(CREATIVE_VOICE_PLAN['gaffer.v3.event.redo'].brief);
  expect(requestVoice).toHaveBeenCalledTimes(1);
  expect(resolveCreativeVoice('gaffer.v3.director.saved')).toEqual({brief:"Lovely little film, that. It's saved on this device.",event:'gaffer.v3.director.saved'});
 });
 it('preserves accepted-only gating when engine busy or off and suppresses film',()=>{
  const requestVoice=vi.fn().mockReturnValueOnce(null).mockReturnValueOnce({event:'tutorial.plan',caption:"Have a butcher's at the drawing first."});
  const audio={hasVoiceCue:()=>true,requestVoice};const accepted=new Set<string>();
  const base={gate:'project:room:plan',accepted,hook:'gaffer.v3.room.plan' as const};
  expect(requestCreativeVoice(audio,{...base,filmActive:true}).attempted).toBe(false);
  expect(requestCreativeVoice(audio,{...base,filmActive:false}).delivery).toBeNull();
  expect(accepted.size).toBe(0);
  const next=requestCreativeVoice(audio,{...base,filmActive:false});
  expect(next.delivery?.caption).toBe("Have a butcher's at the drawing first.");expect(next.brief).toBe(next.delivery?.caption);
  expect(accepted.has(base.gate)).toBe(true);expect(requestVoice).toHaveBeenCalledTimes(2);
 });
 it('does not consume a gate if the recording is missing',()=>{
  const requestVoice=vi.fn();const accepted=new Set<string>();
  expect(requestCreativeVoice({hasVoiceCue:()=>false,requestVoice},{accepted,gate:'x',hook:'gaffer.v3.blueprint.select',filmActive:false}).attempted).toBe(false);
  expect(accepted.size).toBe(0);expect(requestVoice).not.toHaveBeenCalled();
 });
});

it('every resolved audio ID and exact caption exists in the approved cue catalogs',async()=>{
 const base=(await import('../src/game/audio-data/cues.json')).default;
 const crew=(await import('../src/game/audio-data/crew-voice-cues.json')).default;
 const shift=(await import('../src/game/audio-data/shift-voice-cues.json')).default;
 const priority=(await import('../src/game/audio-data/priority-voice-cues.json')).default;
 expect(priority).toHaveLength(39);
 const ops=(await import('../src/game/audio-data/operations-voice-cues.json')).default;
 const cues=new Map([...base,...crew,...shift,...priority,...ops].map(c=>[c.event,c]));
 for(const row of Object.values(CREATIVE_VOICE_PLAN)){
  if(row.event!==null){expect(cues.get(row.event)?.caption).toBe(row.brief);}
 }
});

it('all priority Jim recordings are present and exact in the resolver',async()=>{
 const priority=(await import('../src/game/audio-data/priority-voice-cues.json')).default;
 const {existsSync}=await import('node:fs');
 expect(new Set(priority.map(c=>c.event)).size).toBe(39);
 for(const cue of priority){
  expect(resolveCreativeVoice(cue.event as keyof typeof CREATIVE_VOICE_PLAN)).toEqual({brief:cue.caption,event:cue.event});
  expect(cue.takes).toHaveLength(1);
  expect(cue.takes[0].seconds).toBeGreaterThan(2);
  expect(existsSync('public/audio/packs/gaffer/'+cue.takes[0].file)).toBe(true);
 }
});

it('uses the corrected exact crew-count line for both hire and release',()=>{
 expect(resolveCreativeVoice('gaffer.v3.blueprint.crew')).toEqual({brief:'Crew numbers changed, mate. Check your build time and costs.',event:'gaffer.v3.blueprint.crew'});
});

 it('successful show reveal preempts only the earlier instruction and remains one accepted cue per gate',()=>{
 const accepted=new Set<string>();const requestVoice=vi.fn((events:readonly string[],options?:{force?:boolean})=>options?.force?{event:events[0],caption:'If you build it, they will come.'}:null);
 const audio={hasVoiceCue:()=>true,requestVoice};const o={accepted,gate:'project:show',hook:'gaffer.v3.ops.event.build_it' as const,filmActive:false};
 expect(requestCreativeVoice(audio,o).delivery?.event).toBe(o.hook);
 expect(requestVoice).toHaveBeenCalledWith([o.hook],{force:true});expect(requestCreativeVoice(audio,o).attempted).toBe(false);expect(requestVoice).toHaveBeenCalledTimes(1);
 });
