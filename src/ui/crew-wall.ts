import { assetUrl } from '../assets/registry';
import { CREW_SPEAKERS, CREW_VOICE_LINES } from '../game/crew-speakers';
import type { CrewSkinId } from '../render/crew-skin';

/** Everybody with a finished 3D face. `where` is a job they are in, so an outline always tells you how to meet them. */
interface WallPerson { id: 'jim' | CrewSkinId; name: string; role: string; line: string; words: string; where: string; action: string }

const person = (id: CrewSkinId, line: string, where: string, action: string, name = CREW_SPEAKERS[id].name): WallPerson =>
  ({ id, name, role: CREW_SPEAKERS[id].role, line, words: CREW_VOICE_LINES[line]?.words ?? '', where, action });

export const CREW_WALL: readonly WallPerson[] = [
  { id: 'jim', name: 'Jim', role: 'The Gaffer', line: 'shift.start', words: 'Right, crew. Doors open in ten. Let’s shift it!', where: 'every job', action: 'open-next' },
  person('terry', 'terry-start', 'Cable Crew', 'open-cable-crew'),
  person('jake', 'jake-start', 'Truss and Hoists', 'open-truss-hoists'),
  person('rigger', 'rigger-waiting', 'Truss and Hoists', 'open-truss-hoists', 'The rigger'),
  person('maya', 'maya-start', 'Band Changeover', 'open-changeover'),
  person('dj', 'dj-start', 'Band Changeover', 'open-changeover', 'The DJ'),
  person('colin', 'colin-hello', 'Flooring Crew', 'open-flooring-crew'),
  person('rosa', 'rosa-hello', 'Rubbish Round', 'open-rubbish-round'),
  person('lee', 'lee-well-done', 'Car Park Open', 'open-car-park'),
  person('sam', 'sam-waiting', 'Plant Training Yard', 'open-plant-yard'),
  person('medic', 'medic-well-done', 'Field to Festival', 'open-field-to-festival'),
  person('sound', 'sound-hello', 'Soundcheck & Comms', 'open-soundcheck', 'The sound engineer'),
];
export const wallPerson = (id: string | undefined): WallPerson | undefined => CREW_WALL.find((p) => p.id === id);

const esc = (s: string): string => s.replace(/&/g, '&amp;');
const face = (p: WallPerson): string => `<img src="${assetUrl(`ui.crew.${p.id}` as never)}" width="480" height="560" alt="" loading="lazy" decoding="async">`;

export function crewWallHtml(met: ReadonlySet<string>): string {
  const known = (p: WallPerson): boolean => p.id === 'jim' || met.has(p.id);
  return `<p class="menu-lead">${CREW_WALL.filter(known).length} of ${CREW_WALL.length} met. Tap somebody to hear them. Work with the rest to meet them.</p>
    <div class="crew-wall">${CREW_WALL.map((p) => known(p)
      ? `<button type="button" class="crew-card" data-action="crew-person" data-person="${p.id}"><span class="crew-face">${face(p)}</span><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small></button>`
      : `<button type="button" class="crew-card is-unmet" data-action="crew-person" data-person="${p.id}"><span class="crew-face">${face(p)}</span><strong>Not met yet</strong><small>${esc(p.role)}</small></button>`).join('')}</div>`;
}

export function crewPersonHtml(p: WallPerson, known: boolean): string {
  return `<div class="crew-big${known ? '' : ' is-unmet'}"><span class="crew-face">${face(p)}</span><div class="crew-big-copy">
      <h2 class="modal-title">${known ? esc(p.name) : 'Not met yet'}</h2><p class="crew-role">${esc(p.role)}</p>
      <p class="crew-line">${known ? `“${esc(p.words)}”` : `You will find them on ${esc(p.where)}.`}</p>
      <div class="modal-actions">${known
        ? `<button type="button" class="primary-button" data-action="crew-speak" data-person="${p.id}" data-autofocus>Hear it again</button>`
        : `<button type="button" class="primary-button" data-action="${p.action}" data-autofocus>Go to ${esc(p.where)}</button>`}<button type="button" class="secondary-button" data-action="close-modal">Back</button></div></div></div>`;
}
