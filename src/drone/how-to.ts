import type {HowTo} from '../ui/how-to';
/** Drone Show Crew: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_DRONE:HowTo={
 why:'Get the drone kit in, run the show, send it home.',
 from:'Six cases on the truck.',
 steps:[
  'Unload the six cases.',
  'Tap a case, then the bay with its name.',
  'Stand by for the show.',
  'Press each cue in the order on the sheet.',
  'Pack the cases, then shut the truck and send it.',
 ],
 controls:'Tap a case, then tap its bay.',
 good:'Every case in the right bay and every cue in order.',
 guesses:['How far apart the markers are.','Whether the drones are picked up in stacks of eight again.'],
};
