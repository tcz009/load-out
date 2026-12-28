import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Group, Mesh } from 'three';
import { CREW_KITS } from '../src/game/progression';
import {
  ANTICIPATION_SECONDS,
  CARRYOVER_SECONDS,
  LEGACY_TALK_CAPTION,
  MIN_CLOSURE_SECONDS,
  REST_MOUTH_TARGET,
  VISEME_TARGETS,
  modulateTargetByAmplitude,
  normaliseAmplitudeSource,
  planSpeech,
  sampleSpeech,
  speechClockFromVoicePlayback,
  VoiceFollower,
  type GafferMouthTarget,
  type GafferSpeechClock,
  type GafferSpeechClockSample,
  type VisemePlan,
} from '../src/render/gaffer-speech';
import {
  BLINK_CLOSED_SCALE,
  BlinkScheduler,
  MAX_REACTION_QUEUE,
  REACTION_QUEUE_TTL,
  ReactionController,
  blinkAmountAt,
  blinkCurve,
  generateBlinkSchedule,
  mulberry32,
} from '../src/render/gaffer-animation';
import { GafferRig } from '../src/render/gaffer-model';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const visemesOf = (plan: VisemePlan): string[] => plan.segments.map((segment) => segment.viseme);

function segmentOf(plan: VisemePlan, index: number) {
  return plan.segments[index];
}

function midOf(plan: VisemePlan, index: number): number {
  const segment = segmentOf(plan, index);
  return (segment.start + segment.end) / 2;
}

function findViseme(plan: VisemePlan, viseme: string, from = 0): number {
  for (let i = from; i < plan.segments.length; i += 1) {
    if (plan.segments[i].viseme === viseme) return i;
  }
  return -1;
}

interface RigParts {
  armLeft: Group;
  armRight: Group;
  eyeLeft: Group;
  eyeRight: Group;
  browLeft: Mesh;
  browRight: Mesh;
  mouth: Mesh;
  teeth: Mesh;
  head: Group;
  root: Group;
}

function parts(rig: GafferRig): RigParts {
  return rig as unknown as RigParts;
}

function makeRig(seed = 4242): GafferRig {
  return new GafferRig(CREW_KITS[0], { seed, wallClock: false });
}

/** Deterministic 60 fps simulation. Returns the final rig clock time. */
function simulate(rig: GafferRig, seconds: number, startTime = 0, dt = 1 / 60, onFrame?: (time: number) => void): number {
  const frames = Math.round(seconds / dt);
  let time = startTime;
  for (let i = 0; i < frames; i += 1) {
    time += dt;
    rig.update(dt, time);
    onFrame?.(time);
  }
  return time;
}

interface ClockState {
  event: string | null;
  currentTime: number;
  duration: number;
  playing: boolean;
  amplitude: number;
  source: string;
  token: number;
}

function clockState(overrides: Partial<ClockState> = {}): ClockState {
  return {
    event: 'shift.start',
    currentTime: 0,
    duration: 2,
    playing: true,
    amplitude: 0.5,
    source: 'analyser',
    token: 11,
    ...overrides,
  };
}

/** Step clock-driven speech: advance the clock in small increments and tick the rig. */
function runClock(
  rig: GafferRig,
  state: ClockState,
  seconds: number,
  startTime = 0,
  dt = 1 / 60,
  onFrame?: (time: number) => void,
): number {
  const frames = Math.round(seconds / dt);
  let time = startTime;
  for (let i = 0; i < frames; i += 1) {
    state.currentTime = Math.min(state.duration, state.currentTime + dt);
    time += dt;
    rig.update(dt, time);
    if (!rig.getSpeechState().active) break;
    onFrame?.(time);
  }
  return time;
}

