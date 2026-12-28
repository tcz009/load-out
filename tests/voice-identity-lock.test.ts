import {test,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const json=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
test('future Gaffer dialogue retains the exact original approved voice and model',()=>{const lock=json('docs/audio-packs/gaffer-voice-lock.json');const ref=json(lock.reference);expect(lock.voiceId).toBe(ref.voiceId);expect(lock.preferredRecordingModel).toBe(ref.model);expect(lock.displayVoice).toBe(ref.voice);const audio=readFileSync('src/game/audio.ts','utf8');expect(audio).toContain('takes: cue.takes.slice(0, 1)');expect(audio).toContain('this.startVoiceTextFallback(token)');expect(audio).not.toContain('resolveGafferFallbackClip(');expect(lock.newDialogue.status).toContain('no new speech generated');});

test('every registered active Jim group uses original v4 and the twenty replaced masters are tracked',()=>{
 const lock=json('docs/audio-packs/gaffer-voice-lock.json');
 for(const [group,file] of Object.entries({original:'cues',crew:'crew-voice-cues',shift:'shift-voice-cues',priority:'priority-voice-cues',operations:'operations-voice-cues',pyro:'pyro-voice-cues'})){
   const cues=json('src/game/audio-data/'+file+'.json');
   expect(lock.activeGroups[group]).toEqual({events:cues.length,model:lock.preferredRecordingModel});
 }
 const audit=json('docs/review/jim-v4-consistency-20261225.json');
 expect(audit.model).toBe(lock.preferredRecordingModel);
 expect(audit.replacementCues).toHaveLength(20);
 expect(new Set(audit.replacementCues.map((cue:any)=>cue.event)).size).toBe(20);
 expect(audit.existingLevelMaster).toHaveLength(106);
 expect(audit.existingLevelMaster.filter((cue:any)=>cue.changed)).toHaveLength(105);
 expect(audit.referenceGroup.unchanged).toBe(true);
});
