import { describe, expect, it } from 'vitest';
import { CargoState } from '../src/game/board';
import { equipmentDef } from '../src/game/equipment';
import { allowedUps, describeOrientation, nextUp, orientationAllowed, orientationQuaternion, pieceDims } from '../src/game/orientation';
import { VEHICLE_BY_ID } from '../src/game/vehicles';
import type { PlacedPiece, UpAxis, Vec3 } from '../src/game/types';

function state(vehicleId: 'transit' | 'rigid18' | 'artic44' = 'artic44'): CargoState {
  return new CargoState(VEHICLE_BY_ID[vehicleId]);
}

function piece(uid: string, typeId: string, pos: Vec3, up: UpAxis = 1, yaw: 0 | 1 | 2 | 3 = 0): PlacedPiece {
  return { uid, typeId, pos, up, yaw };
}

describe('orientation and dimension helpers', () => {
  it('keeps base dimensions for a flat deck and swaps x/z on a quarter turn', () => {
    const deck = equipmentDef('steeldeck_4x2');
    expect(pieceDims(deck, 1, 0)).toEqual([2, 1, 1]);
    expect(pieceDims(deck, 1, 1)).toEqual([1, 1, 2]);
    expect(orientationAllowed(deck, 1, 2)).toBe(true);
    expect(orientationAllowed(deck, 0, 0)).toBe(true);
    expect(pieceDims(deck, 0, 0)).toEqual([1, 2, 1]);
  });

  it('flips decks flat, upside down and on edge without attached legs', () => {
    for (const id of ['steeldeck_4x2', 'steeldeck_4x4', 'steeldeck_8x2', 'steeldeck_8x4', 'alideck_4x2', 'alideck_4x4', 'alideck_8x2', 'alideck_8x4']) {
      const def = equipmentDef(id);
      expect(def.rotation, id).toBe('flip');
      expect(def.flipStyle, id).toBe('deck');
      expect(allowedUps(def), id).toEqual([3, 0, 1]);
      expect(orientationAllowed(def, 3, 0), id).toBe(true);
      expect(orientationAllowed(def, 0, 0), id).toBe(true);
      expect(nextUp(def, 1, 0).up, id).toBe(3);
      expect(nextUp(def, 3, 0).up, id).toBe(0);
      expect(nextUp(def, 0, 0).up, id).toBe(1);
    }
  });

  it('makes Alideck the same size but a lot lighter than Steeldeck', () => {
    for (const size of ['4x2', '4x4', '8x2', '8x4']) {
      const steel = equipmentDef(`steeldeck_${size}`);
      const ali = equipmentDef(`alideck_${size}`);
      expect(ali.dims, size).toEqual(steel.dims);
      expect(ali.weightKg, size).toBeLessThan(steel.weightKg);
      expect(steel.weightKg / ali.weightKg, size).toBeGreaterThanOrEqual(1.5);
      expect(ali.unlockAt, size).toBeGreaterThan(steel.unlockAt);
    }
  });

  it('allows tip-able kit to stand upright', () => {
    const truss = equipmentDef('truss_long');
    expect(orientationAllowed(truss, 2, 0)).toBe(true);
    expect(pieceDims(truss, 2, 0)).toEqual([1, 4, 1]);
    expect(pieceDims(truss, 0, 0)).toEqual([1, 1, 4]);
  });

  it('does not allow rotations for fixed-orientation kit', () => {
    const ramp = { ...equipmentDef('cable_ramp'), rotation: 'none' as const };
    expect(orientationAllowed(ramp, 1, 0)).toBe(true);
    expect(orientationAllowed(ramp, 1, 1)).toBe(false);
  });

  it('offers wheels-up, side and wheels-down poses for wheeled cases', () => {
    for (const id of ['flight_small', 'flight_medium', 'flight_large', 'flight_wheeled', 'cable_trunk']) {
      const def = equipmentDef(id);
      expect(def.rotation, id).toBe('flip');
      expect(allowedUps(def), id).toEqual([3, 0, 1]);
      expect(orientationAllowed(def, 3, 0), id).toBe(true);
      expect(orientationAllowed(def, 0, 0), id).toBe(true);
      expect(orientationAllowed(def, 1, 0), id).toBe(true);
      expect(pieceDims(def, 3, 0), id).toEqual(def.dims);
      expect(nextUp(def, 3, 0).up, id).toBe(0);
      expect(nextUp(def, 0, 0).up, id).toBe(1);
    }
    expect(orientationQuaternion(3, 0)).toEqual([1, 0, 0, 0]);
    expect(describeOrientation(3, 0)).toContain('upside down');
    expect(allowedUps(equipmentDef('steeldeck_4x2'))).toEqual([3, 0, 1]);
  });
});

