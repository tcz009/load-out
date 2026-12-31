import { describe, expect, it } from 'vitest';
import { OpeningLine } from '../src/forklift/opening-line';

/** Ticks at the given times, one frame drawn after each; says when the line came. */
const said = (line: OpeningLine, times: number[]) => times.filter((now) => { const due = line.due(now); line.drew(); return due; });
const every = (step: number, from: number, to: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

describe('the first line of a level', () => {
  it('waits for the long first picture, then for half a second of moving ones, and comes once', () => {
    const line = new OpeningLine(); line.arm();
    expect(said(line, [0, ...every(50, 4600, 9000)])).toEqual([5100]);
  });
  it('waits again when the picture stops a second time', () => {
    const line = new OpeningLine(); line.arm();
    expect(said(line, [0, 4600, 4650, 4700, ...every(50, 5700, 9000)])).toEqual([6200]);
  });
  it('comes in the end on a phone that never runs smoothly', () => {
    const line = new OpeningLine(); line.arm();
    expect(said(line, every(300, 0, 9000))).toEqual([3900]);
  });
  it('is dropped when the level is left first, and comes again for the next one', () => {
    const line = new OpeningLine(); line.arm(); said(line, [0, 50, 100]); line.disarm();
    expect(said(line, every(50, 150, 3000))).toEqual([]);
    line.arm(); expect(said(line, every(50, 5000, 8000))).toHaveLength(1);
  });
});
