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

export type GafferPortrait = "welcome" | "cheeky" | "thinking" | "grumpy" | "victory" | "tea";

export interface SubtitleShowOptions {
  caption: string;
  portrait?: GafferPortrait;
  /** Speaker label, e.g. "THE GAFFER". Optional. */
  speaker?: string;
  /** Cue event id, for debug / tests. */
  event?: string;
  /** Cue length in seconds; used for the fallback auto-hide timer. */
  seconds?: number;
  /** False when the cue is delivered as text-only (voice disabled / muted). */
  audible?: boolean;
  /**
   * True while the speech listener still reports this exact cue as active.
   * Used by the fallback auto-hide so a slow/stalled first frame or a long audio
   * start never clears a caption that is still being spoken. The listener's
   * `null` delivery remains the authoritative end.
   */
  stillActive?: () => boolean;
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
  private readonly portraitEl: HTMLImageElement;
  private enabled = true;
  private visible = false;
  private current: SubtitleShowOptions | null = null;
  private until = 0;
  private hideTimer = 0;
  private shownAt = 0;
  private workshopDock: { shift: HTMLElement; scene: HTMLElement; controls: HTMLElement } | null = null;
  private workshopObserver: ResizeObserver | null = null;

  constructor(private readonly host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.id = 'gaffer-subtitle';
    this.el.className = 'audio-subtitle-layer';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.el.setAttribute('aria-atomic', 'true');
    this.el.dataset.visible = 'false';
    this.el.innerHTML = '<img class="audio-subtitle-portrait" width="40" height="40" alt="" decoding="async" hidden /><div class="audio-subtitle-copy"><span class="audio-subtitle-speaker"></span><span class="audio-subtitle-text"></span></div>';
    this.speakerEl = this.el.querySelector<HTMLElement>('.audio-subtitle-speaker')!;
    this.textEl = this.el.querySelector<HTMLElement>('.audio-subtitle-text')!;
    this.portraitEl = this.el.querySelector<HTMLImageElement>(".audio-subtitle-portrait")!;
    host.appendChild(this.el);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearTimer();
      this.visible = false;
      this.el.dataset.visible = 'false';
      this.clearWorkshopDock();
      return;
    }
    // Re-enabling mid-cue: bring the active caption back if it is still running.
    if (this.current && (performance.now() < this.until || this.current.stillActive?.())) this.render(this.current);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Show (or replace) the caption for the active voice cue. */
  show(options: SubtitleShowOptions): void {
    this.current = { ...options };
    this.clearTimer();
    const seconds = Math.max(0.4, Number.isFinite(options.seconds) ? (options.seconds as number) : 2.4);
    this.shownAt = performance.now();
    this.until = this.shownAt + seconds * 1000 + 900;
    this.armFallbackHide(seconds * 1000 + 1000, seconds);
    if (this.enabled) this.render(options);
  }

  /**
   * Safety net only: the engine's speech listener hides the caption the moment
   * audio ends / errors / is interrupted. If playback runs long (slow audio
   * start, first-frame hitch, backgrounded context), do not cut a caption that
   * is still the live cue; re-check after a second, with a hard 25 s+ cap.
   */
  private armFallbackHide(delayMs: number, seconds: number): void {
    this.hideTimer = window.setTimeout(() => {
      this.hideTimer = 0;
      const options = this.current;
      if (options?.stillActive?.() && performance.now() - this.shownAt < (seconds + 25) * 1000) {
        this.armFallbackHide(1000, seconds);
        return;
      }
      this.hide();
    }, Math.max(250, delayMs));
  }

  private render(options: SubtitleShowOptions): void {
    this.speakerEl.textContent = options.speaker ? options.speaker : '';
    this.speakerEl.hidden = !options.speaker;
    this.textEl.textContent = options.caption;
    // Text radio only while no cinematic is visually approved.
    this.portraitEl.hidden = true;
    this.portraitEl.removeAttribute('src');
    this.el.dataset.event = options.event ?? '';
    this.el.dataset.audible = options.audible === false ? 'false' : 'true';
    this.el.dataset.visible = 'true';
    this.visible = true;
    this.dockWorkshopCaption();
  }

  /**
   * The delivery/build logistics jobs use a variable-height scrollable control
   * console, not the older fixed footer. Reserve a real radio strip between
   * their scene and console rather than covering buttons or in-world bays.
   * The persistent live region stays attached to the app (no reparenting).
   */
  private dockWorkshopCaption(): void {
    const shift = this.host.querySelector<HTMLElement>('.bl-shift');
    const scene = shift?.querySelector<HTMLElement>(':scope > .bl-view');
    const controls = shift?.querySelector<HTMLElement>(':scope > .bl-console');
    if (!shift || !scene || !controls || !controls.getClientRects().length) {
      this.clearWorkshopDock();
      return;
    }

    if (this.workshopDock?.shift !== shift) {
      this.clearWorkshopDock();
      this.workshopDock = { shift, scene, controls };
      this.el.dataset.dock = 'workshop';
      shift.dataset.dialogueDocked = 'true';
      this.workshopObserver = new ResizeObserver(() => this.resizeWorkshopDock());
      for (const element of [shift, scene, controls, this.el]) this.workshopObserver.observe(element);
    }
    this.resizeWorkshopDock();
  }

  private resizeWorkshopDock(): void {
    const dock = this.workshopDock;
    if (!dock) return;
    if (!this.visible || !dock.shift.isConnected || !dock.controls.getClientRects().length) {
      this.clearWorkshopDock();
      return;
    }

    // Read the real wrapped caption height. Setting the gap first moves the
    // canvas edge, not the console. Read the console top after layout so both
    // portrait/landscape resize and changing controls stay clear.
    const gap = Math.ceil(this.el.getBoundingClientRect().height) + 16;
    const gapValue = gap + 'px';
    if (dock.shift.style.getPropertyValue('--workshop-radio-gap') !== gapValue) {
      dock.shift.style.setProperty('--workshop-radio-gap', gapValue);
    }
    const bottom = Math.max(0, window.innerHeight - dock.controls.getBoundingClientRect().top) + 8;
    const bottomValue = bottom + 'px';
    if (this.el.style.getPropertyValue('--workshop-radio-bottom') !== bottomValue) {
      this.el.style.setProperty('--workshop-radio-bottom', bottomValue);
    }
  }

  private clearWorkshopDock(): void {
    this.workshopObserver?.disconnect();
    this.workshopObserver = null;
    if (this.workshopDock) {
      delete this.workshopDock.shift.dataset.dialogueDocked;
      this.workshopDock.shift.style.removeProperty('--workshop-radio-gap');
    }
    this.workshopDock = null;
    delete this.el.dataset.dock;
    this.el.style.removeProperty('--workshop-radio-bottom');
  }

  /** Hide immediately (speech ended, failed, interrupted, or settings turned off). */
  hide(): void {
    this.clearTimer();
    this.current = null;
    this.until = 0;
    this.visible = false;
    this.el.dataset.visible = 'false';
    this.el.dataset.event = '';
    this.clearWorkshopDock();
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
