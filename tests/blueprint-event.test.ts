import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { blueprintSet, blueprintSetId } from '../src/venues/blueprint-rigs';
import { BLUEPRINT_GROUP, CREATIVE_BY_ID, listBlueprints, newDraft, normalDraft, partsFor, placementIssue, readDraft, saveDraft } from '../src/venues/creative-plan';
import { starterDesign } from '../src/truss/studio';
import { basisFor, getComponent } from '../src/truss/components';

const rig = () => ({ ...starterDesign([], 1), name: 'Goalpost' });
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});

describe('a Blueprint design in Own Your Event', () => {
  it('arrives whole, as real kit, in its own group', () => {
    const d = rig(), [asset] = listBlueprints([d]);
    expect(asset).toMatchObject({ name: 'Goalpost', group: BLUEPRINT_GROUP, retired: false });
    expect(asset.parts.map(p => p.id).sort()).toEqual(d.pieces.map(p => p.componentId).sort());
    expect(asset.price).toBe(d.pieces.reduce((n, p) => n + CREATIVE_BY_ID[p.componentId].price, 0));
  });
  it('keeps every part exactly where the Studio had it, however the whole rig is turned', () => {
    const d = rig(), set = blueprintSet(d)!, [asset] = listBlueprints([d]), angle = 90;
    const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
    const placed = partsFor({ key: 1, assetId: asset.id, x: 4, z: -3, angle, height: 0 });
    // Measured part to part, so the set's own centre does not matter.
    const pieces = [...d.pieces].sort((a, b) => a.anchor[1] - b.anchor[1]);
    const at = (i: number) => new T.Vector3(...pieces[i].anchor).multiplyScalar(.5);
    placed.forEach((p, i) => {
      expect(p.id).toBe(pieces[i].componentId);
      const want = at(i).sub(at(0)).applyQuaternion(turn), got = new T.Vector3(...p.p).sub(new T.Vector3(...placed[0].p));
      expect(got.distanceTo(want)).toBeLessThan(1e-6);
      const b = basisFor(getComponent(p.id)!.orientationMode, pieces[i].orientation), q = new T.Quaternion(...p.turn!);
      for (const [axis, side] of [[new T.Vector3(1, 0, 0), b.ex], [new T.Vector3(0, 1, 0), b.ey], [new T.Vector3(0, 0, 1), b.ez]] as const)
        expect(axis.clone().applyQuaternion(q).distanceTo(new T.Vector3(...side).applyQuaternion(turn))).toBeLessThan(1e-6);
    });
  });
  it('stays in a saved event after the drawing is changed or deleted', () => {
    const d = rig(), [asset] = listBlueprints([d]), event = newDraft('park', 7);
    const item = { key: 1, assetId: asset.id, x: 0, z: 0, angle: 0, height: 0 };
    expect(placementIssue(event, item, Infinity)).toBe('');
    event.items.push(item); expect(saveDraft(event)).toBe(true);
    listBlueprints([{ ...d, name: 'Changed' }]);
    expect(CREATIVE_BY_ID[asset.id].retired).toBe(true);
    // As a fresh start of the game would find it: nothing known but what was saved.
    delete CREATIVE_BY_ID[asset.id];
    const again = readDraft();
    expect(again.items).toEqual([item]);
    expect(partsFor(again.items[0])).toHaveLength(d.pieces.length);
  });
  it('turns away a design that does not stand up, or a damaged save', () => {
    expect(listBlueprints([{ ...rig(), pieces: [] }])).toEqual([]);
    const bad = { ...newDraft('park', 7), items: [{ key: 1, assetId: 'set-blueprint-x', x: 0, z: 0, angle: 0, height: 0 }], blueprints: [{ name: 'x', pieces: 'no' }, null] };
    expect(normalDraft(bad).items).toEqual([]);
  });
  it('gives a changed design a new name of its own', () => {
    expect(blueprintSetId(rig())).toBe(blueprintSetId(rig()));
    expect(blueprintSetId({ ...rig(), pieces: rig().pieces.slice(1) })).not.toBe(blueprintSetId(rig()));
  });
});
