import { PUBLIC_BASE_URL } from '../assets/public-base';
import './gaffer-cinematic.css';

export type GafferCinematicKind = 'intro' | 'dispatch';
export const CINEMATIC_FORMATS = [{ ext: 'mp4', type: 'video/mp4' }, { ext: 'webm', type: 'video/webm' }] as const;
/** Browser-specific preference: do not fetch a second format unless the first fails. */
export function supportedCinematicFormats(canPlayType: (type: string) => string) {
  return CINEMATIC_FORMATS.filter(format => !!canPlayType(format.type));
}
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
  private readonly mediaRequest = new AbortController();
  private objectUrl: string | null = null;

  constructor(host: HTMLElement, readonly kind: GafferCinematicKind, private readonly onDone: () => void, subtitles = true) {
    const clip = CLIPS[kind];
    const poster = `${base}gaffer-${kind}.webp`;
    this.root = document.createElement('div');
    this.root.className = 'gc-layer';
    this.root.dataset.kind = kind;
    this.root.dataset.testid = 'gaffer-cinematic';
    this.root.dataset.state = 'loading';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', `Gaffer ${kind === 'intro' ? 'crew briefing' : 'dispatch'}`);
    this.root.innerHTML = `<div class="gc-panel"><div class="gc-header"><span class="gc-eyebrow">GAFFER · ${kind === 'intro' ? 'CREW BRIEF' : 'SEND OFF'}</span><button type="button" class="gc-skip" data-testid="gaffer-cinematic-skip">Skip ▸</button></div><video muted playsinline autoplay preload="auto" disablepictureinpicture aria-hidden="true"></video><div class="gc-caption"${subtitles ? '' : ' hidden'}><small>GAFFER · COMMS</small><p data-testid="gaffer-cinematic-caption">${GAFFER_CINEMATIC_CAPTIONS[kind]}</p></div></div>`;
    this.video = this.root.querySelector('video')!;
    this.video.muted = true;
    this.video.defaultMuted = true;
    this.video.playsInline = true;
    this.video.poster = poster;
    this.video.addEventListener('playing', this.onPlaying);
    this.video.addEventListener('ended', this.onEnded);
    this.video.addEventListener('error', this.onError);
    this.root.querySelector('.gc-skip')!.addEventListener('click', () => this.finish());
    host.append(this.root);
    document.body.classList.add('has-gaffer-cine');
    // A missing or slow video must never block a completed job.
    this.loadTimer = window.setTimeout(() => this.showPoster(), 2700);
    void this.loadMedia();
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
  // A pre-play decode error rejects play(); try the next supported codec.
  private onError = (): void => { if (this.root.dataset.medium === 'video') this.finish(); };

  private async loadMedia(): Promise<void> {
    // Full tiny response (not a Range response) lets the on-demand service
    // worker cache retain only the selected playable codec for offline replay.
    const formats = supportedCinematicFormats(type => this.video.canPlayType(type));
    for (const { ext } of formats) {
      if (this.finished || this.started) return;
      try {
        const response = await fetch(`${base}gaffer-${this.kind}.${ext}`, { signal: this.mediaRequest.signal });
        if (!response.ok) continue;
        const blob = await response.blob();
        if (this.finished || this.started) return;
        if (!blob.size) continue;
        this.releaseMedia();
        this.objectUrl = URL.createObjectURL(blob);
        this.video.src = this.objectUrl;
        await this.video.play();
        return;
      } catch {
        // Missing or undecodable preferred codec: try the next supported one.
      }
    }
    this.showPoster();
  }

  private releaseMedia(): void {
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.replaceChildren();
    this.video.load();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }

  private showPoster(): void {
    if (this.finished || this.started) return;
    this.started = true;
    window.clearTimeout(this.loadTimer);
    this.mediaRequest.abort();
    this.releaseMedia();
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
    this.mediaRequest.abort();
    this.releaseMedia();
    this.root.remove();
    document.body.classList.remove('has-gaffer-cine');
    this.onDone();
  }
}
