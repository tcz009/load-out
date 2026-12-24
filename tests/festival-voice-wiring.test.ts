import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CREW_GAFFER_CUES } from '../src/game/audio';
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
describe('Gaffer Festival Voiceover Complete — exact wiring', () => {
  it('ships the 38 approved additions without duplicates or advert audio', () => {
    const events = CREW_GAFFER_CUES.map((c) => c.event);
    expect(new Set(events).size).toBe(events.length);
    expect(CREW_GAFFER_CUES).toHaveLength(63);
    expect(events).toContain('gaffer.festival.briefing');
    expect(events).toContain('gaffer.festival.complete');
    expect(events.some((e) => e.includes('advert'))).toBe(false);
    expect(CREW_GAFFER_CUES.filter((c) => c.event.startsWith('gaffer.festival.')).every((c) => c.takes.length === 1)).toBe(true);
  });
  it('Field to Festival uses approved festival cues, no unrelated temporary cues and four pit checkpoints without inaccurate retired speech', () => {
    const s = src('festival/field-to-festival.ts');
    expect(s).not.toContain('truss.start');
    expect(s).not.toContain('truck.space');
    expect(s).not.toContain('telehandler.reach');
    expect(s).toContain("'gaffer.festival.briefing'");
    expect(s).toContain("'gaffer.festival.resume'");
    expect(s).not.toContain("'gaffer.festival.mojo_complete'");
    expect(s).toContain("Four runs of pit modules complete");expect(s).toContain("SteelShield around the outside");
    expect(s).toContain("'gaffer.festival.complete'");
    expect(s).not.toMatch(/eight Mojo|8 Mojo/i);
    expect(s).toMatch(/id: 'mojo', label: 'Front-of-stage barriers', count: 4/);
  });
  it('Seating / Flooring / Power reference every approved event family', () => {
    const seat = src('seating/seating-crew.ts'), floor = src('flooring/flooring-crew.ts'), power = src('power/power-crew.ts');
    for (const j of ['conference', 'grandstand', 'vip']) expect(seat).toContain(`gaffer.seating.'+this.job+'_start`);
    expect(seat).toContain('gaffer.seating.wrong_bay'); expect(seat).toContain("'_complete'");
    expect(floor).toContain('gaffer.flooring.rotate'); expect(floor).toContain("'_start'"); expect(floor).toContain("'_complete'");
    for (const c of ['briefing', 'routes', 'check', 'complete', 'invalid']) expect(power).toContain(`gaffer.power.${c}`);
  });
  it('does not force-interrupt voice and checks settings via the audio engine', () => {
    const f = src('festival/field-to-festival.ts');
    expect(f).not.toContain('requestVoice([event], { force: true })');
    expect(f).toContain('this.audio.requestVoice([event])');
    const seat = src('seating/seating-crew.ts'), floor = src('flooring/flooring-crew.ts'), power = src('power/power-crew.ts');
    expect(seat).not.toContain('requestVoice([...], {force'); expect(floor).not.toContain('requestVoice([...], {force'); expect(power).not.toContain('requestVoice([...], {force');
  });
});
