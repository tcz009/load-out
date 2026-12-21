/**
 * App-level dialogue caption layer for the Gaffer 100 voice pack.
 *
 * One persistent aria-live="polite" region lives above every screen (including
 * the Forklift Frenzy and Truss Master overlays). It only ever shows the
 * currently playing voice cue's caption; the legacy Gaffer speech bubble in
 * the dock stays reserved for non-voice guidance and hints.
 *
 * Subtitles are optional: `setEnabled(false)` hides the layer immediately and
 * future captions stay hidden, while spoken audio may continue.
 */

export interface SubtitleShowOptions {
  caption: string;
  /** Speaker label, e.g. "THE GAFFER". Optional. */
  speaker?: string;
  /** Cue event id, for debug / tests. */
  event?: string;
  /** Cue length in seconds; used for the fallback auto-hide timer. */
  seconds?: number;
  /** False when the cue is delivered as text-only (voice disabled / muted). */
  audible?: boolean;
}

export interface SubtitleState {
  enabled: boolean;
  visible: boolean;
  event: string | null;
  caption: string;
  speaker: string;
  audible: boolean;
  /** performance.now() timestamp when the current caption auto-hides, or 0. */
  until: number;
}

export class SubtitleLayer {
  readonly el: HTMLElement;
  private readonly speakerEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private enabled = true;
  private visible = false;
  private current: SubtitleShowOptions | null = null;
  private until = 0;
  private hideTimer = 0;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.id = 'gaffer-subtitle';
    this.el.className = 'audio-subtitle-layer';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.el.setAttribute('aria-atomic', 'true');
    this.el.dataset.visible = 'false';
    this.el.innerHTML = '<span class="audio-subtitle-speaker"></span><span class="audio-subtitle-text"></span>';
    this.speakerEl = this.el.querySelector<HTMLElement>('.audio-subtitle-speaker')!;
    this.textEl = this.el.querySelector<HTMLElement>('.audio-subtitle-text')!;
    host.appendChild(this.el);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearTimer();
      this.visible = false;
      this.el.dataset.visible = 'false';
      return;
    }
    // Re-enabling mid-cue: bring the active caption back if it is still running.
    if (this.current && performance.now() < this.until) this.render(this.current);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Show (or replace) the caption for the active voice cue. */
  show(options: SubtitleShowOptions): void {
    this.current = { ...options };
    this.clearTimer();
    const seconds = Math.max(0.4, Number.isFinite(options.seconds) ? (options.seconds as number) : 2.4);
    this.until = performance.now() + seconds * 1000 + 900;
    // Fallback only: the engine's speech listener hides this the moment audio ends.
    this.hideTimer = window.setTimeout(() => this.hide(), seconds * 1000 + 1000);
    if (this.enabled) this.render(options);
  }

  private render(options: SubtitleShowOptions): void {
    this.speakerEl.textContent = options.speaker ? options.speaker : '';
    this.speakerEl.hidden = !options.speaker;
    this.textEl.textContent = options.caption;
    this.el.dataset.event = options.event ?? '';
    this.el.dataset.audible = options.audible === false ? 'false' : 'true';
    this.el.dataset.visible = 'true';
    this.visible = true;
  }

  /** Hide immediately (speech ended, failed, interrupted, or settings turned off). */
  hide(): void {
    this.clearTimer();
    this.current = null;
    this.until = 0;
    this.visible = false;
    this.el.dataset.visible = 'false';
    this.el.dataset.event = '';
    // Clear the live region so screen readers do not re-announce a stale caption.
    this.textEl.textContent = '';
    this.speakerEl.textContent = '';
  }

  private clearTimer(): void {
    if (this.hideTimer) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = 0;
    }
  }

  getState(): SubtitleState {
    return {
      enabled: this.enabled,
      visible: this.visible,
      event: this.current?.event ?? null,
      caption: this.current?.caption ?? '',
      speaker: this.current?.speaker ?? '',
      audible: this.current ? this.current.audible !== false : false,
      until: this.until,
    };
  }
}
