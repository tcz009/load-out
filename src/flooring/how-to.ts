import type {HowTo} from '../ui/how-to';
/** Flooring Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_FLOORING:HowTo={
 why:'The grass is soft, so lay a road for the lorries.',
 from:'Full pallets of mats come on the truck, on hard ground.',
 steps:[
  'Forklift a pallet to the edge of the grass.',
  'Keep it low and hold still while the crew take the first mats off.',
  'Set it down on the laid part and fetch the next.',
  'Get down and lay mats. Turn the key to lock each one, and let go on green.',
  'Take the empties back to the truck.',
 ],
 controls:'Stick to drive and walk, hold the button for the key. The crew can take over.',
 good:'No gaps, and wheels never on the grass.',
 guesses:['Site mats lock with a key.','How many mats are on a pallet.','How many people lay it, and which edge goes first.'],
};
