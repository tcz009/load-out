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
  const soles = () => {
    const out = new Map<string, THREE.Vector3>();
    model.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const { position, skinIndex } = o.geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        if (position.getY(i) > 0.006) continue;
        const name = o.skeleton.bones[skinIndex.getX(i)].name;
        out.set(`${name.endsWith('L') ? 'L' : 'R'}${i}`, o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(o.matrixWorld));
      }
    });
    return out;
  };
  return { rig, at, soles, tick };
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

  it.each([60, 20])('keeps every part of each sole where it touched, on the ground and never through it, at %i frames a second', async (fps) => {
    const { rig, soles, tick } = await walkingJim(1 / fps);
    const held = new Map<string, { x: number; z: number }>(), landings: Record<Side, number> = { L: 0, R: 0 };
    let worst = 0, sunk = 0, moved = 0, touches = 0;
    let before = new Map<string, THREE.Vector3>(), wasDown = { L: true, R: true };
    while (rig.walking) {
      tick();
      const now = soles(), down = { L: false, R: false };
      for (const [key, p] of now) {
        const height = (p.y - GROUND) / SIZE, side = key[0] as Side;
        sunk = Math.max(sunk, -height);
        if (height > 0.002) { held.delete(key); continue; }
        down[side] = true;
        const was = before.get(key);
        if (was && held.has(key)) { moved += Math.hypot(p.x - was.x, p.z - was.z) / SIZE; touches += 1; }
        if (!held.has(key)) held.set(key, { x: p.x, z: p.z });
        const from = held.get(key)!;
        worst = Math.max(worst, Math.hypot(p.x - from.x, p.z - from.z) / SIZE);
      }
      for (const side of ['L', 'R'] as const) if (down[side] && !wasDown[side]) landings[side] += 1;
      expect(down.L || down.R).toBe(true);
      before = now; wasDown = down;
    }
    expect(landings.L).toBeGreaterThan(2);
    expect(landings.R).toBeGreaterThan(2);
    // On a 1.79 m man: no part of a sole drifts a centimetre while it is down, and on average it holds still.
    expect(worst).toBeLessThan(0.012);
    expect((moved / touches) * fps).toBeLessThan(0.005);
    expect(sunk).toBeLessThan(0.0005);
  });

  it('straightens the standing knee, rolls off the toe, and moves unevenly like a person', async () => {
    const { rig, at, tick } = await walkingJim();
    const knees: number[] = [], heels: number[] = [], speeds: number[] = [];
    let last = at('hips');
    for (let i = 0; rig.walking; i += 1) {
      tick();
      const knee = at('shinL'), hips = at('hips');
      if (i > 70 && i < 200) {
        knees.push(180 - THREE.MathUtils.radToDeg(at('thighL').sub(knee).angleTo(at('footL').sub(knee))));
        heels.push((at('footL').y - GROUND) / SIZE);
        speeds.push(Math.hypot(hips.x - last.x, hips.z - last.z) / STEP / SIZE);
      }
      last = hips;
    }
    expect(Math.min(...knees)).toBeLessThan(20);
    expect(Math.max(...knees)).toBeGreaterThan(65);
    expect(Math.max(...heels) - Math.min(...heels)).toBeGreaterThan(0.1);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(0.2);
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
    expect(speeds[2]).toBeLessThan(0.2); // his weight goes over one boot first
    expect(top).toBeGreaterThan(0.65);
    expect(top).toBeLessThan(1.1);
    expect(jerk).toBeLessThan(0.04);
    expect(seconds).toBeLessThan(5);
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

  it('looks round at a player who moves, then steps round to them without swivelling on his boots', async () => {
    const { rig, soles, tick } = await walkingJim();
    rig.standAt(0, GROUND, 0); rig.setFacing(0); tick();
    rig.faceTo(0.3);
    for (let i = 0; i < 30; i += 1) tick();
    expect(rig.walking).toBe(false); // his head is enough for a small move
    expect(rig.root.rotation.y).toBe(0);
    rig.faceTo(1.9);
    let before = soles(), moved = 0, touches = 0, turned = false;
    for (let i = 0; i < 200; i += 1) {
      tick(); turned ||= rig.walking;
      const now = soles();
      for (const [key, p] of now) {
        const was = before.get(key)!;
        if (p.y - GROUND > 0.002 * SIZE || was.y - GROUND > 0.002 * SIZE) continue;
        moved += Math.hypot(p.x - was.x, p.z - was.z) / SIZE; touches += 1;
      }
      before = now;
    }
    expect(turned).toBe(true);
    expect(rig.walking).toBe(false);
    expect(rig.root.rotation.y).toBeCloseTo(1.9, 2);
    expect(Math.hypot(rig.root.position.x, rig.root.position.z)).toBeLessThan(0.001);
    expect((moved / touches) * 60).toBeLessThan(0.002);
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
