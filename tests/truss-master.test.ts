import { describe, expect, it } from 'vitest';
import {
  TRUSS_MODES,
  buildRunConfig,
  computeStars,
  countStock,
  dailyIndexFor,
  dateKeyOf,
  emptyRunStats,
  formatTime,
  getDailyLevel,
  getFixPlan,
  getMissingPlan,
  getMode,
  isTrussModeId,
  previousDateKey,
  scoreRun,
  starRuleText,
  studioChallengeLevel,
  type TrussModeId,
} from '../src/truss/modes';
import { ConstructionEngine, computeHint, solveWithHints } from '../src/truss/engine';
import { FREE_BUILD_LEVEL, LEVELS, getLevel } from '../src/truss/levels';
import { validateStructure, normalizedPieces, diffPlacement } from '../src/truss/placement';
import {
  ACHIEVEMENT_IDS,
  TRUSS_SAVE_KEY,
  TRUSS_STUDIO_KEY,
  applyRunResult,
  applyStudioSaved,
  clearProgress,
  dailyDone,
  defaultProgress,
  evaluateAchievements,
  isLevelUnlocked,
  levelsCompleted,
  loadProgress,
  saveProgress,
  sanitizeProgress,
  totalStars,
  unlockedLevelCount,
  updateSettings,
  type StorageLike,
  type TrussProgress,
} from '../src/truss/progress';
import {
  DESIGN_SCHEMA,
  DESIGN_VERSION,
  createDesign,
  deleteDesign,
  designFromLevel,
  designToLevel,
  duplicateDesign,
  exportDesignJson,
  exportLevelJson,
  importAnyBlueprint,
  importDesignJson,
  importLevelJson,
  loadDesigns,
  nextDesignId,
  saveDesigns,
  starterDesign,
  upsertDesign,
  validateDesign,
  validatePieceArray,
  STUDIO_MAX_FILE_CHARS,
  type DesignDef,
} from '../src/truss/studio';
import { getComponent, requireComponent, worldPortsFor } from '../src/truss/components';
import type { LevelDef, PlacedPiece } from '../src/truss/types';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

const GOALPOST = getLevel('goalpost')!;
const goalpostKeys = GOALPOST.pieces.map((p) => `${p.componentId}@${p.anchor.join(',')}#${p.orientation}`);

function freshProgress(): TrussProgress {
  return defaultProgress();
}

function playEngineFor(cfg: ReturnType<typeof buildRunConfig>): ConstructionEngine {
  return new ConstructionEngine({ grid: cfg.level.grid, target: cfg.target, initialPieces: cfg.initialPieces, stock: cfg.initialStock });
}

