import type { BanterFrequency } from './audio-preferences';

/**
 * Pure Gaffer dialogue director.
 *
 * This is a faithful implementation of the supplied `gaffer/banter.mjs`
 * semantics, extended with an explicit `force` escape hatch and test hooks.
 * It has no Web Audio / DOM dependencies so it can be unit tested in Node.
 *
 * Rules:
 *  - `off` never plays anything.
 *  - `quiet` excludes optional lines; required (non-optional) lines still play.
 *  - A line cannot repeat before `cooldownSec` has elapsed since it last started.
 *  - After an optional line ends (+ its 0.35 s guard), the next optional line
 *    cannot start for 35 s (normal) or 12 s (chatty). Required lines ignore it.
 *  - The same optional line cannot play twice in a row.
 *  - Highest `priority` among the eligible pool wins; ties are broken with `random`.
 *  - Takes alternate A/B per event, starting on a random take.
 *  - Secret cues carry a 5 minute cooldown in the manifest (still per cue).
 *  - `busy = start + take.seconds + 0.35` prevents overlap even before the
 *    audio element's real `ended` event; the engine adds the real end event as
 *    an additional guard.
 */
export const GAFFER_TAKE_GUARD_SEC = 0.35;
export const GAFFER_JOKE_GAP_NORMAL_SEC = 35;
export const GAFFER_JOKE_GAP_CHATTY_SEC = 12;

export interface GafferTake {
  file: string;
  seconds: number;
}

export interface GafferCue {
  event: string;
  category: string;
  caption: string;
  optional: boolean;
  cooldownSec: number;
  priority: number;
  takes: readonly GafferTake[];
  /** Not present in the supplied pack; reserved for a future explicit rating. */
  mature?: boolean;
}

export interface DirectorChoice {
  event: string;
  caption: string;
  seconds: number;
  /** 0 = take A, 1 = take B (next take cycles for packs with more takes). */
  take: number;
  /** Manifest-relative file, e.g. `A/banter.tea.mp3`. */
  file: string;
  category: string;
  optional: boolean;
}

export interface DirectorChooseOptions {
  /**
   * Interrupt-style override: bypass the busy window, per-cue cooldown, the
   * joke gap and the "no same optional in a row" rule. `off` still returns
   * null and `quiet` still rejects optional lines.
   */
  force?: boolean;
}

export interface GafferDirector {
  choose(
    eligible: readonly string[],
    now: number,
    mode?: BanterFrequency,
    options?: DirectorChooseOptions,
  ): DirectorChoice | null;
  reset(): void;
  /** Monotonic second (in the caller's clock) until which nothing may start. */
  readonly busyUntil: number;
  readonly previousEvent: string;
  readonly nextJokeAt: number;
  readonly lastPlayedAt: ReadonlyMap<string, number>;
  readonly takeByEvent: ReadonlyMap<string, number>;
}

function clampIndex(value: number, length: number): number {
  if (!Number.isFinite(value) || length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, Math.floor(value)));
}

/**
 * Create one director per game session. Supply a monotonic clock in seconds to
 * `choose` (the engine uses `performance.now() / 1000`).
 */
