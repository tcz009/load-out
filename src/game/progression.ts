import { CAREER_LEVELS } from './levels/career';
import type { LevelDef, RunResult } from './types';
import type { SaveData } from './save';
import { VEHICLES } from './vehicles';
import { tetrisMilestoneStars } from './tetris-milestones';

export interface RankDef {
  index: number;
  name: string;
  minStars: number;
  blurb: string;
}

export const RANKS: RankDef[] = [
  { index: 0, name: 'Newbie', minStars: 0, blurb: 'Fresh hi-vis, full of beans, still learning which end of a flight case opens.' },
  { index: 1, name: 'Event Crew', minStars: 8, blurb: 'You know your flight case from your cable ramp. The kettle is on you.' },
  { index: 2, name: 'Experienced Crew', minStars: 28, blurb: 'Steady hands, sensible stacking and a sixth sense for a missing deck leg.' },
  { index: 3, name: 'Forklift Driver', minStars: 65, blurb: 'You see gaps other people do not. And you probably beep when reversing.' },
  { index: 4, name: 'Crew Chief', minStars: 115, blurb: 'The crew listens. The load is tight. The Gaffer is quietly impressed.' },
  { index: 5, name: 'Site Manager', minStars: 175, blurb: 'You own the clipboard now. Nothing gets on that truck without a plan.' },
  { index: 6, name: 'The Gaffer', minStars: 240, blurb: 'Top of the tree. You could load a festival with a spoon and a firm word.' },
];

export interface LiveryDef {
  id: string;
  name: string;
  description: string;
  primary: string;
  stripe: string;
  unlockStars: number;
}

export const LIVERIES: LiveryDef[] = [
  { id: 'lime', name: 'Lime Legend', description: 'The classic Cockney crew colours. Bright enough to find in a muddy field.', primary: '#c7ef3a', stripe: '#0b4ce2', unlockStars: 0 },
  { id: 'tangerine', name: 'Tangerine Dream', description: 'Sunset orange with a cream stripe. The festival field special.', primary: '#ff8a22', stripe: '#fff0bf', unlockStars: 12 },
  { id: 'grape', name: 'Grape Escape', description: 'Bold purple with a mint flash. For people who like their truck noticed.', primary: '#7a54ff', stripe: '#61f3c8', unlockStars: 35 },
  { id: 'sunshine', name: 'Sunshine Supreme', description: 'Golden yellow with a hot pink stripe. Naturally cheerful.', primary: '#ffd42e', stripe: '#ed4f8d', unlockStars: 70 },
  { id: 'ocean', name: 'Ocean Commotion', description: 'Bright sea blue with a yellow flash. Cool, calm and well loaded.', primary: '#1a9bff', stripe: '#ffe14a', unlockStars: 110 },
  { id: 'santa', name: 'Sleigh It Ain\u2019t So', description: 'Christmas red with a tree-green stripe. No tinsel on the tail lift.', primary: '#f4435c', stripe: '#56d46a', unlockStars: 160 },
];

export interface CrewKitDef {
  id: string;
  name: string;
  description: string;
  hiVis: string;
  trim: string;
  hat: string;
  unlockStars: number;
}

export const CREW_KITS: CrewKitDef[] = [
  { id: 'icon', name: 'The Gaffer Original', description: 'Orange vest, navy polo and the white hard hat from the LOAD OUT icon.', hiVis: '#fa730f', trim: '#d5dbe6', hat: '#f6eddd', unlockStars: 0 },
  { id: 'lime', name: 'Lime Legend', description: 'The Gaffer\u2019s ever-present day-glo jacket.', hiVis: '#d8ff37', trim: '#d9e3f0', hat: '#ffd52d', unlockStars: 0 },
  { id: 'orange', name: 'Sunset Supervisor', description: 'Tangerine hi-vis with a sunset-yellow hard hat.', hiVis: '#ff8a1e', trim: '#e1eaf4', hat: '#ffe35b', unlockStars: 20 },
  { id: 'pink', name: 'Pink Shift', description: 'For the Gaffer who is comfortable in his own high-vis.', hiVis: '#ff5fa2', trim: '#fff1cc', hat: '#ffd52d', unlockStars: 55 },
  { id: 'purple', name: 'Purple Reign', description: 'A deep purple jacket and a lime hard hat. Very regal for a Tuesday.', hiVis: '#7b55ff', trim: '#e9e1ff', hat: '#b9ff3f', unlockStars: 100 },
  { id: 'gold', name: 'Golden Gaffer', description: 'Reserved for the top of the tree. It is very shiny and he knows it.', hiVis: '#ffc533', trim: '#fff8d8', hat: '#fff2a8', unlockStars: 180 },
];

