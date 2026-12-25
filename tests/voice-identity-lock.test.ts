import {test,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const json=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
test('future Gaffer dialogue retains the exact original approved voice and model',()=>{const lock=json('docs/audio-packs/gaffer-voice-lock.json');const ref=json(lock.reference);expect(lock.voiceId).toBe(ref.voiceId);expect(lock.preferredRecordingModel).toBe(ref.model);expect(lock.displayVoice).toBe(ref.voice);const audio=readFileSync('src/game/audio.ts','utf8');expect(audio).toContain('takes: cue.takes.slice(0, 1)');expect(audio).toContain('this.startVoiceTextFallback(token)');expect(audio).not.toContain('resolveGafferFallbackClip(');expect(lock.newDialogue.status).toContain('no new speech generated');});
