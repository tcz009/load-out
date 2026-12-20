/**
 * Truss Master — local progression, stars, achievements and the daily record.
 *
 * Stored under its own localStorage key (`loadout.truss.v1`) and never touches
 * the existing LOAD OUT save keys. Every function accepts an injectable
 * Storage-like object so the rules can be tested in Node.
 */
import { TRUSS_MODES, dateKeyOf, previousDateKey, type TrussModeId } from './modes';
import { LEVELS } from './levels';

export const TRUSS_SAVE_KEY = 'loadout.truss.v1';
export const TRUSS_STUDIO_KEY = 'loadout.truss.studio.v1';
export const TRUSS_SAVE_VERSION = 1 as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LevelRecord {
  stars: number;
  bestScore: number;
  bestTimeSec: number;
  hints: number;
  errors: number;
  completions: number;
  lastPlayedAt: number;
}

export interface ModeRecord {
  played: number;
  completed: number;
  bestScore: number;
  bestStars: number;
}

export interface DailyRecord {
  date: string;
  levelId: string;
  levelName: string;
  stars: number;
  score: number;
  timeSec: number;
  hints: number;
  errors: number;
  recordedAt: number;
}

export interface DailyState {
  /** Date key of the most recent completed daily (YYYY-MM-DD). */
  lastDate: string | null;
  lastStars: number;
  streak: number;
  bestStreak: number;
  /** Ranked result per date key (kept for 60 days; newest kept when trimmed). */
  history: Record<string, DailyRecord>;
}

export interface TrussStats {
  runs: number;
  completions: number;
  hints: number;
  errors: number;
  peeks: number;
  totalScore: number;
  studioSaved: number;
  studioPlays: number;
}

export interface TrussSettings {
  ghost: boolean;
  sound: boolean;
  familyFriendly: boolean;
}

export interface TrussProgress {
  version: typeof TRUSS_SAVE_VERSION;
  stars: Record<string, number>;
  best: Record<string, LevelRecord>;
  modes: Partial<Record<TrussModeId, ModeRecord>>;
  achievements: string[];
  daily: DailyState;
  stats: TrussStats;
  settings: TrussSettings;
  lastLevelId: string | null;
  lastMode: TrussModeId;
}

export const ACHIEVEMENTS = [
  { id: 'first-rig', name: 'First Rig', description: 'Complete any blueprint.', icon: '🔧' },
  { id: 'goalpost', name: 'Goalpost Done', description: 'Complete the Goalpost blueprint.', icon: '🥅' },
  { id: 'clean-build', name: 'Clean Build', description: 'Earn three stars on any blueprint.', icon: '⭐' },
  { id: 'no-hints-five', name: 'No Nudges Needed', description: 'Earn three stars on five different blueprints.', icon: '🎯' },
  { id: 'halfway', name: 'Halfway Crew', description: 'Complete ten of the twenty blueprints.', icon: '🏗️' },
  { id: 'rig-master', name: 'Rig Master', description: 'Complete all twenty blueprints.', icon: '🏆' },
  { id: 'all-modes', name: 'All-Rounder', description: 'Complete a run in every mode.', icon: '🎛️' },
  { id: 'speed-runner', name: 'Beat the Clock', description: 'Earn three stars in Against the Clock.', icon: '⏱️' },
  { id: 'get-out-clean', name: 'Clean Getaway', description: 'Earn three stars in Get Out.', icon: '🏃' },
  { id: 'memory-ace', name: 'Photographic Memory', description: 'Earn three stars in Memory Build without a peek.', icon: '🧠' },
  { id: 'stock-keeper', name: 'Stock Keeper', description: 'Complete a Limited Stock run.', icon: '📦' },
  { id: 'daily-streak-3', name: 'Three-Day Streak', description: 'Complete the Daily Blueprint three days running.', icon: '📅' },
  { id: 'studio-designer', name: 'Blueprint Designer', description: 'Save a design in Blueprint Studio.', icon: '✏️' },
  { id: 'studio-played', name: 'Playtested', description: 'Play a challenge built in Blueprint Studio.', icon: '▶️' },
] as const;