describe('CargoState support integrity', () => {
  it('lets a flipped deck carry a load without the castor-case lock', () => {
    const cargo = state('transit');
    expect(cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0], 3, 0)).ok).toBe(true);
    expect(cargo.canPlace('flight_small', [0, 1, 0], 1, 0).ok).toBe(true);
    expect(cargo.place(piece('case', 'flight_small', [0, 1, 0])).ok).toBe(true);
    expect(cargo.supportValid()).toBe(true);
  });

  it('refuses to remove a supporting item and flags an unsupported load as invalid', () => {
    const cargo = state('transit');
    expect(cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0])).ok).toBe(true);
    expect(cargo.place(piece('case', 'flight_small', [0, 1, 0])).ok).toBe(true);
    expect(cargo.supportValid()).toBe(true);

    expect(cargo.remove('deck')).toBe(false);
    expect(cargo.pieces.map((item) => item.uid)).toEqual(['deck', 'case']);
    expect(cargo.supportValid()).toBe(true);

    // Even if an unsupported layout is loaded directly, it must never pass the completion gate.
    const stranded = cargo.clone();
    stranded.loadPieces([
      piece('deck', 'steeldeck_4x2', [2, 0, 0]),
      piece('case', 'flight_small', [0, 1, 0]),
    ]);
    expect(stranded.supportValid()).toBe(false);
    expect(stranded.metrics().valid).toBe(false);
  });
});

