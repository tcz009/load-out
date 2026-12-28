import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CREW_KITS } from '../src/game/progression';
import { GafferRig } from '../src/render/gaffer-model';
import { JIM_V3_CLIPS, JIM_V3_FILENAME, JIM_V3_SCALE, JIM_V3_SHA256, resetJimV3ForTests } from '../src/render/jim-v3';
import { JIM_SKIN_DIFFUSE } from '../src/render/jim-skin';
import { speechClockFromVoicePlayback } from '../src/render/gaffer-speech';
import { jimV3Glb as glb, jimV3WithoutPictures } from './jim-v3-fixture';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const voice = { event: 'truck.dispatch', currentTime: 0, duration: 2.93, playing: true, audible: true, amplitude: 0.3, source: 'analyser', token: 7 };
const CAPTION = 'Straps on. Lovely. Send it.';
const STEP = 1 / 60;

async function jim(kit = CREW_KITS[0]) {
  const parent = new THREE.Group();
  const rig = new GafferRig(kit, { seed: 5, wallClock: false });
  parent.add(rig.root);
  await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
  const model = rig.root.getObjectByName('jim_v3')!;
  const face = model.getObjectsByProperty('isMesh', true).filter((o) => (o as THREE.Mesh).morphTargetDictionary) as THREE.Mesh[];
  const morph = (name: string) => face[0].morphTargetInfluences![face[0].morphTargetDictionary![name]];
  let time = 0;
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / STEP); i += 1) { time += STEP; rig.update(STEP, time); each?.(); }
  };
  const at = (bone: string) => { rig.root.updateMatrixWorld(true); return model.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3()); };
  return { rig, model, morph, run, at };
}

