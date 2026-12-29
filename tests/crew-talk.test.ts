import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { planSpeech } from '../src/render/gaffer-speech';
import type { CrewSkin } from '../src/render/crew-skin';
import { CrewTalk } from '../src/render/crew-talk';
import { alignSpeech } from '../src/render/speech-align';

const RATE = 24000;
/** A made-up recording: a buzz where a voice is loud, faint hum elsewhere. */
const sound = (length: number, loud: Array<[number, number]>) => Float32Array.from({ length: Math.round(length * RATE) }, (_, i) => { const t = i / RATE, on = loud.some(([a, b]) => t >= a && t < b); return (on ? 0.4 : 0.002) * Math.sin(t * 2 * Math.PI * 140); });
const face = () => ({ mouth: { open: 0, narrow: 0, smile: 0 }, brow: 0, stare: 0, wink: 0, talking: false, nod: new T.Vector3() });
const talker = () => { const skin = face(); return { skin, talk: new CrewTalk(skin as unknown as CrewSkin) }; };

describe('a crew person talking', () => {
  it('fits the mouth plan to where the voice is really heard', () => {
    const plan = alignSpeech(planSpeech('Mama. Papa.', 3), sound(3, [[0.8, 1.2], [2.1, 2.5]]), RATE), vowels = plan.segments.filter((s) => s.kind === 'vowel');
    expect(plan.duration).toBeCloseTo(3); expect(vowels).toHaveLength(4);
    expect(vowels[0].start).toBeGreaterThan(0.7); expect(vowels[1].end).toBeLessThan(1.35); expect(vowels[2].start).toBeGreaterThan(1.95); expect(vowels[3].end).toBeLessThan(2.65);
    plan.segments.forEach((s, i) => { expect(s.duration).toBeGreaterThan(0); if (i) expect(s.start).toBeGreaterThanOrEqual(plan.segments[i - 1].end - 1e-6); });
  });
  it('keeps the plan as it is when there is nothing to hear', () => { const plan = planSpeech('Hello mate', 1); expect(alignSpeech(plan, new Float32Array(10), RATE)).toBe(plan); });
  it('meets the lips on every m, b and p, opens on the vowels between, and rests after', () => {
    const { skin, talk } = talker(), plan = planSpeech('Bob may pop my map', 2.4), low = new Map<number, number>(); let widest = 0; talk.say(plan);
    for (let t = 0; t < 2.4; t += 1 / 60) { talk.update(1 / 60, t, 0.5); widest = Math.max(widest, skin.mouth.open); plan.segments.forEach((s, i) => { if (s.viseme === 'M' && t >= s.start - 0.02 && t <= s.end + 0.02) low.set(i, Math.min(low.get(i) ?? 1, skin.mouth.open)); }); }
    expect(low.size).toBeGreaterThan(4); for (const [i, open] of low) expect(open, plan.segments[i].text + i).toBeLessThan(0.08); expect(widest).toBeGreaterThan(0.3);
    for (let i = 0; i < 60; i++) talk.update(1 / 60, 9, 0); expect(skin.mouth.open).toBeLessThan(0.01); expect(skin.talking).toBe(false);
  });
  it('looks alarmed for a warning and pleased for a well done', () => {
    const { skin, talk } = talker(), hold = () => { for (let i = 0; i < 120; i++) talk.update(1 / 60); };
    talk.feel('careful'); hold(); expect(skin.stare).toBeGreaterThan(0.95); expect(skin.brow).toBeGreaterThan(0.85); expect(skin.mouth.smile).toBeLessThan(0.05);
    talk.feel('well-done'); hold(); expect(skin.stare).toBeLessThan(0.05); expect(skin.mouth.smile).toBeGreaterThan(0.35);
  });
  it('nods twice for yes and shakes the head for no, then leaves it alone', () => {
    const swing = (kind: 'yes' | 'no') => { const { skin, talk } = talker(), quiet = talker(); let nod = 0, turn = 0, after = 0; talk.gesture(kind);
      for (let i = 0; i < 180; i++) { talk.update(1 / 60); quiet.talk.update(1 / 60); const x = Math.abs(skin.nod.x - quiet.skin.nod.x), y = Math.abs(skin.nod.y - quiet.skin.nod.y); nod = Math.max(nod, x); turn = Math.max(turn, y); if (i > 100) after = Math.max(after, x, y); }
      return { nod, turn, after }; };
    const yes = swing('yes'), no = swing('no');
    expect(yes.nod).toBeGreaterThan(0.12); expect(yes.turn).toBe(0); expect(no.turn).toBeGreaterThan(0.14); expect(no.nod).toBe(0); expect(yes.after + no.after).toBe(0);
  });
});
