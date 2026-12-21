import { describe, expect, it } from 'vitest';
import { equipmentDef } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { CHAPTER_BOSS_SPECS, isChapterBoss, starBalanceTarget } from '../src/game/levels/chapter-bosses';
import { LevelSession } from '../src/game/session';
import type { SolutionPiece } from '../src/game/types';

const bossNumbers = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

function placeClean(session: LevelSession, piece: SolutionPiece, now: number): boolean {
  if (!session.selectType(piece.typeId)) return false;
  session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
  return session.placeSelected(now).ok;
}

describe('chapter boss jobs', () => {
  it('marks exactly the last job of every chapter as a boss', () => {
    const bosses = CAREER_LEVELS.filter(isChapterBoss);
    expect(bosses.map((level) => level.number)).toEqual(bossNumbers);
    expect(CHAPTER_BOSS_SPECS.map((spec) => spec.level)).toEqual(bossNumbers);
    expect(bosses.every((level) => Boolean(level.twist))).toBe(true);
  });

  it('keeps every boss beatable by hints, with the assisted two-star cap', () => {
    for (const level of CAREER_LEVELS.filter(isChapterBoss)) {
      const start = 1_000_000;
      const session = new LevelSession({ mode: 'career', level }, start);
      let step = 0;
      while (session.status === 'playing' && !session.requiredComplete()) {
        expect(session.useHint(), `${level.id}: hint ${step}`).toBe(true);
        const result = session.placeSelected(start + step * 50 + 50);
        expect(result.ok, `${level.id}: place ${step}: ${result.reason}`).toBe(true);
        step += 1;
        expect(step, `${level.id}: step guard`).toBeLessThan(160);
      }
      expect(session.sendCheck(start + step * 50 + 100).ok, level.id).toBe(true);
      const completed = session.secureAndComplete(start + step * 50 + 100);
      const assistedStars = session.metrics().balance >= starBalanceTarget(level) ? 2 : 1;
      expect(completed?.stars, `${level.id}: assisted star cap`).toBe(assistedStars);
    }
  });

  it('makes tight-balance jobs ask for a 90+ balance and fragile runs carry fragile kit', () => {
    for (const level of CAREER_LEVELS.filter(isChapterBoss)) {
      if (level.twist === 'tight_balance') {
        expect(starBalanceTarget(level), level.id).toBe(90);
        expect(level.balanceMin, level.id).toBeGreaterThanOrEqual(65);
      }
      if (level.twist === 'fragile_run') {
        expect(level.manifest.some((entry) => equipmentDef(entry.typeId).fragile), level.id).toBe(true);
      }
      if (level.twist === 'surprise') {
        expect(level.surprise, level.id).toBeDefined();
        expect(level.manifest.some((entry) => entry.typeId === level.surprise!.typeId), level.id).toBe(true);
        expect(level.surprise!.revealAtFraction, level.id).toBeGreaterThanOrEqual(0.3);
        expect(level.surprise!.revealAtFraction, level.id).toBeLessThanOrEqual(0.7);
      }
    }
    expect(starBalanceTarget(CAREER_LEVELS[0])).toBe(80);
  });

  it('applies the 90+ star target to tight-balance levels', () => {
    // L040's stored solution balances at 87: a clean sub-par run would reach the
    // two-star tier normally, but the 90+ tight-balance target keeps it at one.
    const level = { ...CAREER_LEVELS[39], twist: 'tight_balance' as const };
    const session = new LevelSession({ mode: 'career', level }, 1_000);
    for (let index = 0; index < level.solution.length; index += 1) {
      expect(placeClean(session, level.solution[index], 2_000 + index * 100)).toBe(true);
    }
    const result = session.secureAndComplete(3_000);
    expect(session.metrics().balance).toBeGreaterThanOrEqual(80);
    expect(session.metrics().balance).toBeLessThan(90);
    expect(result?.stars).toBe(1);
  });
});