describe('one Jim: the approved V3 rig beside the truck', () => {
  let fetched: string[] = [];
  beforeEach(() => {
    fetched = [];
    resetJimV3ForTests();
    vi.stubGlobal('self', globalThis);
    vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(0), 0));
    vi.stubGlobal('fetch', async (url: string) => { fetched.push(String(url)); return { ok: true, arrayBuffer: async () => jimV3WithoutPictures() }; });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('ships the exact approved rig, with its own walk', () => {
    expect(createHash('sha256').update(glb).digest('hex')).toBe(JIM_V3_SHA256);
    expect(JIM_V3_CLIPS.walk).toBe('Walk');
  });

  it('shows only V3: the old Jim is never drawn, before or after loading', async () => {
    const waiting = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false, deferDetailedTemplate: true });
    const drawn = (root: THREE.Object3D) => { const names: string[] = []; root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) names.push(o.name); }); return names; };
    expect(drawn(waiting.root)).toEqual([]);
    const { rig } = await jim();
    expect(fetched).toHaveLength(1);
    expect(fetched[0]).toContain(JIM_V3_FILENAME);
    const names = drawn(rig.root);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((name) => name.startsWith('Jim_'))).toBe(true);
    expect(rig.root.getObjectsByProperty('name', 'jim_v3')).toHaveLength(1);
  });

  it('keeps the size the camera already frames, with his feet fixed to the spot in every gesture', async () => {
    const { rig, run, at } = await jim();
    expect(1.7915 * JIM_V3_SCALE).toBeCloseTo(3.86, 1);
    rig.standAt(7, -1.1, 3);
    run(0.2);
    expect(rig.root.position.toArray()).toEqual([7, -1.1, 3]);
    const left = at('footL'), right = at('footR'), root = rig.root.position.clone();
    let reach = 0;
    for (const reaction of ['wave', 'cheer', 'point', 'nod', 'shrug'] as const) {
      rig.react(reaction, 2);
      run(3.6, () => {
        expect(rig.root.position.distanceTo(root)).toBe(0);
        expect(at('footL').distanceTo(left)).toBeLessThan(0.02);
        expect(at('footR').distanceTo(right)).toBeLessThan(0.02);
        for (const hand of ['handL', 'handR']) { const p = at(hand); reach = Math.max(reach, Math.hypot(p.x - 7, p.z - 3)); }
      });
    }
    expect(reach).toBeGreaterThan(1);
    expect(reach).toBeLessThan(1.7); // palm; the truck-side mark leaves 1.95 clear for fingers
  });

  it('still gives his opening wave when it began while he was loading', async () => {
    const parent = new THREE.Group();
    const rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false });
    parent.add(rig.root);
    rig.react('wave', 2);
    await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
    let highest = 0;
    for (let i = 1; i < 90; i += 1) {
      rig.update(STEP, i * STEP);
      rig.root.updateMatrixWorld(true);
      highest = Math.max(highest, rig.root.getObjectByName('handR')!.getWorldPosition(new THREE.Vector3()).y);
    }
    expect(highest).toBeGreaterThan(2.5);
  });

  it('gestures while idle and talking, and settles back without a jump', async () => {
    const { rig, run, at } = await jim();
    run(0.5);
    const rest = at('handR');
    let last = rest, highest = rest.y, jump = 0;
    const watch = () => { const p = at('handR'); jump = Math.max(jump, p.distanceTo(last)); last = p; highest = Math.max(highest, p.y); };
    rig.react('cheer', 2.6); // thumbs-up on "Send it"
    run(4, watch);
    expect(highest - rest.y).toBeGreaterThan(0.4);
    expect(at('handR').distanceTo(rest)).toBeLessThan(0.1);
    rig.startSpeech(CAPTION, 4, () => ({ ...voice, time: 1, duration: 4 }));
    highest = rest.y;
    run(2, watch);
    expect(highest - rest.y).toBeGreaterThan(0.15);
    expect(jump).toBeLessThan(0.3);
  });

  it('the recording drives his mouth: open on speech, shut in its silences, at its end and when it cannot be heard', async () => {
    const { rig, morph, run } = await jim();
    const state = { ...voice };
    const play = (amplitude: number, audible = true) => {
      rig.stopSpeech('manual');
      Object.assign(state, { currentTime: 0, amplitude, audible, source: audible ? 'analyser' : 'timed' });
      rig.startSpeech(CAPTION, 2.93, speechClockFromVoicePlayback(() => state, { event: 'truck.dispatch' }));
      let widest = 0;
      run(2.6, () => { state.currentTime += STEP; widest = Math.max(widest, morph('jawOpen')); });
      return widest;
    };
    expect(play(0.3)).toBeGreaterThan(0.3);
    expect(play(0)).toBeLessThan(0.02);
    expect(play(0.6, false)).toBeLessThan(0.02);
    play(0.3);
    rig.stopSpeech('ended');
    expect(morph('jawOpen')).toBe(0);
    expect(morph('mouthNarrow')).toBe(0);
    rig.say(2); // old caption-less talk has no recording behind it
    run(1, () => expect(morph('jawOpen')).toBe(0));
  });

  it('wears the look off the app icon: open eyes and a closed smile at rest, the wink and full grin with his thumbs up', async () => {
    const { rig, morph, run } = await jim();
    run(1);
    expect(morph('wink')).toBeCloseTo(0.1, 2); // one brow a touch up, both eyes open
    expect(morph('grin')).toBe(0);
    expect(morph('smile')).toBeGreaterThan(0.25);
    rig.react('cheer', 2.6);
    run(1.2);
    expect(morph('grin')).toBeGreaterThan(0.9);
    expect(morph('wink')).toBeGreaterThan(0.9);
    run(4);
    expect(morph('grin')).toBe(0);
    expect(morph('wink')).toBeCloseTo(0.1, 2);
  });

  it('moves jaw, lips, cheeks and brows while his own voice plays, and shuts his mouth after', async () => {
    const { rig, morph, run } = await jim();
    run(1);
    const quiet = morph('browUp'), high = { jawOpen: 0, grin: 0, browUp: 0 };
    let clock = 0;
    rig.startSpeech(CAPTION, 2.93, speechClockFromVoicePlayback(() => ({ ...voice, currentTime: clock, amplitude: 0.02 + 0.25 * Math.max(0, Math.sin(clock * 9)) }), { event: 'truck.dispatch' }));
    run(2.6, () => { clock += STEP; for (const key of Object.keys(high) as (keyof typeof high)[]) high[key] = Math.max(high[key], morph(key)); });
    expect(high.jawOpen).toBeGreaterThan(0.35);
    expect(high.grin).toBeGreaterThan(0.12);
    expect(high.browUp).toBeGreaterThan(quiet + 0.1); // they follow his words, but never jump about
    expect(high.browUp).toBeLessThan(quiet + 0.4);
  });

  it('can still light his skin: the line his shading replaces is in this version of three', () => {
    expect(THREE.ShaderChunk.lights_physical_pars_fragment).toContain(JIM_SKIN_DIFFUSE);
    // The lines that come with his wink and grin hook in here, before the lamps are added up.
    const code = THREE.ShaderLib.physical.fragmentShader;
    expect(code.indexOf('#include <normal_fragment_maps>')).toBeGreaterThan(code.indexOf('#include <map_fragment>'));
    expect(code.indexOf('#include <normal_fragment_maps>')).toBeLessThan(code.indexOf('#include <lights_physical_fragment>'));
    for (const chunk of ['lights_fragment_begin', 'metalnessmap_fragment', 'emissivemap_fragment'] as const) expect(THREE.ShaderLib.physical.fragmentShader).toContain(`#include <${chunk}>`);
  });

  it('is a standing pose, not a T-pose, when reduced motion freezes updates', async () => {
    const { at } = await jim();
    expect(Math.abs(at('handR').x)).toBeLessThan(1.1);
    expect(at('handR').y).toBeLessThan(2);
  });

  it('keeps the player-chosen crew kit on his vest and hat', async () => {
    const colours = async (kit = CREW_KITS[0]) => {
      const { model } = await jim(kit);
      return (model.getObjectsByProperty('isMesh', true) as THREE.Mesh[]).map((m) => (m.material as THREE.Material).userData.crewKit ?? null);
    };
    expect(new Set(await colours())).toEqual(new Set([null])); // default: approved V3 untouched
    const pink = CREW_KITS.find((k) => k.id === 'pink')!;
    expect((await colours(pink)).filter(Boolean)).toEqual(expect.arrayContaining(['vest:#ff5fa2', 'hat:#ffd52d']));
  });

  it('retries a failed download instead of showing a different Jim', async () => {
    let calls = 0;
    const good = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string) => { calls += 1; if (calls === 1) throw new Error('offline'); return good(url); });
    const { model } = await jim();
    expect(calls).toBe(2);
    expect(model).toBeTruthy();
  });
});