function range(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  // The procedural fallback rig paints its "GAFFER" badge on a canvas; in node
  // the 2D context is unavailable, which the material handles with a flat colour.
  vi.stubGlobal('document', {
    hidden: false,
    createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// 1. Caption -> viseme mapping (lexicon path)
// ---------------------------------------------------------------------------

describe('Gaffer viseme scheduler — phoneme mapping', () => {
  it('maps ARPAbet phonemes from the caption lexicon to the expected mouth shapes', () => {
    // Lexicon entries: soon=S UW1 N, go=G OW1, how=HH AW1, see=S IY1, right=R AY1 T.
    expect(visemesOf(planSpeech('soon', 1))).toEqual(['S', 'U', 'T']);
    expect(visemesOf(planSpeech('go', 1))).toEqual(['T', 'O', 'U']);
    expect(visemesOf(planSpeech('how', 1))).toEqual(['H', 'A', 'U']);
    expect(visemesOf(planSpeech('see', 1))).toEqual(['S', 'E']);
    expect(visemesOf(planSpeech('right', 1))).toEqual(['R', 'A', 'E', 'T']);
    expect(visemesOf(planSpeech('lovely', 1))).toEqual(['L', 'AH', 'F', 'L', 'E']);
    expect(visemesOf(planSpeech('gaffer', 1))).toEqual(['T', 'A', 'F', 'R']);
    expect(visemesOf(planSpeech('open', 1))).toEqual(['O', 'U', 'M', 'AH', 'T']);
  });

  it('gives vowel, round, wide and closed classes the right articulation values', () => {
    const open = VISEME_TARGETS.A;
    const round = VISEME_TARGETS.O;
    const tight = VISEME_TARGETS.U;
    const wide = VISEME_TARGETS.E;
    const closed = VISEME_TARGETS.M;
    expect(open.open).toBeGreaterThan(round.open);
    expect(round.open).toBeGreaterThan(tight.open);
    expect(round.round).toBeGreaterThan(0.8);
    expect(tight.round).toBeGreaterThan(0.9);
    expect(wide.wide).toBeGreaterThan(0.9);
    expect(wide.round).toBeLessThan(0.05);
    expect(closed.open).toBe(0);
    expect(closed.open).toBe(0);

    // A fully open "A" round-trips through the sampler at its centre.
    const plan = planSpeech('gaffer', 1.2);
    const aIndex = findViseme(plan, 'A');
    const sample = sampleSpeech(plan, midOf(plan, aIndex));
    expect(sample.viseme).toBe('A');
    expect(sample.target.open).toBeCloseTo(open.open, 5);
    expect(sample.target.wide).toBeCloseTo(open.wide, 5);
    expect(sample.target.round).toBeCloseTo(open.round, 5);
    expect(sample.closure).toBe(false);
  });

  it('turns diphthongs into a two-shape glide (open -> round / open -> wide)', () => {
    const go = planSpeech('go', 1.2);
    const o = sampleSpeech(go, midOf(go, 1));
    const u = sampleSpeech(go, midOf(go, 2));
    expect(o.viseme).toBe('O');
    expect(u.viseme).toBe('U');
    expect(o.target.round).toBeGreaterThan(0.8);
    expect(u.target.round).toBeGreaterThan(0.9);
    const how = planSpeech('how', 1.2);
    expect(how.segments.map((s) => s.viseme)).toEqual(['H', 'A', 'U']);
    expect(sampleSpeech(how, midOf(how, 1)).target.open).toBeGreaterThan(sampleSpeech(how, midOf(how, 2)).target.open);
  });

  it('keeps lip closures for p/b/m and marks them as closures', () => {
    const plan = planSpeech('mate', 1.2);
    expect(visemesOf(plan)).toEqual(['M', 'E', 'T']);
    expect(plan.segments[0].closure).toBe(true);
    expect(plan.segments[1].closure).toBe(false);
    expect(plan.segments[2].closure).toBe(false);
    expect(plan.closureCount).toBe(1);
    // "open" = OW P AH N -> the P in the middle is a closure.
    const open = planSpeech('open', 1.2);
    expect(open.segments[2].viseme).toBe('M');
    expect(open.segments[2].closure).toBe(true);
  });

  it('resolves every word of the delivered Gaffer captions without the heuristic fallback', () => {
    // The lexicon was generated from the 100 cue captions; spot-check a few full lines.
    const lines = [
      "Right, crew. Doors open in ten. Let's shift it!",
      'Lovely jubbly!',
      "Oi, new face! Grab a flight case. You're with me.",
      'Three stars! Client\'s happy. No complaints!',
    ];
    for (const line of lines) {
      const plan = planSpeech(line, 2.5);
      expect(plan.lexiconWords).toBe(plan.wordCount);
      expect(plan.heuristicWords).toBe(0);
      expect(plan.segments.length).toBeGreaterThan(10);
    }
  });
});

// ---------------------------------------------------------------------------
// 2. Grapheme fallback (words outside the lexicon)
// ---------------------------------------------------------------------------

describe('Gaffer viseme scheduler — grapheme fallback', () => {
  it('maps vowel/consonant letter classes for unknown words', () => {
    expect(visemesOf(planSpeech('map', 1))).toEqual(['M', 'A', 'M']);
    expect(visemesOf(planSpeech('moon', 1))).toEqual(['M', 'U', 'T']);
    expect(visemesOf(planSpeech('cheese', 1))).toEqual(['S', 'E', 'S']);
    expect(visemesOf(planSpeech('boy', 1))).toEqual(['M', 'O', 'E']);
    expect(visemesOf(planSpeech('law', 1))).toEqual(['L', 'O']);
    expect(visemesOf(planSpeech('ship', 1))).toEqual(['S', 'E', 'M']);
    expect(visemesOf(planSpeech('zorp', 1))).toEqual(['S', 'O', 'R', 'M']);
  });

  it('handles digraphs, silent final e and doubled consonants', () => {
    expect(visemesOf(planSpeech('shmoo', 1))).toEqual(['S', 'M', 'U']);
    expect(visemesOf(planSpeech('chuff', 1))).toEqual(['S', 'U', 'F']);
    expect(visemesOf(planSpeech('phase', 1))).toEqual(['F', 'A', 'S']); // ph + a + s + silent e
    expect(visemesOf(planSpeech('kat', 1))).toEqual(['T', 'A', 'T']);
    // doubled consonant collapses to one longer shape
    const doublePlan = planSpeech('buzz', 1);
    expect(visemesOf(doublePlan)).toEqual(['M', 'U', 'S']);
  });

  it('reports lexicon vs heuristic words honestly and degrades gracefully', () => {
    const mixed = planSpeech('Right, zorp!', 1.5);
    expect(mixed.lexiconWords).toBe(1);
    expect(mixed.heuristicWords).toBe(1);
    expect(mixed.wordCount).toBe(2);
    // A non-letter-only or empty caption has no segments and samples as rest.
    for (const caption of ['', '   ', '...', '?!']) {
      const plan = planSpeech(caption, 1);
      expect(plan.segments).toEqual([]);
      const sample = sampleSpeech(plan, 0.2);
      expect(sample.viseme).toBe('rest');
      expect(sample.target).toEqual(REST_MOUTH_TARGET);
      expect(sample.closure).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// 3. Spaces, punctuation, closures and timing
// ---------------------------------------------------------------------------

describe('Gaffer viseme scheduler — timing, gaps and closures', () => {
  it('covers [0, duration] contiguously with positive segments', () => {
    const plan = planSpeech("Right, crew. Doors open in ten. Let's shift it!", 3.85);
    expect(plan.segments.length).toBeGreaterThan(20);
    expect(plan.segments[0].start).toBe(0);
    expect(plan.segments[plan.segments.length - 1].end).toBeCloseTo(3.85, 9);
    for (let i = 0; i < plan.segments.length; i += 1) {
      const segment = plan.segments[i];
      expect(segment.duration).toBeGreaterThan(0);
      expect(segment.end).toBeGreaterThan(segment.start);
      if (i > 0) expect(segment.start).toBeCloseTo(plan.segments[i - 1].end, 9);
    }
    expect(plan.duration).toBe(3.85);
  });

  it('turns spaces into short gaps and punctuation into longer pauses', () => {
    const plan = planSpeech('see, you. soon', 3);
    const pauses = plan.segments.filter((s) => s.kind === 'pause');
    expect(pauses.length).toBe(2);
    for (const pause of pauses) {
      expect(pause.viseme).toBe('rest');
      expect(pause.closure).toBe(true);
    }
    // Comma pause is shorter than the sentence pause.
    expect(pauses[1].duration).toBeGreaterThan(pauses[0].duration);

    const spaces = planSpeech('see you soon', 3);
    const gaps = spaces.segments.filter((s) => s.kind === 'gap');
    expect(gaps.length).toBe(2);
    for (const gap of gaps) {
      expect(gap.viseme).toBe('rest');
      expect(gap.closure).toBe(true);
      // A word space is only a brief closure, not a full sentence pause.
      expect(gap.duration).toBeLessThan(0.3);
    }
    // Gap centres are fully closed.
    for (const gap of gaps) {
      const sample = sampleSpeech(spaces, (gap.start + gap.end) / 2);
      expect(sample.closure).toBe(true);
      expect(sample.target.open).toBe(0);
    }
  });

  it('honours minimum closure lengths and keeps a fully shut closure core', () => {
    const plan = planSpeech("Right, crew. Doors open in ten. Let's shift it!", 3.85);
    const closures = plan.segments.filter((s) => s.closure);
    expect(closures.length).toBeGreaterThan(3);
    for (const closure of closures) {
      expect(closure.duration).toBeGreaterThanOrEqual(MIN_CLOSURE_SECONDS - 1e-9);
      const sample = sampleSpeech(plan, (closure.start + closure.end) / 2);
      expect(sample.closure).toBe(true);
      expect(sample.target.open).toBe(0);
    }
    // Every M (p/b/m) segment is a closure and has a shut core.
    for (const m of plan.segments.filter((s) => s.viseme === 'M')) {
      expect(m.closure).toBe(true);
      expect(sampleSpeech(plan, (m.start + m.end) / 2).target.open).toBe(0);
    }
  });

  it('still produces a valid contiguous plan for a very short cue', () => {
    const plan = planSpeech("Right, crew. Doors open in ten. Let's shift it!", 0.2);
    expect(plan.segments.length).toBeGreaterThan(10);
    expect(plan.segments[0].start).toBe(0);
    expect(plan.segments[plan.segments.length - 1].end).toBeCloseTo(0.2, 9);
    for (const segment of plan.segments) {
      expect(Number.isFinite(segment.start)).toBe(true);
      expect(segment.end).toBeGreaterThan(segment.start);
    }
    expect(() => sampleSpeech(plan, 0.1)).not.toThrow();
  });

  it('returns rest before the start, at the end and beyond the cue', () => {
    const plan = planSpeech('soon', 1.2);
    for (const time of [-0.5, 1.2, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const sample = sampleSpeech(plan, time);
      expect(sample.viseme).toBe('rest');
      expect(sample.target).toEqual(REST_MOUTH_TARGET);
      expect(sample.closure).toBe(true);
    }
    // t = 0 is the first segment.
    expect(sampleSpeech(plan, 0).viseme).toBe('S');
  });

  it('is deterministic and scales with the cue duration', () => {
    const caption = "Right, crew. Doors open in ten. Let's shift it!";
    expect(planSpeech(caption, 3.2)).toEqual(planSpeech(caption, 3.2));
    expect(sampleSpeech(planSpeech(caption, 3.2), 1.234)).toEqual(sampleSpeech(planSpeech(caption, 3.2), 1.234));

    const short = planSpeech('Right, crew. Doors open in ten.', 4);
    const long = planSpeech('Right, crew. Doors open in ten.', 8);
    expect(visemesOf(short)).toEqual(visemesOf(long));
    expect(short.segments.length).toBe(long.segments.length);
    for (let i = 0; i < short.segments.length; i += 1) {
      expect(long.segments[i].end).toBeCloseTo(short.segments[i].end * 2, 5);
      expect(long.segments[i].start).toBeCloseTo(short.segments[i].start * 2, 5);
    }
  });

  it('gives the caption-less legacy fallback a real viseme plan', () => {
    const plan = planSpeech(LEGACY_TALK_CAPTION, 1.6);
    expect(plan.segments.length).toBeGreaterThan(8);
    // The fallback sentence is generic, so some words exercise the grapheme rules.
    expect(plan.lexiconWords).toBeGreaterThan(0);
    expect(plan.heuristicWords).toBeGreaterThan(0);
    expect(plan.lexiconWords + plan.heuristicWords).toBe(plan.wordCount);
    expect(new Set(visemesOf(plan)).size).toBeGreaterThan(2);
  });
});

// ---------------------------------------------------------------------------
// 4. Coarticulation
// ---------------------------------------------------------------------------

describe('Gaffer viseme scheduler — coarticulation', () => {
  it('anticipates the next shape before a boundary (lip rounding spreads backwards)', () => {
    const plan = planSpeech('soon', 1.2); // S (not rounded) -> U (rounded) -> T
    const s = plan.segments[0];
    const u = plan.segments[1];
    expect(s.viseme).toBe('S');
    expect(u.viseme).toBe('U');

    const centre = sampleSpeech(plan, (s.start + s.end) / 2);
    expect(centre.blend).toEqual({ previous: 0, current: 1, next: 0 });
    expect(centre.target.round).toBeCloseTo(VISEME_TARGETS.S.round, 6);

    const window = Math.min(ANTICIPATION_SECONDS, s.duration * 0.35);
    const nearEnd = sampleSpeech(plan, s.end - window * 0.15);
    expect(nearEnd.viseme).toBe('S');
    expect(nearEnd.blend.next).toBeGreaterThan(0.3);
    expect(nearEnd.blend.previous).toBe(0);
    expect(nearEnd.target.round).toBeGreaterThan(centre.target.round + 0.2);
    expect(nearEnd.blend.current + nearEnd.blend.next).toBeCloseTo(1, 9);
  });

  it('carries the previous shape over after a boundary and stays continuous', () => {
    const plan = planSpeech('soon', 1.2);
    const u = plan.segments[1];
    const boundary = sampleSpeech(plan, u.start - 1e-6);
    const after = sampleSpeech(plan, u.start + 1e-6);
    // Continuity: the hand-over is ~50/50 on both sides of the boundary.
    expect(boundary.blend.next).toBeCloseTo(0.5, 3);
    expect(after.blend.previous).toBeCloseTo(0.5, 3);
    expect(after.target.round).toBeCloseTo(boundary.target.round, 2);
    expect(after.target.open).toBeCloseTo(boundary.target.open, 2);
    expect(after.viseme).toBe('U');

    const window = Math.min(CARRYOVER_SECONDS, u.duration * 0.3);
    const early = sampleSpeech(plan, u.start + window * 0.15);
    expect(early.blend.previous).toBeGreaterThan(0.3);
    expect(early.target.round).toBeLessThan(VISEME_TARGETS.U.round - 0.2);
    expect(early.target.round).toBeGreaterThan(VISEME_TARGETS.S.round);
    // ...then settles to the pure U shape at the centre.
    expect(sampleSpeech(plan, (u.start + u.end) / 2).target.round).toBeCloseTo(1, 6);
  });

  it('keeps closure cores shut even though neighbours bleed into their edges', () => {
    // "mate": M E T. The M closure must remain fully closed at its centre, while
    // its edges anticipate the open E vowel.
    const plan = planSpeech('mate', 1.2);
    const m = plan.segments[0];
    const e = plan.segments[1];
    const centre = sampleSpeech(plan, (m.start + m.end) / 2);
    expect(centre.closure).toBe(true);
    expect(centre.target.open).toBe(0);

    const edge = sampleSpeech(plan, m.end - Math.min(ANTICIPATION_SECONDS, m.duration * 0.35) * 0.15);
    expect(edge.closure).toBe(true);
    expect(edge.target.open).toBeGreaterThan(0);
    expect(edge.target.open).toBeLessThan(e.end > 0 ? VISEME_TARGETS.E.open : 1);
  });

  it('never produces out-of-range mouth values from blending', () => {
    const plan = planSpeech("Oi, new face! Grab a flight case. You're with me.", 3.66);
    for (let i = 0; i <= 200; i += 1) {
      const t = (i / 200) * plan.duration;
      const { target, blend } = sampleSpeech(plan, t);
      for (const key of ['open', 'wide', 'round', 'teeth'] as const) {
        expect(target[key]).toBeGreaterThanOrEqual(0);
        expect(target[key]).toBeLessThanOrEqual(1);
      }
      expect(blend.current + blend.previous + blend.next).toBeCloseTo(1, 9);
      expect(blend.previous).toBeGreaterThanOrEqual(0);
      expect(blend.next).toBeGreaterThanOrEqual(0);
    }
  });
});

// ---------------------------------------------------------------------------
// 5. Amplitude modulation + clock helper
// ---------------------------------------------------------------------------

describe('Gaffer amplitude modulation and playback clock helper', () => {
  const base: GafferMouthTarget = { open: 0.8, wide: 0.3, round: 0.1, teeth: 0.5 };

  it('modulates the opening with a 0..1 envelope without ever opening closed lips', () => {
    expect(modulateTargetByAmplitude(base, 1).open).toBeCloseTo(0.8, 9);
    expect(modulateTargetByAmplitude(base, 0).open).toBeCloseTo(0.8 * 0.72, 9);
    expect(modulateTargetByAmplitude(base, 2).open).toBeCloseTo(0.8, 9);
    expect(modulateTargetByAmplitude(base, -1).open).toBeCloseTo(0.8 * 0.72, 9);
    expect(modulateTargetByAmplitude(base, null)).toEqual(base);
    expect(modulateTargetByAmplitude(base, undefined)).toEqual(base);
    expect(modulateTargetByAmplitude(base, Number.NaN)).toEqual(base);
    // non-open channels are untouched
    expect(modulateTargetByAmplitude(base, 0).wide).toBe(0.3);
    expect(modulateTargetByAmplitude(base, 0).teeth).toBe(0.5);
    // a closure stays shut at any amplitude
    const closed = modulateTargetByAmplitude({ ...REST_MOUTH_TARGET }, 1);
    expect(closed.open).toBe(0);
    for (const amplitude of [0, 0.25, 0.5, 1]) {
      expect(modulateTargetByAmplitude({ open: 0, wide: 0.05, round: 0.3, teeth: 0 }, amplitude).open).toBe(0);
    }
  });

  it('normalises amplitude source labels honestly', () => {
    expect(normaliseAmplitudeSource('analyser')).toBe('analyser');
    expect(normaliseAmplitudeSource('timed')).toBe('timed');
    expect(normaliseAmplitudeSource('none')).toBe('none');
    expect(normaliseAmplitudeSource(undefined)).toBe('none');
    expect(normaliseAmplitudeSource('engine')).toBe('external');
  });

  it('maps engine playback state to a clock and rejects stale tokens/events', () => {
    const state = { ...clockState({ event: 'shift.start', token: 5, currentTime: 0.4, amplitude: 0.7, duration: 2.3 }) };
    const read = () => state;
    const clock = speechClockFromVoicePlayback(read, { event: 'shift.start' });
    expect(clock()).toMatchObject({ time: 0.4, duration: 2.3, amplitude: 0.7, amplitudeSource: 'analyser', playing: true });

    // A new delivery token means the old cue is stale.
    state.token = 6;
    expect(clock()).toMatchObject({ playing: false });
    state.token = 5;

    // A different event is stale too.
    state.event = 'banter.tea';
    expect(clock()).toMatchObject({ playing: false });
    state.event = 'shift.start';

    state.playing = false;
    expect(clock()).toMatchObject({ playing: false });
    state.playing = true;
    expect(clock()).toMatchObject({ playing: true });
  });

  it('returns playing:false when the state reader throws or is unavailable', () => {
    const bad = speechClockFromVoicePlayback(() => {
      throw new Error('engine gone');
    }, { event: 'x' });
    expect(bad()).toMatchObject({ playing: false });
    const nullish = speechClockFromVoicePlayback(() => null as unknown as ReturnType<typeof clockState>, { event: 'x' });
    expect(nullish()).toMatchObject({ playing: false });
  });

  it('accepts a raw engine playback state as a clock sample (time alias, source alias)', () => {
    const raw = { event: 'shift.start', currentTime: 0.9, duration: 3.1, playing: true, amplitude: 0.42, source: 'timed', token: 3 };
    const sample: GafferSpeechClockSample = raw;
    expect(sample.currentTime).toBe(0.9);
    const clock: GafferSpeechClock = () => raw;
    expect(clock()?.currentTime).toBe(0.9);
  });
});

// ---------------------------------------------------------------------------
// 6. Reaction queue (pure)
// ---------------------------------------------------------------------------

describe('Gaffer reaction priority queue', () => {
  it('starts a reaction immediately from idle and expires back to idle', () => {
    const controller = new ReactionController();
    expect(controller.currentReaction).toBe('idle');
    controller.react('wave', 1.0);
    expect(controller.currentReaction).toBe('wave');
    expect(controller.snapshot().remaining).toBeCloseTo(1, 9);
    controller.update(0.6);
    expect(controller.currentReaction).toBe('wave');
    controller.update(0.5);
    expect(controller.currentReaction).toBe('idle');
    expect(controller.snapshot().queued).toEqual([]);
  });

  it('queues a lower-priority gesture and promotes it when the current one ends', () => {
    const controller = new ReactionController();
    controller.react('wave', 1.0);
    controller.react('nod', 0.8);
    expect(controller.currentReaction).toBe('wave');
    expect(controller.snapshot().queued).toEqual([{ reaction: 'nod', duration: 0.8 }]);
    controller.update(1.01);
    expect(controller.currentReaction).toBe('nod');
    expect(controller.snapshot().queued).toEqual([]);
    controller.update(0.81);
    expect(controller.currentReaction).toBe('idle');
  });

  it('preempts a lower-priority gesture and drops stale waiters', () => {
    const controller = new ReactionController();
    controller.react('nod', 2.0);
    controller.react('point', 1.0); // queued behind nod
    const before = controller.snapshot().generation;
    controller.react('cheer', 1.5); // preempts
    expect(controller.currentReaction).toBe('cheer');
    expect(controller.snapshot().generation).toBe(before + 1);
    expect(controller.snapshot().queued).toEqual([]);
    controller.update(1.6);
    expect(controller.currentReaction).toBe('idle');
  });

  it('refreshes the same reaction without restarting its motion', () => {
    const controller = new ReactionController();
    controller.react('wave', 1.0);
    const generation = controller.snapshot().generation;
    controller.update(0.4);
    controller.react('wave', 1.5);
    expect(controller.snapshot().generation).toBe(generation);
    expect(controller.snapshot().remaining).toBeCloseTo(1.5, 9);
    controller.update(1.0);
    expect(controller.currentReaction).toBe('wave');
    controller.update(0.6);
    expect(controller.currentReaction).toBe('idle');
  });

  it('drops queued gestures that waited too long, and keeps only the strongest few', () => {
    const controller = new ReactionController();
    controller.react('cheer', 3.0); // lasts longer than the queue TTL
    controller.react('shrug', 1.0);
    controller.update(REACTION_QUEUE_TTL + 0.2);
    controller.update(0.5);
    controller.update(1.0);
    expect(controller.currentReaction).toBe('idle');

    controller.react('wave', 2.0);
    controller.react('nod', 1.0);
    controller.react('shrug', 1.0);
    controller.react('point', 1.0);
    const queued = controller.snapshot().queued.map((item) => item.reaction);
    expect(queued.length).toBeLessThanOrEqual(MAX_REACTION_QUEUE);
    // The weakest waiting gesture (nod) was displaced by point.
    expect(queued).not.toContain('nod');
    expect(queued).toContain('point');
    expect(queued).toContain('shrug');
  });

  it('lets a higher-priority or equal gesture preempt, and idle resets everything', () => {
    const controller = new ReactionController();
    controller.react('point', 2.0);
    controller.react('wave', 1.0);
    expect(controller.currentReaction).toBe('wave');
    controller.react('idle');
    expect(controller.currentReaction).toBe('idle');
    expect(controller.snapshot().queued).toEqual([]);
    controller.update(2.0);
    expect(controller.currentReaction).toBe('idle');
  });

  it('keeps a snapshot as an immutable copy', () => {
    const controller = new ReactionController();
    controller.react('wave', 1.0);
    controller.react('nod', 0.5);
    const snap = controller.snapshot();
    (snap.queued as unknown as { reaction: string }[])[0].reaction = 'cheer';
    expect(controller.snapshot().queued[0].reaction).toBe('nod');
  });
});

// ---------------------------------------------------------------------------
// 7. Blink scheduler (pure, deterministic, irregular)
// ---------------------------------------------------------------------------

describe('Gaffer blink scheduler', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const a = generateBlinkSchedule(12345, 24);
    const b = generateBlinkSchedule(12345, 24);
    const c = generateBlinkSchedule(54321, 24);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.length).toBe(24);
  });

  it('is irregular — not a metronomic four-second blink', () => {
    const events = generateBlinkSchedule(12345, 40);
    const singles = events.filter((event) => event.kind === 'blink');
    expect(singles.length).toBeGreaterThan(10);
    expect(singles[0].at).toBeGreaterThanOrEqual(1.1);
    expect(singles[0].at).toBeLessThanOrEqual(2.8);
    const gaps: number[] = [];
    for (let i = 1; i < singles.length; i += 1) {
      const gap = singles[i].at - singles[i - 1].at;
      expect(gap).toBeGreaterThanOrEqual(1.6);
      expect(gap).toBeLessThanOrEqual(6.8);
      gaps.push(Math.round(gap * 20) / 20);
    }
    // Many distinct intervals: it must not be a fixed period.
    expect(new Set(gaps).size).toBeGreaterThan(5);
    expect(range(gaps)).toBeGreaterThan(1.5);
    // And not all near a single mean either.
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(gaps.some((gap) => Math.abs(gap - mean) > 0.6)).toBe(true);
  });

  it('schedules double blinks a beat apart', () => {
    const events = generateBlinkSchedule(12345, 80);
    const doubles = events.filter((event) => event.kind === 'double');
    expect(doubles.length).toBeGreaterThan(0);
    for (const extra of doubles) {
      const first = events.find((event) => event.kind === 'blink' && extra.at - event.at > 0.2 && extra.at - event.at < 0.4);
      expect(first).toBeDefined();
    }
    for (const event of events) {
      expect(event.duration).toBeGreaterThan(0.08);
      expect(event.duration).toBeLessThan(0.22);
    }
  });

  it('produces a smooth close-hold-open eyelid curve', () => {
    expect(blinkCurve(0)).toBe(0);
    expect(blinkCurve(0.38)).toBeCloseTo(1, 9);
    expect(blinkCurve(0.5)).toBeGreaterThan(0.5);
    expect(blinkCurve(0.99)).toBeGreaterThan(0);
    expect(blinkCurve(1)).toBe(0);
    expect(blinkCurve(-0.2)).toBe(0);
    expect(blinkCurve(1.5)).toBe(0);

    const events = [{ at: 2, duration: 0.14, kind: 'blink' as const }];
    expect(blinkAmountAt(events, 1.99)).toBe(0);
    expect(blinkAmountAt(events, 2 + 0.14 * 0.38)).toBeCloseTo(1, 6);
    expect(blinkAmountAt(events, 2.15)).toBe(0);
  });

  it('schedules lazily for long sessions without drifting or throwing', () => {
    const scheduler = new BlinkScheduler(777);
    const late = scheduler.amountAt(3600);
    expect(Number.isFinite(late)).toBe(true);
    expect(late).toBeGreaterThanOrEqual(0);
    expect(late).toBeLessThanOrEqual(1);
    expect(scheduler.getEvents().length).toBeGreaterThan(0);
    expect(scheduler.getEvents().length).toBeLessThan(80);
  });

  it('mulberry32 is a stable, uniform-looking seeded generator', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const valuesA = Array.from({ length: 8 }, () => a());
    const valuesB = Array.from({ length: 8 }, () => b());
    expect(valuesA).toEqual(valuesB);
    for (const value of valuesA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(new Set(valuesA).size).toBe(valuesA.length);
  });
});

// ---------------------------------------------------------------------------
// 8. Rig: audio-driven speech
// ---------------------------------------------------------------------------

describe('GafferRig — speech driven by a playback clock', () => {
  it('samples the caption plan at the real playback position and shows the matching viseme', () => {
    const rig = makeRig();
    const plan = planSpeech('soon', 2);
    const state = clockState({ currentTime: 0, duration: 2, amplitude: 0.6, source: 'analyser' });
    rig.startSpeech('soon', 2, () => state);
    expect(rig.getSpeechState().active).toBe(true);
    expect(rig.getSpeechState().source).toBe('caption');
    expect(rig.getSpeechState().clock).toBe('external');
    expect(rig.getSpeechState().caption).toBe('soon');
    expect(rig.getSpeechState().segments).toBe(plan.segments.length);
    // Before the first frame, talkTime equals the cue length (existing e2e contract).
    expect(rig.talkTime).toBeCloseTo(2, 9);

    const follower = new VoiceFollower(plan);
    let sawU = false;
    let maxOpen = 0;
    let maxHeight = 0;
    const total = runClock(rig, state, 1.6, 0, 1 / 60, () => {
      const speech = rig.getSpeechState();
      const expected = sampleSpeech(plan, follower.follow(state.currentTime, 0.6));
      expect(speech.viseme).toBe(expected.viseme);
      expect(speech.elapsed).toBeCloseTo(state.currentTime, 9);
      expect(speech.remaining).toBeCloseTo(2 - state.currentTime, 9);
      expect(speech.amplitude).toBeCloseTo(0.6, 9);
      expect(speech.amplitudeSource).toBe('analyser');
      expect(speech.drive).toBeCloseTo(0.72 + 0.28 * 0.6, 9);
      if (speech.viseme === 'U' && speech.closure === false) sawU = true;
      maxOpen = Math.max(maxOpen, speech.mouth.open);
      maxHeight = Math.max(maxHeight, speech.mouth.height);
    });
    expect(total).toBeGreaterThan(1.5);
    expect(sawU).toBe(true);
    expect(maxOpen).toBeGreaterThan(0.3);
    expect(maxHeight).toBeGreaterThan(0.4);
    expect(rig.getSpeechState().active).toBe(true);
    expect(rig.getSpeechState().mouth.height).toBeCloseTo(0.24 + 0.66 * rig.getSpeechState().mouth.open, 8);
  });

  it('closes the mouth when the clock reports the cue ended, failed or stale', () => {
    const rig = makeRig();
    const state = clockState({ duration: 1.0 });
    rig.startSpeech('Right, crew.', 1.0, () => state);
    runClock(rig, state, 0.4);
    expect(rig.getSpeechState().active).toBe(true);
    expect(rig.getSpeechState().mouth.open).toBeGreaterThan(0.05);

    state.playing = false;
    rig.update(1 / 60, 0.5);
    const stopped = rig.getSpeechState();
    expect(stopped.active).toBe(false);
    expect(rig.talkTime).toBe(0);
    expect(stopped.mouth.open).toBe(0);
    expect(stopped.mouth.height).toBe(0.24);
    expect(stopped.viseme).toBe('rest');
    expect(parts(rig).teeth.visible).toBe(false);
    expect(stopped.lastStop).toBe('ended');
    const mouth = parts(rig).mouth;
    expect(mouth.scale.y).toBeCloseTo(0.24, 9);
    expect(mouth.position.y).toBeCloseTo(-0.3, 9);
  });

  it('ends and closes the mouth when the playback clock passes the cue duration', () => {
    const rig = makeRig();
    const state = clockState({ duration: 0.8 });
    rig.startSpeech('soon', 0.8, () => state);
    runClock(rig, state, 1.0);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.talkTime).toBe(0);
    expect(rig.getSpeechState().lastStop).toBe('ended');
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).teeth.visible).toBe(false);
  });

  it('closes on a null, throwing or time-less clock instead of talking forever', () => {
    const rig = makeRig();

    rig.startSpeech('soon', 1.0, () => null);
    rig.update(1 / 60, 1 / 60);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().lastStop).toBe('ended');
    expect(rig.getSpeechState().mouth.open).toBe(0);

    rig.startSpeech('soon', 1.0, () => {
      throw new Error('clock broke');
    });
    rig.update(1 / 60, 2 / 60);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().lastStop).toBe('error');
    expect(parts(rig).teeth.visible).toBe(false);

    rig.startSpeech('soon', 1.0, () => ({ playing: true, currentTime: Number.NaN }));
    rig.update(1 / 60, 3 / 60);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().lastStop).toBe('error');
    expect(rig.getSpeechState().mouth.open).toBe(0);
  });

  it('modulates mouth opening with the measured amplitude while keeping closures shut', () => {
    const plan = planSpeech('open', 2); // OW P AH N -> vowel O, diphthong U, closure M, ...
    const uIndex = findViseme(plan, 'U');
    const closureIndex = findViseme(plan, 'M');
    const uTime = midOf(plan, uIndex);
    const closureTime = midOf(plan, closureIndex);

    const low = makeRig();
    const lowState = clockState({ currentTime: uTime, duration: 2, amplitude: 0, source: 'analyser' });
    low.startSpeech('open', 2, () => lowState);
    low.update(1 / 60, 1 / 60);
    const lowSpeech = low.getSpeechState();
    expect(lowSpeech.plannedTarget.round).toBeGreaterThan(0.8);
    expect(lowSpeech.target.open).toBeCloseTo(lowSpeech.plannedTarget.open * 0.72, 9);
    expect(lowSpeech.amplitude).toBe(0);
    expect(lowSpeech.amplitudeSource).toBe('analyser');
    expect(lowSpeech.drive).toBeCloseTo(0.72, 9);

    const high = makeRig();
    const highState = clockState({ currentTime: uTime, duration: 2, amplitude: 1, source: 'analyser' });
    high.startSpeech('open', 2, () => highState);
    high.update(1 / 60, 1 / 60);
    const highSpeech = high.getSpeechState();
    expect(highSpeech.target.open).toBeCloseTo(highSpeech.plannedTarget.open, 9);
    expect(highSpeech.target.open).toBeGreaterThan(lowSpeech.target.open + 0.05);
    expect(highSpeech.drive).toBe(1);

    // At a closure both amplitudes leave the lips fully shut.
    for (const amplitude of [0, 1]) {
      const rig = makeRig();
      const state = clockState({ currentTime: closureTime, duration: 2, amplitude, source: 'analyser' });
      rig.startSpeech('open', 2, () => state);
      rig.update(1 / 60, 1 / 60);
      expect(rig.getSpeechState().viseme).toBe('M');
      expect(rig.getSpeechState().target.open).toBe(0);
      expect(rig.getSpeechState().plannedTarget.open).toBe(0);
    }
  });

  it('reports the amplitude source honestly (analyser vs timed vs none)', () => {
    const rig = makeRig();
    const timed = clockState({ currentTime: 0.4, duration: 2, amplitude: 0.4, source: 'timed' });
    rig.startSpeech('soon', 2, () => timed);
    rig.update(1 / 60, 1 / 60);
    expect(rig.getSpeechState().amplitudeSource).toBe('timed');
    expect(rig.getSpeechState().amplitude).toBe(0.4);

    const noAmplitude = { event: 'shift.start', currentTime: 0.4, duration: 2, playing: true, token: 2 } as unknown as GafferSpeechClockSample;
    rig.startSpeech('soon', 2, () => noAmplitude);
    rig.update(1 / 60, 2 / 60);
    expect(rig.getSpeechState().amplitude).toBeNull();
    expect(rig.getSpeechState().amplitudeSource).toBe('none');
    expect(rig.getSpeechState().drive).toBe(1);
    expect(rig.getSpeechState().target.open).toBeCloseTo(rig.getSpeechState().plannedTarget.open, 9);
  });

  it('accepts the raw engine state shape via currentTime/source aliases and rescales to its real duration', () => {
    const rig = makeRig();
    const state = clockState({ currentTime: 0.3, duration: 2.6, amplitude: 0.8, source: 'analyser', token: 9 });
    rig.startSpeech('soon', 2.0, () => state);
    rig.update(1 / 60, 1 / 60);
    const speech = rig.getSpeechState();
    expect(speech.active).toBe(true);
    expect(speech.duration).toBeCloseTo(2.6, 9);
    expect(speech.elapsed).toBeCloseTo(0.3, 9);
    expect(speech.amplitudeSource).toBe('analyser');
    expect(speech.amplitude).toBeCloseTo(0.8, 9);
  });
});

