import type { BanterFrequency } from './audio-preferences';

/** Exact approved Jim line; written fallback only if the recording cannot be requested. */
export const PHONE_BANTER = "Oi! Don’t let me catch you with your phone out! Unless you're playing LOAD OUT, obviously.";
export const PHONE_BANTER_EVENT = 'gaffer.v3.ops.banter.phone';
export const PHONE_BANTER_DURATION_MS = 5_200;
export const PHONE_BANTER_COOLDOWN_MS = 5 * 60_000;

export interface WrittenBanterContext {
  mode: BanterFrequency;
  subtitles: boolean;
  voiceEnabled?: boolean;
  idle: boolean;
  hasSpeech: boolean;
  timed: boolean;
  ready: boolean;
  nowMs: number;
  lastShownAtMs: number | null;
  previousOptionalCues: number;
  roll: number;
}

/** Called only at an already-due optional banter slot; no competing second clock. */
export function shouldShowPhoneBanter(c: WrittenBanterContext): boolean {
  if (!(c.mode === 'normal' || c.mode === 'chatty') || (!c.subtitles && !c.voiceEnabled) || !c.idle ||
      c.hasSpeech || c.timed || c.ready || c.previousOptionalCues < 3 || !Number.isFinite(c.nowMs)) return false;
  if (c.lastShownAtMs !== null && c.nowMs - c.lastShownAtMs < PHONE_BANTER_COOLDOWN_MS) return false;
  return c.roll >= 0 && c.roll < (c.mode === 'chatty' ? 0.25 : 0.15);
}
