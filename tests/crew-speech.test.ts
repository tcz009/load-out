import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Three made-up lines, so these rules never depend on who has been recorded so far.
vi.mock('../src/game/audio-data/crew-voices.json', () => ({ default: {
  'terry-start': { person: 'terry', words: 'Test line from Terry.', file: 'terry-start.m4a', seconds: 2, sha256: 'a'.repeat(64) },
  'terry-finish': { person: 'terry', words: 'Second test line from Terry.', file: 'terry-finish.m4a', seconds: 2, sha256: 'b'.repeat(64) },
  'jake-start': { person: 'jake', words: 'Nobody has recorded this one.', file: null, seconds: null, sha256: null },
  'dj-start': { person: 'dj', words: 'Test line from the DJ.', file: 'dj-start.m4a', seconds: 2, sha256: 'c'.repeat(64) },
} }));

import { ALL_GAFFER_CUES, AudioEngine, CREW_WARNING_GAP_SEC, type VoiceDelivery } from '../src/game/audio';
import { CREW_FIRST_WAIT_MS, CREW_WINDOW_MS, CrewChat } from '../src/game/crew-chat';
import { crewCue, crewLabel } from '../src/game/crew-speakers';
import { LoadOutApp } from '../src/ui/app';

class FakeAudio {
  static made: FakeAudio[] = [];
  static sources: string[] = [];
  private url = '';
  preload = ''; volume = 1; paused = true; ended = false; currentTime = 0; duration = Number.NaN;
  private on = new Map<string, Set<() => void>>();
  constructor() { FakeAudio.made.push(this); }
  get src() { return this.url; }
  set src(value: string) { this.url = value; if (value) FakeAudio.sources.push(value); }
  addEventListener(type: string, fn: () => void) { this.on.set(type, (this.on.get(type) ?? new Set()).add(fn)); }
  removeEventListener(type: string, fn: () => void) { this.on.get(type)?.delete(fn); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() {}
  removeAttribute() { this.url = ''; }
  fire(type: string) { if (type === 'ended') { this.paused = true; this.ended = true; } for (const fn of [...(this.on.get(type) ?? [])]) fn(); }
}

const engines: AudioEngine[] = [];
function setup(settings: Record<string, unknown> = {}) {
  FakeAudio.made = []; FakeAudio.sources = [];
  vi.stubGlobal('Audio', FakeAudio);
  let now = 100;
  const engine = new AudioEngine({ baseUrl: 'https://game.test/', installDebugGlobal: false, random: () => 0, clock: () => now });
  engine.setSettings({ voiceEnabled: true, subtitles: true, banterFrequency: 'normal', ...settings });
  engines.push(engine);
  const heard: (VoiceDelivery | null)[] = [];
  engine.setSpeechListener((delivery) => heard.push(delivery));
  return { engine, heard, wait: (seconds: number) => { now += seconds; }, player: () => FakeAudio.made.at(-1)! };
}
afterEach(() => { for (const engine of engines.splice(0)) engine.dispose(); vi.unstubAllGlobals(); vi.useRealTimers(); });

const WORK = 'shift.start';
const JOKE = ALL_GAFFER_CUES.find((cue) => cue.category === 'banter' && !cue.mature)!.event;

describe('who is talking', () => {
  it('leaves every Jim cue with Jim, his own folder and his own take', () => {
    for (const cue of ALL_GAFFER_CUES) {
      const { engine } = setup({ banterFrequency: 'chatty', familyFriendly: false });
      const delivery = engine.requestVoice([cue.event], { force: true });
      expect(delivery, cue.event).toMatchObject({ speaker: 'gaffer', caption: cue.caption, file: cue.takes[0].file, seconds: cue.takes[0].seconds });
      expect(delivery!.url).toBe('https://game.test/audio/packs/gaffer/' + cue.takes[0].file);
      expect(engine.getVoicePlaybackState()).toMatchObject({ event: cue.event, playing: true });
      engine.dispose();
    }
  });

  it('plays a crew line from the crew folder, with its hash in the address', () => {
    const { engine, heard } = setup();
    const delivery = engine.requestVoice(['terry-start'])!;
    expect(delivery).toMatchObject({ speaker: 'terry', audible: true, optional: true, caption: 'Test line from Terry.' });
    expect(FakeAudio.sources).toEqual(['https://game.test/audio/packs/crew/terry-start.m4a?v=aaaaaaaaaaaa']);
    expect(heard).toEqual([delivery]);
    expect(engine.getVoiceState()).toMatchObject({ speaker: 'terry', active: true, busy: false });
  });

  it('gives Jim nothing to mouth while anyone else talks', () => {
    const { engine, player } = setup();
    engine.requestVoice(['terry-start']);
    player().currentTime = 0.8;
    expect(engine.getVoicePlaybackState()).toMatchObject({ event: null, caption: '', playing: false, amplitude: 0 });
    // The scenes that draw Jim have no other voice clock.
    for (const file of ['src/forklift/forklift-frenzy.ts', 'src/touring/tour-day-job.ts'])
      expect(readFileSync(file, 'utf8')).toMatch(/voice:\s*\(\)\s*=>\s*this\.audio\.getVoicePlaybackState\(\)/);
  });
});

describe('Jim and warnings come first', () => {
  it('hands the floor to his work line at once', () => {
    const { engine, heard } = setup();
    const crew = engine.requestVoice(['terry-start']);
    const jim = engine.requestVoice([WORK]);
    expect(jim).toMatchObject({ event: WORK, speaker: 'gaffer' });
    expect(heard).toEqual([crew, null, jim]);
    expect(FakeAudio.sources.at(-1)).toContain('/packs/gaffer/');
  });

  it('lets a crew member finish before one of his jokes', () => {
    const { engine, player } = setup();
    engine.requestVoice(['terry-start']);
    expect(engine.requestVoice([JOKE])).toBeNull();
    player().fire('ended');
    expect(engine.requestVoice([JOKE])).toMatchObject({ speaker: 'gaffer' });
  });

  it('never talks over him, not even when told to', () => {
    const { engine, player, wait } = setup();
    const jim = engine.requestVoice([WORK])!;
    expect(engine.requestVoice(['terry-start'], { force: true })).toBeNull();
    player().fire('ended');
    expect(engine.requestVoice(['terry-start'])).toBeNull(); // his short pause after a line
    wait(jim.seconds + 1);
    expect(engine.requestVoice(['terry-start'])).toMatchObject({ speaker: 'terry' });
  });

  it('never uses up his gaps or cooldowns', () => {
    const { engine, player } = setup();
    engine.requestVoice(['terry-start']);
    player().fire('ended');
    expect(engine.requestVoice([WORK])).toMatchObject({ event: WORK });
  });

  it('stops for a warning sound and leaves a gap after it', () => {
    vi.stubGlobal('Audio', FakeAudio);
    const { engine, wait } = setup();
    engine.requestVoice(['terry-start']);
    // The sound itself needs a mixer; the rule must hold however it is played.
    (engine as unknown as { noteWarning(): void }).noteWarning();
    expect(engine.getVoiceState().active).toBe(false);
    wait(120);
    (engine as unknown as { noteWarning(): void }).noteWarning();
    wait(CREW_WARNING_GAP_SEC - 0.5);
    expect(engine.requestVoice(['dj-start'])).toBeNull();
    wait(1);
    expect(engine.requestVoice(['dj-start'])).toMatchObject({ speaker: 'dj' });
    const source = readFileSync('src/game/audio.ts', 'utf8');
    expect(source).toContain('if (WARNING_YARD_SOUNDS.has(id)) this.noteWarning();');
    expect(source).toContain('if (WARNING_SFX.has(name)) this.noteWarning();');
  });
});

describe('the line that ends a job', () => {
  it('is said again on the next play, and after a joke, but never over Jim or when chat is turned down', () => {
    const { engine, player, wait } = setup(), ending = { ending: true };
    expect(engine.requestVoice(['terry-start'], ending)).not.toBeNull(); player().fire('ended'); wait(8);
    expect(engine.requestVoice(['terry-start'])).toBeNull(); expect(engine.requestVoice(['terry-start'], ending)).toMatchObject({ speaker: 'terry' }); player().fire('ended'); wait(8);
    const joke = engine.requestVoice([JOKE])!; expect(engine.requestVoice(['terry-start'], ending)).toBeNull();
    player().fire('ended'); wait(joke.seconds + 2); expect(engine.requestVoice(['terry-start'], ending)).toMatchObject({ speaker: 'terry' });
    for (const banterFrequency of ['off', 'quiet']) expect(setup({ banterFrequency }).engine.requestVoice(['terry-start'], ending)).toBeNull();
  });
});

describe('settings', () => {
  it.each(['off', 'quiet'])('says nothing on %s', (banterFrequency) => {
    expect(setup({ banterFrequency }).engine.requestVoice(['terry-start'])).toBeNull();
  });
  it.each(['normal', 'chatty'])('talks on %s, once, then waits its turn', (banterFrequency) => {
    const { engine, player, wait } = setup({ banterFrequency });
    expect(engine.requestVoice(['terry-start'])).not.toBeNull();
    expect(engine.requestVoice(['dj-start'])).toBeNull();
    player().fire('ended');
    wait(60);
    expect(engine.requestVoice(['terry-start'])).toBeNull();
    expect(engine.requestVoice(['dj-start'])).not.toBeNull();
  });
  it('shows the words only with voices off, and is silent with captions off as well', () => {
    const { engine } = setup({ voiceEnabled: false });
    expect(engine.requestVoice(['terry-start'])).toMatchObject({ audible: false });
    expect(FakeAudio.sources).toEqual([]);
    expect(setup({ voiceEnabled: false, subtitles: false }).engine.requestVoice(['terry-start'])).toBeNull();
  });
});

describe('a missing recording', () => {
  it('is a caption only: nothing is fetched and nobody else speaks', () => {
    vi.useFakeTimers();
    const { engine, heard } = setup();
    const delivery = engine.requestVoice(['jake-start'])!;
    expect(delivery).toMatchObject({ speaker: 'jake', audible: false, url: '', caption: 'Nobody has recorded this one.' });
    expect(FakeAudio.sources).toEqual([]);
    vi.advanceTimersByTime(delivery.seconds * 1000 + 400);
    expect(heard).toEqual([delivery, null]);
  });
  it('says nothing at all with captions off', () => {
    expect(setup({ subtitles: false }).engine.requestVoice(['jake-start'])).toBeNull();
  });
  it('keeps the caption when a file fails to load, without trying another', () => {
    const { engine, player } = setup();
    const delivery = engine.requestVoice(['terry-start'])!;
    player().fire('error');
    expect(delivery).toMatchObject({ fallback: 'text-only', audible: false, speaker: 'terry' });
    expect(FakeAudio.sources).toHaveLength(1);
  });
});

describe('the caption', () => {
  function app() {
    const calls: string[] = [];
    const show = vi.fn();
    const target: any = Object.assign(Object.create(LoadOutApp.prototype), {
      voiceDelivery: null, crewDelivery: null, pendingCues: null, subtitles: { show, hide: () => calls.push('hide') },
      scene: new Proxy({}, { get: (_t, name) => () => calls.push('scene.' + String(name)) }), logAudio: () => {}, audio: { hushCrew() {} },
    });
    return { target, show, calls };
  }
  it('has their own name and role over it and leaves Jim alone', () => {
    const { target, show, calls } = app();
    const { engine } = setup();
    const delivery = engine.requestVoice(['terry-start'])!;
    target.onVoiceDelivery(delivery);
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0][0]).toMatchObject({ speaker: 'TERRY · SITE CREW', crew: 'terry', caption: delivery.caption });
    expect(show.mock.calls[0][0].portrait).toBeUndefined();
    expect(target.voiceDelivery).toBeNull();
    target.onVoiceDelivery(null);
    expect(calls).toEqual(['hide']); // no face, mouth or hand of his was asked to move
  });
  it('uses the job alone for people with no name', () => {
    expect(crewLabel(crewCue('dj-start')!.speaker)).toBe('DJ');
    expect(crewLabel('sound')).toBe('SOUND ENGINEER');
  });
});

