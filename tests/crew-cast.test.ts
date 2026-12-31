import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Made-up lines, so this never depends on who has been recorded so far.
vi.mock('../src/game/audio-data/crew-voices.json', () => ({ default: {
  'terry-start': { person: 'terry', words: 'Mama made a big map.', file: 'terry-start.m4a', seconds: 2, sha256: 'a'.repeat(64) },
  'terry-finish': { person: 'terry', words: 'Nobody has recorded this one.', file: null, seconds: null, sha256: null },
  'jake-start': { person: 'jake', words: 'Mama made a big map.', file: 'jake-start.m4a', seconds: 2, sha256: 'c'.repeat(64) },
} }));

import { makeMojoCrew } from '../src/barrier/mojo-crew-actor';
import { AudioEngine } from '../src/game/audio';
import { CrewCast } from '../src/render/crew-cast';
import { CREW_SKINS, CrewSkin, FAR_DOTS, readCrewTemplate, type CrewTemplate } from '../src/render/crew-skin';
import { jimV3WithoutPictures } from './jim-v3-fixture';

class Player {
  static last: Player; src = ''; volume = 1; paused = true; ended = false; currentTime = 0; duration = 2;
  constructor() { Player.last = this; }
  addEventListener() {} removeEventListener() {} removeAttribute() {} load() {}
  play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; }
}
let model: CrewTemplate; const ends: (() => void)[] = [];
beforeAll(async () => { model = readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS.terry}`, import.meta.url))), '')); });
afterEach(() => { for (const end of ends.splice(0).reverse()) end(); vi.unstubAllGlobals(); });

function scene(settings: Record<string, unknown> = {}) {
  vi.stubGlobal('Audio', Player); let now = 100;
  const audio = new AudioEngine({ baseUrl: 'https://game.test/', installDebugGlobal: false, random: () => 0, clock: () => now });
  audio.setSettings({ voiceEnabled: true, subtitles: true, banterFrequency: 'normal', ...settings });
  const crew = makeMojoCrew('crew', 2), cast = new CrewCast(audio); cast.add('terry', crew.actors[0], model);
  ends.push(() => { cast.dispose(); crew.dispose(); audio.dispose(); });
  const face = () => cast.skin('terry')!, run = (from: number, to: number) => { let most = 0; for (let t = from; t < to; t += 1 / 60) { now += 1 / 60; Player.last && (Player.last.currentTime = t); cast.update(1 / 60); most = Math.max(most, face().mouth.open); } return most; };
  return { audio, cast, crew, face, run };
}

describe('a crew line and the face that says it', () => {
  it('moves their mouth while their own recording is heard, and shuts it after', () => {
    const s = scene(), line = s.audio.requestVoice(['terry-start'])!; expect(line.caption).toBe('Mama made a big map.');
    expect(s.run(0.01, 1.9)).toBeGreaterThan(0.25); expect(s.face().talking).toBe(true);
    s.audio.stopVoice(); s.run(1.9, 2.6); expect(s.face().talking).toBe(false); expect(s.face().mouth.open).toBe(0);
  });
  it('waits for the sound to begin', () => { const s = scene(); s.audio.requestVoice(['terry-start']); s.cast.update(1 / 60); expect(s.face().talking).toBe(false); });
  it('keeps still for a line nobody has recorded, for anyone else, and for Jim', () => {
    for (const event of ['terry-finish', 'jake-start', 'shift.start']) { const s = scene(); expect(s.audio.requestVoice([event]), event).not.toBeNull(); expect(s.run(0.01, 1.5), event).toBe(0); expect(s.face().talking).toBe(false); }
  });
  it('keeps still with the sound off, and the caption still comes', () => {
    for (const off of [{ voiceEnabled: false }, { muteAll: true }, { masterVolume: 0 }, { voiceVolume: 0 }]) { const s = scene(off); expect(s.audio.requestVoice(['terry-start'])?.caption, JSON.stringify(off)).toBe('Mama made a big map.'); expect(s.run(0.01, 1.5), JSON.stringify(off)).toBe(0); }
  });
  it('stops at once when the sound is turned off half way', () => {
    const s = scene(); s.audio.requestVoice(['terry-start']); s.run(0.01, 0.8); s.audio.setSettings({ muteAll: true }); s.run(0.8, 1.2); expect(s.face().talking).toBe(false); expect(s.face().mouth.open).toBe(0);
  });
  it('fits the shapes to the recording itself once it can be read', async () => {
    const s = scene(); let asked = ''; const rate = 24000, samples = new Float32Array(rate * 2); for (let i = rate; i < rate * 1.8; i++) samples[i] = 0.5 * Math.sin(i / 20);
    s.audio.readCrewClip = async (url) => { asked = url; return { samples, rate }; };
    s.audio.requestVoice(['terry-start']); s.run(0.01, 0.1); await new Promise((f) => setTimeout(f, 0)); await new Promise((f) => setTimeout(f, 0));
    expect(asked).toBe('https://game.test/audio/packs/crew/terry-start.m4a?v=aaaaaaaaaaaa');
    expect(s.run(0.4, 0.85)).toBeLessThan(0.03); expect(s.run(0.85, 1.8)).toBeGreaterThan(0.25); // a second of silence comes first
  });
  it('leaves Jim\'s own clock alone', () => {
    const s = scene(); s.audio.requestVoice(['shift.start']); expect(s.audio.getCrewPlaybackState()).toBeNull(); expect(s.audio.getVoicePlaybackState().playing).toBe(true);
    s.audio.stopVoice();
  });
});

describe('the lighter figure for the distance', () => {
  const eye = (away: number) => { const c = new T.PerspectiveCamera(50, 1, .1, 100); c.position.set(0, 1, away); c.updateMatrixWorld(); return c; };
  const seen = (skin: CrewSkin) => { let near = 0, far = 0; skin.root.traverseVisible((o) => { if (o instanceof T.SkinnedMesh) { const n = Math.min(o.geometry.index!.count, o.geometry.drawRange.count) / 3, whole = o.geometry.index!.count / 3; if (o.geometry.morphAttributes.position || whole > 6000) near += n; else far += n; } }); return { near, far }; };
  it('takes over when they are small in the picture, and not before', () => {
    const s = scene(), skin = s.face(); s.cast.update(1 / 60, eye(3), 1100); s.cast.update(1 / 60, eye(3), 1100);
    expect(skin.distant).toBe(false); expect(seen(skin).far).toBeLessThan(5);
    s.cast.update(1 / 60, eye(30), 1100); expect(skin.distant).toBe(true); const { near, far } = seen(skin); expect(near).toBeLessThan(5); expect(far).toBeGreaterThan(2500); expect(far).toBeLessThan(6000);
  });
  it('never draws both whole figures, not even the first time', () => { for (const m of [3, 30]) { const s = scene(), skin = s.face(); s.cast.update(1 / 60, eye(m), 1100); const { near, far } = seen(skin); expect(Math.min(near, far)).toBeLessThan(5); expect(Math.max(near, far)).toBeGreaterThan(2500); } });
  it('looks again when the picture is drawn, after the camera has cut', () => {
    const s = scene(), skin = s.face(), c = eye(30); s.cast.update(1 / 60, c, 1100); expect(skin.distant).toBe(true); c.position.z = 3; skin.root.updateMatrixWorld(true); expect(skin.distant).toBe(false);
  });
  it('goes by the real dots of the picture, not the size of the page', () => {
    const s = scene(), skin = s.face(), away = (390 * 1.8) / (2 * Math.tan(T.MathUtils.degToRad(25)) * 110); s.cast.update(1 / 60, eye(away), 390); expect(skin.distant).toBe(true); // 110 of the page, 330 real
    let any: T.Mesh | null = null; skin.root.traverseVisible((o) => { if (o instanceof T.SkinnedMesh && !/_Kit/.test(o.name)) any ??= o; });
    (any as unknown as { onBeforeRender(r: unknown): void }).onBeforeRender({ getRenderTarget: () => null, domElement: { height: 1170 } }); s.cast.update(1 / 60, eye(away), 390); expect(skin.distant).toBe(false);
  });
  it('does not flicker at the edge', () => {
    const s = scene(), skin = s.face(), edge = (1100 * 1.8) / (2 * Math.tan(T.MathUtils.degToRad(25)) * FAR_DOTS); let swaps = 0, was = skin.distant;
    for (let i = 0; i < 60; i++) { s.cast.update(1 / 60, eye(edge + Math.sin(i) * .1), 1100); if (skin.distant !== was) swaps++; was = skin.distant; } expect(swaps).toBeLessThan(2);
  });
  it('gives the full face back to whoever is talking', () => { const s = scene(); s.cast.update(1 / 60, eye(30), 1100); s.audio.requestVoice(['terry-start']); Player.last.currentTime = 0.3; s.cast.update(1 / 60, eye(30), 1100); expect(s.face().distant).toBe(false); });
});
