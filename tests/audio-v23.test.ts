import { describe, expect, it } from 'vitest';
import { GAFFER_VOICE_CLIPS } from '../src/game/voice-clips';
import {
  DEFAULT_AUDIO_PREFERENCES,
  DEFAULT_YARD_FALLBACKS,
  GAFFER_CATEGORY_FALLBACK_TEXTS,
  GAFFER_CUES,
  LIMITER_CURVE_POINTS,
  MASTER_HIGHPASS_HZ,
  MASTER_KNEE,
  MASTER_LIMIT,
  SEAM_BRIDGE_MS,
  VOICE_AMPLITUDE_GAIN,
  YARD_SOUNDS,
  YARD_SYNTH_LOOP_KINDS,
  applySeamBridgeToChannels,
  buildLimiterCurve,
  computeEffectiveGains,
  defaultYardFallback,
  measureSeam,
  resolveGafferFallbackClip,
  seamBridgeFrames,
  softLimitSample,
  timedSpeechEnvelope,
  validateGafferFallbackMap,
  type SfxName,
} from '../src/game/audio';

const SFX_NAMES: readonly SfxName[] = [
  'click',
  'select',
  'place',
  'invalid',
  'rotate',
  'tip',
  'undo',
  'pickup',
  'strap',
  'horn',
  'doors',
  'tailLift',
  'wheels',
  'complete',
  'star',
  'rankUp',
  'tick',
  'drop',
];

// ===========================================================================
// 1. Graceful fallback maps (v2.3)
// ===========================================================================

describe('v2.3 fallback maps', () => {
  it('maps every Gaffer cue to an existing legacy clip with exact > event > category priority', () => {
    expect(validateGafferFallbackMap()).toEqual([]);
    const clips = new Set(Object.values(GAFFER_VOICE_CLIPS));
    for (const cue of GAFFER_CUES) {
      const fallback = resolveGafferFallbackClip(cue);
      expect(fallback, cue.event).not.toBeNull();
      expect(clips.has(fallback!.clip), `${cue.event} -> ${fallback!.clip}`).toBe(true);
      expect(['exact', 'event', 'category']).toContain(fallback!.kind);
    }
    // All 8 pack categories are covered by the category map.
    const categories = [...new Set(GAFFER_CUES.map((cue) => cue.category))].sort();
    expect(categories).toHaveLength(8);
    for (const category of categories) {
      expect(GAFFER_CATEGORY_FALLBACK_TEXTS[category], category).toBeTruthy();
      expect(GAFFER_VOICE_CLIPS[GAFFER_CATEGORY_FALLBACK_TEXTS[category]], category).toBeTruthy();
    }
    // Exact caption match wins: placement.perfect is literally "Lovely jubbly!".
    const perfect = GAFFER_CUES.find((cue) => cue.event === 'placement.perfect');
    expect(resolveGafferFallbackClip(perfect!)).toMatchObject({ kind: 'exact', clip: 'aedc9205ae5f.m4a' });
    // Event override wins over the category line for shift.start.
    const shift = GAFFER_CUES.find((cue) => cue.event === 'shift.start');
    expect(resolveGafferFallbackClip(shift!)).toMatchObject({ kind: 'event', clip: 'e0cbbb749112.m4a' });
    // A plain banter/mistake cue uses its category line.
    const radio = GAFFER_CUES.find((cue) => cue.event === 'banter.radio');
    expect(resolveGafferFallbackClip(radio!)).toMatchObject({ kind: 'category', text: GAFFER_CATEGORY_FALLBACK_TEXTS.banter });
    const blocked = GAFFER_CUES.find((cue) => cue.category === 'mistake' && !cue.event.startsWith('placement'));
    expect(blocked).toBeDefined();
    expect(resolveGafferFallbackClip(blocked!)).toMatchObject({ kind: 'category', text: GAFFER_CATEGORY_FALLBACK_TEXTS.mistake });
    // Unknown event/category: safe null (caller falls back to a text-only caption hold).
    expect(resolveGafferFallbackClip({ event: 'nope', category: 'nope', caption: 'nope' })).toBeNull();
    expect(resolveGafferFallbackClip({ event: 'custom', category: 'banter', caption: 'not a legacy line' })?.kind).toBe('category');
  });

  it('covers every machine and kit sound with valid fallback plans and none for ambience or animals', () => {
    const nonVenue = YARD_SOUNDS.filter((row) => !/^(venue|animal)\./.test(row.id))
      .map((row) => row.id)
      .sort();
    expect(nonVenue).toHaveLength(57);
    expect(Object.keys(DEFAULT_YARD_FALLBACKS).sort()).toEqual(nonVenue);
    expect(Object.keys(DEFAULT_YARD_FALLBACKS).some((id) => id.startsWith('venue.'))).toBe(false);
    for (const row of YARD_SOUNDS) {
      const plan = defaultYardFallback(row.id);
      // No made-up noise can stand in for a bark: a missing one stays quiet.
      if (/^(venue|animal)\./.test(row.id)) {
        expect(plan, row.id).toBeUndefined();
        continue;
      }
      expect(plan, row.id).toBeDefined();
      if (row.loop) {
        expect(plan?.synthLoop, row.id).toBeDefined();
        expect(YARD_SYNTH_LOOP_KINDS).toContain(plan!.synthLoop);
        expect(plan?.sfx, row.id).toBeUndefined();
      } else {
        expect(plan?.sfx, row.id).toBeDefined();
        expect(SFX_NAMES).toContain(plan!.sfx as SfxName);
      }
    }
    // Short aliases resolve to the same plans; unknown ids return undefined.
    expect(defaultYardFallback('diesel_idle')?.synthLoop).toBe('engine-diesel');
    expect(defaultYardFallback('van_horn')?.sfx).toBe('horn');
    expect(defaultYardFallback('ratchet')?.sfx).toBe('strap');
    expect(defaultYardFallback('nope')).toBeUndefined();
  });
});

