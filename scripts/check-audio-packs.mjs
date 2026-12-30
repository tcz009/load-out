#!/usr/bin/env node
// Deterministic supplied-audio validation and manifest/register generation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const listFiles = (dir, exts) => {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (!exts || exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
    }
  };
  walk(path.join(ROOT, dir));
  return out.sort((a, b) => a.localeCompare(b));
};
const treeSha256 = (dir) => {
  const hash = crypto.createHash('sha256');
  for (const file of listFiles(dir)) {
    hash.update(path.relative(path.join(ROOT, dir), file).split(path.sep).join('/'));
    hash.update('\0');
    hash.update(sha256(file));
    hash.update('\n');
  }
  return hash.digest('hex');
};

const cues = readJson('src/game/audio-data/cues.json');
const crewCues = readJson('src/game/audio-data/crew-voice-cues.json');
const shiftCues = readJson('src/game/audio-data/shift-voice-cues.json');
const priorityCues = readJson('src/game/audio-data/priority-voice-cues.json');
const operationsCues = readJson('src/game/audio-data/operations-voice-cues.json');
const reactionCues = readJson('src/game/audio-data/reaction-voice-cues.json');
const pyroCues = readJson('src/game/audio-data/pyro-voice-cues.json');
const crewVoices = readJson('src/game/audio-data/crew-voices.json');
const sounds = readJson('src/game/audio-data/sounds.json');
const tracks = readJson('src/game/audio-data/tracks.json');
const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

