import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FLATBEDS } from '../src/forklift/forklift-data';
import { buildFlatbed, DROPSIDE_BOARD_OUTER, DROPSIDE_TRAVEL_SEC } from '../src/forklift/forklift-rigs';

describe('3.5T Dropside loading board', () => {
  it('starts up, hinges the loading-side board down and returns closed with job state', () => {
    const rig = buildFlatbed(FLATBEDS.dropside35);
    const pivot = rig.root.getObjectByName('procedural-dropside-loading')!;
    expect(pivot).toBeTruthy();
    const rest = pivot.quaternion.clone();
    const otherQuats = new Map<THREE.Object3D, THREE.Quaternion>();
    for (const child of rig.root.children) if (child !== pivot) otherQuats.set(child, child.quaternion.clone());
    expect(rig.getDropsideState()).toMatchObject({
      supported: true, side: 'left', phase: 'up', progress: 0, target: 'up', source: 'procedural',
      outerM: DROPSIDE_BOARD_OUTER.up,
    });

    rig.setDropsideOpen(true);
    expect(rig.getDropsideState()).toMatchObject({ phase: 'opening', target: 'down' });
    rig.updateDropside(DROPSIDE_TRAVEL_SEC / 2);
    expect(rig.getDropsideState().progress).toBeCloseTo(0.5, 5);
    expect(pivot.quaternion.angleTo(rest)).toBeGreaterThan(0.5);
    rig.updateDropside(DROPSIDE_TRAVEL_SEC);
    expect(rig.getDropsideState()).toMatchObject({ phase: 'down', progress: 1, outerM: DROPSIDE_BOARD_OUTER.down });
    expect(rig.getDropsideState().blockHalfWidthM).toBeCloseTo(DROPSIDE_BOARD_OUTER.down + 0.58, 5);

    // Only the loading-side board pivot turns; opposite side and tailboard roots stay at rest.
    for (const child of rig.root.children) {
      if (child === pivot) continue;
      expect(child.quaternion.angleTo(otherQuats.get(child)!), child.name || child.type).toBeLessThan(1e-6);
    }

    rig.setDropsideOpen(false);
    rig.updateDropside(DROPSIDE_TRAVEL_SEC / 2);
    expect(rig.getDropsideState().phase).toBe('closing');
    rig.updateDropside(DROPSIDE_TRAVEL_SEC);
    expect(rig.getDropsideState()).toMatchObject({ phase: 'up', progress: 0, target: 'up' });
    expect(pivot.quaternion.angleTo(rest)).toBeLessThan(1e-5);
    rig.dispose();
  });

  it('follows the board position with collision clearance and leaves other flatbeds alone', () => {
    const dropside = buildFlatbed(FLATBEDS.dropside35);
    dropside.setDropsideOpen(true);
    dropside.updateDropside(DROPSIDE_TRAVEL_SEC / 2);
    const half = dropside.getDropsideState();
    expect(half.blockHalfWidthM).toBeCloseTo(half.outerM + 0.58, 5);
    expect(half.outerM).toBeGreaterThan(DROPSIDE_BOARD_OUTER.up);
    expect(half.outerM).toBeLessThan(DROPSIDE_BOARD_OUTER.down);
    dropside.dispose();

    for (const spec of Object.values(FLATBEDS)) {
      if (spec.style === 'dropside') continue;
      const rig = buildFlatbed(spec);
      const before = rig.getDropsideState();
      rig.setDropsideOpen(true);
      rig.updateDropside(1);
      expect(rig.getDropsideState(), spec.id).toMatchObject({
        supported: false, side: null, phase: 'up', progress: 0, source: 'none',
        blockHalfWidthM: (spec.grid[0] * 0.5) / 2 + 0.58,
      });
      expect(rig.root.getObjectByName('procedural-dropside-loading'), spec.id).toBeUndefined();
      expect(rig.getDropsideState().progress).toBe(before.progress);
      rig.dispose();
    }
  });
});
