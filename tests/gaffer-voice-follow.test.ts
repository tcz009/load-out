import { describe, expect, it } from 'vitest';
import { planSpeech, sampleSpeech, VoiceFollower } from '../src/render/gaffer-speech';

const LINE = 'Straps on. Lovely. Send it.';
const SECONDS = 2.93;
/** When he really speaks in the recorded line, measured from the take. */
const SPOKEN = [[0.1, 0.68], [1.25, 1.72], [2.14, 2.55]];
const spoken = (t: number) => SPOKEN.some(([a, b]) => t >= a && t < b);

function run(loud: (t: number) => number) {
  const plan = planSpeech(LINE, SECONDS);
  const follower = new VoiceFollower(plan);
  const frames: { t: number; at: number; word: number; pause: boolean; open: number }[] = [];
  for (let t = 0; t < SECONDS; t += 1 / 60) {
    const at = follower.follow(t, loud(t));
    const sample = sampleSpeech(plan, at);
    const segment = plan.segments[sample.segmentIndex];
    frames.push({ t, at, word: segment?.wordIndex ?? -1, pause: !segment || segment.kind === 'pause', open: sample.target.open });
  }
  return { plan, frames };
}

describe('the mouth follows the pauses in the recording', () => {
  const { frames } = run((t) => (spoken(t) ? 0.5 : 0));

  it('says every phrase while its sound plays', () => {
    const words = (a: number, b: number) => new Set(frames.filter((f) => f.t >= a && f.t < b && f.word >= 0).map((f) => f.word));
    expect([...words(0.1, 0.68)].sort()).toEqual([0, 1]);
    expect([...words(1.27, 1.72)]).toEqual([2]);
    expect([...words(2.16, 2.55)].sort()).toEqual([3, 4]);
  });

  it('rests the lips in the pauses, however long the caption guessed they were', () => {
    for (const f of frames.filter((x) => (x.t > 0.8 && x.t < 1.23) || (x.t > 1.84 && x.t < 2.12) || x.t > 2.7)) {
      expect(f.open, `at ${f.t.toFixed(2)}`).toBeLessThan(0.1);
    }
  });

  it('never runs backwards, and gets through the line without a pause to go by', () => {
    for (const { frames: all } of [{ frames }, run(() => 0.5)]) {
      for (let i = 1; i < all.length; i += 1) expect(all[i].at).toBeGreaterThanOrEqual(all[i - 1].at);
    }
    expect(Math.max(...run(() => 0.5).frames.map((f) => f.word))).toBe(4);
  });

  it('takes up the plain timing again after a jump in the recording', () => {
    const follower = new VoiceFollower(planSpeech(LINE, SECONDS));
    follower.follow(0.02, 0.5);
    expect(follower.follow(1.5, 0.5)).toBe(1.5);
    expect(follower.follow(0.2, 0.5)).toBe(0.2);
  });
});