export function totalStars(save: SaveData): number {
  let total = 0;
  for (const value of Object.values(save.stars)) total += value;
  return total;
}

export function currentRank(save: SaveData): RankDef {
  const stars = totalStars(save);
  let current = RANKS[0];
  for (const rank of RANKS) if (stars >= rank.minStars) current = rank;
  return current;
}

export function nextRank(save: SaveData): RankDef | null {
  const stars = totalStars(save);
  return RANKS.find((rank) => rank.minStars > stars) ?? null;
}

export function completedLevelCount(save: SaveData): number {
  return CAREER_LEVELS.filter((level) => (save.stars[level.id] ?? 0) > 0).length;
}

/** First level number that is not yet completed, capped to the last level. */
export function unlockedLevelNumber(save: SaveData): number {
  for (const level of CAREER_LEVELS) {
    if ((save.stars[level.id] ?? 0) === 0) return level.number;
  }
  return CAREER_LEVELS.length;
}

export function isLevelUnlocked(save: SaveData, level: LevelDef): boolean {
  return level.number <= unlockedLevelNumber(save) || (save.stars[level.id] ?? 0) > 0;
}

export function isVehicleUnlocked(save: SaveData, unlockLevel: number): boolean {
  return unlockLevel <= unlockedLevelNumber(save);
}

export function unlockedVehicles(save: SaveData) {
  return VEHICLES.filter((vehicle) => isVehicleUnlocked(save, vehicle.unlockLevel));
}

export function unlockedLiveries(save: SaveData): LiveryDef[] {
  const stars = totalStars(save);
  return LIVERIES.filter((livery) => livery.unlockStars <= stars);
}

export function unlockedCrewKits(save: SaveData): CrewKitDef[] {
  const stars = totalStars(save);
  return CREW_KITS.filter((kit) => kit.unlockStars <= stars);
}

export function activeLivery(save: SaveData): LiveryDef {
  const unlocked = unlockedLiveries(save);
  return unlocked.find((livery) => livery.id === save.settings.selectedLivery) ?? LIVERIES[0];
}

export function activeCrewKit(save: SaveData): CrewKitDef {
  const unlocked = unlockedCrewKits(save);
  return unlocked.find((kit) => kit.id === save.settings.selectedCrewKit) ?? CREW_KITS[0];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  test: (save: SaveData, context: AchievementContext) => boolean;
}

export interface AchievementContext {
  result?: RunResult;
  level?: LevelDef;
  festivalClear?: boolean;
  tetrisItemsPlaced?: number;
}

