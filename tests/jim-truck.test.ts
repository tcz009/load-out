import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLATBEDS, FORKLIFT_LEVELS } from '../src/forklift/forklift-data';
import { frenzyJimSpot } from '../src/forklift/jim-spot';
import { JimDrive, YARD_KERB, driveShift, lap } from '../src/forklift/jim-truck';
import { CREW_KITS } from '../src/game/progression';
import { GafferRig } from '../src/render/gaffer-model';
import { teaShift } from '../src/render/jim-mug';
import { CAB } from '../src/render/jim-ride';
import { LIFE } from '../src/render/person-size';
import { resetJimV3ForTests } from '../src/render/jim-v3';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const truck = readFileSync(new URL('../public/assets/models/forklifts/counterbalance.glb', import.meta.url));

describe('Jim and his forklift', () => {
  beforeEach(() => {
    resetJimV3ForTests();
    vi.stubGlobal('self', globalThis);
    vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(0), 0));
    vi.stubGlobal('fetch', async (url: string) => ({ ok: true, arrayBuffer: async () => (String(url).includes('jim-v3') ? jimV3WithoutPictures() : new Uint8Array(truck).buffer) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('drives a lap that ends in the bay it left, without a jerk', () => {
    const road = lap(0, YARD_KERB - 3), end = road[road.length - 1];
    expect(Math.hypot(end.x, end.z - (YARD_KERB - 3))).toBeLessThan(0.05);
    expect(end.yaw - road[0].yaw).toBeCloseTo(-2 * Math.PI, 3);
    for (const p of road) expect(p.z).toBeLessThan(YARD_KERB - 2.9); // never into the player's yard
    expect(road[0].speed + end.speed).toBe(0);
  });

  it('walks over, climbs in, drives, climbs down and walks back, in one unbroken movement', async () => {
    const scene = new THREE.Group(), rig = new GafferRig(CREW_KITS[0], { seed: 5, wallClock: false }), spot = { x: 3, z: -5 };
    scene.add(rig.root);
    rig.root.scale.setScalar(LIFE / 2.156);
    await vi.waitFor(() => expect(rig.root.getObjectByName('jim_v3')).toBeTruthy(), { timeout: 8000 });
    rig.standAt(spot.x, 0.045, spot.z); rig.setFacing(-1.2);
    const drive = new JimDrive(scene, spot);
    await vi.waitFor(() => expect(drive.root.visible).toBe(true), { timeout: 8000 });
    const model = rig.root.getObjectByName('jim_v3')!, at = (name: string) => model.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
    const seen = new Set<string>(), last = new Map<string, THREE.Vector3>(), jump = new Map<string, number>(), planted = new Map<string, THREE.Vector3>();
    let time = 0, slip = 0, hat = 0, hands = 0, lowest = 9;
    for (let i = 0; i < 60 * 90 && drive.stage !== 'done'; i += 1) {
      time += 1 / 60;
      drive.update(rig, 1 / 60, false, true);
      rig.update(1 / 60, time);
      scene.updateMatrixWorld(true);
      seen.add(drive.stage);
      for (const bone of ['hips', 'head', 'handL', 'handR', 'footL', 'footR']) {
        const now = at(bone);
        if (last.has(bone)) jump.set(bone, Math.max(jump.get(bone) ?? 0, now.distanceTo(last.get(bone)!)));
        last.set(bone, now);
      }
      if (drive.stage.startsWith('climbing')) { // holding the back post, his fist stays above the hood it stands on
        const knuckles = drive.root.worldToLocal(at('middle1R'));
        if (knuckles.y > 1.1 && knuckles.z < -0.44 && Math.abs(knuckles.x) < 0.54) lowest = Math.min(lowest, knuckles.y);
      }
      if (drive.stage === 'driving') {
        const inCab = (name: string) => drive.root.worldToLocal(at(name));
        for (const foot of ['footL', 'footR']) { const p = inCab(foot); if (planted.has(foot)) slip = Math.max(slip, p.distanceTo(planted.get(foot)!)); planted.set(foot, p); expect(p.y).toBeGreaterThan(CAB.floor); }
        hat = Math.max(hat, inCab('head').y);
        hands = Math.max(hands, inCab('handL').distanceTo(new THREE.Vector3(CAB.wheel.x, CAB.wheel.y, CAB.wheel.z)));
      }
    }
    expect(drive.stage).toBe('done');
    expect([...seen]).toEqual(['waiting', 'turning out', 'walking out', 'climbing up', 'driving', 'climbing down', 'turning back', 'walking back', 'done']);
    expect(Math.hypot(rig.root.position.x - spot.x, rig.root.position.z - spot.z)).toBeLessThan(0.01);
    expect(slip).toBeLessThan(0.002);
    expect(lowest).toBeGreaterThan(1.29); // the hood ends at 1.23, and there is half a fist below his knuckles
    expect(lowest).toBeLessThan(1.4); // he does hold the post
    expect(hat).toBeLessThan(1.72); // the head joint; his hat is 0.46 above it and the roof is at 2.19
    expect(hands).toBeLessThan(0.33);
    // 3.5 m/s is 58 mm a frame; a dropped or snapped joint would show far above that.
    for (const [bone, far] of jump) expect(far, bone).toBeLessThan(/hand|foot/.test(bone) ? 0.12 : 0.075);
  }, 60000);

  it('goes on some shifts only, never one with his tea, and always starts behind the first lorry', () => {
    const shifts = FORKLIFT_LEVELS.filter((level) => driveShift(level.number));
    expect(shifts.length).toBeGreaterThan(1);
    for (const level of shifts) {
      expect(teaShift(level.number)).toBe(false);
      expect(frenzyJimSpot(level.trucks.map((t) => FLATBEDS[t.flatbedId].grid)).z).toBeGreaterThan(YARD_KERB + 0.5);
    }
  });
});
