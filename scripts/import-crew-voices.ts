/**
 * Bring the crew's recordings into the game from the private voice index.
 *
 *   npm run crew-voices:import -- <voice-index.json>          or set CREW_VOICE_INDEX
 *   npm run crew-voices:import -- <voice-index.json> --dry    only say what would change
 *
 * Copies in only the clips whose hash changed, removes clips and lines the index
 * no longer has, rewrites src/game/audio-data/crew-voices.json and reruns the
 * media lists. Only the words, the length and the hash come across: recipes,
 * targets, acting takes and history stay in the private folder.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CREW_SPEAKERS, type CrewSpeakerId, type CrewVoiceLine } from '../src/game/crew-speakers';

export interface VoiceIndex {
  people: Record<string, { gameId?: string | null }>;
  lines: Record<string, { person: string; moment: string; text: string; status?: string; file?: string | null; sha256?: string | null }>;
}
export interface CrewImport {
  data: Record<string, CrewVoiceLine>;
  copied: string[];
  removed: string[];
  /** Lines that stay caption only, with the reason. */
  waiting: string[];
}

const MAX_CLIP_BYTES = 120_000;
const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** Length of an m4a from its own movie header, so no media tool is needed. */
export function m4aSeconds(bytes: Buffer): number {
  const at = bytes.indexOf('mvhd', 0, 'latin1');
  if (bytes.toString('latin1', 4, 8) !== 'ftyp' || at < 0) throw new Error('not an m4a recording');
  const long = bytes[at + 4] === 1;
  const scale = bytes.readUInt32BE(at + (long ? 24 : 16));
  const length = long ? Number(bytes.readBigUInt64BE(at + 28)) : bytes.readUInt32BE(at + 20);
  const seconds = Math.round((length / scale) * 100) / 100;
  if (!(seconds > 0.3 && seconds < 15)) throw new Error(`odd length (${seconds} s)`);
  return seconds;
}

/** Everything is checked before the first file is touched, so a bad index changes nothing. */
export function importCrewVoices(options: { indexFile: string; clipDir: string; dataFile: string; dry?: boolean }): CrewImport {
  const index = JSON.parse(readFileSync(options.indexFile, 'utf8')) as VoiceIndex;
  const root = resolve(dirname(options.indexFile), '..');
  const data: Record<string, CrewVoiceLine> = {};
  const clips = new Map<string, Buffer>();
  const waiting: string[] = [], problems: string[] = [];
  for (const [id, line] of Object.entries(index.lines)) {
    const speaker = Object.hasOwn(CREW_SPEAKERS, line.person) ? CREW_SPEAKERS[line.person as CrewSpeakerId] : null;
    if (!speaker) { problems.push(`${id}: "${line.person}" is not in CREW_SPEAKERS yet`); continue; }
    const gameId = index.people[line.person]?.gameId;
    if (gameId && gameId !== speaker.person) problems.push(`${id}: the index calls ${line.person} "${gameId}", the game "${speaker.person}"`);
    if (!/^[a-z]+(-[a-z]+)+$/.test(id) || id !== `${line.person}-${line.moment}`) problems.push(`${id}: the id does not match its person and moment`);
    if (!line.text?.trim()) problems.push(`${id}: no words`);
    const silent = (why: string) => { waiting.push(`${id} (${why})`); data[id] = { person: line.person, words: line.text, file: null, seconds: null, sha256: null }; };
    if (!line.file || !line.sha256 || line.status !== 'recorded') { silent(line.status ?? 'to record'); continue; }
    const source = join(root, 'Recorded', basename(line.file)), file = `${id}.m4a`;
    if (!existsSync(source)) { problems.push(`${id}: ${basename(source)} is missing`); continue; }
    const bytes = readFileSync(source);
    if (sha256(bytes) !== line.sha256) { problems.push(`${id}: the recording is not the one in the index`); continue; }
    if (bytes.length > MAX_CLIP_BYTES) problems.push(`${id}: ${bytes.length} bytes is too big`);
    try {
      data[id] = { person: line.person, words: line.text, file, seconds: m4aSeconds(bytes), sha256: line.sha256 };
      clips.set(file, bytes);
    } catch (error) { problems.push(`${id}: ${(error as Error).message}`); }
  }
  if (!Object.keys(data).length && !problems.length) problems.push('the index has no lines');
  if (problems.length) throw new Error(`Nothing was changed.\n${problems.join('\n')}`);

  const have = existsSync(options.clipDir) ? readdirSync(options.clipDir) : [];
  const copied = [...clips].filter(([file, bytes]) => !have.includes(file) || !readFileSync(join(options.clipDir, file)).equals(bytes)).map(([file]) => file);
  const removed = have.filter((file) => file.endsWith('.m4a') && !clips.has(file));
  if (!options.dry) {
    if (copied.length) mkdirSync(options.clipDir, { recursive: true });
    for (const file of copied) writeFileSync(join(options.clipDir, file), clips.get(file)!);
    for (const file of removed) rmSync(join(options.clipDir, file));
    const text = `${JSON.stringify(data, null, 1)}\n`;
    if (!existsSync(options.dataFile) || readFileSync(options.dataFile, 'utf8') !== text) writeFileSync(options.dataFile, text);
  }
  return { data, copied, removed, waiting };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const game = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const args = process.argv.slice(2), dry = args.includes('--dry');
  const given = args.find((arg) => !arg.startsWith('--')) ?? process.env.CREW_VOICE_INDEX;
  if (!given) { console.error('Say where the private voice index is: npm run crew-voices:import -- <path to voice-index.json>, or set CREW_VOICE_INDEX.'); process.exit(1); }
  const indexFile = resolve(given);
  try {
    const result = importCrewVoices({ indexFile, clipDir: join(game, 'public/audio/packs/crew'), dataFile: join(game, 'src/game/audio-data/crew-voices.json'), dry });
    const say = (what: string, list: string[]) => console.log(`${what}: ${list.length}${list.length ? ` — ${list.join(', ')}` : ''}`);
    say(dry ? 'Would copy in' : 'Copied in', result.copied);
    say(dry ? 'Would remove' : 'Removed', result.removed);
    say('Caption only for now', result.waiting);
    if (!dry) for (const script of ['audio:generate', 'assets:generate', 'media:index:generate']) execFileSync('npm', ['run', '-s', script], { cwd: game, stdio: 'inherit' });
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
