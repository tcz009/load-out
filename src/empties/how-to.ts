import type {HowTo} from '../ui/how-to';
/** Empties: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_EMPTIES:HowTo={
 why:'Put the empty cases away backstage, so the ones needed first come out first.',
 from:'They are on the list at the bottom, ready to go in.',
 steps:[
  'Tap a case, then tap where it goes.',
  'Keep the yellow lane clear.',
  'Cases marked FIRST go on the floor, beside the lane.',
  'Small ones stack on small, medium or large. Medium goes on medium, lighting on lighting. Nothing goes on screens or trunks.',
  'When they are all in, press [Handover].',
 ],
 controls:'Tap a case, tap the floor. Buttons turn it and take it off.',
 good:'Not much floor used, and few moves. Undo counts as a move.',
 guesses:['The stacking rules.'],
};
