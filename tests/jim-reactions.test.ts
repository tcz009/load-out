import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {JimReactions,pitImpactKind,frenzyImpactKind,eligibleTommyIdle,telehandlerUnsafeAttempt,TOMMY_IDLE_CUE,TOMMY_PLANT_PRAISE} from '../src/game/jim-reactions';
import {REACTION_GAFFER_CUES, ALL_GAFFER_CUES,type VoiceDelivery} from '../src/game/audio';
import {createGafferDirector} from '../src/game/audio-director';
import approved from '../docs/review/jim-reactive-recordings-20261225.json';
import easter from '../docs/review/jim-tommy-easter-eggs-20261226.json';
const accept = vi.fn((events:readonly string[])=>({event:events[0]} as VoiceDelivery));
describe('approved Jim reactions',()=>{
 it('registers all 15 exact approved originals with unique IDs, caption, duration and hash',()=>{
  expect(REACTION_GAFFER_CUES).toHaveLength(15);
  expect(new Set(ALL_GAFFER_CUES.map(c=>c.event)).size).toBe(ALL_GAFFER_CUES.length);
  for(const q of REACTION_GAFFER_CUES){const m=[...approved.takes,...easter.takes].find(v=>v.event===q.event)!;expect(q.caption).toBe(m.caption);expect(q.optional).toBe(true);expect(q.takes).toHaveLength(1);expect(q.takes[0].seconds).toBe(m.durationSec);expect(createHash('sha256').update(readFileSync('public/audio/packs/gaffer/'+q.takes[0].file)).digest('hex')).toBe(m.sha256Mastered);}
 });
 it('rare Tommy optional gates require a safe idle or genuine clean completion, never pause, active load, timed pressure or unavailable work',()=>{
  const r=new JimReactions(),safe={idleSeconds:35,safe:true,workAvailable:true,paused:false,timed:false};
  for(const c of [{...safe,idleSeconds:34},{...safe,safe:false},{...safe,workAvailable:false},{...safe,paused:true},{...safe,timed:true}]){expect(eligibleTommyIdle(c)).toBe(false);expect(r.easterIdle(c,40,accept)).toBeNull();}
  expect(r.easterIdle(safe,40,accept)?.event).toBe(TOMMY_IDLE_CUE);expect(r.easterIdle(safe,80,accept)).toBeNull();
  expect(r.plantPraise(false,80,accept)).toBeNull();expect(r.plantPraise(true,41,accept)).toBeNull();
  expect(r.plantPraise(true,80,accept)?.event).toBe(TOMMY_PLANT_PRAISE);expect(r.plantPraise(true,120,accept)).toBeNull();
  expect(telehandlerUnsafeAttempt('Keep the chassis clear of the barrier. Use the boom to reach over.')).toBe(true);
  expect(telehandlerUnsafeAttempt('At the yellow stop line. Raise the boom to reach over.')).toBe(false);
  const priority=createGafferDirector(ALL_GAFFER_CUES,()=>0);expect(priority.choose([TOMMY_PLANT_PRAISE,'telehandler.return'],0,'normal')?.event).toBe('telehandler.return');expect(priority.choose([TOMMY_IDLE_CUE,'shift.straps'],30,'normal')?.event).toBe('shift.straps');
  const d=createGafferDirector(ALL_GAFFER_CUES,()=>0);expect(d.choose([TOMMY_IDLE_CUE],0,'quiet')).toBeNull();expect(d.choose([TOMMY_IDLE_CUE],0,'off')).toBeNull();expect(d.choose([TOMMY_IDLE_CUE],0,'normal')?.event).toBe(TOMMY_IDLE_CUE);expect(d.choose([TOMMY_IDLE_CUE],500,'normal')).toBeNull();expect(d.choose([TOMMY_PLANT_PRAISE],500,'normal')?.event).toBe(TOMMY_PLANT_PRAISE);expect(d.choose([TOMMY_IDLE_CUE],601,'normal')?.event).toBe(TOMMY_IDLE_CUE);
 });
 it('refuses safety jokes and routes actual collision classes only',()=>{
  for(const id of ['person','tail-busy','tail-lift','stillage-edge',''])expect(pitImpactKind(id)).toBeNull();
  expect(pitImpactKind('truck-chassis')).toBe('lorry');expect(pitImpactKind('fence-3')).toBe('fence');expect(pitImpactKind('bollard-2')).toBe('bollard');expect(pitImpactKind('stage')).toBe('equipment');expect(frenzyImpactKind(true,null)).toBe('lorry');expect(frenzyImpactKind(true,{typeId:'case-flight',label:'Flight case'})).toBe('case');expect(frenzyImpactKind(false,{typeId:'pallet',label:'Pallet'})).toBe('pallet');
 });
 it('ignores repeated continuous contact, waits for distinct contact and never repeats delivered line in shift',()=>{
  accept.mockClear();const r=new JimReactions();expect(r.impact('fence',0,accept)?.event).toBe('gaffer.reaction.fence');for(let t=.1;t<25;t+=.1)expect(r.impact('fence',t,accept)).toBeNull();expect(accept).toHaveBeenCalledTimes(1);
  expect(r.impact('fence',27,accept)?.event).toBe('gaffer.reaction.sort_it');expect(r.impact('lorry',40,accept)?.event).toBe('gaffer.reaction.third_bump');expect(r.impact('lorry',53,accept)?.event).toBe('gaffer.reaction.lorry');
  expect(r.impact('lorry',54,accept)).toBeNull();expect(r.impact('lorry',66,accept)?.event).toBe('gaffer.reaction.forklift_not_bumper');
  expect(r.recovered(80,accept)?.event).toBe('gaffer.reaction.recover');expect(r.recovered(94,accept)).toBeNull();r.reset();expect(r.impact('fence',0,accept)?.event).toBe('gaffer.reaction.fence');
 });
 it('does not queue an unavailable reaction, saves line only after real delivery, leaves quiet to director',()=>{
  const r=new JimReactions(),refused=vi.fn(()=>null);expect(r.impact('lorry',0,refused)).toBeNull();expect(refused).toHaveBeenCalledTimes(1);expect(r.impact('lorry',.2,accept)).toBeNull();expect(r.impact('lorry',3,accept)?.event).toBe('gaffer.reaction.lorry');
  const d=createGafferDirector(ALL_GAFFER_CUES,()=>0);expect(d.choose(['gaffer.reaction.watch_kit'],0,'quiet')).toBeNull();expect(d.choose(['gaffer.reaction.watch_kit'],0,'off')).toBeNull();expect(d.choose(['gaffer.reaction.watch_kit'],0,'normal')?.event).toBe('gaffer.reaction.watch_kit');expect(d.choose(['gaffer.reaction.lorry'],13,'normal')).toBeNull();expect(d.choose(['gaffer.reaction.lorry'],41,'normal')?.event).toBe('gaffer.reaction.lorry');
 });
});
