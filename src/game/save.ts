import { tetrisMilestoneStars } from './tetris-milestones';
import { DEFAULT_AUDIO_PREFERENCES, isBanterFrequency, type AudioPreferences, type BanterFrequency } from './audio-preferences';

export type { BanterFrequency } from './audio-preferences';
export type QualitySetting = 'auto' | 'high' | 'medium' | 'low';

export interface Settings extends AudioPreferences {
  haptics: boolean;
  quality: QualitySetting;
  reducedMotion: boolean;
  selectedLivery: string;
  selectedCrewKit: string;
}

export interface LevelRecord {
  bestStars: number;
  bestScore: number;
  bestTimeSec: number | null;
  plays: number;
  lastPlayedAt: number;
  lastMode?: string;
}

export interface DailyRecord {
  stars: number;
  score: number;
  completedAt: number;
}

export interface SaveStats {
  jobsCompleted: number;
  itemsLoaded: number;
  totalTimeSec: number;
  tetrisBest: number;
  tetrisItemsBest: number;
  dailyStreak: number;
  lastDailyDate?: string;
}

export interface SaveData {
  version: 1;
  stars: Record<string, number>;
  records: Record<string, LevelRecord>;
  daily: Record<string, DailyRecord>;
  achievements: Record<string, number>;
  settings: Settings;
  stats: SaveStats;
  modes: Record<string, number>;
  festivalClears: Record<string, number>;
}

export const SAVE_KEY = 'loadout.save.v1';
export const SAVE_BACKUP_KEY = 'loadout.save.v1.corrupt-backup';

