import type { AudioEngine } from './audio';
import type { CrewLineId } from './crew-speakers';

/**
 * Who speaks where, by line id. Only people who already belong to that job, and
 * only lines that are true at that moment: this is chat, never an instruction.
 */
export const CREW_PLACES = {
  /** The crew on the bay, half way through an untimed load. */
  loading: { title: 'Truck loading levels', lines: { 'half-odd': 'terry-waiting', 'half-even': 'jake-start' } },
  /** Colin drives the delivery, Mick has the forklift, Rosa the bar. */
  restock: { title: 'Fizzy Pop Run', lines: { parked: 'colin-start', carrying: 'mick-start', waiting: 'rosa-waiting', stocked: 'rosa-well-done', leaving: 'colin-finish', 'bar-open': 'rosa-start' } },
  /** Terry sets out the kit, Lee works the barrier. */
  'car-park': { title: 'Car Park', lines: { setup: 'terry-start', cars: 'lee-hello', gate: 'lee-start', empty: 'lee-finish', tidy: 'lee-well-done' } },
  barrier: { title: 'Barrier Crew shifts', lines: { begin: 'terry-start', 'half-pair': 'jake-well-done', 'half-solo': 'terry-well-done', returned: 'terry-finish' } },
  'artic-unload': { title: 'Artic dolly unload', lines: { paired: 'jake-start', loaded: 'terry-finish' } },
  /** Sam is the safety officer, so speaks once the build is signed off. */
  logistics: { title: 'Full barrier deliveries', lines: { truck: 'colin-start', signed: 'sam-well-done', strike: 'jake-waiting', away: 'terry-finish' } },
  forklift: { title: 'Forklift Frenzy', lines: { settled: 'mick-start' } },
  riverside: { title: 'Riverside pyro', lines: { kit: 'pyro-hello', ready: 'pyro-waiting', after: 'pyro-well-done', done: 'pyro-finish' } },
  'stadium-pyro': { title: 'Stadium pyro', lines: { kit: 'pyro-hello', ready: 'pyro-waiting', after: 'pyro-well-done', done: 'pyro-finish' } },
  'ped-entry': { title: 'Festival Entry Lanes', lines: { guests: 'steward-start' } },
  'main-stage': { title: 'Main stage and festival site', lines: { tea: 'rosa-hello', show: 'dj-start', egress: 'dj-finish' } },
  soundcheck: { title: 'Soundcheck', lines: { first: 'sound-start', buzz: 'sound-careful', ready: 'sound-well-done', signed: 'maya-well-done', gates: 'maya-start' } },
  /** Rule 62: whoever turns up at the end of these jobs, and what they say. */
  'pit-team': { title: 'Stage Barriers · The Pit Team', lines: { 'show-called': 'maya-start' } },
  'truss-hoists': { title: 'Truss and Hoists', lines: { 'rigger-down': 'rigger-finish' } },
  'flooring-crew': { title: 'Flooring Crew', lines: { 'first-vehicle': 'colin-hello', 'safety-nod': 'sam-well-done', 'safety-word': 'sam-careful' } },
  'stadium-end': { title: 'Stadium changeover, the no-crane end', lines: { 'end-clear': 'jake-finish' } },
  'cable-crew': { title: 'Cable Crew', lines: { 'gate-open': 'lee-start' } },
  'band-changeover': { title: 'Band Changeover', lines: { 'the-go': 'maya-start', 'act-on': 'dj-start' } },
  'rubbish-round': { title: 'Rubbish Round', lines: { 'last-orders': 'rosa-finish' } },
  'chair-clear-up': { title: 'Chair Clear-up', lines: { 'last-look': 'sam-finish' } },
  'rig-prep': { title: 'Rigging Prep', lines: { begin: 'rigger-hello' } },
  festival: { title: 'Living festival', lines: { begin: 'maya-start', gates: 'lee-start', 'stage-done': 'maya-well-done', 'site-done': 'sam-well-done', 'first-aid': 'medic-start', end: 'maya-finish' } },
} as const satisfies Record<string, { title: string; lines: Record<string, CrewLineId> }>;

export type CrewPlace = keyof typeof CREW_PLACES;
export type CrewMoment<P extends CrewPlace> = keyof (typeof CREW_PLACES)[P]['lines'] & string;

export const crewLineAt = <P extends CrewPlace>(place: P, moment: CrewMoment<P>): string =>
  (CREW_PLACES[place].lines as Record<string, string>)[moment];

/** Every place a line is used, for the media index: "Fizzy Pop Run (parked)". */
export const crewLineUses = (id: string): string[] =>
  Object.values(CREW_PLACES).flatMap(({ title, lines }) => Object.entries(lines).filter(([, line]) => line === id).map(([moment]) => `${title} (${moment.replace(/-/g, ' ')})`));

/** Jim goes first: a job's own line starts within a moment of the same step. */
export const CREW_FIRST_WAIT_MS = 1200;
export const CREW_RETRY_MS = 500;
/** A line that found no gap by now has lost its moment and is dropped. */
export const CREW_WINDOW_MS = 12_000;

type Engine = Pick<AudioEngine, 'requestVoice' | 'getVoiceState' | 'stopVoice'>;

/**
 * One per job. Each moment speaks at most once a shift. It waits a few seconds
 * for a quiet gap, never forces its way in, and holds up nothing: the engine
 * decides everything about settings, spacing and who has the floor.
 */
export class CrewChat<P extends CrewPlace> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly used = new Set<string>();
  private spoken: string | null = null;
  private live = true;

  constructor(private readonly audio: Engine, private readonly place: P) {}

  /** `still` is asked before each try, so a stale line is never spoken late. */
  at(moment: CrewMoment<P>, still: () => boolean = () => true): void {
    if (!this.live || this.used.has(moment)) return;
    this.used.add(moment);
    this.cancel();
    const event = crewLineAt(this.place, moment);
    let left = Math.floor((CREW_WINDOW_MS - CREW_FIRST_WAIT_MS) / CREW_RETRY_MS);
    const attempt = (): void => {
      this.timer = null;
      if (!this.live || !still()) return;
      try {
        if (this.audio.requestVoice([event])) {
          this.spoken = event;
          return;
        }
      } catch {
        return; // Chat must never break a job.
      }
      if (left-- > 0) this.timer = setTimeout(attempt, CREW_RETRY_MS);
    };
    this.timer = setTimeout(attempt, CREW_FIRST_WAIT_MS);
  }

  /** The shift starts again: drop what is waiting and let every moment count afresh. */
  reset(): void {
    this.cancel();
    this.used.clear();
    const spoken = this.spoken;
    this.spoken = null;
    if (!spoken) return;
    try {
      if (this.audio.getVoiceState().currentEvent === spoken) this.audio.stopVoice();
    } catch {
      // The engine may already be gone.
    }
  }

  destroy(): void {
    this.live = false;
    this.reset();
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
