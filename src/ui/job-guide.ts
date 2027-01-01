import { HELP_VIDEOS, helpVideoUrl } from './help-videos';
import { HOW_TO_TEXTS } from './how-to';
import { loadingGuideHtml } from './loading-guide';
import { LED_JOBS, WORKSHOP_GROUPS } from './workshop-menu';
import { holdPictures } from '../render/hold-pictures';

/**
 * The "How to" for one job: a few short steps, its film if it has one. The same guide opens from the job's card and
 * from the ? inside the job. A job that is not here has no guide yet and shows no button.
 */
export interface JobGuide { title: string; /** What the job is for. */ why?: string; /** Where it comes in the day. */ from?: string; /** Short lines, in the order you do them. */ steps?: readonly string[]; /** What each control does. */ controls?: readonly string[]; /** What a good job looks like. */ good?: string | readonly string[]; /** An id from HELP_VIDEOS. */ videos?: readonly string[]; /** A longer guide that already exists. */ html?: () => string }

export const LORRY_GUIDE = 'open-next';
const LOADING: JobGuide = { title: 'How to load', html: loadingGuideHtml };
export const JOB_GUIDES: Readonly<Record<string, JobGuide>> = {
  [LORRY_GUIDE]: LOADING,
  // Its steps go on past the lorry, to checking in at the venue, so it has the job's own name.
  'open-dispatch-picker': { ...LOADING, title: 'Touring Deliveries' },
  'open-lighting-rig': LOADING,
  'open-scenic-shift': LOADING,
  'open-forklift-frenzy': { title: 'Flatbed Challenge', videos: ['vehicle-controls'] },
  'open-telehandler': { title: 'Telehandler Crew', videos: ['vehicle-controls'] },
  'open-led-technician': { title: 'LED Technician', videos: ['led-technician'] },
  'open-field-to-festival': { title: 'Field to Festival', videos: ['field-to-festival'] },
  'open-living-festival': { title: 'Living Festival', videos: ['own-your-event-builder'] },
  'open-own-event': { title: 'Own Your Event', videos: ['own-your-event-builder', 'build-your-own-festival'] },
  'open-truss-master': { title: 'Truss Master and Blueprint', videos: ['blueprint-drawing-school'] },
  'open-exhibition-crew': { title: 'Exhibition Crew', videos: ['build-an-exhibition'] },
};
/** The written guides, by the job's action name. They are joined here and nowhere else: put the list from how-to.ts in place of {}. */
export const JOB_TEXTS: Readonly<Record<string, Partial<JobGuide>>> = HOW_TO_TEXTS;
const titleOf = (action: string): string | undefined => [...WORKSHOP_GROUPS.flatMap((group) => group.jobs), ...LED_JOBS].find((job) => job.action === action)?.title;
/** Other ways into a job, which share its guide: the big Field to Festival card on Home, and going back to a delivery that was left. */
const GUIDE_OF: Readonly<Record<string, string>> = { 'open-flagship': 'open-field-to-festival', 'resume-delivery': 'open-dispatch-picker', 'resume-delivery-workshop': 'open-dispatch-picker' };
/** A job's words and its film together. */
function guideFor(name: string | null | undefined): JobGuide | undefined {
  const action = GUIDE_OF[name ?? ''] ?? name ?? '', film = JOB_GUIDES[action], text = JOB_TEXTS[action];
  return film || text ? { ...film, ...text, title: text?.title ?? film?.title ?? titleOf(action) ?? 'How to' } : undefined;
}
export const hasGuide = (action: string | null | undefined): boolean => Boolean(guideFor(action));

/** The small button that sits with a job's own button. Nothing at all when there is no guide. */
export function howToHtml(action: string, title: string, className = 'how-to'): string {
  return hasGuide(action) ? `<button type="button" class="${className}" data-action="job-guide" data-guide="${action}" aria-label="How to: ${title}">How to</button>` : '';
}

/** Opens over whatever is on screen, a job included. Escape, the cross and Got it all close it and go back to where you were. */
export function openJobGuide(action: string | null | undefined): void {
  const guide = guideFor(action);
  if (!guide || document.querySelector('.job-guide')) return;
  const videos = (guide.videos ?? []).flatMap((id) => HELP_VIDEOS.filter((video) => video.id === id));
  const dialog = document.createElement('dialog');
  dialog.className = 'job-guide modal-card';
  dialog.setAttribute('aria-labelledby', 'job-guide-title');
  dialog.innerHTML = `<button type="button" class="modal-x" aria-label="Close" autofocus>×</button>
    <h2 class="modal-title" id="job-guide-title">${guide.title}</h2>
    ${guide.why ? `<p class="modal-brief">${guide.why}</p>` : ''}${guide.from ? `<p class="modal-brief">${guide.from}</p>` : ''}
    ${guide.steps ? `<ol class="help-steps">${guide.steps.map((step, i) => `<li><b>${i + 1}</b><span>${step}</span></li>`).join('')}</ol>` : ''}
    ${guide.controls?.length ? `<section class="crew-notes"><h3>Controls</h3><ul>${guide.controls.map((line) => `<li>${line}</li>`).join('')}</ul></section>` : ''}
    ${guide.good?.length ? `<p class="help-hint-rule"><b>A good job:</b> ${[guide.good].flat().join(' ')}</p>` : ''}
    ${guide.html?.() ?? ''}
    ${videos.map((video) => `<figure class="job-guide-film"><video controls playsinline preload="none" poster="${helpVideoUrl(video.id, 'webp')}" src="${helpVideoUrl(video.id, 'mp4')}" aria-label="${video.title}"></video><figcaption><strong>${video.title}</strong> ${video.description}</figcaption></figure>`).join('')}
    <div class="modal-actions"><button type="button" class="primary-button">Got it</button></div>`;
  const from = document.activeElement;
  // Nothing typed or tapped in here may reach the job underneath.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click'] as const) dialog.addEventListener(type, (event) => event.stopPropagation());
  dialog.addEventListener('click', (event) => { if (event.target === dialog || (event.target as Element).closest('button')) dialog.close(); });
  dialog.addEventListener('close', () => { dialog.remove(); if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true }); });
  document.body.append(dialog);
  dialog.showModal();
  // Reading costs nothing: the job and its clock stand still until the guide is shut.
  dialog.addEventListener('close', holdPictures(), { once: true });
  dialog.scrollTop = 0; // a guide always opens at its title
}

/** Puts a ? in the job's own header, and back again if the job draws its header afresh. Returns what takes it away. */
export function addGuideButton(root: HTMLElement, action: string): () => void {
  if (!hasGuide(action)) return () => {};
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'job-guide-button'; button.textContent = '?'; button.setAttribute('aria-label', 'How to do this job'); button.title = 'How to';
  button.addEventListener('click', (event) => { event.stopPropagation(); openJobGuide(action); });
  const place = (): void => {
    if (button.isConnected && button.offsetParent) return;
    const header = [...root.querySelectorAll('header')].find((el) => el.offsetParent);
    // Already there and only hidden for now: leave it. Moving it again would wake the watcher below, for ever.
    if (!header || button.parentElement === header) return;
    const first = header.firstElementChild;
    if (first instanceof HTMLButtonElement) first.after(button); else header.insertBefore(button, header.lastElementChild);
  };
  place();
  const watch = new MutationObserver(place);
  watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  return () => { watch.disconnect(); button.remove(); };
}
