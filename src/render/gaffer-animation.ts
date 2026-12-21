/**
 * Gaffer performance helpers: seeded randomness, an irregular blink scheduler
 * and a priority reaction queue. Pure (no Three.js / DOM) so the timing rules
 * are deterministic and unit-testable without a WebGL context.
 */

export const GAFFER_REACTIONS = ['idle', 'wave', 'cheer', 'point', 'nod', 'shrug'] as const;

/** Reaction names kept from the original rig API: idle, wave, cheer, point, nod, shrug. */
export type GafferReactionName = (typeof GAFFER_REACTIONS)[number];

/**
 * Higher wins. Cheer and wave are greetings/celebrations, so they interrupt a
 * small gesture; a nod or shrug waits its turn behind a bigger one.
 */
export const REACTION_PRIORITY: Readonly<Record<GafferReactionName, number>> = {
  idle: 0,
  nod: 1,
  shrug: 2,
  point: 3,
  wave: 4,
  cheer: 5,
};

/** At most this many lower-priority gestures wait behind the current one. */
export const MAX_REACTION_QUEUE = 2;
/** A queued gesture older than this is stale and is dropped. */
export const REACTION_QUEUE_TTL = 2.5;

export interface ReactionQueueItem {
  reaction: GafferReactionName;
  duration: number;
}

export interface ReactionSnapshot {
  current: GafferReactionName;
  /** Seconds left on the current reaction (0 when idle). */
  remaining: number;
  /** Total length of the current reaction as started/refreshed. */
  duration: number;
  priority: number;
  queued: readonly ReactionQueueItem[];
  /** Bumps whenever the active reaction changes (preemption or promotion from the queue). */
  generation: number;
}

interface WaitingReaction extends ReactionQueueItem {
  waited: number;
}

/**
 * Priority reaction queue.
 *  - same reaction while active: refresh/extend it, never restart the motion;
 *  - higher priority: preempt immediately (the caller's smoothed pose avoids a snap);
 *  - lower priority: wait in a small FIFO queue (with stale entries dropped);
 *  - idle: start at once.
 */
export class ReactionController {
  private current: GafferReactionName = 'idle';
  private remaining = 0;
  private span = 0;
  private queue: WaitingReaction[] = [];
  private generation = 0;

  get currentReaction(): GafferReactionName {
    return this.current;
  }

  /** True while a reaction owns the pose (including a queued game still waiting). */
  get busy(): boolean {
    return this.current !== 'idle';
  }

  react(reaction: GafferReactionName, duration = 1.4): void {
    const safeDuration = Math.max(0.05, Math.min(12, Number.isFinite(duration) ? duration : 1.4));
    if (reaction === 'idle') {
      this.reset();
      return;
    }
    if (this.current !== 'idle' && this.remaining > 0) {
      if (this.current === reaction) {
        // Refresh the same gesture without restarting its motion.
        this.remaining = Math.max(this.remaining, safeDuration);
        this.span = Math.max(this.span, this.remaining);
        if (this.queue.length) this.queue = this.queue.filter((item) => item.reaction !== reaction);
        return;
      }
      const incoming = REACTION_PRIORITY[reaction];
      const active = REACTION_PRIORITY[this.current];
      if (incoming >= active) {
        // Higher priority preempts; stale lower/equal-priority waiting gestures are dropped.
        if (this.queue.length) {
          this.queue = this.queue.filter((item) => item.reaction !== reaction && REACTION_PRIORITY[item.reaction] > incoming);
        }
        this.start(reaction, safeDuration);
        return;
      }
      // Lower priority: wait for the current gesture, keeping the strongest waiters.
      const existing = this.queue.find((item) => item.reaction === reaction);
      if (existing) {
        existing.duration = Math.max(existing.duration, safeDuration);
        return;
      }
      if (this.queue.length >= MAX_REACTION_QUEUE) {
        let weakest = 0;
        for (let i = 1; i < this.queue.length; i += 1) {
          if (REACTION_PRIORITY[this.queue[i].reaction] < REACTION_PRIORITY[this.queue[weakest].reaction]) weakest = i;
        }
        if (incoming <= REACTION_PRIORITY[this.queue[weakest].reaction]) return;
        this.queue.splice(weakest, 1);
      }
      this.queue.push({ reaction, duration: safeDuration, waited: 0 });
      return;
    }
    this.start(reaction, safeDuration);
  }

  private start(reaction: GafferReactionName, duration: number): void {
    this.current = reaction;
    this.remaining = duration;
    this.span = duration;
    this.generation += 1;
  }

  /** Advance timers. Returns the active reaction after expiry/promotion. */
  update(dt: number): GafferReactionName {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (this.current === 'idle') return this.current;
    if (this.queue.length) {
      for (const item of this.queue) item.waited += step;
      this.queue = this.queue.filter((item) => item.waited <= REACTION_QUEUE_TTL);
    }
    this.remaining -= step;
    if (this.remaining > 0) return this.current;
    const next = this.queue.shift();
    if (next) {
      this.start(next.reaction, next.duration);
    } else {
      this.current = 'idle';
      this.remaining = 0;
      this.span = 0;
    }
    return this.current;
  }