export type AchievementDef = (typeof ACHIEVEMENTS)[number];

export const ACHIEVEMENT_IDS: readonly string[] = ACHIEVEMENTS.map((a) => a.id);

export function defaultProgress(): TrussProgress {
  return {
    version: TRUSS_SAVE_VERSION,
    stars: {},
    best: {},
    modes: {},
    achievements: [],
    daily: { lastDate: null, lastStars: 0, streak: 0, bestStreak: 0, history: {} },
    stats: { runs: 0, completions: 0, hints: 0, errors: 0, peeks: 0, totalScore: 0, studioSaved: 0, studioPlays: 0 },
    settings: { ghost: true, sound: true, familyFriendly: true },
    lastLevelId: null,
    lastMode: 'build',
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Merge untrusted JSON into a safe TrussProgress (missing / bad fields reset). */
export function sanitizeProgress(raw: unknown): TrussProgress {
  const base = defaultProgress();
  if (!isObject(raw)) return base;

  if (isObject(raw.stars)) {
    for (const [k, v] of Object.entries(raw.stars)) {
      if (LEVELS.some((l) => l.id === k) && typeof v === 'number' && Number.isFinite(v)) {
        base.stars[k] = Math.max(0, Math.min(3, Math.round(v)));
      }
    }
  }
  if (isObject(raw.best)) {
    for (const [k, v] of Object.entries(raw.best)) {
      if (!LEVELS.some((l) => l.id === k) || !isObject(v)) continue;
      base.best[k] = {
        stars: Math.max(0, Math.min(3, Math.round(num(v.stars)))),
        bestScore: Math.max(0, num(v.bestScore)),
        bestTimeSec: Math.max(0, num(v.bestTimeSec)),
        hints: Math.max(0, num(v.hints)),
        errors: Math.max(0, num(v.errors)),
        completions: Math.max(0, num(v.completions)),
        lastPlayedAt: Math.max(0, num(v.lastPlayedAt)),
      };
    }
  }
  if (isObject(raw.modes)) {
    for (const mode of TRUSS_MODES) {
      const v = raw.modes[mode.id];
      if (!isObject(v)) continue;
      base.modes[mode.id] = {
        played: Math.max(0, num(v.played)),
        completed: Math.max(0, num(v.completed)),
        bestScore: Math.max(0, num(v.bestScore)),
        bestStars: Math.max(0, Math.min(3, Math.round(num(v.bestStars)))),
      };
    }
  }
  if (Array.isArray(raw.achievements)) {
    base.achievements = raw.achievements.filter((a): a is string => typeof a === 'string' && (ACHIEVEMENT_IDS as readonly string[]).includes(a));
    base.achievements = [...new Set(base.achievements)];
  }
  if (isObject(raw.daily)) {
    const d = raw.daily;
    base.daily.lastDate = typeof d.lastDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.lastDate) ? d.lastDate : null;
    base.daily.lastStars = Math.max(0, Math.min(3, Math.round(num(d.lastStars))));
    base.daily.streak = Math.max(0, Math.round(num(d.streak)));
    base.daily.bestStreak = Math.max(base.daily.streak, Math.round(num(d.bestStreak)));
    if (isObject(d.history)) {
      const entries = Object.entries(d.history)
        .filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && isObject(v))
        .sort(([a], [b]) => (a < b ? 1 : -1))
        .slice(0, 60);
      for (const [k, v] of entries) {
        const rec = v as Record<string, unknown>;
        base.daily.history[k] = {
          date: k,
          levelId: str(rec.levelId),
          levelName: str(rec.levelName),
          stars: Math.max(0, Math.min(3, Math.round(num(rec.stars)))),
          score: Math.max(0, num(rec.score)),
          timeSec: Math.max(0, num(rec.timeSec)),
          hints: Math.max(0, num(rec.hints)),
          errors: Math.max(0, num(rec.errors)),
          recordedAt: Math.max(0, num(rec.recordedAt)),
        };
      }
    }
  }
  if (isObject(raw.stats)) {
    const s = raw.stats;
    base.stats = {
      runs: Math.max(0, num(s.runs)),
      completions: Math.max(0, num(s.completions)),
      hints: Math.max(0, num(s.hints)),
      errors: Math.max(0, num(s.errors)),
      peeks: Math.max(0, num(s.peeks)),
      totalScore: Math.max(0, num(s.totalScore)),
      studioSaved: Math.max(0, num(s.studioSaved)),
      studioPlays: Math.max(0, num(s.studioPlays)),
    };
  }
  if (isObject(raw.settings)) {
    base.settings = {
      ghost: bool(raw.settings.ghost, true),
      sound: bool(raw.settings.sound, true),
      familyFriendly: bool(raw.settings.familyFriendly, true),
    };
  }
  base.lastLevelId = typeof raw.lastLevelId === 'string' && LEVELS.some((l) => l.id === raw.lastLevelId) ? raw.lastLevelId : null;
  base.lastMode = TRUSS_MODES.some((m) => m.id === raw.lastMode) ? (raw.lastMode as TrussModeId) : 'build';
  return base;
}

