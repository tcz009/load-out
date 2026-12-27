import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_GAFFER_CUES, type AudioEngine, type VoiceDelivery } from '../src/game/audio';
import { ChapterVoice, CHAPTER_CUES } from '../src/game/chapter-voice';

const manifest = new Map(ALL_GAFFER_CUES.map(c => [c.event, c]));

function harness() {
  const state = { active: false, busy: false, mode: 'normal', voiceEnabled: true, subtitles: true, currentEvent: null as string | null, currentCaption: null as string | null, deliveries: 0 };
  const node = { hidden: false, textContent: '' };
  const request = vi.fn((events: readonly string[]) => {
    const cue = manifest.get(events[0]);
    if (!cue) return null;
    Object.assign(state, { active: true, busy: true, currentEvent: cue.event, currentCaption: cue.caption, deliveries: state.deliveries + 1 });
    return { event: cue.event, caption: cue.caption } as VoiceDelivery;
  });
  const stop = vi.fn(() => Object.assign(state, { active: false, currentEvent: null, currentCaption: null }));
  const engine = {
    hasVoiceCue: (event: string) => manifest.has(event),
    getVoiceState: () => state,
    requestVoice: request,
    stopVoice: stop,
  } as unknown as AudioEngine;
  return { state, node, request, stop, voice: new ChapterVoice(engine, node) };
}

afterEach(() => vi.useRealTimers());

describe('chapter voice mapping', () => {
  it('references only approved non-secret cues with locally registered takes', () => {
    const chapters = Object.values(CHAPTER_CUES);
    expect(chapters.map(c => Object.values(c).filter(Boolean).length)).toEqual([6, 5, 7]);
    for (const chapter of chapters) for (const event of Object.values(chapter)) {
      if (!event) continue;
      const cue = manifest.get(event)!;
      expect(cue).toBeDefined();
      // The existing short show-success celebration is optional: Quiet may omit it.
      expect(cue.optional).toBe(event === 'placement.perfect');
      expect(cue.mature).not.toBe(true);
      expect(cue.category).not.toBe('secret');
      expect(cue.takes.length).toBeGreaterThan(0);
      for (const take of cue.takes) expect(existsSync(resolve('public/audio/packs/gaffer', take.file))).toBe(true);
    }
  });

  it('speaks once per phase, retains the exact recorded caption and clears on true end', () => {
    vi.useFakeTimers();
    const { state, node, request, voice } = harness();
    voice.enter('unload', CHAPTER_CUES.nye.unload);
    vi.advanceTimersByTime(100);
    expect(node.textContent).toBe('GAFFER · '+manifest.get('tutorial.select')!.caption);
    expect(node.hidden).toBe(false);
    voice.enter('unload', CHAPTER_CUES.nye.unload);
    vi.advanceTimersByTime(200);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(['tutorial.select']);
    state.active = false;
    vi.advanceTimersByTime(100);
    expect(node.hidden).toBe(true);
    expect(node.textContent).toBe('');
    voice.destroy();
  });

  it('permits text-only subtitles, hides captions when disabled, and never requests with voice+subtitles off', () => {
    vi.useFakeTimers();
    const { state, node, request, voice } = harness();
    state.voiceEnabled = false;
    voice.enter('dispatch', 'tutorial.finish');
    vi.advanceTimersByTime(100);
    expect(request).toHaveBeenCalledTimes(1);
    expect(node.hidden).toBe(false);
    state.subtitles = false;
    vi.advanceTimersByTime(100);
    expect(node.hidden).toBe(true);
    voice.reset();
    state.busy = false;
    voice.enter('complete', 'reward.finish');
    vi.advanceTimersByTime(1000);
    expect(request).toHaveBeenCalledTimes(1);
    voice.destroy();
  });

  it('drops obsolete busy retries, does not guess a replacement, and stops only its own active voice', () => {
    vi.useFakeTimers();
    const { state, node, request, stop, voice } = harness();
    state.busy = true;
    voice.enter('unload', 'tutorial.select');
    vi.advanceTimersByTime(400);
    voice.enter('strike', null);
    state.busy = false;
    vi.advanceTimersByTime(1000);
    expect(request).not.toHaveBeenCalled();
    expect(node.hidden).toBe(true);
    voice.enter('dispatch', 'tutorial.finish');
    vi.advanceTimersByTime(100);
    expect(request).toHaveBeenCalledTimes(1);
    voice.destroy();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(node.hidden).toBe(true);
  });
  it('an immediate reaction cannot displace a pending chapter, queue behind a busy voice, or intercept controls', () => {
    vi.useFakeTimers();const {state,node,request,stop,voice}=harness();
    voice.enter('delivery','tutorial.select');expect(voice.react(['gaffer.reaction.lorry'])).toBeNull();expect(request).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);expect(request).toHaveBeenCalledTimes(1);expect(voice.react(['gaffer.reaction.lorry'])).toBeNull();
    Object.assign(state,{busy:false,active:false});vi.advanceTimersByTime(100);expect(node.hidden).toBe(true);
    expect(voice.react(['gaffer.reaction.lorry'])?.event).toBe('gaffer.reaction.lorry');expect(node.textContent).toContain('GAFFER · Steady!');
    expect(voice.react(['gaffer.reaction.fence'])).toBeNull();expect(request).toHaveBeenCalledTimes(2);
    voice.destroy();expect(stop).toHaveBeenCalledTimes(1);expect(node.hidden).toBe(true);
  });
});
