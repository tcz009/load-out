import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CREW_KITS } from '../src/game/progression';
import { GafferRig } from '../src/render/gaffer-model';
import { JIM_V3_SCALE, resetJimV3ForTests } from '../src/render/jim-v3';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const STEP = 1 / 60, GROUND = -1.1, SIZE = 0.78 * JIM_V3_SCALE;
type Side = 'L' | 'R';

/** Career's first job: from beside the van to where its doors were. */
async function walkingJim(frame = STEP) {
  const rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false });
  new THREE.Group().add(rig.root);
  rig.root.scale.setScalar(0.78);
  rig.standAt(5.8, GROUND, 3);
  rig.setFacing(0.38);
  expect(rig.walkTo({ x: 2.3, z: 5.6, yaw: 0.45 })).toBe(false); // not before he is on site
  await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
  const model = rig.root.getObjectByName('jim_v3')!;
  const at = (bone: string) => model.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3());
  let time = 0;
  const tick = () => { time += frame; rig.update(frame, time); rig.root.updateMatrixWorld(true); };
  for (let i = 0; i < 30; i += 1) tick();
  expect(rig.walkTo({ x: 2.3, z: 5.6, yaw: 0.45 })).toBe(true);
  return { rig, at, tick };
}

describe('Jim walks with planted feet', () => {
  beforeEach(() => {
    resetJimV3ForTests();
    vi.stubGlobal('self', globalThis);
    vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(0), 0));
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => jimV3WithoutPictures() }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([60, 20])('keeps each boot where it lands and always has one down, at %i frames a second', async (fps) => {
    const { rig, at, tick } = await walkingJim(1 / fps);
    const flat = { L: at('toeL').y, R: at('toeR').y };
    const down: Record<Side, THREE.Vector3 | null> = { L: null, R: null }, landings: Record<Side, number> = { L: 0, R: 0 };
    let slide = 0, sunk = 0;
    while (rig.walking) {
      tick();
      let planted = 0;
      for (const side of ['L', 'R'] as const) {
        const toe = at(`toe${side}`);
        sunk = Math.max(sunk, flat[side] - toe.y);
        if (toe.y - flat[side] > 0.008 * SIZE) { down[side] = null; continue; }
        planted += 1;
        if (!down[side]) { down[side] = toe.clone(); landings[side] += 1; }
        slide = Math.max(slide, Math.hypot(toe.x - down[side]!.x, toe.z - down[side]!.z));
      }
      expect(planted).toBeGreaterThan(0);
    }
    expect(landings.L).toBeGreaterThan(3);
    expect(landings.R).toBeGreaterThan(3);
    // Toe joint, over a whole footfall, on a 1.79 m man: the toe lifting off and settling is inside this.
    expect(slide / SIZE).toBeLessThan(0.05);
    expect(sunk / SIZE).toBeLessThan(0.02);
  });

  it('gathers speed, stops exactly on his mark facing the player, and nothing pops', async () => {
    const { rig, at, tick } = await walkingJim();
    const bones = ['hips', 'chest', 'head', 'shinL', 'shinR', 'footL', 'footR', 'handL', 'handR'];
    const last = new Map<string, { p: THREE.Vector3; d: number }>();
    let jerk = 0, top = 0, body = rig.root.position.clone(), seconds = 0;
    const speeds: number[] = [];
    for (let after = 0; after < 40; after += rig.walking ? 0 : 1) {
      tick();
      if (rig.walking) seconds += STEP;
      const speed = rig.root.position.distanceTo(body) / STEP / SIZE; body = rig.root.position.clone();
      speeds.push(speed); top = Math.max(top, speed);
      for (const bone of bones) {
        const p = at(bone), was = last.get(bone), d = was ? p.distanceTo(was.p) / SIZE : 0;
        if (was && was.d > 0) jerk = Math.max(jerk, Math.abs(d - was.d));
        last.set(bone, { p, d });
      }
    }
    expect(speeds[2]).toBeLessThan(0.1);
    expect(top).toBeGreaterThan(0.65);
    expect(top).toBeLessThan(1.1);
    expect(jerk).toBeLessThan(0.04);
    expect(seconds).toBeLessThan(4.8);
    expect(rig.root.position.x).toBeCloseTo(2.3, 2);
    expect(rig.root.position.z).toBeCloseTo(5.6, 2);
    expect(rig.root.rotation.y).toBeCloseTo(0.45, 2);
    expect(rig.root.position.y).toBe(GROUND);
  });

  it('looks where he is going, then to the player before his body has turned', async () => {
    const { rig, tick } = await walkingJim();
    const face = () => { const q = rig.root.getObjectByName('jim_v3')!.getObjectByName('head')!.getWorldQuaternion(new THREE.Quaternion()); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); };
    for (let i = 0; i < 30; i += 1) tick();
    expect(face()).toBeLessThan(rig.root.rotation.y - 0.1);
    for (let i = 0; i < 170; i += 1) tick();
    expect(rig.root.rotation.y).toBeLessThan(0.2);
    expect(face()).toBeGreaterThan(rig.root.rotation.y + 0.15);
  });

  it('a new job puts him straight back on his spot', async () => {
    const { rig, tick } = await walkingJim();
    for (let i = 0; i < 60; i += 1) tick();
    rig.standAt(7, GROUND, 3);
    rig.setFacing(0.5);
    tick();
    expect(rig.walking).toBe(false);
    expect(rig.root.position.toArray()).toEqual([7, GROUND, 3]);
    expect(rig.root.rotation.y).toBe(0.5);
  });
});