// ===========================================================================
// 2. Loop seam bridge (v2.3)
// ===========================================================================

describe('v2.3 loop seam bridge (pure DSP)', () => {
  it('uses an 8 ms bridge window in samples for the supplied 44.1 kHz loops', () => {
    expect(SEAM_BRIDGE_MS).toBe(8);
    expect(seamBridgeFrames(44100)).toBe(353);
    expect(seamBridgeFrames(1000)).toBe(8);
    expect(seamBridgeFrames(48000)).toBe(384);
    expect(seamBridgeFrames(44100, 16)).toBe(706);
    expect(seamBridgeFrames(Number.NaN)).toBe(0);
    expect(seamBridgeFrames(44100, 0)).toBe(2);
  });

  it('removes a synthetic seam step without touching the head, body or loop period', () => {
    const frames = 4000;
    const bridge = seamBridgeFrames(1000); // 8 samples
    const input = new Float32Array(frames);
    for (let i = 0; i < frames; i += 1) input[i] = 0.2 * Math.sin(i * 0.05);
    for (let i = frames - 30; i < frames; i += 1) input[i] += 0.12; // step at the loop boundary
    const before = measureSeam(input, frames, bridge);
    expect(before.seamJump).toBeGreaterThan(0.04);
    expect(before.maxAdjacentInBridge).toBeGreaterThan(0);

    const out = applySeamBridgeToChannels(input, frames, bridge);
    expect(out.length).toBe(frames); // loop period / loopEnd unchanged
    const after = measureSeam(out, frames, bridge);
    // The wrap step is exactly zero: last sample equals the first sample of the head.
    expect(after.seamJump).toBe(0);
    expect(out[frames - 1]).toBe(input[0]);
    expect(out[0]).toBe(input[0]);
    // The bridge is much smoother than the original discontinuity.
    expect(after.maxAdjacentInBridge).toBeLessThan(before.seamJump);
    expect(after.maxAdjacentInBridge).toBeLessThanOrEqual(after.maxAdjacentFull);
    // Head and body are byte-identical; only the last `bridge` samples were morphed.
    expect(out[1]).toBe(input[1]);
    expect(out[100]).toBe(input[100]);
    expect(out[frames - bridge - 1]).toBe(input[frames - bridge - 1]);
    expect(out[frames - 2]).not.toBe(input[frames - 2]);
    expect(out[frames - 4]).not.toBe(input[frames - 4]);
    // The tail's overall energy is retained to a sensible degree (window blend, not a hard gate).
    let energyIn = 0;
    let energyOut = 0;
    for (let i = frames - bridge; i < frames; i += 1) {
      energyIn += input[i] * input[i];
      energyOut += out[i] * out[i];
    }
    expect(energyOut).toBeGreaterThan(0);
    expect(energyOut).toBeLessThan(energyIn * 4);
  });

  it('falls back to a plain copy for tiny buffers or windows; measureSeam handles edges', () => {
    const tiny = new Float32Array([0.5, -0.2, 0.1, 0.4, 0.3, 0.2]);
    const copy = applySeamBridgeToChannels(tiny, tiny.length, 100);
    expect(Array.from(copy)).toEqual(Array.from(tiny)); // bridge clamped to frames/4 < 2 -> unchanged
    expect(copy).not.toBe(tiny);
    const shorter = applySeamBridgeToChannels(tiny, 4, 2);
    expect(Array.from(shorter)).toEqual(Array.from(tiny.subarray(0, 4)));
    const empty = applySeamBridgeToChannels(new Float32Array(0), 0, 8);
    expect(empty.length).toBe(0);
    expect(measureSeam(new Float32Array(0), 0).seamJump).toBe(0);
    expect(measureSeam(new Float32Array([0.2]), 1).loopFrames).toBe(1);
    // A clean, continuous loop needs no change: bridge of an adjacent sine changes only the last window.
    const clean = new Float32Array(1000);
    for (let i = 0; i < clean.length; i += 1) clean[i] = 0.3 * Math.sin((i / clean.length) * 2 * Math.PI);
    const bridged = applySeamBridgeToChannels(clean, clean.length, 8);
    expect(measureSeam(bridged, clean.length, 8).seamJump).toBe(0);
    expect(measureSeam(clean, clean.length, 0).seamJump).toBeLessThan(0.01);
  });
});

