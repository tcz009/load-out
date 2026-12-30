import type { GafferCue } from './audio-director';
import { BAR_ROSA, DELIVERY_COLIN, FORKLIFT_MICK, SHOW_CONTROL_CORE, SITE_TERRY, WELFARE_NIA } from '../living-festival/crew-roster';
import crewVoicesJson from './audio-data/crew-voices.json';

/**
 * The crew who speak besides Jim. Every line is optional chat: Jim's work
 * instructions, warnings and the player's settings always come first.
 *
 * `audio-data/crew-voices.json` is the only place that holds their words, files,
 * lengths and hashes. Never edit it by hand: `npm run crew-voices:import`
 * writes it from the private voice index.
 */
export const GAFFER_SPEAKER = 'gaffer';

/** A line id from the data file, such as `terry-start`. It is also the cue's event id. */
export type CrewLineId = keyof typeof crewVoicesJson;

export type CrewSpeakerId =
  | 'terry' | 'rosa' | 'jake' | 'maya' | 'lee' | 'sam' | 'colin' | 'mick'
  | 'steward' | 'dj' | 'medic' | 'rigger' | 'pyro' | 'sound';

export interface CrewSpeaker {
  id: CrewSpeakerId;
  /** Stable person id shared with the living festival and the work boards. */
  person: string;
  /** Empty for the people known by their job alone. */
  name: string;
  role: string;
}

const known = (id: CrewSpeakerId, who: { id: string; name: string; role: string }): CrewSpeaker => ({ id, person: who.id, name: who.name, role: who.role });
const byRole = (id: CrewSpeakerId, role: string): CrewSpeaker => ({ id, person: `crew-${id}`, name: '', role });

export const CREW_SPEAKERS: Readonly<Record<CrewSpeakerId, CrewSpeaker>> = {
  terry: known('terry', SITE_TERRY),
  rosa: known('rosa', BAR_ROSA),
  jake: { id: 'jake', person: 'site-jake', name: 'Jake', role: 'Site crew' },
  maya: known('maya', SHOW_CONTROL_CORE[1]),
  lee: known('lee', SHOW_CONTROL_CORE[3]),
  sam: known('sam', SHOW_CONTROL_CORE[2]),
  colin: known('colin', DELIVERY_COLIN),
  mick: known('mick', FORKLIFT_MICK),
  steward: byRole('steward', 'Steward'),
  dj: byRole('dj', 'DJ'),
  medic: known('medic', { ...WELFARE_NIA, role: 'Medic' }),
  rigger: byRole('rigger', 'Rigger'),
  pyro: byRole('pyro', 'Pyro crew'),
  sound: byRole('sound', 'Sound engineer'),
};

/** One row of the data file. With no recording yet, the last three are null and the line is caption only. */
export interface CrewVoiceLine {
  person: string;
  words: string;
  file: string | null;
  seconds: number | null;
  sha256: string | null;
}

export interface CrewCue extends GafferCue {
  speaker: CrewSpeakerId;
  /** `audio/packs/crew/` file with its version token, or null while nobody has recorded it. */
  recording: string | null;
}

export const CREW_VOICE_LINES: Readonly<Record<string, CrewVoiceLine>> = crewVoicesJson;

const CREW_COOLDOWN_SEC = 240;
/** How long a caption nobody has recorded stays up. */
const readingSeconds = (words: string): number => Math.max(1.6, words.split(/\s+/).length / 2.7 + 0.5);

export function crewCueFrom(id: string, line: CrewVoiceLine): CrewCue {
  return {
    event: id,
    speaker: line.person as CrewSpeakerId,
    category: 'crew-chat',
    caption: line.words,
    optional: true,
    cooldownSec: CREW_COOLDOWN_SEC,
    priority: 1,
    takes: [{ file: line.file ?? '', seconds: line.seconds ?? readingSeconds(line.words) }],
    // The hash is part of the address, so a changed recording is fetched again
    // instead of the copy a player already has saved.
    recording: line.file && line.sha256 ? `${line.file}?v=${line.sha256.slice(0, 12)}` : null,
  };
}

export const CREW_SPEAKER_CUES: readonly CrewCue[] = Object.entries(CREW_VOICE_LINES).map(([id, line]) => crewCueFrom(id, line));
const CUE_BY_EVENT: ReadonlyMap<string, CrewCue> = new Map(CREW_SPEAKER_CUES.map((cue) => [cue.event, cue]));
export const crewCue = (event: string): CrewCue | undefined => CUE_BY_EVENT.get(event);

/** The name over the caption: "TERRY · SITE CREW", or "DJ" for a job title alone. */
export function crewLabel(speaker: CrewSpeakerId): string {
  const { name, role } = CREW_SPEAKERS[speaker];
  return (name ? `${name} · ${role}` : role).toUpperCase();
}
