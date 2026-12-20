import { describe, expect, it } from 'vitest';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { LevelSession } from '../src/game/session';
import { readShift, SHIFT_SAVE_KEY, writeShift } from '../src/game/shift-storage';

describe('level checkpoints', () => {
  const opts = { level: CAREER_LEVELS[0], mode: 'getout' as const, timeLimitSec: 90 };
  it('resumes a held piece and keeps its original placement and timer while closed', () => {
    const start = Date.now();
    const shift = new LevelSession(opts, start);
    expect(shift.useHint()).toBe(true);
    expect(shift.placeSelected(start + 250).ok).toBe(true);
    const [first] = shift.state.pieces;
    expect(shift.pickup(first.uid)).toBe(true);
    const loaded = LevelSession.fromCheckpoint(opts, shift.checkpoint(start + 6600), start + 70_000);
    expect(loaded?.paused).toBe(true);
    expect(loaded?.getTimeLeftSec(start + 80_000)).toBeCloseTo(83.4);
    expect(loaded?.cancelSelection()).toBe(true);
    expect(loaded?.state.pieces).toEqual([first]);
    loaded?.resume(start + 81_000);
    expect(loaded?.getTimeLeftSec(start + 82_500)).toBeCloseTo(81.9);
  });

  it('rejects invalid or unsupported boards without touching saved career data', () => {
    const data = new Map([['loadout.save.v1', 'original']]);
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => { data.set(k, v); },
      removeItem: (k: string) => { data.delete(k); },
    };
    const shift = new LevelSession(opts, 1000);
    shift.useHint();
    shift.placeSelected(1250);
    const saved = shift.checkpoint(1500)!;
    saved.pieces[0].pos[1] = -1;
    expect(writeShift(storage, saved)).toBe(true);
    expect(LevelSession.fromCheckpoint(opts, readShift(storage))).toBe(null);
    data.set(SHIFT_SAVE_KEY, '{not-json');
    expect(readShift(storage)).toBe(null);
    expect(writeShift(storage, null)).toBe(true);
    expect(data.get('loadout.save.v1')).toBe('original');
  });
});
