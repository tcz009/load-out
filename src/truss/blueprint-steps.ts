import { canPowerOn } from './power-on';
import { roomHasLighting, roomPreset } from './room-blueprint';
import { validateDesign, type DesignDef } from './studio';
import { FESTIVAL_SITE_TAG } from '../festival/entrance-kit';

/** Blueprint in three steps, the same on the 3D rig and the flat drawing:
 * design it, try it, build it. All of it happens in the game. */
export type BlueprintStep = 'design' | 'try' | 'build' | 'event';
export interface BlueprintTry {
  ok: boolean;
  /** There are lamps or screens to switch on. */
  show: boolean;
  headline: string;
  lines: readonly string[];
}
export type DesignKind = 'rig' | 'room' | 'site' | 'hang';
export const designKind = (d: DesignDef): DesignKind => d.flown ? 'hang' : roomPreset(d.tags) ? 'room' : d.tags.includes(FESTIVAL_SITE_TAG) ? 'site' : 'rig';

/** What a player learns from trying the design, in the words they would use. */
export function tryDesign(d: DesignDef): BlueprintTry {
  const checked = validateDesign(d), kind = designKind(d);
  if (!checked.ok) {
    const more = checked.errors.length - 3;
    return { ok: false, show: false, headline: 'Not ready yet', lines: [...checked.errors.slice(0, 3), ...(more > 0 ? [`And ${more} more to sort out.`] : [])] };
  }
  if (kind === 'hang') return { ok: true, show: false, headline: 'It works', lines: ['Everything is on the bar and every pool is on the stage.', 'Now hang it by hand in the Truss and Hoists hall.'] };
  const show = kind === 'room' ? roomHasLighting(d.pieces) : kind === 'rig' && canPowerOn(d.pieces);
  const works = kind === 'rig' ? 'It stands up and every part connects.' : kind === 'room' ? 'Everything fits and the walkways are clear.' : 'Everything fits on the site.';
  const next = kind === 'rig'
    ? show ? 'The show is ready. Now build it.' : 'Add a light or a screen and Try it will switch the show on.'
    : show ? 'The show lights are ready. Now take it to your event.' : kind === 'room' ? 'Add some lighting and Try it will switch the show on.' : 'Save it to keep the plan.';
  return { ok: true, show, headline: 'It works', lines: [works, next] };
}

/** Only a rig turns into a build job; say so rather than show a dead button. */
export function whyNotBuild(d: DesignDef): string | null {
  const kind = designKind(d);
  if (kind === 'rig') return validateDesign(d).canPlay ? null : tryDesign(d).lines[0] ?? 'Try it first.';
  if (kind === 'hang') return tryDesign(d).ok ? 'This bar hangs from motors. Hang it in the Truss and Hoists hall.' : tryDesign(d).lines[0];
  return `This is a ${kind === 'room' ? 'room' : 'site'} plan. Try it, then take it to your event.`;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** `attribute` is what the screen listens for; `id` names the bar for screen and test. */
export function stepsHtml(d: DesignDef, tried: BlueprintTry | null, attribute: 'data-action' | 'data-ds', id: 'blueprint' | 'drawing-step'): string {
  const now: BlueprintStep = tried ? 'try' : 'design', blocked = whyNotBuild(d) !== null;
  const step = (what: BlueprintStep, n: number, label: string, done: boolean, extra = '') =>
    `<button type="button" class="bp-step${done ? ' is-done' : ''}" ${attribute}="blueprint-${what}" data-testid="${id}-${what}"${now === what ? ' aria-current="step"' : ''}${extra}><b aria-hidden="true">${done ? '✓' : n}</b><span>${label}</span></button>`;
  return `<nav class="bp-steps" aria-label="Blueprint steps">${step('design', 1, 'Design it', d.pieces.length > 0 && Boolean(tried?.ok))}${step('try', 2, 'Try it', Boolean(tried?.ok))}${designKind(d) !== 'rig' ? '' : step('build', 3, 'Build it', false, blocked ? ' data-blocked="true"' : tried?.ok ? ' data-next="true"' : '')}</nav>
    ${tried ? `<div class="bp-try ${tried.ok ? 'is-ok' : 'is-bad'}" role="status" data-testid="${id}-result" data-ok="${tried.ok}"><strong>${tried.ok ? '✓' : '!'} ${esc(tried.headline)}</strong>${tried.lines.map((l) => `<span>${esc(l)}</span>`).join('')}${tried.ok ? `<button type="button" class="bp-event" ${attribute}="blueprint-event" data-testid="${id}-event">Take it to your event</button>` : ''}</div>` : ''}`;
}
