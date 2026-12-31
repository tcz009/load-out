import { PUBLIC_BASE_URL } from '../assets/public-base';

export type HelpVideo = Readonly<{ id: string; title: string; description: string; kind: 'guide' | 'preview' }>;

/** Final reviewed tutorials only; previsualisations are explicitly separate. */
export const HELP_VIDEOS: readonly HelpVideo[] = [
  { id: 'vehicle-controls', title: 'Forklift & telehandler controls', description: 'Drive, align, lift and deliver kit using the vehicle cameras and controls. Older version. Some controls have changed. See the How to card.', kind: 'guide' },
  { id: 'led-technician', title: 'LED technician: build a wall', description: 'Follow the plan, place the cabinets, connect the rear cables and power on.', kind: 'guide' },
  { id: 'field-to-festival', title: 'Field to Festival', description: 'Follow the guided crew shift from the empty site to the live show. Older version. Some controls have changed. See the How to card.', kind: 'guide' },
  { id: 'build-your-own-festival', title: 'Build your own festival', description: 'Order kit, allocate crew and watch the stage and site come together.', kind: 'guide' },
  { id: 'own-your-event-builder', title: 'Own Your Event: quick build and manage', description: 'Captioned v3.4.4 screen-by-screen guide: stage, power, barriers, repeat placement, festival goals and cleaning crew. Older version. Some controls have changed. See the How to card.', kind: 'guide' },
  { id: 'blueprint-drawing-school', title: 'Blueprint: draw and build your event', description: 'Choose a room, draw, rotate and measure kit, save the plan and preview it in 3D. Older version. Some controls have changed. See the How to card.', kind: 'guide' },
  { id: 'build-an-exhibition', title: 'Build an exhibition', description: 'Plan the hall, construct stands and open the event.', kind: 'guide' },
  { id: 'next-shift', title: 'The Next Shift', description: 'The original LOAD OUT expansion showcase.', kind: 'preview' },
  { id: 'full-festival', title: 'The full festival build', description: 'A cinematic two-stage festival construction concept.', kind: 'preview' },
  { id: 'stadium', title: 'Stadium to Showtime', description: 'Pitch protection, stage assembly and the concert reveal.', kind: 'preview' },
  { id: 'brockwell', title: 'Squirrel Park', description: 'A park festival concept, from load-in to showtime.', kind: 'preview' },
  { id: 'weekender', title: 'The Big Weekender', description: 'A multi-area festival concept with a complete site build.', kind: 'preview' },
  { id: 'future-myth', title: 'Glowstick Gary’s: Roller Express', description: 'An old-school New Year rave concept, with horn bins, haze and lasers.', kind: 'preview' },
];

export const helpVideoUrl = (id: string, extension: 'mp4' | 'webp'): string =>
  `${PUBLIC_BASE_URL}help-videos/${id}.${extension}`;

export function helpVideoLibraryHtml(): string {
  const list = (kind: HelpVideo['kind']) => HELP_VIDEOS.filter((video) => video.kind === kind).map((video) => `
    <button class="help-video-card" type="button" data-action="help-video-select" data-video="${video.id}" aria-pressed="false">
      <img loading="lazy" decoding="async" alt="" width="320" height="180" data-help-poster="${helpVideoUrl(video.id, 'webp')}">
      <span class="help-video-copy"><strong>${video.title}</strong><small>${video.description}</small></span>
      <span class="help-video-play" aria-hidden="true">▶</span>
    </button>`).join('');
  return `
    <section class="help-video-library" data-help-videos hidden aria-label="Video guides">
      <p class="modal-brief">Choose a film and press play. Videos stream on demand and need a connection. Your shift stays paused.</p>
      <div data-help-video-player class="help-video-player" hidden></div>
      <h3>Gameplay walkthroughs <span>${HELP_VIDEOS.filter(video => video.kind === 'guide').length}</span></h3>
      <div class="help-video-list">${list('guide')}</div>
      <h3>Showcase &amp; future concepts <span>6</span></h3>
      <p class="card-note">These cinematic previews illustrate ideas and earlier builds; they are not gameplay instructions or promises of playable content.</p>
      <div class="help-video-list">${list('preview')}</div>
    </section>`;
}
