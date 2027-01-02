import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import crewVoices from '../src/game/audio-data/crew-voices.json';
import { CREW_PLACES, crewLineUses } from '../src/game/crew-chat';
import { CREW_SPEAKERS, CREW_SPEAKER_CUES, crewCueFrom, type CrewVoiceLine } from '../src/game/crew-speakers';
import { ALL_GAFFER_CUES } from '../src/game/audio';
import { MEDIA_INDEX, MEDIA_SUMMARY } from '../src/ops-index/media-index';
import { importCrewVoices, type VoiceIndex } from '../scripts/import-crew-voices';

const CLIPS = 'public/audio/packs/crew';
const lines = Object.entries(crewVoices as Record<string, CrewVoiceLine>);
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

describe('the crew data file', () => {
  it('has every recorded line with its own clip, the right hash and nothing left over', () => {
    expect(lines.length).toBeGreaterThan(0);
    for (const [id, line] of lines) {
      if (line.file === null) { expect([line.seconds, line.sha256], id).toEqual([null, null]); continue; }
      expect(line.file).toBe(id + '.m4a');
      expect(hash(readFileSync(join(CLIPS, line.file))), id).toBe(line.sha256);
      expect(line.seconds, id).toBeGreaterThan(0.3);
    }
    const clips = existsSync(CLIPS) ? readdirSync(CLIPS).filter((f) => !f.startsWith('._')) : []; // not the Mac's own side files on an exFAT disk
    expect(clips.sort()).toEqual(lines.flatMap(([, line]) => line.file ?? []).sort());
    expect(clips.reduce((sum, file) => sum + statSync(join(CLIPS, file)).size, 0)).toBeLessThan(6_000_000);
  });

  it('gives every line to a known person, under an id that is not one of Jim\'s', () => {
    const jim = new Set(ALL_GAFFER_CUES.map((cue) => cue.event));
    for (const [id, line] of lines) {
      expect(Object.keys(CREW_SPEAKERS), id).toContain(line.person);
      expect(id.startsWith(line.person + '-'), id).toBe(true);
      expect(Object.keys(line).sort(), id).toEqual(['file', 'person', 'seconds', 'sha256', 'words']);
      expect(jim.has(id)).toBe(false);
    }
    expect(new Set(Object.values(CREW_SPEAKERS).map((who) => who.person)).size).toBe(Object.keys(CREW_SPEAKERS).length);
  });

  it('is the only place with their words or files', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(join(dir, e.name)) : /\.(ts|css|html|json)$/.test(e.name) ? [join(dir, e.name)] : []);
    const rest = files('src').filter((file) => !file.endsWith('crew-voices.json')).map((file) => [file, readFileSync(file, 'utf8')] as const);
    for (const [id, line] of lines) for (const [file, text] of rest) {
      expect(text.includes(line.words), `${file} repeats ${id}`).toBe(false);
      // The media list is generated from the files on disk, so it names every clip by design.
      if (!file.endsWith('media-facts.generated.json')) expect(text.includes(`${id}.m4a`), `${file} names the clip of ${id}`).toBe(false);
    }
  });

  it('is what every place in the game points at', () => {
    for (const [place, { lines: moments }] of Object.entries(CREW_PLACES)) for (const id of Object.values(moments)) expect(Object.keys(crewVoices), place).toContain(id);
  });

  it('stays out of the first download and is kept once played', () => {
    const config = readFileSync('vite.config.ts', 'utf8');
    expect(config).toMatch(/globIgnores: \[[^\]]*'audio\/packs\/\*\*'/);
    const rule = config.match(/urlPattern: \(\{ url \}\) => \/(.+)\/\.test\(url\.pathname\),\n\s+handler: 'CacheFirst',\n\s+options: \{\n\s+cacheName: 'loadout-audio-packs-v1'/)!;
    const cue = crewCueFrom('terry-start', { person: 'terry', words: 'x', file: 'terry-start.m4a', seconds: 1, sha256: 'd'.repeat(64) });
    expect(new RegExp(rule[1]).test(new URL('https://game.test/audio/packs/crew/' + cue.recording).pathname)).toBe(true);
  });

  it('is listed on the media index page with person, words and where it is used', () => {
    const rows = MEDIA_INDEX.filter((row) => row.category === 'Crew voices');
    expect(rows).toHaveLength(lines.length);
    expect(MEDIA_SUMMARY.crewLines).toBe(CREW_SPEAKER_CUES.length);
    for (const [id, line] of lines) {
      const row = rows.find((r) => r.id === 'crew-voice:' + id)!;
      const who = CREW_SPEAKERS[line.person as keyof typeof CREW_SPEAKERS];
      expect(row.description).toContain(line.words);
      expect(row.description).toContain((who.name || who.role).toUpperCase());
      for (const use of crewLineUses(id)) expect(row.description).toContain(use);
      expect(row.mediaFiles ?? []).toEqual(line.file ? [`${CLIPS}/${line.file}`] : []);
    }
  });
});