export function cloneProgress(progress: TrussProgress): TrussProgress {
  return JSON.parse(JSON.stringify(progress)) as TrussProgress;
}

export function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** Read progress from storage (falls back to a fresh profile when absent/corrupt). */
export function loadProgress(storage: StorageLike | null = defaultStorage()): TrussProgress {
  if (!storage) return defaultProgress();
  try {
    const raw = storage.getItem(TRUSS_SAVE_KEY);
    if (!raw) return defaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return defaultProgress();
  }
}

/** Persist progress. Returns false when storage is unavailable or full. */
export function saveProgress(progress: TrussProgress, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(TRUSS_SAVE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(TRUSS_SAVE_KEY);
  } catch {
    // ignore
  }
}

/* -------------------------------------------------------------------------- */
/* Level unlocking + aggregates                                               */
/* -------------------------------------------------------------------------- */

/** Level 1 is open; each following level unlocks when the previous has 1+ stars. */
export function isLevelUnlocked(progress: Pick<TrussProgress, 'stars'>, levelId: string): boolean {
  const index = LEVELS.findIndex((l) => l.id === levelId);
  if (index <= 0) return true;
  const prev = LEVELS[index - 1];
  return (progress.stars[prev.id] ?? 0) > 0;
}

export function unlockedLevelCount(progress: Pick<TrussProgress, 'stars'>): number {
  let count = 0;
  for (const level of LEVELS) {
    if (!isLevelUnlocked(progress, level.id)) break;
    count += 1;
  }
  return count;
}

export function totalStars(progress: Pick<TrussProgress, 'stars'>): number {
  return LEVELS.reduce((sum, l) => sum + (progress.stars[l.id] ?? 0), 0);
}

export function levelsCompleted(progress: Pick<TrussProgress, 'stars'>): number {
  return LEVELS.filter((l) => (progress.stars[l.id] ?? 0) > 0).length;
}

/**
 * Which achievements a profile currently satisfies. Achievements only ever
 * unlock (applyRunResult unions the result with what is already stored).
 */
export function evaluateAchievements(progress: TrussProgress): string[] {
  const out = new Set<string>();
  const completed = levelsCompleted(progress);
  const stars3 = LEVELS.filter((l) => (progress.stars[l.id] ?? 0) === 3).length;
  if (completed >= 1) out.add('first-rig');
  if ((progress.stars.goalpost ?? 0) > 0) out.add('goalpost');
  if (stars3 >= 1) out.add('clean-build');
  if (stars3 >= 5) out.add('no-hints-five');
  if (completed >= 10) out.add('halfway');
  if (completed >= LEVELS.length) out.add('rig-master');
  const doneModes = TRUSS_MODES.filter((m) => (progress.modes[m.id]?.completed ?? 0) > 0 && m.id !== 'free');
  if (doneModes.length >= 8) out.add('all-modes');
  if ((progress.modes.clock?.bestStars ?? 0) >= 3) out.add('speed-runner');
  if ((progress.modes.getout?.bestStars ?? 0) >= 3) out.add('get-out-clean');
  if ((progress.modes.memory?.bestStars ?? 0) >= 3) out.add('memory-ace');
  if ((progress.modes.limited?.completed ?? 0) > 0) out.add('stock-keeper');
  if (progress.daily.bestStreak >= 3 || progress.daily.streak >= 3) out.add('daily-streak-3');
  if (progress.stats.studioSaved > 0) out.add('studio-designer');
  if (progress.stats.studioPlays > 0) out.add('studio-played');
  return [...out];
}

