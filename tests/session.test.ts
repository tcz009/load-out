import { describe, expect, it } from 'vitest';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { LevelSession } from '../src/game/session';
import type { SolutionPiece } from '../src/game/types';

function playPiece(session: LevelSession, piece: SolutionPiece, now: number): boolean {
  if (!session.selectType(piece.typeId)) return false;
  session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
  const result = session.placeSelected(now);
  return result.ok;
}

function solveSession(session: LevelSession, levelNumber: number, now = 1_000_000): void {
  const level = CAREER_LEVELS[levelNumber - 1];
  for (const piece of level.solution) {
    expect(playPiece(session, piece, now)).toBe(true);
  }
}

describe('LevelSession', () => {
  it('can load a complete level with the live rules and award three stars', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(session.status).toBe('playing');
    expect(session.requiredComplete()).toBe(false);
    solveSession(session, 1);
    expect(session.requiredComplete()).toBe(true);
    expect(session.sendCheck().ok).toBe(true);
    expect(session.state.metrics().valid).toBe(true);
    const result = session.secureAndComplete(1_000_000);
    expect(result).not.toBeNull();
    expect(result!.stars).toBe(3);
    expect(session.status).toBe('complete');
    expect(session.result?.secured).toBe(true);
    expect(session.result?.score).toBeGreaterThan(0);
  });

  it('undo restores pieces and move count after a placement', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(playPiece(session, level.solution[0], 1_000_000)).toBe(true);
    expect(session.state.pieces).toHaveLength(1);
    expect(session.moves).toBe(1);
    expect(session.canUndo()).toBe(true);
    expect(session.undo()).toBe(true);
    expect(session.state.pieces).toHaveLength(0);
    expect(session.moves).toBe(0);
  });

  it('pickup returns a piece to the manifest selection and leaves it unmoved until replaced', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(playPiece(session, level.solution[0], 1_000_000)).toBe(true);
    const uid = session.state.pieces[0].uid;
    expect(session.pickup(uid)).toBe(true);
    expect(session.state.pieces).toHaveLength(0);
    expect(session.selected?.typeId).toBe(level.solution[0].typeId);
    expect(session.getGhost()?.ok).toBe(true);
    expect(session.undo()).toBe(true);
    expect(session.state.pieces).toHaveLength(1);
  });

  it('flags a load as not ready when missing items and refuses to send', () => {
    const session = new LevelSession({ mode: 'career', level: CAREER_LEVELS[0] });
    expect(session.sendCheck().ok).toBe(false);
    expect(session.sendCheck().reason).toMatch(/Still 6 items/);
    expect(session.secureAndComplete()).toBeNull();
    expect(session.status).toBe('playing');
  });

  it('passes the Get Out countdown and fails at zero', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'getout', level, timeLimitSec: level.timeLimit });
    expect(session.getTimeLeftSec()).toBeGreaterThan(0);
    session.debugSetElapsed(level.timeLimit + 1);
    expect(session.update()).toBe(true);
    expect(session.status).toBe('failed');
    expect(session.timedOut).toBe(true);
    expect(session.sendCheck().ok).toBe(false);
  });

  it('pause freezes the clock and resume lets it run again', () => {
    const session = new LevelSession({ mode: 'career', level: CAREER_LEVELS[0] }, 1000);
    session.pause(2000);
    expect(session.getElapsedSec(5000)).toBeCloseTo(1, 5);
    session.resume(6000);
    expect(session.getElapsedSec(7000)).toBeCloseTo(2, 5);
  });

  it('hints pick a legal placement without modifying the load sheet', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(session.useHint()).toBe(true);
    expect(session.hints).toBe(1);
    expect(session.getGhost()?.ok).toBe(true);
    expect(session.state.pieces).toHaveLength(0);
  });

  it('hides a surprise item until the manifest reaches the reveal point', () => {
    const base = CAREER_LEVELS[10];
    const surpriseType = base.solution[0].typeId;
    const level = { ...base, id: 'TEST-SURPRISE', surprise: { typeId: surpriseType, revealAtFraction: 0.5 } };
    const session = new LevelSession({ mode: 'nightmare', level });
    const before = session.manifestRows().reduce((sum, row) => sum + row.hidden, 0);
    expect(before).toBeGreaterThan(0);
    let guard = 0;
    while (session.status === 'playing' && !session.surpriseVisible && guard < 40) {
      guard += 1;
      if (!session.useHint()) break;
      session.placeSelected(1_000_000);
    }
    expect(session.surpriseVisible).toBe(true);
    expect(session.takeRevealedEvent()).toBe(surpriseType);
    expect(session.manifestRows().reduce((sum, row) => sum + row.hidden, 0)).toBe(0);
  });
});
