import { describe, expect, it } from 'vitest';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { LevelSession } from '../src/game/session';
import { TetrisSession } from '../src/game/tetris';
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
    expect(session.result?.stackSense).toBeGreaterThanOrEqual(0);
    expect(session.result?.stackSense).toBeLessThanOrEqual(100);
    expect(session.result?.tidyBonus).toBe(Math.round((session.result?.stackSense ?? 0) * 1.2));
  });

  it('auto-assists a deck flat and Flip cycles upside down then on edge', () => {
    const session = new LevelSession({ mode: 'career', level: CAREER_LEVELS[0] });
    expect(session.selectType('steeldeck_4x2')).toBe(true);
    expect(session.selected?.up).toBe(1);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(3);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(0);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(1);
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

  it('Flip cycles a loose floor wheeled case through side, wheels-down and wheels-up poses', () => {
    const level = CAREER_LEVELS.find((candidate) => candidate.manifest.some((entry) => entry.typeId === 'flight_wheeled'));
    expect(level).toBeDefined();
    const session = new LevelSession({ mode: 'career', level: level! });
    expect(session.selectType('flight_wheeled')).toBe(true);
    expect(session.selected?.up).toBe(0);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(1);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(3);
    expect(session.tipSelected()).toBe(true);
    expect(session.selected?.up).toBe(0);
  });

  it('cancelSelection clears a fresh preview without changing placed kit or moves', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(playPiece(session, level.solution[0], 1_000_000)).toBe(true);
    expect(session.selectType(level.solution[0].typeId)).toBe(true);
    expect(session.selected).not.toBeNull();
    expect(session.cancelSelection()).toBe(true);
    expect(session.selected).toBeNull();
    expect(session.state.pieces).toHaveLength(1);
    expect(session.moves).toBe(1);
    expect(session.canUndo()).toBe(true);
  });

  it('cancelSelection after pickup restores the piece and its previous undo state', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    expect(playPiece(session, level.solution[0], 1_000_000)).toBe(true);
    const before = structuredClone(session.state.pieces);
    const uid = before[0].uid;

    expect(session.pickup(uid)).toBe(true);
    expect(session.state.pieces).toHaveLength(0);
    expect(session.selected?.typeId).toBe(level.solution[0].typeId);

    expect(session.cancelSelection()).toBe(true);
    expect(session.state.pieces).toEqual(before);
    expect(session.selected).toBeNull();
    expect(session.moves).toBe(1);
    expect(session.historyLength()).toBe(1);
  });

  it('cancelSelection is a no-op when nothing is selected', () => {
    const session = new LevelSession({ mode: 'career', level: CAREER_LEVELS[0] });
    expect(session.cancelSelection()).toBe(false);
  });

  it('refuses to pick up a supporting item that is holding up another piece', () => {
    const level = CAREER_LEVELS[2];
    const session = new LevelSession({ mode: 'career', level });
    for (const item of level.solution.slice(0, 2)) {
      expect(playPiece(session, item, 1_000_000)).toBe(true);
    }
    expect(session.state.supportValid()).toBe(true);
    const bottomUid = session.state.pieces[0].uid;
    const topUid = session.state.pieces[1].uid;
    expect(session.pickup(bottomUid)).toBe(false);
    expect(session.state.pieces.map((item) => item.uid)).toEqual([bottomUid, topUid]);
    expect(session.selected).toBeNull();
    expect(session.state.supportValid()).toBe(true);
    expect(session.undo()).toBe(true);
    expect(session.state.pieces).toHaveLength(1);
  });

  it('Tetris pickup reverses the score and item count for a piece that is put back', () => {
    const session = new TetrisSession({ vehicleId: 'transit', locationId: 'warehouse', unlockLevel: 6, seed: 'pickup-regression' }, 1_000);
    expect(session.useHint()).toBe(true);
    const first = session.placeSelected(1_000);
    expect(first.ok).toBe(true);
    expect(session.itemsPlaced).toBe(1);
    const earned = session.score;
    const uid = session.state.pieces[0].uid;
    expect(session.pickup(uid)).toBe(true);
    expect(session.itemsPlaced).toBe(0);
    expect(session.score).toBe(0);
    expect(session.placeSelected(1_000).ok).toBe(true);
    expect(session.itemsPlaced).toBe(1);
    expect(session.score).toBe(earned);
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

  it('nudges the next kit type without selecting a solution placement', () => {
    const level = CAREER_LEVELS[0];
    const session = new LevelSession({ mode: 'career', level });
    const nudge = session.nudge();
    expect(nudge?.typeId).toBe(level.manifest[0].typeId);
    expect(nudge?.message).toContain('Deck');
    expect(session.selected).toBeNull();
    expect(session.getGhost()).toBeNull();
    expect(session.hints).toBe(0);
  });

  it('caps a hint-assisted three-star pace at two stars', () => {
    const level = CAREER_LEVELS[0];
    const start = 1_000_000;
    const session = new LevelSession({ mode: 'career', level }, start);
    for (let step = 0; !session.requiredComplete(); step += 1) {
      expect(session.useHint()).toBe(true);
      expect(session.placeSelected(start + step * 100 + 100).ok).toBe(true);
      expect(step).toBeLessThan(30);
    }
    expect(session.hints).toBeGreaterThan(0);
    expect(session.sendCheck(start + 5_000).ok).toBe(true);
    const completed = session.secureAndComplete(start + 5_000);
    expect(completed?.hints).toBeGreaterThan(0);
    expect(completed?.stars).toBe(2);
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
