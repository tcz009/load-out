import { describe, expect, it } from 'vitest';
import { TetrisSession } from '../src/game/tetris';

function newRun(): TetrisSession {
  return new TetrisSession({ vehicleId: 'transit', locationId: 'warehouse', unlockLevel: 8, seed: 'save-test' }, 1000);
}

function placeHint(run: TetrisSession): void {
  expect(run.useHint()).toBe(true);
  expect(run.placeSelected().ok).toBe(true);
}

describe('Truck Tetris checkpoint', () => {
  it('restores an identical board, selected pose, queue, score, clock and subsequent draws', () => {
    const run = newRun();
    placeHint(run);
    placeHint(run);
    expect(run.useHint()).toBe(true);
    run.rotateSelected();
    const stored = run.checkpoint(3800);
    expect(stored).not.toBeNull();
    const restored = TetrisSession.fromCheckpoint(JSON.parse(JSON.stringify(stored)), 40_000);
    expect(restored).not.toBeNull();
    if (!restored || !stored) throw new Error('Expected a resumed shift');
    expect(restored.paused).toBe(true);
    expect(restored.getElapsedSec(60_000)).toBe(2.8);
    expect(restored.checkpoint(60_000)).toEqual(stored);

    restored.resume(60_000);
    expect(restored.getElapsedSec(60_200)).toBe(3);

    // Reset the preview to a known legal pose; a rotated preview may be invalid.
    checkFutureDrawSequence(run, restored);
  });

  it('restores a picked-up case and its undo; does not reset the future draw sequence', () => {
    const run = newRun();
    placeHint(run);
    placeHint(run);
    expect(run.pickup(run.state.pieces.at(-1)!.uid)).toBe(true);
    expect(run.queue).toHaveLength(4);
    expect(run.selected).not.toBeNull();

    const restored = TetrisSession.fromCheckpoint(run.checkpoint(1600), 5000);
    expect(restored?.queue).toEqual(run.queue);
    expect(restored?.undo()).toBe(true);
    expect(run.undo()).toBe(true);
    expect(restored?.state.pieces).toEqual(run.state.pieces);
    expect(restored?.score).toBe(run.score);
    if (!restored) throw new Error('Expected a resumed shift');
    checkFutureDrawSequence(run, restored);
  });

  it('rejects unsupported versions, malformed cargo, foreign queued kit and changed score', () => {
    const run = newRun();
    placeHint(run);
    const data = run.checkpoint(1500)!;
    expect(TetrisSession.fromCheckpoint({ ...data, version: 2 })).toBeNull();
    expect(TetrisSession.fromCheckpoint({ ...data, options: { ...data.options, locationId: 'unknown' } })).toBeNull();
    expect(TetrisSession.fromCheckpoint({ ...data, options: { ...data.options, vehicleId: '__proto__' } })).toBeNull();
    expect(TetrisSession.fromCheckpoint({ ...data, snapshot: { ...data.snapshot, queue: ['tv_case'] } })).toBeNull();
    expect(TetrisSession.fromCheckpoint({ ...data, snapshot: { ...data.snapshot, score: 1 } })).toBeNull();
    const brokenPiece = { ...data.snapshot.pieces[0], pos: [0, 1, 0] };
    expect(TetrisSession.fromCheckpoint({ ...data, snapshot: { ...data.snapshot, pieces: [brokenPiece] } })).toBeNull();
    expect(TetrisSession.fromCheckpoint({ ...data, history: [null] })).toBeNull();
    run.finishRun(2000);
    expect(run.checkpoint(2000)).toBeNull();
  });
});

function checkFutureDrawSequence(original: TetrisSession, restored: TetrisSession): void {
  for (let i = 0; i < 3; i += 1) {
    placeHint(original);
    placeHint(restored);
    expect(restored.queue).toEqual(original.queue);
    expect(restored.state.pieces).toEqual(original.state.pieces);
    expect(restored.score).toBe(original.score);
  }
}
