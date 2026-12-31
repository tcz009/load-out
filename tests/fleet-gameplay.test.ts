import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import {
  CAREER_FLEET_MODEL,
  FLEET_MODELS,
  FLATBED_FLEET_MODEL,
  FORKLIFT_FLEET_MODEL,
  FleetGlb,
} from '../src/render/fleet-glb';
import { VehicleRig } from '../src/render/vehicle-model';
import {
  BED_TOP,
  buildFlatbed,
  buildForklift,
  type FleetGameplayState,
} from '../src/forklift/forklift-rigs';
import { probeDeckSurfaceY } from '../src/render/fleet-fit';
import {
  FLATBEDS,
  FORKLIFT_LEVELS,
  FORKLIFT_LOADS,
  FORKLIFTS,
  forkliftSpec,
} from '../src/forklift/forklift-data';
import { VEHICLES, VEHICLE_BY_ID } from '../src/game/vehicles';
import { CargoState } from '../src/game/board';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

beforeEach(() => {
  // ModelBuilder badges only need a canvas that reports no 2D context.
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Serve the real packaged GLBs through the same versioned registry URLs the app uses. */
function stubFleetFetch(mode: 'ok' | '404' | 'corrupt' = 'ok') {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    if (mode === '404') return new Response('missing', { status: 404 });
    if (mode === 'corrupt') {
      return new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28]), { status: 200 });
    }
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname;
    const clean = raw.split('?')[0]!;
    const file = join(ROOT, 'public', clean.slice(1));
    if (!existsSync(file)) return new Response('missing', { status: 404 });
    return new Response(readFileSync(file), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

interface VisibilityProbe {
  writes: number;
  value: boolean;
}

/** Wrap an Object3D's `visible` flag so a test can count every write to it. */
function probeVisibility(object: THREE.Object3D): VisibilityProbe {
  let value = object.visible;
  let writes = 0;
  const probe: VisibilityProbe = { writes: 0, value };
  Object.defineProperty(object, 'visible', {
    configurable: true,
    get: () => value,
    set: (next: boolean) => {
      writes += 1;
      value = next;
      probe.writes = writes;
      probe.value = next;
    },
  });
  return probe;
}

function makeRig(vehicleId: string): VehicleRig {
  const vehicle = VEHICLE_BY_ID[vehicleId]!;
  return new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
}

function worldOf(object: THREE.Object3D): THREE.Vector3 {
  object.updateWorldMatrix(true, false);
  return object.getWorldPosition(new THREE.Vector3());
}

function expectFleetState(state: FleetGameplayState, code: string, status: FleetGameplayState['status']) {
  expect(state.code).toBe(code);
  expect(state.assetId).toBe(FLEET_MODELS[code as keyof typeof FLEET_MODELS].assetId);
  expect(state.status).toBe(status);
}

// ---------------------------------------------------------------------------
// Mapping contract
// ---------------------------------------------------------------------------

describe('fleet gameplay mapping', () => {
  it('maps all five career enclosed vehicles, all six flatbeds and only the four active machines', () => {
    expect(CAREER_FLEET_MODEL).toEqual({
      transit: 'PV35', luton: 'LU35', rigid7_5: 'BX75', rigid18: 'BX18', artic44: 'AB44',
    });
    expect(Object.keys(FLATBED_FLEET_MODEL)).toEqual([
      'forklift-dropside35', 'forklift-flatbed75', 'forklift-rigid18', 'forklift-rigid26', 'forklift-artic44', 'forklift-stepframe',
    ]);
    for (const code of Object.values(FLATBED_FLEET_MODEL)) {
      expect(FLEET_MODELS[code].family).toBe('flatbed');
      expect(FLEET_MODELS[code].deckSize).not.toBeNull();
    }
    for (const spec of Object.values(FLATBEDS)) {
      const code = FLATBED_FLEET_MODEL[spec.id]!;
      expect(code, spec.id).toBeDefined();
      expect(FLEET_MODELS[code].family).toBe('flatbed');
      expect(FLEET_MODELS[code].deckSize).not.toBeNull();
    }
    for (const [id, code] of Object.entries(FORKLIFT_FLEET_MODEL)) {
      expect(FORKLIFTS.find((spec) => spec.id === id), id).toBeDefined();
      expect(FLEET_MODELS[code].family).toBe(id === 'telehandler' ? 'telehandler' : 'forklift');
    }
  });

  it('never lets the dedicated T9 telehandler into a forklift flatbed shift', () => {
    const tele = forkliftSpec('telehandler');
    expect(tele.separateJob).toBe(true);
    expect(tele.unlockLevel).toBe(99);
    expect(FORKLIFT_FLEET_MODEL.telehandler).toBe('T9');
    expect(FORKLIFT_LEVELS.some((level) => level.forkliftId === 'telehandler')).toBe(false);
    const active = FORKLIFTS.filter((spec) => !spec.future&&!spec.separateJob);
    expect(active.map((spec) => FORKLIFT_FLEET_MODEL[spec.id]).sort()).toEqual(['E18', 'F25', 'H30', 'RT']);
  });
});

// ---------------------------------------------------------------------------
// Career enclosed vehicles
// ---------------------------------------------------------------------------

describe('career enclosed fleet GLB', () => {
  it('loads all five, fits the deck to the fixed bay and hides procedural exactly once', async () => {
    stubFleetFetch();
    for (const vehicle of VEHICLES) {
      const rig = makeRig(vehicle.id);
      const [W, H, D] = vehicle.grid;
      expect([rig.W, rig.H, rig.D]).toEqual(vehicle.grid);
      expect(rig.getFleetState()).toEqual({
        code: CAREER_FLEET_MODEL[vehicle.id],
        assetId: FLEET_MODELS[CAREER_FLEET_MODEL[vehicle.id]!].assetId,
        status: 'procedural',
        reason: null,
        hiddenProcedural: 0,
      });
      const proceduralCount = rig.root.children.length;
      // Probe representative procedural visuals before the GLB arrives.
      const body = probeVisibility(rig.root.getObjectByName('vehicle-body')!);
      const nearWall = probeVisibility(rig.root.getObjectByName('vehicle-wall-1')!);
      const door = probeVisibility(rig.root.getObjectByName('vehicle-door-left')!);
      const spinBefore = rig.root.getObjectByName('vehicle-departure-roof')!.visible;

      const loading = rig.loadFleetModel();
      expect(rig.getFleetState().status).toBe('loading');
      await loading;
      // Asking again must reuse the settled load, not fetch twice.
      await rig.loadFleetModel();

      const state = rig.getFleetState();
      expectFleetState(state, CAREER_FLEET_MODEL[vehicle.id]!, 'glb');
      expect(state.reason).toBeNull();
      expect(state.hiddenProcedural).toBeGreaterThan(0);
      // Playable grid unchanged; only one GLB root added after the procedural roots.
      expect([rig.W, rig.H, rig.D]).toEqual(vehicle.grid);
      expect(rig.root.children.length).toBe(proceduralCount + 1);
      expect(rig.fleetModel).not.toBeNull();
      expect(rig.root.children.slice(0, proceduralCount).every((child) => child.visible === false)).toBe(true);
      // Procedural meshes were hidden in the single activation pass and never again.
      expect(body.writes).toBe(1);
      expect(nearWall.writes).toBe(1);
      expect(door.writes).toBe(1);
      expect(body.value).toBe(false);
      expect(spinBefore).toBe(false);

      const glb = rig.fleetModel!;
      glb.root.updateMatrixWorld(true);
      const deck = worldOf(glb.node('Deck0')!);
      expect(deck.x).toBeCloseTo(W / 2, 3);
      expect(deck.y).toBeCloseTo(0, 3);
      expect(deck.z).toBeCloseTo(D / 2, 3);
      // Roof underside sits on the bay ceiling for the cutaway height.
      const roofBox = new THREE.Box3().setFromObject(glb.node('Roof')!);
      expect(roofBox.min.y).toBeCloseTo(H, 2);
      // Rear doors (closed) are at +Z, beyond the bay floor; the cab is at -Z.
      rig.setDoorOpenness(0, true);
      const doorBox = glb.node('Slat00')
        ? new THREE.Box3().setFromObject(glb.node('Slat00')!)
        : new THREE.Box3().setFromObject(glb.node('Door1')!);
      glb.root.updateMatrixWorld(true);
      expect(doorBox.min.z).toBeGreaterThan(D - 0.35);
      expect(doorBox.max.z).toBeLessThan(D + 1.2);
      const bounds = new THREE.Box3().setFromObject(glb.root);
      expect(bounds.min.z).toBeLessThan(-0.5);
      expect(bounds.max.z).toBeGreaterThan(D - 0.1);
      expect(bounds.min.x).toBeLessThanOrEqual(0.2);
      expect(bounds.max.x).toBeGreaterThanOrEqual(W - 0.2);

      // Door / camera / lift / spin controls must not re-show or re-write procedural meshes.
      rig.setDoorOpenness(0.5, true);
      rig.setCameraSide(-1);
      rig.setDoorOpenness(1, true);
      rig.setCameraSide(1);
      rig.setWheelSpin(3);
      for (let i = 0; i < 10; i += 1) rig.update(1 / 60);
      expect(body.writes).toBe(1);
      expect(nearWall.writes).toBe(1);
      expect(door.writes).toBe(1);
      expect(rig.root.children.slice(0, proceduralCount).every((child) => child.visible === false)).toBe(true);

      rig.dispose();
      expect(rig.fleetModel).toBeNull();
      expect(glb.root.parent).toBeNull();
      expect(glb.nodes.size).toBe(0);
    }
  }, 60000);

  it('drives the supplied GLB doors, camera-side walls, tail lift and wheel spin', async () => {
    stubFleetFetch();
    const pv = makeRig('transit');
    await pv.loadFleetModel();
    const pvGlb = pv.fleetModel!;
    // PV35 right side is split into the sliding door and the rear wall panel.
    expect(pvGlb.node('Slider1_0')).not.toBeNull();
    expect(pvGlb.node('Wall1_1')).not.toBeNull();
    pv.setDoorOpenness(1, true);
    expect(pvGlb.node('Door-1')!.visible).toBe(false);
    expect(pvGlb.node('Door1')!.visible).toBe(false);
    // The 180° root rotation puts source Wall-1_* on the game's +X side.
    pv.setCameraSide(1);
    expect(pvGlb.node('Slider1_0')!.visible).toBe(true);
    expect(pvGlb.node('Wall1_1')!.visible).toBe(true);
    expect(pvGlb.node('Wall-1_0')!.visible).toBe(false);
    pv.setCameraSide(-1);
    expect(pvGlb.node('Slider1_0')!.visible).toBe(false);
    expect(pvGlb.node('Wall1_1')!.visible).toBe(false);
    expect(pvGlb.node('Wall-1_0')!.visible).toBe(true);
    pv.setCameraSide(1);
    pv.setDoorOpenness(0.5, true);
    expect(pvGlb.node('Door-1')!.visible).toBe(true);
    expect(pvGlb.node('Door-1')!.rotation.y).toBeCloseTo(0.5 * 1.93, 5);
    expect(pvGlb.node('Door1')!.rotation.y).toBeCloseTo(-0.5 * 1.93, 5);
    // Roof appears only for the closed-door departure, like the procedural rig.
    pv.setDoorOpenness(0, true);
    expect(pvGlb.node('Roof')!.visible).toBe(false);
    pv.setWheelSpin(7.5);
    expect(pvGlb.node('Roof')!.visible).toBe(true);
    pv.setWheelSpin(0);
    expect(pvGlb.node('Roof')!.visible).toBe(false);
    const wheel = pvGlb.node('Wheel_FrontL')!;
    const rest = pvGlb.restQuaternions.get('Wheel_FrontL')!.clone();
    pv.setWheelSpin(6);
    pv.update(0.05);
    pv.update(0.05);
    expect(wheel.quaternion.angleTo(rest)).toBeGreaterThan(0.1);

    // Luton: tail lift lowers at rest height and folds when stowed.
    const luton = makeRig('luton');
    await luton.loadFleetModel();
    const lg = luton.fleetModel!;
    const hinge = lg.node('LiftHinge')!;
    const lift = lg.node('TailLift')!;
    const restY = lg.restPositions.get('TailLift')!.y;
    luton.setDoorOpenness(1, true);
    luton.setTailLiftTarget(0, true);
    expect(lift.position.y).toBeCloseTo(restY, 5);
    luton.setTailLiftTarget(-0.86, true);
    expect(lift.position.y).toBeLessThan(restY - 0.2);
    luton.setTailLiftTarget(0, true);
    luton.setDoorOpenness(0, true);
    luton.setTailLiftTarget(-0.86, true);
    expect(hinge.rotation.x).toBeGreaterThan(1.3);
    expect(lift.position.y).toBeCloseTo(restY, 5);
    luton.setDoorOpenness(1, true);
    expect(hinge.rotation.x).toBeCloseTo(0, 5);

    // BX75 uses its 16-slat roller shutter instead of hinged door leaves.
    const bx75 = makeRig('rigid7_5');
    await bx75.loadFleetModel();
    const bg = bx75.fleetModel!;
    expect(bg.node('Door1')).toBeNull();
    const slat = bg.node('Slat00')!;
    const slatRest = bg.restPositions.get('Slat00')!.clone();
    bx75.setDoorOpenness(1, true);
    expect(slat.visible).toBe(false);
    bx75.setDoorOpenness(0, true);
    expect(slat.visible).toBe(true);
    expect(slat.position.x).toBeCloseTo(slatRest.x, 5);
    expect(slat.position.y).toBeCloseTo(slatRest.y, 5);
    bx75.setDoorOpenness(0.5, true);
    expect(slat.position.y).toBeGreaterThan(slatRest.y + 0.4);
    expect(slat.position.z).toBeGreaterThan(slatRest.z + 0.4);
    expect(slat.quaternion.angleTo(bg.restQuaternions.get('Slat00')!)).toBeGreaterThan(0.5);

    // Every career vehicle is mapped to a real shipped GLB and starts cut away.
    for (const vehicle of VEHICLES) {
      const rig = makeRig(vehicle.id);
      await rig.loadFleetModel();
      expect(rig.getFleetState().status, vehicle.id).toBe('glb');
      expect(rig.fleetModel!.node('Roof')!.visible, `${vehicle.id} roof`).toBe(false);
    }
  }, 60000);

  it('keeps the procedural rig and records fallback on 404 and corrupt GLBs', async () => {
    for (const mode of ['404', 'corrupt'] as const) {
      stubFleetFetch(mode);
      const rig = makeRig('transit');
      const before = rig.root.children.length;
      const body = rig.root.getObjectByName('vehicle-body')!;
      await rig.loadFleetModel();
      const state = rig.getFleetState();
      expect(state.status, mode).toBe('fallback');
      expect(state.code).toBe('PV35');
      expect(state.assetId).toBe('model.vehicle.transit');
      expect(state.reason, mode).toBeTruthy();
      if (mode === '404') expect(state.reason).toMatch(/404|unavailable/i);
      else expect(state.reason).toMatch(/parse|truncated|could not/i);
      expect(rig.fleetModel).toBeNull();
      expect(rig.root.children.length).toBe(before);
      expect(body.visible).toBe(true);
      // The near (+X) wall is the cutaway wall, so the far wall is the visible one.
      expect(rig.root.getObjectByName('vehicle-wall-1')!.visible).toBe(false);
      expect(rig.root.getObjectByName('vehicle-wall--1')!.visible).toBe(true);
      // Progressive fallback still animates the old rig exactly as before.
      rig.setDoorOpenness(0, true);
      rig.setCameraSide(-1);
      expect(rig.root.getObjectByName('vehicle-wall-1')!.visible).toBe(true);
      expect(rig.root.getObjectByName('vehicle-wall--1')!.visible).toBe(false);
      rig.dispose();
    }
  }, 30000);

  it('discards a stale load that resolves after dispose and disposes the orphaned GLB', async () => {
    let release!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => { release = resolve; });
    vi.stubGlobal('fetch', vi.fn(() => gate));
    const disposeSpy = vi.spyOn(FleetGlb.prototype, 'dispose');
    const rig = makeRig('transit');
    const before = rig.root.children.length;
    const loading = rig.loadFleetModel();
    expect(rig.getFleetState().status).toBe('loading');
    rig.dispose();
    release(new Response(readFileSync(join(ROOT, 'public/assets/models/vehicles/transit.glb')), { status: 200 }));
    await loading;
    expect(rig.fleetModel).toBeNull();
    expect(rig.getFleetState().status).not.toBe('glb');
    expect(rig.root.children.length).toBe(before);
    expect(rig.root.children.some((child) => child.name.startsWith('fleet-glb-'))).toBe(false);
    expect(disposeSpy).toHaveBeenCalled();
  }, 30000);
});