describe('CrewChat', () => {
  it('waits for a gap, speaks once, and starts afresh with the shift', () => {
    vi.useFakeTimers();
    const { engine, player, wait } = setup();
    const chat = new CrewChat(engine, 'barrier');
    const jim = engine.requestVoice([WORK])!;
    chat.at('begin');
    vi.advanceTimersByTime(CREW_FIRST_WAIT_MS + 600);
    expect(engine.getVoiceState().speaker).toBe('gaffer');
    player().fire('ended'); wait(jim.seconds + 1);
    vi.advanceTimersByTime(600);
    expect(engine.getVoiceState()).toMatchObject({ speaker: 'terry', currentEvent: 'terry-start' });
    player().fire('ended'); wait(1000);
    chat.at('begin');
    vi.advanceTimersByTime(CREW_WINDOW_MS);
    expect(engine.getVoiceState().active).toBe(false);
    // The same line never comes twice running, so someone else speaks in between.
    engine.requestVoice(['dj-start']); player().fire('ended'); wait(1000);
    chat.reset(); chat.at('begin');
    vi.advanceTimersByTime(CREW_FIRST_WAIT_MS);
    expect(engine.getVoiceState().speaker).toBe('terry');
    chat.destroy();
    expect(engine.getVoiceState().active).toBe(false);
  });
  it('drops a line whose moment has passed, or that never found a gap', () => {
    vi.useFakeTimers();
    const { engine } = setup();
    const chat = new CrewChat(engine, 'barrier');
    chat.at('begin', () => false);
    vi.advanceTimersByTime(CREW_WINDOW_MS);
    expect(engine.getVoiceState().active).toBe(false);
    const request = vi.fn(() => null);
    const never = new CrewChat({ requestVoice: request, getVoiceState: engine.getVoiceState.bind(engine), stopVoice() {} } as unknown as AudioEngine, 'barrier');
    never.at('begin');
    vi.advanceTimersByTime(CREW_WINDOW_MS * 5);
    const tries = request.mock.calls.length;
    vi.advanceTimersByTime(CREW_WINDOW_MS * 5);
    expect(tries).toBeGreaterThan(5);
    expect(request).toHaveBeenCalledTimes(tries);
  });
});
