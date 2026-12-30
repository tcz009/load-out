import type {HowTo} from '../ui/how-to';
/** The three screen jobs: the words on the How to card, as the job plays today.
 * A label in [square brackets] is a real button or sign. `guesses` never reach a player: they are the questions for the owner. */
export const HOW_TO_WALL:HowTo={
 why:'Build the big screen behind the band.',
 from:'The panels are on their dolly.',
 steps:[
  'Fit the panels in the order on the plan, bottom row first.',
  'Go round the back and link them in order.',
  'Press [Power on].',
  'Then try the [Fault test]: find the bad panel and swap it.',
 ],
 controls:'Tap the wall where the next one goes.',
 good:'One clean picture and no dark panel.',
};
export const HOW_TO_STACK:HowTo={
 why:'Build a screen that stands on the floor.',
 from:'The base parts and the panels are ready beside you.',
 steps:[
  'Fit the base and the supports, in the order on the plan.',
  'Fit the panels, bottom row first.',
  'Go round the back and link them in order.',
  'Press [Power on].',
 ],
 controls:'Tap the lit place for the next part.',
 good:'One clean picture and no dark panel.',
};
export const HOW_TO_FLOWN:HowTo={
 why:'Build a big screen that hangs from the roof.',
 from:'The hanging parts and the panels are ready beside you.',
 steps:[
  'Fit the motors and hanging bars, in the order on the plan.',
  'Fit the panels, top row first.',
  'Go round the back and link them in order.',
  'Press [Power on].',
 ],
 controls:'Tap the lit place for the next part.',
 good:'One clean picture and no dark panel.',
 guesses:['A flown wall goes up row by row, lifted as each row goes on.'],
};
