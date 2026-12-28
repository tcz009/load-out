import { PUBLIC_BASE_URL } from '../assets/public-base';
import originalCues from '../game/audio-data/cues.json';
import crewCues from '../game/audio-data/crew-voice-cues.json';
import shiftCues from '../game/audio-data/shift-voice-cues.json';
import priorityCues from '../game/audio-data/priority-voice-cues.json';
import operationsCues from '../game/audio-data/operations-voice-cues.json';
import reactionCues from '../game/audio-data/reaction-voice-cues.json';
import pyroCues from '../game/audio-data/pyro-voice-cues.json';
import yardSounds from '../game/audio-data/sounds.json';
import musicTracks from '../game/audio-data/tracks.json';
import { GAFFER_VOICE_CLIPS } from '../game/voice-clips';
import { CUE_AUDIT } from '../ui/cue-audit';
import { HELP_VIDEOS } from '../ui/help-videos';
import { CREATIVE_VOICE_PLAN } from '../game/creative-voice';
import { ACTIVE_CUE, PHASE_CAPTION } from '../touring/tour-day-voice';
import { LEGACY_MUSIC_TRACKS } from '../game/audio-music';
import { CREW_SPEAKERS, CREW_VOICE_LINES, crewLabel, type CrewSpeakerId } from '../game/crew-speakers';
import { crewLineUses } from '../game/crew-chat';
import factsJson from './media-facts.generated.json';

/**
 * Real media inventory, not a playback engine. All facts refer to shipped
 * source/asset paths. "Wired" means a source-level gameplay hook or a tested
 * audit mapping exists; it does not claim every recording was heard in a
 * hardware run. The snapshot records actual file metadata where available.
 * Music is metadata only. This module neither creates nor plays audio.
 */
export type MediaCategory = 'Sound effects' | 'Gaffer voices' | 'Crew voices' | 'Gaffer videos' | 'Films' | 'Music metadata';
export type MediaStatus =
  | 'Wired' | 'Optional' | 'Catalogue only' | 'Registered · unverified'
  | 'Legacy · inactive' | 'Guide' | 'Concept' | 'Fallback'
  | 'Text only' | 'Metadata only' | 'Missing file';