check(cues.length === 100, `expected 100 Gaffer cues, got ${cues.length}`);
check(sounds.length === 77, `expected 77 Yard sounds, got ${sounds.length}`);
check(tracks.length === 3, `expected 3 music tracks, got ${tracks.length}`);
for (const [name, data] of [['cues', cues], ['sounds', sounds], ['tracks', tracks]]) {
  const msg = readJson(`public/audio/packs/${name === 'cues' ? 'gaffer' : name === 'sounds' ? 'yard' : 'music'}/${name}.json`);
  check(JSON.stringify(msg) === JSON.stringify(data), `src/game/audio-data/${name}.json differs from public/audio/packs copy`);
}
const cueEvents = new Set();
let takeCount = 0;
for (const cue of cues) {
  check(typeof cue.event === 'string' && cue.event.length > 0, 'cue without event');
  check(!cueEvents.has(cue.event), `duplicate cue event ${cue.event}`);
  cueEvents.add(cue.event);
  check(Array.isArray(cue.takes) && cue.takes.length === 2, `${cue.event} must have two takes`);
  check(cue.takes.every((take) => typeof take.seconds === 'number' && take.seconds > 0), `${cue.event} invalid take duration`);
  check(['tutorial', 'truck', 'mistake', 'forklift', 'truss', 'banter', 'reward', 'secret'].includes(cue.category), `${cue.event} unknown category`);
  for (const take of cue.takes) {
    check(take.file.startsWith('A/') || take.file.startsWith('B/'), `${cue.event} take outside A/B`);
    check(fs.existsSync(path.join(ROOT, 'public/audio/packs/gaffer', take.file)), `missing Gaffer take ${take.file}`);
    takeCount += 1;
  }
}
check(crewCues.length === 63, `expected 63 Crew Workshop/Festival voice cues, got ${crewCues.length}`);
check(shiftCues.length === 7, `expected seven shift, Load of Blocks and job-ending cues, got ${shiftCues.length}`);
check(priorityCues.length === 39, `expected 39 new contextual Jim cues, got ${priorityCues.length}`);
check(operationsCues.length === 20, `expected 20 operations Jim cues, got ${operationsCues.length}`);
check(reactionCues.length === 15, `expected 15 approved reactive Jim cues, got ${reactionCues.length}`);
check(pyroCues.length === 14, `expected 14 Pyro Crew Jim cues, got ${pyroCues.length}`);
for (const cue of [...crewCues,...shiftCues,...priorityCues,...operationsCues,...reactionCues,...pyroCues]) {
  check(typeof cue.event === 'string' && cue.event.startsWith('gaffer.') && !cueEvents.has(cue.event), `duplicate/invalid Crew cue ${cue.event}`);
  cueEvents.add(cue.event);
  check(Array.isArray(cue.takes) && cue.takes.length === 1, `${cue.event} must have one approved Jim take`);
  const take = cue.takes?.[0];
  check(Boolean(take) && (pyroCues.includes(cue) ? take.file.startsWith('pyro/') : reactionCues.includes(cue) ? take.file.startsWith('reactions/') : operationsCues.includes(cue) ? take.file.startsWith('ops/') : priorityCues.includes(cue) ? take.file.startsWith('v3/') : take.file.startsWith('crew/')) && fs.existsSync(path.join(ROOT, 'public/audio/packs/gaffer', take.file ?? '')), `missing Crew voice take ${cue.event}`);
  if (pyroCues.includes(cue)) check(sha256(path.join(ROOT, 'public/audio/packs/gaffer', take.file)) === take.sha256, `${cue.event} original approved master hash drift`);
  if (reactionCues.includes(cue)) {
    check(cue.optional === true && cue.cooldownSec >= 180, `${cue.event} reaction cadence`);
    check(Boolean(take?.sha256) && fs.existsSync(path.join(ROOT, 'public/audio/packs/gaffer', take.file ?? '')) && sha256(path.join(ROOT, 'public/audio/packs/gaffer', take.file)) === take.sha256, `${cue.event} original approved master hash drift`);
  }
  check(typeof take?.seconds === 'number' && take.seconds > 0, `${cue.event} invalid duration`);
}
// The rest of the crew. A line with no recording yet is caption only, so a
// missing clip is only a fault when the data file says there is one.
const CREW_DIR = 'public/audio/packs/crew';
const crewRecorded = Object.entries(crewVoices).filter(([, line]) => line.file);
for (const [id, line] of crewRecorded) {
  const file = path.join(ROOT, CREW_DIR, line.file);
  check(line.file === `${id}.m4a` && line.seconds > 0, `${id} crew voice file or length`);
  check(fs.existsSync(file) && sha256(file) === line.sha256, `${id} crew clip is missing or is not the one in crew-voices.json — run npm run crew-voices:import`);
}
const crewClips = fs.existsSync(path.join(ROOT, CREW_DIR)) ? listFiles(CREW_DIR) : [];
for (const file of crewClips) check(crewRecorded.some(([, line]) => line.file === path.basename(file)), `${path.basename(file)} has no line in crew-voices.json`);
const soundIds = new Set();
for (const sound of sounds) {
  check(typeof sound.id === 'string' && !soundIds.has(sound.id), `duplicate/invalid sound id ${sound.id}`);
  soundIds.add(sound.id);
  check(typeof sound.seconds === 'number' && sound.seconds > 0, `${sound.id} duration`);
  check(typeof sound.gain === 'number' && sound.gain >= 0 && sound.gain <= 1, `${sound.id} gain`);
  check(fs.existsSync(path.join(ROOT, 'public/audio/packs/yard', sound.file)), `missing Yard sound ${sound.file}`);
}
const trackIds = new Set();
for (const track of tracks) {
  check(!trackIds.has(track.id), `duplicate track ${track.id}`);
  trackIds.add(track.id);
  check(['menu', 'loading', 'timed'].includes(track.id), `unexpected track id ${track.id}`);
  check(track.loopStart === 0 && track.loopEnd > 0, `${track.id} loop points`);
  check(fs.existsSync(path.join(ROOT, 'public/audio/packs/music', track.file)), `missing track ${track.file}`);
}
const venueIds = sounds.filter((sound) => sound.id.startsWith('venue.')).map((sound) => sound.id);
check(venueIds.length === 10, `expected 10 venue sounds, got ${venueIds.length}`);
for (const old of ['public/audio/music/doors-horn-lovely.mp3', 'public/audio/music/doors-horn-lovely-loading-mix.m4a', 'public/audio/music/saturday-morning-swagger.m4a', 'src/game/voice-clips.ts']) {
  check(fs.existsSync(path.join(ROOT, old)), `old audio fallback missing: ${old}`);
}
const packSpecs = [
  { id: 'gaffer-100', title: 'LOAD OUT / The Gaffer 100', archive: 'Gaffer-100-MP3.zip', archiveSha256: 'ac05a5f6bb61eef99af8628b5c1a4b046b374ac2e381fd49c2f1c1acad1382f7', archiveBytes: 7116619, directory: 'public/audio/packs/gaffer', manifest: 'cues.json', counts: { cues: 100, takes: takeCount, crewVoices: 63, shiftVoices: 4, priorityVoices: 39, operationsVoices: 20, reactionVoices: 15, audioFiles: 341 }, license: 'Owner-supplied for LOAD OUT (20 Dec 2026); 39 additional approved Jim takes generated from the two authorized 23 Dec 2026 batches, individually isolated clips and attribution in docs/review/jim-priority-recordings.md and docs/review/jim-active19-recordings.md; 20 operations/show reveal lines replaced with the original v4 Jim on 25 Dec 2026; 105 older v4 single takes gain-only remastered, all original 100 A/B cues untouched. 13 additionally approved reactive Jim recordings (25 Dec 2026) verified byte-for-byte, provenance in docs/review/jim-reactive-recordings-20261225.json; two owner-approved optional Tommy Easter eggs added 26 Dec 2026, original v4 bytes and provenance in docs/review/jim-tommy-easter-eggs-20261226.json. See docs/review/jim-v4-consistency-20261225.md.' },
  { id: 'yard-mobile', title: 'LOAD OUT / The Yard — Sound library 01', archive: 'LOAD-OUT-Yard-Mobile.zip', archiveSha256: '7992c89a2440f823b7949ed03028c25ce3c753e72db9cb9b97ea246e3e76e50d', archiveBytes: 11260306, directory: 'public/audio/packs/yard', manifest: 'sounds.json', counts: { sounds: 77, loops: 26, oneShots: 51, venueBeds: 9, venueSounds: 10, machineSounds: 24, kitSounds: 33, animalSounds: 10, audioFiles: 77 }, license: 'Owner-supplied original pack (20 Dec 2026), with CC0 recorded Foley edits documented in docs/audio-packs/yard-foley-v3.md and NYE ambience documented in docs/audio-packs/nye-finale-cc0.md. The dog and pigeons are CC0 recordings by Joseph SARDIN, documented in docs/audio-packs/gate-animals-cc0.md.' },
  { id: 'music-mobile', title: 'LOAD OUT / Night Shift — original instrumental soundtrack 01', archive: 'LOAD-OUT-Music-Mobile.zip', archiveSha256: '2fecbf3d03c812c99e6be7fe742a8029a307249956eae42ed2e44e207a9643f4', archiveBytes: 4277965, directory: 'public/audio/packs/music', manifest: 'tracks.json', counts: { tracks: 3, audioFiles: 3 }, license: 'Owner-supplied original soundtrack for LOAD OUT (20 Dec 2026); no separate licence file included.' },
];
if (crewClips.length) packSpecs.push({ id: 'crew-voices', title: 'LOAD OUT / Crew voices', archive: null, archiveSha256: null, archiveBytes: null, directory: CREW_DIR, manifest: null, counts: { lines: Object.keys(crewVoices).length, audioFiles: crewClips.length }, license: 'Made for LOAD OUT on our own home server with local software and approved by the owner on 28 December 2026. No paid or online voice service. Jim is not in this pack.' });
const manifest = {
  schemaVersion: 1,
  audioManifestVersion: '1.4.2',
  targetGameVersion: '2.2.0',
  updated: '2026-12-25',
  runtimeRoot: 'audio/packs/',
  cachePolicy: 'On-demand CacheFirst runtime caches (loadout-yard-foley-v2 for Yard, loadout-jim-v4-20261225 for newer Gaffer cues, loadout-audio-packs-v1 for unchanged packs); never precached at install. Old voice/music stay precached as fallbacks.',
  packs: packSpecs.map((spec) => {
    const files = listFiles(spec.directory);
    return { id: spec.id, title: spec.title, archive: spec.archive, archiveSha256: spec.archiveSha256, archiveBytes: spec.archiveBytes, directory: spec.directory, manifest: spec.manifest, counts: spec.counts, audioCount: spec.counts.audioFiles, treeSha256: treeSha256(spec.directory), license: spec.license };
  }),
  fallbacks: ['public/audio/music/doors-horn-lovely.mp3', 'public/audio/music/doors-horn-lovely-loading-mix.m4a', 'public/audio/music/saturday-morning-swagger.m4a', 'public/audio/voice/* (legacy GafferVoice)'],
};
const manifestPath = path.join(ROOT, 'public/audio/audio-manifest.json');
if (process.argv.includes('--write')) {
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(ROOT, 'docs/AUDIO-PACKS.md'), renderDocs());
  console.log(`Wrote audio manifest: 100 cues / 200 takes + 63 Crew/Festival + ${shiftCues.length} shift voice cues + 39 priority Jim cues + 20 operations Jim cues + ${reactionCues.length} reactive Jim cues + ${pyroCues.length} Pyro Crew Jim cues / 77 sounds / 3 tracks; ${manifest.packs.reduce((sum,pack)=>sum+pack.audioCount,0)} audio files.`);
} else {
  check(fs.existsSync(manifestPath) && fs.readFileSync(manifestPath, 'utf8') === `${JSON.stringify(manifest, null, 2)}\n`, 'public/audio/audio-manifest.json is stale — run npm run audio:generate');
  check(fs.existsSync(path.join(ROOT, 'docs/AUDIO-PACKS.md')) && fs.readFileSync(path.join(ROOT, 'docs/AUDIO-PACKS.md'), 'utf8') === renderDocs(), 'docs/AUDIO-PACKS.md is stale — run npm run audio:generate');
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`Audio pack check passed: 100 cues / 200 takes + 63 Crew/Festival + ${shiftCues.length} shift voice cues + 39 priority Jim cues + 20 operations Jim cues + ${reactionCues.length} reactive Jim cues + ${pyroCues.length} Pyro Crew Jim cues / 77 sounds / 3 tracks; ${manifest.packs.reduce((sum,pack)=>sum+pack.audioCount,0)} audio files; manifest and register in sync.`);
}
function renderDocs() {
  const lines = [];
  lines.push('# LOAD OUT — supplied audio packs (v1.0)');
  lines.push('');
  lines.push('Generated by `npm run audio:generate` from the owner-supplied 20 December 2026 audio packs and the authorized 23–26 December 2026 Jim recordings. This is the audio sibling of [ASSET-REGISTER.md](ASSET-REGISTER.md); the art manifest stays separate.');
  lines.push('');
  lines.push('| Pack | Archive SHA-256 | Runtime folder | Files | Counts | Content tree SHA-256 |');
  lines.push('|---|---|---|---|---|---|');
  for (const pack of manifest.packs) lines.push(`| ${pack.title} | ${pack.archiveSha256?`\`${pack.archiveSha256}\``:'made in house'} | \`${pack.directory}\` | ${pack.audioCount} | ${Object.entries(pack.counts).filter(([k]) => k !== 'audioFiles').map(([k, v]) => `${v} ${k}`).join(', ')} | \`${pack.treeSha256}\` |`);
  lines.push('');
  lines.push('## Runtime policy');
  lines.push('');
  lines.push('- All '+manifest.packs.reduce((sum,pack)=>sum+pack.audioCount,0)+' audio files live under `public/audio/packs/` and are served from `audio/packs/` relative to the app base.');
  lines.push('- They are **not** install-time precached; the first actual playback fetches the file into the versioned on-demand CacheFirst stores (`loadout-jim-v4-20261225` for updated Jim, `loadout-audio-packs-v1` for unchanged packs).');
  lines.push('- The old Suno tracks, old voice clip set and procedural synth fallbacks stay in the build; a missing/corrupt new file never silences the game.');
  lines.push('- `npm run audio:check` validates counts, file presence, duplicate IDs, two takes per cue, loop fields and manifest/document hashes.');
  lines.push('');
  lines.push('## Gaffer cues (100)');
  lines.push('');
  lines.push('| Event | Category | Optional | Cooldown s | Priority | Takes | Caption |');
  lines.push('|---|---|---:|---:|---:|---|---|');
  for (const cue of cues) lines.push(`| \`${cue.event}\` | ${cue.category} | ${cue.optional ? 'yes' : 'no'} | ${cue.cooldownSec} | ${cue.priority} | A/B | ${cue.caption.replace(/\|/g, '\\|')} |`);
  lines.push('');
  lines.push('## Touring shift cues (4)');
  for(const cue of shiftCues)lines.push(`- \`${cue.event}\`: ${cue.caption}`);
  lines.push('');
  lines.push('## Event builder / Room / Club priority Jim cues (39)');
  for(const cue of priorityCues)lines.push(`- \`${cue.event}\`: ${cue.caption}`);
  lines.push('');
  lines.push('## Festival operations Jim cues (20)');
  for(const cue of operationsCues)lines.push(`- \`${cue.event}\`: ${cue.caption}`);
  lines.push('');
  lines.push('## Original reactive Jim cues (13)');
  for(const cue of reactionCues)lines.push(`- \`${cue.event}\`: ${cue.caption}`);
  lines.push('');
  lines.push('## Pyro Crew Jim cues (14)');
  for(const cue of pyroCues)lines.push(`- \`${cue.event}\`: ${cue.caption}`);
  lines.push('');
  lines.push('## Crew voices');
  lines.push('');
  lines.push('Everybody except Jim. Optional chat only. Written by `npm run crew-voices:import`; the words, files and hashes live in `src/game/audio-data/crew-voices.json`. A line without a recording shows its caption and plays nothing.');
  lines.push('');
  for(const [id,line] of Object.entries(crewVoices))lines.push(`- \`${id}\`${line.file?'':' (caption only)'}: ${line.words}`);
  lines.push('');
  lines.push('## Yard sounds (77)');
  lines.push('');
  lines.push('| ID | File | Loop | Seconds | Gain |');
  lines.push('|---|---|---:|---:|---:|');
  for (const sound of sounds) lines.push(`| \`${sound.id}\` | \`${sound.file}\` | ${sound.loop ? 'yes' : 'no'} | ${sound.seconds} | ${sound.gain} |`);
  lines.push('');
  lines.push('The `animal.*` sounds are edited from CC0 recordings by Joseph SARDIN, [BigSoundBank.com](https://bigsoundbank.com): 0916 (bark), 1547 (panting), 1544 (whine) and 0840 (pigeon taking off). What was cut from where: [gate-animals-cc0.md](audio-packs/gate-animals-cc0.md).');
  lines.push('');
  lines.push('## Music (3)');
  lines.push('');
  lines.push('| Cue | Title | Genre | BPM | Bars | LoopEnd s | File |');
  lines.push('|---|---|---|---:|---:|---:|---|');
  for (const track of tracks) lines.push(`| \`${track.id}\` | ${track.title} | ${track.genre} | ${track.bpm} | ${track.bars} | ${track.loopEnd} | \`${track.file}\` |`);
  lines.push('');
  return `${lines.join('\n')}\n`;
}
