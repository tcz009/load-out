import type { AudioEngine } from '../../game/audio';

/**
 * The end of a job, whoever turns up and however they do it: they stop, they say their piece, they give a thumbs up and
 * they stay. Jim (jim-rolls-up.ts) and the crew (crew-turns-up.ts) go by the same beats.
 */
export type EndBeat = 'stopped' | 'talking' | 'thumbs up' | 'staying';
const BREATH = 0.35, LEAST = 0.8, MOST = 6, THUMB = 2.6;

/** What comes next, once `wait` seconds of this have gone by. Null while there is more of it to come. */
export function nextBeat(now: EndBeat, wait: number, talking: boolean): EndBeat | null {
  if (now === 'stopped') return wait > BREATH ? 'talking' : null;
  // With the voices off there is nothing to wait for but the words on the screen.
  if (now === 'talking') return (wait > LEAST && !talking) || wait > MOST ? 'thumbs up' : null;
  return now === 'thumbs up' && wait > THUMB ? 'staying' : null;
}

/** What a crew line needs: somewhere to say it (a job passes its own captions on) and a look at who has the floor. */
export interface Floor { say(line: string): boolean; state(): ReturnType<AudioEngine['getVoiceState']>; hush(): void }
export const floorOf = (audio: Pick<AudioEngine, 'getVoiceState' | 'stopVoice'>, voice: { react(events: readonly string[]): unknown }): Floor =>
  ({ say: (line) => !!voice.react([line]), state: () => audio.getVoiceState(), hush: () => audio.stopVoice() });

/** One recorded line of the crew's, said in the first gap Jim leaves. If there is no gap it is not said at all. */
export class EndLine {
  private taken = false;
  constructor(private readonly floor: Floor, readonly id: string) {}
  /** True once it is being said. */
  ask(): boolean {
    if (this.taken) return true;
    try { this.taken = this.floor.say(this.id); } catch { /* Chat must never break a job. */ }
    return this.taken;
  }
  /** Somebody else has the floor, so it is worth waiting. */
  get held(): boolean { return !this.taken && this.floor.state().busy; }
  get on(): boolean { if (!this.taken) return false; const v = this.floor.state(); return v.active && v.currentEvent === this.id; }
  stop(): void { if (this.on) this.floor.hush(); }
}