export interface MediaVariant {
  readonly label: string;
  /** Path inside the source tree; primary paths keep public/ for traceability. */
  readonly source: string;
  readonly url?: string;
  readonly durationSec?: number;
  readonly identicalTo?: readonly string[];
}
export interface MediaRecord {
  readonly id: string;
  readonly title: string;
  readonly category: MediaCategory;
  readonly description: string;
  readonly source: string;
  readonly status: MediaStatus;
  readonly related?: readonly string[];
  readonly action?: string;
  readonly credits?: number;
  readonly url?: string;
  readonly durationSec?: number;
  readonly variants?: readonly MediaVariant[];
  readonly mediaFiles?: readonly string[];
}
interface FileFacts { readonly blob?: string; readonly seconds?: number; readonly hasAudio?: boolean; readonly duplicateOf?: readonly string[] }
const facts = factsJson as {
  baseCommit: string;
  files: Readonly<Record<string, FileFacts>>;
  voiceHooks: Readonly<Record<string, readonly string[]>>;
  yardHooks: Readonly<Record<string, readonly string[]>>;
};
export const MEDIA_FILE_FACTS = facts.files;
const present = (file: string) => Object.hasOwn(facts.files, file);
const humanise = (id: string) => id.replace(/^gaffer\.(?:v3\.)?/, '').replace(/[._-]+/g, ' ').replace(/^\w/, c => c.toUpperCase());
const mediaUrl = (path: string): string => PUBLIC_BASE_URL + path.replace(/^public\//, '').split('/').map(encodeURIComponent).join('/');
const duration = (seconds?: number) => seconds === undefined ? 'Duration not measured' : `${seconds.toFixed(2)} s`;
const refs = (...values: (readonly string[] | undefined)[]): readonly string[] => [...new Set(values.flatMap(v => v ?? []))];
const variant = (path: string, label: string, seconds?: number, preview = true): MediaVariant => {
  const f = facts.files[path];
  return {
    label, source: path,
    ...(preview && present(path) ? { url: mediaUrl(path) } : {}),
    ...(seconds !== undefined || f?.seconds !== undefined ? { durationSec: seconds ?? f?.seconds } : {}),
    ...(f?.duplicateOf?.length ? { identicalTo: f.duplicateOf } : {}),
  };
};
const withFiles = (row: Omit<MediaRecord, 'source' | 'url' | 'variants' | 'mediaFiles' | 'durationSec'>, variants: readonly MediaVariant[]): MediaRecord => {
  const first = variants[0];
  return {
    ...row,
    status: variants.every(v => present(v.source)) ? row.status : 'Missing file',
    source: first?.source ?? 'Source only',
    ...(first?.url ? {url:first.url} : {}),
    ...(first?.durationSec !== undefined ? { durationSec:first.durationSec } : {}),
    mediaFiles: variants.map(v=>v.source),
    variants,
  };
};
const packs = [
  { data: originalCues, path:'src/game/audio-data/cues.json', group:'Gaffer 100' },
  { data: crewCues, path:'src/game/audio-data/crew-voice-cues.json', group:'Crew workshop' },
  { data: shiftCues, path:'src/game/audio-data/shift-voice-cues.json', group:'Full Shift forecast' },
  { data: priorityCues, path:'src/game/audio-data/priority-voice-cues.json', group:'Event and Blueprint' },
  { data: operationsCues, path:'src/game/audio-data/operations-voice-cues.json', group:'Operations' },
  { data: reactionCues, path:'src/game/audio-data/reaction-voice-cues.json', group:'Reactive Jim' },
  { data: pyroCues, path:'src/game/audio-data/pyro-voice-cues.json', group:'Pyro Crew comms' },
] as const;
const registered = new Set(packs.flatMap(p => p.data.map(c=>c.event)));
const voiceRows: MediaRecord[] = packs.flatMap(p => p.data.map(c => {
  const audit = CUE_AUDIT[c.event];
  const hooks = facts.voiceHooks[c.event] ?? [];
  let status: MediaStatus = 'Registered · unverified';
  let explanation = 'Registered with the mixer; no direct gameplay trigger confirmed by this source audit.';
  if (audit?.status === 'unused') {
    status = 'Catalogue only';
    explanation = audit.reason ?? 'Intentionally not wired in the current game.';
  } else if (audit?.status === 'triggered') {
    status = c.optional ? 'Optional' : 'Wired';
    explanation = audit.trigger ?? 'Source-level trigger covered by the cue audit.';
  } else if (hooks.length) {
    status = c.optional ? 'Optional' : 'Wired';
    explanation = 'Source-level gameplay hook: ' + hooks[0] + '.';
  } else if (c.event === 'gaffer.festival.mojo_complete') {
    status = 'Catalogue only';
    explanation = 'Retained older recording; upgraded Field to Festival uses the truthful written four-module-run brief instead.';
  } else if (c.event === 'gaffer.festival.invalid' || c.event === 'gaffer.festival.banter') {
    status = 'Catalogue only';
    explanation = 'Retained recording; no state-specific caller in the upgraded Field to Festival job.';
  }
  if (c.event === 'gaffer.festival.perimeter') explanation += ' Older VenueJob reference only; upgraded Field to Festival uses a written SteelShield briefing.';
  const takes = c.takes.map((t,i)=>variant('public/audio/packs/gaffer/'+t.file, c.takes.length>1 ? `Take ${String.fromCharCode(65+i)}`:'Jim recording',t.seconds));
  const identical = takes.some(t=>t.identicalTo?.length) ? ' Alternate files are byte-identical; not different performances.' : '';
  return withFiles({
    id:c.event,title:humanise(c.event),category:'Gaffer voices',status,
    description:`“${c.caption}” · ${p.group} · ${takes.length} recording${takes.length===1?'':'s'} (${takes.map(t=>duration(t.durationSec)).join(' / ')})${c.optional?' · optional / settings & cooldown gated':''}. ${explanation}${identical}`,
    related:refs([p.path,'src/game/audio.ts · ALL_GAFFER_CUES','public/audio/audio-manifest.json'],audit?['src/ui/cue-audit.ts']:[],hooks),
  },takes);
}));
/** Everybody but Jim: who, their words and every place they say them. */
const crewRows: MediaRecord[] = Object.entries(CREW_VOICE_LINES).map(([id, line]) => {
  const speaker = line.person as CrewSpeakerId, uses = crewLineUses(id);
  const row = {
    id: 'crew-voice:' + id,
    title: (CREW_SPEAKERS[speaker].name || CREW_SPEAKERS[speaker].role) + ' · ' + id.slice(line.person.length + 1).replace(/-/g, ' '),
    category: 'Crew voices' as const,
    description: `${crewLabel(speaker)} · “${line.words}” · ${line.file ? duration(line.seconds ?? undefined) : 'not recorded yet, caption only'}. ${uses.length ? 'Used in: ' + uses.join(', ') + '.' : 'Not used anywhere yet.'} Optional chat, never over Jim.`,
    related: ['src/game/audio-data/crew-voices.json · ' + id, 'src/game/crew-chat.ts · CREW_PLACES', 'npm run crew-voices:import'],
  };
  const status: MediaStatus = !uses.length ? 'Catalogue only' : line.file ? 'Optional' : 'Text only';
  return line.file
    ? withFiles({ ...row, status }, [variant('public/audio/packs/crew/' + line.file, 'Crew recording', line.seconds ?? undefined)])
    : { ...row, status, source: 'src/game/audio-data/crew-voices.json' };
});
// The retained local Pocket recordings are not Jim's approved replacement pack.
// Current AudioEngine degrades missing registered takes to text-only, rather
// than substituting a legacy recording. The old class is exported but no active
// consumer is present at this audited revision.
const legacyRows = Object.entries(GAFFER_VOICE_CLIPS).map(([caption,file]) => withFiles({
  id:'legacy-voice:'+file,title:'Legacy · '+caption,category:'Gaffer voices',status:'Legacy · inactive',
  description:`“${caption}” · older Pocket voice; retained file, no active GafferVoice consumer found. Not a Jim take or automatic substitute. ${duration(facts.files['public/audio/voice/'+file]?.seconds)}.`,
  related:['src/game/voice-clips.ts','src/game/dialogue.ts','src/game/audio.ts · GafferVoice (legacy exported class)'],
}, [variant('public/audio/voice/'+file,'Legacy recording')]));
// These seven timed clips are actually used by the Followspot job's CUES;
// the eighth is retained in the approved headset pack, but not called.
const followspot = [
  ['briefing','Right, spot one. Keep it dark till I say go.',3.65,0.3],
  ['standby','Spot one, standby. Singer at the wing on your left.',3.85,4.1],
  ['go','Spot one, go.',1.54,8.1],
  ['half_up','Half up. Lovely.',1.76,9.8],
  ['chorus_up','Stay with the singer. Take it up nice and easy.',3,15.5],
  ['fade_out','Spot one, fade out.',1.78,32],
  ['out','And out.',1.01,33.95],
  ['recover','Other one, mate. Back on the singer.',1.96,null],
] as const;
const followspotRows = followspot.map(([id,caption,seconds,due])=>withFiles({
  id:'gaffer.followspot.'+id,title:'Followspot · '+humanise(id),category:'Gaffer voices',status:due===null?'Catalogue only':'Wired',
  description:`“${caption}” · Jim headset · ${duration(seconds)}. ${due===null?'Approved recovery take retained; optional hint is not in the current job CUES.':'Timed Followspot cue at '+due+' s of the performance.'}`,
  related:['src/followspot/followspot-job.ts · CUES / audioUrl','docs/handover-gaffer-followspot/cue-manifest.json'],
}, [variant('public/audio/followspot/gaffer.followspot.'+id+'.mp3','Headset recording',seconds)]));
const textOnlyRows: MediaRecord[] = [
  ...Object.entries(CREATIVE_VOICE_PLAN).filter(([,row])=>row.event===null || !registered.has(row.event)).map(([key,row])=>({
    id:'text-only:'+key,title:humanise(key),category:'Gaffer voices' as const,status:'Text only' as const,
    description:`“${row.brief}” · Written event/room brief, no matching registered recording. This is not an extra voice asset.`,
    source:'src/game/creative-voice.ts',related:['src/venues/creative-event.ts','src/truss/truss-master.ts'],
  })),
  ...Object.entries(ACTIVE_CUE).filter(([,event])=>!registered.has(event)).map(([phase,event])=>({
    id:'text-only:'+event,title:'Full Shift · '+humanise(phase),category:'Gaffer voices' as const,status:'Text only' as const,
    description:`“${PHASE_CAPTION[phase as keyof typeof PHASE_CAPTION]}” · Named phase recording not registered. Full Shift can use a separately registered operations cue at relevant transitions; otherwise this is written text, not a new recording.`,
    source:'src/touring/tour-day-voice.ts',related:['src/touring/tour-day-job.ts','src/game/operations-voice.ts'],
  })),
];
const yardRows = yardSounds.map(s=>{
  const hooks=facts.yardHooks[s.id]??[];
  return withFiles({
    id:s.id,title:humanise(s.id),category:'Sound effects',status:hooks.length?'Wired':'Registered · unverified',
    description:`${s.loop?'Loop':'One-shot'} · ${duration(s.seconds)} · manifest gain ${s.gain}. ${hooks.length?'Source-level gameplay routing: '+hooks[0]+'.':'Registered and available for audition; no gameplay trigger confirmed. Do not count it as audible in a shift.'}`,
    related:refs(['src/game/audio-data/sounds.json','src/game/audio.ts · YardController','public/audio/audio-manifest.json'],hooks),
  },[variant('public/audio/packs/yard/'+s.file,'Yard sample',s.seconds)]);
});
const blueprintSpots = [
  ['base-plate-clang','Blueprint base plate placed','src/truss/truss-master.ts · playKitSpotForPiece / base plate'],
  ['hazer-puff','Blueprint hazer placed','src/truss/truss-master.ts · playKitSpotForPiece / hazer'],
  ['led-panel-snap','Blueprint and LED Technician cabinet placement/support','src/truss/truss-master.ts; src/led/led-technician.ts'],
  ['rig-power-on','Blueprint show enable and LED Technician successful power/retest','src/truss/truss-master.ts; src/led/led-technician.ts'],
  ['truss-snap','Blueprint truss/coupler placement','src/truss/truss-master.ts · playKitSpotForPiece'],
] as const;
const spotRows=blueprintSpots.map(([id,description,source])=>withFiles({
  id:'blueprint-sfx:'+id,title:humanise(id),category:'Sound effects',status:'Wired',
  description:`${description}. ${duration(facts.files['public/assets/blueprint-kit/audio/'+id+'.wav']?.seconds)}. Locally scoped sound, respecting effect volume.`,related:[source],
},[variant('public/assets/blueprint-kit/audio/'+id+'.wav','Blueprint spot effect')]));
const synthEvents = [
  ['click','Interface button feedback'],['select','Kit selection'],['place','Placement feedback; Yard impact preferred where mapped'],['invalid','Rejected move feedback'],
  ['rotate','Rotation feedback'],['tip','Tip/orientation feedback'],['undo','Undo feedback'],['pickup','Pickup feedback'],['strap','Strap action; Yard ratchet preferred'],
  ['horn','Vehicle horn fallback'],['doors','Door-close fallback'],['tailLift','Tail-lift fallback'],['wheels','Castor/rolling fallback'],['complete','Completion feedback'],
  ['star','Star award feedback'],['rankUp','Rank-up feedback'],['tick','UI/timer tick, not a vehicle reversing alarm'],['drop','Drop/impact fallback'],
] as const;
const samplePreferred = new Set<string>(['place','drop','strap','horn','doors','tailLift','wheels']);
const synthRows: MediaRecord[]=synthEvents.map(([id,description])=>({
  id:'synth-sfx:'+id,title:'Engine feedback · '+humanise(id),category:'Sound effects',status:samplePreferred.has(id)?'Fallback':'Wired',
  description:`${description}. Source-only procedural audio event, no standalone recording or preview file; mapped Yard effects are preferred when available.`,
  source:'src/game/audio.ts · playSynthSfx',related:['src/game/audio.ts · SfxName / DEFAULT_LEGACY_SFX_MAP','src/game/audio-fallbacks.ts'],
}));
const reactionClips=[
  ['intro','Shift brief','Earlier Forklift Frenzy and Full Shift opening','Legacy · inactive'],
  ['approval','Load secured / early finish','Earlier truck completion and Full Shift early-finish forecast','Legacy · inactive'],
  ['overtime','Shift forecast','Earlier Full Shift staying-back / overtime / extra-hour forecast','Legacy · inactive'],
  ['depart','Next venue','Earlier Full Shift dispatch','Legacy · inactive'],
] as const;
const reactionRows=reactionClips.map(([file,title,usage,status])=>{
  const base='public/assets/characters/fullframe/'+file;
  return withFiles({
    id:'gaffer-video:'+file,title,category:'Gaffer videos',status,
    description:`${usage}. Silent cut-out footage, kept in the repository but no longer played: the one 3D Jim performs these lines in the scene. MP4 and WebM are codec alternatives, not two performances. ${duration(facts.files[base+'.mp4']?.seconds)}.`,
    related:['src/render/site-jim.ts · current Jim','public/assets/characters/fullframe/'],
  },[variant(base+'.mp4','MP4'),variant(base+'.webm','WebM')]);
});
const archivedReactions=['intro','dispatch'].map(file=>{
  const base='public/assets/characters/cinematics/gaffer-'+file;
  return withFiles({
    id:'gaffer-video:archived-'+file,title:'Earlier Gaffer '+file+' film',category:'Gaffer videos',status:'Legacy · inactive',
    description:'Earlier cinematic retained in repository. No active player. Two encodes of one archival shot.',
    related:['public/assets/characters/cinematics/'],
  },[variant(base+'.mp4','MP4',undefined,false),variant(base+'.webm','WebM',undefined,false)]);
});
const filmRows=HELP_VIDEOS.map(f=>{
  const path='public/help-videos/'+f.id+'.mp4';
  return withFiles({
    id:'film:'+f.id,title:f.title,category:'Films',status:f.kind==='guide'?'Guide':'Concept',
    description:`${f.description} ${f.kind==='guide'?'Reviewed gameplay walkthrough in Help.':'Showcase or concept footage; not a tutorial or proof of current playable content.'} ${duration(facts.files[path]?.seconds)}. Existing manual-play Help listing.`,
    related:['src/ui/help-videos.ts · HELP_VIDEOS','src/ui/app.ts · Help player'],
  },[variant(path,'Existing Help film')]);
});
const musicRows=musicTracks.map(t=>withFiles({
  id:'music:'+t.id,title:t.title,category:'Music metadata',status:'Metadata only',
  description:`${t.genre} · ${t.bpm} BPM · ${t.bars} bars · registered music loop ${duration(t.loopEnd-t.loopStart)}. ${t.id==='menu'?'Home and workshop hubs.':t.id==='loading'?'Standard loading and untimed builds.':'Timed/Get Out jobs.'} Metadata only; no audio preview or download link provided.`,
  related:['src/game/audio-data/tracks.json','src/game/audio-music.ts','src/ui/audio-mapping.ts','public/audio/audio-manifest.json'],
},[variant('public/audio/packs/music/'+t.file,'Music track metadata',undefined,false)]));
const legacyMusicNames=['doors-horn-lovely.mp3','doors-horn-lovely-loading-mix.m4a','saturday-morning-swagger.m4a'] as const;
const legacyMusicRows=legacyMusicNames.map(file=>{
  const fallback=Object.entries(LEGACY_MUSIC_TRACKS).find(([,t])=>t.file===file);
  return withFiles({
    id:'music:legacy-'+file,title:humanise(file.replace(/\.[^.]+$/,'')),category:'Music metadata',status:'Metadata only',
    description:fallback ? `Registered legacy music fallback for ${fallback[0]}; used if the pack route fails, and as a later tune in the running order where listed. Metadata only; no audio preview.`:'Older soundtrack file, played as a later tune in the running order. Metadata only; no audio preview.',
    related:['src/game/audio-music.ts · LEGACY_MUSIC_TRACKS','public/audio/audio-manifest.json'],
  },[variant('public/audio/music/'+file,'Legacy track metadata',undefined,false)]);
});
const rows=[...yardRows,...spotRows,...synthRows,...voiceRows,...crewRows,...followspotRows,...legacyRows,...textOnlyRows,...reactionRows,...archivedReactions,...filmRows,...musicRows,...legacyMusicRows];
/** Catch newly discovered files without inferring an unsupported gameplay role. */
const indexed = new Set(rows.flatMap(row=>row.mediaFiles??[]));
const unclassified=Object.keys(facts.files).filter(file=>!indexed.has(file)).map(file=>withFiles({
  id:'unclassified:'+file,title:file.split('/').at(-1)??file,category:'Films',status:'Registered · unverified',
  description:'Checked-in runtime media file with no classified registry/hook in the inventory. No preview until role is confirmed.',related:['Repository runtime-media tree snapshot'],
},[variant(file,'Unclassified file',undefined,false)]));
export const MEDIA_INDEX: readonly MediaRecord[] = [...rows,...unclassified];
const mediaPaths=MEDIA_INDEX.flatMap(row=>row.mediaFiles??[]);
export const MEDIA_SUMMARY = Object.freeze({
  baseCommit:facts.baseCommit,
  runtimeFiles:Object.keys(facts.files).length,
  uniqueIndexedFiles:new Set(mediaPaths).size,
  logicalRows:MEDIA_INDEX.length,
  jimEvents:voiceRows.length,
  jimTakes:voiceRows.flatMap(row=>row.mediaFiles??[]).length,
  crewLines:crewRows.length,
  crewClips:crewRows.flatMap(row=>row.mediaFiles??[]).length,
  followspotTakes:followspotRows.length,
  legacyPocketClips:legacyRows.length,
  yardSamples:yardRows.length,
  blueprintSpots:spotRows.length,
  synthEvents:synthRows.length,
  textOnlyHooks:textOnlyRows.length,
  currentReactionAssets:reactionRows.length,
  retiredReactionAssets:archivedReactions.length,
  reactionCodecFiles:[...reactionRows,...archivedReactions].flatMap(row=>row.mediaFiles??[]).length,
  guides:filmRows.filter(row=>row.status==='Guide').length,
  concepts:filmRows.filter(row=>row.status==='Concept').length,
  musicMetadata:musicRows.length+legacyMusicRows.length,
  missingFiles:mediaPaths.filter(file=>!present(file)),
  unclassifiedFiles:unclassified.flatMap(row=>row.mediaFiles??[]),
  identicalFilePairs:Object.entries(facts.files).flatMap(([file,fact])=>(fact.duplicateOf??[]).filter(other=>file<other).map(other=>[file,other] as const)),
});
