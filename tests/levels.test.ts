import { describe, expect, it } from 'vitest';
import { CargoState } from '../src/game/board';
import { EQUIPMENT, cellVolume, equipmentDef } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { SCENIC_SHIFT } from '../src/game/levels/scenic-shift';
import { LIGHTING_RIG } from '../src/game/levels/lighting-rig';
import { getDailyLevel } from '../src/game/levels/daily';
import { manifestFromPieces } from '../src/game/levels/generator';
import { LevelSession } from '../src/game/session';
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
    expect([...used].sort()).toEqual(EQUIPMENT.filter((def) => def.unlockAt <= 100).map((def) => def.id).sort());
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
    expect(bonusLevels).toBe(CAREER_LEVELS.length - 2);
  });

  it('remains hint-solvable for all 100 career loads after wheeled cases gained Flip', () => {
    for (const level of CAREER_LEVELS) {
      const session = new LevelSession({ mode: 'career', level }, 1_000);
      let steps = 0;
      while (session.status === 'playing' && !session.requiredComplete()) {
        expect(session.useHint(), `${level.id} hint`).toBe(true);
        const result = session.placeSelected(1_000 + steps);
        expect(result.ok, `${level.id} hint ${steps + 1}: ${result.reason}`).toBe(true);
        steps += 1;
        expect(steps).toBeLessThan(200);
      }
      expect(session.sendCheck().ok, level.id).toBe(true);
    }
  });

  it('packs substantially fuller trucks after the two tutorial jobs', () => {
    const percentage = (level: LevelDef) =>
      (level.solution.reduce((sum, piece) => sum + cellVolume(equipmentDef(piece.typeId)), 0) /
        (() => {
          const vehicle = vehicleDef(level.vehicleId);
          return vehicle.grid[0] * vehicle.grid[1] * vehicle.grid[2];
        })()) * 100;
    const average = (levels: LevelDef[]) => levels.reduce((sum, level) => sum + percentage(level), 0) / levels.length;

    // The two tutorial vans stay gentle; every later truck needs proper packing work.
    expect(percentage(CAREER_LEVELS[0])).toBeLessThan(16);
    expect(percentage(CAREER_LEVELS[1])).toBeLessThan(16);
    expect(percentage(CAREER_LEVELS[2])).toBeGreaterThanOrEqual(22);
    expect(average(CAREER_LEVELS.slice(2, 10))).toBeGreaterThanOrEqual(24);
    expect(average(CAREER_LEVELS.slice(10, 20))).toBeGreaterThanOrEqual(28);
    expect(average(CAREER_LEVELS.slice(20, 40))).toBeGreaterThanOrEqual(36);
    expect(average(CAREER_LEVELS.slice(40, 60))).toBeGreaterThanOrEqual(47);
    expect(average(CAREER_LEVELS.slice(60, 80))).toBeGreaterThanOrEqual(56);
    expect(average(CAREER_LEVELS.slice(80, 100))).toBeGreaterThanOrEqual(66);
    expect(Math.max(...CAREER_LEVELS.map((level) => level.manifest.reduce((sum, entry) => sum + entry.count, 0)))).toBeGreaterThanOrEqual(50);
    for (const level of CAREER_LEVELS.slice(2)) {
      expect(level.optionalSolution?.length, `${level.id} bonus kit`).toBeGreaterThan(0);
      expect(level.optionalManifest?.length, `${level.id} bonus manifest`).toBeGreaterThan(0);
    }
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

describe('After Hours lighting-rig job', () => {
  it('includes every bonus kit item and fits legally with good balance', () => {
    expect(canonicalManifest(manifestFromPieces(LIGHTING_RIG.solution))).toBe(canonicalManifest(LIGHTING_RIG.manifest));
    const newKit = EQUIPMENT.filter((def) => def.unlockAt > 100 && !def.catalogOnly).map((def) => def.id);
    expect(newKit).toHaveLength(12);
    expect([LIGHTING_RIG, SCENIC_SHIFT].flatMap((level) => level.manifest.map(({typeId}) => typeId))).toEqual(expect.arrayContaining(newKit));
    const metrics = replay(LIGHTING_RIG, LIGHTING_RIG.solution).metrics();
    expect(metrics.valid).toBe(true);
    expect(metrics.balance).toBeGreaterThanOrEqual(80);
  });

  it('plays from an empty truck to Strap & Send using the normal hint tool', () => {
    const session = new LevelSession({ mode: 'tea', level: LIGHTING_RIG }, 1000);
    expect(session.sendCheck().ok).toBe(false);
    for (const piece of LIGHTING_RIG.solution) {
      expect(session.useHint()).toBe(true);
      expect(session.selected?.typeId).toBe(piece.typeId);
      expect(session.placeSelected(2000).ok).toBe(true);
    }
    expect(session.sendCheck().ok).toBe(true);
  });
});

describe('Scenic Shift', () => {
  it('carries the full set, screen and sound load with good balance and sends using normal hints', () => {
    expect(canonicalManifest(manifestFromPieces(SCENIC_SHIFT.solution))).toBe(canonicalManifest(SCENIC_SHIFT.manifest));
    const state = replay(SCENIC_SHIFT, SCENIC_SHIFT.solution);
    expect(state.metrics().valid).toBe(true);
    expect(state.metrics().balance).toBeGreaterThanOrEqual(80);
    const session = new LevelSession({ mode: 'tea', level: SCENIC_SHIFT }, 1000);
    for (const piece of SCENIC_SHIFT.solution) {
      expect(session.useHint()).toBe(true);
      expect(session.selected?.typeId).toBe(piece.typeId);
      expect(session.placeSelected(2000).ok).toBe(true);
    }
    expect(session.sendCheck().ok).toBe(true);
  });
});
