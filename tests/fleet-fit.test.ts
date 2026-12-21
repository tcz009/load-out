import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { VehicleRig, GROUND_Y } from '../src/render/vehicle-model';
import { BED_TOP, CELL, buildFlatbed, type FlatbedRig } from '../src/forklift/forklift-rigs';
import { VEHICLES, VEHICLE_BY_ID } from '../src/game/vehicles';
import { FLATBEDS, type FlatbedSpec } from '../src/forklift/forklift-data';
import { CargoState } from '../src/game/board';
import { CAREER_FLEET_MODEL, FLEET_MODELS, FLATBED_FLEET_MODEL, type FleetCode } from '../src/render/fleet-glb';
import {
  FIT_TOLERANCE,
  FLEET_BED_TOP,
  FLEET_CELL,
  FLEET_GROUND_Y,
  flatbedDeckSurfaceY,
  getFleetFitPlan,
  probeDeckSurfaceY,
  type FleetFitReport,
} from '../src/render/fleet-fit';
import type { VehicleDef } from '../src/game/types';

/**
 * Fleet v2.3 bay / flatbed fit contract.
 *
 * These tests load the real packaged GLBs (same fetch stub as fleet-gameplay)
 * and assert the measured fit report plus the transforms behind it:
 *  - career: wheels touch GROUND_Y, deck at bay floor 0, roof underside at bay
 *    ceiling H, walls aligned to the bay, cargo floor supported to every edge,
 *    closed doors outside the cargo bay and hidden when open;
 *  - flatbeds: deck top at BED_TOP across the whole cargo grid, wheels on y=0,
 *    silhouette inside the existing forklift blocking envelope, SF44 two-level
 *    deck aligned to the cargo-cell boundary;
 *  - gameplay dimensions, cargo grids and blocking constants are unchanged.
 */

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** Source enclosed interior heights (roof underside − deck centre) measured from the supplied GLBs. */
const SOURCE_INTERIOR: Record<string, number> = {
  PV35: 1.669, LU35: 2.138, BX75: 2.508, BX18: 2.508, AB44: 2.508,
};

/** Existing forklift blocking envelope around a flatbed (must match stepForklift in forklift-frenzy.ts). */
const BLOCK = { side: 0.58, rear: 0.55, front: 3.15 };

function stubFleetFetch() {
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname;
    const file = join(ROOT, 'public', raw.split('?')[0]!.slice(1));
    return existsSync(file) ? new Response(readFileSync(file), { status: 200 }) : new Response('missing', { status: 404 });
  }));
}

interface LoadedCareer { vehicle: VehicleDef; rig: VehicleRig; fit: FleetFitReport }
interface LoadedFlatbed { key: string; spec: FlatbedSpec; rig: FlatbedRig; fit: FleetFitReport }

const career: LoadedCareer[] = [];
const flatbeds: LoadedFlatbed[] = [];

beforeAll(async () => {
  // ModelBuilder badges only need a canvas that reports no 2D context.
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  stubFleetFetch();
  for (const vehicle of VEHICLES) {
    const rig = new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
    await rig.loadFleetModel();
    career.push({ vehicle, rig, fit: rig.getFitReport()! });
  }
  for (const [key, spec] of Object.entries(FLATBEDS)) {
    const rig = buildFlatbed(spec);
    await rig.loadFleetModel();
    flatbeds.push({ key, spec, rig, fit: rig.getFitReport()! });
  }
}, 90000);

