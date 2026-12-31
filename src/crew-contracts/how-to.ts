import type {HowTo} from '../ui/how-to';
/** The three sets of advanced contracts: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_SITE:HowTo={
 why:'Harder seating and power puzzles, where the plan changes halfway.',
 from:'You get a fixed amount of kit. No more is coming.',
 steps:[
  'Read what the client wants.',
  'Seating: put each kind of chair in its own zone. Power: share it out so nothing has too much.',
  'Hand it over.',
  'The plan changes. Move only what you need to.',
 ],
 controls:'Tap the kit, then tap its place.',
 good:'Just what was asked for, in few moves.',
};
export const HOW_TO_RIGGING:HowTo={
 why:'Send the right lifting kit to the right place, with one piece bad or missing.',
 from:'The kit is on the bench. A red tag means don’t use it.',
 steps:[
  'Read both lists.',
  'Put the red tag piece in the reject bay.',
  'Fill each box from its list.',
  'Where kit is short, choose who gets the spare.',
  'Hand it over.',
 ],
 controls:'Tap the item, then tap its box.',
 good:'Both lists full, and no red tag sent.',
};
export const HOW_TO_PRODUCTION:HowTo={
 why:'Harder cable, sound and show jobs, where something fails halfway.',
 from:'The list says what kit you have.',
 steps:[
  'Read the list.',
  'Cable: tap a path through its crossing. Patch and radios: put each item where it belongs.',
  'Show: look at each cue first, then run it.',
  'Something breaks or changes. Fix it.',
  'Leave alone what already works.',
 ],
 controls:'Tap the item, then its place. For a show, look, then [GO].',
 good:'All working, and nothing good unplugged.',
};