describe('no other Jim on the loading and result screens', () => {
  const app = read('../src/ui/app.ts');
  const css = read('../src/style.css');
  it('has no reward Jim, walk-in or face zoom on the result sheet', () => {
    for (const file of ['jim-completion.ts', 'jim-completion-plan.ts', 'jim-reward-speech.ts']) expect(existsSync(new URL(`../src/ui/${file}`, import.meta.url))).toBe(false);
    expect(app).not.toMatch(/jim-completion|jimCompletion|jimPrepared|jim-v3-completion/i);
    expect(css).not.toContain('jim-completion');
  });
  it('has no cut-out video in the comms strip when the truck is sent', () => {
    expect(app).not.toMatch(/gaffer-cinematic|GafferCinematic/);
  });
  it('stands him on the road, not hovering at deck height', () => {
    expect(read('../src/render/scene-controller.ts')).toContain('this.gaffer.standAt(mark.x, GROUND_Y, mark.z)');
  });
  it('still lets his dispatch line finish before the result sheet, within the old 3.5 s limit', () => {
    expect(app).toMatch(/requestCues\(\['truck\.dispatch'\]\);[\s\S]{0,200}dispatchLineDone = this\.waitForDispatchLine\(\)/);
    expect(app).toMatch(/dispatchLineDone;\s+this\.later\(\(\) => \{ void done\.then/);
    expect(app).toMatch(/3500/);
  });
});
