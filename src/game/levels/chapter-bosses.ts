import type { LevelDef } from '../types';

type BossTwist = 'surprise' | 'tight_balance' | 'fragile_run';

export interface ChapterBossSpec {
  level: number;
  twist: BossTwist;
  /** Used only with the surprise twist; must exist in the stored manifest. */
  surpriseType?: string;
  revealAtFraction?: number;
  /** Balance the generator must reach in the stored solution. Weight never stops a truck leaving. */
  balanceMin?: number;
}

/**
 * The last job of each chapter is an authored boss job. Its twist is applied by
 * applyChapterBosses so the generator and the checked-in career ladder use the
 * same recipe without hand-editing generated data.
 */
export const CHAPTER_BOSS_SPECS: readonly ChapterBossSpec[] = [
  { level: 10, twist: 'surprise', surpriseType: 'subwoofer', revealAtFraction: 0.45 },
  { level: 20, twist: 'surprise', surpriseType: 'steeldeck_8x2', revealAtFraction: 0.4 },
  { level: 30, twist: 'tight_balance', balanceMin: 65 },
  { level: 40, twist: 'surprise', surpriseType: 'subwoofer', revealAtFraction: 0.45 },
  { level: 50, twist: 'fragile_run' },
  { level: 60, twist: 'tight_balance', balanceMin: 65 },
  { level: 70, twist: 'surprise', surpriseType: 'equipment_crate', revealAtFraction: 0.5 },
  { level: 80, twist: 'fragile_run' },
  { level: 90, twist: 'tight_balance', balanceMin: 65 },
  { level: 100, twist: 'surprise', surpriseType: 'lighting_case', revealAtFraction: 0.55 },
];

export function chapterBossSpec(level: LevelDef): ChapterBossSpec | undefined {
  if (!level.id.startsWith('L') || level.number % 10 !== 0) return undefined;
  return CHAPTER_BOSS_SPECS.find((spec) => spec.level === level.number);
}

/** True for the ten chapter-ending Career jobs (L010, L020 … L100). */
export function isChapterBoss(level: LevelDef): boolean {
  return Boolean(chapterBossSpec(level));
}

/**
 * The balance a load needs for its second star: only the tight-balance jobs ask for one, as their
 * twist. Everywhere else weight never costs a star. GUESS: 70 is chosen for play, not from site.
 */
export function starBalanceTarget(level: LevelDef): number | null {
  return level.twist === 'tight_balance' ? 70 : null;
}

export function applyChapterBosses(levels: readonly LevelDef[]): LevelDef[] {
  return levels.map((level) => {
    const spec = chapterBossSpec(level);
    if (!spec) return level;
    const next: LevelDef = { ...level, twist: spec.twist };
    if (spec.twist === 'tight_balance' && spec.balanceMin !== undefined) {
      next.balanceMin = Math.max(level.balanceMin, spec.balanceMin);
    }
    if (spec.twist === 'surprise' && spec.surpriseType) {
      next.surprise = {
        typeId: spec.surpriseType,
        revealAtFraction: spec.revealAtFraction ?? 0.5,
      };
    }
    return next;
  });
}