export function defaultSettings(): Settings {
  return {
    ...DEFAULT_AUDIO_PREFERENCES,
    haptics: true,
    quality: 'auto',
    reducedMotion: false,
    selectedLivery: 'lime',
    selectedCrewKit: 'icon',
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    stars: {},
    records: {},
    daily: {},
    achievements: {},
    settings: defaultSettings(),
    stats: {
      jobsCompleted: 0,
      itemsLoaded: 0,
      totalTimeSec: 0,
      tetrisBest: 0,
      tetrisItemsBest: 0,
      dailyStreak: 0,
    },
    modes: {},
    festivalClears: {},
  };
}

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Make a save safe to load even if a field was hand-edited, old or partially written. */
export function normaliseSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!isRecord(raw)) return base;

  const rawSettings = isRecord(raw.settings) ? raw.settings : {};
  const quality =
    rawSettings.quality === 'high' || rawSettings.quality === 'medium' || rawSettings.quality === 'low' || rawSettings.quality === 'auto'
      ? rawSettings.quality
      : base.settings.quality;
  const settings: Settings = {
    ...DEFAULT_AUDIO_PREFERENCES,
    masterVolume: clamp01(rawSettings.masterVolume, base.settings.masterVolume),
    musicVolume: clamp01(rawSettings.musicVolume, base.settings.musicVolume),
    sfxVolume: clamp01(rawSettings.sfxVolume, base.settings.sfxVolume),
    ambienceVolume: clamp01(rawSettings.ambienceVolume, base.settings.ambienceVolume),
    voiceVolume: clamp01(rawSettings.voiceVolume, base.settings.voiceVolume),
    voiceEnabled: typeof rawSettings.voiceEnabled === 'boolean' ? rawSettings.voiceEnabled : base.settings.voiceEnabled,
    familyFriendly: typeof rawSettings.familyFriendly === 'boolean' ? rawSettings.familyFriendly : base.settings.familyFriendly,
    banterFrequency: isBanterFrequency(rawSettings.banterFrequency) ? rawSettings.banterFrequency : base.settings.banterFrequency,
    subtitles: typeof rawSettings.subtitles === 'boolean' ? rawSettings.subtitles : base.settings.subtitles,
    muteAll: typeof rawSettings.muteAll === 'boolean' ? rawSettings.muteAll : base.settings.muteAll,
    haptics: typeof rawSettings.haptics === 'boolean' ? rawSettings.haptics : base.settings.haptics,
    quality,
    reducedMotion: typeof rawSettings.reducedMotion === 'boolean' ? rawSettings.reducedMotion : base.settings.reducedMotion,
    selectedLivery: typeof rawSettings.selectedLivery === 'string' ? rawSettings.selectedLivery : base.settings.selectedLivery,
    selectedCrewKit: typeof rawSettings.selectedCrewKit === 'string' ? rawSettings.selectedCrewKit : base.settings.selectedCrewKit,
  };

  const stars: Record<string, number> = {};
  if (isRecord(raw.stars)) {
    for (const [key, value] of Object.entries(raw.stars)) {
      if (/^[A-Za-z0-9-]{1,32}$/.test(key) && typeof value === 'number') {
        stars[key] = Math.max(0, Math.min(3, Math.floor(value)));
      }
    }
  }

  const records: Record<string, LevelRecord> = {};
  if (isRecord(raw.records)) {
    for (const [key, value] of Object.entries(raw.records)) {
      if (!/^[A-Za-z0-9-]{1,32}$/.test(key) || !isRecord(value)) continue;
      records[key] = {
        bestStars: Math.max(0, Math.min(3, Math.floor(numberOr(value.bestStars, 0)))),
        bestScore: Math.max(0, Math.floor(numberOr(value.bestScore, 0))),
        bestTimeSec: typeof value.bestTimeSec === 'number' && Number.isFinite(value.bestTimeSec) ? value.bestTimeSec : null,
        plays: Math.max(0, Math.floor(numberOr(value.plays, 0))),
        lastPlayedAt: Math.max(0, numberOr(value.lastPlayedAt, 0)),
        lastMode: typeof value.lastMode === 'string' ? value.lastMode : undefined,
      };
    }
  }

  const daily: Record<string, DailyRecord> = {};
  if (isRecord(raw.daily)) {
    for (const [key, value] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isRecord(value)) continue;
      daily[key] = {
        stars: Math.max(0, Math.min(3, Math.floor(numberOr(value.stars, 0)))),
        score: Math.max(0, Math.floor(numberOr(value.score, 0))),
        completedAt: Math.max(0, numberOr(value.completedAt, 0)),
      };
    }
  }

  const achievements: Record<string, number> = {};
  if (isRecord(raw.achievements)) {
    for (const [key, value] of Object.entries(raw.achievements)) {
      if (typeof value === 'number' && Number.isFinite(value)) achievements[key] = value;
    }
  }

  const modes: Record<string, number> = {};
  if (isRecord(raw.modes)) {
    for (const [key, value] of Object.entries(raw.modes)) {
      if (typeof value === 'number' && Number.isFinite(value)) modes[key] = Math.max(0, Math.floor(value));
    }
  }
  const festivalClears: Record<string, number> = {};
  if (isRecord(raw.festivalClears)) {
    for (const [key, value] of Object.entries(raw.festivalClears)) {
      if (typeof value === 'number' && Number.isFinite(value)) festivalClears[key] = Math.max(0, Math.floor(value));
    }
  }

  const rawStats = isRecord(raw.stats) ? raw.stats : {};
  const stats: SaveStats = {
    jobsCompleted: Math.max(0, Math.floor(numberOr(rawStats.jobsCompleted, 0))),
    itemsLoaded: Math.max(0, Math.floor(numberOr(rawStats.itemsLoaded, 0))),
    totalTimeSec: Math.max(0, numberOr(rawStats.totalTimeSec, 0)),
    tetrisBest: Math.max(0, Math.floor(numberOr(rawStats.tetrisBest, 0))),
    tetrisItemsBest: Math.max(0, Math.floor(numberOr(rawStats.tetrisItemsBest, 0))),
    dailyStreak: Math.max(0, Math.floor(numberOr(rawStats.dailyStreak, 0))),
    lastDailyDate: typeof rawStats.lastDailyDate === 'string' ? rawStats.lastDailyDate : undefined,
  };

  // Existing pre-milestone saves already record the best loaded item count.
  // Grant the same best-run entitlement once, without resetting prior stars.
  const tetrisStars=tetrisMilestoneStars(stats.tetrisItemsBest);
  if(tetrisStars>0||stars.TETRIS!==undefined)stars.TETRIS=Math.max(stars.TETRIS??0,tetrisStars);
  return { version: 1, stars, records, daily, achievements, settings, stats, modes, festivalClears };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function browserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function readSave(storage: StorageLike | null = browserStorage()): SaveData {
  if (!storage) return createDefaultSave();
  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    return normaliseSave(JSON.parse(raw));
  } catch {
    if (raw) {
      try {
        storage.setItem(SAVE_BACKUP_KEY, raw);
      } catch {
        // A quotas or disabled-storage failure must not stop the game booting.
      }
    }
    return createDefaultSave();
  }
}

export function writeSave(save: SaveData, storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function resetSave(storage: StorageLike | null = browserStorage()): SaveData {
  if (storage) {
    try {
      storage.removeItem(SAVE_KEY);
    } catch {
      // ignore: the in-memory reset still applies
    }
  }
  return createDefaultSave();
}
