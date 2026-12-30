import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CREW_KITS } from '../src/game/progression';
import { GafferRig } from '../src/render/gaffer-model';
import { resetJimV3ForTests } from '../src/render/jim-v3';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const STEP = 1 / 60;

describe('Jim and his eyes', () => {
  beforeEach(() => {
    resetJimV3ForTests();
    vi.stubGlobal('self', globalThis);
    vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(0), 0));
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => jimV3WithoutPictures() }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('makes quick glances with both eyes on one thing, and his lids go up and down with them', async () => {
    const rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false }), site = new THREE.Group().add(rig.root);
    await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
    const model = rig.root.getObjectByName('jim_v3')!, head = model.getObjectByName('head')!;
    const eyes = ['eyeL', 'eyeR'].map((name) => model.getObjectByName(name)!), rest = eyes.map((eye) => eye.quaternion.clone());
    let face: THREE.Mesh | undefined;
    model.traverse((o) => { if (o instanceof THREE.Mesh && o.morphTargetDictionary?.lookDown !== undefined) face ??= o; });
    // Where each eye points, seen from his own head.
    const aim = (i: number) => new THREE.Vector3(0, 0, 1).applyQuaternion(eyes[i].quaternion.clone().multiply(rest[i].clone().invert()));
    let blinks = 0, still = 0, quick = 0, widest = 0, last = aim(0);
    for (let i = 1; i <= 40 * 60; i += 1) {
      rig.update(STEP, i * STEP); site.updateMatrixWorld(true);
      const left = aim(0), right = aim(1), speed = left.angleTo(last) / STEP;
      // Never crossed: together, or eased out by up to eight hundredths of half the opening each (eye-aim.ts).
      expect(left.x - right.x).toBeGreaterThan(-1e-6); expect(left.x - right.x).toBeLessThan(0.155); expect(Math.abs(left.y - right.y)).toBeLessThan(1e-6);
      expect(eyes[0].parent).toBe(head);
      const lid = face!.morphTargetInfluences![face!.morphTargetDictionary!.lookDown];
      expect(lid).toBeCloseTo(Math.asin(-left.y) / 0.35, 4);
      const shape = (name: string) => face!.morphTargetInfluences![face!.morphTargetDictionary![name]], shut = shape('blink');
      expect(shape('blinkArc')).toBeCloseTo(4 * shut * (1 - shut), 6); // half way down the lids ride over the ball
      if (shut > 0.4) blinks += 1;
      if (speed < 0.12) still += 1;
      if (speed > 0.8) quick += 1;
      widest = Math.max(widest, left.angleTo(new THREE.Vector3(0, 0, 1)));
      last = left;
    }
    expect(still / 2400).toBeGreaterThan(0.6);
    expect(quick).toBeGreaterThan(20);
    expect(blinks).toBeGreaterThan(5);
    expect(widest).toBeGreaterThan(0.1);
    expect(widest).toBeLessThan(0.45);
    rig.dispose();
  }, 20000);

  it('sit where Tommy chose while he looks at you, and as made when he is turned away', async () => {
    const rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false }), site = new THREE.Group().add(rig.root), camera = new THREE.PerspectiveCamera();
    await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
    const model = rig.root.getObjectByName('jim_v3')!, head = model.getObjectByName('head')!, eyes = ['eyeL', 'eyeR'].map((name) => model.getObjectByName(name)!), rest = eyes.map((eye) => eye.quaternion.clone());
    const face = [] as THREE.Mesh[]; model.traverse((o) => { if (o instanceof THREE.Mesh && o.morphTargetDictionary) face.push(o); });
    let clock = 0; const now = () => { const [l, r] = eyes.map((e, k) => new THREE.Vector3(0, 0, 1).applyQuaternion(e.quaternion.clone().multiply(rest[k].clone().invert()))); return Math.atan2(l.x, l.z) - Math.atan2(r.x, r.z); };
    const draw = (round: number) => { site.updateMatrixWorld(true); camera.position.set(Math.sin(round), 0, Math.cos(round)).multiplyScalar(3).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).add(head.getWorldPosition(new THREE.Vector3())); camera.updateMatrixWorld(true);
      face[0].onBeforeRender(null as never, null as never, camera, null as never, null as never, null as never); rig.update(STEP, (clock += STEP)); };
    const apart = (round: number) => { let sum = 0; for (let i = 0; i < 600; i += 1) { draw(round); if (i >= 120) sum += now() / 480; } return sum; };
    expect(apart(0)).toBeCloseTo((2 * 0.08) / 1.05, 2); // 28 in at rest, 20 in looking at you
    expect(Math.abs(apart(2))).toBeLessThan(0.001); // exactly as approved
    // Turned to you and away again he never snaps: the eyes take a good part of a second either way.
    const turn = (round: number) => { const was: number[] = []; for (let i = 0; i < 90; i += 1) { draw(round); was.push(now()); } return was; };
    for (const [round, whole] of [[0, 0.152], [2, 0.152]] as const) { const path = turn(round), steps = path.slice(1).map((v, i) => Math.abs(v - path[i])); expect(Math.max(...steps) / whole, 'most in one picture').toBeLessThan(0.15); const from = path[0], to = path[89], half = path.findIndex((v) => Math.abs(v - from) > Math.abs(to - from) * 0.9); expect(half, 'pictures until nearly there').toBeGreaterThan(8); expect(half).toBeLessThan(40); console.info(`eyes ${round ? 'away from' : 'towards'} the player: at most ${Math.round((Math.max(...steps) / whole) * 100)} of 100 of the way in one picture, nine tenths after ${half} pictures of 60 a second`); }
    rig.dispose();
  }, 20000);
});