function countStarsAtLeast(save: SaveData, count: number): number {
  return Object.values(save.stars).filter((stars) => stars >= count).length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_shift', name: 'Lovely Jubbly', description: 'Complete your first job.', icon: '★', test: (save) => save.stats.jobsCompleted >= 1 },
  { id: 'three_star', name: 'Three Star Legend', description: 'Earn three stars on 10 jobs.', icon: '★★★', test: (save) => countStarsAtLeast(save, 3) >= 10 },
  { id: 'balanced', name: 'Balanced Brew', description: 'Finish a load with a balance score of 90 or more.', icon: '⚖', test: (_save, context) => (context.result?.balance ?? 0) >= 90 },
  { id: 'no_hints', name: 'No Clues, No Problem', description: 'Complete a job without using a single hint.', icon: '✓', test: (_save, context) => Boolean(context.result) && context.result!.hints === 0 },
  { id: 'get_out', name: 'Beat The Clock', description: 'Complete a Get Out shift.', icon: '⏱', test: (save) => (save.modes.getout ?? 0) > 0 },
  { id: 'tea_break', name: 'Tea Break Legend', description: 'Complete a Tea Break puzzle.', icon: '☕', test: (save) => (save.modes.tea ?? 0) > 0 },
  { id: 'perfect_target', name: 'Perfectly Packed', description: 'Hit the Perfect Load utilisation target.', icon: '◆', test: (_save, context) => Boolean(context.result?.mode === 'perfect' && context.level?.perfectTarget !== undefined && context.result.volumePct >= context.level.perfectTarget) },
  { id: 'perfect_load', name: 'Tetris With Trucks', description: 'Complete any Perfect Load shift.', icon: '◆', test: (save) => (save.modes.perfect ?? 0) > 0 },
  { id: 'daily_regular', name: 'Daily Crew', description: 'Complete a Daily Shift.', icon: '☀', test: (save) => (save.modes.daily ?? 0) > 0 },
  { id: 'nightmare_finisher', name: 'Sweet Dreams', description: 'Complete a Nightmare Shift.', icon: '☾', test: (save) => (save.modes.nightmare ?? 0) > 0 },
  { id: 'tetris_ten', name: 'Ten Out Of Ten', description: 'Load 10 items in one Truck Tetris run.', icon: '▦', test: (save) => save.stats.tetrisItemsBest >= 10 },
  { id: 'festival_chaos', name: 'Three-Truck Tango', description: 'Clear a Festival Chaos run.', icon: '♫', test: (_save, context) => Boolean(context.festivalClear) },
  { id: 'night_owl', name: 'Night Owl', description: 'Complete a job in London Night Shift.', icon: '☾', test: (_save, context) => context.level?.location === 'night_shift' },
  { id: 'mileage', name: 'Mileage Master', description: 'Load 250 items across your career.', icon: '▤', test: (save) => save.stats.itemsLoaded >= 250 },
  { id: 'star_collector', name: 'Star Collector', description: 'Earn 100 stars.', icon: '★', test: (save) => totalStars(save) >= 100 },
  { id: 'century', name: 'Century Shift', description: 'Complete all 100 career jobs.', icon: '100', test: (save) => Object.keys(save.stars).filter((key) => /^L\d{3}$/.test(key) && (save.stars[key] ?? 0) > 0).length >= 100 },
  { id: 'livery_lover', name: 'Livery Lover', description: 'Unlock four truck liveries.', icon: '▣', test: (save) => unlockedLiveries(save).length >= 4 },
  { id: 'crew_chief', name: 'Crew Chief', description: 'Reach the Crew Chief rank.', icon: '♜', test: (save) => currentRank(save).index >= 4 },
  { id: 'the_gaffer', name: 'The Gaffer', description: 'Reach the top rank: The Gaffer.', icon: '♛', test: (save) => currentRank(save).index >= 6 },
];

export function unlockedAchievementCount(save: SaveData): number {
  return ACHIEVEMENTS.filter((achievement) => save.achievements[achievement.id] !== undefined).length;
}

export interface RecordOutcome {
  previousStars: number;
  newStars: number;
  improvedStars: boolean;
  newAchievements: AchievementDef[];
  rankUp: RankDef | null;
}

function previousDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function evaluateAchievements(save: SaveData, context: AchievementContext, excludedIds?: Set<string>): AchievementDef[] {
  const unlocked: AchievementDef[] = [];
  const now = Date.now();
  for (const achievement of ACHIEVEMENTS) {
    if (excludedIds?.has(achievement.id)) continue;
    if (save.achievements[achievement.id] !== undefined) continue;
    if (!achievement.test(save, context)) continue;
    save.achievements[achievement.id] = now;
    unlocked.push(achievement);
  }
  return unlocked;
}

function commitAchievements(save: SaveData, context: AchievementContext, previous: SaveData): AchievementDef[] {
  const previouslyUnlocked = new Set(Object.keys(previous.achievements));
  return evaluateAchievements(save, context, previouslyUnlocked);
}