/* -------------------------------------------------------------------------- */
/* Applying a finished run                                                    */
/* -------------------------------------------------------------------------- */

export interface RunResultInput {
  mode: TrussModeId;
  levelId: string;
  levelName: string;
  stars: number;
  score: number;
  timeSec: number;
  hints: number;
  errors: number;
  peeks: number;
  /** Local YYYY-MM-DD; defaults to today. Used by Daily Blueprint. */
  dateKey?: string;
  timestamp?: number;
  /** True for a Studio challenge (counts as a Build It run and a studio play). */
  studio?: boolean;
}

export interface RunResultOutcome {
  progress: TrussProgress;
  newAchievements: typeof ACHIEVEMENTS[number][];
  newBest: boolean;
  starsImproved: boolean;
  /** Daily only: true when this run became today's ranked result. */
  dailyRanked: boolean;
  /** Level id that just became unlocked (or null). */
  unlockedLevelId: string | null;
}

function recordMode(progress: TrussProgress, mode: TrussModeId, completed: boolean, stars: number, score: number): void {
  const prev = progress.modes[mode] ?? { played: 0, completed: 0, bestScore: 0, bestStars: 0 };
  progress.modes[mode] = {
    played: prev.played + 1,
    completed: prev.completed + (completed ? 1 : 0),
    bestScore: Math.max(prev.bestScore, completed ? score : 0),
    bestStars: Math.max(prev.bestStars, completed ? stars : 0),
  };
}

/**
 * Fold one finished run into a fresh copy of the profile. Deterministic and
 * pure: the passed progress object is never mutated.
 */