// ---------------------------------------------------------------------------
// Forklift machines
// ---------------------------------------------------------------------------

describe('forklift machine fleet GLB', () => {
  const ACTIVE = ['counterbalance', 'compact-electric', 'heavy-duty', 'rough-terrain'] as const;

  it('loads F25/E18/H30/RT, hides procedural once and binds the supplied pivots', async () => {
    stubFleetFetch();
    for (const id of ACTIVE) {
      const spec = forkliftSpec(id);
      const rig = buildForklift(spec);
      const code = FORKLIFT_FLEET_MODEL[id]!;
      expect(rig.fleet).toEqual({
        code,
        assetId: FLEET_MODELS[code].assetId,
        status: 'procedural',
        reason: null,
        hiddenProcedural: 0,
      });
      const proceduralCount = rig.root.children.length;
      const instrumented: VisibilityProbe[] = [
        probeVisibility(rig.root.children[0]!),
        probeVisibility(rig.root.children[1]!),
        probeVisibility(rig.mastPivot),
      ];
      const cached = rig.loadFleetModel();
      expect(rig.fleet.status).toBe('loading');
      expect(rig.loadFleetModel()).toBe(cached);
      await cached;

      expectFleetState(rig.fleet, code, 'glb');
      expect(rig.fleet.hiddenProcedural).toBeGreaterThan(0);
      expect(rig.fleet.reason).toBeNull();
      expect(rig.root.children.length).toBe(proceduralCount + 1);
      expect(rig.root.children.slice(0, proceduralCount).every((child) => child.visible === false)).toBe(true);
      for (const probe of instrumented) expect(probe.writes).toBe(1);
      const glb = rig.fleetModel!;
      expect(glb).not.toBeNull();
      expect(glb.wheels.length).toBe(4);
      expect(rig.forkSocket()).toBe(glb.node('ForkSocket'));

      // Fork top follows the old procedural contact surface: 0.3175 + lift * liftTravel.
      const socket = glb.node('ForkSocket')!;
      const pose = (lift: number) => rig.syncFleet({ steer: 0, roll: 0, lift, tilt: 0, shift: 0 });
      pose(0);
      const at0 = worldOf(socket);
      expect(at0.y).toBeCloseTo(0.3175, 4);
      pose(0.5);
      const atHalf = worldOf(socket);
      expect(atHalf.y - at0.y).toBeCloseTo(0.5 * rig.liftTravel, 4);
      pose(1);
      const atFull = worldOf(socket);
      expect(atFull.y - at0.y).toBeCloseTo(rig.liftTravel, 4);
      // BED_TOP is met at the same normalised lift as the procedural rig.
      const liftAtBed = (BED_TOP - at0.y) / rig.liftTravel;
      expect(liftAtBed).toBeGreaterThan(0.1);
      expect(liftAtBed).toBeLessThan(0.6);
      expect(at0.y + liftAtBed * rig.liftTravel).toBeCloseTo(BED_TOP, 5);

      // Side shift, tilt and wheels bind to the real nodes.
      pose(0);
      rig.syncFleet({ steer: 1, roll: 1.5, lift: 0, tilt: 1, shift: 1 });
      const shifted = worldOf(socket);
      expect(shifted.x - at0.x).toBeGreaterThan(0.2);
      expect(glb.node('MastTilt')!.rotation.x).toBeCloseTo(-0.24, 5);
      expect(glb.node('Steer_BackL')!.rotation.y).toBeCloseTo(0.52, 5);
      expect(glb.node('Steer_FrontL')!.rotation.y).toBeCloseTo(0, 5);
      expect(glb.node('Wheel_FrontL')!.quaternion.angleTo(glb.restQuaternions.get('Wheel_FrontL')!)).toBeCloseTo(1.5 * 1.05, 3);
      expect(glb.node('Wheel_BackL')!.quaternion.angleTo(glb.restQuaternions.get('Wheel_BackL')!)).toBeCloseTo(1.5, 3);

      // Beacon glow reaches the supplied Beacon material as well as the procedural one.
      rig.setBeaconGlow(1.63);
      expect(rig.beaconMaterial.emissiveIntensity).toBeCloseTo(1.63, 5);
      let beaconHit = false;
      glb.root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of list as THREE.MeshStandardMaterial[]) {
          if (/^Beacon/.test(material.name)) {
            beaconHit = true;
            expect(material.emissiveIntensity).toBeCloseTo(1.63, 5);
          }
        }
      });
      expect(beaconHit).toBe(true);

      rig.dispose();
      expect(rig.fleetModel).toBeNull();
      expect(rig.forkSocket()).toBeNull();
      expect(glb.root.parent).toBeNull();
      expect(glb.nodes.size).toBe(0);
      expect(rig.root.children.length).toBe(proceduralCount);
    }
  }, 60000);

  it('keeps procedural on failure, refuses T9 in gameplay and ignores unmapped showroom trims', async () => {
    stubFleetFetch('404');
    const rig = buildForklift(forkliftSpec('counterbalance'));
    const before = rig.root.children.length;
    await rig.loadFleetModel();
    expect(rig.fleet.status).toBe('fallback');
    expect(rig.fleet.code).toBe('F25');
    expect(rig.fleet.reason).toMatch(/404|unavailable/i);
    expect(rig.fleetModel).toBeNull();
    expect(rig.forkSocket()).toBeNull();
    expect(rig.root.children.length).toBe(before);
    expect(rig.root.children.every((child) => child.visible)).toBe(true);
    rig.dispose();

    const okFetch = stubFleetFetch();
    const tele = buildForklift(forkliftSpec('telehandler'));
    await tele.loadFleetModel();
    expect(tele.fleet.status).toBe('procedural');
    expect(tele.fleet.reason).toMatch(/Dedicated machine/i);
    expect(tele.fleetModel).toBeNull();
    expect(okFetch).not.toHaveBeenCalled();
    expect(tele.root.children.every((child) => child.visible)).toBe(true);

    const trim = buildForklift({ ...forkliftSpec('counterbalance'), id: 'diesel-35' });
    await trim.loadFleetModel();
    expect(trim.fleet.code).toBeNull();
    expect(trim.fleet.status).toBe('procedural');
    expect(trim.fleet.reason).toMatch(/No fleet mapping/i);
    expect(trim.fleetModel).toBeNull();
    expect(okFetch).not.toHaveBeenCalled();
  }, 30000);

  it('ignores a load that resolves after the rig was disposed', async () => {
    let release!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => { release = resolve; });
    vi.stubGlobal('fetch', vi.fn(() => gate));
    const disposeSpy = vi.spyOn(FleetGlb.prototype, 'dispose');
    const rig = buildForklift(forkliftSpec('counterbalance'));
    const before = rig.root.children.length;
    const loading = rig.loadFleetModel();
    rig.dispose();
    release(new Response(readFileSync(join(ROOT, 'public/assets/models/forklifts/counterbalance.glb')), { status: 200 }));
    await loading;
    expect(rig.fleetModel).toBeNull();
    expect(rig.fleet.status).toBe('loading');
    expect(rig.root.children.length).toBe(before);
    expect(disposeSpy).toHaveBeenCalled();
  }, 30000);
});

