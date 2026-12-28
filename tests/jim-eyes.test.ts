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
      expect(left.angleTo(right)).toBeLessThan(1e-6);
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
});
