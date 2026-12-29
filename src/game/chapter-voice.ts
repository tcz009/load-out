import type { AudioEngine } from './audio';
import { GAFFER_SPEAKER, crewLabel } from './crew-speakers';
import type { NyePhase } from '../nye/nye-state';
import type { Phase as DronePhase } from '../drone/drone-state';
import type { Phase as PontoonPhase } from '../pontoon/pontoon-state';

/**
 * ONLY approved, registered Jim recordings whose actual words fit the chapter.
 * Null deliberately means a written crew brief, not a substitute recording.
 */
export const CHAPTER_CUES = {
  nye: {
    unload: 'tutorial.select',
    pods: 'tutorial.zoom',
    ready: 'truss.match',
    show: 'placement.perfect',
    strike: null,
    pack: null,
    dispatch: 'tutorial.finish',
    complete: 'reward.finish',
  } satisfies Record<NyePhase, string | null>,
  drone: {
    unload: 'tutorial.select',
    sort: null,
    brief: 'truss.match',
    show: 'placement.perfect',
    strike: null,
    dispatch: 'tutorial.finish',
    complete: 'reward.finish',
  } satisfies Record<DronePhase, string | null>,
  pontoon: {
    unload: 'truss.start',
    platform: 'tutorial.plan',
    dress: 'tutorial.select',
    ready: 'truss.done',
    show: 'placement.perfect',
    strike: null,
    dispatch: 'tutorial.finish',
    complete: 'reward.finish',
  } satisfies Record<PontoonPhase, string | null>,
} as const;

type Engine = Pick<AudioEngine, 'hasVoiceCue' | 'requestVoice' | 'getVoiceState' | 'stopVoice'>;
type Subtitle = Pick<HTMLElement, 'hidden' | 'textContent'>;

/**
 * One registered delivery per phase. Engine still owns speech preference gates,
 * family-friendly filtering, cooldown, ducking, and text-only error fallback.
 * The chapter owns only its own subtitle and scheduled retries. Phase changes
 * drop obsolete speech, and never enqueue stale lines or force a new delivery.
 */
export class ChapterVoice {
  private phase: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private owned: { event: string; serial: number } | null = null;
  private live = true;

  constructor(private readonly audio: Engine, private readonly subtitle: Subtitle) {
    this.clearSubtitle();
  }

  enter(phase: string, event: string | null): void {
    if (!this.live || this.phase === phase) return;
    this.reset();
    this.phase = phase;
    if (!event || !this.audio.hasVoiceCue(event)) return;

    const attempt = (remaining: number) => {
      if (!this.live || this.phase !== phase) return;
      try {
        const state = this.audio.getVoiceState();
        if (state.mode === 'off' || (!state.voiceEnabled && !state.subtitles)) return;
        if (state.busy) {
          // Bounded wait for the director's prior guard / actual ended event.
          if (remaining > 0) this.later(() => attempt(remaining - 1), 150);
          return;
        }
        const delivery = this.audio.requestVoice([event]);
        if (!delivery) return; // filtered/cooldown/hidden; no alternative cue
        this.owned = { event: delivery.event, serial: this.audio.getVoiceState().deliveries };
        this.updateSubtitle();
      } catch {
        this.clearSubtitle(); // the separate crew brief remains usable
      }
    };
    // Let the constructor's overlay activation and layout settle before speech.
    this.later(() => attempt(60), 100);
  }

  /** An incidental reaction uses the same non-intercepting subtitle and speech
   * bus, but never interrupts or queues behind a chapter instruction. */
  react(events: readonly string[], options?: Parameters<AudioEngine['requestVoice']>[1]): ReturnType<AudioEngine['requestVoice']> {
    if (!this.live || this.timer !== null || this.owned) return null;
    try {
      if (this.audio.getVoiceState().busy) return null;
      const delivery = options ? this.audio.requestVoice(events, options) : this.audio.requestVoice(events);
      if (!delivery) return null;
      this.owned = { event: delivery.event, serial: this.audio.getVoiceState().deliveries };
      this.updateSubtitle();
      return delivery;
    } catch { return null; }
  }

  private later(fn: () => void, ms: number) {
    this.timer = setTimeout(() => { this.timer = null; fn(); }, ms);
  }

  private updateSubtitle() {
    if (!this.live || !this.owned) return;
    const state = this.audio.getVoiceState();
    if (!state.active || state.currentEvent !== this.owned.event || state.deliveries !== this.owned.serial) {
      this.owned = null;
      this.clearSubtitle();
      return;
    }
    const visible = state.subtitles && !!state.currentCaption;
    const text = visible ? (state.speaker && state.speaker !== GAFFER_SPEAKER ? crewLabel(state.speaker) : 'GAFFER') + ' · ' + state.currentCaption : '';
    if (this.subtitle.textContent !== text) this.subtitle.textContent = text;
    this.subtitle.hidden = !visible;
    this.later(() => this.updateSubtitle(), 100);
  }

  private clearSubtitle() { this.subtitle.hidden = true; this.subtitle.textContent = ''; }

  reset(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const owned = this.owned;
    this.owned = null;
    this.phase = null;
    if (owned) {
      const state = this.audio.getVoiceState();
      if (state.active && state.currentEvent === owned.event && state.deliveries === owned.serial) this.audio.stopVoice();
    }
    this.clearSubtitle();
  }

  destroy(): void { this.live = false; this.reset(); }
}