export function applyRunResult(progress: TrussProgress, input: RunResultInput): RunResultOutcome {
  const next = cloneProgress(progress);
  const now = input.timestamp ?? Date.now();
  const stars = Math.max(0, Math.min(3, Math.round(input.stars)));
  const completed = stars > 0;
  const mode = input.studio ? 'build' : input.mode;

  next.stats.runs += 1;
  if (completed) next.stats.completions += 1;
  next.stats.hints += Math.max(0, input.hints);
  next.stats.errors += Math.max(0, input.errors);
  next.stats.peeks += Math.max(0, input.peeks);
  next.stats.totalScore += completed ? Math.max(0, input.score) : 0;
  if (input.studio) next.stats.studioPlays += 1;

  recordMode(next, mode, completed, stars, input.score);
  next.lastMode = mode;
  if (input.levelId && !input.studio && LEVELS.some((l) => l.id === input.levelId)) next.lastLevelId = input.levelId;

  let newBest = false;
  let starsImproved = false;
  let unlockedLevelId: string | null = null;
  let dailyRanked = false;

  if (input.mode === 'daily') {
    const dateKey = input.dateKey ?? dateKeyOf(new Date(now));
    const prior = next.daily.history[dateKey];
    if (completed && !prior) {
      dailyRanked = true;
      const prevDate = previousDateKey(dateKey);
      const prevRec = next.daily.history[prevDate];
      const streak = prevRec && prevRec.stars > 0 && (next.daily.lastDate === prevDate || next.daily.lastDate === null || next.daily.lastDate < dateKey) ? next.daily.streak + 1 : 1;
      // If lastDate is already today a second ranked entry must not extend the streak again.
      const safeStreak = next.daily.lastDate === dateKey ? Math.max(1, next.daily.streak) : streak;
      next.daily.history[dateKey] = {
        date: dateKey,
        levelId: input.levelId,
        levelName: input.levelName,
        stars,
        score: input.score,
        timeSec: input.timeSec,
        hints: input.hints,
        errors: input.errors,
        recordedAt: now,
      };
      next.daily.lastDate = dateKey;
      next.daily.lastStars = stars;
      next.daily.streak = safeStreak;
      next.daily.bestStreak = Math.max(next.daily.bestStreak, safeStreak);
      // Keep the history tidy.
      const keys = Object.keys(next.daily.history).sort();
      while (keys.length > 60) {
        const drop = keys.shift();
        if (drop) delete next.daily.history[drop];
      }
    }
  } else if (!input.studio && LEVELS.some((l) => l.id === input.levelId)) {
    const prevStars = next.stars[input.levelId] ?? 0;
    const prevRecord = next.best[input.levelId];
    if (completed) {
      if (stars > prevStars) {
        next.stars[input.levelId] = stars;
        starsImproved = true;
      }
      if (!prevRecord || input.score > prevRecord.bestScore) {
        newBest = true;
        next.best[input.levelId] = {
          stars: Math.max(prevStars, stars),
          bestScore: input.score,
          bestTimeSec: prevRecord && prevRecord.bestScore >= input.score ? prevRecord.bestTimeSec : input.timeSec,
          hints: input.hints,
          errors: input.errors,
          completions: (prevRecord?.completions ?? 0) + 1,
          lastPlayedAt: now,
        };
      } else if (prevRecord) {
        prevRecord.completions += 1;
        prevRecord.lastPlayedAt = now;
      } else {
        // Completed with zero score (should not happen for starred modes, but stay safe).
        next.best[input.levelId] = {
          stars,
          bestScore: input.score,
          bestTimeSec: input.timeSec,
          hints: input.hints,
          errors: input.errors,
          completions: 1,
          lastPlayedAt: now,
        };
      }
      // Unlock the next level when this is the first completion.
      const idx = LEVELS.findIndex((l) => l.id === input.levelId);
      if (idx >= 0 && idx + 1 < LEVELS.length) {
        const nextLevel = LEVELS[idx + 1];
        const wasUnlocked = isLevelUnlocked(progress, nextLevel.id);
        const nowUnlocked = isLevelUnlocked(next, nextLevel.id);
        if (!wasUnlocked && nowUnlocked) unlockedLevelId = nextLevel.id;
      }
    }
  }

  // Union newly satisfied achievements and list what is new.
  const satisfied = evaluateAchievements(next);
  const newlyEarned = satisfied.filter((id) => !next.achievements.includes(id));
  next.achievements = [...new Set([...next.achievements, ...satisfied])];

  return {
    progress: next,
    newAchievements: newlyEarned.map((id) => ACHIEVEMENTS.find((a) => a.id === id)!).filter(Boolean),
    newBest,
    starsImproved,
    dailyRanked,
    unlockedLevelId,
  };
}

/** Mark that a Blueprint Studio design was saved (for the designer achievement). */
export function applyStudioSaved(progress: TrussProgress): RunResultOutcome {
  const next = cloneProgress(progress);
  next.stats.studioSaved += 1;
  const satisfied = evaluateAchievements(next);
  const newlyEarned = satisfied.filter((id) => !next.achievements.includes(id));
  next.achievements = [...new Set([...next.achievements, ...satisfied])];
  return {
    progress: next,
    newAchievements: newlyEarned.map((id) => ACHIEVEMENTS.find((a) => a.id === id)!).filter(Boolean),
    newBest: false,
    starsImproved: false,
    dailyRanked: false,
    unlockedLevelId: null,
  };
}

export function updateSettings(progress: TrussProgress, patch: Partial<TrussSettings>): TrussProgress {
  const next = cloneProgress(progress);
  next.settings = { ...next.settings, ...patch };
  return next;
}

/** Whether today's Daily Blueprint already has a ranked result. */
export function dailyDone(progress: Pick<TrussProgress, 'daily'>, dateKey: string): boolean {
  return Boolean(progress.daily.history[dateKey]);
}

/** Small helper for HUD text: "12 / 60 ★". */
export function starsSummary(progress: Pick<TrussProgress, 'stars'>): string {
  return `${totalStars(progress)} / ${LEVELS.length * 3} ★`;
}
