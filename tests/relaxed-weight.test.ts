import { afterEach, describe, expect, it, vi } from 'vitest';
import { CargoState } from '../src/game/board';
import { gafferLine } from '../src/game/dialogue';
import { equipmentDef } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { starBalanceTarget } from '../src/game/levels/chapter-bosses';
import { getDailyLevel } from '../src/game/levels/daily';
import { DISPATCH_JOBS } from '../src/game/levels/dispatch-jobs';
import { LIGHTING_RIG } from '../src/game/levels/lighting-rig';
import { NIGHTMARE_LEVELS } from '../src/game/levels/nightmare';
import { SCENIC_SHIFT } from '../src/game/levels/scenic-shift';
import { SPLIT_LOAD_LEVELS } from '../src/game/levels/split-load';
import { allowedUps, allowedYaws } from '../src/game/orientation';
import { recordRun } from '../src/game/progression';
import { createDefaultSave } from '../src/game/save';
import { LevelSession, TIDY_TARGET } from '../src/game/session';
import type { GameMode, LevelDef, UpAxis, Vec3, Yaw } from '../src/game/types';
import { vehicleDef } from '../src/game/vehicles';

const DAYS = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'];
const ALL_LEVELS: LevelDef[] = [...CAREER_LEVELS, ...NIGHTMARE_LEVELS, ...SPLIT_LOAD_LEVELS, ...DISPATCH_JOBS, SCENIC_SHIFT, LIGHTING_RIG, ...DAYS.map(getDailyLevel)];
const TWIST = CAREER_LEVELS.find((level) => level.twist === 'tight_balance')!;

interface Spot { pos: Vec3; up: UpAxis; yaw: Yaw; dims: Vec3 }

function spots(state: CargoState, typeId: string): Spot[] {
  const found: Spot[] = [];
  const def = equipmentDef(typeId);
  for (const up of allowedUps(def)) for (const yaw of allowedYaws(def)) {
    const dims = state.dimsOf(typeId, up, yaw);
    for (let y = 0; y <= state.H - dims[1]; y += 1) for (let z = 0; z <= state.D - dims[2]; z += 1) for (let x = 0; x <= state.W - dims[0]; x += 1) {
      if (state.canPlace(typeId, [x, y, z], up, yaw).ok) found.push({ pos: [x, y, z], up, yaw, dims });
    }
  }
  return found;
}

/** Load every piece, big kit first, into the spot with the lowest cost. */
function load(level: LevelDef, cost: (spot: Spot, state: CargoState) => number, mode: GameMode = 'career'): LevelSession {
  const session = new LevelSession({ mode, level }, 1_000);
  const size = (typeId: string): number => equipmentDef(typeId).dims.reduce((a, b) => a * b, 1);
  const kit = level.manifest.flatMap((entry) => Array<string>(entry.count).fill(entry.typeId)).sort((a, b) => size(b) - size(a));
  for (const typeId of kit) {
    const best = spots(session.state, typeId).sort((a, b) => cost(a, session.state) - cost(b, session.state))[0];
    expect(best, `${level.id}: room for ${typeId}`).toBeDefined();
    session.selected = { typeId, up: best!.up, yaw: best!.yaw, pos: best!.pos };
    expect(session.placeSelected(2_000).ok, `${level.id}: ${typeId}`).toBe(true);
  }
  return session;
}

/** Packed tight from the cab, hard against the left wall. */
const upTheLeft = (spot: Spot): number => (spot.pos[0] + spot.dims[0]) * 100 + (spot.pos[2] + spot.dims[2]) * 3 + spot.pos[1];
/** As far as possible from everything else, walls included. */
const scattered = (spot: Spot, state: CargoState): number => {
  let near = 0;
  const [w, , d] = spot.dims;
  for (let z = spot.pos[2] - 1; z <= spot.pos[2] + d; z += 1) for (let x = spot.pos[0] - 1; x <= spot.pos[0] + w; x += 1) {
    if (x < 0 || x >= state.W || z < 0 || state.getCell(x, spot.pos[1], z) !== null) near += 1;
  }
  return spot.pos[1] * 100 + near;
};

function playSolution(level: LevelDef): LevelSession {
  const session = new LevelSession({ mode: 'career', level }, 1_000);
  // A surprise job holds one piece back until half way, so go round again for whatever had to wait.
  let left = [...level.solution];
  while (left.length > 0) {
    const waiting = left.filter((piece) => {
      if (level.vehicleIds) session.setActiveVehicle(piece.vehicle ?? 0);
      if (!session.selectType(piece.typeId)) return true;
      session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
      if (session.placeSelected(2_000).ok) return false;
      session.cancelSelection();
      return true;
    });
    expect(waiting.length, `${level.id}: stuck`).toBeLessThan(left.length);
    left = waiting;
  }
  return session;
}

