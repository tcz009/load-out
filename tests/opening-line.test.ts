import { describe, expect, it } from 'vitest';
import { OpeningLine } from '../src/forklift/opening-line';

describe('the first line of a level', () => {
  it('waits for two drawn frames, then comes once', () => {
    const line = new OpeningLine(), said: number[] = [];
    line.arm();
    for (let tick = 0; tick < 6; tick += 1) { if (line.due()) said.push(tick); line.drew(); }
    expect(said).toEqual([2]);
  });
  it('is dropped when the level is left first, and comes again for the next one', () => {
    const line = new OpeningLine();
    line.arm(); line.drew(); line.drew(); line.disarm();
    expect(line.due()).toBe(false);
    line.arm(); expect(line.due()).toBe(false); line.drew(); line.drew();
    expect(line.due()).toBe(true);
  });
});
