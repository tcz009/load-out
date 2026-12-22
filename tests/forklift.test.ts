import { describe, expect, it } from 'vitest';
import { CargoState } from '../src/game/board';
import {
  FLATBEDS,
  FORKLIFT_LEVELS,
  FORKLIFT_LOADS,
  FORKLIFTS,
  forkliftSpec,
} from '../src/forklift/forklift-data';

describe('Forklift Frenzy expansion', () => {
  it('ships five forklift classes and six British flatbeds', () => {
    expect(FORKLIFTS).toHaveLength(5);
    expect(new Set(FORKLIFTS.map((spec) => spec.id)).size).toBe(5);
    expect(FORKLIFTS.find((spec) => spec.id === 'telehandler')?.separateJob).toBe(true);
    expect(Object.keys(FLATBEDS)).toHaveLength(6);
    expect(FLATBEDS.stepframe.stepFrame).toBe(true);
    expect(Object.values(FLATBEDS).map((truck) => truck.name).join(' ')).toMatch(/3\.5T.*7\.5T.*18T.*26T.*44T/);
  });

  it('has fourteen sequentially unlocked forklift shifts', () => {
    expect(FORKLIFT_LEVELS).toHaveLength(14);
    expect(FORKLIFT_LEVELS.map((level) => level.number)).toEqual(Array.from({length:14},(_,i)=>i+1));
    expect(new Set(FORKLIFT_LEVELS.map((level) => level.environment)).size).toBe(7);
    expect(FORKLIFT_LEVELS[7].trucks).toHaveLength(2);
    expect(FORKLIFT_LEVELS[8].timeLimit).toBeGreaterThan(0);
    expect(FORKLIFT_LEVELS[9].trucks[0].flatbedId).toBe('stepframe');
    for (const level of FORKLIFT_LEVELS) {
      expect(forkliftSpec(level.forkliftId).name).toBeTruthy();
      expect(Object.keys(FORKLIFT_LOADS).length).toBeGreaterThanOrEqual(17);
    }
  });

  it('replays all fourteen forklift loads through CargoState with balance and stack validation', () => {
    let placed = 0;
    for (const level of FORKLIFT_LEVELS) {
      for (const [truckIndex, truck] of level.trucks.entries()) {
        const state = new CargoState(FLATBEDS[truck.flatbedId] as any);
        for (const entry of truck.cargo) {
          const load = FORKLIFT_LOADS[entry.loadId];
          expect(load, `${level.id} load ${entry.loadId}`).toBeDefined();
          for (let i = 0; i < entry.count; i += 1) {
            const suggestion = state.findBestPlacement(load!.equipmentType);
            expect(suggestion, `${level.id} truck ${truckIndex} ${load!.equipmentType} #${i} has a fit`).not.toBeNull();
            const result = state.place({
              uid: `test-${level.id}-${truckIndex}-${placed}`,
              typeId: load!.equipmentType,
              pos: suggestion!.pos,
              up: suggestion!.up,
              yaw: suggestion!.yaw,
            });
            expect(result.ok, `${level.id} ${result.reason}`).toBe(true);
            placed += 1;
          }
        }
        const metrics = state.metrics();
        expect(metrics.valid, `${level.id} truck ${truckIndex} valid`).toBe(true);
        expect(metrics.balance).toBeGreaterThanOrEqual(level.balanceMin ?? 0);
      }
    }
    expect(placed).toBe(FORKLIFT_LEVELS.reduce((sum, level) => sum + level.trucks.reduce(
      (truckSum, truck) => truckSum + truck.cargo.reduce((entrySum, entry) => entrySum + entry.count, 0), 0), 0));
  });
});
