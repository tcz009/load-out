import { describe, expect, it } from 'vitest';
import { CargoState } from '../src/game/board';
import { EQUIPMENT, cellVolume, equipmentDef } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { getDailyLevel } from '../src/game/levels/daily';
import { manifestFromPieces } from '../src/game/levels/generator';
import { NIGHTMARE_LEVELS } from '../src/game/levels/nightmare';
import { LOCATIONS } from '../src/game/locations';
import type { LevelDef, SolutionPiece } from '../src/game/types';
import { VEHICLES, vehicleDef } from '../src/game/vehicles';

function canonicalManifest(entries: LevelDef['manifest']): string {
  return entries
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.typeId}:${entry.count}`)
    .sort()
    .join('|');
}

function replay(level: LevelDef, pieces: readonly SolutionPiece[]): CargoState {
  const state = new CargoState(vehicleDef(level.vehicleId));
  pieces.forEach((piece, index) => {
    const result = state.place({ uid: `test-${index}`, ...piece });
    expect(result.ok, `${level.id} piece ${index} ${piece.typeId}: ${result.reason}`).toBe(true);
  });
  return state;
}

describe('career level bank', () => {
  it('contains 100 sequential, unique, fully covered levels', () => {
    expect(CAREER_LEVELS).toHaveLength(100);
    expect(CAREER_LEVELS.map((level) => level.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `L${String(index + 1).padStart(3, '0')}`),
    );
    expect(new Set(CAREER_LEVELS.map((level) => level.vehicleId)).size).toBe(VEHICLES.length);
    expect(new Set(CAREER_LEVELS.map((level) => level.location)).size).toBe(LOCATIONS.length);
    const used = new Set(CAREER_LEVELS.flatMap((level) => level.manifest.map((entry) => entry.typeId)));
    expect(used.size).toBe(EQUIPMENT.length);
  });

  it('has a valid replay for every required and optional kit', () => {
    let replayed = 0;
    let bonusLevels = 0;
    for (const level of CAREER_LEVELS) {
      expect(canonicalManifest(manifestFromPieces(level.solution))).toBe(canonicalManifest(level.manifest));
      expect(level.solution.length).toBeGreaterThanOrEqual(3);
      const state = replay(level, level.solution);
      expect(state.supportValid(), level.id).toBe(true);
      expect(state.stackValid(), level.id).toBe(true);
      expect(state.metrics().valid, level.id).toBe(true);
      expect(state.metrics().balance, level.id).toBeGreaterThanOrEqual(level.balanceMin);
      replayed += level.solution.length;
      if (level.optionalManifest?.length && level.optionalSolution?.length) {
        bonusLevels += 1;
        expect(canonicalManifest(manifestFromPieces(level.optionalSolution))).toBe(canonicalManifest(level.optionalManifest));
        for (const piece of level.optionalSolution) {
          expect(state.place({ uid: `bonus-${Math.random()}`, ...piece }).ok, `${level.id} optional ${piece.typeId}`).toBe(true);
        }
        expect(state.metrics().valid, level.id).toBe(true);
        expect(state.metrics().volumePct).toBeGreaterThanOrEqual(level.perfectTarget ?? 0);
      }
      for (const entry of level.manifest) {
        expect(equipmentDef(entry.typeId).unlockAt).toBeLessThanOrEqual(level.number);
      }
      for (const def of EQUIPMENT.filter((candidate) => candidate.unlockAt === level.number)) {
        expect(level.manifest.some((entry) => entry.typeId === def.id), `${level.id} new kit ${def.id}`).toBe(true);
      }
    }
    expect(replayed).toBeGreaterThan(1000);
    expect(bonusLevels).toBeGreaterThanOrEqual(10);
  });

  it('increases the requested fill across the career', () => {
    const percentage = (level: LevelDef) =>
      Math.round(
        (level.solution.reduce((sum, piece) => sum + cellVolume(equipmentDef(piece.typeId)), 0) /
          (vehicleDef(level.vehicleId).grid[0] * vehicleDef(level.vehicleId).grid[1] * vehicleDef(level.vehicleId).grid[2])) *
          100,
      );
    expect(percentage(CAREER_LEVELS[0])).toBeLessThan(percentage(CAREER_LEVELS[99]));
    expect(CAREER_LEVELS.every((level) => level.parTime >= 35 && level.timeLimit > level.parTime)).toBe(true);
  });
});

describe('Nightmare Shift bank', () => {
  it('has 12 solvable levels with surprises where promised', () => {
    expect(NIGHTMARE_LEVELS).toHaveLength(12);
    for (const level of NIGHTMARE_LEVELS) {
      const state = replay(level, level.solution);
      expect(state.metrics().valid).toBe(true);
      expect(state.metrics().balance).toBeGreaterThanOrEqual(level.balanceMin);
      if (level.twist === 'surprise') {
        expect(level.surprise).toBeDefined();
        expect(level.manifest.some((entry) => entry.typeId === level.surprise!.typeId && entry.count >= 1)).toBe(true);
      }
      if (level.twist === 'fragile_run') {
        expect(level.manifest.some((entry) => equipmentDef(entry.typeId).fragile)).toBe(true);
      }
    }
  });
});

describe('Daily Shift generator', () => {
  it('is deterministic for a date and changes with the date', () => {
    const a = getDailyLevel('2026-12-19');
    const b = getDailyLevel('2026-12-19');
    const c = getDailyLevel('2026-12-20');
    expect(a).toBe(b);
    expect(a.id).toBe('DAILY-2026-12-19');
    expect(a.solution.length).toBeGreaterThan(0);
    expect(c.id).toBe('DAILY-2026-12-20');
    expect(canonicalManifest(a.manifest)).not.toBe(canonicalManifest(c.manifest));
  });

  it('replays the stored daily solution through the live rules', () => {
    const level = getDailyLevel('2026-12-19');
    const state = replay(level, level.solution);
    expect(state.metrics().valid).toBe(true);
    expect(state.metrics().balance).toBeGreaterThanOrEqual(level.balanceMin);
  });
});
