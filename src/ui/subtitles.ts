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

import { captionTop, type CaptionBox } from './caption-placement';

export type GafferPortrait = "welcome" | "cheeky" | "thinking" | "grumpy" | "victory" | "tea";

export interface SubtitleShowOptions {
  caption: string;
  portrait?: GafferPortrait;
  /** Speaker label, e.g. "THE GAFFER". Optional. */
  speaker?: string;
  /** Crew member id when it is not Jim talking. */
  crew?: string;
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

/** Overlays whose own stylesheet reserves a caption slot. */
const OWN_CAPTION_SLOT = ['overlay-forklift', 'overlay-truss', 'overlay-showroom', 'overlay-telehandler'];
const CAPTION_CONTROLS = 'button,a[href],input,select,textarea,summary,[role="button"],[role="slider"],[class*="stick"]';
const CAPTION_TEXT = 'h1,h2,h3,p,b,strong,small,span,i,li,label,output,[role="status"]';
/** A job builds its screen in the first moments; follow it frame by frame. */
const CAPTION_SETTLE_MS = 1500;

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
  private clearTimerId = 0;
  private clearTop: number | undefined;
  private settleUntil = 0;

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
      this.releaseClearSpot();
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
    if (options.crew) this.el.dataset.crew = options.crew;
    else delete this.el.dataset.crew;
    this.el.dataset.audible = options.audible === false ? 'false' : 'true';
    this.el.dataset.visible = 'true';
    this.visible = true;
    this.dockWorkshopCaption();
    this.settle();
  }

  /** The caption, or the job screen under it, has just appeared. */
  settle(): void {
    this.settleUntil = performance.now() + CAPTION_SETTLE_MS;
    if (this.visible) this.keepClearOfControls();
  }

  /**
   * Every other job overlay: sit in a strip that hides none of its controls.
   * Jobs swap and scroll their buttons while Jim is talking, so the spot is
   * checked each frame while a screen settles, then four times a second.
   */
  private keepClearOfControls(): void {
    window.clearTimeout(this.clearTimerId);
    this.clearTimerId = 0;
    if (!this.visible) {
      this.releaseClearSpot();
      return;
    }
    // Jim often starts talking a moment before the job's overlay is marked
    // open, so keep looking for as long as the caption is up.
    this.clearTimerId = window.setTimeout(() => this.keepClearOfControls(), performance.now() < this.settleUntil ? 16 : 250);
    const classes = this.host.classList;
    if (this.workshopDock || !classes.contains('has-overlay') || OWN_CAPTION_SLOT.some((name) => classes.contains(name))) {
      this.dropClearSpot();
      return;
    }
    const size = this.el.getBoundingClientRect(), style = getComputedStyle(this.host), left = (window.innerWidth - size.width) / 2;
    const inset = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 0;
    const top = Math.round(captionTop({ left, right: left + size.width, height: size.height }, {
      height: window.innerHeight,
      safeTop: inset('--app-safe-top'),
      safeBottom: inset('--app-safe-bottom'),
      controls: this.boxesOnScreen(CAPTION_CONTROLS, true),
      text: this.boxesOnScreen(CAPTION_TEXT, false),
    }, this.clearTop));
    if (top !== this.clearTop) {
      this.clearTop = top;
      this.el.dataset.dock = 'clear';
      this.el.style.setProperty('--caption-clear-top', top + 'px');
    }
  }

  private boxesOnScreen(selector: string, tappable: boolean): CaptionBox[] {
    const boxes: CaptionBox[] = [];
    for (const el of this.host.querySelectorAll<HTMLElement>(selector)) {
      if (this.el.contains(el) || el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= window.innerHeight || el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) continue;
      if (tappable) {
        // Skip a control scrolled out of its own panel and under something
        // else. Status panels let taps through, so this cannot judge text.
        const x = Math.min(window.innerWidth - 1, Math.max(0, (r.left + r.right) / 2)), y = Math.min(window.innerHeight - 1, Math.max(0, (Math.max(0, r.top) + Math.min(window.innerHeight, r.bottom)) / 2));
        const hit = document.elementFromPoint(x, y);
        if (hit && !el.contains(hit) && !hit.contains(el)) continue;
      } else if (!Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) continue;
      boxes.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
    return boxes;
  }

  private releaseClearSpot(): void {
    window.clearTimeout(this.clearTimerId);
    this.clearTimerId = 0;
    this.dropClearSpot();
  }

  private dropClearSpot(): void {
    if (this.clearTop === undefined) return;
    this.clearTop = undefined;
    if (this.el.dataset.dock === 'clear') delete this.el.dataset.dock;
    this.el.style.removeProperty('--caption-clear-top');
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
    this.releaseClearSpot();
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