  /** Drop the active gesture and everything queued. */
  reset(): void {
    if (this.current !== 'idle') this.generation += 1;
    this.current = 'idle';
    this.remaining = 0;
    this.span = 0;
    this.queue = [];
  }

  snapshot(): ReactionSnapshot {
    return {
      current: this.current,
      remaining: Math.max(0, this.remaining),
      duration: this.span,
      priority: REACTION_PRIORITY[this.current],
      queued: this.queue.map(({ reaction, duration }) => ({ reaction, duration })),
      generation: this.generation,
    };
  }
}

// ---------------------------------------------------------------------------
// Seeded randomness + blinking
// ---------------------------------------------------------------------------

/** Small deterministic PRNG (mulberry32) so animation tests are reproducible. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BlinkEvent {
  /** Seconds on the rig clock when the eyelid starts closing. */
  at: number;
  duration: number;
  kind: 'blink' | 'double';
}

/** Shared default seed: fixed so every run (and every test) sees the same idle life. */
export const DEFAULT_GAFFER_SEED = 0x51f15e;
export const BLINK_DURATION = 0.14;
/** Eyelid scale at the bottom of a blink (14% of normal height, as before). */
export const BLINK_CLOSED_SCALE = 0.14;

function smooth(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

/** 0..1 eyelid closure for a raw blink curve (closes in ~38% of the blink, opens slower). */
export function blinkCurve(progress: number): number {
  if (!(progress > 0) || progress >= 1) return 0;
  return progress < 0.38 ? smooth(progress / 0.38) : 1 - smooth((progress - 0.38) / 0.62);
}

/** Closure amount 0..1 at `time` across a list of blink events. */
export function blinkAmountAt(events: readonly BlinkEvent[], time: number): number {
  if (!Number.isFinite(time)) return 0;
  let amount = 0;
  for (const event of events) {
    if (time < event.at || time > event.at + event.duration) continue;
    const value = blinkCurve((time - event.at) / event.duration);
    if (value > amount) amount = value;
  }
  return amount;
}

/**
 * Irregular blink timer. Intervals are drawn from a lumpy distribution
 * (2.6-5.0 s usual, occasionally a quick 1.7-2.4 s blink or a longer 5.0-6.7 s
 * pause) and about one in six blinks is a double blink. Never metronomic: two
 * consecutive gaps are practically never equal.
 */
export class BlinkScheduler {
  private readonly rng: () => number;
  private events: BlinkEvent[] = [];
  private nextAt: number;

  constructor(seed: number = DEFAULT_GAFFER_SEED) {
    this.rng = mulberry32(seed);
    this.nextAt = 1.1 + this.rng() * 1.7;
  }

  private pushNext(): void {
    const at = this.nextAt;
    this.events.push({ at, duration: BLINK_DURATION * (0.88 + this.rng() * 0.3), kind: 'blink' });
    if (this.rng() < 0.16) {
      this.events.push({ at: at + 0.27 + this.rng() * 0.05, duration: 0.11 + this.rng() * 0.03, kind: 'double' });
    }
    const roll = this.rng();
    const gap = roll < 0.14 ? 1.7 + this.rng() * 0.7 : roll < 0.28 ? 5.0 + this.rng() * 1.7 : 2.6 + this.rng() * 2.4;
    this.nextAt = at + gap;
  }

  /** Ensure at least `count` events are scheduled (used by tests and diagnostics). */
  ensureEventCount(count: number): readonly BlinkEvent[] {
    let guard = 0;
    while (this.events.length < count && guard < count * 4 + 8) {
      this.pushNext();
      guard += 1;
    }
    return this.events;
  }

  private ensureThrough(time: number): void {
    let guard = 0;
    while (this.nextAt <= time + 4 && guard < 1000) {
      this.pushNext();
      guard += 1;
    }
    // Keep memory bounded on long sessions; older blinks are long finished.
    if (this.events.length > 64) this.events = this.events.slice(-48);
  }

  /** Eyelid closure 0..1 at `time` (schedules future blinks lazily). */
  amountAt(time: number): number {
    if (!Number.isFinite(time)) return 0;
    this.ensureThrough(time);
    return blinkAmountAt(this.events, time);
  }

  /** Events currently scheduled (debug/tests). */
  getEvents(): readonly BlinkEvent[] {
    return this.events;
  }
}

/** First `count` blinks for a seed (pure helper for tests and diagnostics). */
export function generateBlinkSchedule(seed: number, count: number): BlinkEvent[] {
  const scheduler = new BlinkScheduler(seed);
  return [...scheduler.ensureEventCount(count)].slice(0, count).map((event) => ({ ...event }));
}