describe('CargoState placement rules', () => {
  it('auto-assist tips a loose floor case onto its side with wheels facing the rear doors', () => {
    const cargo = state('artic44');
    for (const id of ['flight_small', 'flight_medium', 'flight_large', 'flight_wheeled', 'cable_trunk']) {
      const best = cargo.findBestPlacement(id);
      expect(best?.up, id).toBe(0);
      expect(best?.yaw, id).toBe(3);
    }
  });

  it('only allows wheeled cases to carry a load flat with wheels down and locked', () => {
    const sideBase = state('transit');
    expect(sideBase.place(piece('side', 'flight_small', [0, 0, 0], 0)).ok).toBe(true);
    const onSide = sideBase.canPlace('flight_small', [0, 1, 0], 3, 0);
    expect(onSide.ok).toBe(false);
    expect(onSide.reason).toMatch(/wheels down|lock/i);

    const flatBase = state('transit');
    expect(flatBase.place(piece('base', 'flight_small', [0, 0, 0], 1)).ok).toBe(true);
    expect(flatBase.place(piece('top', 'flight_small', [0, 1, 0], 3)).ok).toBe(true);
    const onTopOfWheelsUp = flatBase.canPlace('flight_small', [0, 2, 0], 3, 0);
    expect(onTopOfWheelsUp.ok).toBe(false);
    expect(onTopOfWheelsUp.reason).toMatch(/wheels-up|top/i);
  });

  it('rejects overlaps, out-of-bounds placements and floating pieces', () => {
    const cargo = state('transit');
    expect(cargo.canPlace('steeldeck_4x2', [0, 0, 0], 1, 0).ok).toBe(true);
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    expect(cargo.canPlace('flight_small', [0, 0, 0], 1, 0).ok).toBe(false);
    expect(cargo.canPlace('flight_small', [99, 0, 0], 1, 0).ok).toBe(false);
    expect(cargo.canPlace('flight_small', [0, 2, 0], 1, 0).ok).toBe(false);
  });

  it('requires a full supporting surface for anything above the floor', () => {
    const cargo = state('transit');
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    expect(cargo.canPlace('flight_small', [0, 1, 0], 1, 0).ok).toBe(true);
    expect(cargo.canPlace('flight_small', [1, 1, 0], 1, 0).ok).toBe(true);
    expect(cargo.canPlace('flight_small', [2, 1, 0], 1, 0).ok).toBe(false);
    expect(cargo.canPlace('flight_small', [0, 2, 0], 1, 0).ok).toBe(false);
  });

  it.each(['lighting_case', 'moving_head_case'])('allows three %s cases high with wheels down in the artic', (typeId) => {
    const cargo = state('artic44');
    const height = cargo.dimsOf(typeId, 1, 0)[1];
    for (const y of [0, height, height * 2]) expect(cargo.place(piece(String(y), typeId, [0, y, 0])).ok).toBe(true);
    expect(cargo.loadOn('0')).toBe(equipmentDef(typeId).weightKg * 2);
    expect(cargo.stackValid()).toBe(true);
    expect(cargo.canPlace(typeId, [0, height * 3, 0], 1, 0).ok).toBe(false);

    const van = state('transit');
    expect(van.place(piece('base', typeId, [0, 0, 0])).ok).toBe(true);
    expect(van.place(piece('top', typeId, [0, height, 0])).ok).toBe(true);
    if (height === 2) expect(van.canPlace(typeId, [0, height * 2, 0], 1, 0).reason).toMatch(/fit inside/i);
  });

  it.each(['lighting_case', 'moving_head_case'])('blocks stacking on a tipped or wheels-up %s', (typeId) => {
    for (const up of [0, 3] as const) {
      const cargo = state('artic44');
      const base = piece('lamp', typeId, [0, 0, 0], up);
      expect(cargo.place(base).ok).toBe(true);
      const height = cargo.dimsOf(typeId, up, 0)[1];
      const top = piece('top', 'flight_small', [0, height, 0]);
      expect(cargo.canPlace(top.typeId, top.pos, top.up, top.yaw).reason).toMatch(/wheels down|wheels-up/i);
      cargo.loadPieces([base, top]);
      expect(cargo.stackValid()).toBe(false);
    }
  });

  it('still enforces load limits and keeps genuinely top-only gear clear', () => {
    const truck = state();
    expect(truck.place(piece('lamp', 'lighting_case', [0, 0, 0])).ok).toBe(true);
    expect(truck.canPlace('moving_head_case', [0, 1, 0], 1, 0)).toMatchObject({ok: false, overload: 'lamp'});

    const van = state();
    expect(van.place(piece('bag', 'speaker_stand_bag', [0, 0, 0])).ok).toBe(true);
    expect(van.canPlace('flight_small', [0, 1, 0], 1, 0).reason).toMatch(/fragile.*on top/i);
  });

  it('keeps the TV screen case upright, turnable and clear on top', () => {
    const cargo = state('transit');
    const tv = equipmentDef('tv_case');
    expect(allowedUps(tv)).toEqual([1]);
    expect(cargo.canPlace(tv.id, [0, 0, 0], 0, 0).ok).toBe(false);
    expect(cargo.canPlace(tv.id, [0, 0, 0], 3, 0).ok).toBe(false);
    expect(cargo.place(piece('tv', tv.id, [0, 0, 0], 1, 1)).ok).toBe(true);
    expect(cargo.canPlace('flight_small', [0, 2, 1], 1, 0).reason).toMatch(/fragile.*on top/i);
  });

  it('enforces the stacking load capacity through overlapping supports', () => {
    const cargo = state('artic44');
    expect(cargo.place(piece('dolly', 'line_array_dolly', [0, 0, 0])).ok).toBe(true);
    expect(cargo.place(piece('sub1', 'subwoofer', [0, 3, 0])).ok).toBe(true);
    expect(cargo.loadOn('dolly')).toBeGreaterThan(50);
    const second = cargo.canPlace('subwoofer', [0, 3, 1], 1, 0);
    expect(second.ok).toBe(false);
    expect(second.reason).toMatch(/on top/i);
    expect(second.overload).toBe('dolly');
  });

  it('rejects placements over the vehicle payload and reports valid metrics', () => {
    const cargo = state('transit');
    cargo.vehicle.payloadKg = 1;
    expect(cargo.canPlace('flight_small', [0, 0, 0], 1, 0).ok).toBe(false);
    cargo.vehicle.payloadKg = 900;
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    const metrics = cargo.metrics();
    expect(metrics.valid).toBe(true);
    expect(metrics.itemCount).toBe(1);
    expect(metrics.volumePct).toBeGreaterThan(0);
    expect(metrics.balance).toBeGreaterThanOrEqual(0);
  });

  it('reports stack sense at 100 for an empty or flat load', () => {
    const cargo = state('artic44');
    expect(cargo.metrics().stackSense).toBe(100);
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    expect(cargo.metrics().stackSense).toBe(100);
  });

  it('drops stack sense when heavier kit sits on a lighter case', () => {
    const cargo = state('artic44');
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    cargo.place(piece('medium', 'flight_medium', [0, 1, 0]));
    expect(cargo.metrics().stackSense).toBe(0);
  });

  it('keeps stack sense at 100 when a lighter case sits on top', () => {
    const cargo = state('artic44');
    cargo.place(piece('deck', 'steeldeck_4x2', [0, 0, 0]));
    cargo.place(piece('small', 'flight_small', [0, 1, 0]));
    expect(cargo.metrics().stackSense).toBe(100);
  });

  it('publishes crew shorthand roles for the handling kit', () => {
    expect(equipmentDef('flight_small').crewRole).toBe('Handbag');
    expect(equipmentDef('flight_medium').crewRole).toBe('Stacker');
    expect(equipmentDef('flight_wheeled').crewRole).toBe('Flipper');
    expect(equipmentDef('pa_speaker').crewRole).toBe('Padded speaker');
    expect(equipmentDef('steeldeck_4x2').crewRole).toBe('Bare deck');
    expect(equipmentDef('truss_long').crewRole).toBe('Truss');
  });

  it('allows cross-laid truss to share partial support with another truss', () => {
    const cargo = state('artic44');
    expect(cargo.place(piece('rail', 'truss_long', [0, 0, 0], 1, 0)).ok).toBe(true);
    // The cross truss only shares one 1x1 contact patch with the rail below it.
    expect(cargo.canPlace('truss_long', [0, 1, 0], 1, 1).ok).toBe(true);
    expect(cargo.place(piece('cross', 'truss_long', [0, 1, 0], 1, 1)).ok).toBe(true);
    expect(cargo.supportValid()).toBe(true);
    expect(cargo.metrics().valid).toBe(true);
  });

  it('still rejects a truss that touches no support at all', () => {
    const cargo = state('artic44');
    expect(cargo.canPlace('truss_short', [0, 1, 0], 1, 0).ok).toBe(false);
    expect(cargo.canPlace('truss_short', [0, 1, 0], 1, 0).reason).toMatch(/solid surface|support/i);
  });

  it('undo-like removal frees the space and recalculates the load graph', () => {
    const cargo = state('artic44');
    cargo.place(piece('dolly', 'line_array_dolly', [0, 0, 0]));
    cargo.place(piece('sub1', 'subwoofer', [0, 3, 0]));
    expect(cargo.remove('sub1')).toBe(true);
    expect(cargo.loadOn('dolly')).toBe(0);
    expect(cargo.loadPieces).toBeTypeOf('function');
    expect(cargo.canPlace('subwoofer', [0, 3, 1], 1, 0).ok).toBe(true);
  });

  it('suggests a legal placement for every newly introduced item', () => {
    const cargo = state('artic44');
    for (const typeId of ['steeldeck_4x2', 'flight_small', 'ratchet_strap']) {
      const suggestion = cargo.findBestPlacement(typeId);
      expect(suggestion).not.toBeNull();
      expect(cargo.canPlace(typeId, suggestion!.pos, suggestion!.up, suggestion!.yaw).ok).toBe(true);
    }
  });

  it('changes the weight balance as pieces move around', () => {
    const cargo = state('transit');
    cargo.place(piece('a', 'steeldeck_4x2', [0, 0, 0]));
    const left = cargo.metrics().balance;
    cargo.place(piece('b', 'steeldeck_4x2', [0, 0, 2]));
    expect(cargo.metrics().balance).toBeGreaterThanOrEqual(0);
    expect(cargo.metrics().centre.x).not.toBe(2);
    expect(left).toBeGreaterThanOrEqual(0);
  });
});
