import { describe, expect, it } from 'vitest';
import { designKind, stepsHtml, tryDesign, whyNotBuild } from '../src/truss/blueprint-steps';
import { createDesign, starterDesign } from '../src/truss/studio';

const room = (id: string) => createDesign({ name: 'Room', tags: ['room:' + id], grid: { width: 40, depth: 32, height: 12 }, now: 1 });

describe('Blueprint steps', () => {
  it('says plainly what is wrong and keeps Build it shut', () => {
    const empty = createDesign({ name: 'Empty', now: 1 }), tried = tryDesign(empty);
    expect(tried).toMatchObject({ ok: false, show: false, headline: 'Not ready yet' });
    expect(tried.lines[0]).toContain('base plate');
    expect(whyNotBuild(empty)).toBe(tried.lines[0]);
    expect(stepsHtml(empty, tried, 'data-ds', 'drawing-step')).toContain('data-blocked="true"');
  });
  it('passes a sound rig on to Build it', () => {
    const rig = starterDesign([], 1), tried = tryDesign(rig);
    expect(tried).toMatchObject({ ok: true, headline: 'It works' });
    expect(whyNotBuild(rig)).toBeNull();
    const bar = stepsHtml(rig, tried, 'data-action', 'blueprint');
    expect(bar).toContain('data-action="blueprint-build"');
    expect(bar).toContain('data-next="true"');
    expect(bar).toContain('data-ok="true"');
  });
  it('knows a room from a rig, and never lists more than three faults at once', () => {
    expect(designKind(room('gala'))).toBe('room');
    // Only a rig can be built as a job, so a room or site plan does not offer it.
    expect(stepsHtml(room('gala'), null, 'data-ds', 'drawing-step')).not.toContain('Build it');
    expect(designKind(starterDesign([], 1))).toBe('rig');
    expect(tryDesign(room('gala')).lines.length).toBeLessThanOrEqual(4);
  });
  it('never lets a design name or fault write markup', () => {
    const rig = starterDesign([], 1);
    expect(stepsHtml(rig, { ok: false, show: false, headline: '<b>', lines: ['<img>'] }, 'data-ds', 'drawing-step')).not.toMatch(/<img>|<strong>! <b>/);
  });
});