describe('Truss Master — nine modes', () => {
  it('defines all nine requested modes with Build It as the default', () => {
    expect(TRUSS_MODES).toHaveLength(9);
    expect(TRUSS_MODES.map((m) => m.name)).toEqual([
      'Build It',
      'Missing Piece',
      'Fix It',
      'Against the Clock',
      'Limited Stock',
      'Memory Build',
      'Get Out',
      'Free Build',
      'Daily Blueprint',
    ]);
    expect(TRUSS_MODES[0].id).toBe('build');
    expect(isTrussModeId('build')).toBe(true);
    expect(isTrussModeId('nope')).toBe(false);
    expect(getMode('build').starred).toBe(true);
    expect(getMode('free').starred).toBe(false);
    expect(getMode('free').needsLevel).toBe(false);
    for (const mode of TRUSS_MODES) {
      expect(mode.rules.length).toBeGreaterThan(0);
      expect(mode.description.length).toBeGreaterThan(30);
      expect(mode.tagline.length).toBeGreaterThan(5);
    }
  });

  it('configures each mode with a genuinely different starting state and rule set', () => {
    const build = buildRunConfig('build', GOALPOST);
    const missing = buildRunConfig('missing', GOALPOST);
    const fix = buildRunConfig('fix', GOALPOST);
    const clock = buildRunConfig('clock', GOALPOST);
    const limited = buildRunConfig('limited', GOALPOST);
    const memory = buildRunConfig('memory', GOALPOST);
    const getout = buildRunConfig('getout', GOALPOST);
    const free = buildRunConfig('free', FREE_BUILD_LEVEL);

    // Build It: empty site, full palette, untimed, ghost visible.
    expect(build.initialPieces).toHaveLength(0);
    expect(build.initialStock).toBeNull();
    expect(build.timed).toBe(false);
    expect(build.exitRequired).toBe(false);
    expect(build.showGhostAtStart).toBe(true);

    // Missing Piece: pre-built prefix and stock for only the missing parts.
    expect(missing.initialPieces.length).toBeGreaterThan(0);
    expect(missing.initialPieces.length).toBeLessThan(GOALPOST.pieces.length);
    expect(missing.initialStock).not.toBeNull();
    const missingCount = Object.values(missing.initialStock!).reduce((a, b) => a + b, 0);
    expect(missingCount).toBe(GOALPOST.pieces.length - missing.initialPieces.length);
    expect(diffPlacement(missing.initialPieces, GOALPOST.pieces).exact).toBe(false);

    // Fix It: faulty pre-built rig with two named faults.
    expect(fix.faults).toHaveLength(2);
    expect(fix.faults.map((f) => f.kind).sort()).toEqual(['fixture', 'truss']);
    expect(fix.initialStock).toBeNull();
    expect(fix.initialPieces.some((p, i) => p.componentId !== GOALPOST.pieces[i]?.componentId)).toBe(true);

    // Against the Clock: timed, auto-complete, no manual exit.
    expect(clock.timed).toBe(true);
    expect(clock.exitRequired).toBe(false);
    expect(clock.timeLimitSec).toBe(GOALPOST.par.timeSec);
    expect(clock.initialPieces).toHaveLength(0);

    // Limited Stock: nothing pre-built; stock exactly equals the target multiset.
    expect(limited.initialPieces).toHaveLength(0);
    expect(limited.initialStock).toEqual(countStock(GOALPOST.pieces));
    expect(limited.timed).toBe(false);

    // Memory Build: preview then hidden blueprint, no ghost at start.
    expect(memory.previewSec).toBeGreaterThanOrEqual(5);
    expect(memory.blueprintHiddenAtStart).toBe(true);
    expect(memory.showGhostAtStart).toBe(false);
    expect(memory.timed).toBe(false);

    // Get Out: timed + exit required + auto ghost.
    expect(getout.timed).toBe(true);
    expect(getout.exitRequired).toBe(true);
    expect(getout.showGhostAtStart).toBe(true);

    // Free Build: no target, no stars, no timer.
    expect(free.target).toEqual([]);
    expect(free.starsEnabled).toBe(false);
    expect(free.timed).toBe(false);
    expect(free.showGhostAtStart).toBe(false);
  });

  it('describes the star rules per mode', () => {
    expect(starRuleText(buildRunConfig('build', GOALPOST))).toMatch(/3★.*no hints/i);
    expect(starRuleText(buildRunConfig('clock', GOALPOST))).toMatch(/50%/);
    expect(starRuleText(buildRunConfig('getout', GOALPOST))).toMatch(/GET OUT/);
    expect(starRuleText(buildRunConfig('memory', GOALPOST))).toMatch(/peek/i);
    expect(starRuleText(buildRunConfig('free', FREE_BUILD_LEVEL))).toMatch(/Sandbox/);
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:59');
    expect(formatTime(60)).toBe('1:00');
    expect(formatTime(125.2)).toBe('2:06');
  });

  it('builds a missing-piece plan for every blueprint that is pre-built, stocked exactly, and solvable', () => {
    for (const level of LEVELS) {
      const plan = getMissingPlan(level);
      expect(plan.initialPieces.length, level.id).toBeGreaterThan(0);
      expect(plan.initialPieces.length, level.id).toBeLessThan(level.pieces.length);
      expect(plan.missing.length, level.id).toBeGreaterThanOrEqual(2);
      expect(plan.missing.length, level.id).toBeLessThanOrEqual(5);
      expect(plan.stock, level.id).toEqual(countStock(plan.missing));
      const pre = validateStructure(plan.initialPieces, level.grid);
      expect(pre.ok, `${level.id} pre-placed rig should be valid: ${JSON.stringify(pre.issues.slice(0, 3))}`).toBe(true);
      const engine = new ConstructionEngine({ grid: level.grid, target: level.pieces, initialPieces: plan.initialPieces, stock: { ...plan.stock } });
      expect(computeHint(engine, level.pieces).kind, level.id).toBe('place');
      const solved = solveWithHints(engine, level.pieces, 100);
      expect(solved.solved, level.id).toBe(true);
      expect(solved.removed, level.id).toBe(0);
      expect(solved.placed, level.id).toBe(plan.missing.length);
    }
  });

  it('builds a two-fault Fix It plan for every blueprint: a wrong fixture and a short truss', () => {
    for (const level of LEVELS) {
      const plan = getFixPlan(level);
      expect(plan.faults, level.id).toHaveLength(2);
      const fixtureFault = plan.faults.find((f) => f.kind === 'fixture');
      const trussFault = plan.faults.find((f) => f.kind === 'truss');
      expect(fixtureFault, `${level.id} fixture fault`).toBeTruthy();
      expect(trussFault, `${level.id} truss fault`).toBeTruthy();
      expect(fixtureFault!.actual.componentId).not.toBe(fixtureFault!.expected.componentId);
      expect(requireComponent(trussFault!.actual.componentId).span!).toBeLessThan(requireComponent(trussFault!.expected.componentId).span!);
      const actualSpan = requireComponent(trussFault!.actual.componentId).span!;
      const expectedSpan = requireComponent(trussFault!.expected.componentId).span!;
      expect(actualSpan).toBeLessThan(expectedSpan);
      expect([1, 2]).toContain(expectedSpan - actualSpan);
      expect(plan.initialPieces).not.toEqual(level.pieces);
      expect(plan.initialPieces).toHaveLength(level.pieces.length);
      // No extra pieces beyond the two swapped parts.
      const diffBefore = diffPlacement(plan.initialPieces, level.pieces);
      expect(diffBefore.extra.length).toBeGreaterThanOrEqual(2);
      expect(diffBefore.missing.length).toBeGreaterThanOrEqual(2);

      const cfg = buildRunConfig('fix', level);
      const engine = new ConstructionEngine({ grid: level.grid, target: cfg.target, initialPieces: cfg.initialPieces, stock: cfg.initialStock });
      const first = computeHint(engine, level.pieces);
      expect(first.kind, `${level.id} first fix hint should remove a fault`).toBe('remove');
      const solved = solveWithHints(engine, level.pieces, 60);
      expect(solved.solved, `${level.id} fix solve`).toBe(true);
      expect(solved.removed, level.id).toBe(2);
      expect(solved.placed, level.id).toBe(2);
      expect(engine.evaluateGoal(level.pieces).complete, level.id).toBe(true);
    }
  });

  for (const mode of ['build', 'missing', 'fix', 'limited', 'clock', 'memory', 'daily'] as TrussModeId[]) {
    it(`solves all 20 levels with the real rules in ${mode} mode`, () => {
      for (const level of LEVELS) {
        const cfg = buildRunConfig(mode, level, { dateKey: '2026-12-20' });
        const engine = playEngineFor(cfg);
        const solved = solveWithHints(engine, cfg.target, 700);
        expect(solved.solved, `${level.id} × ${mode}`).toBe(true);
        expect(engine.evaluateGoal(cfg.target).complete, `${level.id} × ${mode}`).toBe(true);
      }
    });
  }

  it('makes Free Build a sandbox: no target, no auto-completion, stable rigs report ready', () => {
    const cfg = buildRunConfig('free', FREE_BUILD_LEVEL);
    const engine = new ConstructionEngine({ grid: FREE_BUILD_LEVEL.grid, target: cfg.target });
    expect(engine.evaluateGoal().complete).toBe(false);
    engine.place({ componentId: 'base-plate', anchor: [10, 0, 10], orientation: 0 });
    engine.place({ componentId: 'box-2', anchor: [10, 0, 10], orientation: 4 });
    const ok = engine.evaluateGoal();
    expect(ok.structureOk).toBe(true);
    expect(ok.structureReady).toBe(true);
    expect(ok.complete).toBe(false);
    expect(computeStars(cfg, { ...emptyRunStats(0), completed: true })).toBe(0);
    expect(scoreRun(cfg, { ...emptyRunStats(0), completed: true }, 0)).toBe(0);
  });
});