describe('npm run crew-voices:import', () => {
  const made: string[] = [];
  afterEach(() => { for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true }); });

  /** The smallest thing that reads as an m4a: a type box and a movie header with the length. Not anybody's voice. */
  const tone = (seconds: number, note: number): Buffer => {
    const type = Buffer.concat([Buffer.from([0, 0, 0, 16]), Buffer.from('ftypM4A \0\0\0\0')]);
    const head = Buffer.alloc(108); head.writeUInt32BE(108, 0); head.write('mvhd', 4, 'latin1');
    head.writeUInt32BE(1000, 20); head.writeUInt32BE(seconds * 1000, 24);
    return Buffer.concat([type, head, Buffer.alloc(64, note)]);
  };
  function studio() {
    const dir = mkdtempSync(join(tmpdir(), 'crew-voices-')); made.push(dir);
    mkdirSync(join(dir, 'Index')); mkdirSync(join(dir, 'Recorded'));
    const index: VoiceIndex & { acting: string } = { acting: 'private notes', people: { terry: { gameId: 'site-terry' }, dj: { gameId: null } }, lines: {} };
    const record = (id: string, text: string, seconds: number, note: number) => {
      const [person, ...moment] = id.split('-'), bytes = tone(seconds, note);
      writeFileSync(join(dir, 'Recorded', id + '.m4a'), bytes);
      index.lines[id] = { person, moment: moment.join('-'), text, status: 'recorded', file: `Recorded/${id}.m4a`, sha256: hash(bytes) };
    };
    record('terry-start', 'One.', 2, 1); record('terry-well-done', 'Two.', 3, 2); record('dj-start', 'Three.', 1.5, 3);
    const options = { indexFile: join(dir, 'Index/voice-index.json'), clipDir: join(dir, 'game/crew'), dataFile: join(dir, 'crew-voices.json') };
    const run = () => { writeFileSync(options.indexFile, JSON.stringify(index)); return importCrewVoices(options); };
    const data = () => JSON.parse(readFileSync(options.dataFile, 'utf8')) as Record<string, CrewVoiceLine>;
    return { dir, index, record, run, data, clip: (id: string) => join(options.clipDir, id + '.m4a'), clips: () => readdirSync(options.clipDir).sort() };
  }

  it('brings in the clips and only person, words, file, length and hash', () => {
    const s = studio(), result = s.run();
    expect(result.copied.sort()).toEqual(['dj-start.m4a', 'terry-start.m4a', 'terry-well-done.m4a']);
    expect(s.data()['terry-start']).toEqual({ person: 'terry', words: 'One.', file: 'terry-start.m4a', seconds: 2, sha256: s.index.lines['terry-start'].sha256 });
    expect(readFileSync(join(s.dir, 'crew-voices.json'), 'utf8')).not.toContain('private');
    expect(s.run()).toMatchObject({ copied: [], removed: [] });
  });

  it('swaps one line and touches nothing else, and players fetch the new clip', () => {
    const s = studio(); s.run();
    const before = s.data(), others = ['terry-well-done', 'dj-start'].map((id) => [id, statSync(s.clip(id)).mtimeMs] as const);
    s.record('terry-start', 'One, but better.', 2.5, 9);
    expect(s.run()).toMatchObject({ copied: ['terry-start.m4a'], removed: [] });
    const after = s.data();
    expect(Object.keys(after).filter((id) => JSON.stringify(after[id]) !== JSON.stringify(before[id]))).toEqual(['terry-start']);
    for (const [id, time] of others) expect(statSync(s.clip(id)).mtimeMs).toBe(time);
    const address = (data: Record<string, CrewVoiceLine>, id: string) => crewCueFrom(id, data[id]).recording;
    expect(address(after, 'terry-start')).not.toBe(address(before, 'terry-start'));
    expect(address(after, 'dj-start')).toBe(address(before, 'dj-start'));
  });

  it('removes a clip whose line has gone, and never plays an old clip under new words', () => {
    const s = studio(); s.run();
    delete s.index.lines['dj-start'];
    Object.assign(s.index.lines['terry-start'], { text: 'New words.', status: 'to record' });
    const result = s.run();
    expect(result.removed.sort()).toEqual(['dj-start.m4a', 'terry-start.m4a']);
    expect(result.waiting).toEqual(['terry-start (to record)']);
    expect(s.data()['terry-start']).toEqual({ person: 'terry', words: 'New words.', file: null, seconds: null, sha256: null });
    expect(s.clips()).toEqual(['terry-well-done.m4a']);
  });

  it('refuses a wrong recording, a missing file or a stranger, and changes nothing', () => {
    const s = studio(); s.run();
    const before = readFileSync(join(s.dir, 'crew-voices.json'), 'utf8');
    s.index.lines['terry-start'].sha256 = 'e'.repeat(64);
    expect(s.run).toThrow(/terry-start: the recording is not the one in the index/);
    s.record('terry-start', 'One.', 2, 1); rmSync(join(s.dir, 'Recorded/dj-start.m4a'));
    expect(s.run).toThrow(/dj-start: dj-start.m4a is missing/);
    s.record('dj-start', 'Three.', 1.5, 3); s.record('stranger-start', 'Hello.', 1, 4);
    expect(s.run).toThrow(/stranger-start: "stranger" is not in CREW_SPEAKERS/);
    expect(readFileSync(join(s.dir, 'crew-voices.json'), 'utf8')).toBe(before);
    expect(s.clips()).toHaveLength(3);
  });
});