describe('relaxed weight', { timeout: 60_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('never refuses to send a full load for its weight, on any level', () => {
    const sessions = ALL_LEVELS.map(playSolution);
    const metrics = CargoState.prototype.metrics;
    vi.spyOn(CargoState.prototype, 'metrics').mockImplementation(function (this: CargoState) {
      return { ...metrics.call(this), balance: 0 };
    });
    for (const session of sessions) expect(session.sendCheck(3_000), session.level.id).toMatchObject({ ok: true });
  });

  it('has room by weight for the whole manifest, so payload can never refuse', () => {
    const tooHeavyForOne: string[] = [];
    for (const level of ALL_LEVELS) {
      const kg = [...level.manifest, ...(level.optionalManifest ?? [])].reduce((sum, entry) => sum + equipmentDef(entry.typeId).weightKg * entry.count, 0);
      for (const id of level.vehicleIds ?? [level.vehicleId]) if (kg > vehicleDef(id).payloadKg) tooHeavyForOne.push(`${level.id} ${id}`);
    }
    // Two split loads are too heavy for the smaller vehicle alone; the 7.5-tonner beside it takes the lot.
    expect(tooHeavyForOne).toEqual(['S002 transit', 'S003 luton']);
  });

  it('gives a tidy but lopsided load all three stars', () => {
    const lopsided = CAREER_LEVELS.slice(0, 20).map((level) => load(level, upTheLeft)).filter((session) => session.metrics().balance < 65 && starBalanceTarget(session.level) === null);
    expect(lopsided.length).toBeGreaterThan(4);
    for (const session of lopsided) {
      expect(session.tidyPct(), session.level.id).toBeGreaterThanOrEqual(TIDY_TARGET);
      expect(session.secureAndComplete(3_000)?.stars, session.level.id).toBe(3);
    }
  });

  it('keeps a scattered load to one star, however well it balances', () => {
    const level = CAREER_LEVELS.find((candidate) => candidate.id === 'L012')!;
    const session = load(level, scattered);
    const metrics = CargoState.prototype.metrics;
    vi.spyOn(CargoState.prototype, 'metrics').mockImplementation(function (this: CargoState) {
      return { ...metrics.call(this), balance: 100 };
    });
    expect(session.tidyPct()).toBeLessThan(TIDY_TARGET);
    expect(session.secureAndComplete(3_000)?.stars).toBe(1);
  });

  it('counts every stored solution as tidy, so following the hints is never untidy', () => {
    for (const level of ALL_LEVELS) expect(playSolution(level).tidyPct(), level.id).toBeGreaterThanOrEqual(TIDY_TARGET);
  });

  it('suggests snug spots, so accepting the outline builds a tidy load', () => {
    const size = (typeId: string): number => equipmentDef(typeId).dims.reduce((a, b) => a * b, 1);
    let finished = 0;
    let tidy = 0;
    for (const level of CAREER_LEVELS.slice(0, 40)) {
      const session = new LevelSession({ mode: 'career', level }, 1_000);
      const kit = level.manifest.flatMap((entry) => Array<string>(entry.count).fill(entry.typeId)).sort((a, b) => size(b) - size(a));
      if (!kit.every((typeId) => session.selectType(typeId) && session.placeSelected(2_000).ok)) continue;
      finished += 1;
      if (session.tidyPct() >= TIDY_TARGET) tidy += 1;
    }
    expect(finished).toBeGreaterThan(25);
    expect(tidy / finished).toBeGreaterThan(0.9);
  });

  it('asks for balance only on a tight-balance job, and still lets the truck go', () => {
    expect(ALL_LEVELS.filter((level) => starBalanceTarget(level) !== null).every((level) => level.twist === 'tight_balance')).toBe(true);
    expect(starBalanceTarget(TWIST)).toBe(70);
    const session = playSolution(TWIST);
    const metrics = CargoState.prototype.metrics;
    const balance = vi.spyOn(CargoState.prototype, 'metrics').mockImplementation(function (this: CargoState) {
      return { ...metrics.call(this), balance: 69 };
    });
    expect(session.secureAndComplete(3_000)?.stars).toBe(1);
    balance.mockImplementation(function (this: CargoState) {
      return { ...metrics.call(this), balance: 70 };
    });
    expect(playSolution(TWIST).secureAndComplete(3_000)?.stars).toBe(3);
  });

  it('never lowers saved stars or a best score', () => {
    const save = createDefaultSave();
    const level = CAREER_LEVELS.find((candidate) => candidate.id === 'L012')!;
    recordRun(save, { ...playSolution(level).secureAndComplete(3_000)!, stars: 3, score: 99_999 }, level);
    const worse = load(level, scattered).secureAndComplete(4_000)!;
    expect(worse.stars).toBe(1);
    recordRun(save, worse, level);
    expect(save.stars.L012).toBe(3);
    expect(save.records.L012!.bestScore).toBe(99_999);
  });

  it('keeps the balance praise for loads that are balanced', () => {
    for (const key of ['twoStar', 'threeStar'] as const) for (const pick of [0, 0.3, 0.6, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(pick);
      expect(gafferLine(key, true, false)).not.toMatch(/balanced/i);
    }
  });
});