describe('Truss Master — stars and scoring', () => {
  const build = buildRunConfig('build', GOALPOST);
  const clock = buildRunConfig('clock', GOALPOST);
  const getout = buildRunConfig('getout', GOALPOST);
  const memory = buildRunConfig('memory', GOALPOST);
  const free = buildRunConfig('free', FREE_BUILD_LEVEL);
  const limit = clock.timeLimitSec;

  it('awards Build It stars from hints and wrong taps', () => {
    const s = (hints: number, errors: number) => ({ ...emptyRunStats(limit), completed: true, hints, errors });
    expect(computeStars(build, s(0, 0))).toBe(3);
    expect(computeStars(build, s(0, 2))).toBe(3);
    expect(computeStars(build, s(0, 3))).toBe(2);
    expect(computeStars(build, s(1, 2))).toBe(2);
    expect(computeStars(build, s(1, 5))).toBe(2);
    expect(computeStars(build, s(2, 0))).toBe(1);
    expect(computeStars(build, s(0, 9))).toBe(1);
    expect(computeStars(build, { ...s(0, 0), completed: false })).toBe(0);
  });

  it('awards timed modes by time remaining, and Get Out needs the manual exit', () => {
    const at = (remaining: number) => ({ ...emptyRunStats(limit), completed: true, remainingSec: remaining });
    expect(computeStars(clock, at(limit * 0.8))).toBe(3);
    expect(computeStars(clock, at(limit * 0.5))).toBe(3);
    expect(computeStars(clock, at(limit * 0.49))).toBe(2);
    expect(computeStars(clock, at(limit * 0.2))).toBe(2);
    expect(computeStars(clock, at(limit * 0.19))).toBe(1);
    expect(computeStars(clock, at(0))).toBe(1);

    // Not exited => zero stars and zero score, even though the rig is complete.
    expect(computeStars(getout, { ...at(limit * 0.8), exited: false })).toBe(0);
    expect(scoreRun(getout, { ...at(limit * 0.8), exited: false }, 0)).toBe(0);
    expect(computeStars(getout, { ...at(limit * 0.8), exited: false, completed: false })).toBe(0);
    expect(computeStars(getout, { ...at(limit * 0.8), exited: true })).toBe(3);
    expect(computeStars(getout, { ...at(limit * 0.3), exited: true })).toBe(2);
    expect(computeStars(getout, { ...at(limit * 0.1), exited: true })).toBe(1);
    expect(scoreRun(getout, { ...at(limit * 0.8), exited: true }, 3)).toBeGreaterThan(0);
  });

  it('awards Memory Build stars from peeks and does not count ordinary hints', () => {
    const s = (peeks: number, errors = 0) => ({ ...emptyRunStats(limit), completed: true, peeks, errors });
    expect(computeStars(memory, s(0, 0))).toBe(3);
    expect(computeStars(memory, s(0, 2))).toBe(3);
    expect(computeStars(memory, s(1, 0))).toBe(2);
    expect(computeStars(memory, s(2, 0))).toBe(2);
    expect(computeStars(memory, s(3, 0))).toBe(1);
    expect(computeStars(memory, s(0, 6))).toBe(2);
    expect(computeStars(memory, s(0, 7))).toBe(1);
    expect(computeStars(memory, s(0, 9))).toBe(1);
  });

  it('scores completed runs higher for more stars and fewer penalties; free build scores zero', () => {
    const clean = { ...emptyRunStats(limit), completed: true, elapsedSec: 20, remainingSec: limit - 20 };
    const s3 = scoreRun(build, clean, 3);
    const s2 = scoreRun(build, clean, 2);
    const s1 = scoreRun(build, clean, 1);
    expect(s3).toBeGreaterThan(s2);
    expect(s2).toBeGreaterThan(s1);
    expect(s3).toBeGreaterThan(1500);
    expect(scoreRun(build, { ...clean, hints: 2 }, 3)).toBeLessThan(s3);
    expect(scoreRun(build, { ...clean, errors: 5 }, 3)).toBeLessThan(s3);
    expect(scoreRun(build, { ...clean, completed: false }, 3)).toBe(0);
    expect(scoreRun(build, clean, 0)).toBe(0);
    expect(scoreRun(clock, { ...clean, remainingSec: limit * 0.9 }, 3)).toBeGreaterThan(scoreRun(clock, { ...clean, remainingSec: limit * 0.2 }, 3));
    expect(scoreRun(free, { ...clean, completed: true }, 0)).toBe(0);
    // A timed score is bounded and never negative.
    expect(scoreRun(clock, { ...clean, errors: 999, hints: 99 }, 1)).toBeGreaterThanOrEqual(100);
  });
});

