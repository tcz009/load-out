import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CREW_KITS } from '../src/game/progression';
import { FLATBEDS, FORKLIFT_LEVELS } from '../src/forklift/forklift-data';
import { frenzyJimSpot } from '../src/forklift/jim-spot';
import { GafferRig } from '../src/render/gaffer-model';
import { MUG_ON_CASE, buildJimCase, buildJimMug, teaShift } from '../src/render/jim-mug';
import { resetJimV3ForTests } from '../src/render/jim-v3';
import { SiteJim } from '../src/render/site-jim';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const STEP = 1 / 60;

async function jim() {
  const rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false }), parent = new THREE.Group().add(rig.root);
  await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
  const model = rig.root.getObjectByName('jim_v3')!, at = (name: string) => model.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
  let time = 0;
  const tick = () => { time += STEP; rig.update(STEP, time); parent.updateMatrixWorld(true); };
  return { rig, parent, model, at, tick };
}

describe('Jim and his mug of tea', () => {
  beforeEach(() => {
    resetJimV3ForTests();
    vi.stubGlobal('self', globalThis);
    vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(0), 0));
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => jimV3WithoutPictures() }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('picks it up off his case, drinks from the rim, and puts it back where it was', async () => {
    const { rig, parent, model, at, tick } = await jim();
    rig.standAt(0, 0, 0); rig.setFacing(0);
    const box = buildJimCase(), mug = buildJimMug();
    mug.position.copy(MUG_ON_CASE.position); mug.rotation.y = MUG_ON_CASE.yaw;
    box.scale.setScalar(rig.root.getObjectByName('jim-v3-rig')!.scale.x);
    parent.add(box.add(mug)); parent.updateMatrixWorld(true);
    const size = box.scale.x, spot = mug.getWorldPosition(new THREE.Vector3());
    rig.setTea(mug);
    const held = model.getObjectByName('jim-mug')!;
    let sips = 0, wasNear = false, loose = 0, last: THREE.Vector3 | null = null, jump = 0, picked = false, back = false;
    for (let i = 0; i < 60 * 60 && !back; i += 1) {
      tick();
      expect(mug.visible !== held.visible).toBe(true); // one mug, never two and never none
      if (!held.visible) { if (picked) back = true; continue; }
      picked = true;
      const here = held.getWorldPosition(new THREE.Vector3()), knuckle = at('middle1L');
      if (last) jump = Math.max(jump, here.distanceTo(last) / size); last = here;
      loose = Math.max(loose, knuckle.distanceTo(here.clone().setY(here.y + 0.054 * size)) / size);
      const rim = here.distanceTo(at('head')) / size;
      if (rim < 0.32 && !wasNear) { sips += 1; wasNear = true; }
      if (rim > 0.4) wasNear = false;
    }
    expect(picked && back).toBe(true);
    expect(sips).toBe(3);
    expect(loose).toBeLessThan(0.16); // his knuckles stay round the handle
    expect(jump).toBeLessThan(0.025);
    expect(mug.getWorldPosition(new THREE.Vector3()).distanceTo(spot)).toBeLessThan(0.001);
  });

  it('turns to his case for it when the player is standing off to one side', async () => {
    const scene = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    const site = new SiteJim(scene, { kit: CREW_KITS[0], x: 0, y: 0, z: 0, reducedMotion: false, tea: true, voice: () => ({ playing: false, event: null, caption: '' }) as never });
    await vi.waitFor(() => expect(scene.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
    camera.position.set(0, 2, 10); site.update(STEP, 0, camera);
    camera.position.set(10, 2, 10);
    let held = false;
    for (let i = 1; i < 60 * 15 && !held; i += 1) { site.update(STEP, i * STEP, camera); held = scene.getObjectByName('jim_v3')!.getObjectByName('jim-mug')?.visible === true; }
    expect(held).toBe(true);
  });

  it('never drinks while he is talking or walking, and carries it level', async () => {
    const { rig, model, tick } = await jim();
    rig.standAt(0, 0, 0); rig.setFacing(0); rig.setTea('in hand');
    const held = model.getObjectByName('jim-mug')!, up = new THREE.Vector3();
    rig.walkTo({ x: 0, z: 30, yaw: 0 });
    for (let i = 0; i < 60 * 9; i += 1) {
      tick();
      expect(rig.walking).toBe(true);
      expect(held.visible).toBe(true);
      expect(up.set(0, 1, 0).applyQuaternion(held.quaternion).y).toBeGreaterThan(0.999);
      expect(held.position.y).toBeLessThan(1.1);
    }
  });

  it('keeps his arm out of the clips it borrowed from once the mug is gone', async () => {
    const { rig, at, tick } = await jim(), plain = await jim();
    for (const j of [rig, plain.rig]) { j.standAt(0, 0, 0); j.setFacing(0); }
    rig.setTea('in hand');
    for (let i = 0; i < 60; i += 1) { tick(); plain.tick(); }
    expect(at('handL').distanceTo(plain.at('handL'))).toBeGreaterThan(0.3);
    rig.setTea(null);
    for (let i = 0; i < 5; i += 1) { tick(); plain.tick(); }
    for (const bone of ['handL', 'chest', 'middle3L']) expect(at(bone).distanceTo(plain.at(bone))).toBeLessThan(1e-6);
  });

  it('has a brew on some shifts only, with room for his case beside every lorry', () => {
    const shifts = FORKLIFT_LEVELS.filter((level) => teaShift(level.number));
    expect(shifts.length).toBeGreaterThan(0);
    expect(shifts.length).toBeLessThan(FORKLIFT_LEVELS.length / 2);
    for (const level of shifts) {
      const beds = level.trucks.map((t) => FLATBEDS[t.flatbedId].grid);
      expect(frenzyJimSpot(beds)).toBeTruthy();
    }
  });
});
