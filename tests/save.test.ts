import { describe, expect, it } from 'vitest';
import { CAREER_LEVELS } from '../src/game/levels/career';
import {
  currentRank,
  isLevelUnlocked,
  recordRun,
  recordTetrisRun,
  totalStars,
  unlockedLevelNumber,
  unlockedLiveries,
} from '../src/game/progression';
import {
  SAVE_BACKUP_KEY,
  SAVE_KEY,
  createDefaultSave,
  normaliseSave,
  readSave,
  resetSave,
  writeSave,
  type StorageLike,
} from '../src/game/save';
import { LevelSession } from '../src/game/session';
import { TetrisSession } from '../src/game/tetris';
import type { GameMode, RunResult } from '../src/game/types';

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

function result(overrides: Partial<RunResult> = {}): RunResult {
  return {
    levelId: 'L001',
    mode: 'career',
    stars: 3,
    timeSec: 42,
    moves: 6,
    hints: 0,
    restarts: 0,
    volumePct: 14,
    balance: 90,
    score: 1000,
    secured: true,
    completedAt: 1234,
    ...overrides,
  };
}

describe('save persistence', () => {
  it('starts with sensible defaults when no save exists', () => {
    const storage = new MemoryStorage();
    const save = readSave(storage);
    expect(save.version).toBe(1);
    expect(save.stars).toEqual({});
    expect(save.settings.musicVolume).toBeGreaterThan(0);
    expect(save.settings.voiceEnabled).toBe(true);
  });

  it('round-trips a save through storage', () => {
    const storage = new MemoryStorage();
    const save = createDefaultSave();
    save.stars.L001 = 3;
    save.settings.musicVolume = 0.18;
    expect(writeSave(save, storage)).toBe(true);
    const read = readSave(storage);
    expect(read.stars.L001).toBe(3);
    expect(read.settings.musicVolume).toBeCloseTo(0.18);
  });

  it('keeps a corrupt backup and returns a safe default save', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{this is not json');
    const save = readSave(storage);
    expect(save.stars).toEqual({});
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBe('{this is not json');
  });

  it('clamps volumes, coerces quality and drops invalid star keys', () => {
    const save = normaliseSave({
      stars: { L001: 9, 'bad key!': 2 },
      settings: { musicVolume: 5, sfxVolume: -2, quality: 'warp-speed', voiceEnabled: 'nope' },
      stats: { jobsCompleted: -4, itemsLoaded: 7 },
    });
    expect(save.stars.L001).toBe(3);
    expect(Object.keys(save.stars)).toEqual(['L001']);
    expect(save.settings.musicVolume).toBe(1);
    expect(save.settings.sfxVolume).toBe(0);
    expect(save.settings.quality).toBe('auto');
    expect(save.settings.voiceEnabled).toBe(true);
    expect(save.stats.jobsCompleted).toBe(0);
    expect(save.stats.itemsLoaded).toBe(7);
  });

  it('resetSave clears the main key', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify(createDefaultSave()));
    const fresh = resetSave(storage);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(totalStars(fresh)).toBe(0);
  });
});