describe('Truss Master — daily blueprint', () => {
  it('derives stable local date keys and handles month / year / leap boundaries', () => {
    expect(dateKeyOf(new Date(2026, 11, 20, 9, 30))).toBe('2026-12-20');
    expect(dateKeyOf(new Date(2027, 0, 3))).toBe('2027-01-03');
    expect(previousDateKey('2026-03-01')).toBe('2026-02-28');
    expect(previousDateKey('2028-03-01')).toBe('2028-02-29');
    expect(previousDateKey('2027-01-01')).toBe('2026-12-31');
    expect(previousDateKey('2026-12-20')).toBe('2026-12-19');
  });

  it('seeds the daily blueprint deterministically from the date, the same for every crew', () => {
    const a1 = getDailyLevel('2026-12-20');
    const a2 = getDailyLevel('2026-12-20');
    expect(a1.id).toBe('daily-2026-12-20');
    expect(a1.kind).toBe('daily');
    expect(a1.name).toMatch(/^Daily Blueprint · /);
    expect(a1.pieces).toEqual(a2.pieces);
    expect(a1.id).toBe(a2.id);
    expect(dailyIndexFor('2026-12-20')).toBe(dailyIndexFor('2026-12-20'));
    expect(dailyIndexFor('2026-12-20')).toBeGreaterThanOrEqual(0);
    expect(dailyIndexFor('2026-12-20')).toBeLessThan(LEVELS.length);
    // A spread of dates should hit multiple different blueprints, not one.
    const ids = new Set<string>();
    for (let d = 1; d <= 28; d += 1) ids.add(getDailyLevel(`2026-02-${String(d).padStart(2, '0')}`).name);
    expect(ids.size).toBeGreaterThan(8);
    // Daily level is a real, valid, solvable blueprint.
    const structure = validateStructure(a1.pieces, a1.grid);
    expect(structure.ok).toBe(true);
    const cfg = buildRunConfig('daily', a1, { dateKey: '2026-12-20' });
    expect(cfg.dailyDate).toBe('2026-12-20');
    const engine = new ConstructionEngine({ grid: a1.grid, target: cfg.target });
    expect(solveWithHints(engine, cfg.target, 700).solved).toBe(true);
  });
});