// ===========================================================================
// 3. Master limiter / clip safety (v2.3)
// ===========================================================================

describe('v2.3 master limiter and clip safety (pure)', () => {
  it('is unity below the knee, odd, monotonic and bounded by the 0.95 ceiling', () => {
    expect(MASTER_LIMIT).toBe(0.95);
    expect(MASTER_KNEE).toBe(0.65);
    expect(MASTER_HIGHPASS_HZ).toBe(30);
    expect(LIMITER_CURVE_POINTS).toBe(4097);
    for (const x of [-0.65, -0.4, -0.1, 0, 0.1, 0.4, 0.65]) {
      expect(softLimitSample(x)).toBeCloseTo(x, 12); // small signals pass untouched
    }
    for (const x of [-100, -5, -1.5, -0.9, -0.7, 0.7, 0.9, 1.5, 5, 100]) {
      const y = softLimitSample(x);
      expect(Math.abs(y)).toBeLessThanOrEqual(MASTER_LIMIT + 1e-12);
      expect(Math.abs(y)).toBeGreaterThanOrEqual(MASTER_KNEE);
      expect(Math.sign(y)).toBe(Math.sign(x));
      expect(softLimitSample(-x)).toBeCloseTo(-y, 12); // odd symmetry
    }
    expect(softLimitSample(1)).toBeCloseTo(0.95, 10);
    expect(softLimitSample(1e6)).toBeCloseTo(0.95, 10);
    let previous = -Infinity;
    for (let x = -2; x <= 2; x += 0.005) {
      const y = softLimitSample(x);
      expect(y).toBeGreaterThanOrEqual(previous - 1e-12);
      previous = y;
    }
    const curve = buildLimiterCurve();
    expect(curve).toHaveLength(4097);
    expect(curve[0]).toBeCloseTo(-0.95, 6);
    expect(curve[2048]).toBeCloseTo(0, 12);
    expect(curve[4096]).toBeCloseTo(0.95, 6);
    let maxAbs = 0;
    for (const value of curve) maxAbs = Math.max(maxAbs, Math.abs(value));
    expect(maxAbs).toBeLessThanOrEqual(0.95 + 1e-6);
    expect(buildLimiterCurve(513).length).toBe(513);
  });

  it('keeps the worst-case sum of five full-scale buses at max sliders below 0.95 (no clipping)', () => {
    const maxed = {
      ...DEFAULT_AUDIO_PREFERENCES,
      masterVolume: 1,
      musicVolume: 1,
      sfxVolume: 1,
      ambienceVolume: 1,
      voiceVolume: 1,
      muteAll: false,
    };
    const gains = computeEffectiveGains(maxed);
    expect(gains).toEqual({ master: 1, music: 1, sfx: 1, ambience: 1, voice: 1 });
    // music + sfx one-shot + loop (also sfxVolume) + ambience + voice = 5 full-scale buses in phase.
    const worstCaseSum = gains.music + gains.sfx + gains.sfx + gains.ambience + gains.voice;
    expect(worstCaseSum).toBe(5);
    let peak = 0;
    let clampedSamples = 0;
    const sr = 44100;
    for (let i = 0; i < sr; i += 1) {
      const t = i / sr;
      const sum = worstCaseSum * Math.sin(2 * Math.PI * 220 * t); // in-phase worst case, |sum| up to 5
      // WaveShaperNode clamps its input to [-1, 1] before the curve; softLimitSample mirrors that.
      const shaped = softLimitSample(Math.max(-1, Math.min(1, sum)));
      if (Math.abs(sum) >= 1) clampedSamples += 1;
      peak = Math.max(peak, Math.abs(shaped));
    }
    expect(clampedSamples).toBeGreaterThan(1000);
    expect(peak).toBeLessThanOrEqual(0.95);
    expect(peak).toBeGreaterThan(0.94);
    expect(20 * Math.log10(peak)).toBeLessThanOrEqual(-0.445); // -0.45 dBFS ceiling (20*log10(0.95) = -0.4455)
    // A quiet mix below the knee is untouched (no unnecessary distortion when not clipping).
    for (let i = 0; i < 1000; i += 1) {
      const x = 0.2 * Math.sin(i * 0.1);
      expect(softLimitSample(x)).toBeCloseTo(x, 12);
    }
  });
});

// ===========================================================================
// 4. Caption-timed voice envelope fallback (v2.3)
// ===========================================================================

describe('v2.3 voice timed envelope fallback', () => {
  it('is deterministic, zero at the edges, bounded 0..1 and positive mid-cue', () => {
    expect(VOICE_AMPLITUDE_GAIN).toBe(3);
    expect(timedSpeechEnvelope(0, 3)).toBe(0);
    expect(timedSpeechEnvelope(3, 3)).toBe(0);
    expect(timedSpeechEnvelope(-1, 3)).toBe(0);
    expect(timedSpeechEnvelope(4, 3)).toBe(0);
    expect(timedSpeechEnvelope(1, 3)).toBeGreaterThan(0.1);
    expect(timedSpeechEnvelope(1.234, 3)).toBe(timedSpeechEnvelope(1.234, 3));
    expect(timedSpeechEnvelope(0.5, 0)).toBe(0);
    let max = 0;
    for (let t = 0; t <= 3; t += 0.01) {
      const value = timedSpeechEnvelope(t, 3);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      max = Math.max(max, value);
    }
    expect(max).toBeGreaterThan(0.3);
    expect(max).toBeLessThanOrEqual(1);
  });
});
