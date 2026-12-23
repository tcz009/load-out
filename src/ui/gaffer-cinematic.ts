import { PUBLIC_BASE_URL } from '../assets/public-base';
import './gaffer-cinematic.css';

export type GafferCinematicKind = 'intro' | 'dispatch' | 'early' | 'overtime' | 'depart';
export const CINEMATIC_FORMATS = [{ ext: 'mp4', type: 'video/mp4' }, { ext: 'webm', type: 'video/webm' }] as const;
/** Browser-specific preference: do not fetch a second format unless the first fails. */
export function supportedCinematicFormats(canPlayType: (type: string) => string) {
  return CINEMATIC_FORMATS.filter(format => !!canPlayType(format.type));
}
export const GAFFER_CINEMATIC_CAPTIONS: Record<GafferCinematicKind, string> = {
  intro: "Right, you're on the forks. Nice and easy, yeah?",
  dispatch: 'Straps on. Lovely. Send it.',
  early: "Looks like we're gonna get out early, lads!",
  overtime: 'Looks like overtime, lads!',
  depart: "And we're off to the next stop!",
};
const base = `${PUBLIC_BASE_URL}assets/characters/fullframe/`;
const CLIPS = {
  intro: { id: 'jim_original_brief', file:'intro', duration: 3.4, title:'SHIFT BRIEF' },
  dispatch: { id: 'jim_original_send', file:'approval', duration: 2.75, title:'LOAD SECURED' },
  early: { id: 'jim_original_early', file:'approval', duration: 2.75, title:'EARLY FINISH' },
  overtime: { id: 'jim_original_overtime', file:'overtime', duration: 2.2, title:'SHIFT FORECAST' },
  depart: { id: 'jim_original_depart', file:'depart', duration: 2.2, title:'NEXT VENUE' },
} as const;

// Warm a tiny poster in the background, not a renderer or a video decoder.
export function prepareGafferCinematic(): void {
  const poster = new Image();
  poster.src = `${base}approval.webp`;
}

/** Silent reaction footage. Jim's original speech is owned by the game audio
 * mixer, so muting, captions and dispatch ordering stay independent of media. */
export class GafferCinematic {
  readonly root: HTMLElement;
  private readonly video: HTMLVideoElement;
  private static active: GafferCinematic | null = null;
  private loadTimer = 0;
  private endTimer = 0;
  private finished = false;
  private started = false;
  private readonly mediaRequest = new AbortController();
  private objectUrl: string | null = null;

  constructor(private readonly host: HTMLElement, readonly kind: GafferCinematicKind, private readonly onDone: () => void, subtitles = true, caption = GAFFER_CINEMATIC_CAPTIONS[kind]) {
    GafferCinematic.active?.finish();
    GafferCinematic.active = this;
    const clip = CLIPS[kind];
    const poster = `${base}${clip.file}.webp`;
    this.root = document.createElement('div');
    this.root.className = 'gc-layer';
    this.root.dataset.kind = kind;
    this.root.dataset.testid = 'gaffer-cinematic';
    this.root.dataset.state = 'loading';
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', `The Gaffer · ${clip.title}`);
    this.root.innerHTML = `<video muted playsinline autoplay preload="none" disablepictureinpicture aria-hidden="true"></video><div class="gc-copy"><span class="gc-eyebrow">THE GAFFER · ${clip.title}</span><span class="gc-caption"${subtitles ? '' : ' hidden'} data-testid="gaffer-cinematic-caption"></span></div><button type="button" class="gc-skip" data-testid="gaffer-cinematic-skip" aria-label="Skip Gaffer video">×</button>`;
    this.root.querySelector('[data-testid=gaffer-cinematic-caption]')!.textContent = caption;
    this.video = this.root.querySelector('video')!;
    this.video.muted = true;
    this.video.defaultMuted = true;
    this.video.playsInline = true;
    this.video.poster = poster;
    this.video.addEventListener('playing', this.onPlaying);
    this.video.addEventListener('ended', this.onEnded);
    this.video.addEventListener('error', this.onError);
    this.root.querySelector('.gc-skip')!.addEventListener('click', () => this.finish());
    this.root.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.finish();}});
    // Occupy the existing comms slot; never steal focus or capture gameplay input.
    host.classList.add('gc-inline-host');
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
        const response = await fetch(`${base}${CLIPS[this.kind].file}.${ext}`, { signal: this.mediaRequest.signal });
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
    this.host.classList.remove('gc-inline-host');
    if(GafferCinematic.active===this){GafferCinematic.active=null;document.body.classList.remove('has-gaffer-cine');}
    this.onDone();
  }
}