afterAll(() => {
  for (const item of career) item.rig.dispose();
  for (const item of flatbeds) item.rig.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function worldOf(object: THREE.Object3D): THREE.Vector3 {
  object.updateWorldMatrix(true, false);
  return object.getWorldPosition(new THREE.Vector3());
}

function boxOf(object: THREE.Object3D): THREE.Box3 {
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object);
}

describe('fleet fit constants and plan', () => {
  it('keeps the gameplay constants identical to the rig / scene modules', () => {
    expect(GROUND_Y).toBe(FLEET_GROUND_Y);
    expect(GROUND_Y).toBe(-1.1);
    expect(BED_TOP).toBe(FLEET_BED_TOP);
    expect(BED_TOP).toBe(1.07);
    expect(CELL).toBe(FLEET_CELL);
    expect(CELL).toBe(0.5);
  });

  it('reports a plan row for all five career trucks and all six flatbeds without building rigs', () => {
    const plan = getFleetFitPlan();
    expect(plan.map((row) => row.code)).toEqual(['PV35', 'LU35', 'BX75', 'BX18', 'AB44', 'DS35', 'FB75', 'FB18', 'FB26', 'AF44', 'SF44']);
    expect(plan.filter((row) => row.kind === 'career')).toHaveLength(5);
    expect(plan.filter((row) => row.kind === 'flatbed')).toHaveLength(6);
    for (const row of plan) {
      expect(row.measured).toBe(false);
      expect(row.ok).toBe(true);
      expect(row.transform).toBeNull();
      expect(row.bounds).toBeNull();
      expect(row.cargoPlacement).not.toBeNull();
      expect(row.cargoPlacement!.pieces).toBeGreaterThan(0);
      // Every shipped auto-placement is inside the playable grid. Career reports
      // use bay coordinates [0..W]×[0..D]; flatbed reports use truck-local ±W/2 / ±L/2.
      const [W, H, D] = row.grid;
      const xMin = row.kind === 'career' ? 0 : -W / 2;
      const zMin = row.kind === 'career' ? 0 : -D / 2;
      expect(row.cargoPlacement!.x[0]).toBeGreaterThanOrEqual(xMin - 1e-6);
      expect(row.cargoPlacement!.x[1]).toBeLessThanOrEqual(xMin + W + 1e-6);
      expect(row.cargoPlacement!.y[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(row.cargoPlacement!.y[1]).toBeLessThanOrEqual(H + 1e-6);
      expect(row.cargoPlacement!.z[0]).toBeGreaterThanOrEqual(zMin - 1e-6);
      expect(row.cargoPlacement!.z[1]).toBeLessThanOrEqual(zMin + D + 1e-6);
    }
    for (const row of plan.filter((item) => item.kind === 'career')) {
      const vehicle = VEHICLES.find((candidate) => candidate.id === row.id)!;
      expect(row.grid).toEqual(vehicle.grid);
      expect(row.bay.min).toEqual([0, 0, 0]);
      expect(row.bay.max).toEqual(vehicle.grid);
      expect(row.deckY).toBe(0);
      expect(row.groundY).toBe(-1.1);
      // Career cargo observations cover the full bay in every axis across the 100 shifts.
      expect(row.cargoPlacement!.x[0]).toBe(0);
      expect(row.cargoPlacement!.x[1]).toBe(vehicle.grid[0]);
      expect(row.cargoPlacement!.y[1]).toBe(vehicle.grid[1]);
      expect(row.cargoPlacement!.z[1]).toBe(vehicle.grid[2]);
      expect(row.cargoPlacement!.supportedPieces).toBe(row.cargoPlacement!.pieces);
    }
    for (const row of plan.filter((item) => item.kind === 'flatbed')) {
      const spec = Object.values(FLATBEDS).find((candidate) => candidate.id === row.id)!;
      const W = spec.grid[0] * CELL;
      const L = spec.grid[2] * CELL;
      expect(row.bay.min[0]).toBeCloseTo(-W / 2, 6);
      expect(row.bay.max[0]).toBeCloseTo(W / 2, 6);
      expect(row.bay.min[2]).toBeCloseTo(-L / 2, 6);
      expect(row.bay.max[2]).toBeCloseTo(L / 2, 6);
      expect(row.envelope.min[0]).toBeCloseTo(-W / 2 - BLOCK.side, 6);
      expect(row.envelope.max[0]).toBeCloseTo(W / 2 + BLOCK.side, 6);
      expect(row.envelope.min[2]).toBeCloseTo(-L / 2 - BLOCK.rear, 6);
      expect(row.envelope.max[2]).toBeCloseTo(L / 2 + BLOCK.front, 6);
      expect(row.deckY).toBe(BED_TOP);
      expect(row.cargoPlacement!.supportedPieces).toBe(row.cargoPlacement!.pieces);
    }
    const step = plan.find((row) => row.code === 'SF44')!;
    expect(step.upperDeck).not.toBeNull();
    expect(step.upperDeck!.startZ).toBeCloseTo(3.0, 3);
    expect(step.upperDeck!.endZ).toBeGreaterThanOrEqual(5.0);
    const af44 = plan.find((row) => row.code === 'AF44')!;
    expect(af44.upperDeck).toBeNull();
  });
});

describe('career enclosed bay fit', () => {
  it('grounds every wheel on GROUND_Y and keeps the deck at bay floor 0 with roof at H', () => {
    expect(career).toHaveLength(5);
    for (const { vehicle, rig, fit } of career) {
      const [W, H, D] = vehicle.grid;
      const code = CAREER_FLEET_MODEL[vehicle.id]!;
      // Playable grid is untouched.
      expect([rig.W, rig.H, rig.D]).toEqual([W, H, D]);
      expect(fit.code).toBe(code);
      expect(fit.kind).toBe('career');
      expect(fit.measured).toBe(true);
      expect(fit.ok, `${code} failed: ${JSON.stringify(fit.checks.filter((c) => !c.ok))}`).toBe(true);
      expect(fit.grid).toEqual([W, H, D]);
      expect(fit.bay).toEqual({ min: [0, 0, 0], max: [W, H, D] });
      expect(fit.deckY).toBe(0);
      expect(fit.groundY).toBe(-1.1);
      for (const check of fit.checks) expect(check.ok, `${code} ${check.name}: ${check.actual}/${check.tolerance}`).toBe(true);

      // Exact transform record: rotation PI, X/Z fill the bay footprint, Y fills the interior.
      const transform = fit.transform!;
      expect(transform.rotationY).toBeCloseTo(Math.PI, 9);
      expect(transform.scale[0]).toBeCloseTo(W / FLEET_MODELS[code].deckSize![0], 4);
      expect(transform.scale[2]).toBeCloseTo(D / FLEET_MODELS[code].deckSize![1], 4);
      expect(transform.scale[1]).toBeCloseTo(H / SOURCE_INTERIOR[code]!, 2);
      const glb = rig.fleetModel!;
      expect(glb.root.scale.x).toBeCloseTo(transform.scale[0], 6);
      expect(glb.root.scale.y).toBeCloseTo(transform.scale[1], 6);
      expect(glb.root.scale.z).toBeCloseTo(transform.scale[2], 6);

      // Wheel bottoms land on GROUND_Y; nothing at all is below the road any more.
      glb.root.updateMatrixWorld(true);
      expect(fit.wheelContact.length).toBeGreaterThanOrEqual(4);
      for (const contact of fit.wheelContact) {
        expect(contact.bottomY, `${code} ${contact.tag}`).toBeCloseTo(GROUND_Y, 2);
        expect(Math.abs(contact.delta), `${code} ${contact.tag}`).toBeLessThanOrEqual(FIT_TOLERANCE.wheelContact);
      }
      expect(fit.wheelContactDelta).toBeLessThanOrEqual(FIT_TOLERANCE.wheelContact);
      const bounds = boxOf(glb.root);
      expect(bounds.min.y).toBeCloseTo(GROUND_Y, 2);
      expect(fit.overhang!.belowGround).toBeLessThanOrEqual(0.02);

      // Deck at (W/2, 0, D/2); roof underside on the bay ceiling; walls just outside the bay walls.
      const deck = worldOf(glb.node('Deck0')!);
      expect(deck.x).toBeCloseTo(W / 2, 3);
      expect(deck.y).toBeCloseTo(0, 3);
      expect(deck.z).toBeCloseTo(D / 2, 3);
      expect(fit.deckActualY).toBeCloseTo(0, 2);
      const roof = boxOf(glb.node('Roof')!);
      expect(roof.min.y).toBeCloseTo(H, 2);
      // Cutaway: roof hidden while loading; visible again only for the closed send-off.
      expect(glb.node('Roof')!.visible).toBe(false);

      // Cargo support: probes at bay corners/edges/centre all land on the deck at y = 0.
      for (const [x, z] of [[0.02, 0.02], [W - 0.02, 0.02], [0.02, D - 0.02], [W - 0.02, D - 0.02], [W / 2, D / 2]] as [number, number][]) {
        expect(probeDeckSurfaceY(glb, x, z, 1.2), `${code} probe (${x},${z})`).toBeCloseTo(0, 2);
      }
      expect(fit.cargoSupport.shortfall).toEqual([0, 0, 0, 0]);
      expect(fit.cargoSupport.edgeSupported).toBe(true);
      expect(fit.cargoSupport.x).toEqual([0, W]);
      expect(fit.cargoSupport.z).toEqual([0, D]);

      // Cargo placement observations from the shipped career levels stay inside the bay.
      expect(fit.cargoPlacement!.supportedPieces).toBe(fit.cargoPlacement!.pieces);
      expect(fit.cargoPlacement!.x).toEqual([0, W]);
      expect(fit.cargoPlacement!.y[1]).toBe(H);
      expect(fit.cargoPlacement!.z).toEqual([0, D]);
      expect(fit.cargoPlacement!.pieces).toBeGreaterThan(40);
    }
    // The below-deck compression is what turns the old sunk wheels into grounded ones:
    // the root Y position is the old source-ground world height (-sy*deckY), which
    // used to be the wheel bottom (0.57-1.87 m below GROUND_Y).
    for (const { fit } of career) {
      const oldWheelBottom = fit.transform!.position[1];
      expect(oldWheelBottom).toBeLessThan(-1.6);
      expect(fit.wheelContact.every((contact) => contact.bottomY > -1.12)).toBe(true);
    }
  }, 60000);

  it('keeps closed doors outside the cargo bay and hides every leaf when loading', () => {
    for (const { vehicle, rig, fit } of career) {
      const [W, H, D] = vehicle.grid;
      const glb = rig.fleetModel!;
      const door = fit.doorClearance!;
      expect(door, vehicle.id).not.toBeNull();
      // Measure leaves in the closed (rest) pose; loading opens them.
      rig.setDoorOpenness(0, true);
      // Closed leaves sit behind the cargo bay (never intrude into z ∈ [0, D]).
      expect(door.closedMinZ, `${vehicle.id} closed door min z`).toBeGreaterThanOrEqual(D - FIT_TOLERANCE.doorIntrusion);
      expect(door.beyondGridZ, `${vehicle.id} closed door overhang`).toBeGreaterThan(0);
      expect(door.beyondGridZ, `${vehicle.id} closed door overhang`).toBeLessThanOrEqual(FIT_TOLERANCE.doorBeyondGrid);
      // Door geometry stays within the bay width.
      const leafNames = [...glb.nodes.keys()].filter((name) => /^Door-1$|^Door1$|^Slat\d+$/.test(name));
      expect(leafNames.length, vehicle.id).toBeGreaterThan(0);
      for (const name of leafNames) {
        const leaf = boxOf(glb.node(name)!);
        expect(leaf.min.x, `${vehicle.id} ${name} x`).toBeGreaterThanOrEqual(-0.35);
        expect(leaf.max.x, `${vehicle.id} ${name} x`).toBeLessThanOrEqual(W + 0.35);
      }
      // Loading pose (doors fully open): every leaf / roller slat is hidden.
      rig.setDoorOpenness(1, true);
      for (const name of leafNames) expect(glb.node(name)!.visible, `${vehicle.id} ${name} open`).toBe(false);
      expect(door.openHidden).toBe(true);
      // Closed send-off pose: leaves are visible again and still clear of the cargo bay.
      rig.setDoorOpenness(0, true);
      for (const name of leafNames) expect(glb.node(name)!.visible, `${vehicle.id} ${name} closed`).toBe(true);
      rig.setDoorOpenness(1, true);
    }
    const bx75 = career.find((item) => item.vehicle.id === 'rigid7_5')!;
    expect([...bx75.rig.fleetModel!.nodes.keys()].some((name) => /^Slat\d+$/.test(name))).toBe(true);
    expect(bx75.fit.doorClearance!.beyondGridZ).toBeLessThan(0.35);
  });

  it('keeps cargo support, walls and the cutaway pose working after door/lift/spin updates', () => {
    for (const { vehicle, rig, fit } of career) {
      const glb = rig.fleetModel!;
      const [W, D] = [vehicle.grid[0], vehicle.grid[2]];
      // Move every animated pivot, then re-measure the static support surface.
      rig.setDoorOpenness(0, true);
      rig.setTailLiftTarget(-0.86, true);
      rig.setWheelSpin(4);
      for (let i = 0; i < 5; i += 1) rig.update(1 / 60);
      expect(probeDeckSurfaceY(glb, W / 2, D / 2, 1.2), vehicle.id).toBeCloseTo(0, 2);
      expect(glb.node('Roof')!.visible, vehicle.id).toBe(true);
      rig.setDoorOpenness(1, true);
      rig.setTailLiftTarget(0, true);
      rig.setWheelSpin(0);
      expect(glb.node('Roof')!.visible, vehicle.id).toBe(false);
      // The stored report is a defensive copy and still matches.
      expect(rig.getFitReport()).toEqual(fit);
      expect(rig.getFitReport()!.ok).toBe(true);
      const copy = rig.getFitReport()!;
      copy.ok = false;
      copy.checks.length = 0;
      expect(rig.getFitReport()!.ok).toBe(true);
      expect(rig.getFitReport()!.checks.length).toBeGreaterThan(5);
    }
  });

  it('measures the open-door cutaway even when the GLB activates in the closed Home pose', async () => {
    // The Home screen shows the next truck with closed doors; the GLB activates there
    // before showLevel() opens the doors. The report must not depend on that order.
    const vehicle = VEHICLE_BY_ID.transit!;
    const rig = new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
    rig.setDoorOpenness(0, true);
    await rig.loadFleetModel();
    const glb = rig.fleetModel!;
    const fit = rig.getFitReport()!;
    expect(rig.getFleetState().status).toBe('glb');
    expect(fit.ok).toBe(true);
    expect(fit.doorClearance!.openHidden).toBe(true);
    // The pre-activation closed pose is restored: leaves visible while parked on Home.
    expect(glb.node('Door1')!.visible).toBe(true);
    expect(glb.node('Door-1')!.visible).toBe(true);
    // Opening the doors for loading hides them again.
    rig.setDoorOpenness(1, true);
    expect(glb.node('Door1')!.visible).toBe(false);
    expect(glb.node('Door-1')!.visible).toBe(false);
    rig.dispose();
  }, 30000);

  it('reports no fit while a GLB has not loaded and after dispose', async () => {
    const vehicle = VEHICLES[0]!;
    const rig = new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
    expect(rig.getFitReport()).toBeNull();
    rig.dispose();
    expect(rig.getFitReport()).toBeNull();
    // A failed load also leaves no measured report.
    vi.stubGlobal('fetch', vi.fn(async () => new Response('missing', { status: 404 })));
    const failed = new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
    await failed.loadFleetModel();
    expect(failed.getFleetState().status).toBe('fallback');
    expect(failed.getFitReport()).toBeNull();
    failed.dispose();
    stubFleetFetch();
  }, 30000);
});

describe('flatbed cargo-grid fit', () => {
  it('fits deck top at BED_TOP, grounds wheels and contains the silhouette for all six', () => {
    expect(flatbeds).toHaveLength(6);
    for (const { key, spec, rig, fit } of flatbeds) {
      const W = spec.grid[0] * CELL;
      const H = spec.grid[1] * CELL;
      const L = spec.grid[2] * CELL;
      const code = FLATBED_FLEET_MODEL[spec.id]!;
      // Gameplay footprint / height are untouched.
      expect([rig.width, rig.length, rig.height]).toEqual([W, L, BED_TOP]);
      expect(rig.root.position.x).toBe(0);
      expect(rig.root.position.z).toBe(0);
      expect(fit.code).toBe(code);
      expect(fit.kind).toBe('flatbed');
      expect(fit.id).toBe(spec.id);
      expect(fit.measured).toBe(true);
      expect(fit.ok, `${code} failed: ${JSON.stringify(fit.checks.filter((c) => !c.ok))}`).toBe(true);
      expect(fit.grid).toEqual([W, H, L]);
      expect(fit.deckY).toBe(BED_TOP);
      expect(fit.groundY).toBe(0);
      for (const check of fit.checks) expect(check.ok, `${code} ${check.name}: ${check.actual}/${check.tolerance}`).toBe(true);

      const glb = rig.fleetModel!;
      glb.root.updateMatrixWorld(true);
      expect(glb.root.rotation.y).toBe(0);
      expect(fit.transform!.rotationY).toBe(0);
      expect(glb.root.scale.x).toBeCloseTo(fit.transform!.scale[0], 6);
      expect(fit.transform!.scale[0]).toBeGreaterThan(1.2); // deck is scaled onto the grid, not raw 1:1

      // Deck top at BED_TOP and wheel contact exactly on the ground plane.
      expect(fit.deckActualY).toBeCloseTo(BED_TOP, 2);
      expect(fit.wheelContactDelta!).toBeLessThanOrEqual(FIT_TOLERANCE.wheelContact);
      expect(fit.wheelContact.length).toBeGreaterThanOrEqual(4);
      for (const contact of fit.wheelContact) {
        expect(contact.bottomY, `${code} ${contact.tag}`).toBeCloseTo(0, 2);
        expect(Math.abs(contact.delta), `${code} ${contact.tag}`).toBeLessThanOrEqual(FIT_TOLERANCE.wheelContact);
      }
      const bounds = boxOf(glb.root);
      expect(bounds.min.y).toBeGreaterThanOrEqual(-FIT_TOLERANCE.silhouette);
      expect(fit.overhang!.belowGround).toBeLessThanOrEqual(FIT_TOLERANCE.silhouette);

      // Full visual silhouette inside the existing forklift blocking envelope.
      expect(bounds.min.x, `${code} min x`).toBeGreaterThanOrEqual(-W / 2 - BLOCK.side - FIT_TOLERANCE.silhouette);
      expect(bounds.max.x, `${code} max x`).toBeLessThanOrEqual(W / 2 + BLOCK.side + FIT_TOLERANCE.silhouette);
      expect(bounds.min.z, `${code} min z`).toBeGreaterThanOrEqual(-L / 2 - BLOCK.rear - FIT_TOLERANCE.silhouette);
      expect(bounds.max.z, `${code} max z`).toBeLessThanOrEqual(L / 2 + BLOCK.front + FIT_TOLERANCE.silhouette);
      expect(bounds.max.z, `${code} cab`).toBeGreaterThan(L / 2 + 2);

      // Deck support covers the whole cargo grid: no unsupported strip on any edge.
      expect(fit.cargoSupport.shortfall).toEqual([0, 0, 0, 0]);
      expect(fit.cargoSupport.edgeSupported).toBe(true);
      expect(fit.cargoSupport.x).toEqual([-W / 2, W / 2]);
      if (key === 'stepframe') {
        expect(fit.cargoSupport.z[0]).toBeCloseTo(-L / 2, 3);
        expect(fit.cargoSupport.z[1]).toBeGreaterThanOrEqual(L / 2);
      } else {
        expect(fit.cargoSupport.z).toEqual([-L / 2, L / 2]);
      }

      // Observed shipped auto-placement extents stay inside the supported grid.
      const placement = fit.cargoPlacement!;
      expect(placement.pieces).toBeGreaterThan(0);
      expect(placement.supportedPieces).toBe(placement.pieces);
      expect(placement.x[0]).toBeGreaterThanOrEqual(-W / 2 - 1e-6);
      expect(placement.x[1]).toBeLessThanOrEqual(W / 2 + 1e-6);
      expect(placement.z[0]).toBeGreaterThanOrEqual(-L / 2 - 1e-6);
      expect(placement.z[1]).toBeLessThanOrEqual(L / 2 + 1e-6);

      // The whole load bed: probes at cell centres of the four corner cells and edge cells.
      const cx = W / 2 - CELL / 2;
      const cz = L / 2 - CELL / 2;
      const probes: [number, number][] = [
        [-cx, -cz], [cx, -cz], [-cx, cz], [cx, cz], [0, -cz], [0, cz], [-cx, 0], [cx, 0], [0, 0],
      ];
      for (const [x, z] of probes) {
        const expected = flatbedDeckSurfaceY(fit.upperDeck, z, CELL, BED_TOP);
        expect(probeDeckSurfaceY(glb, x, z, 2.6), `${code} probe (${x},${z})`).toBeCloseTo(expected, 2);
        // The rig's public surface lookup agrees with the measured deck at this point.
        expect(rig.deckSurfaceY(z, CELL)).toBeCloseTo(expected, 3);
      }
    }
  }, 60000);

  it('supports cargo placed in every corner cell and on both sides of the SF44 step', () => {
    const typeId = 'flight_small'; // 1 × 1 × 1 cell, yaw-rotatable, 14 kg
    for (const { key, spec, rig, fit } of flatbeds) {
      const glb = rig.fleetModel!;
      const [Wc, , Dc] = spec.grid;
      const W = Wc * CELL;
      const L = Dc * CELL;
      const state = new CargoState(spec);
      const cells: [number, number][] = [[0, 0], [Wc - 1, 0], [0, Dc - 1], [Wc - 1, Dc - 1]];
      if (key === 'stepframe') cells.push([0, 15], [Wc - 1, 15], [0, 16], [Wc - 1, 16]);
      let placed = 0;
      for (const [cx, cz] of cells) {
        const pos: [number, number, number] = [cx, 0, cz];
        const check = state.place({ uid: `edge-${placed}`, typeId, pos, up: 1, yaw: 0 });
        expect(check.ok, `${key} corner cell (${cx},${cz}): ${check.reason}`).toBe(true);
        const dims = state.dimsOf(typeId, 1, 0);
        const x0 = (cx - Wc / 2) * CELL;
        const z0 = (cz - Dc / 2) * CELL;
        const z1 = z0 + dims[2] * CELL;
        const centreX = x0 + (dims[0] * CELL) / 2;
        const centreZ = z0 + (dims[2] * CELL) / 2;
        // Footprint corners stay inside the measured support extents.
        expect(x0).toBeGreaterThanOrEqual(fit.cargoSupport.x[0] - 1e-6);
        expect(x0 + dims[0] * CELL).toBeLessThanOrEqual(fit.cargoSupport.x[1] + 1e-6);
        expect(z0).toBeGreaterThanOrEqual(fit.cargoSupport.z[0] - 1e-6);
        expect(z1).toBeLessThanOrEqual(fit.cargoSupport.z[1] + 1e-6);
        // Surface the placement code will use matches the measured deck under the footprint centre.
        const surface = rig.deckSurfaceY(centreZ, dims[2] * CELL);
        expect(surface, `${key} cell (${cx},${cz})`).toBeCloseTo(probeDeckSurfaceY(glb, centreX, centreZ, 2.6)!, 2);
        if (key === 'stepframe') {
          // Rows 0..15 (local z < 3.0) sit on the low main deck; rows 16..19 on the raised deck.
          const expected = z0 >= 3.0 - 1e-9 ? fit.upperDeck!.y : BED_TOP;
          expect(surface, `${key} cell (${cx},${cz})`).toBeCloseTo(expected, 3);
          expect(z0 < 3.0 && z1 > 3.0, `${key} cell (${cx},${cz}) straddles step`).toBe(false);
        } else {
          expect(surface).toBe(BED_TOP);
        }
        placed += 1;
      }
      expect(placed).toBe(cells.length);
      expect(state.metrics().valid, `${key} edge-load validity`).toBe(true);
    }
  }, 60000);

  it('keeps the SF44 two-level deck aligned to the cargo-cell boundary at z = +3.0', () => {
    const { rig, fit } = flatbeds.find((item) => item.key === 'stepframe')!;
    const glb = rig.fleetModel!;
    const upper = fit.upperDeck!;
    expect(upper).not.toBeNull();
    expect(upper.startZ).toBeCloseTo(3.0, 3);
    expect(upper.y).toBeCloseTo(BED_TOP + 0.406, 2);
    expect(upper.endZ).toBeGreaterThanOrEqual(5.0);
    expect(fit.cargoSupport.z[1]).toBeCloseTo(upper.endZ, 3);
    // Low main deck at BED_TOP up to the step, raised deck at upper.y from the step to the front.
    expect(rig.deckSurfaceY(2.75, 0.5)).toBe(BED_TOP);
    expect(rig.deckSurfaceY(3.25, 0.5)).toBeCloseTo(upper.y, 3);
    expect(probeDeckSurfaceY(glb, 0, 2.75, 2.6)).toBeCloseTo(BED_TOP, 2);
    expect(probeDeckSurfaceY(glb, 0, 3.25, 2.6)).toBeCloseTo(upper.y, 2);
    // The visual step edge is a riser band centred on local z = +3.0: the low deck
    // reaches it from behind and the raised deck top takes over just in front of it.
    expect(probeDeckSurfaceY(glb, 0.5, 2.90, 2.6)).toBeCloseTo(BED_TOP, 2);
    expect(probeDeckSurfaceY(glb, 0.5, 3.06, 2.6)).toBeCloseTo(upper.y, 2);
    const riser = probeDeckSurfaceY(glb, 0.5, 3.0, 2.6)!;
    expect(riser).toBeGreaterThanOrEqual(upper.y - 0.005);
    expect(riser).toBeLessThanOrEqual(upper.y + 0.03);
    // A manual footprint straddling the step uses the documented centre fallback (both heights sane).
    expect([BED_TOP, upper.y]).toContain(rig.deckSurfaceY(3.0, 1.0));
    // The raised front deck node lives on the front half of the bed, not beyond the grid.
    const deck0 = worldOf(glb.node('Deck0')!);
    const deck1 = worldOf(glb.node('Deck1')!);
    expect(deck1.y).toBeCloseTo(BED_TOP, 3);
    expect(deck0.y).toBeCloseTo(upper.y, 3);
    expect(deck0.z).toBeGreaterThan(upper.startZ);
    expect(deck0.z).toBeLessThan(upper.endZ);
    expect(deck1.z).toBeCloseTo(-1.0, 3);
    // FF010's real auto-placement: 9 pieces on the low deck, the front-row deck legs on the raised deck.
    expect(fit.cargoPlacement!.levels).toBe(1);
    expect(fit.cargoPlacement!.pieces).toBe(10);
    expect(fit.cargoPlacement!.supportedPieces).toBe(10);
  });

  it('keeps AF44 (and every other flatbed) rear overhang inside the rear blocking allowance', () => {
    for (const { spec, fit } of flatbeds) {
      const L = spec.grid[2] * CELL;
      // Rear overhang stays inside the 0.55 m allowance the forklift collision rule keeps behind the grid.
      expect(fit.overhang!.rear, spec.id).toBeLessThanOrEqual(BLOCK.rear + FIT_TOLERANCE.silhouette);
      // Front silhouette fills but never exceeds the 3.15 m cab allowance.
      expect(fit.overhang!.front, spec.id).toBeLessThanOrEqual(BLOCK.front + FIT_TOLERANCE.silhouette);
      expect(fit.overhang!.front, spec.id).toBeGreaterThan(0);
      expect(fit.overhang!.side, spec.id).toBeLessThanOrEqual(BLOCK.side + FIT_TOLERANCE.silhouette);
      expect(fit.bounds!.max[2] - fit.bounds!.min[2], spec.id).toBeLessThanOrEqual(L + BLOCK.front + BLOCK.rear + 0.05);
    }
    const af = flatbeds.find((item) => item.key === 'artic44')!;
    expect(af.fit.overhang!.front).toBeLessThanOrEqual(BLOCK.front);
    expect(af.fit.overhang!.rear).toBeLessThanOrEqual(BLOCK.rear);
    expect(af.fit.transform!.scale[2]).toBeLessThan(1); // 12.55 m art deck compressed onto the 10 m grid
  });

  it('measures flatbed fit in truck-local coordinates when the rig is placed in the yard', async () => {
    // Forklift Frenzy adds rig.root at truck.x (e.g. 6.4); the report must stay in
    // truck-local metres so deck/support/envelope checks are independent of yard x.
    const spec = FLATBEDS.artic44!;
    const rig = buildFlatbed(spec);
    rig.root.position.set(6.4, 0, 0);
    await rig.loadFleetModel();
    const fit = rig.getFitReport()!;
    expect(fit.ok, JSON.stringify(fit.checks.filter((c) => !c.ok))).toBe(true);
    expect(fit.bounds!.min[0]).toBeCloseTo(-2.177, 2);
    expect(fit.bounds!.max[0]).toBeCloseTo(2.177, 2);
    expect(fit.cargoSupport.x).toEqual([-1.75, 1.75]);
    expect(fit.deckActualY).toBeCloseTo(BED_TOP, 2);
    expect(fit.wheelContact.every((contact) => Math.abs(contact.bottomY) <= 0.02)).toBe(true);
    rig.root.updateMatrixWorld(true);
    // World bounds are shifted by the truck position; the report stays truck-local.
    const world = boxOf(rig.fleetModel!.root);
    expect(world.min.x).toBeCloseTo(6.4 - 2.177, 1);
    expect(world.max.x - world.min.x).toBeCloseTo(fit.bounds!.max[0] - fit.bounds!.min[0], 2);
    rig.dispose();
  }, 30000);

  it('exposes fit reports without disturbing fallback behaviour', async () => {
    const spec = FLATBEDS.rigid26!;
    const rig = buildFlatbed(spec);
    expect(rig.getFitReport()).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('missing', { status: 404 })));
    await rig.loadFleetModel();
    expect(rig.fleet.status).toBe('fallback');
    expect(rig.getFitReport()).toBeNull();
    rig.dispose();
    stubFleetFetch();
    // Report rows are defensive copies.
    const loaded = flatbeds.find((item) => item.key === 'rigid26')!;
    const copy = loaded.rig.getFitReport()!;
    copy.ok = false;
    copy.checks.length = 0;
    expect(loaded.rig.getFitReport()!.ok).toBe(true);
    expect(loaded.rig.getFitReport()!.checks.length).toBeGreaterThan(5);
  }, 30000);
});