// ---------------------------------------------------------------------------
// 9. Rig: internal clock, legacy say(), and hard stops
// ---------------------------------------------------------------------------

describe('GafferRig — internal clock, legacy say() and hard stops', () => {
  it('advances caption speech with its own dt clock when no playback clock is supplied', () => {
    const rig = makeRig();
    rig.startSpeech('soon', 1.0);
    expect(rig.getSpeechState().clock).toBe('internal');
    expect(rig.getSpeechState().active).toBe(true);
    simulate(rig, 0.5);
    const mid = rig.getSpeechState();
    expect(mid.active).toBe(true);
    expect(mid.elapsed).toBeCloseTo(0.5, 3);
    expect(mid.remaining).toBeCloseTo(0.5, 3);
    expect(rig.talkTime).toBeGreaterThan(0.3);
    expect(mid.clock).toBe('internal');
    expect(mid.amplitude).toBeNull();
    expect(mid.target.open).toBeCloseTo(mid.plannedTarget.open, 9);
    expect(mid.viseme).toBe(sampleSpeech(planSpeech('soon', 1.0), mid.elapsed).viseme);
    // No wall-clock influence in the deterministic test mode.
    simulate(rig, 0.55);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.talkTime).toBe(0);
    expect(rig.getSpeechState().lastStop).toBe('ended');
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).teeth.visible).toBe(false);
  });

  it('keeps legacy say(duration) working: talks, then shuts by itself', () => {
    const rig = makeRig();
    rig.say(0.8);
    let speech = rig.getSpeechState();
    expect(speech.active).toBe(true);
    expect(speech.source).toBe('legacy');
    expect(speech.caption).toBe('');
    expect(speech.clock).toBe('internal');
    expect(rig.talkTime).toBeCloseTo(0.8, 9);

    let peakOpen = 0;
    simulate(rig, 0.32, 0, 1 / 60, () => {
      peakOpen = Math.max(peakOpen, rig.getSpeechState().mouth.open);
    });
    speech = rig.getSpeechState();
    expect(speech.active).toBe(true);
    expect(peakOpen).toBeGreaterThan(0.15);
    expect(rig.reaction).toBe('idle');

    simulate(rig, 0.6, 0.32);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.talkTime).toBe(0);
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).teeth.visible).toBe(false);
  });

  it('lets a legacy say() extend caption-less talk but never overwrite a caption cue', () => {
    const rig = makeRig();
    rig.say(0.5);
    simulate(rig, 0.2);
    expect(rig.talkTime).toBeCloseTo(0.3, 2);
    rig.say(0.8);
    expect(rig.talkTime).toBeCloseTo(0.8, 9); // same max(remaining, duration) rule as before
    expect(rig.getSpeechState().source).toBe('legacy');

    const captionRig = makeRig();
    const state = clockState({ duration: 2 });
    captionRig.startSpeech('soon', 2, () => state);
    captionRig.say(3);
    const speech = captionRig.getSpeechState();
    expect(speech.source).toBe('caption');
    expect(speech.caption).toBe('soon');
    expect(speech.duration).toBe(2);
    expect(speech.active).toBe(true);
  });

  it('stopSpeech()/stopSay() shuts the mouth synchronously even mid-vowel', () => {
    const rig = makeRig();
    const state = clockState({ duration: 2 });
    const plan = planSpeech('gaffer', 2); // A vowel in the middle
    state.currentTime = midOf(plan, 1);
    rig.startSpeech('gaffer', 2, () => state);
    rig.update(1 / 60, 1 / 60);
    // Open the mouth over several frames at the vowel.
    for (let i = 0; i < 6; i += 1) rig.update(1 / 60, (i + 2) / 60);
    expect(rig.getSpeechState().mouth.open).toBeGreaterThan(0.2);
    expect(parts(rig).teeth.visible).toBe(true);

    rig.stopSpeech('interrupted');
    let speech = rig.getSpeechState();
    expect(speech.active).toBe(false);
    expect(rig.talkTime).toBe(0);
    expect(speech.mouth.open).toBe(0);
    expect(speech.mouth.height).toBeCloseTo(0.24, 9);
    expect(speech.target).toEqual(REST_MOUTH_TARGET);
    expect(speech.viseme).toBe('rest');
    expect(speech.clock).toBe('none');
    expect(speech.lastStop).toBe('interrupted');
    expect(parts(rig).teeth.visible).toBe(false);
    expect(parts(rig).mouth.scale.y).toBeCloseTo(0.24, 9);

    // stopSay() is the same hard stop, and calling either while idle is safe.
    rig.startSpeech('soon', 1.0);
    simulate(rig, 0.2);
    rig.stopSay();
    speech = rig.getSpeechState();
    expect(speech.active).toBe(false);
    expect(speech.mouth.open).toBe(0);
    expect(speech.lastStop).toBe('ended');
    expect(() => rig.stopSpeech('manual')).not.toThrow();
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).mouth.scale.y).toBeCloseTo(0.24, 9);
  });

  it('closes speech when the page is hidden', () => {
    const rig = makeRig();
    rig.startSpeech('soon', 1.0);
    simulate(rig, 0.2);
    expect(rig.getSpeechState().active).toBe(true);
    vi.stubGlobal('document', {
      hidden: true,
      createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }),
    });
    rig.update(1 / 60, 0.25);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().lastStop).toBe('hidden');
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).teeth.visible).toBe(false);
  });

  it('advances legacy talk by the wall gap after a paused rAF (hidden-tab return)', () => {
    const rig = new GafferRig(CREW_KITS[0], { seed: 99, wallClock: true });
    rig.say(1.0);
    const now = vi.spyOn(performance, 'now');
    now.mockReturnValue(1000);
    rig.update(1 / 60, 0.016);
    expect(rig.getSpeechState().active).toBe(true);
    now.mockReturnValue(1000 + 500); // half a second later (tab was hidden)
    rig.update(1 / 60, 0.032);
    expect(rig.getSpeechState().active).toBe(true);
    expect(rig.getSpeechState().elapsed).toBeGreaterThanOrEqual(0.5);
    now.mockReturnValue(1000 + 2500); // 2 s gap: the 1 s talk must be over
    rig.update(1 / 60, 0.048);
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().mouth.open).toBe(0);
    expect(parts(rig).teeth.visible).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 10. Rig: reactions, blink, idle life
// ---------------------------------------------------------------------------

describe('GafferRig — reactions and priority at the rig level', () => {
  it('keeps the existing wave/cheer/point/nod/shrug poses readable', () => {
    const wave = makeRig();
    wave.react('wave', 2.4);
    simulate(wave, 0.7);
    expect(wave.reaction).toBe('wave');
    expect(parts(wave).armRight.rotation.z).toBeGreaterThan(1.8);
    expect(parts(wave).armLeft.rotation.z).toBeGreaterThan(-0.5);
    expect(wave.getAnimationState().browRaise).toBeGreaterThan(0.03);

    const cheer = makeRig();
    cheer.react('cheer', 2.4);
    let maxBounce = 0;
    simulate(cheer, 0.8, 0, 1 / 60, () => {
      maxBounce = Math.max(maxBounce, parts(cheer).root.position.y);
    });
    expect(cheer.reaction).toBe('cheer');
    expect(parts(cheer).armLeft.rotation.z).toBeLessThan(-1.8);
    expect(parts(cheer).armRight.rotation.z).toBeGreaterThan(1.8);
    expect(maxBounce).toBeGreaterThan(0.025);
    expect(cheer.getAnimationState().browRaise).toBeGreaterThan(0.06);

    const point = makeRig();
    point.react('point', 2.0);
    simulate(point, 0.7);
    expect(point.reaction).toBe('point');
    expect(parts(point).armRight.rotation.z).toBeGreaterThan(1.0);
    expect(parts(point).armRight.rotation.z).toBeLessThan(2.0);
    expect(parts(point).armLeft.rotation.z).toBeGreaterThan(-0.5);

    const shrug = makeRig();
    shrug.react('shrug', 2.0);
    let maxArmY = 0;
    simulate(shrug, 0.8, 0, 1 / 60, () => {
      maxArmY = Math.max(maxArmY, parts(shrug).armLeft.position.y);
    });
    expect(shrug.reaction).toBe('shrug');
    expect(parts(shrug).armLeft.rotation.z).toBeLessThan(-0.5);
    expect(parts(shrug).armRight.rotation.z).toBeGreaterThan(0.5);
    expect(maxArmY).toBeGreaterThan(2.19);
    expect(shrug.getAnimationState().browRaise).toBeGreaterThan(0.06);

    const nod = makeRig();
    nod.react('nod', 2.0);
    simulate(nod, 0.3);
    const pitches: number[] = [];
    simulate(nod, 0.7, 0.3, 1 / 60, () => pitches.push(parts(nod).head.rotation.x));
    expect(nod.reaction).toBe('nod');
    expect(range(pitches)).toBeGreaterThan(0.05);
    expect(parts(nod).armRight.rotation.z).toBeLessThan(0.5);
  });

  it('preempts a small gesture with wave/cheer immediately (e2e reaction contract)', () => {
    const rig = makeRig();
    rig.react('point', 1.1);
    expect(rig.reaction).toBe('point');
    rig.react('wave', 2.4);
    expect(rig.reaction).toBe('wave'); // preempts, so the cue poll sees "wave" at once
    expect(rig.getAnimationState().reactionQueue).toEqual([]);
    // While the wave is active, a lower-priority nod waits instead of replacing it.
    rig.react('nod', 1.0);
    expect(rig.reaction).toBe('wave');
    expect(rig.getAnimationState().reactionQueue).toEqual([{ reaction: 'nod', duration: 1.0 }]);
    simulate(rig, 2.5);
    expect(rig.reaction).toBe('nod');
  });

  it('refreshes the same reaction instead of restarting it', () => {
    const rig = makeRig();
    rig.react('wave', 1.0);
    simulate(rig, 0.4);
    const before = rig.getAnimationState().reactionGeneration;
    rig.react('wave', 1.5);
    const after = rig.getAnimationState();
    expect(after.reactionGeneration).toBe(before);
    expect(after.reactionRemaining).toBeCloseTo(1.5, 9);
    simulate(rig, 1.2);
    expect(rig.reaction).toBe('wave');
    simulate(rig, 0.5);
    expect(rig.reaction).toBe('idle');
  });

  it('blends preemptions smoothly instead of snapping arms, brows or head', () => {
    const rig = makeRig();
    rig.react('nod', 2.0);
    simulate(rig, 0.4);
    const armBefore = parts(rig).armRight.rotation.z;
    const browBefore = rig.getAnimationState().browRaise;
    rig.react('cheer', 1.6); // preempts nod
    expect(rig.reaction).toBe('cheer');
    const armDeltas: number[] = [];
    const browDeltas: number[] = [];
    const headDeltas: number[] = [];
    let prevArm = armBefore;
    let prevBrow = browBefore;
    let prevPitch = rig.getAnimationState().headPitch;
    simulate(rig, 0.5, 0.4, 1 / 60, () => {
      const state = rig.getAnimationState();
      const arm = parts(rig).armRight.rotation.z;
      armDeltas.push(Math.abs(arm - prevArm));
      browDeltas.push(Math.abs(state.browRaise - prevBrow));
      headDeltas.push(Math.abs(state.headPitch - prevPitch));
      prevArm = arm;
      prevBrow = state.browRaise;
      prevPitch = state.headPitch;
    });
    expect(Math.max(...armDeltas)).toBeLessThan(0.55);
    expect(Math.max(...browDeltas)).toBeLessThan(0.03);
    expect(Math.max(...headDeltas)).toBeLessThan(0.025);
    expect(Math.min(...armDeltas)).toBeGreaterThan(0);
    // ...and the cheer still arrives clearly within half a second.
    expect(parts(rig).armRight.rotation.z).toBeGreaterThan(1.5);
    expect(rig.getAnimationState().browRaise).toBeGreaterThan(0.05);
  });

  it('drops stale queued reactions and relaxes gently back to idle', () => {
    const rig = makeRig();
    rig.react('cheer', 3.0);
    rig.react('shrug', 1.0);
    simulate(rig, 3.3);
    expect(rig.reaction).toBe('idle');
    // After the pose ends the arms ease back down rather than jumping.
    const armStart = parts(rig).armRight.rotation.z;
    simulate(rig, 0.15);
    const armMid = parts(rig).armRight.rotation.z;
    expect(armMid).toBeLessThan(armStart);
    expect(armStart - armMid).toBeLessThan(1.0);
    simulate(rig, 1.2);
    expect(parts(rig).armRight.rotation.z).toBeCloseTo(0.16, 1);
    expect(parts(rig).armLeft.rotation.z).toBeCloseTo(-0.16, 1);
  });
});

describe('GafferRig — blinking and idle life', () => {
  it('blinks on the seeded irregular schedule and actually closes the eyes', () => {
    const seed = 12345;
    const rig = makeRig(seed);
    const events = generateBlinkSchedule(seed, 12);
    const first = events[0];
    // Simulate to just before the first blink: eyes open.
    const before = simulate(rig, first.at - 0.05);
    expect(rig.getAnimationState().blink).toBeLessThan(0.05);
    expect(parts(rig).eyeLeft.scale.y).toBeGreaterThan(0.95);
    // Simulate to the bottom of the blink: eyes closed.
    const bottom = first.at + first.duration * 0.38;
    simulate(rig, bottom - before, before);
    expect(rig.getAnimationState().blink).toBeGreaterThan(0.98);
    expect(parts(rig).eyeLeft.scale.y).toBeLessThan(0.2);
    expect(parts(rig).eyeRight.scale.y).toBeLessThan(0.2);
    expect(parts(rig).eyeLeft.scale.y).toBeCloseTo(parts(rig).eyeRight.scale.y, 9);
    expect(parts(rig).eyeLeft.scale.y).toBeGreaterThanOrEqual(BLINK_CLOSED_SCALE * 0.9);
    // After the blink: eyes open again.
    simulate(rig, first.duration * 0.7, bottom);
    expect(rig.getAnimationState().blink).toBeLessThan(0.05);
    expect(parts(rig).eyeLeft.scale.y).toBeGreaterThan(0.95);
  });

  it('is deterministic per seed and differs between seeds', () => {
    const blinkSeries = (seed: number): { blink: number[]; eye: number[] } => {
      const rig = makeRig(seed);
      const blink: number[] = [];
      const eye: number[] = [];
      simulate(rig, 14, 0, 1 / 60, () => {
        blink.push(rig.getAnimationState().blink);
        eye.push(parts(rig).eyeLeft.scale.y);
      });
      return { blink, eye };
    };
    const a = blinkSeries(111);
    const b = blinkSeries(111);
    const c = blinkSeries(222);
    expect(a).toEqual(b);
    expect(a.blink).not.toEqual(c.blink);
    expect(a.blink.some((value, i) => Math.abs(value - c.blink[i]) > 0.2)).toBe(true);
  });

  it('blinks irregularly over 30 s — not the old fixed 4.2 s metronome', () => {
    const rig = makeRig(2468);
    const peaks: number[] = [];
    let previous = 0;
    let time = 0;
    simulate(rig, 30, 0, 1 / 60, () => {
      time += 1 / 60;
      const blink = rig.getAnimationState().blink;
      if (blink > 0.9 && previous <= 0.9) peaks.push(time);
      previous = blink;
    });
    expect(peaks.length).toBeGreaterThanOrEqual(3);
    expect(peaks.length).toBeLessThanOrEqual(12);
    const gaps: number[] = [];
    for (let i = 1; i < peaks.length; i += 1) gaps.push(Math.round((peaks[i] - peaks[i - 1]) * 10) / 10);
    // The gaps are all within the seeded range and not all copies of ~4.2 s.
    for (const gap of gaps) {
      expect(gap).toBeGreaterThan(1.2);
      expect(gap).toBeLessThanOrEqual(6.8);
    }
    expect(new Set(gaps.map((gap) => Math.round(gap * 2) / 2)).size).toBeGreaterThan(1);
    // At least one gap is clearly far from the old fixed 4.2 s period.
    expect(gaps.some((gap) => Math.abs(gap - 4.2) > 0.9)).toBe(true);
  });

  it('keeps natural idle motion alive: bob, breathing, head drift, gaze and brows', () => {
    const rig = makeRig(7);
    const rootY: number[] = [];
    const headY: number[] = [];
    const headYaw: number[] = [];
    const headRoll: number[] = [];
    const gaze: number[] = [];
    const brow: number[] = [];
    const armX: number[] = [];
    simulate(rig, 8, 0, 1 / 60, () => {
      rootY.push(parts(rig).root.position.y);
      headY.push(parts(rig).head.position.y);
      headYaw.push(parts(rig).head.rotation.y);
      headRoll.push(parts(rig).head.rotation.z);
      brow.push(rig.getAnimationState().browRaise);
      armX.push(parts(rig).armRight.rotation.x);
      const gazeNow = rig.getAnimationState().gazeYaw;
      gaze.push(gazeNow);
    });
    expect(range(rootY)).toBeGreaterThan(0.015); // slow bob + breathing
    expect(range(rootY)).toBeLessThan(0.08);
    expect(range(headY)).toBeGreaterThan(0.006); // head rides the breath
    expect(range(headYaw)).toBeGreaterThan(0.06); // look-around drift
    expect(range(headRoll)).toBeGreaterThan(0.02);
    expect(range(gaze)).toBeGreaterThan(0.07); // eye drift / saccades
    expect(range(brow)).toBeGreaterThan(0.006); // brow micro-movement
    expect(range(armX)).toBeGreaterThan(0.02); // shoulder breathing
    expect(rig.reaction).toBe('idle');
    // Smooth: no jumps between consecutive frames at 60 fps.
    let maxYawDelta = 0;
    let maxRootDelta = 0;
    for (let i = 1; i < headYaw.length; i += 1) {
      maxYawDelta = Math.max(maxYawDelta, Math.abs(headYaw[i] - headYaw[i - 1]));
      maxRootDelta = Math.max(maxRootDelta, Math.abs(rootY[i] - rootY[i - 1]));
    }
    expect(maxYawDelta).toBeLessThan(0.02);
    expect(maxRootDelta).toBeLessThan(0.01);
  });

  it('keeps eyes open and the mouth shut when no speech or reaction is active', () => {
    const rig = makeRig(31);
    simulate(rig, 1.0);
    const speech = rig.getSpeechState();
    expect(speech.active).toBe(false);
    expect(speech.viseme).toBe('rest');
    expect(speech.mouth.open).toBe(0);
    expect(parts(rig).mouth.scale.y).toBeCloseTo(0.24, 9);
    expect(parts(rig).teeth.visible).toBe(false);
    expect(rig.reaction).toBe('idle');
    expect(rig.talkTime).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 11. Debug getter contract
// ---------------------------------------------------------------------------

describe('Gaffer debug state', () => {
  it('exposes viseme, amplitude, mouth target, clock and stop reason', () => {
    const rig = makeRig();
    const state = clockState({ currentTime: 0.4, duration: 2, amplitude: 0.25, source: 'analyser' });
    rig.startSpeech('soon', 2, () => state);
    rig.update(1 / 60, 1 / 60);
    const speech = rig.getSpeechState();
    expect(speech).toMatchObject({
      active: true,
      caption: 'soon',
      source: 'caption',
      viseme: sampleSpeech(planSpeech('soon', 2), 0.4).viseme,
      amplitude: 0.25,
      amplitudeSource: 'analyser',
      clock: 'external',
      closure: false,
      lastStop: null,
    });
    expect(speech.target.open).toBeGreaterThan(0);
    expect(speech.plannedTarget.open).toBeGreaterThan(0);
    expect(speech.mouth.height).toBeCloseTo(0.24 + 0.66 * speech.mouth.open, 8);
    expect(Object.keys(speech).sort()).toEqual(
      [
        'active', 'amplitude', 'amplitudeSource', 'caption', 'clock', 'closure', 'drive', 'duration',
        'elapsed', 'lastStop', 'mouth', 'plannedTarget', 'remaining', 'segments', 'source', 'target', 'viseme',
      ].sort(),
    );

    const debug = rig.getDebugState();
    expect(debug.speech).toEqual(speech);
    expect(debug.animation.reaction).toBe('idle');
    expect(debug.animation.reactionQueue).toEqual([]);
    expect(debug.animation.seed).toBe(4242);
    expect(Array.isArray(debug.animation.nextBlinks)).toBe(true);

    rig.stopSpeech('hidden');
    expect(rig.getSpeechState().lastStop).toBe('hidden');
    expect(rig.getSpeechState().active).toBe(false);
    expect(rig.getSpeechState().viseme).toBe('rest');
    expect(rig.getSpeechState().amplitude).toBeNull();
    expect(rig.getSpeechState().amplitudeSource).toBe('none');
  });
});