export function createGafferDirector(
  cues: readonly GafferCue[],
  random: () => number = Math.random,
): GafferDirector {
  const db = new Map<string, GafferCue>();
  for (const cue of cues) {
    if (cue && typeof cue.event === 'string' && !db.has(cue.event)) db.set(cue.event, cue);
  }
  const last = new Map<string, number>();
  const takes = new Map<string, number>();
  let busy = 0;
  let nextJoke = 0;
  let previous = '';

  function choose(
    eligible: readonly string[],
    now: number,
    mode: BanterFrequency = 'normal',
    options: DirectorChooseOptions = {},
  ): DirectorChoice | null {
    if (mode === 'off') return null;
    const force = options.force === true;
    if (!force && now < busy) return null;
    if (!Array.isArray(eligible) || eligible.length === 0) return null;

    const seen = new Set<string>();
    const pool: GafferCue[] = [];
    for (const id of eligible) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      seen.add(id);
      const cue = db.get(id);
      if (!cue || !Array.isArray(cue.takes) || cue.takes.length === 0) continue;
      const takeDuration = cue.takes[0]?.seconds;
      if (typeof takeDuration !== 'number' || !Number.isFinite(takeDuration) || takeDuration <= 0) continue;
      if (!force) {
        const lastAt = last.get(cue.event);
        if (lastAt !== undefined && now - lastAt < cue.cooldownSec) continue;
        if (cue.optional && (mode === 'quiet' || now < nextJoke || previous === cue.event)) continue;
      } else if (cue.optional && mode === 'quiet') {
        continue;
      }
      pool.push(cue);
    }
    if (pool.length === 0) return null;

    const rank = Math.max(...pool.map((cue) => cue.priority));
    const best = pool.filter((cue) => cue.priority === rank);
    const cue = best[clampIndex(random() * best.length, best.length)];

    const takeCount = cue.takes.length;
    let take: number;
    if (takes.has(cue.event)) {
      take = ((takes.get(cue.event) as number) + 1) % takeCount;
    } else {
      take = clampIndex(random() * takeCount, takeCount);
    }
    takes.set(cue.event, take);
    previous = cue.event;
    last.set(previous, now);

    const file = cue.takes[take] ?? cue.takes[0];
    busy = now + file.seconds + GAFFER_TAKE_GUARD_SEC;
    if (cue.optional) {
      nextJoke = busy + (mode === 'chatty' ? GAFFER_JOKE_GAP_CHATTY_SEC : GAFFER_JOKE_GAP_NORMAL_SEC);
    }
    return {
      event: cue.event,
      caption: cue.caption,
      seconds: file.seconds,
      take,
      file: file.file,
      category: cue.category,
      optional: cue.optional,
    };
  }

  function reset(): void {
    last.clear();
    takes.clear();
    busy = 0;
    nextJoke = 0;
    previous = '';
  }

  return {
    choose,
    reset,
    get busyUntil() {
      return busy;
    },
    get previousEvent() {
      return previous;
    },
    get nextJokeAt() {
      return nextJoke;
    },
    get lastPlayedAt() {
      return last;
    },
    get takeByEvent() {
      return takes;
    },
  };
}

/** Alias mirroring the supplied `banter.mjs` export name. */
export const director = createGafferDirector;

/** True for the pack's five secret / easter-egg lines (or an explicitly mature cue). */
export function isSecretOrMatureCue(cue: Pick<GafferCue, 'event' | 'category' | 'mature'>): boolean {
  return cue.mature === true || cue.category === 'secret' || cue.event.startsWith('secret.');
}

/**
 * Remove secret / mature cues from an eligibility list when family-friendly
 * mode is on. Unknown ids are left for the director to ignore. The pack has no
 * explicit language, so the five `secret.*` easter eggs are the only gated set;
 * wiring can pass `familyFriendly: false` to `requestVoice` for cues it has
 * gated itself (e.g. `secret.tea` on a third tea break).
 */
export function filterEligibleByFamilyFriendly(
  cues: readonly GafferCue[],
  eligible: readonly string[],
  familyFriendly: boolean,
): string[] {
  if (!familyFriendly) return [...eligible];
  const byEvent = new Map<string, GafferCue>();
  for (const cue of cues) byEvent.set(cue.event, cue);
  return eligible.filter((id) => {
    const cue = byEvent.get(id);
    if (!cue) return true;
    return !isSecretOrMatureCue(cue);
  });
}

export interface GafferManifestIssue {
  index: number;
  event: string;
  problem: string;
}

/**
 * Structural validation for cues.json (content-independent, usable in browser
 * and Node). File existence is verified by tests against the public pack.
 */
export function validateGafferCues(cues: readonly GafferCue[]): GafferManifestIssue[] {
  const issues: GafferManifestIssue[] = [];
  const seen = new Set<string>();
  cues.forEach((cue, index) => {
    const event = cue?.event ?? '';
    if (!event) issues.push({ index, event, problem: 'missing event id' });
    if (seen.has(event)) issues.push({ index, event, problem: 'duplicate event id' });
    seen.add(event);
    if (typeof cue.caption !== 'string' || !cue.caption.trim()) {
      issues.push({ index, event, problem: 'missing caption' });
    }
    if (typeof cue.priority !== 'number' || !Number.isFinite(cue.priority)) {
      issues.push({ index, event, problem: 'invalid priority' });
    }
    if (typeof cue.cooldownSec !== 'number' || !Number.isFinite(cue.cooldownSec) || cue.cooldownSec < 0) {
      issues.push({ index, event, problem: 'invalid cooldownSec' });
    }
    if (!Array.isArray(cue.takes) || cue.takes.length === 0) {
      issues.push({ index, event, problem: 'no takes' });
      return;
    }
    for (const take of cue.takes) {
      if (!take || typeof take.file !== 'string' || !take.file) {
        issues.push({ index, event, problem: 'take without file' });
      }
      if (typeof take.seconds !== 'number' || !Number.isFinite(take.seconds) || take.seconds <= 0) {
        issues.push({ index, event, problem: `invalid take duration ${String(take?.seconds)}` });
      }
    }
  });
  return issues;
}
