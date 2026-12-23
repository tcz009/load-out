import { PUBLIC_BASE_URL } from '../assets/public-base';
import './gaffer-cinematic.css';

export type GafferCinematicKind = 'intro' | 'dispatch';
export const GAFFER_CINEMATIC_CAPTIONS: Record<GafferCinematicKind, string> = {
  intro: "Right, you're on the forks. Nice and easy, yeah?",
  dispatch: 'Straps on. Lovely. Send it.',
};
const base = `${PUBLIC_BASE_URL}assets/characters/cinematics/`;
const CLIPS = {
  intro: { id: 'gaffer_forklift_intro', duration: 5 },
  dispatch: { id: 'gaffer_dispatch_signal', duration: 3.6 },
} as const;

// Warm a tiny poster in the background, not a renderer or a video decoder.
export function prepareGafferCinematic(): void {
  const poster = new Image();
  poster.src = `${base}gaffer-dispatch.webp`;
}

/** Silent reaction footage. Jim's original speech is owned by the game audio
 * mixer, so muting, captions and dispatch ordering stay independent of media. */
export class GafferCinematic {
  readonly root: HTMLElement;
  private readonly video: HTMLVideoElement;
  private loadTimer = 0;
  private endTimer = 0;
  private finished = false;
  private started = false;

  constructor(host: HTMLElement, readonly kind: GafferCinematicKind, private readonly onDone: () => void) {
    const clip = CLIPS[kind];
    const poster = `${base}gaffer-${kind}.webp`;
    this.root = document.createElement('div');
    this.root.className = 'gc-layer';
    this.root.dataset.kind = kind;
    this.root.dataset.testid = 'gaffer-cinematic';
    this.root.dataset.state = 'loading';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', `Gaffer ${kind === 'intro' ? 'crew briefing' : 'dispatch'}`);
    this.root.innerHTML = `<div class="gc-panel"><div class="gc-header"><span class="gc-eyebrow">GAFFER · ${kind === 'intro' ? 'CREW BRIEF' : 'SEND OFF'}</span><button type="button" class="gc-skip" data-testid="gaffer-cinematic-skip">Skip ▸</button></div><video muted playsinline autoplay preload="auto" disablepictureinpicture aria-hidden="true"></video><div class="gc-caption"><small>GAFFER · COMMS</small><p data-testid="gaffer-cinematic-caption">${GAFFER_CINEMATIC_CAPTIONS[kind]}</p></div></div>`;
    this.video = this.root.querySelector('video')!;
    this.video.muted = true;
    this.video.defaultMuted = true;
    this.video.playsInline = true;
    this.video.poster = poster;
    // Prefer the hardware-friendly iPhone format, with WebM for other browsers.
    for (const [ext, format] of [['mp4', 'video/mp4'], ['webm', 'video/webm']]) {
      const source = document.createElement('source');
      source.src = `${base}gaffer-${kind}.${ext}`;
      source.type = format;
      this.video.append(source);
    }
    this.video.addEventListener('playing', this.onPlaying);
    this.video.addEventListener('ended', this.onEnded);
    this.video.addEventListener('error', this.onError);
    this.root.querySelector('.gc-skip')!.addEventListener('click', () => this.finish());
    host.append(this.root);
    document.body.classList.add('has-gaffer-cine');
    // A missing or slow video must never block a completed job.
    this.loadTimer = window.setTimeout(() => this.showPoster(), 2700);
    void this.video.play().catch(() => { /* Native source fallback or bounded poster. */ });
  }

  private onPlaying = (): void => {
    if (this.finished || this.started) return;
    this.started = true;
    window.clearTimeout(this.loadTimer);
    this.root.dataset.clip = CLIPS[this.kind].id;
    this.root.dataset.duration = this.video.duration.toFixed(3);
    this.root.dataset.medium = 'video';
    this.root.dataset.state = 'playing';
    this.endTimer = window.setTimeout(() => this.finish(), (CLIPS[this.kind].duration + 0.8) * 1000);
  };

  private onEnded = (): void => this.finish();
  private onError = (): void => this.showPoster();

  private showPoster(): void {
    if (this.finished || this.started) return;
    this.started = true;
    window.clearTimeout(this.loadTimer);
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.replaceChildren();
    this.video.load();
    this.root.dataset.clip = CLIPS[this.kind].id;
    this.root.dataset.medium = 'still';
    this.root.dataset.state = 'playing';
    this.endTimer = window.setTimeout(() => this.finish(), 1300);
  }

  finish(): void {
    if (this.finished) return;
    this.finished = true;
    window.clearTimeout(this.loadTimer);
    window.clearTimeout(this.endTimer);
    this.video.removeEventListener('playing', this.onPlaying);
    this.video.removeEventListener('ended', this.onEnded);
    this.video.removeEventListener('error', this.onError);
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.replaceChildren();
    this.video.load();
    this.root.remove();
    document.body.classList.remove('has-gaffer-cine');
    this.onDone();
  }
}