describe('Truss Master — progress, stars, achievements and storage', () => {
  it('starts from a clean, versioned default profile', () => {
    const p = freshProgress();
    expect(p.version).toBe(1);
    expect(p.stars).toEqual({});
    expect(p.achievements).toEqual([]);
    expect(p.daily).toEqual({ lastDate: null, lastStars: 0, streak: 0, bestStreak: 0, history: {} });
    expect(p.settings).toEqual({ ghost: true, sound: true, familyFriendly: true });
    expect(p.lastMode).toBe('build');
    expect(TRUSS_SAVE_KEY).toBe('loadout.truss.v1');
    expect(TRUSS_STUDIO_KEY).toBe('loadout.truss.studio.v1');
    // Never collides with the existing game's keys.
    expect(TRUSS_SAVE_KEY).not.toBe('loadout.save.v2');
    expect(TRUSS_SAVE_KEY).not.toBe('loadout.forklift.v1');
  });

  it('records a goalpost completion: stars, best score, mode stats, achievements and the next unlock', () => {
    const before = freshProgress();
    const snapshot = JSON.stringify(before);
    const out = applyRunResult(before, { mode: 'build', levelId: 'goalpost', levelName: 'Goalpost', stars: 3, score: 1650, timeSec: 42, hints: 0, errors: 1, peeks: 0, timestamp: 1_000 });
    expect(JSON.stringify(before)).toBe(snapshot); // pure: input is untouched
    expect(out.progress.stars.goalpost).toBe(3);
    expect(out.progress.best.goalpost.bestScore).toBe(1650);
    expect(out.progress.modes.build).toMatchObject({ played: 1, completed: 1, bestScore: 1650, bestStars: 3 });
    expect(out.newBest).toBe(true);
    expect(out.starsImproved).toBe(true);
    expect(out.unlockedLevelId).toBe('entrance-arch');
    expect(out.newAchievements.map((a) => a.id)).toEqual(expect.arrayContaining(['first-rig', 'goalpost', 'clean-build']));
    expect(out.progress.achievements).toEqual(expect.arrayContaining(['first-rig', 'goalpost', 'clean-build']));
    expect(out.progress.stats).toMatchObject({ runs: 1, completions: 1, hints: 0, errors: 1, totalScore: 1650 });
    expect(totalStars(out.progress)).toBe(3);
    expect(levelsCompleted(out.progress)).toBe(1);
    expect(unlockedLevelCount(out.progress)).toBe(2);
    expect(isLevelUnlocked(out.progress, 'goalpost')).toBe(true);
    expect(isLevelUnlocked(out.progress, 'entrance-arch')).toBe(true);
    expect(isLevelUnlocked(out.progress, 'square-exhibition-stand')).toBe(false);
  });

  it('keeps the best result on replay, never lowers stars, and only counts real improvements', () => {
    let p = freshProgress();
    const run = (stars: number, score: number, errors = 0, ts = 1) => applyRunResult(p, { mode: 'build', levelId: 'goalpost', levelName: 'Goalpost', stars, score, timeSec: 30, hints: 0, errors, peeks: 0, timestamp: ts });
    let out = run(2, 1200);
    p = out.progress;
    expect(p.stars.goalpost).toBe(2);
    expect(out.starsImproved).toBe(true);
    // Worse replay.
    out = run(1, 900);
    p = out.progress;
    expect(out.newBest).toBe(false);
    expect(out.starsImproved).toBe(false);
    expect(p.stars.goalpost).toBe(2);
    expect(p.best.goalpost.bestScore).toBe(1200);
    expect(p.best.goalpost.completions).toBe(2);
    expect(p.modes.build!.played).toBe(2);
    expect(p.modes.build!.bestStars).toBe(2);
    // Better replay.
    out = run(3, 1900);
    p = out.progress;
    expect(out.newBest).toBe(true);
    expect(out.starsImproved).toBe(true);
    expect(p.stars.goalpost).toBe(3);
    expect(p.best.goalpost.bestScore).toBe(1900);
    expect(p.best.goalpost.completions).toBe(3);
    // Failed run: no stars, no completion, still counts a played run and errors.
    out = applyRunResult(p, { mode: 'clock', levelId: 'goalpost', levelName: 'Goalpost', stars: 0, score: 0, timeSec: 120, hints: 3, errors: 4, peeks: 0 });
    p = out.progress;
    expect(p.stars.goalpost).toBe(3);
    expect(p.modes.clock).toMatchObject({ played: 1, completed: 0, bestStars: 0 });
    expect(p.stats.runs).toBe(p.stats.completions + 1);
  });

  it('tracks Daily Blueprint streaks across consecutive days and ignores same-day replays', () => {
    let p = freshProgress();
    const day = (date: string, stars = 3, score = 1500) => {
      const out = applyRunResult(p, { mode: 'daily', levelId: `daily-${date}`, levelName: `Daily Blueprint · Test`, stars, score, timeSec: 50, hints: 0, errors: 0, peeks: 0, dateKey: date, timestamp: Date.UTC(2026, 11, 20) });
      p = out.progress;
      return out;
    };
    let out = day('2026-12-18');
    expect(out.dailyRanked).toBe(true);
    expect(p.daily.streak).toBe(1);
    expect(p.daily.lastDate).toBe('2026-12-18');
    expect(p.daily.lastStars).toBe(3);
    expect(dailyDone(p, '2026-12-18')).toBe(true);
    expect(dailyDone(p, '2026-12-19')).toBe(false);
    // Same-day replay is unranked: no new history entry, no streak change.
    out = day('2026-12-18', 1, 500);
    expect(out.dailyRanked).toBe(false);
    expect(p.daily.streak).toBe(1);
    expect(p.daily.history['2026-12-18'].stars).toBe(3);
    // Consecutive day -> streak 2.
    out = day('2026-12-19');
    expect(out.dailyRanked).toBe(true);
    expect(p.daily.streak).toBe(2);
    // Skip a day -> streak resets to 1.
    out = day('2026-12-21');
    expect(p.daily.streak).toBe(1);
    expect(p.daily.bestStreak).toBe(2);
    expect(p.daily.lastDate).toBe('2026-12-21');
    // Next consecutive -> 2 again; then a third consecutive day -> 3 and the achievement.
    day('2026-12-22');
    out = day('2026-12-23');
    expect(p.daily.streak).toBe(3);
    expect(p.daily.bestStreak).toBe(3);
    expect(p.achievements).toContain('daily-streak-3');
    expect(out.newAchievements.map((a) => a.id)).toContain('daily-streak-3');
    // A failed daily doesn't enter history.
    const before = JSON.stringify(p.daily);
    const failed = applyRunResult(p, { mode: 'daily', levelId: 'daily-2026-12-24', levelName: 'Daily', stars: 0, score: 0, timeSec: 120, hints: 0, errors: 2, peeks: 0, dateKey: '2026-12-24' });
    p = failed.progress;
    expect(failed.dailyRanked).toBe(false);
    expect(JSON.stringify(p.daily)).toBe(before);
  });

  it('unlocks achievements across modes and studio activity', () => {
    let p = freshProgress();
    const modes: TrussModeId[] = ['build', 'missing', 'fix', 'clock', 'limited', 'memory', 'getout', 'daily'];
    for (const mode of modes) {
      const out = applyRunResult(p, { mode, levelId: mode === 'daily' ? 'daily-2026-12-20' : 'goalpost', levelName: 'Goalpost', stars: 3, score: 1800, timeSec: 40, hints: 0, errors: 0, peeks: 0, dateKey: '2026-12-20' });
      p = out.progress;
    }
    expect(p.achievements).toEqual(expect.arrayContaining(['all-modes', 'speed-runner', 'get-out-clean', 'memory-ace', 'stock-keeper']));
    expect(ACHIEVEMENT_IDS).toEqual(expect.arrayContaining(p.achievements));
    const studio = applyStudioSaved(p);
    expect(studio.progress.stats.studioSaved).toBe(1);
    expect(studio.progress.achievements).toContain('studio-designer');
    expect(studio.newAchievements.map((a) => a.id)).toContain('studio-designer');
    // Studio challenge playthrough counts as a Build It run + studio play, not a career level record.
    const before = studio.progress;
    const played = applyRunResult(before, { mode: 'build', levelId: 'studio-design-1', levelName: 'My Design', stars: 3, score: 1700, timeSec: 30, hints: 0, errors: 0, peeks: 0, studio: true });
    expect(played.progress.stats.studioPlays).toBe(1);
    expect(played.progress.achievements).toContain('studio-played');
    expect(played.progress.stars['studio-design-1']).toBeUndefined();
    expect(played.progress.best['studio-design-1']).toBeUndefined();
    expect(played.progress.modes.build!.completed).toBe(before.modes.build!.completed + 1);
  });

  it('serialises and restores the profile under its own key, with graceful fallbacks', () => {
    const storage = new MemoryStorage();
    let p = freshProgress();
    p = applyRunResult(p, { mode: 'build', levelId: 'goalpost', levelName: 'Goalpost', stars: 3, score: 1650, timeSec: 42, hints: 0, errors: 0, peeks: 0, timestamp: 5000 }).progress;
    expect(saveProgress(p, storage)).toBe(true);
    expect([...storage.data.keys()]).toEqual([TRUSS_SAVE_KEY]);
    const loaded = loadProgress(storage);
    expect(loaded).toEqual(p);
    // Unknown keys in storage are untouched.
    storage.setItem('loadout.save.v2', '{"untouched":true}');
    storage.setItem('loadout.forklift.v1', '{"stars":{}}');
    expect(saveProgress(p, storage)).toBe(true);
    expect(storage.getItem('loadout.save.v2')).toBe('{"untouched":true}');
    expect(storage.getItem('loadout.forklift.v1')).toBe('{"stars":{}}');
    clearProgress(storage);
    expect(storage.getItem(TRUSS_SAVE_KEY)).toBeNull();
    expect(storage.getItem('loadout.save.v2')).toBe('{"untouched":true}');
    // Corrupt JSON and wrong shapes fall back gracefully.
    storage.setItem(TRUSS_SAVE_KEY, '{not json');
    expect(loadProgress(storage)).toEqual(defaultProgress());
    storage.setItem(TRUSS_SAVE_KEY, JSON.stringify({ stars: { goalpost: 99, nope: 3, 'entrance-arch': -4, 'exhibition-cube': 2.6 }, achievements: ['bogus', 'first-rig', 'first-rig'], lastMode: 'bogus', stats: { runs: -5 } }));
    const cleaned = loadProgress(storage);
    expect(cleaned.stars.goalpost).toBe(3);
    expect(cleaned.stars['entrance-arch']).toBe(0);
    expect(cleaned.stars['exhibition-cube']).toBe(3);
    expect(cleaned.stars.nope).toBeUndefined();
    expect(cleaned.achievements).toEqual(['first-rig']);
    expect(cleaned.lastMode).toBe('build');
    expect(cleaned.stats.runs).toBe(0);
    // A storage that throws never breaks reading, writing or clearing.
    const broken: StorageLike = { getItem: () => { throw new Error('nope'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('nope'); } };
    expect(loadProgress(broken)).toEqual(defaultProgress());
    expect(saveProgress(p, broken)).toBe(false);
    expect(loadProgress(null)).toEqual(defaultProgress());
    expect(saveProgress(p, null)).toBe(false);
  });

  it('handles sanitisation edge cases and settings updates without mutation', () => {
    expect(sanitizeProgress(null)).toEqual(defaultProgress());
    expect(sanitizeProgress('x')).toEqual(defaultProgress());
    expect(sanitizeProgress([])).toEqual(defaultProgress());
    const p = freshProgress();
    const next = updateSettings(p, { ghost: false, sound: false });
    expect(next.settings).toMatchObject({ ghost: false, sound: false, familyFriendly: true });
    expect(p.settings.ghost).toBe(true);
    expect(next).not.toBe(p);
    expect(evaluateAchievements(p)).toEqual([]);
  });
});

describe('Blueprint Studio — designs, validation, conversion, import/export', () => {
  it('creates designs with stable ids and safe defaults', () => {
    const a = createDesign({ existingIds: [], now: 100 });
    expect(a.schema).toBe(DESIGN_SCHEMA);
    expect(a.version).toBe(DESIGN_VERSION);
    expect(a.id).toBe('design-1');
    expect(a.name).toBe('Untitled rig');
    expect(a.pieces).toEqual([]);
    const b = createDesign({ existingIds: [a.id], now: 200 });
    expect(b.id).toBe('design-2');
    expect(nextDesignId([{ id: 'design-1' }, { id: 'design-2' }])).toBe('design-3');
    expect(createDesign({ id: 'custom', grid: { width: 20, depth: 16, height: 12 }, now: 5 }).grid).toEqual({ width: 20, depth: 16, height: 12 });
  });

  it('validates the starter design and turns it into a playable, solvable challenge', () => {
    const design = starterDesign([], 1000);
    expect(design.pieces.length).toBeGreaterThanOrEqual(10);
    const v = validateDesign(design);
    expect(v.errors).toEqual([]);
    expect(v.ok).toBe(true);
    expect(v.canPlay).toBe(true);
    expect(v.summary.lights).toBe(2);
    expect(v.summary.weightKg).toBeGreaterThan(60);
    const level = designToLevel(design);
    expect(level.schema).toBe('loadout.truss.level');
    expect(level.version).toBe(1);
    expect(level.id).toBe('studio-design-1');
    expect(level.kind).toBe('studio');
    expect(level.pieces.length).toBe(design.pieces.length);
    const structure = validateStructure(level.pieces, level.grid);
    expect(structure.ok).toBe(true);
    const engine = new ConstructionEngine({ grid: level.grid, target: level.pieces });
    const solved = solveWithHints(engine, level.pieces);
    expect(solved.solved).toBe(true);
    expect(engine.evaluateGoal(level.pieces).complete).toBe(true);
    // Round trip through a JSON level definition.
    const imported = importLevelJson(exportLevelJson(level));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.value.pieces).toEqual(normalizedPieces(level.pieces));
      expect(imported.value.id).toBe(level.id);
    }
  });

  it('reports specific validation errors for empty, incomplete, duplicate, floating and unstable designs', () => {
    const empty = createDesign({ now: 1 });
    const ev = validateDesign(empty);
    expect(ev.ok).toBe(false);
    expect(ev.canPlay).toBe(false);
    expect(ev.errors.some((e) => /at least/i.test(e))).toBe(true);

    const unnamed = createDesign({ pieces: starterDesign().pieces, name: '   ' });
    expect(validateDesign(unnamed).errors.some((e) => /name/i.test(e))).toBe(true);

    // Duplicate base plate at the same spot.
    const dup = createDesign({
      pieces: [
        { componentId: 'base-plate', anchor: [10, 0, 10], orientation: 0 },
        { componentId: 'base-plate', anchor: [10, 0, 10], orientation: 0 },
      ],
    });
    const dv = validateDesign(dup);
    expect(dv.ok).toBe(false);
    expect(dv.errors.some((e) => /duplicate|overlap|occupied|space is taken|same spot/i.test(e))).toBe(true);

    // A truss floating in the air with no support.
    const floating = createDesign({
      pieces: [
        { componentId: 'base-plate', anchor: [4, 0, 4], orientation: 0 },
        { componentId: 'box-2', anchor: [4, 8, 4], orientation: 0 },
      ],
    });
    const fv = validateDesign(floating);
    expect(fv.ok).toBe(false);
    expect(fv.errors.some((e) => /not connected|support|ground/i.test(e))).toBe(true);

    // Tall tower with no stabiliser.
    const tall = createDesign({
      name: 'Tall',
      grid: { width: 20, depth: 20, height: 14 },
      pieces: [
        { componentId: 'base-plate', anchor: [8, 0, 8], orientation: 0 },
        { componentId: 'box-3', anchor: [8, 0, 8], orientation: 4 },
      ],
    });
    const tv = validateDesign(tall);
    expect(tv.ok).toBe(false);
    expect(tv.errors.some((e) => /stabilis|outrigger|ballast/i.test(e))).toBe(true);

    // Piece outside the grid and unknown component.
    const out = createDesign({ pieces: [{ componentId: 'base-plate', anchor: [99, 0, 99], orientation: 0 }, { componentId: 'box-2', anchor: [99, 0, 99], orientation: 4 }] });
    const ov = validateDesign(out);
    expect(ov.ok).toBe(false);
    expect(ov.errors.some((e) => /outside|build zone/i.test(e))).toBe(true);
    const bad = validatePieceArray([{ componentId: 'not-a-part', anchor: [0, 0, 0], orientation: 0 }]);
    expect(bad.errors[0]).toMatch(/unknown component/i);

    // An LED panel hangs from a bare mount without a clamp.
    const noClamp = createDesign({
      name: 'No clamp',
      grid: { width: 24, depth: 16, height: 12 },
      pieces: [
        { componentId: 'base-plate', anchor: [8, 0, 8], orientation: 0 },
        { componentId: 'box-2', anchor: [8, 0, 8], orientation: 4 },
        { componentId: 'box-corner-2way', anchor: [8, 4, 8], orientation: 2 },
        { componentId: 'box-4', anchor: [8, 4, 8], orientation: 0 },
        { componentId: 'led-panel', anchor: [10, 4, 8], orientation: 0 },
      ],
    });
    const nv = validateDesign(noClamp);
    expect(nv.ok).toBe(false);
  });

  it('copies a career blueprint into an editable Studio design', () => {
    const design = designFromLevel(GOALPOST, [], 1000);
    expect(design.name).toContain('Goalpost');
    expect(design.pieces).toEqual(normalizedPieces(GOALPOST.pieces));
    expect(design.grid).toEqual(GOALPOST.grid);
    expect(design.theme).toBe(GOALPOST.theme);
    const v = validateDesign(design);
    expect(v.ok).toBe(true);
    expect(v.canPlay).toBe(true);
    const level = designToLevel(design);
    expect(level.pieces).toEqual(normalizedPieces(GOALPOST.pieces));
  });

  it('round-trips design and level JSON, and accepts both through importAnyBlueprint', () => {
    const design = starterDesign([], 42);
    const designJson = exportDesignJson(design);
    const back = importDesignJson(designJson);
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.value.id).toBe(design.id);
      expect(back.value.pieces).toEqual(normalizedPieces(design.pieces));
      expect(back.value.grid).toEqual(design.grid);
      expect(back.value.name).toBe(design.name);
    }
    const anyDesign = importAnyBlueprint(designJson);
    expect(anyDesign.ok && anyDesign.value.kind).toBe('design');
    const levelJson = exportLevelJson({ ...GOALPOST, name: 'Goalpost' });
    const anyLevel = importAnyBlueprint(levelJson);
    expect(anyLevel.ok && anyLevel.value.kind).toBe('level');
    if (anyLevel.ok && anyLevel.value.kind === 'level') {
      expect(anyLevel.value.level.pieces).toEqual(normalizedPieces(GOALPOST.pieces));
      expect(anyLevel.value.level.id).toBe('goalpost');
      expect(anyLevel.value.level.kind).toBe('studio');
    }
    // A shuffled target is re-ordered into a legal build sequence on import.
    const shuffled = { ...GOALPOST, pieces: [...GOALPOST.pieces].reverse() };
    const imp = importLevelJson(JSON.stringify(shuffled));
    expect(imp.ok).toBe(true);
    if (imp.ok) {
      const engine = new ConstructionEngine({ grid: imp.value.grid, target: imp.value.pieces });
      expect(solveWithHints(engine, imp.value.pieces).solved).toBe(true);
    }
  });

  it('rejects malformed, unsafe or structurally impossible imports with clear errors', () => {
    const expectFail = (text: string, pattern: RegExp) => {
      const res = importLevelJson(text);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.errors.join(' ')).toMatch(pattern);
    };
    expectFail('not json', /valid JSON/i);
    expectFail('', /empty/i);
    expectFail(JSON.stringify({ schema: 'nope', version: 1 }), /schema/i);
    expectFail(JSON.stringify({ ...GOALPOST, version: 2 }), /version/i);
    expectFail(JSON.stringify({ ...GOALPOST, grid: { width: 2, depth: 2, height: 2 } }), /grid/i);
    expectFail(JSON.stringify({ ...GOALPOST, pieces: [{ componentId: 'mystery', anchor: [0, 0, 0], orientation: 0 }] }), /unknown component/i);
    expectFail(JSON.stringify({ ...GOALPOST, pieces: [{ componentId: 'base-plate', anchor: [0.5, 0, 0], orientation: 0 }] }), /integers|anchor/i);
    expectFail(JSON.stringify({ ...GOALPOST, pieces: [{ componentId: 'base-plate', anchor: [0, 0, 0], orientation: 99 }] }), /orientation/i);
    // Structurally impossible: floating truss with no support.
    expectFail(
      JSON.stringify({
        ...GOALPOST,
        id: 'floating-test',
        pieces: [
          { componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 },
          { componentId: 'box-2', anchor: [6, 5, 4], orientation: 0 },
        ],
      }),
      /support|ground|connected|assemble|legal/i,
    );
    // Two overlapping pieces.
    expectFail(
      JSON.stringify({
        ...GOALPOST,
        id: 'overlap-test',
        pieces: [
          { componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 },
          { componentId: 'base-plate', anchor: [6, 0, 4], orientation: 0 },
        ],
      }),
      /overlap|space|taken|assemble/i,
    );
    // Too large a file is refused before parsing.
    const huge = importLevelJson('{'.repeat(STUDIO_MAX_FILE_CHARS + 10));
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.errors[0]).toMatch(/too large/i);
    // Design import errors.
    const d = importDesignJson(JSON.stringify({ schema: DESIGN_SCHEMA, version: DESIGN_VERSION, name: 'x', grid: { width: 20, depth: 20, height: 10 }, pieces: 'nope' }));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.errors.join(' ')).toMatch(/pieces/i);
    expect(importDesignJson('[]').ok).toBe(false);
    expect(importAnyBlueprint(JSON.stringify({ schema: 'other' })).ok).toBe(false);
  });

  it('persists, lists, duplicates and deletes saved designs under the studio key', () => {
    const storage = new MemoryStorage();
    expect(loadDesigns(storage)).toEqual([]);
    let designs: DesignDef[] = loadDesigns(storage);
    const s1 = starterDesign(designs.map((d) => d.id), 1000);
    designs = upsertDesign(designs, s1);
    expect(saveDesigns(designs, storage)).toBe(true);
    expect([...storage.data.keys()]).toEqual([TRUSS_STUDIO_KEY]);
    expect(loadDesigns(storage)).toHaveLength(1);
    const s2 = createDesign({ existingIds: designs.map((d) => d.id), name: 'Second', now: 2000, pieces: s1.pieces, grid: s1.grid });
    designs = upsertDesign(designs, s2);
    expect(designs).toHaveLength(2);
    expect(designs[0].updatedAt).toBeGreaterThanOrEqual(designs[1].updatedAt);
    saveDesigns(designs, storage);
    expect(loadDesigns(storage).map((d) => d.name).sort()).toEqual(['Second', 'Starter Goalpost']);
    // Upsert replaces by id.
    designs = upsertDesign(designs, { ...s2, name: 'Second (renamed)' });
    expect(designs).toHaveLength(2);
    expect(designs.find((d) => d.id === s2.id)!.name).toBe('Second (renamed)');
    // Duplicate creates a new id with a copy suffix.
    designs = duplicateDesign(designs, s1.id, 3000);
    expect(designs).toHaveLength(3);
    const copy = designs.find((d) => d.name.startsWith('Starter Goalpost copy'))!;
    expect(copy).toBeTruthy();
    expect(copy.id).not.toBe(s1.id);
    expect(copy.pieces).toEqual(s1.pieces);
    // Delete.
    designs = deleteDesign(designs, s2.id);
    expect(designs.some((d) => d.id === s2.id)).toBe(false);
    saveDesigns(designs, storage);
    expect(loadDesigns(storage)).toHaveLength(2);
    // Corrupt storage is ignored safely and bad entries dropped.
    storage.setItem(TRUSS_STUDIO_KEY, 'not-json');
    expect(loadDesigns(storage)).toEqual([]);
    storage.setItem(TRUSS_STUDIO_KEY, JSON.stringify({ version: 1, designs: [{ ...s1, pieces: [{ componentId: 'nope', anchor: [0, 0, 0], orientation: 0 }] }, { bogus: true }, s2] }));
    const filtered = loadDesigns(storage);
    expect(filtered.map((d) => d.id)).toEqual([s2.id]);
    // A storage that throws doesn't break.
    const broken: StorageLike = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => {} };
    expect(loadDesigns(broken)).toEqual([]);
    expect(saveDesigns([s1], broken)).toBe(false);
    expect(loadDesigns(null)).toEqual([]);
  });

  it('builds a custom challenge level from arbitrary pieces via studioChallengeLevel', () => {
    const pieces: PlacedPiece[] = starterDesign().pieces;
    const level = studioChallengeLevel({ id: 'my-rig', name: 'My Rig', grid: { width: 30, depth: 20, height: 14 }, pieces });
    expect(level.id).toBe('studio-my-rig');
    expect(level.kind).toBe('studio');
    expect(level.name).toBe('My Rig');
    expect(level.par.timeSec).toBeGreaterThanOrEqual(60);
    const cfg = buildRunConfig('build', level);
    expect(cfg.target.length).toBe(pieces.length);
    const engine = playEngineFor(cfg);
    expect(solveWithHints(engine, cfg.target).solved).toBe(true);
  });

  it('rejects out-of-grid designs and respects the grid in validation', () => {
    const comp = requireComponent('box-2');
    const ports = worldPortsFor(comp, { componentId: 'box-2', anchor: [0, 0, 0], orientation: 0 }, 0);
    expect(ports.filter((p) => !p.generated)).toHaveLength(2);
    expect(ports.filter((p) => p.generated)).toHaveLength(1);
    expect(getComponent('box-2')?.name).toBe('Box truss 2 m');
    const outside = createDesign({
      name: 'Outside',
      grid: { width: 12, depth: 12, height: 10 },
      pieces: [
        { componentId: 'base-plate', anchor: [10, 0, 6], orientation: 0 },
        { componentId: 'box-2', anchor: [10, 0, 6], orientation: 4 },
        { componentId: 'box-corner-2way', anchor: [10, 4, 6], orientation: 2 },
        { componentId: 'box-4', anchor: [10, 4, 6], orientation: 0 },
      ],
    });
    const v = validateDesign(outside);
    expect(v.ok).toBe(false);
    expect(v.errors.some((e) => /outside|build zone/i.test(e))).toBe(true);
  });
});
