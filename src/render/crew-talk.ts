import * as THREE from 'three';
import { blinkCurve } from './gaffer-animation';
import { REST_MOUTH_TARGET, sampleSpeech, type VisemePlan } from './gaffer-speech';
import type { CrewSkin } from './crew-skin';

const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp;
/** The mouth sets off for a sound a little before it is heard. */
const LEAD = 0.045;
/** Lips take this long to meet, so they start for an m, b or p this much sooner again. */
const PRESS = 0.03;
/** They part a moment after the sound itself lets go. The steps between are closer than the shortest sound, so none slips through. */
const SHUT = [LEAD + PRESS, LEAD, 0.014, -0.018];

/** How a line is meant, by its moment in crew-voices.json: smile, brows and eyes held through it, chin up or down, and how strongly the words land. */
export const MOODS = {
  hello: { smile: 0.2, brow: 0.08, wide: 0, chin: 0, punch: 1 }, start: { smile: 0.12, brow: 0.1, wide: 0, chin: 0, punch: 1.1 }, 'well-done': { smile: 0.42, brow: 0.2, wide: 0, chin: -0.03, punch: 0.9 },
  careful: { smile: 0, brow: 0.95, wide: 1, chin: -0.07, punch: 1.6 }, waiting: { smile: 0.05, brow: 0, wide: 0, chin: 0.03, punch: 0.8 }, finish: { smile: 0.4, brow: 0.25, wide: 0, chin: -0.02, punch: 1.1 },
  safe: { smile: 0.4, brow: 0.25, wide: 0, chin: -0.02, punch: 1.1 }, /** Not amused at all: the smile of an ee is taken off too. */ spilt: { smile: -0.3, brow: -0.5, wide: 0, chin: 0, punch: 1, squint: 0.2, tight: 0.6 }, /** Somebody else's crash: eyes screwed up, nothing else. */ wince: { smile: -0.1, brow: 0, wide: 0, chin: 0.04, punch: 1, squint: 0.72 },
} as const;
/** Seconds a nod or a shake of the head takes. */
const GESTURE = 1.5;
export type Mood = keyof typeof MOODS;
const CALM = { smile: 0.16, brow: 0, wide: 0, chin: 0, punch: 1 };

/** Talking for a finished crew person: Jim's mouth plan, jaw easing and brow beats, on their own face. Call before the skin's update. */
export class CrewTalk {
  private plan: VisemePlan | null = null;
  private jaw = 0; private wide = 0; private round = 0; private loud = 0; private wait = 0; private beats = 0; private brow = 0; private nod = 0; private blink = 0; private ask = 0; private clock = 0; private squint = 0; private tight = 0;
  private mood: { smile: number; brow: number; wide: number; chin: number; punch: number } = CALM; private readonly held = { ...CALM };
  constructor(private readonly skin: CrewSkin) {}

  /** The face changes a moment before the first word does. */
  feel(mood: Mood | null): void { this.mood = mood ? MOODS[mood] : CALM; }

  /** Two easy nods for yes, or a slow shake of the head, over whatever else the head is doing. */
  gesture(kind: 'yes' | 'no'): void { this.sign = kind; this.signed = 0; }
  private sign: 'yes' | 'no' | null = null; private signed = 0;

  /** A line whose shapes are already in step with its recording (speech-align.ts). */
  say(plan: VisemePlan): void { this.plan = plan; this.wait = 0.25; }
  /** Better timing for the line already being said. */
  fit(plan: VisemePlan): void { if (this.plan) this.plan = plan; }
  stop(): void { this.plan = null; }

  /** `time` is the place in the recording, `level` its loudness as the audio engine measures it. */
  update(dt: number, time = 0, level = 0): void {
    const plan = this.plan, talking = !!plan && time < plan.duration, said = talking ? sampleSpeech(plan, time + LEAD) : null, seg = said && said.segmentIndex >= 0 ? plan!.segments[said.segmentIndex] : null;
    const near = (d: number) => sampleSpeech(plan!, clamp(time + d, 0, plan!.duration - 0.001)).viseme === 'M', shape = said?.target ?? REST_MOUTH_TARGET, drive = talking ? clamp((level - 0.012) * 8, 0, 1) : 0, shut = !said || said.closure || said.viseme === 'rest' || SHUT.some(near);
    this.clock += dt;
    const open = shut ? 0 : shape.open * (0.45 + 0.55 * drive) * (0.8 + 0.35 * clamp(level, 0, 1));
    this.jaw = damp(this.jaw, open, dt, shut ? 90 : open > this.jaw ? 38 : 28); this.wide = damp(this.wide, shape.wide, dt, 26); this.round = damp(this.round, shape.round, dt, 26);
    // A word they lean on lifts the brows and dips the head, and every other one gets a blink. A question lifts them to its end.
    const jump = this.jaw - this.loud; this.loud += jump * (1 - Math.exp(-3 * dt)); this.wait -= dt; this.blink = Math.max(0, this.blink - dt);
    if (talking && jump > 0.2 && this.wait <= 0) { this.wait = 0.7; this.brow = 1; this.nod = 1; if (++this.beats % 2 === 0 && this.held.wide < 0.2) this.blink = 0.17; }
    this.brow *= Math.exp(-3.2 * dt); this.nod *= Math.exp(-5 * dt);
    const end = seg ? plan!.segments.find((s) => s.kind === 'pause' && s.end > time) : null; this.ask = damp(this.ask, end?.text.includes('?') && end.start - time < 0.6 ? 1 : 0, dt, 7);
    const h = this.held, m = this.mood, quick = m.wide > h.wide ? 16 : 6; for (const k of ['smile', 'brow', 'wide', 'chin', 'punch'] as const) h[k] = damp(h[k], m[k], dt, quick);
    const s = this.skin, sway = talking ? 1 : 0.4, t = this.clock;
    s.mouth.open = this.jaw < 0.004 ? 0 : this.jaw; s.mouth.narrow = clamp(this.round + this.tight, 0, 1); s.mouth.smile = clamp(h.smile + this.wide * 0.28 * (1 - h.wide) - this.round * 0.4, 0, 1);
    s.stare = h.wide; s.brow = clamp(h.brow + this.brow * 0.38 + this.ask * 0.5, 0, 1); this.tight = damp(this.tight, (m as { tight?: number }).tight ?? 0, dt, 8); this.squint = damp(this.squint, (m as { squint?: number }).squint ?? 0, dt, 14); s.wink = Math.max(blinkCurve(1 - this.blink / 0.17), this.squint < 0.01 ? 0 : this.squint); s.talking = talking;
    s.nod.set(h.chin + this.nod * 0.055 * h.punch - this.ask * 0.05 + 0.018 * Math.sin(t * 1.9) * sway, 0.05 * Math.sin(t * 0.83 + 1) * sway, 0.03 * Math.sin(t * 1.27) * sway + this.ask * 0.05);
    if (this.sign) { this.signed += dt; const u = this.signed / GESTURE; if (u >= 1) this.sign = null; else { const w = Math.sin(u * Math.PI * 4) * Math.sin(u * Math.PI); if (this.sign === 'yes') s.nod.x += 0.2 * w; else s.nod.y += 0.24 * w; } }
  }
}