describe('progression', () => {
  it('records a run, upgrades best stars and unlocks the next job', () => {
    const save = createDefaultSave();
    const level = CAREER_LEVELS[0];
    const outcome = recordRun(save, result(), level, 1234);
    expect(save.stars.L001).toBe(3);
    expect(save.stats.jobsCompleted).toBe(1);
    expect(save.modes.career).toBe(1);
    expect(outcome.newAchievements.length).toBeGreaterThan(0);
    expect(unlockedLevelNumber(save)).toBe(2);
    expect(isLevelUnlocked(save, CAREER_LEVELS[1])).toBe(true);
    expect(isLevelUnlocked(save, CAREER_LEVELS[2])).toBe(false);
    expect(totalStars(save)).toBe(3);
    expect(save.records.L001.bestTimeSec).toBe(42);
  });

  it('keeps Three Star Legend for ten three-star jobs instead of the first', () => {
    const save = createDefaultSave();
    const first = recordRun(save, result({ levelId: CAREER_LEVELS[0].id }), CAREER_LEVELS[0]);
    expect(first.newAchievements.map((item) => item.id)).not.toContain('three_star');
    for (let index = 1; index < 9; index += 1) {
      recordRun(save, result({ levelId: CAREER_LEVELS[index].id }), CAREER_LEVELS[index]);
    }
    const tenth = recordRun(save, result({ levelId: CAREER_LEVELS[9].id }), CAREER_LEVELS[9]);
    expect(tenth.newAchievements.map((item) => item.id)).toContain('three_star');
  });

  it('does not replace a better star score with a worse replay', () => {
    const save = createDefaultSave();
    const level = CAREER_LEVELS[0];
    recordRun(save, result(), level);
    const outcome = recordRun(save, result({ stars: 1, score: 500, timeSec: 99 }), level);
    expect(outcome.previousStars).toBe(3);
    expect(save.stars.L001).toBe(3);
    expect(save.stats.jobsCompleted).toBe(2);
    expect(save.records.L001.bestScore).toBe(1000);
    expect(save.records.L001.plays).toBe(2);
  });

  it('reaches the rank ladder at the documented star thresholds', () => {
    const save = createDefaultSave();
    expect(currentRank(save).name).toBe('Newbie');
    for (let i = 0; i < 4; i += 1) recordRun(save, result({ levelId: CAREER_LEVELS[i].id }), CAREER_LEVELS[i]);
    expect(totalStars(save)).toBe(12);
    expect(currentRank(save).name).toBe('Event Crew');
    expect(unlockedLiveries(save).some((livery) => livery.id === 'tangerine')).toBe(true);
  });

  it('stores daily results and keeps the best daily score', () => {
    const save = createDefaultSave();
    const daily = { ...CAREER_LEVELS[0], id: 'DAILY-2026-12-19' };
    recordRun(save, result({ mode: 'daily' as GameMode, levelId: daily.id, dateKey: '2026-12-19', stars: 2, score: 500 }), daily, 1);
    recordRun(save, result({ mode: 'daily' as GameMode, levelId: daily.id, dateKey: '2026-12-19', stars: 3, score: 700 }), daily, 2);
    expect(save.daily['2026-12-19'].stars).toBe(3);
    expect(save.daily['2026-12-19'].score).toBe(700);
    expect(save.stats.dailyStreak).toBe(1);
    recordRun(save, result({ mode: 'daily' as GameMode, levelId: 'DAILY-2026-12-20', dateKey: '2026-12-20' }), { ...daily, id: 'DAILY-2026-12-20' }, 3);
    expect(save.stats.dailyStreak).toBe(2);
  });

  it('records Truck Tetris bests and returns its achievements', () => {
    const save = createDefaultSave();
    recordTetrisRun(save, 900, 12, 1);
    expect(save.stats.tetrisBest).toBe(900);
    expect(save.stats.tetrisItemsBest).toBe(12);
    expect(save.modes.tetris).toBe(1);
    expect(save.achievements.tetris_ten).toBeDefined();
    recordTetrisRun(save, 700, 7, 2);
    expect(save.stats.tetrisBest).toBe(900);
    expect(save.stats.tetrisItemsBest).toBe(12);
    expect(save.stars.TETRIS).toBe(2);recordTetrisRun(save,1400,20,3);expect(save.stars.TETRIS).toBe(3);
  });
});

describe('session result persistence integration', () => {
  it('persists a real LevelSession completion into progression', () => {
    const save = createDefaultSave();
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    for (const piece of level.solution) {
      expect(session.selectType(piece.typeId)).toBe(true);
      session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
      expect(session.placeSelected(2_000_000).ok).toBe(true);
    }
    const run = session.secureAndComplete(2_000_000);
    expect(run).not.toBeNull();
    recordRun(save, run!, level, 2_000_000);
    expect(save.stars[level.id]).toBe(3);
    expect(save.stats.jobsCompleted).toBe(1);
  });

  it('plays a seeded Truck Tetris run to a natural deadlock', () => {
    const session = new TetrisSession({ vehicleId: 'transit', locationId: 'warehouse', unlockLevel: 10, seed: 'qa-seed-1' });
    expect(session.queue).toHaveLength(3);
    let guard = 0;
    while (session.status === 'playing' && guard < 200) {
      guard += 1;
      expect(session.useHint()).toBe(true);
      expect(session.placeSelected(3_000_000).ok).toBe(true);
    }
    expect(session.status).toBe('complete');
    expect(session.result).not.toBeNull();
    expect(session.itemsPlaced).toBeGreaterThan(0);
    expect(session.score).toBeGreaterThan(0);
    expect(session.result!.mode).toBe('tetris');
  });
});

it('Truck Tetris milestones agree for run, progression and historical saves',()=>{
 for(const [count,stars] of [[0,0],[1,0],[4,0],[5,1],[9,1],[10,2],[19,2],[20,3],[24,3]]){
  const session=new TetrisSession({vehicleId:'transit',locationId:'warehouse',unlockLevel:10,seed:'milestone'});session.itemsPlaced=count;
  // Exercise the actual finish path; no cargo board simulation is needed for
  // this boundary table because all stars depend solely on items placed.
  (session as unknown as {finishRun:()=>void}).finishRun();
  expect(session.result!.stars).toBe(stars);
  const save=createDefaultSave();recordTetrisRun(save,100,count,1);expect(save.stars.TETRIS??0).toBe(stars);
  const historical=createDefaultSave();historical.stats.tetrisItemsBest=count;
  expect(normaliseSave(historical).stars.TETRIS??0).toBe(stars);
 }
});
