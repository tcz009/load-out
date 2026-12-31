import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FLATBEDS, FORKLIFT_LEVELS } from '../src/forklift/forklift-data';
import { FRENZY_TRUCK_X, drivesIntoJim, frenzyJimSpot } from '../src/forklift/jim-spot';
import { CREW_KITS } from '../src/game/progression';
import { FLEET_CELL } from '../src/render/fleet-fit';
import { loadJimV3, resetJimV3ForTests } from '../src/render/jim-v3';
import { SiteJim, type SiteVoice } from '../src/render/site-jim';
import { jimV3WithoutPictures } from './jim-v3-fixture';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const STEP = 1 / 30;
const silent: SiteVoice = { event: null, caption: '', currentTime: 0, duration: 0, playing: false, audible: false, amplitude: 0 };

beforeAll(async () => {
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('document', { hidden: false, createElement: () => ({ getContext: () => null, width: 0, height: 0, style: {} }) });
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 0));
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => jimV3WithoutPictures() }));
  resetJimV3ForTests();
  await loadJimV3();
});
afterAll(() => { resetJimV3ForTests(); vi.unstubAllGlobals(); });

function site(reducedMotion = false) {
  const world = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 3, 9);
  let voice = silent;
  const jim = new SiteJim(world, { kit: CREW_KITS[0], x: 2, y: 0, z: -3, reducedMotion, voice: () => voice });
  const jaw = () => {
    let open = 0;
    world.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.morphTargetDictionary?.jawOpen === undefined) return;
      open = Math.max(open, o.morphTargetInfluences![o.morphTargetDictionary.jawOpen]);
    });
    return open;
  };
  let time = 0;
  const run = (seconds: number, at: (elapsed: number) => SiteVoice) => {
    let widest = 0;
    for (let t = 0; t < seconds; t += STEP) { voice = at(t); time += STEP; jim.update(STEP, time, camera); widest = Math.max(widest, jaw()); }
    return widest;
  };
  return { world, jim, jaw, run, camera };
}
const line = (amplitude: number, audible = true, token = 1) => (t: number): SiteVoice => ({
  event: 'forklift.start', caption: "Right, you're on the forks. Nice and easy, yeah?", currentTime: t, duration: 3.4, playing: true, audible, amplitude, token,
});

describe('one Jim in Forklift Frenzy and Full Shift', () => {
  it('is the approved V3 Jim, once, at human size and on one spot', () => {
    const { world, run, camera } = site();
    run(1, () => silent);
    const actors: THREE.Object3D[] = [];
    world.traverse((o) => { if (o.name === 'jim_v3') actors.push(o); });
    expect(actors).toHaveLength(1);
    world.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(actors[0]).getSize(new THREE.Vector3()).y;
    expect(height).toBeGreaterThan(1.7);
    expect(height).toBeLessThan(1.95);
    const feet = world.children[0].position.clone();
    camera.position.set(-8, 4, 2);
    run(2, line(0.4));
    expect(world.children).toHaveLength(1);
    expect(world.children[0].position.toArray()).toEqual(feet.toArray());
  });

  it('opens his mouth with the recording and shuts it in every silence', () => {
    const { run, jaw } = site();
    expect(run(1.5, line(0.45))).toBeGreaterThan(0.25);
    run(0.4, (t) => line(0)(1.5 + t));
    expect(jaw()).toBeLessThan(0.03);
    run(0.2, () => silent);
    expect(jaw()).toBe(0);
  });

  it('starts again for the next recording, even the same line', () => {
    const { run } = site();
    run(1, line(0.4));
    run(0.3, () => silent);
    expect(run(1, line(0.4, true, 2))).toBeGreaterThan(0.25);
  });

  it('does not mouth captions nobody can hear, or move under reduced motion', () => {
    expect(site().run(1.5, line(0.45, false))).toBe(0);
    expect(site(true).run(1.5, line(0.45))).toBe(0);
  });

  it('stands at the lorry clear of every shift\'s driving lanes and loads', () => {
    for (const level of FORKLIFT_LEVELS) {
      const beds = level.trucks.map((truck) => FLATBEDS[truck.flatbedId].grid);
      const spot = frenzyJimSpot(beds);
      expect(spot.z, level.id).toBeGreaterThan(-8.7);
      // The cargo stands right across the yard from him; the opening drive runs straight along z -6.4.
      expect(spot.x, level.id).toBeGreaterThan(-3);
      // A long lorry leaves no room beside that lane, so there he is behind the tailboard, where the drive ends anyway.
      const lorry = FRENZY_TRUCK_X[beds.length === 1 ? 1 : 2][0], side = (beds[0][0] * FLEET_CELL) / 2;
      if (Math.abs(spot.x - lorry) > side) expect(Math.abs(spot.z + 6.4), level.id).toBeGreaterThanOrEqual(1.3);
      beds.forEach((grid, i) => {
        const x = (FRENZY_TRUCK_X[beds.length === 1 ? 1 : 2])[i];
        const beside = Math.max(0, Math.abs(spot.x - x) - (grid[0] * FLEET_CELL) / 2);
        const behind = Math.max(0, -(grid[2] * FLEET_CELL) / 2 - spot.z);
        expect(behind, `${level.id} is off the loading side`).toBeGreaterThan(0.6);
        if (i === 0) expect(Math.hypot(beside, behind), level.id).toBeLessThan(3.8);
      });
    }
  });

  it('stops a forklift short of him, never traps it, and leaves passing room', () => {
    const jim = { x: 3, z: -4.8 };
    const east = Math.PI / 2;
    expect(drivesIntoJim(jim, { x: 0, z: -4.8 }, { x: 0.1, z: -4.8 }, east, 2.6)).toBe(true);
    expect(drivesIntoJim(jim, { x: 0.1, z: -4.8 }, { x: 0, z: -4.8 }, east, 2.6)).toBe(false);
    for (let x = -8; x < 8; x += 0.1) expect(drivesIntoJim(jim, { x, z: -6.4 }, { x: x + 0.1, z: -6.4 }, east, 2.6)).toBe(false);
  });

  it('has no other Jim left to draw in either mode', () => {
    for (const file of ['../src/forklift/forklift-frenzy.ts', '../src/touring/tour-day-job.ts']) {
      const source = read(file);
      expect(source, file).not.toMatch(/gaffer-cinematic|GafferCinematic|gaffer-media|Forklift Gaffer guide|gafferArm/);
      expect(source.match(/new SiteJim\(/g), file).toHaveLength(1);
    }
  });

  it('lets Jim finish his last career line in view, and any tap opens the results at once', () => {
    const app = read('../src/ui/app.ts');
    expect(app).toMatch(/done\.then\(\(\) => this\.waitForResultLine\(token\)\)/);
    const wait = app.slice(app.indexOf('private waitForResultLine('), app.indexOf('private handleCompletedRun('));
    expect(wait).toMatch(/'pointerdown', 'keydown'/);
    expect(wait).toContain('RESULT_LINE_MAX_MS');
  });
});