// ---------------------------------------------------------------------------
// Flatbeds
// ---------------------------------------------------------------------------

describe('flatbed fleet GLB', () => {
  const IDS = ['dropside35', 'flatbed75', 'rigid18', 'rigid26', 'artic44', 'stepframe'] as const;

  it('loads all six, fits the deck to the cargo grid at BED_TOP and grounds the wheels', async () => {
    stubFleetFetch();
    for (const id of IDS) {
      const spec = FLATBEDS[id]!;
      const rig = buildFlatbed(spec);
      const code = FLATBED_FLEET_MODEL[spec.id]!;
      expect([rig.width, rig.length, rig.height]).toEqual([spec.grid[0] * 0.5, spec.grid[2] * 0.5, BED_TOP]);
      const proceduralCount = rig.root.children.length;
      const probe = probeVisibility(rig.root.children[0]!);
      const wheelProbe = probeVisibility(rig.wheels[0]!);
      await rig.loadFleetModel();
      expectFleetState(rig.fleet, code, 'glb');
      expect(rig.fleet.reason).toBeNull();
      expect(rig.root.children.length).toBe(proceduralCount + 1);
      expect(rig.root.children.slice(0, proceduralCount).every((child) => child.visible === false)).toBe(true);
      expect(probe.writes).toBe(1);
      expect(wheelProbe.writes).toBe(1);
      // Rig footprint/height are untouched gameplay values.
      expect([rig.width, rig.length, rig.height]).toEqual([spec.grid[0] * 0.5, spec.grid[2] * 0.5, BED_TOP]);
      expect(rig.root.rotation.y).toBe(0);

      const glb = rig.fleetModel!;
      glb.root.updateMatrixWorld(true);
      expect(glb.root.rotation.y).toBe(0);
      // v2.3 fit: the supplied deck is scaled onto the cargo grid (no longer raw
      // 1:1 translation), so the root carries the recorded fit transform.
      const fit = rig.getFitReport()!;
      expect(fit.measured).toBe(true);
      expect(fit.ok, `${id} fit checks: ${JSON.stringify(fit.checks.filter((c) => !c.ok))}`).toBe(true);
      expect(fit.code).toBe(code);
      expect(fit.grid).toEqual([spec.grid[0] * 0.5, spec.grid[1] * 0.5, spec.grid[2] * 0.5]);
      expect(fit.transform!.scale).toEqual([glb.root.scale.x, glb.root.scale.y, glb.root.scale.z]);
      expect(fit.bounds).not.toBeNull();
      const deck0 = worldOf(glb.node('Deck0')!);
      if (id === 'stepframe') {
        const upper = fit.upperDeck!;
        expect(upper).not.toBeNull();
        const deck1 = worldOf(glb.node('Deck1')!);
        // The low main deck covers local z [-5, 3]; the step lands exactly on the
        // cargo-cell boundary at z = 3.0 (grid row 16), the raised deck covers front rows.
        expect(upper.startZ).toBeCloseTo(3.0, 3);
        expect(upper.endZ).toBeGreaterThanOrEqual((spec.grid[2] * 0.5) / 2 - 1e-6);
        expect(deck1.x).toBeCloseTo(0, 4);
        expect(deck1.y).toBeCloseTo(BED_TOP, 4);
        expect(deck1.z).toBeCloseTo(-1.0, 3);
        expect(deck0.y).toBeCloseTo(upper.y, 3);
        expect(upper.y).toBeCloseTo(1.476, 3);
        expect(deck0.z).toBeGreaterThan(upper.startZ);
        expect(deck0.z).toBeLessThan(upper.endZ);
        expect(rig.deckSurfaceY(-4.5, 0.5)).toBe(BED_TOP);
        expect(rig.deckSurfaceY(0, 0.5)).toBe(BED_TOP);
        expect(rig.deckSurfaceY(2.75, 0.5)).toBe(BED_TOP);
        expect(rig.deckSurfaceY(3.25, 0.5)).toBeCloseTo(upper.y, 3);
        expect(rig.deckSurfaceY(4.75, 0.5)).toBeCloseTo(upper.y, 3);
      } else {
        expect(deck0.x).toBeCloseTo(0, 4);
        expect(deck0.y).toBeCloseTo(BED_TOP, 4);
        expect(deck0.z).toBeCloseTo(0, 3);
        expect(fit.upperDeck).toBeNull();
        expect(rig.deckSurfaceY(0, 0.5)).toBe(BED_TOP);
        expect(rig.deckSurfaceY(2, 1)).toBe(BED_TOP);
      }
      // Grounded wheels and a silhouette contained by the existing blocking envelope.
      const bounds = new THREE.Box3().setFromObject(glb.root);
      expect(bounds.min.y).toBeCloseTo(0, 2);
      expect(fit.wheelContactDelta).toBeLessThanOrEqual(0.02);
      expect(fit.wheelContact.length).toBeGreaterThan(0);
      for (const contact of fit.wheelContact) expect(contact.bottomY, `${id} ${contact.tag}`).toBeCloseTo(0, 2);
      const halfW = (spec.grid[0] * 0.5) / 2;
      const halfL = (spec.grid[2] * 0.5) / 2;
      expect(bounds.min.x).toBeGreaterThanOrEqual(-halfW - 0.58 - 0.02);
      expect(bounds.max.x).toBeLessThanOrEqual(halfW + 0.58 + 0.02);
      expect(bounds.min.z).toBeGreaterThanOrEqual(-halfL - 0.55 - 0.02);
      expect(bounds.max.z).toBeLessThanOrEqual(halfL + 3.15 + 0.02);
      // The whole cargo grid is supported at BED_TOP (or the SF44 raised deck).
      expect(fit.cargoSupport.shortfall).toEqual([0, 0, 0, 0]);
      expect(fit.cargoSupport.edgeSupported).toBe(true);
      expect(fit.cargoSupport.x).toEqual([-halfW, halfW]);
      // The cab stays at +Z (the furthest point is the cab roof/bonnet, beyond the deck).
      expect(bounds.max.z).toBeGreaterThan(4);
      expect(rig.root.position.x).toBe(0);
      expect(rig.root.position.z).toBe(0);

      // GLB wheel nodes spin; procedural wheels would have moved instead on fallback.
      const wheel = glb.wheels[0]!.wheel;
      const rest = glb.restQuaternions.get(wheel.name)!.clone();
      rig.setWheelRoll(0.9);
      expect(wheel.quaternion.angleTo(rest)).toBeCloseTo(0.9, 4);
      rig.setBeaconGlow(0.77);
      expect(rig.beaconMaterial.emissiveIntensity).toBeCloseTo(0.77, 5);
      let glbBeacon = false;
      glb.root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of list as THREE.MeshStandardMaterial[]) {
          if (/^Beacon/.test(material.name) && Math.abs(material.emissiveIntensity - 0.77) < 1e-6) glbBeacon = true;
        }
      });
      expect(glbBeacon).toBe(true);

      rig.dispose();
      expect(rig.fleetModel).toBeNull();
      expect(glb.root.parent).toBeNull();
      expect(glb.nodes.size).toBe(0);
      expect(rig.root.children.length).toBe(proceduralCount);
    }
  }, 60000);

  it('keeps the SF44 FF010 cargo aligned: main deck for rear rows, raised front deck on the step', async () => {
    stubFleetFetch();
    const rig = buildFlatbed(FLATBEDS.stepframe);
    await rig.loadFleetModel();
    expect(rig.fleet.status).toBe('glb');
    const fit = rig.getFitReport()!;
    expect(fit.ok).toBe(true);
    const upper = fit.upperDeck!;
    expect(upper.startZ).toBeCloseTo(3.0, 3);
    const glb = rig.fleetModel!;
    const level = FORKLIFT_LEVELS[9]!;
    const truck = level.trucks[0]!;
    // More than the shift asks for, so that the load reaches the raised deck.
    const full = ['steeldeck_8x4', 'steeldeck_4x4', 'long_truss', 'flight_case', 'deck_legs'].map((loadId) => ({ loadId, count: 2 }));
    const state = new CargoState(FLATBEDS[truck.flatbedId]);
    let count = 0;
    let lowCount = 0;
    let upperCount = 0;
    for (const entry of full) {
      const load = FORKLIFT_LOADS[entry.loadId]!;
      for (let i = 0; i < entry.count; i += 1) {
        const place = state.findBestPlacement(load.equipmentType);
        expect(place, `${entry.loadId} #${i}`).not.toBeNull();
        state.place({ uid: `u${count}`, typeId: load.equipmentType, pos: place!.pos, up: place!.up, yaw: place!.yaw });
        const dims = state.dimsOf(load.equipmentType, place!.up, place!.yaw);
        const x0 = (place!.pos[0] - state.W / 2) * 0.5;
        const z0 = (place!.pos[2] - state.D / 2) * 0.5;
        const z1 = z0 + dims[2] * 0.5;
        const centre = (z0 + z1) / 2;
        // Auto-placements are cargo-cell aligned, so none straddles the step at z = 3.0.
        expect(z0 < upper.startZ && z1 > upper.startZ, `${entry.loadId} #${i} straddles step`).toBe(false);
        const surface = rig.deckSurfaceY(centre, dims[2] * 0.5);
        // The measured deck probe under the footprint centre agrees with the lookup.
        expect(probeDeckSurfaceY(glb, x0 + (dims[0] * 0.5) / 2, centre)).toBeCloseTo(surface, 2);
        if (z0 >= upper.startZ) {
          expect(surface).toBeCloseTo(upper.y, 3);
          upperCount += 1;
        } else {
          expect(surface).toBe(BED_TOP);
          lowCount += 1;
        }
        count += 1;
      }
    }
    // FF010: 9 pieces sit on the low main deck; the front-row deck-legs bundle
    // (local z [4.0, 4.5]) lands on the raised front deck.
    expect(count).toBe(10);
    expect(lowCount).toBe(9);
    expect(upperCount).toBe(1);
    expect(fit.cargoPlacement!.pieces).toBe(4);
    expect(fit.cargoPlacement!.supportedPieces).toBe(4);
    rig.dispose();
  }, 30000);

  it('keeps the procedural flatbed when the GLB is missing or corrupt', async () => {
    for (const mode of ['404', 'corrupt'] as const) {
      stubFleetFetch(mode);
      const rig = buildFlatbed(FLATBEDS.rigid18);
      const before = rig.root.children.length;
      await rig.loadFleetModel();
      expect(rig.fleet.status, mode).toBe('fallback');
      expect(rig.fleet.code).toBe('FB18');
      expect(rig.fleet.reason).toBeTruthy();
      expect(rig.fleetModel).toBeNull();
      expect(rig.root.children.length).toBe(before);
      expect(rig.root.children.every((child) => child.visible)).toBe(true);
      expect(rig.deckSurfaceY(0, 0.5)).toBe(BED_TOP);
      // Procedural fallback wheels still respond.
      const wheel = rig.wheels[0]!;
      rig.setWheelRoll(0.4);
      expect(wheel.rotation.x).toBeCloseTo(0.4, 5);
      rig.dispose();
    }
  }, 30000);

  it('ignores a flatbed load that resolves after switching/dispose', async () => {
    let release!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => { release = resolve; });
    vi.stubGlobal('fetch', vi.fn(() => gate));
    const disposeSpy = vi.spyOn(FleetGlb.prototype, 'dispose');
    const rig = buildFlatbed(FLATBEDS.rigid26);
    const before = rig.root.children.length;
    const loading = rig.loadFleetModel();
    rig.dispose();
    release(new Response(readFileSync(join(ROOT, 'public/assets/models/flatbeds/rigid26.glb')), { status: 200 }));
    await loading;
    expect(rig.fleetModel).toBeNull();
    expect(rig.root.children.length).toBe(before);
    expect(rig.root.children.some((child) => child.name.startsWith('fleet-glb-'))).toBe(false);
    expect(disposeSpy).toHaveBeenCalled();
  }, 30000);
});
