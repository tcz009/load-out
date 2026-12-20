import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { VEHICLES } from '../src/game/vehicles';
import { VehicleRig } from '../src/render/vehicle-model';

beforeEach(() => {
  // The model only needs DOM canvas for optional badge textures; use fallback material.
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
});

afterEach(() => vi.unstubAllGlobals());

function build(index: number): VehicleRig {
  const vehicle = VEHICLES[index];
  return new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
}

describe('fleet cosmetic rig', () => {
  it('keeps cargo-grid dimensions and near-wall cutaway on all five vehicles', () => {
    for (let i = 0; i < VEHICLES.length; i += 1) {
      const rig = build(i);
      expect([rig.W, rig.H, rig.D]).toEqual(VEHICLES[i].grid);
      const bounds = new THREE.Box3().setFromObject(rig.root);
      expect([bounds.min.x, bounds.min.y, bounds.min.z, bounds.max.x, bounds.max.y, bounds.max.z]
        .every(Number.isFinite)).toBe(true);
      expect(rig.root.getObjectByName('vehicle-wall-1')?.visible).toBe(false);
      rig.setCameraSide(-1);
      expect(rig.root.getObjectByName('vehicle-wall--1')?.visible).toBe(false);
      expect(rig.root.getObjectByName('vehicle-wall-1')?.visible).toBe(true);
    }
  });

  it('encloses only a moving departure with closed doors and clears on reload', () => {
    const rig = build(1);
    const roof = rig.root.getObjectByName('vehicle-departure-roof')!;
    rig.setDoorOpenness(0, true);
    expect(roof.visible).toBe(false); // home and reduced-motion success: still cutaway
    rig.setDoorOpenness(1, true);
    rig.setWheelSpin(7.5);
    expect(roof.visible).toBe(false);
    rig.setDoorOpenness(0);
    for (let i = 0; i < 12; i += 1) rig.update(0.05);
    expect(roof.visible).toBe(false); // straps/cargo are still visible during initial closure
    for (let i = 0; i < 10; i += 1) rig.update(0.05);
    expect(roof.visible).toBe(true);
    rig.setCameraSide(-1);
    expect(rig.root.getObjectByName('vehicle-wall--1')?.visible).toBe(true);
    expect(rig.root.getObjectByName('vehicle-wall-1')?.visible).toBe(true);
    rig.setWheelSpin(0);
    expect(roof.visible).toBe(false);
    expect(rig.root.getObjectByName('vehicle-wall--1')?.visible).toBe(false);
  });

  it('stows the lift with closed doors without changing the loading lift height', () => {
    expect(build(0).root.getObjectByName('vehicle-tail-lift')).toBeUndefined();
    const rig = build(1);
    const lift = rig.root.getObjectByName('vehicle-tail-lift')!;
    rig.setTailLiftTarget(0, true);
    expect(lift.rotation.x).toBeCloseTo(0);
    expect(lift.position.y).toBeCloseTo(0);
    rig.setDoorOpenness(0, true);
    expect(lift.rotation.x).toBeLessThan(-1.4);
    expect(lift.position.y).toBeCloseTo(-0.12);
    rig.setDoorOpenness(1, true);
    expect(lift.rotation.x).toBeCloseTo(0);
    expect(lift.position.y).toBeCloseTo(0);
  });
});
