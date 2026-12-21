import { strict as assert } from 'node:assert';
import { it } from 'vitest';
import { AudioEngine, applySeamBridgeToChannels, bridgeDecodedMusic, seamBridgeFrames } from '../src/game/audio';

function decoded(rate: number) {
  const length = rate + 63;
  const channels = [0, 1].map(c => Float32Array.from({ length }, (_, i) => Math.sin(0.1 * i + c)));
  const buffer = {
    sampleRate: rate, length, duration: length / rate, numberOfChannels: 2,
    getChannelData: (i: number) => channels[i],
  } as unknown as AudioBuffer;
  return { channels, buffer };
}

for (const rate of [44100, 48000]) {
  it(`bridges stereo PCM in place at ${rate} Hz without touching the padded suffix`, () => {
    const { channels, buffer } = decoded(rate);
    const originals = channels.map(c => c.slice());
    assert.equal(bridgeDecodedMusic(buffer, 1), true);
    channels.forEach((c, i) => {
      const expected = applySeamBridgeToChannels(originals[i], rate, seamBridgeFrames(rate));
      assert.deepEqual(c.subarray(0, rate), expected);
      assert.deepEqual(c.subarray(rate), originals[i].subarray(rate));
      assert.equal(c[0], c[rate - 1]);
    });
  });
}

it('checks all channels before editing any of them', () => {
  const { channels, buffer } = decoded(48000);
  const initial = channels[0].slice();
  channels[1] = new Float32Array(1);
  assert.equal(bridgeDecodedMusic(buffer, 1), false);
  assert.deepEqual(channels[0], initial);
});

it('uses the decoded object for both pack and legacy loops, without creating another buffer', async () => {
  const engine = new AudioEngine({ autoLifecycle: false, installDebugGlobal: false });
  const pack = decoded(44100).buffer;
  const legacy = decoded(48000).buffer;
  const pending = [pack, legacy];
  const requests: string[] = [];
  let copies = 0;
  const ctx = { decodeAudioData: async () => pending.shift()!, createBuffer: () => { copies++; throw Error('copy'); } };
  const state = Object.assign(engine as unknown as {
    selectMusic(): Promise<void>;
    musicRequestedCue: string;
    playMusicAttempt(attempt: unknown, buffer: AudioBuffer): void;
  }, { ctx, musicLoadStarted: true });
  const played: AudioBuffer[] = [];
  state.playMusicAttempt = (_, b) => { played.push(b); };
  const fetchBefore = globalThis.fetch;
  try {
    globalThis.fetch = async url => {
      requests.push(String(url));
      return new Response(new Uint8Array([1]), {
        status: String(url).endsWith('/loading.m4a') ? 404 : 200,
      });
    };
    await state.selectMusic();
    state.musicRequestedCue = 'loading';
    await state.selectMusic();
    assert.equal(copies, 0);
    assert.equal(played.length, 2);
    assert.equal(played[0], pack);
    assert.equal(played[1], legacy);
    assert.match(requests[2], /doors-horn-lovely-loading-mix/);
    for (const buffer of played) {
      const channel = buffer.getChannelData(0);
      assert.equal(channel[0], channel[channel.length - 1]);
    }
    assert.equal(engine.getAudioDebugState().music.cacheBytes, legacy.length * 8);
  } finally {
    globalThis.fetch = fetchBefore;
  }
});

it('does not let a slow decode evict a newer track or undo a return to the playing cue', async () => {
  const engine = new AudioEngine({ autoLifecycle: false, installDebugGlobal: false });
  const state = Object.assign(engine as unknown as {
    selectMusic(): Promise<void>;
    musicRequestedCue: string;
    musicPlayingCue: string | null;
    loadMusicBuffer(): Promise<AudioBuffer>;
    playMusicAttempt(attempt: { logicalCue: string }): void;
  }, { ctx: {}, musicLoadStarted: true });
  const winner = decoded(48000).buffer;
  const late = decoded(44100).buffer;
  const played: string[] = [];
  state.playMusicAttempt = attempt => {
    state.musicPlayingCue = attempt.logicalCue;
    played.push(attempt.logicalCue);
  };
  let finish!: (buffer: AudioBuffer) => void;
  const slow = () => new Promise<AudioBuffer>(resolve => { finish = resolve; });
  state.loadMusicBuffer = slow;
  const first = state.selectMusic();
  state.musicRequestedCue = 'loading';
  state.loadMusicBuffer = async () => winner;
  await state.selectMusic();
  finish(late);
  await first;
  state.loadMusicBuffer = slow;
  state.musicRequestedCue = 'timed';
  const pending = state.selectMusic();
  engine.setMusicCue('loading');
  finish(late);
  await pending;
  assert.deepEqual(played, ['loading']);
  const stats = engine.getAudioDebugState().music;
  assert.equal(stats.cachedTracks, 1);
  assert.equal(stats.cacheBytes, winner.length * 8);
  assert.equal(stats.loading, false);
});