export function recordRun(save: SaveData, result: RunResult, level: LevelDef, now = Date.now()): RecordOutcome {
  const before = structuredClone(save);
  const previousStars = result.mode === 'daily' && result.dateKey ? (save.daily[result.dateKey]?.stars ?? 0) : (save.stars[level.id] ?? 0);
  const newStars = Math.max(previousStars, Math.min(3, result.stars));
  const improvedStars = newStars > previousStars;
  save.stars[level.id] = newStars;

  const record = save.records[level.id] ?? {
    bestStars: 0,
    bestScore: 0,
    bestTimeSec: null,
    plays: 0,
    lastPlayedAt: 0,
  };
  record.bestStars = Math.max(record.bestStars, newStars);
  record.bestScore = Math.max(record.bestScore, result.score);
  record.bestTimeSec =
    record.bestTimeSec === null ? result.timeSec : Math.min(record.bestTimeSec, result.timeSec);
  record.plays += 1;
  record.lastPlayedAt = now;
  record.lastMode = result.mode;
  save.records[level.id] = record;

  save.modes[result.mode] = (save.modes[result.mode] ?? 0) + 1;
  save.stats.jobsCompleted += 1;
  save.stats.itemsLoaded += level.manifest.reduce((sum, entry) => sum + entry.count, 0);
  save.stats.totalTimeSec = Math.round((save.stats.totalTimeSec + result.timeSec) * 10) / 10;

  if (result.mode === 'daily' && result.dateKey) {
    const existing = save.daily[result.dateKey];
    if (!existing || result.stars > existing.stars || result.score > existing.score) {
      save.daily[result.dateKey] = {
        stars: Math.max(existing?.stars ?? 0, result.stars),
        score: Math.max(existing?.score ?? 0, result.score),
        completedAt: existing?.completedAt ?? now,
      };
    }
    if (save.stats.lastDailyDate !== result.dateKey) {
      const yesterday = previousDateKey(result.dateKey);
      save.stats.dailyStreak = save.stats.lastDailyDate === yesterday ? save.stats.dailyStreak + 1 : 1;
      save.stats.lastDailyDate = result.dateKey;
    }
  }

  const rankBefore = currentRank(before).index;
  const newAchievements = commitAchievements(save, { result, level }, before);
  const afterRank = currentRank(save);
  return {
    previousStars,
    newStars,
    improvedStars,
    newAchievements,
    rankUp: afterRank.index > rankBefore ? afterRank : null,
  };
}

export function recordTetrisRun(save: SaveData, score: number, itemsPlaced: number, now = Date.now()): RecordOutcome {
  const before = structuredClone(save);
  const previousStars = Math.max(save.stars.TETRIS??0,tetrisMilestoneStars(save.stats.tetrisItemsBest));
  const newStars=Math.max(previousStars,tetrisMilestoneStars(itemsPlaced));save.stars.TETRIS=newStars;
  save.modes.tetris = (save.modes.tetris ?? 0) + 1;
  save.stats.tetrisBest = Math.max(save.stats.tetrisBest, Math.floor(score));
  save.stats.tetrisItemsBest = Math.max(save.stats.tetrisItemsBest, Math.floor(itemsPlaced));
  save.stats.itemsLoaded += itemsPlaced;
  save.stats.jobsCompleted += itemsPlaced >= 3 ? 1 : 0;
  void now;
  const rankBefore = currentRank(before).index;
  const newAchievements = commitAchievements(save, { tetrisItemsPlaced: itemsPlaced }, before);
  const afterRank = currentRank(save);
  return {
    previousStars,
    newStars,
    improvedStars: newStars>previousStars,
    newAchievements,
    rankUp: afterRank.index > rankBefore ? afterRank : null,
  };
}

export function recordFestivalClear(save: SaveData, scenarioId: string, now = Date.now()): AchievementDef[] {
  const before = structuredClone(save);
  save.festivalClears[scenarioId] = (save.festivalClears[scenarioId] ?? 0) + 1;
  const unlocked = commitAchievements(save, { festivalClear: true }, before);
  void now;
  return unlocked;
}

export function totalAchievementCount(): number {
  return ACHIEVEMENTS.length;
}
